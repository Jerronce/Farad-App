import test from 'node:test';import assert from 'node:assert/strict';import {createGateway} from '../lib/gateway.js';
const issuer='https://praetechnologies.web.app',resource='https://mcp.example/mcp';
function fixture(verifyFirebase){const calls=[];const runtime={rate:async()=>{},concierge:async(task,actor)=>{calls.push({task,actor});return {text:'Fixture response'};}};return {calls,handler:createGateway({runtime,oauth:{},issuer,resource,verifyFirebase})};}
const request=token=>new Request('https://mcp.example/concierge',{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({task:'Tell me about the public products'})});
test('company conversation rejects missing, expired and anonymous credentials before execution',async()=>{
 for(const f of [fixture(),fixture(async()=>{throw Error('Expired');}),fixture(async()=>({}))]){const r=await f.handler(request('fixture'));assert.equal(r.status,401);assert.equal(f.calls.length,0);}
 const f=fixture(async()=>({uid:'alice'}));assert.equal((await f.handler(request())).status,401);assert.equal(f.calls.length,0);
});
test('company conversation uses the verified account identity rather than a submitted identity',async()=>{
 const f=fixture(async(token,revoked)=>{assert.equal(token,'fixture');assert.equal(revoked,true);return {uid:'alice'};});
 const r=await f.handler(request('fixture'));assert.equal(r.status,200);assert.equal(f.calls[0].actor.uid,'alice');assert.equal(f.calls[0].actor.mode,'company');
 const bad=new Request('https://mcp.example/concierge',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer fixture'},body:JSON.stringify({task:'Hello',uid:'victim'})});assert.equal((await f.handler(bad)).status,400);assert.equal(f.calls.length,1);
});
