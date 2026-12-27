// Explicit Pages migration-preview account. Never imported by production builds.
import {createClient} from '@supabase/supabase-js';
const BASE='https://ghilioncpsqcaixzppid.supabase.co';
const KEY="sb_publishable_-sLLJgpCEfSQm4WernhnQQ_WOO_v7hF"; // public publishable key, not a server/service role credential
const ORIGIN='https://migration-preview.prae-autonomous-systems.pages.dev';
const PRODUCT='company';
const CALLBACK=ORIGIN+'/migration-preview';
const marker='prae-preview-oauth-'+PRODUCT;
let runtime,boot,active=false;
function client(){
 if(location.origin!==ORIGIN)throw Error('Preview account requires exact approved Pages origin.');
 return runtime??=(createClient(BASE,KEY,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:false,detectSessionInUrl:false,storage:sessionStorage,storageKey:'prae-preview-session-'+PRODUCT}}));
}
async function verified(session){
 if(!session?.access_token||!session.user?.id)throw Error('Session unavailable');
 const actual=await client().auth.getUser(session.access_token);
 if(actual.error||actual.data?.user?.id!==session.user.id)throw Error('Session unavailable');
 const current=await client().auth.getSession();
 if(current.error||current.data?.session?.access_token!==session.access_token||current.data?.session?.user?.id!==session.user.id)throw Error('Session changed');
 return session.user.id;
}
async function finish(){
 const url=new URL(location.href),code=url.searchParams.get('code');
 if(!code||location.origin!==ORIGIN||!['/migration-preview','/migration-preview.html'].includes(url.pathname)||sessionStorage.getItem(marker)!=='pending')return null;
 sessionStorage.removeItem(marker);
 history.replaceState(null,'',url.pathname);
 const result=await client().auth.exchangeCodeForSession(code);
 if(result.error)throw Error('Preview sign-in unavailable');
 return verified(result.data?.session);
}
export function mountPreviewAccount(host,onAccountChange=()=>{}){
 const panel=document.createElement('section');panel.className='migration-account';panel.setAttribute('aria-label','Managed account migration preview');
 panel.innerHTML='<h3>Managed account preview</h3><p>This is a migration preview, not the live service. Continuing may create a new staging identity. It does not link any existing Firebase account, transfer data, or grant product/admin access.</p><label><input type="checkbox" data-consent> I consent to sign in or create a separate staging identity.</label><div><button type="button" data-github>Continue with GitHub</button> <button type="button" data-yahoo>Continue with Yahoo</button> <button type="button" data-restore>Check existing preview session</button> <button type="button" data-logout>Sign out</button></div><button type="button" disabled data-proof>Review legacy account link (not yet available)</button><p>Actual linking needs a real, fresh legacy Firebase sign-in, target MFA, and manual operator approval. No email matching or legacy access is inferred.</p><p role="status">Not signed in to the preview.</p>';
 host.append(panel);
 const consent=panel.querySelector('[data-consent]'),status=panel.querySelector('[role=status]'),buttons=[...panel.querySelectorAll('button:not([data-proof])')];
 let live=true,uid=null;
 function show(value){if(!live)return;uid=value;status.textContent=uid?'Preview identity verified. Product, billing and operator access remain disabled.':'Not signed in to the preview.';onAccountChange(uid);}
 function lock(value){for(const btn of buttons)btn.disabled=value||location.origin!==ORIGIN;}
 async function operate(fn){if(!live||active||location.origin!==ORIGIN)return;active=true;lock(true);try{await fn();}catch{if(live){show(null);status.textContent='Preview sign-in or verification could not finish. Please try again.';}}finally{active=false;if(live)lock(false);}}
 function signIn(provider){return operate(async()=>{if(!consent.checked){status.textContent='Please confirm consent before continuing.';return;}sessionStorage.setItem(marker,'pending');const result=await client().auth.signInWithOAuth({provider,options:{redirectTo:CALLBACK,skipBrowserRedirect:false}});if(result.error){sessionStorage.removeItem(marker);throw Error('Preview sign-in unavailable');}});}
 panel.querySelector('[data-github]').onclick=()=>signIn('github');
 panel.querySelector('[data-yahoo]').onclick=()=>signIn('custom:yahoo');
 panel.querySelector('[data-restore]').onclick=()=>operate(async()=>{if(!consent.checked){status.textContent='Please confirm consent before checking your staging identity.';return;}const result=await client().auth.getSession();if(result.error)throw Error('Session unavailable');show(await verified(result.data?.session));});
 panel.querySelector('[data-logout]').onclick=()=>operate(async()=>{const result=await client().auth.signOut({scope:'local'});if(result.error)throw Error('Sign out unavailable');sessionStorage.removeItem(marker);show(null);});
 lock(false);
 if(location.origin!==ORIGIN)status.textContent='Account preview is disabled outside its exact approved Pages origin.';
 else if(new URL(location.href).searchParams.has('code')&&sessionStorage.getItem(marker)==='pending'||boot){
  if(!boot){const attempt=finish();boot=attempt;void attempt.finally(()=>{if(boot===attempt)boot=undefined;}).catch(()=>{});}
  boot.then(result=>show(result)).catch(()=>{if(live)status.textContent='Preview sign-in could not finish.';});
 }
 return ()=>{live=false;panel.remove();};
}
