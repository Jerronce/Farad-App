import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {gzipSync} from 'node:zlib';
import {sha} from '../core.mjs';
import {release} from '../firebase.mjs';
function cleanup(...dirs){for(const d of dirs){if(!fs.realpathSync(d).startsWith(path.join(fs.realpathSync(os.tmpdir()),'prae-')))throw Error('Unsafe test cleanup target');fs.rmSync(d,{recursive:true});}}
const sourceSha='e'.repeat(40),old='sites/mexty/versions/previous1',next='sites/mexty/versions/new12345',hash='a'.repeat(64);
function fixture(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'prae-hosting-test-'));fs.mkdirSync(path.join(dir,'files'));
  const bundle={product:'mexty',repository:'Jerronce/mexty',sourceSha,releaseId:'mexty-1.0.1-b10001',files:[]},bodies={};
  for(const [name,text]of [['/index.html','<body>sample</body>'],['/prae-sw.js','// worker'],['/prae-update.js','// update'],['/release.json','{}']]){
    const body=Buffer.from(text),gz=gzipSync(body);const f={path:name,bytes:body.length,sha256:sha(body),hostingHash:sha(gz)};bundle.files.push(f);bodies[name]=body;fs.writeFileSync(path.join(dir,'files',f.hostingHash+'.gz'),gz);
  }
  fs.writeFileSync(path.join(dir,'bundle.json'),JSON.stringify(bundle));return {dir,bodies,bundle};
}
function provider({concurrent=false,cleanUrls=false,preview=false}={}){
  const calls=[];let current=old;
  const call=async(route,opt={})=>{
    calls.push({route,method:opt.method||'GET',body:opt.body?JSON.parse(opt.body):undefined});
    if(route==='projects/mexty101/sites/mexty')return {name:'projects/mexty101/sites/mexty',defaultUrl:'https://mexty.web.app'};
    if(route==='sites/mexty/channels/live')return {release:{version:{name:current}}};
    if(route===old)return {name:old,status:'FINALIZED',fileCount:2,config:{cleanUrls,headers:[{glob:'**',headers:{'Content-Security-Policy':"default-src 'self'"}}],rewrites:[{glob:'**',path:'/index.html'}]}};
    if(route.startsWith(old+'/files'))return {files:[{path:'/index.html',hash,status:'ACTIVE'},{path:'/env.js',hash,status:'ACTIVE'}]};
    if(route==='sites/mexty/versions'){if(concurrent)current='sites/mexty/versions/other';return {name:next};}
    if(route===next+':populateFiles')return {uploadRequiredHashes:[]};
    if(route.startsWith(next+'?updateMask'))return {name:next,status:'FINALIZED'};
    if(preview&&route==='sites/mexty/channels/prae-'+sourceSha.slice(0,12))return {url:'https://mexty--preview.web.app'};
    if(preview&&route.startsWith('sites/mexty/channels/prae-'+sourceSha.slice(0,12)+'/releases?'))return {name:'preview-receipt'};
    if(route.startsWith('sites/mexty/channels/live/releases?versionName=')){current=decodeURIComponent(route.split('versionName=')[1]);return {name:'release-receipt'};}
    throw Error('Unexpected mocked request: '+route);
  };return {call,calls,getCurrent:()=>current};
}
test('full mock deployment preserves runtime and retains rollback receipt',async()=>{
  const f=fixture(),p=provider(),fetchOld=globalThis.fetch,cwd=process.cwd(),work=fs.mkdtempSync(path.join(os.tmpdir(),'prae-receipt-test-'));process.chdir(work);
  globalThis.fetch=async url=>new Response(f.bodies[new URL(url).pathname],{status:200});
  try{await release('mexty',f.dir,sourceSha,'live',p.call,'sample-token');assert.equal(p.getCurrent(),next);const populate=p.calls.find(c=>c.route.endsWith(':populateFiles'));assert.equal(populate.body.files['/env.js'],hash);assert.equal(JSON.parse(fs.readFileSync('receipts/deployment.json')).verified,true);assert.ok(fs.existsSync('receipts/rollback.json'));}
  finally{globalThis.fetch=fetchOld;process.chdir(cwd);cleanup(f.dir,work);}
});
test('failed post-deployment static check automatically restores previous release',async()=>{
  const f=fixture(),p=provider(),fetchOld=globalThis.fetch,cwd=process.cwd(),work=fs.mkdtempSync(path.join(os.tmpdir(),'prae-receipt-test-'));process.chdir(work);globalThis.fetch=async()=>new Response('wrong content',{status:200});
  try{await assert.rejects(release('mexty',f.dir,sourceSha,'live',p.call,'sample-token',{pause:async()=>{}}));assert.equal(p.getCurrent(),old);assert.equal(p.calls.filter(c=>c.method==='POST'&&c.route.includes('/releases?')).length,2);assert.equal(JSON.parse(fs.readFileSync('receipts/deployment.json')).verified,false);}
  finally{globalThis.fetch=fetchOld;process.chdir(cwd);cleanup(f.dir,work);}
});
test('concurrent live release is never overwritten',async()=>{
  const f=fixture(),p=provider({concurrent:true}),cwd=process.cwd(),work=fs.mkdtempSync(path.join(os.tmpdir(),'prae-receipt-test-'));process.chdir(work);
  try{await assert.rejects(release('mexty',f.dir,sourceSha,'live',p.call,'sample-token'));assert.equal(p.calls.some(c=>c.route.includes('/releases?')),false);}
  finally{process.chdir(cwd);cleanup(f.dir,work);}
});
test('tampered compressed artifact is rejected before provider mutation',async()=>{
  const f=fixture(),p=provider(),cwd=process.cwd(),work=fs.mkdtempSync(path.join(os.tmpdir(),'prae-receipt-test-'));process.chdir(work);fs.writeFileSync(path.join(f.dir,'files',f.bundle.files[0].hostingHash+'.gz'),gzipSync(Buffer.from('tampered')));
  try{await assert.rejects(release('mexty',f.dir,sourceSha,'live',p.call,'sample-token'));assert.equal(p.calls.some(c=>c.method==='POST'),false);}
  finally{process.chdir(cwd);cleanup(f.dir,work);}
});
test('preview propagation retries retain exact content verification',async()=>{
  const f=fixture(),p=provider(),fetchOld=globalThis.fetch,cwd=process.cwd(),work=fs.mkdtempSync(path.join(os.tmpdir(),'prae-receipt-test-'));process.chdir(work);let attempts=0;
  globalThis.fetch=async url=>new Response(++attempts<=2?'warming up':f.bodies[new URL(url).pathname],{status:200});
  try{await release('mexty',f.dir,sourceSha,'live',p.call,'sample-token',{pause:async()=>{}});assert.equal(attempts,6);assert.equal(p.getCurrent(),next);assert.equal(p.calls.filter(c=>c.method==='POST'&&c.route.includes('/releases?')).length,1);}
  finally{globalThis.fetch=fetchOld;process.chdir(cwd);cleanup(f.dir,work);}
});
test('clean URLs verify root HTML without allowing arbitrary redirects',async()=>{
  const f=fixture(),p=provider({cleanUrls:true}),fetchOld=globalThis.fetch,cwd=process.cwd(),work=fs.mkdtempSync(path.join(os.tmpdir(),'prae-receipt-test-'));process.chdir(work);const requested=[];
  globalThis.fetch=async(url,options)=>{const name=new URL(url).pathname;requested.push(name);assert.equal(options.redirect,'error');return new Response(f.bodies[name==='/'?'/index.html':name],{status:200});};
  try{await release('mexty',f.dir,sourceSha,'live',p.call,'sample-token');assert.deepEqual(requested,['/','/prae-sw.js','/prae-update.js','/release.json']);assert.equal(p.getCurrent(),next);}
  finally{globalThis.fetch=fetchOld;process.chdir(cwd);cleanup(f.dir,work);}
});

test('new preview host may initially return 404 without weakening hashes or touching live',async()=>{
  const f=fixture(),p=provider({preview:true}),fetchOld=globalThis.fetch,cwd=process.cwd(),work=fs.mkdtempSync(path.join(os.tmpdir(),'prae-receipt-test-'));process.chdir(work);let attempts=0;const pauses=[];
  globalThis.fetch=async url=>++attempts<=12?new Response('preview provisioning',{status:404}):new Response(f.bodies[new URL(url).pathname],{status:200});
  try{await release('mexty',f.dir,sourceSha,'preview',p.call,'sample-token',{pause:async ms=>pauses.push(ms)});assert.equal(attempts,16);assert.equal(pauses.length,12);assert.ok(pauses.every(ms=>ms===3000));assert.equal(p.getCurrent(),old);assert.equal(JSON.parse(fs.readFileSync('receipts/deployment.json')).verified,true);}
  finally{globalThis.fetch=fetchOld;process.chdir(cwd);cleanup(f.dir,work);}
});
