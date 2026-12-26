import test from 'node:test';
import assert from 'node:assert/strict';
import {createManagedStagingClient} from '../src/services/managed-staging.js';
const id='11111111-1111-1111-1111-111111111111',token='synthetic.fixture.token';
const me={owner:id,product:'farad',assurance:'aal2'};
const row={id:'22222222-2222-2222-2222-222222222222',payload:{fixtureOnly:true,kind:'farad-migration-smoke'}};
const response=(data,status=200,contentType='application/json')=>({ok:status===200||status===201,headers:{get:()=>contentType},json:async()=>data});
const config={dev:true,mode:'managed-staging',origin:'http://127.0.0.1:4173',fixtureOwner:id,getAccessToken:async()=>token};
test('disabled by default; only loopback dev mode',()=>{
 for(const options of [{},{...config,dev:false},{...config,mode:'production'},{...config,origin:'https://farad.web.app'},{...config,fixtureOwner:''}])assert.throws(()=>createManagedStagingClient(options));
});
test('contract: fixture identity, isolated create and list; no booking, payment, storage, or AI calls',async()=>{
 const calls=[];const api=createManagedStagingClient({...config,fetchImpl:async(path,opts)=>{calls.push([path,opts]);return response(path.endsWith('/me')?me: [row],opts.method==='POST'?201:200);}});
 assert.deepEqual(await api.me(),me);assert.equal((await api.createFixture()).id,row.id);assert.deepEqual(await api.listFixtures(),[row]);
 assert.equal(calls.length,5);for(const [p,o] of calls){assert.match(p,/^\/prae-managed-staging\/v3\/farad\/(me|documents)$/);assert.equal(o.headers.Authorization,'Bearer '+token);assert.equal(o.redirect,'error');assert.equal(o.credentials,'omit');}
 assert.deepEqual(JSON.parse(calls[2][1].body),{payload:{fixtureOnly:true,kind:'farad-migration-smoke',route:{from:'Synthetic Stop A',to:'Synthetic Stop B'}}});
});
test('rejects unauthorized or mismatched fixture owner before writing',async()=>{
 for(const denied of [{...me,assurance:'aal1'},{...me,owner:'other'},{...me,product:'prachat'}]){
  let requests=0;const api=createManagedStagingClient({...config,fetchImpl:async()=>{requests++;return response(denied);}});
  await assert.rejects(api.createFixture(),/identity mismatch/);assert.equal(requests,1);
 }
});
test('rejects no token, non-fixture responses, and server errors',async()=>{
 const disabled=createManagedStagingClient({...config,getAccessToken:async()=>'',fetchImpl:async()=>assert.fail('unexpected fetch')});await assert.rejects(disabled.me());
 for(const result of [response({error:{message:'private details'}},403),response({},200,'text/html'),response([{payload:{fixtureOnly:false}}])]){
  const api=createManagedStagingClient({...config,fetchImpl:async path=>path.endsWith('/me')?response(me):result});await assert.rejects(api.listFixtures());
 }
});
