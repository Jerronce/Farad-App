// Unmounted Farad identity-link pilot. The deployed Firebase account path is unchanged.
// No database write, provider credentials, private service key or implicit UI navigation.
import {createFaradCloudClient} from '../src/cloud/client.mjs';
export const FARAD_LINK_ORIGIN='https://farad.praetechnologies.online';
export const FARAD_LINK_API='https://prae-backend-staging.onrender.com';
export const FARAD_LINK_AUTH='https://ghilioncpsqcaixzppid.supabase.co';
export const FARAD_PREVIEW_ORIGIN='https://migration-preview.prae-farad-ai.pages.dev';
const CALLBACK=FARAD_LINK_ORIGIN+'/migration/identity';
const PREVIEW_CALLBACK=FARAD_PREVIEW_ORIGIN+'/migration-preview';
const KEY='prae-farad-link-pilot';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const JWT=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const SOURCE_UID=/^[^/\x00-\x1f]{1,128}$/;
const NONCE=/^[A-Za-z0-9_-]{43}$/;
const fail=code=>Object.assign(Error('Farad account-link request could not be completed.'),{code});
const shape=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length===keys.length&&keys.every(k=>Object.hasOwn(value,k));
const tokenOk=(x,n)=>typeof x==='string'&&x.length<=n&&JWT.test(x);
function approved({enabled,mode,origin,actualOrigin}){
 if(enabled!==true||origin!==actualOrigin)throw fail('PILOT_DISABLED');
 if(mode==='reviewed-dual-auth-pilot'&&origin===FARAD_LINK_ORIGIN)return CALLBACK;
 if(mode==='cloudflare-migration-preview'&&origin===FARAD_PREVIEW_ORIGIN)return PREVIEW_CALLBACK;
 throw fail('PILOT_DISABLED');
}
// Supabase SDK owns PKCE. Persist only SDK's temporary verifier across an OAuth
// redirect; access/refresh tokens and user details remain in an isolated memory map.
export function createPkceMemoryStorage(sessionStore){
 const memory=new Map(),verifier=KEY+'-code-verifier',index=KEY+'-flows-code-verifier',flowPattern=/^[a-f0-9]{32}$/;
 const slot=id=>KEY+'-flow-'+id+'-code-verifier',slotPattern=/^prae-farad-link-pilot-flow-[a-f0-9]{32}-code-verifier$/;
 if(!sessionStore||typeof sessionStore.getItem!=='function'||typeof sessionStore.setItem!=='function'||typeof sessionStore.removeItem!=='function')throw fail('PKCE_STORAGE_REQUIRED');
 const isVerifier=k=>k===verifier||k===index||slotPattern.test(k);
 const ok=k=>k===KEY||k===KEY+'-user'||isVerifier(k);
 const ids=()=>{try{const parsed=JSON.parse(sessionStore.getItem(index)||'[]');return Array.isArray(parsed)&&parsed.length<=5&&parsed.every(x=>flowPattern.test(x))?[...new Set(parsed)]:[];}catch{return [];}};
 function validVerifier(k,v){
  if(typeof v!=='string'||v.length>512)return false;
  try{const parsed=JSON.parse(v);if(k===index)return Array.isArray(parsed)&&parsed.length<=5&&parsed.every(x=>typeof x==='string'&&flowPattern.test(x));
   return typeof parsed==='string'&&/^[A-Za-z0-9._~-]{43,128}$/.test(parsed);
  }catch{return false;}
 }
 return Object.freeze({
  getItem(k){if(!ok(k))return null;if(!isVerifier(k))return memory.get(k)??null;const v=sessionStore.getItem(k);return validVerifier(k,v)?v:null;},
  setItem(k,v){if(!ok(k))throw fail('STORAGE_SCOPE');if(isVerifier(k)){if(!validVerifier(k,v))throw fail('PKCE_STORAGE');sessionStore.setItem(k,v);}else memory.set(k,v);},
  removeItem(k){if(!ok(k))return;if(isVerifier(k))sessionStore.removeItem(k);else memory.delete(k);},
  pendingFlow(){const all=ids();return all.length===1&&validVerifier(slot(all[0]),sessionStore.getItem(slot(all[0])))?all[0]:null;},
  clearPkce(){for(const id of ids())sessionStore.removeItem(slot(id));sessionStore.removeItem(index);sessionStore.removeItem(verifier);}
 });
}
// Existing Firebase session only: login/reauthentication remains in the existing UI.
export function bindFaradLegacySession(firebaseAuth){
 if(!firebaseAuth||typeof firebaseAuth!=='object')throw fail('LEGACY_AUTH_REQUIRED');
 return Object.freeze({
  currentUid(){const id=firebaseAuth.currentUser?.uid;return typeof id==='string'&&SOURCE_UID.test(id)?id:null;},
  async freshToken(expectedUid){
   const user=firebaseAuth.currentUser;if(user?.uid!==expectedUid||typeof user?.getIdToken!=='function')throw fail('LEGACY_SESSION_CHANGED');
   try{const token=await user.getIdToken(true);if(firebaseAuth.currentUser?.uid!==expectedUid||!tokenOk(token,8192))throw fail('LEGACY_SESSION_CHANGED');return token;}catch{throw fail('LEGACY_REAUTH_REQUIRED');}
  }
 });
}
// Source project is pinned by the protected backend; client supplies no UID/project.
// A target SDK configured for this reviewed pilot only is injected by the factory.
export function createFaradDualAuthClient({enabled=false,mode='',origin='',actualOrigin='',legacy,target,fetchImpl=globalThis.fetch,clock=Date.now}={}){
 approved({enabled,mode,origin,actualOrigin});
 if(typeof legacy?.currentUid!=='function'||typeof legacy?.freshToken!=='function'||typeof target?.verifiedAal2Session!=='function'||typeof fetchImpl!=='function')throw fail('PILOT_CONFIGURATION');
 let active=null,operation=null,generation=0,proofDispatched=false;
 function cancel(){generation++;active=null;operation?.abort();operation=null;const mayBePending=proofDispatched;proofDispatched=false;return {status:'cancelled-locally',reviewMayBePending:mayBePending};}
 function unchanged(rev){if(rev!==generation)throw fail('LINK_CANCELLED');}
 async function call(action,token,body,rev){
  unchanged(rev);const controller=new AbortController();operation=controller;
  const timer=setTimeout(()=>controller.abort(),12000);
  try{
   if(action==='proof')proofDispatched=true;
   const r=await fetchImpl(FARAD_LINK_API+'/v7/identity/farad/'+action,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});
   unchanged(rev);
   if(r.status!==(action==='begin'?200:202)||r.redirected===true||!r.headers.get('content-type')?.toLowerCase().startsWith('application/json')||!r.headers.get('cache-control')?.toLowerCase().includes('no-store'))throw fail('LINK_REJECTED');
   const len=r.headers.get('content-length');if(len!==null&&(!/^\d+$/.test(len)||Number(len)>4096))throw fail('LINK_RESPONSE');
   const raw=await r.text();unchanged(rev);if(raw.length>4096)throw fail('LINK_RESPONSE');
   return JSON.parse(raw);
  }catch(e){unchanged(rev);throw fail(e?.code==='LINK_REJECTED'?'LINK_REJECTED':'LINK_UNAVAILABLE');}finally{clearTimeout(timer);if(operation===controller)operation=null;}
 }
 async function identity(){
  try{const s=await target.verifiedAal2Session();if(!UUID.test(s?.owner||'')||!tokenOk(s?.token,4096))throw fail('TARGET_MFA_REQUIRED');return s;}catch{throw fail('TARGET_MFA_REQUIRED');}
 }
 return Object.freeze({
  async begin(options={}){
   if(!shape(options,['consent'])||options.consent!==true)throw fail('CONSENT_REQUIRED');
   if(operation||active||proofDispatched)throw fail('LINK_ALREADY_ACTIVE');
   const rev=++generation,uid=legacy.currentUid();if(typeof uid!=='string'||!SOURCE_UID.test(uid))throw fail('LEGACY_AUTH_REQUIRED');
   const session=await identity();unchanged(rev);if(legacy.currentUid()!==uid)throw fail('LEGACY_SESSION_CHANGED');
   const data=await call('begin',session.token,{},rev);
   if(!shape(data,['requestId','nonce','expiresAt','scope'])||!UUID.test(data.requestId)||!NONCE.test(data.nonce)||data.scope!=='farad'||!Number.isFinite(Date.parse(data.expiresAt))||Date.parse(data.expiresAt)<=clock()||Date.parse(data.expiresAt)>clock()+310000)throw fail('LINK_RESPONSE');
   unchanged(rev);if(legacy.currentUid()!==uid)throw fail('LEGACY_SESSION_CHANGED');
   active={uid,owner:session.owner,token:session.token,requestId:data.requestId,nonce:data.nonce,expiresAt:Date.parse(data.expiresAt)};
   return {scope:'farad',expiresAt:data.expiresAt,status:'consent-proof-required'};
  },
  async submit(options={}){
   if(!shape(options,['consent'])||options.consent!==true)throw fail('CONSENT_REQUIRED');if(operation||!active)throw fail('LINK_NOT_ACTIVE');
   const challenge=active,rev=++generation;active=null;
   if(challenge.expiresAt<=clock()||legacy.currentUid()!==challenge.uid)throw fail('LINK_EXPIRED_OR_CHANGED');
   const session=await identity();unchanged(rev);
   // Exact access-token equality is conservative: a refreshed or switched session
   // must start a fresh challenge. The server independently verifies session_id.
   if(session.owner!==challenge.owner||session.token!==challenge.token)throw fail('TARGET_SESSION_CHANGED');
   let firebaseToken;try{firebaseToken=await legacy.freshToken(challenge.uid);}catch{unchanged(rev);throw fail('LEGACY_REAUTH_REQUIRED');}unchanged(rev);
   if(legacy.currentUid()!==challenge.uid||challenge.expiresAt<=clock()||!tokenOk(firebaseToken,8192))throw fail('LEGACY_REAUTH_REQUIRED');
   const finalSession=await identity();unchanged(rev);
   if(finalSession.owner!==challenge.owner||finalSession.token!==challenge.token||legacy.currentUid()!==challenge.uid||challenge.expiresAt<=clock())throw fail('TARGET_SESSION_CHANGED');
   const data=await call('proof',session.token,{requestId:challenge.requestId,nonce:challenge.nonce,firebaseToken,consent:true},rev);
   if(!shape(data,['requestId','status'])||data.requestId!==challenge.requestId||data.status!=='pending-operator-review')throw fail('LINK_RESPONSE');
   proofDispatched=false;return {requestId:data.requestId,status:data.status};
  },
  cancel
 });
}
// SDK extension is separate from local fixture mode and uses the exact staging project.
// No provider is enabled by default; GitHub and exact custom:yahoo are admitted only after verified config.
export function createFaradReviewedLinkSdk({createClient,enabled=false,mode='',origin='',actualOrigin=globalThis.location?.origin,publishableKey,verifiedProviders=[],sessionStore=globalThis.sessionStorage,legacyAuth,fetchImpl=globalThis.fetch,authFetch=globalThis.fetch}={}){
 const callback=approved({enabled,mode,origin,actualOrigin});
 if(typeof createClient!=='function'||typeof authFetch!=='function'||!/^sb_publishable_[A-Za-z0-9_-]{15,200}$/.test(publishableKey||'')||!Array.isArray(verifiedProviders)||verifiedProviders.some(p=>!['google','github','custom:yahoo'].includes(p))||new Set(verifiedProviders).size!==verifiedProviders.length)throw fail('PILOT_CONFIGURATION');
 const providers=Object.freeze([...verifiedProviders]);
 const storage=createPkceMemoryStorage(sessionStore);
 const sdk=createClient(FARAD_LINK_AUTH,publishableKey,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:false,detectSessionInUrl:false,storageKey:KEY,storage},global:{fetch:authFetch}});
 const check=async p=>{try{const r=await p;if(r.error)throw fail('AUTH_FAILED');return r.data;}catch{throw fail('AUTH_FAILED');}};
 async function current(){
  const {session}=await check(sdk.auth.getSession());if(!tokenOk(session?.access_token,4096))throw fail('TARGET_AUTH_REQUIRED');
  const {user}=await check(sdk.auth.getUser(session.access_token));if(!UUID.test(user?.id||'')||user.id!==session.user?.id||user.is_anonymous===true)throw fail('TARGET_AUTH_REQUIRED');
  return {owner:user.id,token:session.access_token};
 }
 const target={async verifiedAal2Session(){const first=await current();const a=await check(sdk.auth.mfa.getAuthenticatorAssuranceLevel());const next=await current();if(a?.currentLevel!=='aal2'||first.owner!==next.owner||first.token!==next.token)throw fail('TARGET_MFA_REQUIRED');return next;}};
 const cloud=createFaradCloudClient({origin,verifiedSession:()=>target.verifiedAal2Session(),fetchImpl});
 let enrollment=null,oauthStarting=false;
 const link=createFaradDualAuthClient({enabled,mode,origin,actualOrigin,legacy:bindFaradLegacySession(legacyAuth),target,fetchImpl});
 return Object.freeze({
  providers,link,cloud,
  async startOAuth(provider){
   if(!providers.includes(provider))throw fail('PROVIDER_NOT_VERIFIED');if(oauthStarting)throw fail('AUTH_ALREADY_ACTIVE');cloud.clear();link.cancel();enrollment=null;oauthStarting=true;storage.clearPkce();
   let result;try{result=await check(sdk.auth.signInWithOAuth({provider,options:{redirectTo:callback,skipBrowserRedirect:true}}));}catch(e){storage.clearPkce();throw e;}finally{oauthStarting=false;}
   const {url,flowId}=result;if(!/^[a-f0-9]{32}$/.test(flowId||'')||storage.pendingFlow()!==flowId){storage.clearPkce();throw fail('AUTH_CALLBACK');}
   let parsed;try{parsed=new URL(url);}catch{throw fail('AUTH_REDIRECT');}
   if(parsed.origin!==FARAD_LINK_AUTH||parsed.pathname!=='/auth/v1/authorize'||parsed.username||parsed.password||parsed.hash||parsed.searchParams.get('provider')!==provider||parsed.searchParams.get('redirect_to')!==callback||parsed.searchParams.get('code_challenge_method')?.toLowerCase()!=='s256'||!parsed.searchParams.get('code_challenge'))throw fail('AUTH_REDIRECT');
   return {authorizationUrl:parsed.href}; // caller must explicitly navigate; no popup or redirect initiated here
  },
  async completeOAuth(code){
   if(!providers.length||typeof code!=='string'||!/^[A-Za-z0-9_-]{8,200}$/.test(code))throw fail('AUTH_CALLBACK');link.cancel();enrollment=null;
   const flowId=storage.pendingFlow();if(!flowId||oauthStarting)throw fail('AUTH_CALLBACK');oauthStarting=true;try{await check(sdk.auth.exchangeCodeForSession(code,{flowId}));await current();return {status:'mfa-required'};}finally{storage.clearPkce();oauthStarting=false;}
  },
  async listVerifiedTotp(){await current();const factors=await check(sdk.auth.mfa.listFactors());return (factors?.totp||[]).filter(f=>UUID.test(f.id||'')&&f.status==='verified').map(f=>({id:f.id}));},
  async verifyTotp(factorId,code){
   if(!UUID.test(factorId||'')||!/^\d{6}$/.test(code||''))throw fail('TARGET_MFA_REQUIRED');
   link.cancel();const before=await current(),factors=await check(sdk.auth.mfa.listFactors());
   if(!factors?.totp?.some(f=>f.id===factorId&&f.status==='verified'))throw fail('TARGET_MFA_REQUIRED');
   await check(sdk.auth.mfa.challengeAndVerify({factorId,code}));const after=await target.verifiedAal2Session();
   if(before.owner!==after.owner)throw fail('TARGET_SESSION_CHANGED');return {assurance:'aal2'};
  },
  async beginTotpEnrollment({consent=false}={}){
   if(consent!==true)throw fail('CONSENT_REQUIRED');link.cancel();const before=await current();const factors=await check(sdk.auth.mfa.listFactors());
   if(factors?.totp?.some(f=>f.status==='verified')||enrollment)throw fail('MFA_FACTOR_EXISTS');
   const data=await check(sdk.auth.mfa.enroll({factorType:'totp',friendlyName:'Farad account migration'}));const after=await current();
   if(before.owner!==after.owner||before.token!==after.token||data?.type!=='totp'||!UUID.test(data.id||'')||!/^otpauth:\/\/totp\//.test(data.totp?.uri||'')||typeof data.totp?.secret!=='string')throw fail('MFA_ENROLLMENT');
   enrollment={owner:before.owner,factorId:data.id};return {factorId:data.id,uri:data.totp.uri,secret:data.totp.secret}; // show privately in authenticator enrollment UI; do not log or persist
  },
  async verifyEnrollment(factorId,code){
   if(!enrollment||factorId!==enrollment.factorId||!/^\d{6}$/.test(code||''))throw fail('MFA_ENROLLMENT');const before=await current();if(before.owner!==enrollment.owner)throw fail('TARGET_SESSION_CHANGED');
   await check(sdk.auth.mfa.challengeAndVerify({factorId,code}));const after=await target.verifiedAal2Session();if(after.owner!==before.owner)throw fail('TARGET_SESSION_CHANGED');enrollment=null;return {assurance:'aal2'};
  },
  async signOut(){cloud.clear();link.cancel();enrollment=null;await check(sdk.auth.signOut({scope:'local'}));storage.removeItem(KEY);storage.clearPkce();}
 });
}
