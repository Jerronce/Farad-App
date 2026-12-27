// Unmounted, staging-only v7 identity-link rehearsal. No production imports.
// Never creates accounts, enrolls factors, grants membership or company operator role, retries a proof, stores tokens or changes traffic.
export const API='https://prae-backend-staging.onrender.com';
export const SCOPE='company';
export const ORIGIN='https://praetechnologies.online';
const PROJECT='praehire-ai';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const jwt=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const nonce=/^[A-Za-z0-9_-]{43}$/;
const refuse=()=>Error('Identity proof unavailable. Sign in to both approved accounts and verify your current session.');
const validToken=(x,max)=>typeof x==='string'&&x.length<=max&&jwt.test(x);
const keys=(v,expected)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===expected.length&&expected.every(k=>Object.hasOwn(v,k));

// SDK interfaces are injected; browser callers must use own Company auth and canonical origin.
// Synthetic transport is mandatory. Actual v7 server is not deployed. No default fetch.
export function createCompanyIdentityProof({mode, firebaseAuth, supabase, transport, reauthenticate, now=Date.now}={}){
 if(mode!=='reviewed-dual-auth-pilot'||!firebaseAuth||!supabase?.auth||typeof transport!=='function'||typeof reauthenticate!=='function')throw refuse();
 let active=null,epoch=0;
 function invalidate(){epoch++;active?.abort();}
 async function requestLink({consent,totp}={}){
  if(consent!==true||active||!/^\d{6}$/.test(totp??''))throw refuse();
  const controller=new AbortController(),captured=epoch;active=controller;
  let fb,source,destination;
  function check(){if(controller.signal.aborted||epoch!==captured||firebaseAuth.currentUser!==fb||firebaseAuth.currentUser?.uid!==source?.uid)throw refuse();}
  async function verifyTarget(expected){
   const first=await supabase.auth.getSession(),session=first.data?.session;
   if(first.error||!uuid.test(session?.user?.id??'')||!validToken(session?.access_token,4096))throw refuse();
   if(expected&&(expected.owner!==session.user.id||expected.token!==session.access_token))throw refuse();
   const user=await supabase.auth.getUser(session.access_token);
   const aal=await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
   const last=await supabase.auth.getSession();
   if(user.error||user.data?.user?.id!==session.user.id||aal.error||aal.data?.currentLevel!=='aal2'||
    !Array.isArray(aal.data?.currentAuthenticationMethods)||!aal.data.currentAuthenticationMethods.some(m=>m?.method==='totp'&&Number.isInteger(m.timestamp)&&m.timestamp>=Math.floor(now()/1000)-300&&m.timestamp<=Math.floor(now()/1000)+30)||
    last.error||last.data?.session?.access_token!==session.access_token||last.data?.session?.user?.id!==session.user.id)throw refuse();
   return {owner:session.user.id,token:session.access_token};
  }
  async function post(action,body,status){
   check();
   const response=await transport(API+'/v7/identity/'+SCOPE+'/'+action,{method:'POST',headers:{Authorization:'Bearer '+destination.token,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',credentials:'omit',cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});
   check();if(response.status!==status)throw refuse();
   const value=await response.json();check();return value;
  }
  try{
   fb=firebaseAuth.currentUser;
   if(!fb||typeof fb.uid!=='string'||!fb.uid||fb.uid.length>128||fb.isAnonymous===true||typeof fb.getIdTokenResult!=='function')throw refuse();
   const originalUid=fb.uid;
   const reauth=await reauthenticate(fb); // UI must use Firebase's official reauthentication for its actual provider.
   if(reauth?.user?.uid!==originalUid||firebaseAuth.currentUser!==fb||epoch!==captured||controller.signal.aborted)throw refuse();
   const result=await fb.getIdTokenResult(true),claims=result?.claims,authTime=Date.parse(result?.authTime??'');
   if(!validToken(result?.token,8192)||claims?.aud!==PROJECT||claims?.iss!=='https://securetoken.google.com/'+PROJECT||claims?.sub!==originalUid||!Number.isFinite(authTime)||authTime<now()-300000||authTime>now()+30000)throw refuse();
   source={uid:originalUid,token:result.token};check();
   const starting=await supabase.auth.getSession(),targetOwner=starting.data?.session?.user?.id;
   if(starting.error||!uuid.test(targetOwner??'')||!validToken(starting.data?.session?.access_token,4096))throw refuse();
   const factors=await supabase.auth.mfa.listFactors();check();
   if(factors.error||factors.data?.totp?.length!==1||factors.data.totp[0].status!=='verified')throw refuse();
   const beforeMfa=await supabase.auth.getSession();check();
   if(beforeMfa.error||beforeMfa.data?.session?.user?.id!==targetOwner||beforeMfa.data?.session?.access_token!==starting.data?.session?.access_token)throw refuse();
   const mfa=await supabase.auth.mfa.challengeAndVerify({factorId:factors.data.totp[0].id,code:totp});totp=undefined;
   if(mfa.error)throw refuse();check();
   destination=await verifyTarget();if(destination.owner!==targetOwner)throw refuse();check();
   const challenge=await post('begin',{},200);
   if(!keys(challenge,['requestId','nonce','expiresAt','scope'])||challenge.scope!==SCOPE||!uuid.test(challenge.requestId??'')||!nonce.test(challenge.nonce??'')||!Number.isFinite(Date.parse(challenge.expiresAt))||Date.parse(challenge.expiresAt)<=now()||Date.parse(challenge.expiresAt)>now()+310000)throw refuse();
   await verifyTarget(destination);check();
   if(await fb.getIdToken(false)!==source.token)throw refuse();check();
   if(Date.parse(challenge.expiresAt)<=now())throw refuse();
   const receipt=await post('proof',{requestId:challenge.requestId,nonce:challenge.nonce,firebaseToken:source.token,consent:true},202);
   await verifyTarget(destination);check();
   if(await fb.getIdToken(false)!==source.token)throw refuse();check();
   if(!keys(receipt,['requestId','status'])||receipt.requestId!==challenge.requestId||receipt.status!=='pending-operator-review')throw refuse();
   return Object.freeze({requestId:receipt.requestId,status:receipt.status});
  }catch{throw refuse();}
  finally{active=null;source=undefined;destination=undefined;fb=undefined;totp=undefined;}
 }
 return Object.freeze({requestLink,invalidate});
}
