import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import {ROOT, product, scan, sha} from './core.mjs';
const [id,sourceDir,outDir,sourceSha,releaseId]=process.argv.slice(2);
const p=product(id,process.env.GITHUB_REPOSITORY);
if(!/^[a-f0-9]{40}$/.test(sourceSha)||!new RegExp(`^${id}-[\\d.]+-b\\d+$`).test(releaseId))throw Error('Invalid release identity');
const root=path.resolve(sourceDir),out=path.resolve(outDir);
if(out.startsWith(root+path.sep))throw Error('Output must be outside source');
function run(args){execFileSync(process.platform==='win32'?'npm.cmd':'npm',args,{cwd:root,stdio:'inherit'});}
if(p.webMode!=='overlay'){
  run(['ci','--ignore-scripts','--no-audit','--no-fund']);
  if(id==='farad')execFileSync(process.execPath,['--test','web-guest/service.test.cjs','web-guest/runtime.test.mjs','web-guest/browser.test.mjs','tests/phone-headset.test.mjs','tests/auth.test.cjs','tests/lifetime-usage.test.cjs','tests/credits.test.cjs','tests/theme.test.cjs'],{cwd:root,stdio:'inherit'});
  else run(['test']);
  run(['run','build']);
}
fs.mkdirSync(path.join(out,'files'),{recursive:true});
const assets=new Map();
function read(name){const file=path.join(root,p.webOutput,name);if(!fs.lstatSync(file).isFile()||fs.lstatSync(file).isSymbolicLink())throw Error('Unsafe build entry');assets.set(name,fs.readFileSync(file));}
if(p.allowFiles)for(const file of p.allowFiles)read(file);
else {
  const walk=(dir,prefix='')=>{for(const e of fs.readdirSync(dir,{withFileTypes:true})){const name=prefix+e.name;if(e.isDirectory())walk(path.join(dir,e.name),name+'/');else if(e.isFile())read(name);else throw Error('Symlink in public build');}};
  walk(path.join(root,p.webOutput));
}
for(const file of p.protectedFiles)assets.delete(file.slice(1));
let html=assets.get('index.html')?.toString('utf8');
if(!html||!/<\/body>/i.test(html))throw Error('Missing HTML entry');
// Replace the old same-scope registration, not account or application behavior.
html=html.replace(/(["'])\/(?:sw|service-worker)\.js\1/g,'"/prae-sw.js"');
if(!html.includes('src="/prae-update.js"'))html=html.replace(/<\/body>/i,'<script src="/prae-update.js" defer></script>\n</body>');
assets.set('index.html',Buffer.from(html));
assets.delete('sw.js');assets.delete('service-worker.js');
assets.set('prae-update.js',fs.readFileSync(path.join(ROOT,'browser/prae-update.js')));
assets.set('prae-sw.js',Buffer.from(fs.readFileSync(path.join(ROOT,'browser/prae-sw.js'),'utf8').replace('PRAE_RELEASE_STAMP',releaseId+' '+sourceSha)));
assets.set('release.json',Buffer.from(JSON.stringify({product:id,version:releaseId,sourceSha})+'\n'));
const manifest={schema:1,product:id,repository:p.repository,sourceSha,releaseId,files:[]};
let bytes=0;
for(const [name,body]of [...assets].sort(([a],[b])=>a.localeCompare(b))){
  scan(body,name);bytes+=body.length;if(bytes>40*1024*1024)throw Error('Public overlay too large');
  const gz=gzipSync(body,{level:9}),hash=sha(gz);fs.writeFileSync(path.join(out,'files',hash+'.gz'),gz);
  manifest.files.push({path:'/'+name,bytes:body.length,sha256:sha(body),hostingHash:hash});
}
fs.writeFileSync(path.join(out,'bundle.json'),JSON.stringify(manifest,null,2)+'\n');
fs.writeFileSync(path.join(out,'RELEASE_NOTES.md'),`# ${releaseId}\n\nSource: ${sourceSha}\n\nTested public website/PWA overlay. Account data, subscription prices, server rules and authentication configuration are not deployed by this workflow. Native packages are separate.\n`);
console.log(JSON.stringify({product:id,files:manifest.files.length,bytes,releaseId}));
