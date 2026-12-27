import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCompanyIdentityProof,API,SCOPE,ORIGIN} from './identity-proof.mjs';
const now=()=>Date.parse('2026-12-27T01:00:00Z');
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222',id='33333333-3333-4333-8333-333333333333',nonce='A'.repeat(43);
function setup({aal='aal2',fresh=true,sourceFresh=true,scope='company',failProof=false,changeOnBegin='',badReceipt=false,extraRole=false,factor='verified',reauthFail=false,targetUid=owner}={}){
 let current={access_token:'target.fresh.token',user:{id:targetUid}},sourceToken='source.fresh.token';
 const calls=[],authCalls=[],fbUser={uid:'company-fixture-user',isAnonymous:false,
 getIdTokenResult:async(force)=>{assert.equal(force,true);return {token:sourceToken,claims:{aud:'praehire-ai',iss:'https://securetoken.google.com/praehire-ai',sub:fbUser.uid},authTime:new Date(now()-(sourceFresh?0:301000)).toISOString()};},
 getIdToken:async()=>sourceToken};
 const firebaseAuth={currentUser:fbUser};
 const supabase={auth:{
  getSession:async()=>({data:{session:current}}),
  getUser:async token=>{assert.equal(token,current?.access_token);return {data:{user:current?.user}};},
  mfa:{listFactors:async()=>({data:{totp:[{id:'factor-1',status:factor}]}}),
   challengeAndVerify:async args=>{authCalls.push('mfa');assert.deepEqual(args,{factorId:'factor-1',code:'123456'});return {data:{}};},
   getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:aal,currentAuthenticationMethods:[{method:'totp',timestamp:now()/1000-(fresh?0:301)}]}})}
 }};
 let client;
 const transport=async(url,opts)=>{
  assert.ok(url.startsWith(API+'/v7/identity/company/'));assert.equal(opts.method,'POST');assert.equal(opts.headers.Authorization,'Bearer target.fresh.token');
  assert.equal(opts.redirect,'error');assert.equal(opts.credentials,'omit');assert.equal(opts.cache,'no-store');assert.ok(opts.signal instanceof AbortSignal);
  const action=url.split('/').at(-1);calls.push({action,body:JSON.parse(opts.body)});
  if(action==='begin'){
   if(changeOnBegin==='firebase')firebaseAuth.currentUser={uid:'other'};
   if(changeOnBegin==='target')current={access_token:'next.fresh.token',user:{id:other}};
   if(changeOnBegin==='refresh')current={access_token:'next.fresh.token',user:{id:owner}};
   if(changeOnBegin==='source-refresh')sourceToken='another.source.token';
   if(changeOnBegin==='invalidate')client.invalidate();
   return Response.json({requestId:id,nonce,expiresAt:new Date(now()+300000).toISOString(),scope});
  }
  return failProof?new Response(null,{status:403}):Response.json({requestId:badReceipt?other:id,status:'pending-operator-review',...(extraRole?{companyOperator:true}:{})},{status:202});
 };
 const reauthenticate=async user=>{authCalls.push('reauth');if(reauthFail)throw Error('sensitive fixture');return {user}};
 client=createCompanyIdentityProof({mode:'reviewed-dual-auth-pilot',firebaseAuth,supabase,transport,reauthenticate,now});
 return {client,calls,authCalls};
}
const run=s=>s.client.requestLink({consent:true,totp:'123456'});
test('exact v7 proof with fresh SDK reauth and MFA; pending only',async()=>{
 const s=setup();assert.deepEqual(await run(s),{requestId:id,status:'pending-operator-review'});
 assert.deepEqual(s.authCalls,['reauth','mfa']);assert.deepEqual(s.calls,[{action:'begin',body:{}},{action:'proof',body:{requestId:id,nonce,firebaseToken:'source.fresh.token',consent:true}}]);assert.equal(ORIGIN,'https://praetechnologies.online');assert.equal(SCOPE,'company');
});
test('default disabled; no consent and wrong MFA code prevent auth',async()=>{
 assert.throws(()=>createCompanyIdentityProof());const s=setup();await assert.rejects(s.client.requestLink({consent:false,totp:'123456'}));await assert.rejects(s.client.requestLink({consent:true,totp:'bad'}));assert.deepEqual(s.authCalls,[]);assert.deepEqual(s.calls,[]);
});
test('unverified, AAL1, stale sessions, stale source or failed reauth fail closed',async()=>{
 for(const option of [{aal:'aal1'},{fresh:false},{sourceFresh:false},{factor:'unverified'},{reauthFail:true}]){
   const s=setup(option);await assert.rejects(run(s),/Identity proof unavailable/);assert.deepEqual(s.calls,[]);
 }
});
test('scope or either account/token changes stop before sending proof',async()=>{
 for(const option of [{scope:'mexty'},...['firebase','target','refresh','source-refresh','invalidate'].map(changeOnBegin=>({changeOnBegin}))]){
   const s=setup(option);await assert.rejects(run(s));assert.deepEqual(s.calls.map(x=>x.action),['begin']);
 }
});
test('proof denial or receipt mismatch never exposes raw errors, no automatic retry',async()=>{
 for(const option of [{failProof:true},{badReceipt:true},{extraRole:true}]){
  const s=setup(option);await assert.rejects(run(s),/Identity proof unavailable/);assert.deepEqual(s.calls.map(x=>x.action),['begin','proof']);
 }
});
test('parallel requests rejected; no duplicate proof',async()=>{
 const s=setup(),first=run(s);await assert.rejects(run(s));await first;assert.deepEqual(s.calls.map(x=>x.action),['begin','proof']);
});
