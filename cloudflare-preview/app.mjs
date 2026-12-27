import * as views from '../src/prompt/views.js';
import {previewPlan} from './planner.mjs';
import '../src/styles.css';
import './preview.css';
const app=document.querySelector('#app');
const escape=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
let panel='home',prompt='',messages=[],plan={};
const previewNotice='<aside class="staging-notice" role="note"><strong>Migration preview · NOT live</strong><br>Actual Farad planning interface on a separate Cloudflare staging host. No live AI, driver search, payment, ride booking or data migration. This local planner stays in this browser tab. Do not enter private information.</aside>';
const nav='<header class="topbar"><a class="brand" href="#home"><img src="/logo.png" alt="Farad" width="42" height="42"><div><strong>Farad</strong><span>Travel and deliveries, made simpler.</span></div></a><nav id="site-nav" class="preview-nav" aria-label="Main navigation"><a href="#home">Ask Farad</a><a href="#workspace">Local planner</a><a href="#pricing">Plans</a><a href="#driver-portal">For drivers</a><a href="/migration-preview">Staging account link</a></nav>'+(window.FaradTheme?.control()||'')+'</header>';
function review(){return '<section class="panel-block"><h2>Review your local plan</h2><dl class="preview-plan">'+[['country','Country'],['pickup','Pickup'],['destination','Destination'],['departureDate','Date'],['departureWindow','Time'],['vehicleType','Vehicle']].map(([k,label])=>'<dt>'+label+'</dt><dd>'+escape(plan[k]||'Not entered')+'</dd>').join('')+'</dl><p>No estimates, bookings, private accounts or external actions are connected.</p><button type="button" class="button secondary" data-clear-plan>Clear local plan</button></section>';}
const chat=driver=>views.chat({messages:driver?[{role:'ai',content:'This is a read-only driver portal preview. Driver review, availability and assigned trips are disconnected.'}]:messages,prompt:'',preferences:{sound:false,spokenReplies:false},voiceSupported:false,driver,canSearch:false});
function render(){
 let content;if(panel==='pricing')content=views.pricing()+'<p class="support-note">Pricing is displayed for review only. Payments are disconnected.</p>';
 else if(panel==='driver-portal')content=views.driverFrame({name:'Preview',chat:chat(true),jobs:'<section class="support-note">No assigned requests or real driver profile are loaded.</section>',profile:'<p>Private uploads and driver verification are not connected.</p>',admin:'',verified:false,available:false,extras:'<p>Staging interface only.</p>'});
 else if(panel==='workspace')content=views.customerFrame({name:'Preview guest',chat:chat(false),usage:'<section class="support-note"><h3>Local preview</h3><p>Do not count these messages as a real account allowance.</p></section>',plans:views.pricing(),review:review(),map:'<section class="support-note"><h3>Map preview</h3><p>Map provider and location are disconnected.</p></section>',manual:'<p>Use the local planner to update public journey details.</p>',more:'<p>No live accounts, account changes or private uploads in this preview.</p>',admin:'',pendingRoutes:''});
 else content=views.home({prompt})+'<section class="auth-welcome"><a class="button secondary" href="/migration-preview">Staging sign-in and identity proof</a><p>Separate target account test. No production traffic has moved.</p></section>';
 app.innerHTML='<div class="shell">'+nav+previewNotice+'<main id="main-content" tabindex="-1">'+content+'</main><footer class="footer"><span>Prae Autonomous Systems · Farad prototype migration preview</span><span><a href="/service-availability">Preview availability</a> · <a href="/account-deletion">Account privacy</a> · <a href="mailto:support@praetechnologies.online">Support</a></span></footer></div>';
 for(const el of app.querySelectorAll('[data-subscribe-tier],[data-credit-pack],[data-driver-availability],[data-account-settings],[data-sound],[data-spoken],#driver-chat-form button,#driver-command-input')){el.disabled=true;el.setAttribute('aria-disabled','true');el.title='Unavailable in static migration preview';}
 const logout=app.querySelector('#logout-button');if(logout){logout.textContent='Back to preview';logout.addEventListener('click',()=>location.hash='#home');}
 app.querySelectorAll('[data-switch-portal]').forEach(button=>button.addEventListener('click',()=>location.hash=button.dataset.switchPortal==='driver'?'#driver-portal':'#workspace'));
 app.querySelectorAll('[data-quick-prompt]').forEach(button=>button.addEventListener('click',()=>{const field=app.querySelector('#home-prompt');if(field){field.value=button.dataset.quickPrompt;field.focus();prompt=field.value;}}));
 app.querySelector('#home-prompt-form')?.addEventListener('submit',e=>{e.preventDefault();const value=app.querySelector('#home-prompt')?.value||'';submit(value);location.hash='#workspace';});
 app.querySelector('#ai-form')?.addEventListener('submit',e=>{e.preventDefault();submit(app.querySelector('#command-input')?.value||'');render();});
 app.querySelector('[data-clear-plan]')?.addEventListener('click',()=>{messages=[];plan={};prompt='';render();});
}
function submit(value){const text=String(value||'').trim().slice(0,1500);if(!text)return;const result=previewPlan(text,plan);plan=result.intent;messages=[...messages,{role:'user',content:text},{role:'ai',content:'Local planner: '+result.reply}].slice(-16);prompt='';}
function navigate(){const next=location.hash.slice(1);panel=['workspace','pricing','driver-portal'].includes(next)?next:'home';render();}
window.addEventListener('hashchange',navigate);
navigate();
