import test from 'node:test';
import assert from 'node:assert/strict';
import {createFaradDualAuthClient,createFaradReviewedLinkSdk,createPkceMemoryStorage,bindFaradLegacySession,FARAD_LINK_ORIGIN,FARAD_LINK_API,FARAD_LINK_AUTH} from './identity-link-client.mjs';
const OWNER='11111111-1111-4111-8111-111111111111',OTHER='22222222-2222-4222-8222-222222222222',REQUEST='33333333-3333-4333-8333-333333333333',FACTOR='44444444-4444-4444-8444-444444444444';
const NOW=Date.parse('2026-12-27T01:24:00Z'),nonce='N'.repeat(43),begin={requestId:REQUEST,nonce,scope:'praehire',expiresAt:new Date(NOW+120000).toISOString()};
const config={enabled:true,mode:'reviewed-dual-auth-pilot',origin:FARAD_LINK_ORIGIN,actualOrigin:FARAD_LINK_ORIGIN};
const response=(status,data)=>({status,redirected:false,headers:{get:k=>k==='content-type'?'application/json':k==='cache-control'?'no-store':null},text:async()=>JSON.stringify(data)});
const reject=(fn,code)=>assert.rejects(fn,e=>e.code===code);
function fixture({reply=begin,proofReply={requestId:REQUEST,status:'pending-operator-review'}}={}){
 const calls=[],source={uid:'legacy-uid',token:'legacy.jwt.fixture'},target={owner:OWNER,token:'target.jwt.fixture'},state={now:NOW,count:0};
 const legacy={currentUid:()=>source.uid,freshToken:async()=>{state.count++;return source.token;}};
 const link=createFaradDualAuthClient({...config,legacy,target:{verifiedAal2Session:async()=>({...target})},clock:()=>state.now,fetchImpl:async(url,opts)=>{calls.push({url,...opts});return url.endsWith('/begin')?response(200,reply):response(202,proofReply);}});
 return {link,calls,state,source,target};
}
test('disabled by default, rejects wrong origin and nonpilot mode',()=>{
 for(const patch of [{enabled:false},{mode:'production'},{actualOrigin:'https://other.example'},{origin:'http://localhost:4173'}])assert.throws(()=>createFaradDualAuthClient({...config,...patch}),e=>e.code==='PILOT_DISABLED');
});
test('explicit separate consents, no Firebase token before proof, exact fixed routes and pending-only status',async()=>{
 const f=fixture();await reject(()=>f.link.begin(), 'CONSENT_REQUIRED');await reject(()=>f.link.begin({consent:true,scope:'prachat'}),'CONSENT_REQUIRED');assert.equal(f.calls.length,0);
 const started=await f.link.begin({consent:true});assert.deepEqual(started,{scope:'praehire',expiresAt:begin.expiresAt,status:'consent-proof-required'});assert.equal(f.state.count,0);assert.equal(f.calls[0].url,FARAD_LINK_API+'/v7/identity/praehire/begin');assert.deepEqual(JSON.parse(f.calls[0].body),{});
 await reject(()=>f.link.submit({consent:false}),'CONSENT_REQUIRED');await reject(()=>f.link.submit({consent:true,owner:OTHER}),'CONSENT_REQUIRED');assert.equal(f.calls.length,1);
 const result=await f.link.submit({consent:true});assert.deepEqual(result,{requestId:REQUEST,status:'pending-operator-review'});assert.equal(f.state.count,1);assert.equal(f.calls.length,2);assert.equal(f.calls[1].url,FARAD_LINK_API+'/v7/identity/praehire/proof');assert.equal(f.calls[1].headers.Authorization,'Bearer target.jwt.fixture');assert.deepEqual(JSON.parse(f.calls[1].body),{requestId:REQUEST,nonce,firebaseToken:'legacy.jwt.fixture',consent:true});assert.equal(f.calls[1].redirect,'error');assert.equal(f.calls[1].cache,'no-store');assert.equal(f.calls[1].credentials,'omit');
 await reject(()=>f.link.submit({consent:true}),'LINK_NOT_ACTIVE');
});
test('reject wrong-scope, expired, malformed and privileged-extra begin responses',async()=>{
 for(const reply of [{...begin,scope:'prachat'},{...begin,expiresAt:new Date(NOW-1).toISOString()},{...begin,nonce:'bad'},{...begin,owner:OTHER}]){
  const f=fixture({reply});await reject(()=>f.link.begin({consent:true}),'LINK_RESPONSE');assert.equal(f.state.count,0);
 }
});
test('both accounts and exact target session must remain unchanged before proof',async()=>{
 for(const mutate of [f=>f.target.owner=OTHER,f=>f.target.token='new.jwt.fixture',f=>f.source.uid='foreign-uid',f=>f.state.now=NOW+300000]){
  const f=fixture();await f.link.begin({consent:true});mutate(f);await assert.rejects(()=>f.link.submit({consent:true}));assert.equal(f.calls.length,1);assert.equal(f.state.count,0);
 }
});
test('cancel during in-flight begin/proof aborts and clears; proof outcome may be pending',async()=>{
 let resolve,started;const waiting=new Promise(r=>started=r);const legacy={currentUid:()=> 'legacy',freshToken:async()=> 'legacy.jwt.token'},target={verifiedAal2Session:async()=>({owner:OWNER,token:'target.jwt.token'})};
 const link=createFaradDualAuthClient({...config,legacy,target,clock:()=>NOW,fetchImpl:async(url,{signal})=>{started(signal);return new Promise(r=>resolve=r);}});
 const pending=link.begin({consent:true}),signal=await waiting;assert.deepEqual(link.cancel(),{status:'cancelled-locally',reviewMayBePending:false});assert.equal(signal.aborted,true);resolve(response(200,begin));await reject(()=>pending,'LINK_CANCELLED');
 let proofStarted,proofResolve;const waitProof=new Promise(r=>proofStarted=r);
 const next=createFaradDualAuthClient({...config,legacy,target,clock:()=>NOW,fetchImpl:async(url,{signal})=>url.endsWith('/begin')?response(200,begin):new Promise(r=>{proofResolve=r;proofStarted(signal);})});
 await next.begin({consent:true});const p=next.submit({consent:true}),proofSignal=await waitProof;assert.deepEqual(next.cancel(),{status:'cancelled-locally',reviewMayBePending:true});assert.equal(proofSignal.aborted,true);proofResolve(response(202,{requestId:REQUEST,status:'pending-operator-review'}));await reject(()=>p,'LINK_CANCELLED');
});
test('no success inferred from unexpected proof status or returned privilege',async()=>{
 for(const proofReply of [{requestId:REQUEST,status:'approved'},{requestId:OTHER,status:'pending-operator-review'},{requestId:REQUEST,status:'pending-operator-review',role:'admin'}]){
  const f=fixture({proofReply});await f.link.begin({consent:true});await reject(()=>f.link.submit({consent:true}),'LINK_RESPONSE');assert.equal(f.link.cancel().reviewMayBePending,true);
 }
});
test('legacy binding uses existing authenticated user and forces fresh token, refuses a switched account',async()=>{
 const auth={currentUser:{uid:'legacy',getIdToken:async refresh=>{assert.equal(refresh,true);return 'legacy.jwt.token';}}};
 const legacy=bindFaradLegacySession(auth);assert.equal(await legacy.freshToken('legacy'),'legacy.jwt.token');
 await reject(()=>legacy.freshToken('other'),'LEGACY_SESSION_CHANGED');
 auth.currentUser.getIdToken=async()=>{auth.currentUser={uid:'other'};return 'legacy.jwt.token';};await reject(()=>legacy.freshToken('legacy'),'LEGACY_REAUTH_REQUIRED');
});
const store=()=>{const map=new Map();return {map,getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
test('PKCE verifier alone persists across callback, session/token material stays memory-only',()=>{
 const s=store(),first=createPkceMemoryStorage(s);first.setItem('prae-praehire-link-pilot','fixture-token');const flow='a'.repeat(32),value=JSON.stringify('v'.repeat(43));first.setItem('prae-praehire-link-pilot-code-verifier',value);first.setItem('prae-praehire-link-pilot-flows-code-verifier',JSON.stringify([flow]));first.setItem('prae-praehire-link-pilot-flow-'+flow+'-code-verifier',value);assert.equal(s.map.size,3);assert.equal(createPkceMemoryStorage(s).getItem('prae-praehire-link-pilot'),null);assert.equal(createPkceMemoryStorage(s).pendingFlow(),flow);assert.equal(createPkceMemoryStorage(s).getItem('prae-praehire-link-pilot-code-verifier'),value);assert.throws(()=>first.setItem('prae-praehire-link-pilot-flow-'+flow+'-code-verifier',JSON.stringify({access_token:'secret'})));first.clearPkce();assert.equal(s.map.size,0);assert.throws(()=>first.setItem('unrelated','x'));
});
function sdkFixture(verifiedProviders=[]){
 const events=[],session={user:{id:OWNER},access_token:'target.jwt.token'},state={aal:'aal1',factors:[]};let sdkStorage;const flowId='a'.repeat(32);
 const ok=data=>Promise.resolve({data,error:null});
 const auth={getSession:()=>ok({session}),getUser:()=>ok({user:session.user}),signInWithOAuth:({provider,options})=>{events.push({provider,options});sdkStorage.setItem('prae-praehire-link-pilot-code-verifier',JSON.stringify('v'.repeat(43)));sdkStorage.setItem('prae-praehire-link-pilot-flows-code-verifier',JSON.stringify([flowId]));sdkStorage.setItem('prae-praehire-link-pilot-flow-'+flowId+'-code-verifier',JSON.stringify('v'.repeat(43)));return ok({flowId,url:FARAD_LINK_AUTH+'/auth/v1/authorize?provider='+provider+'&redirect_to='+encodeURIComponent(options.redirectTo)+'&code_challenge=fixture&code_challenge_method=s256'});},exchangeCodeForSession:(code,options)=>{assert.equal(options.flowId,flowId);events.push({code});return ok({session});},signOut:()=>ok({}),mfa:{getAuthenticatorAssuranceLevel:()=>ok({currentLevel:state.aal}),listFactors:()=>ok({totp:state.factors}),challengeAndVerify:()=>{state.aal='aal2';return ok({});},enroll:()=>ok({id:FACTOR,type:'totp',totp:{uri:'otpauth://totp/fixture',secret:'fixture-secret'}})}};
 const sdk=createFaradReviewedLinkSdk({...config,createClient:(url,key,options)=>{assert.equal(url,FARAD_LINK_AUTH);assert.equal(options.auth.flowType,'pkce');assert.equal(options.auth.autoRefreshToken,false);assert.equal(options.auth.detectSessionInUrl,false);sdkStorage=options.auth.storage;return {auth};},publishableKey:'sb_publishable_fixture_only_1234567890',verifiedProviders,sessionStore:store(),authFetch:async()=>{throw Error('No network');},legacyAuth:{currentUser:{uid:'legacy',getIdToken:async()=> 'legacy.jwt.fixture'}},fetchImpl:async()=>response(503,{})});
 return {sdk,events,state};
}
test('no provider enabled by default; only explicit verified Google, GitHub and custom Yahoo may start PKCE',async()=>{
 const a=sdkFixture();assert.deepEqual(a.sdk.providers,[]);for(const provider of ['github','custom:yahoo','google','yahoo','custom:other'])await reject(()=>a.sdk.startOAuth(provider),'PROVIDER_NOT_VERIFIED');assert.equal(a.events.length,0);for(const unverified of ['facebook','yahoo','custom:Yahoo','custom:other'])assert.throws(()=>sdkFixture([unverified]));
 const g=sdkFixture(['google']);const gr=await g.sdk.startOAuth('google');assert.match(gr.authorizationUrl,/provider=google/);assert.equal(g.events[0].options.redirectTo,FARAD_LINK_ORIGIN+'/migration/identity');assert.equal((await g.sdk.completeOAuth('fixture-code')).status,'mfa-required');
 const b=sdkFixture(['github']);const result=await b.sdk.startOAuth('github');assert.match(result.authorizationUrl,/\/auth\/v1\/authorize/);assert.equal(b.events[0].options.skipBrowserRedirect,true);assert.equal((await b.sdk.completeOAuth('fixture-code')).status,'mfa-required');
 const c=sdkFixture(['custom:yahoo']);await reject(()=>c.sdk.startOAuth('github'),'PROVIDER_NOT_VERIFIED');const custom=await c.sdk.startOAuth('custom:yahoo');assert.match(custom.authorizationUrl,/provider=custom:yahoo/);assert.equal(c.events[0].provider,'custom:yahoo');assert.equal(c.events[0].options.scopes,undefined);assert.equal(c.events[0].options.queryParams,undefined);assert.equal((await c.sdk.completeOAuth('fixture-code')).status,'mfa-required');
});
test('fresh AAL2 gate and TOTP enrollment/verification are target-session scoped',async()=>{
 const {sdk,state}=sdkFixture(['github']);await reject(()=>sdk.link.begin({consent:true}),'TARGET_MFA_REQUIRED');await reject(()=>sdk.verifyTotp(FACTOR,'123456'),'TARGET_MFA_REQUIRED');await reject(()=>sdk.beginTotpEnrollment(),'CONSENT_REQUIRED');
 const enrollment=await sdk.beginTotpEnrollment({consent:true});assert.equal(enrollment.factorId,FACTOR);await reject(()=>sdk.verifyEnrollment(OTHER,'123456'),'MFA_ENROLLMENT');assert.deepEqual(await sdk.verifyEnrollment(FACTOR,'123456'),{assurance:'aal2'});
 state.factors=[{id:FACTOR,status:'verified'}];assert.deepEqual(await sdk.listVerifiedTotp(),[{id:FACTOR}]);assert.deepEqual(await sdk.verifyTotp(FACTOR,'123456'),{assurance:'aal2'});await sdk.signOut();
});
