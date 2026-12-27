import {createFaradIdentityLinkPilot} from '../staging-managed/index.js';
import {PREVIEW_ORIGIN,VERIFIED_PROVIDERS,PUBLIC_AUTH_KEY,previewAuthAllowed} from './config.mjs';
import '../src/styles.css';
import './preview.css';
import {mountFaradCloudSettings,cloudSettingsIntent} from '../src/cloud/settings.mjs';
const status=document.getElementById('auth-status'),providerButtons=[...document.querySelectorAll('[data-auth-provider]')],factor=document.getElementById('totp-factor'),code=document.getElementById('totp-code'),form=document.getElementById('totp-form'),enroll=document.getElementById('enroll-totp'),secret=document.getElementById('totp-secret'),signOut=document.getElementById('target-signout'),consent=document.getElementById('proof-consent'),proof=document.getElementById('begin-proof');
const setStatus=text=>{status.textContent=text;};
let sdk,enrolling=false,busy=false,cloudPanel;
function clearCloud(){cloudPanel?.destroy();cloudPanel=null;document.getElementById('farad-cloud-review')?.remove();}
function showCloud(){
 clearCloud();const section=document.createElement('section');section.id='farad-cloud-review';section.className='farad-cloud-settings';const note=document.createElement('p');note.textContent='Cloud account review: for an independently approved Farad account only. Payments and real trips stay unchanged.';
 const prompt=document.createElement('form'),label=document.createElement('label'),input=document.createElement('input'),button=document.createElement('button'),details=document.createElement('div');label.textContent='What would you like to update?';input.placeholder='Add my vehicle photo';input.maxLength=200;input.required=true;label.append(input);button.type='submit';button.textContent='Continue';prompt.append(label,button);section.append(note,prompt,details);document.querySelector('main').append(section);
 cloudPanel=mountFaradCloudSettings({root:details,client:sdk.cloud});prompt.addEventListener('submit',event=>{event.preventDefault();const area=cloudSettingsIntent(input.value);if(area)cloudPanel?.open(area);else setStatus('You can ask to change your profile, contact number or vehicle photo. No change is made until you confirm.');});
}
const clearSecret=()=>{secret.textContent='';secret.hidden=true;code.value='';};
function controls(active){for(const button of providerButtons)button.disabled=!active||busy;signOut.disabled=!sdk||busy;proof.disabled=true;consent.disabled=true;}
function hideFactor(){form.hidden=true;enroll.hidden=true;clearSecret();factor.replaceChildren();enrolling=false;}
const authFailure=()=>setStatus('The staging authentication step could not be completed. No production account has been linked.');
async function action(fn){if(busy||!sdk)return;busy=true;controls(true);try{await fn();}catch{authFailure();}finally{busy=false;controls(true);}}
async function showFactors(){
 hideFactor();const factors=await sdk.listVerifiedTotp();if(factors.length){for(const f of factors){const option=document.createElement('option');option.value=f.id;option.textContent='Verified authenticator '+(factor.options.length+1);factor.append(option);}factor.hidden=false;form.hidden=false;setStatus('Target staging sign-in completed. Verify your existing authenticator. Legacy proof is still unavailable here.');}
 else{enroll.hidden=false;setStatus('Target staging sign-in completed. Set up a TOTP authenticator to continue. This does not link your old account.');}
}
function cleanCallbackUrl(){const params=new URLSearchParams(location.search);const authCode=params.get('code'),hadError=params.has('error')||params.has('error_code')||params.has('error_description'),unexpectedHash=Boolean(location.hash);
 if(location.search||location.hash)history.replaceState(null,'',location.pathname);
 return {authCode,hadError,unexpectedHash};
}
async function boot(){
 const allowed=previewAuthAllowed(location.origin,location.pathname);
 // Callback values are never rendered/logged; unrelated hosts cannot consume them.
 const {authCode,hadError,unexpectedHash}=cleanCallbackUrl();
 if(!allowed){controls(false);setStatus('Authentication is disabled on this hostname. Use the exact approved staging preview alias.');return;}
 try{sdk=createFaradIdentityLinkPilot({enabled:true,mode:'cloudflare-migration-preview',origin:PREVIEW_ORIGIN,actualOrigin:location.origin,publishableKey:PUBLIC_AUTH_KEY,verifiedProviders:[...VERIFIED_PROVIDERS],legacyAuth:{currentUser:null}});}catch{controls(false);authFailure();return;}
 controls(true);
 if(hadError||unexpectedHash){setStatus('The OAuth callback was not completed. No identity proof or account transfer happened.');return;}
 if(authCode)await action(async()=>{await sdk.completeOAuth(authCode);await showFactors();});
 else setStatus('Choose a verified staging sign-in provider. This may create a separate staging Auth account; it does not change your existing Farad account.');
}
providerButtons.forEach(button=>button.addEventListener('click',()=>action(async()=>{clearCloud();hideFactor();const result=await sdk.startOAuth(button.dataset.authProvider);location.assign(result.authorizationUrl);})));
enroll.addEventListener('click',()=>action(async()=>{if(!window.confirm('Set up an authenticator for your separate staging account? No production identity will be linked.'))return;const result=await sdk.beginTotpEnrollment({consent:true});enrolling=true;factor.replaceChildren();const option=document.createElement('option');option.value=result.factorId;option.textContent='New staging authenticator';factor.append(option);factor.hidden=false;secret.textContent='Enter this private key in your authenticator: '+result.secret;secret.hidden=false;enroll.hidden=true;form.hidden=false;setStatus('After entering the private key in your authenticator, type the six-digit code. Keep the authenticator key private.');}));
form.addEventListener('submit',e=>{e.preventDefault();void action(async()=>{const otp=code.value.trim();if(!/^\d{6}$/.test(otp)){setStatus('Enter the six-digit authenticator code.');return;}const id=factor.value;await (enrolling?sdk.verifyEnrollment(id,otp):sdk.verifyTotp(id,otp));hideFactor();setStatus('Your authenticator is verified. Independently approved Farad accounts can review their cloud details below. This does not move or replace your old account.');showCloud();});});
signOut.addEventListener('click',()=>action(async()=>{clearCloud();hideFactor();await sdk.signOut();setStatus('Signed out of the separate target staging session. Your original Farad account was not changed.');}));
document.getElementById('cancel-proof').addEventListener('click',()=>{const outcome=sdk?.link.cancel();clearSecret();setStatus(outcome?.reviewMayBePending?'Stopped locally. A previously submitted proof may still await operator review.':'Proof cancelled locally. No identity transfer has been made here.');});
void boot();
