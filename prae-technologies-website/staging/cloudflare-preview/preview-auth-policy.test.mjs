import test from 'node:test';import assert from 'node:assert/strict';
import {createPreviewAuth,createPreviewStorage,ORIGIN,CALLBACK,SB,API} from './preview-auth-policy.mjs';
const TAB='11111111-1111-4111-8111-111111111111',FLOW='flow_fixture_id',CODE='code-fixture-uuid',TOKEN='mock.fixture.jwt';
const USER='22222222-2222-4222-8222-222222222222',SESSION='33333333-3333-4333-8333-333333333333',FACTOR='44444444-4444-4444-8444-444444444444';
const config={mode:'reviewed-cloudflare-preview',origin:ORIGIN,callback:CALLBACK,supabase:SB,api:API,publishableKey:'sb_publishable_fixture',providers:['google','github','custom:yahoo']};
function tabStore(){const m=new Map();return {get length(){return m.size},key(i){return [...m.keys()][i]??null},getItem(k){return m.get(k)??null},setItem(k,v){m.set(k,String(v));},removeItem(k){m.delete(k);},m};}
function fixture({tab=tabStore(),providerURL,href=CALLBACK}={}){
    let loc=new URL(href),assigned=null,scrubbed=false,aal='aal1',signed=false,opts,exchanges=0,starts=[];
    const locObj={get origin(){return loc.origin},get pathname(){return loc.pathname},get href(){return loc.href},assign(x){assigned=x;}};
    const now=()=>Date.parse('2026-12-27T00:00:00Z');
    const createClient=(url,key,options)=>{
        assert.equal(url,SB);assert.equal(key,config.publishableKey);opts=options;
        const store=options.auth.storage,storageKey=options.auth.storageKey;
        return {auth:{
            async signInWithOAuth(input){starts.push(input);store.setItem(storageKey+'-flow-'+FLOW+'-code-verifier',JSON.stringify('v'.repeat(64)));
                const u=new URL(SB+'/auth/v1/authorize');u.searchParams.set('provider',input.provider);u.searchParams.set('redirect_to',CALLBACK);
                u.searchParams.set('code_challenge','a'.repeat(43));u.searchParams.set('code_challenge_method','s256');
                return {data:{url:providerURL??u.href,flowId:FLOW}};},
            async exchangeCodeForSession(code,o){exchanges++;assert.equal(code,CODE);assert.equal(o.flowId,FLOW);assert.equal(scrubbed,true);
                assert.ok(store.getItem(storageKey+'-flow-'+FLOW+'-code-verifier'));signed=true;store.setItem(storageKey,JSON.stringify({access_token:TOKEN,refresh_token:'fixture-refresh'}));
                return {data:{session:{access_token:TOKEN}}};},
            async getSession(){return {data:{session:signed?{access_token:TOKEN}:null}};},
            async getClaims(token){assert.equal(token,TOKEN);return {data:{claims:{sub:USER,session_id:SESSION,iss:SB+'/auth/v1',role:'authenticated',aal,is_anonymous:false,aud:'authenticated',exp:now()/1000+60}}};},
            async getUser(){return {data:{user:{id:USER}}};},
            mfa:{async getAuthenticatorAssuranceLevel(){return {data:{currentLevel:aal}};},async listFactors(){return {data:{totp:[{id:FACTOR,status:'verified'},{id:USER,status:'unverified'}]}};},async challengeAndVerify({factorId,code}){assert.equal(factorId,FACTOR);assert.equal(code,'123456');aal='aal2';return {data:{ok:true}};}},
            async signOut(){signed=false;return {error:null};}
        }};
    };
    const auth=createPreviewAuth({config,location:locObj,history:{replaceState(a,b,path){assert.equal(path,'/migration-preview');scrubbed=true;loc=new URL(CALLBACK);}},
        tabStorage:tab,randomId:()=>TAB,createClient,now});
    return {auth,tab,starts,opts:()=>opts,assigned:()=>assigned,exchanges:()=>exchanges};
}
test('exact preview origin/path/config required; no alternate provider or endpoint',()=>{
    assert.throws(()=>createPreviewAuth({config:{...config,origin:'https://praehire.com'}}),/PREVIEW_DISABLED/);
    assert.throws(()=>fixture({href:ORIGIN+'/dashboard'}),/PREVIEW_DISABLED/);
});
test('only Google, GitHub and configured Yahoo OAuth, exact redirect path and PKCE',async()=>{
    for(const provider of ['google','github','custom:yahoo']){
        const f=fixture();assert.equal(await f.auth.complete(),false);assert.equal(f.starts.length,0);
        await f.auth.start(provider);assert.equal(f.starts[0].provider,provider);
        assert.equal(f.starts[0].options.redirectTo,CALLBACK);assert.equal(f.starts[0].options.skipBrowserRedirect,true);
        assert.equal(f.opts().auth.flowType,'pkce');assert.equal(f.opts().auth.detectSessionInUrl,false);assert.equal(f.opts().auth.experimental.appendPkceFlowIdToRedirects,false);
        const u=new URL(f.assigned());assert.equal(u.origin,SB);assert.equal(u.searchParams.get('redirect_to'),CALLBACK);
        assert.equal(f.starts[0].options.scopes,provider==='custom:yahoo'?'openid email':undefined);
    }
    await assert.rejects(fixture().auth.start('yahoo'),/PROVIDER_UNAVAILABLE/);
    await assert.rejects(fixture().auth.start('facebook'),/PROVIDER_UNAVAILABLE/);
});
test('unexpected OAuth redirect URL blocked before navigation',async()=>{
    const f=fixture({providerURL:'https://evil.test/authorize'});await assert.rejects(f.auth.start('github'),/OAUTH_UNAVAILABLE/);assert.equal(f.assigned(),null);
});
test('single-use callback scrubs URL, verifies flow and stores no access/refresh token outside RAM',async()=>{
    const first=fixture();await first.auth.start('github');
    const callback=fixture({tab:first.tab,href:CALLBACK+'?code='+CODE});
    assert.equal(await callback.auth.complete(),true);assert.equal(callback.exchanges(),1);
    assert.deepEqual(await callback.auth.inspect(),{signedIn:true,aal:'aal1',uid:USER});
    assert.deepEqual(await callback.auth.listFactors(),[FACTOR]);
    await assert.rejects(callback.auth.verifyFactor(USER,'123456'),/MFA_UNAVAILABLE/);
    assert.deepEqual(await callback.auth.verifyFactor(FACTOR,'123456'),{ready:true});
    assert.deepEqual(await callback.auth.inspect(),{signedIn:true,aal:'aal2',uid:USER});
    assert.ok(!JSON.stringify([...first.tab.m]).includes(TOKEN));assert.ok(!JSON.stringify([...first.tab.m]).includes('fixture-refresh'));
    assert.equal(first.tab.m.size,1); // per-tab non-secret correlation ID only
    assert.equal(await callback.auth.complete(),false);assert.equal(callback.exchanges(),1);
    await callback.auth.signOut();assert.deepEqual(await callback.auth.inspect(),{signedIn:false,aal:null});
});
test('unbound code, fragment token, duplicate code and provider errors cannot exchange',async()=>{
    for(const suffix of ['?code='+CODE,'#access_token=fixture','?code='+CODE+'&code=second','?error=fixture']){
        const f=fixture({href:CALLBACK+suffix});await assert.rejects(f.auth.complete(),/CALLBACK_UNAVAILABLE/);assert.equal(f.exchanges(),0);
    }
});
test('PKCE storage validates key/value types; session records are memory only',()=>{
    const tab=tabStore(),s=createPreviewStorage(tab,()=>TAB,()=>1000);
    assert.throws(()=>s.storage.setItem(s.key+'-code-verifier',JSON.stringify({access_token:TOKEN})),/PKCE_STORAGE_INVALID/);
    s.storage.setItem(s.key,JSON.stringify({access_token:TOKEN}));assert.ok(s.storage.getItem(s.key).includes(TOKEN));
    assert.ok(!JSON.stringify([...tab.m]).includes(TOKEN));
    s.storage.setItem(s.key+'-code-verifier',JSON.stringify('x'.repeat(64)));
    assert.ok(s.storage.getItem(s.key+'-code-verifier'));s.clearAll();assert.equal(s.storage.getItem(s.key),null);assert.equal(tab.m.size,1);
});

test('locked official SDK generates exact Google, GitHub and custom Yahoo PKCE URLs without network',async()=>{
    const {createClient}=await import('./auth-sdk/node_modules/@supabase/supabase-js/dist/index.mjs');
    const old=globalThis.fetch;globalThis.fetch=async()=>{throw Error('Unexpected network in SDK URL test');};
    try{
        for(const provider of ['google','github','custom:yahoo']){
            const tab=tabStore();let redirect;
            const auth=createPreviewAuth({config,location:{origin:ORIGIN,pathname:'/migration-preview',href:CALLBACK,assign:v=>{redirect=v;}},
                history:{replaceState(){}},tabStorage:tab,randomId:()=>crypto.randomUUID(),createClient});
            await auth.start(provider);const url=new URL(redirect);
            assert.equal(url.origin,SB);assert.equal(url.pathname,'/auth/v1/authorize');
            assert.equal(url.searchParams.get('provider'),provider);assert.equal(url.searchParams.get('redirect_to'),CALLBACK);
            assert.ok(tab.m.size>=3);auth.dispose();
        }
    }finally{globalThis.fetch=old;}
});
