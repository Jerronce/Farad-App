import test from 'node:test';
import assert from 'node:assert/strict';
import {createFaradSyntheticSdk} from './index.js';
const id='11111111-1111-1111-1111-111111111111',email='fixture-farad@example.invalid';
const expires=Math.floor(Date.now()/1000)+3600;
const tokenFor=aal=>[Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'),Buffer.from(JSON.stringify({sub:id,iss:'http://127.0.0.1:54321/auth/v1',aud:'authenticated',role:'authenticated',exp:expires,aal,amr:[{method:'password',timestamp:1}]})).toString('base64url'),'fixture'].join('.');
const user={id,email,is_anonymous:false,role:'authenticated',aud:'authenticated',created_at:'2026-12-26T00:00:00Z',app_metadata:{provider:'email'},user_metadata:{},factors:[]};
const session=aal=>({access_token:tokenFor(aal),refresh_token:'fixture-refresh-token',token_type:'bearer',expires_in:3600,user});
const config={dev:true,mode:'managed-staging',origin:'http://127.0.0.1:4173',fixtureOwner:id,fixtureEmail:email,publishableKey:'sb_publishable_fixture_only_123456789'};
function factory(aal='aal2',overrides={}){
 const authCalls=[],apiCalls=[];
 const authFetch=async(input,init)=>{const url=new URL(typeof input==='string'?input:input.url);authCalls.push([url.origin,url.pathname]);assert.equal(url.origin,'http://127.0.0.1:54321');const p=url.pathname;const val=p.endsWith('/token')?session(aal):p.endsWith('/user')?user:null;assert.ok(val||p.endsWith('/logout'),p);return p.endsWith('/logout')?new Response(null,{status:204}):new Response(JSON.stringify(val),{status:200,headers:{'content-type':'application/json'}});};
 const apiFetch=async(path,opts)=>{apiCalls.push([path,opts]);assert.equal(opts.headers.Authorization,'Bearer '+tokenFor(aal));return new Response(JSON.stringify({product:'farad',owner:id,assurance:'aal2'}),{status:200,headers:{'content-type':'application/json'}});};
 return {sdk:createFaradSyntheticSdk({...config,authFetch,apiFetch,...overrides}),authCalls,apiCalls};
}
test('local-only explicit staging and nonprivileged synthetic identity; no real provider bypass',()=>{for(const options of [{},{...config,mode:'production'},{...config,origin:'https://farad.web.app'},{...config,fixtureEmail:'real@gmail.com'},{...config,publishableKey:'sb_secret_forbidden'}])assert.throws(()=>createFaradSyntheticSdk(options));});
test('actual SDK uses fake loopback Auth transport; token only used after verified user and AAL2',async()=>{
 const {sdk,authCalls,apiCalls}=factory();
 const signed=await sdk.signIn('synthetic-only-not-real-password');assert.equal(signed.assurance,'aal2');
 const me=await sdk.data.me();assert.equal(me.owner,id);assert.ok(authCalls.some(([,path])=>path.endsWith('/token')));assert.ok(authCalls.some(([,path])=>path.endsWith('/user')));assert.equal(apiCalls.length,1);
 await sdk.signOut();await assert.rejects(sdk.data.me());assert.equal(apiCalls.length,1);
});
test('actual SDK AAL1 cannot call managed data even after password sign-in',async()=>{
 const {sdk,apiCalls}=factory('aal1');const signed=await sdk.signIn('fixture-password');assert.equal(signed.assurance,'aal1');await assert.rejects(sdk.data.me(),/AAL2/);assert.equal(apiCalls.length,0);await sdk.signOut();
});

test('TOTP cannot use unknown factor IDs or malformed codes',async()=>{const {sdk,apiCalls}=factory('aal1');await sdk.signIn('fixture-password');await assert.rejects(sdk.verifyTotp('unknown','123456'));await assert.rejects(sdk.verifyTotp(id,'invalid'));assert.equal(apiCalls.length,0);await sdk.signOut();});
