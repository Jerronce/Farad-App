// Separate, review-only canonical source proof UI. No deployment from this build.
import {initializeApp} from 'firebase/app';
import {getAuth, onAuthStateChanged, GoogleAuthProvider, reauthenticateWithPopup} from 'firebase/auth';
import {createFaradIdentityLinkPilot} from '../index.js';
import {ORIGIN,sourceConfiguration,confirmFreshGoogleSource,parseCallback} from './source-policy.mjs';
import {PUBLIC_AUTH_KEY} from '../../cloudflare-preview/config.mjs';
const el=id=>document.getElementById(id);
const status=el('status'),legacyStatus=el('legacy-status'),google=el('google'),logout=el('logout'),mfa=el('mfa'),factor=el('factor'),code=el('code'),consent=el('consent'),proof=el('proof');
let auth,sdk,sourceUid=null,targetMfa=false,busy=false,pending=false,revision=0;
function controls(){
 google.disabled=!sdk||busy||pending;logout.disabled=!sdk||busy;
 consent.disabled=!targetMfa||!sourceUid||busy||pending;
 proof.disabled=consent.disabled||!consent.checked;
}
function clear(){consent.checked=false;code.value='';sdk?.link.cancel();pending=false;targetMfa=false;controls();}
function sourceChanged(user){
 const next=user?.emailVerified===true&&user.providerData?.some(x=>x.providerId==='google.com')?user.uid:null;
 if(next!==sourceUid){revision++;sdk?.link.cancel();consent.checked=false;pending=false;}
 sourceUid=next;
 legacyStatus.textContent=next?'Existing verified Google-linked Farad account detected. It will be freshly reauthenticated before proof.':'No eligible existing Google-linked Farad account. Use the existing Farad website to sign in first.';
 controls();
}
async function action(fn){if(busy||!sdk)return;busy=true;controls();try{await fn();}catch{status.textContent='Verification did not finish. No automatic transfer occurred. Check the source account, target MFA and consent.';}finally{code.value='';busy=false;controls();}}
async function begin(){
 const cfg=sourceConfiguration(window.env,location);
 auth=getAuth(initializeApp(cfg));
 sdk=createFaradIdentityLinkPilot({enabled:true,mode:'reviewed-dual-auth-pilot',origin:ORIGIN,actualOrigin:location.origin,publishableKey:PUBLIC_AUTH_KEY,verifiedProviders:['google'],legacyAuth:auth});
 onAuthStateChanged(auth,sourceChanged,()=>sourceChanged(null));
 let callback;
 try{callback=parseCallback(location.href);}finally{if(location.search||location.hash)history.replaceState(null,'','/migration/identity');}
 controls();
 if(callback)await action(async()=>{await sdk.completeOAuth(callback);const factors=await sdk.listVerifiedTotp();factor.replaceChildren();for(const f of factors){const o=document.createElement('option');o.value=f.id;o.textContent='Verified authenticator '+(factor.options.length+1);factor.append(o);}if(!factors.length)throw Error('Complete target MFA enrollment in isolated preview first.');mfa.hidden=false;status.textContent='Target sign-in complete. Verify your already enrolled authenticator.';});
 else status.textContent='Continue with Google to verify your separate target account.';
}
google.addEventListener('click',()=>void action(async()=>{clear();const r=await sdk.startOAuth('google');location.assign(r.authorizationUrl);}));
mfa.addEventListener('submit',e=>{e.preventDefault();void action(async()=>{const otp=code.value.trim();code.value='';await sdk.verifyTotp(factor.value,otp);targetMfa=true;mfa.hidden=true;status.textContent='Target MFA verified. Confirm source identity and consent.';});});
consent.addEventListener('change',controls);
proof.addEventListener('click',()=>void action(async()=>{
 if(!targetMfa||!sourceUid||!consent.checked||pending)throw Error('Consent required');
 const bound=sourceUid,rev=revision;
 // OAuth popup is triggered by the explicit user click. Existing Firebase user only;
 // no signup, social linking or email-based identity assignment.
 const result=await confirmFreshGoogleSource({auth,reauthenticate:u=>reauthenticateWithPopup(u,new GoogleAuthProvider())});
 if(result.uid!==bound||sourceUid!==bound||rev!==revision||!consent.checked)throw Error('Source changed');
 await sdk.link.begin({consent:true});
 if(sourceUid!==bound||rev!==revision||!consent.checked){sdk.link.cancel();throw Error('Source changed');}
 const receipt=await sdk.link.submit({consent:true});
 if(receipt.status!=='pending-operator-review')throw Error('Proof unavailable');
 pending=true;consent.checked=false;status.textContent='Identity proof submitted for operator review. No account or data has been transferred.';
}));
logout.addEventListener('click',()=>void action(async()=>{clear();mfa.hidden=true;await sdk.signOut();status.textContent='Signed out of the separate target account. The original Farad session remains unchanged.';}));
el('cancel').addEventListener('click',()=>{revision++;sdk?.link.cancel();consent.checked=false;pending=false;controls();status.textContent='Local proof cancelled. If a request was already submitted it may still require operator review.';});
void begin().catch(()=>{status.textContent='This page is not available outside the exact reviewed canonical origin and source configuration.';});
