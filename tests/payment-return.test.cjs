'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const root=path.resolve(__dirname,'..');
async function load(){
  const built=await require('../node_modules/esbuild').build({entryPoints:[root+'/src/services/billing.js'],bundle:true,format:'cjs',platform:'node',write:false,plugins:[{name:'authenticated-api-fixture',setup(build){build.onResolve({filter:/farad-api\.js$/},()=>({path:'api',namespace:'fixture'}));build.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export const faradRequest=(...args)=>globalThis.faradCallbackFixture(...args);export const requestKey=()=>"fixture";'}));}}]});
  const file=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'farad-return-')),'billing.cjs');fs.writeFileSync(file,built.outputFiles[0].contents);return require(file);
}
test('checkout return supports verified references and safely rolls across the previous backend',async()=>{
  const {verifyPaymentReturn}=await load();const previous=global.window,previousFixture=global.faradCallbackFixture;
  let cleaned,seen;
  try{
    global.window={location:{href:'https://farad.web.app/?payment_reference=owner-ref&status=successful#home'},history:{replaceState(a,b,url){cleaned=url;}}};
    global.faradCallbackFixture=async(route,body)=>{seen={route,body};return {ok:true,status:'paid',replayed:true};};
    assert.equal((await verifyPaymentReturn()).status,'paid');assert.deepEqual(seen.body,{reference:'owner-ref'});assert.equal(cleaned,'/#home');
    global.faradCallbackFixture=async()=>{const e=Error('transaction required');e.code='INVALID_TRANSACTION';throw e;};
    assert.equal((await verifyPaymentReturn()).status,'pending');assert.equal(cleaned,'/#home');
    global.window.location.href='https://farad.web.app/?payment_reference=owner-ref&transaction_id=9001#home';
    await assert.rejects(verifyPaymentReturn(),/transaction required/);
    global.window.location.href='https://farad.web.app/?payment_reference=foreign-ref#home';
    global.faradCallbackFixture=async()=>{const e=Error('not your payment');e.code='PAYMENT_NOT_FOUND';throw e;};
    await assert.rejects(verifyPaymentReturn(),/not your payment/);assert.equal(cleaned,'/#home');
    global.window.location.href='https://farad.web.app/#home';assert.equal(await verifyPaymentReturn(),null);
  }finally{global.window=previous;global.faradCallbackFixture=previousFixture;}
});
