import test from 'node:test';import assert from 'node:assert/strict';
import {createBetaHandler} from '../supabase/farad-beta-entry.mjs';
test('beta HTTP boundary authenticates, bounds input and refuses untrusted origins',async()=>{
 let calls=0;const handler=createBetaHandler({}, {makeBeta:()=>({identity:async token=>{if(token!=='valid')throw Error('secret detail');return {uid:'owner'};},request:async()=>{calls++;return {done:true};}})});
 const url='https://example.invalid/functions/v1/farad-beta/api/farad';
 const call=(path,opts={})=>handler(new Request(url+path,opts));
 assert.equal((await call('/health')).status,200);assert.equal((await (await call('/health')).json()).paymentsEnabled,false);
 assert.equal((await call('/beta/me')).status,401);assert.equal((await call('/beta/me',{headers:{Authorization:'Bearer invalid'}})).status,401);
 assert.equal((await call('/health',{headers:{Origin:'https://untrusted.invalid'}})).status,403);
 assert.equal((await call('/beta/me',{headers:{Authorization:'Bearer valid'}})).status,200);
 assert.equal((await call('/beta/join',{method:'POST',headers:{Authorization:'Bearer valid','Content-Type':'application/json'},body:'x'.repeat(9000)})).status,413);
 for(const body of ['[]','null','not-json'])assert.equal((await call('/beta/join',{method:'POST',headers:{Authorization:'Bearer valid','Content-Type':'application/json'},body})).status,400);
 assert.equal(calls,1);
});
