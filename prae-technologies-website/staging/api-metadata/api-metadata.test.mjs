import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PgCompanyApiMetadataRepository,createCompanyApiMetadataReader} from './api-metadata.mjs';
const owner='11111111-1111-4111-8111-111111111111',session='22222222-2222-4222-8222-222222222222',other='33333333-3333-4333-8333-333333333333';
const now=()=>Date.parse('2026-12-27T01:00:00Z');
const account={plan_id:'developer',status:'active',requests_used:4,requests_remaining:49996,monthly_limit:50000,rate_limit_per_minute:180,expires_at:now()+60000,key_status:'active',test_only:true};
function setup({wrong=false,wrongToken=false,claims={},bad={},denied=false}={}){
 const token='test.'+Buffer.from(JSON.stringify({sub:owner,session_id:session,aal:'aal2',role:'authenticated',aud:'authenticated',exp:now()/1000+300,...claims})).toString('base64url')+'.sig';
 const calls=[],reader=createCompanyApiMetadataReader({mode:'verified-company-api-metadata-stage',authAdapter:{verifiedIdentity:async t=>({owner:wrong?other:owner,token:wrongToken?'wrong':t})},repository:{metadata:async(...args)=>{calls.push(args);if(denied)throw Error('private SQL error');return {...account,...bad};}},now});
 return {token,calls,reader};
}
test('fixed metadata projection, exact verified account and session; stage only',async()=>{
 assert.throws(()=>createCompanyApiMetadataReader());const s=setup();assert.deepEqual(await s.reader.metadata(s.token),account);assert.deepEqual(s.calls,[[owner,session]]);
});
test('wrong owner, token, AAL1, expired or malformed session denied before repository',async()=>{
 for(const x of [{wrong:true},{wrongToken:true},{claims:{aal:'aal1'}},{claims:{session_id:'bad'}},{claims:{exp:0}},{claims:{role:'service_role'}},{claims:{is_anonymous:true}}]){
 const s=setup(x);await assert.rejects(s.reader.metadata(s.token),/Company API account metadata unavailable/);assert.deepEqual(s.calls,[]);}
});
test('reject secret, key, payment, role fields, live receipt and invalid plan/counter',async()=>{
 for(const bad of [{api_key:'fixture'},{keyHash:'fixture'},{key_prefix:'fixture'},{payment_link:'fixture'},{companyOperator:true},{test_only:false},{requests_remaining:99},{rate_limit_per_minute:3},{plan_id:'__proto__'},{status:'none'},{expires_at:0}]){
 const s=setup({bad});await assert.rejects(s.reader.metadata(s.token),/Company API account metadata unavailable/);}
 const denied=setup({denied:true});await assert.rejects(denied.reader.metadata(denied.token),/Company API account metadata unavailable/);
});
test('PostgreSQL reader permits only fixed typed, parameterized read',async()=>{
 const calls=[],r=new PgCompanyApiMetadataRepository({query:async(sql,args)=>{calls.push([sql,args]);return {rows:[{result:account}]};}});
 assert.deepEqual(await r.metadata(owner,session),account);assert.deepEqual(calls,[['select prae_company_api_read.metadata($1::uuid,$2::uuid) as result',[owner,session]]]);
});
