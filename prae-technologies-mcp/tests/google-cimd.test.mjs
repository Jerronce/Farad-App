import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createOAuth,validRedirect} from '../lib/oauth.js';
import {metadataUrl} from '../lib/client-metadata.js';
import {memoryStore} from './helpers.mjs';

const clientId='https://antigravity.google/oauth/client-metadata.json';
const redirect='https://antigravity.google/oauth-callback';
const resource='https://example.invalid/mcp';
const verifier='v'.repeat(64);
const challenge=createHash('sha256').update(verifier).digest('base64url');
const document={client_id:clientId,client_name:'Google Antigravity',redirect_uris:[redirect],token_endpoint_auth_method:'none',grant_types:['authorization_code','refresh_token'],response_types:['code']};
function setup(doc=document){
 const store=memoryStore();
 const api=createOAuth({store,resource,issuer:'https://example.invalid',verifyFirebase:async()=>({uid:'sample-user',email_verified:true,auth_time:1700000000}),lookupUser:async()=>({disabled:false,emailVerified:true}),fetchImpl:async(url,options)=>{assert.equal(url,clientId);assert.equal(options.redirect,'error');return new Response(JSON.stringify(doc),{headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});}});
 return {api,params:{client_id:clientId,redirect_uri:redirect,response_type:'code',resource,scope:'catalog:read offline_access',state:'google-fixture-state-123456',code_challenge:challenge,code_challenge_method:'S256'}};
}
test('Google official metadata uses public PKCE, refresh rotation and revocable account-bound tokens',async()=>{
 const {api,params}=setup(),request=await api.begin(params),approval=await api.approve(request,'fixture',true),code=new URL(approval.redirect).searchParams.get('code');
 const body={client_id:clientId,redirect_uri:redirect,resource,grant_type:'authorization_code',code,code_verifier:verifier};
 await assert.rejects(api.token({...body,code_verifier:'x'.repeat(64)}),{code:'invalid_grant'});
 const tokens=await api.token(body);assert.equal((await api.verify(tokens.access_token)).uid,'sample-user');assert.equal(tokens.scope,'catalog:read offline_access');
 await assert.rejects(api.token(body),{code:'invalid_grant'});
 const renewed=await api.token({client_id:clientId,resource,grant_type:'refresh_token',refresh_token:tokens.refresh_token});assert.equal(await api.verify(tokens.access_token),null);assert.ok(await api.verify(renewed.access_token));await api.revoke(renewed.access_token);assert.equal(await api.verify(renewed.access_token),null);
});
test('Google metadata trust is exact and rejects SSRF, lookalikes, query strings and unrelated paths',()=>{
 assert.equal(metadataUrl(clientId).href,clientId);
 for(const url of ['http://antigravity.google/oauth/client-metadata.json','https://antigravity.google.attacker.invalid/oauth/client-metadata.json','https://sub.antigravity.google/oauth/client-metadata.json','https://antigravity.google/oauth/client-metadata.json?next=evil','https://antigravity.google/oauth/client-metadata.json#fragment','https://user:pass@antigravity.google/oauth/client-metadata.json','https://antigravity.google:444/oauth/client-metadata.json','https://antigravity.google/other.json','https://169.254.169.254/oauth/client-metadata.json'])assert.throws(()=>metadataUrl(url));
});
test('Google only permits the two documented HTTPS callbacks',()=>{
 for(const uri of [redirect,'https://antigravity.google.com/oauth/callback'])assert.equal(validRedirect(uri),true);
 for(const uri of [redirect+'?next=evil',redirect+'#fragment','http://antigravity.google/oauth-callback','https://user:pass@antigravity.google/oauth-callback','https://antigravity.google:444/oauth-callback','https://antigravity.google/other','https://sub.antigravity.google/oauth-callback','https://antigravity.google.com/other','https://antigravity.google.attacker.invalid/oauth-callback'])assert.equal(validRedirect(uri),false);
});
test('Google callback must also exactly match its own published metadata',async()=>{
 const {api,params}=setup();await assert.rejects(api.begin({...params,redirect_uri:'https://antigravity.google.com/oauth/callback'}));
 await assert.rejects(api.begin({...params,code_challenge_method:'plain'}));await assert.rejects(api.begin({...params,resource:'https://other.invalid/mcp'}));await assert.rejects(api.begin({...params,scope:'admin'}));
});
test('Google cannot substitute another client ID or untrusted callback in metadata',async()=>{
 for(const change of [{client_id:'https://other.invalid/client.json'},{redirect_uris:['https://evil.invalid/callback']},{token_endpoint_auth_method:'private_key_jwt'}]){const {api,params}=setup({...document,...change});await assert.rejects(api.begin(params));}
});
test('Google DCR accepts documented callbacks without granting an unrequested scope',async()=>{
 const {api}=setup();const client=await api.register({client_name:'Google Antigravity test',redirect_uris:[redirect],token_endpoint_auth_method:'none'});assert.ok(client.client_id.startsWith('prae_'));assert.equal(client.client_secret,undefined);await assert.rejects(api.register({redirect_uris:['https://antigravity.google/untrusted']}),{code:'invalid_redirect_uri'});
});
