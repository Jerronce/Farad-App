// Isolated Pages migration preview; tokens remain in memory and no source account is linked.
import {createClient} from '@supabase/supabase-js';
import {createPreviewAuth,ORIGIN,CALLBACK,SB,API} from './preview-auth-policy.mjs';
const KEY="sb_publishable_-sLLJgpCEfSQm4WernhnQQ_WOO_v7hF"; // public publishable key, not a server/service role credential
const config=Object.freeze({mode:'reviewed-cloudflare-preview',origin:ORIGIN,callback:CALLBACK,supabase:SB,api:API,publishableKey:KEY,providers:Object.freeze(['google','github','custom:yahoo'])});
let runtime,boot,active=false;
function client(){if(location.origin!==ORIGIN)throw Error('Preview disabled');return runtime??=createPreviewAuth({config,location,history,tabStorage:sessionStorage,randomId:()=>crypto.randomUUID(),createClient});}
async function verified(){const s=await client().inspect();return s.signedIn?s.uid:null;}
async function finish(){await client().complete();return verified();}
export function mountPreviewAccount(host,onAccountChange=()=>{}){
 const panel=document.createElement('section');panel.className='migration-account';panel.setAttribute('aria-label','Managed account migration preview');
 panel.innerHTML='<h3>Managed account preview</h3><p>This is a migration preview, not the live service. Continuing may create a new staging identity. It does not link any existing Firebase account, transfer data, or grant product/admin access.</p><label><input type="checkbox" data-consent> I consent to sign in or create a separate staging identity.</label><div><button type="button" data-google>Continue with Google</button> <button type="button" data-github>Continue with GitHub</button> <button type="button" data-yahoo>Continue with Yahoo</button> <button type="button" data-restore>Check existing preview session</button> <button type="button" data-logout>Sign out</button></div><button type="button" disabled data-proof>Review legacy account link (not yet available)</button><p>Actual linking needs a real, fresh legacy Firebase sign-in, target MFA, and manual operator approval. No email matching or legacy access is inferred.</p><p role="status">Not signed in to the preview.</p>';
 host.append(panel);
 const consent=panel.querySelector('[data-consent]'),status=panel.querySelector('[role=status]'),buttons=[...panel.querySelectorAll('button:not([data-proof])')];
 let live=true;
 function show(uid){if(!live)return;status.textContent=uid?'Preview identity verified. Product, billing and operator access remain disabled.':'Not signed in to the preview.';onAccountChange(uid);}
 function lock(value){for(const btn of buttons)btn.disabled=value||location.origin!==ORIGIN;}
 async function operate(fn){if(!live||active||location.origin!==ORIGIN)return;active=true;lock(true);try{await fn();}catch{if(live){show(null);status.textContent='Preview sign-in or verification could not finish. Please try again.';}}finally{active=false;if(live)lock(false);}}
 function signIn(provider){return operate(async()=>{if(!consent.checked){status.textContent='Please confirm consent before continuing.';return;}await client().start(provider);});}
 panel.querySelector('[data-google]').onclick=()=>signIn('google');
 panel.querySelector('[data-github]').onclick=()=>signIn('github');
 panel.querySelector('[data-yahoo]').onclick=()=>signIn('custom:yahoo');
 panel.querySelector('[data-restore]').onclick=()=>operate(async()=>{if(!consent.checked){status.textContent='Please confirm consent before checking your staging identity.';return;}show(await verified());});
 panel.querySelector('[data-logout]').onclick=()=>operate(async()=>{await client().signOut();show(null);});
 lock(false);
 if(location.origin!==ORIGIN)status.textContent='Account preview is disabled outside its exact approved Pages origin.';
 else if((['/migration-preview','/migration-preview.html'].includes(location.pathname)&&(location.search||location.hash))||boot){
  if(!boot){const attempt=finish();boot=attempt;void attempt.finally(()=>{if(boot===attempt)boot=undefined;}).catch(()=>{});}
  boot.then(result=>show(result)).catch(()=>{if(live){show(null);status.textContent='Preview sign-in could not finish.';}});
 }
 return ()=>{live=false;panel.remove();};
}
