const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path');
async function fixture(){
 const built=await require('../node_modules/esbuild').build({entryPoints:[path.resolve(__dirname,'../src/services/farad-api.js')],bundle:true,platform:'node',format:'cjs',write:false,define:{'import.meta.env.VITE_FARAD_API_BASE_URL':'"https://fixture.invalid/api/farad"'},plugins:[{name:'auth-session',setup(build){build.onResolve({filter:/config\/firebase\.js$/},()=>({path:'auth',namespace:'fixture'}));build.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export const auth=globalThis.__auth;'}));}}]});
 let finishToken,finishResponse;const pendingToken=new Promise(r=>finishToken=r),pendingResponse=new Promise(r=>finishResponse=r);
 const auth={currentUser:{uid:'a',getIdToken:()=>pendingToken}},calls={fetch:0,events:0};
 const context={module:{exports:{}},__auth:auth,fetch:async()=>{calls.fetch++;return pendingResponse;},window:{location:{hostname:'fixture.invalid'},env:{},dispatchEvent(){calls.events++;}},CustomEvent:class{},AbortController,setTimeout,clearTimeout};context.globalThis=context;context.exports=context.module.exports;vm.runInNewContext(built.outputFiles[0].text,context);
 return {api:context.module.exports,auth,calls,finishToken,finishResponse};
}
test('changing account during token refresh never sends the previous account message',async()=>{
 const f=await fixture(),request=f.api.faradRequest('/intent',{message:'Private fixture only'});f.auth.currentUser={uid:'b'};f.finishToken('fixture-only');await assert.rejects(request,/session changed/);assert.equal(f.calls.fetch,0);assert.equal(f.calls.events,0);
});
test('a delayed old-account response is not returned or applied to the next account',async()=>{
 const f=await fixture(),request=f.api.faradRequest('/bookings');f.finishToken('fixture-only');await new Promise(r=>setImmediate(r));assert.equal(f.calls.fetch,1);f.auth.currentUser={uid:'b'};f.finishResponse({ok:true,json:async()=>({ok:true,bookings:[{id:'private-fixture-a'}]}),headers:{get:()=> 'application/json'}});await assert.rejects(request,/session changed/);assert.equal(f.calls.events,0);
});
