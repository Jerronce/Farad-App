import test from 'node:test';
import assert from 'node:assert/strict';
import {createClient} from '@supabase/supabase-js';
import {createFaradReviewedLinkSdk,FARAD_LINK_ORIGIN,FARAD_LINK_AUTH} from './identity-link-client.mjs';
for(const provider of ['github','custom:yahoo'])test('pinned actual Supabase SDK produces PKCE '+provider+' URL without network or storing access tokens',async()=>{
 const map=new Map(),requests=[];
 const sdk=createFaradReviewedLinkSdk({createClient,enabled:true,mode:'reviewed-dual-auth-pilot',origin:FARAD_LINK_ORIGIN,actualOrigin:FARAD_LINK_ORIGIN,verifiedProviders:[provider],publishableKey:'sb_publishable_fixture_only_1234567890',sessionStore:{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)},legacyAuth:{currentUser:null},fetchImpl:async()=>{throw Error('Link network denied');},authFetch:async(...args)=>{requests.push(args);throw Error('Auth network denied');}});
 const result=await sdk.startOAuth(provider),url=new URL(result.authorizationUrl);
 assert.equal(url.origin,FARAD_LINK_AUTH);assert.equal(url.pathname,'/auth/v1/authorize');
 assert.equal(url.searchParams.get('provider'),provider);assert.equal(url.searchParams.has('scopes'),false);assert.equal(url.searchParams.get('redirect_to'),FARAD_LINK_ORIGIN+'/migration/identity');
 assert.equal(url.searchParams.get('code_challenge_method')?.toLowerCase(),'s256');assert.ok(url.searchParams.get('code_challenge')?.length>=43);
 assert.equal(requests.length,0);assert.equal(map.size,3);assert.ok(map.has('prae-praehire-link-pilot-code-verifier'));assert.ok(map.has('prae-praehire-link-pilot-flows-code-verifier'));const [flow]=JSON.parse(map.get('prae-praehire-link-pilot-flows-code-verifier'));assert.match(flow,/^[a-f0-9]{32}$/);assert.ok(map.has('prae-praehire-link-pilot-flow-'+flow+'-code-verifier'));assert.ok([...map.keys()].every(k=>k.endsWith('-code-verifier')));
});
