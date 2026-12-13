import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createOAuth,digest} from '../lib/oauth.js';
import {memoryStore} from './helpers.mjs';
const resource='https://mcp.praetechnologies.online/mcp',issuer='https://mcp.praetechnologies.online';
const verifier='v'.repeat(64),challenge=createHash('sha256').update(verifier).digest('base64url');
function fixture(clientId='https://chatgpt.com/oauth/review-callback/client.json'){
 const store=memoryStore(),callback=clientId.includes('grok.com')?'https://grok.com/connectors-oauth-exchange-code/':'https://chatgpt.com/connector/oauth/review-callback';
 const api=createOAuth({store,resource,issuer,verifyFirebase:async()=>({uid:'reviewer',email_verified:true,auth_time:1700000000}),lookupUser:async()=>({emailVerified:true}),fetchImpl:async url=>new Response(JSON.stringify({client_id:url,client_name:'Official fixture',redirect_uris:[callback],token_endpoint_auth_methods_supported:['none','private_key_jwt']}),{headers:{'Content-Type':'application/json'}})});
 const params={client_id:clientId,redirect_uri:callback,response_type:'code',code_challenge:challenge,code_challenge_method:'S256',state:'separate-review-state-'.repeat(2),scope:'catalog:read offline_access'};
 return {api,store,params};
}
async function code(f,overrides={}){const id=await f.api.begin({...f.params,...overrides});const r=await f.api.approve(id,'synthetic',true);return new URL(r.redirect).searchParams.get('code');}
async function token(f){return f.api.token({client_id:f.params.client_id,grant_type:'authorization_code',code:await code(f),code_verifier:verifier,redirect_uri:f.params.redirect_uri});}
test('official callback-specific OpenAI CIMD defaults only to the configured resource',async()=>{const f=fixture(),t=await token(f);assert.equal((await f.api.verify(t.access_token)).uid,'reviewer');assert.equal((await f.store.get('access',digest(t.access_token))).audience,resource);});
test('OpenAI default also works for refresh without changing audience or scopes',async()=>{const f=fixture(),first=await token(f),next=await f.api.token({client_id:f.params.client_id,grant_type:'refresh_token',refresh_token:first.refresh_token});assert.equal(next.scope,'catalog:read offline_access');assert.equal((await f.store.get('access',digest(next.access_token))).audience,resource);assert.equal(await f.api.verify(first.access_token),null);});
test('OpenAI explicit wrong, empty and null resources are still rejected',async()=>{const f=fixture();for(const value of ['https://other.invalid/mcp','',null])await assert.rejects(code(f,{resource:value}),e=>e.code==='invalid_target');const c=await code(f);for(const value of ['https://other.invalid/mcp','',null])await assert.rejects(f.api.token({client_id:f.params.client_id,grant_type:'authorization_code',code:c,code_verifier:verifier,redirect_uri:f.params.redirect_uri,resource:value}),e=>e.code==='invalid_target');});
test('Grok CIMD and dynamic registration still require their explicit resource',async()=>{const f=fixture('https://grok.com/oauth/mcp-client.json');await assert.rejects(code(f),e=>e.code==='invalid_target');const registered=await f.api.register({redirect_uris:[f.params.redirect_uri]});await assert.rejects(f.api.begin({...f.params,client_id:registered.client_id}),e=>e.code==='invalid_target');});
test('the OpenAI default preserves PKCE and exact callback validation',async()=>{const f=fixture();await assert.rejects(code(f,{code_challenge_method:'plain'}));await assert.rejects(code(f,{redirect_uri:'https://chatgpt.com/connector/oauth/different'}));const c=await code(f);await assert.rejects(f.api.token({client_id:f.params.client_id,grant_type:'authorization_code',code:c,code_verifier:'x'.repeat(64),redirect_uri:f.params.redirect_uri}));});
test('stable ChatGPT and Codex CIMD may use the same fixed-resource default',async()=>{for(const url of ['https://chatgpt.com/oauth/client.json','https://chatgpt.com/oauth/codex/client.json']){const f=fixture(url);assert.ok(await f.api.verify((await token(f)).access_token));}});
