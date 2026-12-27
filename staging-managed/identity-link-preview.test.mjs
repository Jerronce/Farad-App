import test from 'node:test';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {createFaradReviewedLinkSdk,FARAD_PREVIEW_ORIGIN,FARAD_LINK_ORIGIN,FARAD_LINK_AUTH} from './identity-link-client.mjs';
const storage=()=>{const map=new Map();return {map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
const config={createClient,enabled:true,mode:'cloudflare-migration-preview',origin:FARAD_PREVIEW_ORIGIN,actualOrigin:FARAD_PREVIEW_ORIGIN,verifiedProviders:['google','github','custom:yahoo'],publishableKey:'sb_publishable_fixture_only_1234567890',legacyAuth:{currentUser:null}};
for(const provider of ['google','github','custom:yahoo'])test('exact Pages alias uses pinned PKCE SDK for '+provider+' while legacy proof remains unavailable',async()=>{
 const s=storage(),requests=[];
 const sdk=createFaradReviewedLinkSdk({...config,sessionStore:s,authFetch:async()=>{throw Error('No auth network');},fetchImpl:async(...args)=>{requests.push(args);throw Error('No proof network');}});
 const url=new URL((await sdk.startOAuth(provider)).authorizationUrl);assert.equal(url.origin,FARAD_LINK_AUTH);assert.equal(url.searchParams.get('provider'),provider);assert.equal(url.searchParams.get('redirect_to'),FARAD_PREVIEW_ORIGIN+'/migration-preview');assert.equal(url.searchParams.get('code_challenge_method'),'s256');assert.equal(url.searchParams.has('scopes'),false);
 await assert.rejects(()=>sdk.link.begin({consent:true}),e=>e.code==='LEGACY_AUTH_REQUIRED');assert.equal(requests.length,0);
 assert.ok([...s.map.keys()].every(k=>k.endsWith('-code-verifier')));
});
test('preview mode does not widen canonical or arbitrary deployment origin',()=>{
 for(const patch of [{origin:FARAD_LINK_ORIGIN,actualOrigin:FARAD_LINK_ORIGIN},{origin:'https://prae-farad-ai.pages.dev',actualOrigin:'https://prae-farad-ai.pages.dev'},{mode:'reviewed-dual-auth-pilot'}])assert.throws(()=>createFaradReviewedLinkSdk({...config,...patch,sessionStore:storage()}),e=>e.code==='PILOT_DISABLED');
});
