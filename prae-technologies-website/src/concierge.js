import providerConfig from './data/auth-providers.json';
import {appleAvailable,appleProvider,providerError,companyProviders,companyProvider} from './social-auth.js';
import firebaseConfig from './data/firebase-public.json';
import './concierge.css';
const DOMAIN_CONSENT=new URLSearchParams(location.search).get('mcp_domain')==='1';const BASE=DOMAIN_CONSENT?'https://mcp.praetechnologies.online':'https://ghilioncpsqcaixzppid.supabase.co/functions/v1/'+(new URLSearchParams(location.search).get('mcp_stage')==='1'?'prae-mcp-staging':'prae-mcp');
const LINKS={'prae-technologies':'https://praetechnologies.online',praehire:'https://praehire.com',farad:'https://farad.praetechnologies.online',prachat:'https://prachat.praetechnologies.online',mexty:'https://mexty.praetechnologies.online'};
let authModule,auth,user,recognition,requestPending=false,authEpoch=0;
const $=id=>document.getElementById(id);
const scopeText={'catalog:read':'Read public product information','tasks:assist':'Create AI drafts from text you choose to share','prachat:assist':'Use your own PraChat allowance and send text you choose to PraChat AI; saved medical notes are not retrieved','farad:plan':'Interpret trip requests using your own Farad allowance; no payments, bookings or dispatch','offline_access':'Stay connected using revocable, rotating refresh tokens for up to 30 days'};
const section=document.createElement('section');section.id='talk';section.className='company-assistant section is-visible';section.setAttribute('aria-labelledby','assistant-title');
section.innerHTML=`<div class="assistant-heading"><div class="assistant-orb" aria-hidden="true"><span></span><span></span></div><div><p class="eyebrow">A simpler way in</p><h2 id="assistant-title">Tell us what you need.</h2><p>Ask a question or describe what you want to do. We’ll help you find the right place.</p></div></div><div class="assistant-workspace"><div class="assistant-chat"><div id="company-messages" class="company-messages" role="log" aria-label="Conversation" aria-live="polite" aria-relevant="additions"></div><form id="company-prompt-form"><label for="company-prompt">What can we help with?</label><textarea id="company-prompt" maxlength="1500" rows="3" placeholder="I want to prepare for an interview…" required></textarea><div class="assistant-controls"><button class="button primary" id="company-send" type="submit">Send</button><button class="button" id="company-voice" type="button" aria-pressed="false">Use voice</button><span id="company-status" role="status"></span></div></form><p class="assistant-privacy">Your message goes to our AI provider. Please leave out medical details, passwords and payment information. This chat does not book trips, take payments or send applications.</p></div><aside class="assistant-shortcuts" aria-label="Ways to begin"><h3>Start with a few words.</h3><button type="button" data-company-prompt="Help me prepare for an interview">Prepare for an interview</button><button type="button" data-company-prompt="I need help planning a ride or delivery">Plan a ride or delivery</button><button type="button" data-company-prompt="Where can a stroke survivor find recovery support?">Find recovery support</button><button type="button" data-company-prompt="Tell me about the developer API">Explore the developer API</button><a href="#products">Browse all products</a><p>Public questions need no account. Sign in only when you want to connect your own account.</p></aside></div>`;
const hero=document.querySelector('.hero');if(hero)hero.insertAdjacentElement('afterend',section);
const header=document.querySelector('.site-header');const controls=document.createElement('div');controls.className='company-account-controls';controls.innerHTML=`<label class="company-theme-label">Appearance<select id="company-theme" aria-label="Appearance"><option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option></select></label><button class="button small" type="button" id="company-account">Sign in</button>`;header?.append(controls);
const heroActions=document.querySelector('.hero-actions');if(heroActions){const link=document.createElement('a');link.className='button primary';link.href='#talk';link.textContent='Talk to Prae';heroActions.prepend(link);}
const dialog=document.createElement('dialog');dialog.id='company-account-dialog';dialog.className='company-account-dialog';dialog.setAttribute('aria-labelledby','company-account-title');dialog.innerHTML=`<button class="dialog-close button" type="button" id="company-close">Close</button><h2 id="company-account-title">Your Prae account</h2><p>Use the same verified account for PraeHire and PraChat. Connecting an AI app needs your permission.</p><div id="company-signed-in" hidden><p id="company-identity"></p><button class="button" id="company-signout" type="button">Sign out</button><button class="button" id="company-link-apple" type="button" hidden>Connect Apple to this account</button></div><div id="company-auth-fields"><button class="button primary" type="button" id="company-google">Continue with Google</button><button class="button" type="button" id="company-apple" disabled>Continue with Apple</button><p id="company-apple-info">Apple sign-in is not available yet. You can use Google or email now.</p><p class="auth-separator">Or use email</p><form id="company-email-form"><label for="company-email">Email</label><input id="company-email" type="email" required autocomplete="email" maxlength="254"><label for="company-password" id="company-password-label">Password</label><div class="company-password-row"><input id="company-password" type="password" required minlength="6" maxlength="128" autocomplete="current-password"><button class="button small" type="button" id="company-show-password" aria-label="Show password" aria-pressed="false">Show</button></div><button class="button primary" type="submit" id="company-email-submit">Sign in</button></form><div class="company-auth-options"><button type="button" id="company-signup" class="text-button">Create an account</button><button type="button" id="company-reset" class="text-button">Forgot password?</button></div></div><div id="company-oauth-consent" hidden><h3>Connect your AI app</h3><p id="company-client"></p><ul id="company-scopes"></ul><p>Only approve an app you recognize. This connection cannot make purchases, dispatch transport, submit applications or access private administrative tools.</p><button class="button primary" id="company-allow" type="button" disabled>Allow connection</button><button class="button" id="company-deny" type="button">Cancel connection</button></div><p id="company-auth-status" role="status"></p>`;document.body.append(dialog);
const registered=document.createElement('p');registered.className='company-registration';registered.textContent='Prae Technologies is the public brand of Prae Automation Systems.';document.querySelector('.footer>div')?.append(registered);
const themeQuery=matchMedia('(prefers-color-scheme: light)');let theme='system';try{const saved=localStorage.getItem('prae_company_theme');if(['system','light','dark'].includes(saved))theme=saved;}catch{}
function applyTheme(){document.documentElement.dataset.companyTheme=theme==='system'?(themeQuery.matches?'light':'dark'):theme;document.documentElement.style.colorScheme=document.documentElement.dataset.companyTheme;}
$('company-theme').value=theme;applyTheme();themeQuery.addEventListener?.('change',applyTheme);$('company-theme').onchange=e=>{theme=e.target.value;try{localStorage.setItem('prae_company_theme',theme);}catch{}applyTheme();};
function addMessage(text,from='assistant',product){const row=document.createElement('div');row.className='company-message '+from;const label=document.createElement('span');label.className='company-message-label';label.textContent=from==='user'?'You':'Prae';const content=document.createElement('p');content.textContent=text;row.append(label,content);if(product&&LINKS[product]){const link=document.createElement('a');link.className='button small';link.textContent=product==='prae-technologies'?'Explore Prae':'Open '+({praehire:'PraeHire',farad:'Farad AI',prachat:'PraChat',mexty:'Mexty'}[product]);link.href=product==='prae-technologies'?'#developers':LINKS[product];if(product!=='prae-technologies'){link.target='_blank';link.rel='noopener noreferrer';}row.append(link);}$('company-messages').append(row);row.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth',block:'nearest'});}
addMessage('Hi. What would you like help with? You can ask about our products, career tools, transport planning or developer services.');
async function api(path,{method='GET',body,token}={}){const response=await fetch(BASE+path,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(30000)});const data=await response.json().catch(()=>({}));if(!response.ok)throw Error(typeof data.message==='string'?data.message:'The connection is unavailable. Please try again.');return data;}
$('company-prompt-form').onsubmit=async event=>{event.preventDefault();if(requestPending)return;const task=$('company-prompt').value.trim();if(!task)return;const epoch=authEpoch;requestPending=true;$('company-send').disabled=true;addMessage(task,'user');$('company-prompt').value='';$('company-status').textContent='Thinking…';try{const result=await api('/concierge',{method:'POST',body:{task}});if(epoch===authEpoch)addMessage(result.text,'assistant',result.product);}catch(e){if(epoch===authEpoch)addMessage(e.message+' You can also use the product links below.');}finally{requestPending=false;$('company-send').disabled=false;$('company-status').textContent='';}};
section.querySelectorAll('[data-company-prompt]').forEach(button=>button.onclick=()=>{$('company-prompt').value=button.dataset.companyPrompt;$('company-prompt').focus();});
$('company-voice').onclick=()=>{if(recognition){recognition.abort();recognition=null;return;}const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;if(!Speech){$('company-status').textContent='Voice is unavailable in this browser. You can type instead.';return;}const epoch=authEpoch;recognition=new Speech();recognition.lang=document.documentElement.lang||'en';recognition.interimResults=false;recognition.onresult=event=>{if(epoch!==authEpoch)return;$('company-prompt').value=event.results[0][0].transcript;$('company-prompt').focus();$('company-status').textContent='Check your words, then choose Send.';};recognition.onerror=()=>{$('company-status').textContent='Voice could not start. Check microphone permission or type instead.';};recognition.onend=()=>{recognition=null;$('company-voice').textContent='Use voice';$('company-voice').setAttribute('aria-pressed','false');};try{recognition.start();$('company-voice').textContent='Stop listening';$('company-voice').setAttribute('aria-pressed','true');}catch{recognition=null;$('company-status').textContent='You can type instead.';}};
async function getAuth(){if(authModule)return authModule;const appSDK=await import(/* @vite-ignore */ 'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js');authModule=await import(/* @vite-ignore */ 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js');auth=authModule.getAuth(appSDK.initializeApp(firebaseConfig,'prae-corporate'));authModule.onAuthStateChanged(auth,current=>{if((current?.uid||null)!==(user?.uid||null)){authEpoch++;recognition?.abort();$('company-messages').replaceChildren();$('company-prompt').value='';addMessage('Hi. What would you like help with? Your earlier conversation has been cleared for this account change.');}user=current;window.dispatchEvent(new CustomEvent('prae-account-change',{detail:{uid:current?.uid||null}}));$('company-account').textContent=current?'My account':'Sign in';$('company-signed-in').hidden=!current;$('company-link-apple').hidden=!current||!appleAvailable(providerConfig);$('company-link-apple').disabled=current?.providerData?.some(p=>p.providerId==='apple.com')===true;$('company-auth-fields').hidden=!!current;$('company-identity').textContent=current?'Signed in as '+(current.email||'your account'):'';$('company-allow').disabled=!current||!current.emailVerified;});return authModule;}
function notice(text){$('company-auth-status').textContent=text;}
function authError(error){const code=error?.code;if(code==='auth/unauthorized-domain')return 'Google sign-in is not configured for this website yet. Your existing product accounts are unchanged.';if(code==='auth/popup-closed-by-user')return 'Sign-in was closed. You can try again when you’re ready.';if(code==='auth/popup-blocked')return 'Your browser blocked the sign-in window. Allow popups for this website, then try again.';if(code==='auth/email-already-in-use')return 'Try signing in with your existing email or Google account, or use Forgot password.';return 'Sign-in could not finish. Check your details or use Forgot password.';}
$('company-account').onclick=()=>{dialog.showModal();getAuth().catch(()=>notice('The sign-in service could not load. Please try again.'));};$('company-close').onclick=()=>dialog.close();
$('company-apple').disabled=!appleAvailable(providerConfig);$('company-apple-info').hidden=appleAvailable(providerConfig);
$('company-apple').onclick=async()=>{if(!appleAvailable(providerConfig))return;const button=$('company-apple');button.disabled=true;try{notice('Opening Apple…');const sdk=await getAuth();await sdk.signInWithPopup(auth,appleProvider(sdk));notice('You’re signed in.');}catch(e){notice(providerError(e));}finally{button.disabled=!appleAvailable(providerConfig);}};
const otherProviders=document.createElement('div');otherProviders.className='company-social-providers';
for(const entry of companyProviders(providerConfig).filter(p=>!['google','apple'].includes(p.name))){
 const button=document.createElement('button');button.type='button';button.className='button';button.textContent='Continue with '+entry.label;
 button.onclick=async()=>{button.disabled=true;try{const sdk=await getAuth();await sdk.signInWithPopup(auth,companyProvider(entry.name,sdk));notice('You’re signed in.');}catch(e){notice(providerError(e));}finally{button.disabled=false;}};otherProviders.append(button);
}
$('company-apple').insertAdjacentElement('afterend',otherProviders);
$('company-google').onclick=async()=>{try{notice('Opening Google…');const sdk=await getAuth();await sdk.signInWithPopup(auth,new sdk.GoogleAuthProvider());notice('You’re signed in.');}catch(e){notice(authError(e));}};
$('company-link-apple').onclick=async()=>{if(!user||!appleAvailable(providerConfig))return;const uid=user.uid,button=$('company-link-apple');button.disabled=true;try{const sdk=await getAuth();if(auth.currentUser?.uid!==uid)throw Error('Session changed');const result=await sdk.linkWithPopup(auth.currentUser,appleProvider(sdk));if(result.user.uid!==uid)throw Error('Session changed');notice('Apple is connected to your existing account. Your plan stays with this account.');}catch(error){button.disabled=false;notice(providerError(error));}};
$('company-signout').onclick=async()=>{try{const sdk=await getAuth();await sdk.signOut(auth);notice('Signed out.');}catch{notice('Sign-out could not finish. Please try again.');}};
$('company-show-password').onclick=()=>{const input=$('company-password'),show=input.type==='password';input.type=show?'text':'password';$('company-show-password').textContent=show?'Hide':'Show';$('company-show-password').setAttribute('aria-label',show?'Hide password':'Show password');$('company-show-password').setAttribute('aria-pressed',String(show));};
let signup=false;
$('company-signup').onclick=()=>{signup=!signup;$('company-password').minLength=signup?8:6;$('company-email-submit').textContent=signup?'Create account':'Sign in';$('company-signup').textContent=signup?'I already have an account':'Create an account';$('company-password').autocomplete=signup?'new-password':'current-password';notice(signup?'We’ll send a verification email. No subscription is started.':'');};
$('company-email-form').onsubmit=async event=>{event.preventDefault();const button=$('company-email-submit');button.disabled=true;try{const sdk=await getAuth(),email=$('company-email').value.trim(),password=$('company-pass…24846 tokens truncated…er rates and straight-line distance, not live road or traffic prices. Review the resolved addresses. No external fleet partner is configured.</p></div>' + (state.availableDrivers.length ? state.availableDrivers.map(d => '<article class="driver-card"><strong>' + escapeHtml(d.fullName) + '</strong><p>' + escapeHtml(d.vehicle?.type) + ' · ' + escapeHtml(d.vehicle?.brandModel) + '</p><strong>' + escapeHtml(formatCurrency(d.quote.totalUsd)) + ' estimated</strong><button class="button secondary select-driver" data-driver-id="' + escapeHtml(d.id) + '" type="button">Review this estimate</button></article>').join('') : '<p>No matching available driver estimate yet. Complete the proposed details and request estimates.</p>') + (selected ? '<div class="detail-card"><h4>Review before requesting a driver</h4><p>Pickup: ' + escapeHtml(selected.route.pickup.label) + '</p><p>Destination: ' + escapeHtml(selected.route.destination.label) + '</p><p>Date: ' + escapeHtml(selected.intent.departureDate) + ' · ' + escapeHtml(selected.intent.departureWindow) + ' (' + escapeHtml(selected.intent.timeZone || (selected.intent.country === 'NG' ? 'Africa/Lagos' : 'UTC')) + ')</p><p>Cargo: ' + escapeHtml(selected.intent.cargo) + ' · ' + escapeHtml(selected.intent.cargoKg || 'Not applicable') + ' kg</p><p>Requested arrival deadline: ' + escapeHtml(selected.intent.arrivalDeadline || 'Not supplied') + '. No traffic-aware ETA is promised.</p><p>Estimated distance: ' + escapeHtml(selected.route.estimatedKm) + ' km (straight-line). Estimated fare: ' + escapeHtml(formatCurrency(selected.quote.totalUsd)) + '. Quote expires ' + escapeHtml(formatDateTime(selected.expiresAt)) + '. The driver must accept this amount; changes require a new quote and approval.</p><label><input type="checkbox" id="booking-approval" ' + (state.approvedQuoteId === selected.quoteId ? 'checked' : '') + '> I approve these addresses, timing and estimated fare, and request this driver. This does not charge me or confirm the booking.</label><button class="button primary" type="button" id="create-trip-button" ' + (state.approvedQuoteId !== selected.quoteId || state.busy.drivers ? 'disabled' : '') + '>Request driver approval</button></div>' : '') + '</section>';
}
function renderPendingInterviewRoutes() {
  if (state.account?.role !== "user" || state.pendingInterviewRoutes.length === 0) {
    return "";
  }
  return `
    <section class="panel-block success-soft">
      <div class="section-heading">
        <h3>Pending Interview Routes</h3>
        <p>PraeHire interview transit is ready for Farad driver confirmation.</p>
      </div>
      <div class="driver-list">
        ${state.pendingInterviewRoutes.map(route => `
            <article class="driver-card">
              <div class="driver-top">
                <div>
                  <strong>${escapeHtml(route.interview?.company || "Interview Route")}</strong>
                  <div class="muted">${escapeHtml(route.interview?.role || "Interview")} at ${escapeHtml(route.interview?.destination || "destination pending")}</div>
                </div>
                <div class="price-pill">${escapeHtml(route.status || "pending_confirmation")}</div>
              </div>
              <div class="muted">Scheduled: ${escapeHtml(formatDateTime(route.interview?.scheduledAt || route.interview?.scheduledTimestamp || ""))}</div>
              <div class="driver-actions">
                <button class="button primary use-interview-route" data-route-id="${escapeHtml(route.id)}" type="button">Use This Route</button>
              </div>
            </article>
          `).join("")}
      </div>
    </section>
  `;
}
function renderMapPanel(){const route=state.currentTrip?.route||state.availableDrivers[0]?.route;const map=route?computeMapUrl({lat:route.pickup.lat,lng:route.pickup.lon},{lat:route.destination.lat,lng:route.destination.lon}):'';return '<section class="support-note"><h2>Your route</h2>'+trackingMap(route,state.currentTrip?.tracking)+'<p>'+(route?escapeHtml(route.pickup.label)+' → '+escapeHtml(route.destination.label):'Your route will appear after the addresses are resolved.')+'</p><button class="button secondary" type="button" data-open-map '+(!route?'disabled':'')+'>'+(assistantUI.mapExpanded?'Hide map':'Load map')+'</button>'+(assistantUI.mapExpanded&&map?'<iframe class="lazy-map" loading="lazy" referrerpolicy="no-referrer" title="Map of your requested route" src="'+escapeHtml(map)+'"></iframe><p class="map-disclaimer">© OpenStreetMap contributors. Straight-line estimate; this is not a road route or traffic forecast.</p>':'')+'<button class="text-button" type="button" data-open-vr '+(!route?'disabled':'')+'>Optional VR preview</button><p class="map-disclaimer">The standard route details work without VR. Compatible hardware and browser permission are required.</p></section>';}
function renderSubscriptionGate() {
  const unlocked = isPremiumUnlocked();
  return `
    <section class="panel-block ${unlocked ? "success-soft" : "panel-soft"}">
      <div class="section-heading">
        <h3>Farad Access Status</h3>
        <p>Farad core tools stay open with a one-time free allowance. Upgrade is optional and never blocks normal sign-in.</p>
      </div>
      <div class="gate-row">
        <div>
          <strong>${unlocked ? `${PLAN_NAME} active` : "Free access active"}</strong>
          <p>${unlocked ? "Your higher monthly limits are active." : `Your one-time free allowance is available. Choose a USD monthly upgrade only when you want higher limits.`}</p>
        </div>
        ${unlocked ? "" : `<div class="form-foot">
                <button class="button primary" data-subscribe-tier="${PRODUCT_TIER}" type="button">${PLAN_NAME} - USD ${MONTHLY_PLAN_USD}/month</button>
                <button class="button secondary" data-subscribe-tier="${ECOSYSTEM_TIER}" type="button">Prae Ecosystem Pass - USD ${ECOSYSTEM_PLAN_USD}/month</button>
              </div>`}
      </div>
    </section>
  `;
}
function renderAccessSetup() {
  const isDriverPortal = state.account?.role === "driver";
  return `
    <section class="dashboard-shell">
      <div class="dashboard-top">
        <div>
          <p class="eyebrow">${isDriverPortal ? "Driver Access Setup" : "Access Setup"}</p>
          <h2>Welcome, ${escapeHtml(state.account?.fullName || state.authUser?.displayName || state.authUser?.email || "Operator")}</h2>
          <p class="lead small">Your account is ready. Complete activation to open the full Farad AI command workspace instantly.</p>
        </div>
        <div class="top-actions">
          <button class="button secondary" id="logout-button" type="button">Sign Out</button>
        </div>
      </div>
      <section class="panel-block">
        <div class="section-heading">
          <h3>Activation in progress</h3>
          <p>If you already completed payment, Farad will open your dashboard as soon as the secure access check finishes. If it does not, contact <a href="mailto:support@praetechnologies.online">support</a>.</p>
        </div>
      </section>
    </section>
  `;
}
function renderTripStatus() {
  const t = state.currentTrip;
  if (!t) return '';
  const cancellable = ['awaiting_driver_response', 'confirmed', 'en_route', 'arrived'].includes(t.status);
  return '<section class="panel-block"><h3>Booking status</h3><p role="status">' + escapeHtml(tripStatusReply(t.status)) + '</p>' + (t.receipt ? '<div class="detail-card"><strong>Assigned driver confirmed</strong><p>Receipt ' + escapeHtml(t.receipt.id) + ' · ' + escapeHtml(formatDateTime(t.receipt.confirmedAt)) + '</p></div>' : '<p>Waiting for assigned driver confirmation. No confirmed booking receipt exists.</p>') + '<p>Approved estimate: ' + escapeHtml(formatCurrency(t.quote?.totalUsd || 0)) + '. Payment: ' + escapeHtml(t.paymentStatus) + '. A verified customer payment is not proof of a driver payout.</p>' + (t.tracking ? '<p>Last location shared by the assigned driver: ' + escapeHtml(formatDateTime(t.tracking.at)) + ' · accuracy ' + escapeHtml(t.tracking.accuracy) + ' m. This is not continuous live tracking.</p>' : '<p>No location has been shared by the assigned driver.</p>') + (t.receipt && t.contact?.driverPhone ? '<a class="button secondary" href="tel:' + escapeHtml((t.contact.driverCountryCode || '') + t.contact.driverPhone) + '">Contact assigned driver</a>' : '') + '<button class="button secondary" id="refresh-trip" type="button">Refresh status</button>' + (cancellable ? '<button class="button secondary" id="cancel-current-trip" type="button">Cancel request</button>' : '') + (t.status === 'completed' && t.paymentStatus !== 'paid' ? '<button class="button primary" id="pay-driver-button" type="button" ' + (state.busy.payment ? 'disabled' : '') + '>Review completed-trip payment</button>' : '') + (t.paymentStatus === 'paid' ? '<button class="button secondary" id="request-refund" type="button">Request refund review</button><p>Refund status: ' + escapeHtml(t.refundStatus || 'No refund requested') + '. Refunds require support review; no automatic refund is claimed.</p>' : '') + '</section>';
}
function renderDriverOnboarding() {
  const question = currentDriverQuestion();
  const value = state.driverForm[question.key] || "";
  const verificationState = state.account?.verification?.state || "not_started";
  const verificationMessage = state.account?.verification?.message || "Complete the driver onboarding wizard and upload a clear vehicle image.";
  const rejected = verificationState === "rejected" || verificationState === "locked" || state.account?.status === "locked";
  return `
    <section class="panel-block" id="driver-portal">
      <div class="section-heading">
        <h3>Verified Driver Portal</h3>
        <p>Farad Fleet AI collects your driver details one step at a time, then runs a human verification review.</p>
      </div>
      ${rejected ? `<div class="detail-card danger-soft"><strong>Vehicle inspection verification failed.</strong><p>${escapeHtml(verificationMessage)} To appeal your model year status or complete manual verification, please talk directly to Mexty at <a href="https://mexty101.web.app" target="_blank" rel="noreferrer">mexty101.web.app</a>.</p></div>` : `<div class="detail-card"><strong>Verification status</strong><p>${escapeHtml(verificationState)} • ${escapeHtml(verificationMessage)}</p></div>`}
      <div class="wizard-shell">
        <div class="wizard-meta">Question ${state.driverStep + 1} of ${driverQuestions.length}</div>
        <div class="wizard-prompt">${escapeHtml(question.prompt)}</div>
        <label class="wizard-field">
          <span>${escapeHtml(question.label)}</span>
          <input id="driver-question-input" data-driver-key="${question.key}" value="${escapeHtml(value)}" placeholder="${escapeHtml(question.placeholder)}">
        </label>
        <div class="wizard-actions">
          <button class="button secondary" type="button" id="driver-prev" ${state.driverStep === 0 ? "disabled" : ""}>Previous Question</button>
          <button class="button secondary" type="button" id="driver-next">${state.driverStep === driverQuestions.length - 1 ? "Stay on Review" : "Next Question"}</button>
        </div>
      </div>
      <form id="driver-onboarding-form" class="stack-form compact">
        <label>
          <span>Vehicle Image for AI Verification</span>
          <input id="driver-image" type="file" accept="image/*">
        </label>
        <div class="muted">Submit a clear vehicle photo. An authorized reviewer must verify identity, vehicle suitability and operating permissions.</div>
        <button class="button primary" type="submit" ${state.busy.driverSave ? "disabled" : ""}>${state.busy.driverSave ? "Verifying vehicle..." : "Submit Driver Verification"}</button>
      </form>
    </section>
  `;
}
function renderDriverTrips() {
  const transitions = {
    awaiting_driver_response: [['accepted', 'Accept and confirm'], ['reject', 'Reject']],
    confirmed: [['en_route', 'Start approach'], ['cancelled', 'Cancel']],
    en_route: [['arrived', 'Mark arrived'], ['cancelled', 'Cancel']],
    arrived: [['in_transit', 'Start journey'], ['cancelled', 'Cancel']],
    in_transit: [['completed', 'Mark completed']]
  };
  return '<section class="panel-block"><h3>Your trip requests</h3><label><input type="checkbox" id="driver-available" disabled aria-label="Current driver availability; use Review availability to change it" ' + (state.account?.available ? 'checked' : '') + '> Available for new booking requests</label><p>New requests appear here after your driver review is complete. Check the pickup, destination and price before accepting.</p>' + state.trips.filter(t=>t.driverUid===(state.account?.uid||state.authUser?.uid)).map(t => '<article class="driver-card"><strong>' + escapeHtml(t.pickup) + ' → ' + escapeHtml(t.destination) + '</strong><p>' + escapeHtml(t.status) + ' · ' + escapeHtml(formatCurrency(t.quote?.totalUsd || 0)) + '</p>' + (transitions[t.status] || []).map(([action, label]) => '<button class="button secondary trip-status" data-trip-id="' + escapeHtml(t.id) + '" data-status="' + action + '" type="button">' + label + '</button>').join('') + (['confirmed', 'en_route', 'arrived', 'in_transit'].includes(t.status) ? '<button type="button" class="button secondary share-trip-location" data-trip-id="' + escapeHtml(t.id) + '">Share live location</button>' : '') + '</article>').join('') + '</section>';
}
function renderAdminCard() {
  if (!isAdminAccount()) return '';
  return '<section class="panel-block"><h3>Farad driver review</h3><p>Administrator access comes from a server-issued claim. Verify identity, vehicle, local operating permissions, service cities and capacity independently. Image-model output cannot approve a driver.</p><form id="driver-review-form" class="stack-form"><label>Driver account ID<input name="driverId" required></label><label>Verified cargo capacity (kg)<input name="capacityKg" type="number" min="1" max="100000" required></label><label>Private evidence record reference<input name="evidenceReference" maxlength="160" required></label><label>Approved service cities<textarea name="serviceAreas" rows="4" placeholder="City | latitude | longitude | radius in km" aria-describedby="service-area-help"></textarea><small id="service-area-help">Required for approval. One city per line, up to 20. Use a public city centre and a verified radius from 1 to 100 km. Both pickup and destination must lie in approved service areas. Country comes from the driver profile.</small></label><label>Decision<select name="decision"><option value="reject">Reject</option><option value="approve">Approve</option></select></label><button class="button primary" type="submit">Save authorized review</button></form></section>';
}
function renderIntegrationCard(provider, label) {
  const integration = state.integrations[provider];
  const status = integration.status || "not_connected";
  return `
    <article class="integration-card">
      <div class="integration-top">
        <strong>${escapeHtml(label)}</strong>
      </div>
      <div class="form-foot">
        <button class="button primary connect-integration" data-integration-connect="${provider}" type="button" ${status === "pending" ? "disabled" : ""}>
          ${status === "connected" ? "Connected" : status === "pending" ? "Waiting" : "Connect"}
        </button>
      </div>
    </article>
  `;
}
function renderIntegrationsMarketplacePanel() {
  return `
    <section class="panel-block">
      <div class="section-heading">
        <h3>Integrations Marketplace</h3>
      </div>
      <div class="integration-grid">
        ${renderIntegrationCard("chatgpt", "ChatGPT")}
        ${renderIntegrationCard("calendar", "Google Calendar")}
        ${renderIntegrationCard("slack", "Slack")}
      </div>
    </section>
  `;
}
function renderDeveloperSettingsPanel() {
  const token = state.developerSettings.apiToken;
  const created = state.developerSettings.tokenCreatedAt ? formatDateTime(state.developerSettings.tokenCreatedAt) : "No active token";
  return `
    <section class="panel-block">
      <div class="section-heading">
        <h3>Developer Settings</h3>
        <p>Manage a mocked Farad API token for future automations, partner dispatches, and secure account extensions.</p>
      </div>
      <div class="developer-token-box">
        <div>
          <span class="muted">Current API Token</span>
          <code>${token ? escapeHtml(token) : "No token generated yet"}</code>
        </div>
        <div>
          <span class="muted">Created</span>
          <strong>${escapeHtml(created)}</strong>
        </div>
      </div>
      <div class="form-foot">
        <button class="button primary" id="generate-api-token" type="button">${token ? "Regenerate Token" : "Generate Token"}</button>
        <button class="button secondary" id="revoke-api-token" type="button" ${token ? "" : "disabled"}>Revoke Token</button>
      </div>
    </section>
  `;
}
function renderUserPremiumWorkspace() {
  if (state.account?.role !== "user") {
    return "";
  }
  return `
    <section class="premium-workspace">
      <div class="tab-row workspace-tabs">
        <button class="tab ${state.userWorkspaceTab === "integrations" ? "active" : ""}" data-user-workspace-tab="integrations" type="button">Integrations Marketplace</button>
        <button class="tab ${state.userWorkspaceTab === "developer" ? "active" : ""}" data-user-workspace-tab="developer" type="button">Developer Settings</button>
      </div>
      ${state.userWorkspaceTab === "developer" ? renderDeveloperSettingsPanel() : renderIntegrationsMarketplacePanel()}
    </section>
  `;
}
function renderFounderAndPolicies() {
  const page = landingPage();
  if (page === "founder") {
    return `
      <section class="page-shell" id="founder">
        <div class="founder-hero">
          <div class="founder-mark">
            <img src="/logo.png" alt="Farad AI logo">
          </div>
          <h1 class="founder-title">The Mind Behind Farad AI</h1>
        </div>
        <article class="panel-block page-panel narrative-card">
          <p class="policy-text">
I am <strong>Jeremiah Adedurin</strong>, also known as Jerry Adedurin, Founder of Prae Technologies, AI Engineer, Software Engineer, Product Builder, and the architect behind Farad AI. I hold a Bachelor of Science (B.Sc.) in Computer Science, Magna Cum Laude (High Honors), from University of the People and develop AI-powered software products for a global audience.
</p>
          <p class="policy-text">
            My journey into technology was built on persistence, reinvention, and an obsession with designing systems that solve real human problems at scale. I taught myself to master complex tools, sharpened my engineering mindset through years of deep practice, and kept building until difficult ideas became usable products.
          </p>
          <p class="policy-text">
            Farad AI exists because movement, logistics, and delivery should feel smarter, calmer, and more coordinated. I built it to turn modern automation into something practical people can trust every day.
          </p>
        </article>
        <article class="panel-block page-panel narrative-card">
          <div class="section-heading">
            <h3>Why Farad AI?</h3>
          </div>
          <p class="policy-text">
            I built Farad AI because transportation and delivery should not feel chaotic, wasteful, or guess-heavy. Whether someone is moving across town, dispatching a driver, or managing premium logistics, the experience should be smooth, exact, and intelligent from start to finish.
          </p>
        </article>
      <article class="panel-block page-panel narrative-card"><section class="founder-media" id="founder-media" aria-labelledby="founder-media-heading">
  <h2 id="founder-media-heading">Founder in the Media</h2>
  <div class="media-list">
    <article class="media-card">
      <p><strong>BusinessDay</strong> · <time datetime="2026-10-23">23 October 2026</time></p>
      <h3 data-historical-title>Stroke survivor resumes Computer Science degree through UoPeople</h3>
      <p>A profile of Jeremiah Adedurin’s education and work building Prae Technologies products.</p>
      <a href="https://businessday.ng/news/article/stroke-survivor-resumes-computer-science-degree-through-uopeople/" target="_blank" rel="noopener noreferrer">Read the BusinessDay feature</a>
    </article>
    <article class="media-card">
      <p><strong>University of the People · Student Stories</strong></p>
      <h3 data-historical-title>“UoPeople Was the Only University That Felt Possible”: Jeremiah A., a Computer Science Student from Nigeria</h3>
      <p>The university’s account of Jeremiah’s learning journey and product-building work.</p>
      <a href="https://www.uopeople.edu/student-experience/student-life/student-stories/jeremiah-a-uopeople-student-stories/" target="_blank" rel="noopener noreferrer">Read the university story</a>
    </article>
  </div>
  <p class="media-context">Original headlines describe the time of publication. Jeremiah is now a B.Sc. Computer Science graduate, Magna Cum Laude (High Honors), of University of the People. These features do not imply publisher endorsement of Prae Technologies or its products.</p>
</section></article>
</section>
    `;
  }
  if (page === "policies") {
    return `
      <section class="page-shell" id="policies">
        <article class="panel-block page-panel legal-panel">
          <div class="section-heading">
            <h2>Privacy Policy</h2>
            <p>Last updated: 3 December 2026</p>
          </div>

          <p class="policy-text"><strong>About Farad</strong></p><p class="policy-text">Farad AI helps people plan rides, transport and deliveries in their own words. It is built by Prae Technologies. Farad accepts accounts and domestic trip requests across countries. Rides and deliveries are available only where approved, available drivers have verified service areas covering both your pickup and destination. Local legal requirements and location-provider coverage also apply. Support for an international address does not promise an operating service in that country or city. No external logistics partner is connected in this release. Cross-border trips are not supported. Farad is not an emergency service or a self-driving taxi.</p>
          <p class="policy-text"><strong>Accounts and trip requests</strong></p><p class="policy-text">Create an account with email or Google. Drivers join free and need an authorized review before receiving requests. Check your pickup, destination, estimate and driver details. Sending a request does not confirm a trip. The assigned driver must accept first. Estimates may use straight-line distance; they are not traffic forecasts.</p>
          <p class="policy-text"><strong>Free and paid use</strong></p><p class="policy-text">Each account has a one-time free allowance of 10 messages to Farad, 6 driver searches and 2 trip requests. It does not renew. The existing USD 29 Farad plan and USD 39 Prae Ecosystem Pass are optional monthly plans with 300 messages, 150 searches and 60 requests per UTC calendar month. Paid access lasts 30 days per verified payment. Trip fares are separate. Existing subscription records and earlier usage are preserved. Optional one-time extra-use packs add the published allowances after backend payment verification, for customers and drivers on any plan. Credits are used after included allowances, do not expire or reset and do not change subscriptions. They are Farad service allowances, not Groq tokens, money or trip fares. Refund requests require support review.</p>
          <p class="policy-text"><strong>Privacy and location</strong></p><p class="policy-text">Farad uses account, trip, vehicle, payment-reference and preference records to run the service. Location and microphone access are optional. You can type a pickup instead and review a shared pickup point before using it. Driver location is shared only with trip participants while the driver chooses to share it. Sharing stops when this screen is hidden or closed. Connection or device limits can delay updates. Voice recognition may use your browser’s speech provider; you can keep typing. Firebase and Supabase process service records, and hosted checkout is provided by Flutterwave. When AI assistance is enabled, Groq may process your trip messages and proposed trip details to understand your request. Avoid sharing passwords, card details or identity documents in chat. These providers may process data outside your country. Using Farad does not mean every payment method or local transport service is available in your location.</p>
          <p class="policy-text"><strong>Maps, payments and your choices</strong></p><p class="policy-text">Optional maps use OpenStreetMap. Public landmark lookup uses Geoapify with app-wide rate limiting and caching after your confirmation. Do not submit private home addresses, personal details or exact GPS points for that lookup. Exact private pickup lookup needs a suitable separately configured provider. Hosted checkout uses Flutterwave. A browser payment message never grants access: the server must verify it. Farad does not ask you to enter card details into chat. Sounds, spoken replies, browser alerts and VR are optional and depend on your device. Standard text controls remain available.</p>
          <p class="policy-text"><strong>Refunds, safety and support</strong></p><p class="policy-text">Refund requests go through Prae Technologies support review. A request does not issue an automatic refund. Driver payouts and emergency assistance are not connected through this release. For account, privacy, deletion, payment or trip questions, <a href="mailto:support@praetechnologies.online">contact support</a>. Contact local emergency services directly for urgent help.</p>
        </article>
      </section>
    `;
  }
  return `
    <section class="page-shell compact-empty"></section>
  `;
}
function renderUserDashboard(){return promptViews.customerFrame({name:(state.account?.fullName||state.authUser?.displayName||'there').split(' ')[0],chat:renderConversation(),usage:renderUsageSummary(),plans:promptViews.pricing(),review:locationPanel()+renderMarketplace()+renderTripStatus(),map:renderMapPanel(),manual:renderTripWizard(),more:window.env?.FARAD_STAGE_MODE===true?'<p>Extra account tools are disabled in this private test preview.</p>':renderUserPremiumWorkspace(),admin:renderAdminCard(),pendingRoutes:renderPendingInterviewRoutes()});}
function renderDriverDashboard(){const profile=renderDriverOnboarding().replace(/(<input[^>]*id="driver-image"[^>]*)(>)/,'$1 disabled aria-label="Private uploads are not available yet"$2').replace(/(<input[^>]*id="driver-available"[^>]*)(>)/,'$1 disabled$2');return promptViews.driverFrame({name:(state.account?.fullName||state.authUser?.displayName||'driver').split(' ')[0],chat:promptViews.chat({messages:assistantUI.driverMessages,prompt:assistantUI.driverPrompt,busy:false,driver:true,pending:assistantUI.pendingAction?.driver?assistantUI.pendingAction:null,preferences:readPreferences(),voiceSupported:voiceAvailable(),voiceListening:assistantUI.voiceListening==='driver',missing:assistantUI.onboardingMissing||[]}),jobs:'<section class="support-note"><button type="button" class="text-button" data-trip-notifications>Allow trip notifications</button><p>Optional browser alerts while the app is connected. No background alerts are promised when it is closed.</p></section>'+(locationTools.state.tripId?'<section class="support-note"><p role="status">'+escapeHtml(locationTools.state.message)+'</p><button type="button" class="button secondary" data-location-stop>Stop sharing location</button></section>':'')+renderDriverTrips(),profile,extras:renderUsageSummary()+'<details class="extra-tools"><summary>Optional monthly plans</summary>'+promptViews.pricing()+'</details>',admin:renderAdminCard(),verified:state.account?.status==='verified'&&state.account?.verification?.approved===true,available:state.account?.available===true});}
function renderApp(){
 const focused=document.activeElement,focusId=focused?.id,selection=typeof focused?.selectionStart==='number'?[focused.selectionStart,focused.selectionEnd]:null;const page=landingPage();
 const nav='<a class="skip-link" data-skip-main href="#main-content">Skip to main content</a><header class="topbar"><a class="brand" href="#home"><img src="/logo.png" alt="Farad AI" width="42" height="42"><div><strong>Farad AI</strong><span>Travel and deliveries, made simpler.</span></div></a><button class="menu-button" id="menu-button" type="button" aria-expanded="'+Boolean(state.menuOpen)+'" aria-controls="site-nav">Menu</button><nav id="site-nav" class="'+(state.menuOpen?'open':'')+'" aria-label="Main navigation"><a href="#home">Ask Farad</a><a href="#pricing">Plans</a><a href="#driver-portal" data-portal="driver">For drivers</a><a href="#founder">About</a><a href="#policies">Policies</a>'+(state.authUser?'<button type="button" class="text-button" data-back-chat>My assistant</button>':'<button type="button" class="text-button" data-open-auth>Sign in</button>')+'</nav>'+(window.FaradTheme?.control()||'')+'</header>';
 let content;if(page==='founder'||page==='policies')content=renderFounderAndPolicies();else if(page==='pricing')content=promptViews.pricing()+(state.authUser?'<button type="button" class="button secondary" data-back-chat>Back to my assistant</button>':assistantUI.showAuth?renderAuth():'');else if(state.authUser&&state.account)content=isDriver()?renderDriverDashboard():renderUserDashboard();else content=renderLanding()+(assistantUI.showAuth?renderAuth():'<section class="auth-welcome"><p>Start with a one-time free allowance. Your trips and payments always need your approval.</p><button class="button secondary" type="button" data-open-auth>Sign in or create an account</button></section>');
 app.innerHTML='<div class="shell">'+nav+(state.alert?renderAlert():'')+'<main id="main-content" tabindex="-1">'+content+'</main><footer class="footer"><span>&copy; 2026 Prae Technologies. All rights reserved.</span><span><a href="#founder">Founder and media</a> · <a href="#policies">Terms, privacy and refunds</a> · <a href="mailto:support@praetechnologies.online">Get support</a></span></footer></div>';
 if(window.env?.FARAD_STAGE_MODE===true){const notice=document.createElement('aside');notice.className='staging-notice';notice.setAttribute('role','note');notice.textContent='Private staging preview. Test customers, driver and estimates only. No real ride, delivery or payment. Use Maryland Mall, Lagos and Ikeja City Mall, Lagos for the test route.';if(state.authUser){const test=document.createElement('button');test.type='button';test.id='run-staging-checks';test.className='button secondary';test.textContent=assistantUI.stageChecking?'Checking sandbox…':'Run isolated sandbox checks';test.disabled=Boolean(assistantUI.stageChecking);notice.append(document.createElement('br'),test);const output=document.createElement('pre');output.id='staging-check-results';output.setAttribute('role','status');output.textContent=assistantUI.stageResults||'';notice.append(output);}app.prepend(notice);}
 wireEvents();mountImmersiveControls(document.querySelector('#main-content'));if(focusId){const focus=document.getElementById(focusId);if(focus){focus.focus({preventScroll:true});if(selection)try{focus.setSelectionRange(...selection);}catch{}}}
}
function wireEvents() {
  promptController.wire();
  document.querySelector('[data-account-settings]')?.addEventListener('click',()=>openAccountSettings().catch(()=>setAlert('error','Settings could not open. Please sign in again.')));
  document.querySelectorAll('[data-social-provider]').forEach(button=>button.addEventListener('click',async()=>{
   const name=button.dataset.socialProvider,intent=button.dataset.socialIntent;state.busy.auth=true;
   const role=state.roleView.startsWith('driver')?'driver':'user';render();
   try{const result=await signInWithSocialFlow(name,{role,intent});if(result?.user){await hydrateSession(result.user);setAlert('success','You’re signed in.');}}
   catch(error){setAlert('error',socialAuthMessage(error));}finally{state.busy.auth=false;render();}
  }));
  document.querySelector('#run-staging-checks')?.addEventListener('click',async()=>{if(assistantUI.stageChecking)return;assistantUI.stageChecking=true;assistantUI.stageResults='Checking the deployed isolated environment…';render();try{const {runStagingChecks}=await import('./prompt/staging-checks.js');const result=await runStagingChecks(faradRequest,text=>{assistantUI.stageResults=text;const output=document.querySelector('#staging-check-results');if(output)output.textContent=text;});assistantUI.stageResults+=(result.passed?'\nAll non-payment sandbox checks passed.':'');}catch(error){assistantUI.stageResults+='\nStopped: '+error.message;}finally{assistantUI.stageChecking=false;await hydrateSession(state.authUser);render();}});
  document.querySelector('[data-location-find]')?.addEventListener('click',()=>locationTools.locate());
  document.querySelector('[data-location-use]')?.addEventListener('click',()=>{
    const point=locationTools.choose(true);if(!point)return;
    const pickup='GPS: '+point.lat.toFixed(6)+','+point.lon.toFixed(6);
    state.tripDraft.pickup=pickup;state.intent.pickup=pickup;
    state.conversation.push({role:'ai',content:'I have selected your shared pickup point. Where would you like to go? You can also tell me a different pickup.',time:new Date()});render();
  });
  document.querySelector('[data-location-manual]')?.addEventListener('click',()=>{const wasGps=/^GPS:/.test(state.tripDraft.pickup||'');locationTools.choose(false);if(wasGps){state.tripDraft.pickup='';state.intent.pickup='';}state.commandInput='';render();document.querySelector('#command-input')?.focus();});
  document.querySelector('[data-location-stop]')?.addEventListener('click',()=>locationTools.stop());
  document.querySelector('[data-trip-notifications]')?.addEventListener('click',async()=>{if(!window.Notification){setAlert('info','This browser does not support alerts. Keep Farad open for trip updates.');return;}const permission=await Notification.requestPermission();setAlert('info',permission==='granted'?'Browser trip alerts are allowed while Farad is connected.':'You can still see trip updates in Farad.');});

  document.querySelector('#booking-approval')?.addEventListener('change', event => {
    const q = state.availableDrivers.find(d => d.id === state.selectedDriverId);
    state.approvedQuoteId = event.target.checked ? q?.quoteId || '' : '';
    render();
  });
  document.querySelector('#cancel-current-trip')?.addEventListener('click', async () => {
    if (!window.confirm('Cancel this booking request? Refunds, if applicable, require separate support review.')) return;
    try {
      await updateTripLifecycle(state.currentTrip.id, {
        status: 'cancelled'
      });
      await refreshCurrentTrip();
    } catch (error) {
      setAlert('error', error.message);
    }
  });
  document.querySelector('#request-refund')?.addEventListener('click', async () => {
    if (!window.confirm('Send a refund-review request to support? This does not issue a refund.')) return;
    try {
      const r = await faradRequest('/bookings/' + encodeURIComponent(state.currentTrip.id) + '/refund', {});
      await refreshCurrentTrip();
      setAlert('success', r.notice || 'Refund review is pending. No money has been returned.');
    } catch (error) {
      setAlert('error', error.message);
    }
  });
  document.querySelector('#driver-available')?.addEventListener('change', async event => {
    try {
      const r = await faradRequest('/drivers/availability', {
        available: event.target.checked
      });
      state.account.available = r.available;
      render();
    } catch (error) {
      setAlert('error', error.message);
    }
  });
  document.querySelectorAll('.share-trip-location').forEach(button => button.addEventListener('click', () => shareTripLocation(button.dataset.tripId)));
  document.querySelector('#verify-email')?.addEventListener('click', async () => {
    try {
      await requestEmailVerification();
      setAlert('success', 'Verification email requested. Complete it, then sign in again.');
    } catch {
      setAlert('error', 'Verification email could not be sent. Please try again later.');
    }
  });
  document.querySelector('#driver-review-form')?.addEventListener('submit', async event => {
    event.preventDefault();
    if (!window.confirm('Save this independently verified driver review?')) return;
    const data = new FormData(event.currentTarget);
    try {
      await faradRequest('/drivers/review', {
        driverId: data.get('driverId'),
        capacityKg: Number(data.get('capacityKg')),
        evidenceReference: data.get('evidenceReference'),
        serviceAreas: String(data.get('serviceAreas')||'').split(/\r?\n/).filter(line=>line.trim()).map(line=>{const parts=line.split('|').map(v=>v.trim());if(parts.length!==4)return null;return {city:parts[0],lat:Number(parts[1]||'NaN'),lon:Number(parts[2]||'NaN'),radiusKm:Number(parts[3]||'NaN')};}),
        approved: data.get('decision') === 'approve'
      });
      setAlert('success', 'Authorized driver review saved. The driver must opt into availability separately.');
    } catch (error) {
      setAlert('error', error.message);
    }
  });
  document.querySelectorAll("[data-mode]").forEach(button => {
    button.addEventListener("click", () => {
      state.roleView = button.getAttribute("data-mode");
      assistantUI.portal = state.roleView.startsWith("driver") ? "driver" : "user";
      rememberPreferredRole(assistantUI.portal);
      window.location.hash = assistantUI.portal === "driver" ? "driver-portal" : "home";
      clearAlert();
      render();
    });
  });
  const authForm = document.querySelector("#auth-form");
  if (authForm) {
    authForm.addEventListener("submit", handleAuthSubmit);
    authForm.querySelectorAll("[data-auth-key]").forEach(input => {
      input.addEventListener("input", () => {
        updateAuthField(state.roleView, input.getAttribute("data-auth-key"), input.value);
      });
    });
    authForm.querySelectorAll("[data-toggle-secret]").forEach(button => {
      button.addEventListener("click", () => {
        toggleAuthVisibility(state.roleView, button.getAttribute("data-toggle-secret"));
      });
    });
  }
  const activationForm = document.querySelector("#activation-form");
  if (activationForm) {
    activationForm.addEventListener("submit", handleActivationSubmit);
    activationForm.querySelectorAll("[data-activation-auth-key]").forEach(input => {
      input.addEventListener("input", () => {
        updateActivationAuthField(state.roleView, input.getAttribute("data-activation-auth-key"), input.value);
      });
    });
    activationForm.querySelectorAll("[data-toggle-secret]").forEach(button => {
      button.addEventListener("click", () => {
        const mode = state.roleView.startsWith("driver") ? "driver-signup" : "user-signup";
        toggleAuthVisibility(mode, button.getAttribute("data-toggle-secret"));
      });
    });
  }
  document.querySelector("#forgot-password")?.addEventListener("click", handleForgotPassword);
  document.querySelector("#google-auth-button")?.addEventListener("click", handleGoogleAuth);
  document.querySelector("#google-signup-button")?.addEventListener("click", handleGoogleAuth);
  document.querySelector("#menu-button")?.addEventListener("click", () => {
    state.menuOpen = !state.menuOpen;
    render();
  });
  document.querySelectorAll("#site-nav a").forEach(link => {
    link.addEventListener("click", () => {
      state.menuOpen = false;
      render();
    });
  });
  document.querySelector("#logout-button")?.addEventListener("click", async () => {
    await logout();
  });
  const tripInput = document.querySelector("#trip-question-input");
  tripInput?.addEventListener("input", () => updateTripField(tripInput.getAttribute("data-trip-key"), tripInput.value));
  document.querySelector("#trip-prev")?.addEventListener("click", () => {
    state.tripStep = Math.max(0, state.tripStep - 1);
    render();
  });
  document.querySelector("#trip-next")?.addEventListener("click", () => {
    state.tripStep = Math.min(tripQuestions.length - 1, state.tripStep + 1);
    render();
  });
  const driverInput = document.querySelector("#driver-question-input");
  driverInput?.addEventListener("input", () => updateDriverField(driverInput.getAttribute("data-driver-key"), driverInput.value));
  document.querySelector("#driver-prev")?.addEventListener("click", () => {
    state.driverStep = Math.max(0, state.driverStep - 1);
    render();
  });
  document.querySelector("#driver-next")?.addEventListener("click", () => {
    state.driverStep = Math.min(driverQuestions.length - 1, state.driverStep + 1);
    render();
  });
  const driverImageInput = document.querySelector("#driver-image");
  driverImageInput?.addEventListener("change", async event => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    state.driverForm.vehicleImageFile = file;
    state.driverForm.vehicleImageName = file.name;
    state.driverForm.vehicleImageBase64 = await fileToBase64(file);
  });
  document.querySelector("#driver-onboarding-form")?.addEventListener("submit", handleDriverOnboardingSubmit);
  const aiForm = document.querySelector("#ai-form");
  aiForm?.addEventListener("submit", handleAiSubmit);
  document.querySelector("#command-input")?.addEventListener("input", event => {
    state.commandInput = event.target.value;
  });
  document.querySelector("#sync-marketplace")?.addEventListener("click", refreshDriverMarketplace);
  document.querySelector("#map-pickup-input")?.addEventListener("input", event => {
    updateTripField("pickup", event.target.value);
  });
  document.querySelector("#map-destination-input")?.addEventListener("input", event => {
    updateTripField("destination", event.target.value);
  });
  document.querySelector("#use-current-location")?.addEventListener("click", requestCurrentLocation);
  document.querySelector("#refresh-route-preview")?.addEventListener("click", () => syncRoutePreview());
  document.querySelectorAll(".select-driver").forEach(button => {
    button.addEventListener("click", () => {
      state.selectedDriverId = button.getAttribute("data-driver-id");
      state.routeMap.driverCoords = null;
      state.approvedQuoteId = "";
      state.bookingRequestId = "";
      render();
    });
  });
  document.querySelector("#create-trip-button")?.addEventListener("click", handleCreateTrip);
  document.querySelectorAll("[data-subscribe-tier]").forEach(button => {
    button.addEventListener("click", () => handleSubscriptionCheckout(button.dataset.subscribeTier));
  });
  document.querySelectorAll('[data-credit-pack]').forEach(button=>button.addEventListener('click',()=>handleCreditCheckout(button.dataset.creditPack)));
  document.querySelector("#refresh-trip")?.addEventListener("click", refreshCurrentTrip);
  document.querySelector("#pay-driver-button")?.addEventListener("click", handleTripPayment);
  document.querySelectorAll(".use-interview-route").forEach(button => {
    button.addEventListener("click", () => {
      const route = state.pendingInterviewRoutes.find(item => item.id === button.getAttribute("data-route-id"));
      if (!route) {
        return;
      }
      state.tripDraft = {
        ...state.tripDraft,
        destination: route.interview?.destination || state.tripDraft.destination,
        arrivalTime: route.interview?.scheduledTimestamp || route.interview?.scheduledAt || state.tripDraft.arrivalTime
      };
      state.tripStep = 0;
      setAlert("success", "Interview route loaded into Farad trip intake. Add pickup details, then refresh the driver marketplace.");
      render();
    });
  });
  document.querySelectorAll("[data-user-workspace-tab]").forEach(button => {
    button.addEventListener("click", () => {
      state.userWorkspaceTab = button.getAttribute("data-user-workspace-tab");
      render();
    });
  });
  document.querySelectorAll("[data-integration-connect]").forEach(button => {
    button.addEventListener("click", () => {
      connectIntegration(button.getAttribute("data-integration-connect"));
    });
  });
  document.querySelectorAll("[data-integration-disconnect]").forEach(button => {
    button.addEventListener("click", () => {
      disconnectIntegration(button.getAttribute("data-integration-disconnect"));
    });
  });
  document.querySelector("#generate-api-token")?.addEventListener("click", generateApiToken);
  document.querySelector("#revoke-api-token")?.addEventListener("click", revokeApiToken);
  document.querySelectorAll(".trip-status").forEach(button => {
    button.addEventListener("click", async () => {
      if (!window.confirm('Confirm this booking status change?')) return;
      try {
        await updateTripLifecycle(button.getAttribute('data-trip-id'), {
          status: button.getAttribute('data-status')
        });
        await loadTripsForCurrentUser();
        setAlert('success', 'The server saved the authorized booking status.');
      } catch (error) {
        setAlert('error', error.message);
      }
    });
  });
  mountRouteMap();
}
async function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      resolve(result.split(",")[1] || "");
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
async function buildRouteIntelligence() {
  const result = await fetchAvailableDrivers({
    intent: intentFromDraft()
  });
  state.availableDrivers = result.quotes.map(q => ({
    ...q.driver,
    ...q,
    id: q.driver.id,
    quote: {
      totalUsd: q.amountCents / 100,
      amountCents: q.amountCents
    }
  }));
  const route = result.quotes[0]?.route;
  state.mapEmbedUrl = route ? computeMapUrl({
    lat: route.pickup.lat,
    lng: route.pickup.lon
  }, {
    lat: route.destination.lat,
    lng: route.destination.lon
  }) : '';
  return result;
}
async function refreshDriverMarketplace() {
  if (state.busy.drivers) return;
  state.busy.drivers = true;
  state.approvedQuoteId = '';
  state.selectedDriverId = '';
  state.bookingRequestId = '';
  render();
  try {
    const result = await buildRouteIntelligence();
    state.alert = {
      type: result.quotes.length ? 'success' : 'error',
      message: result.notice
    };
  } catch (error) {
    state.availableDrivers = [];
    state.alert = {
      type: 'error',
      message: error.message
    };
  } finally {
    state.busy.drivers = false;
    render();
  }
}
async function handleAiSubmit(event){return promptController.submitCustomer(event);}
async function handleDriverOnboardingSubmit(event){return promptController.queueProfile(event);}
async function handleCreateTrip() {
  const selected = state.availableDrivers.find(d => d.id === state.selectedDriverId);
  if (!selected || state.approvedQuoteId !== selected.quoteId) {
    setAlert('error', 'Review and approve the current estimate first.');
    return;
  }
  if (state.busy.drivers) return;
  state.busy.drivers = true;
  if (!state.bookingRequestId) state.bookingRequestId = requestKey();
  render();
  try {
    const t = await createMarketplaceTrip({
      quote: selected,
      approved: true,
      idempotencyKey: state.bookingRequestId
    });
    state.currentTripId = t.id;
    state.currentTrip = t;
    await loadTripsForCurrentUser();
    state.availableDrivers = [];
    state.approvedQuoteId = '';
    setAlert('success', 'Request saved. Waiting for the assigned driver; the booking is not yet confirmed.');
  } catch (error) {
    setAlert('error', error.message);
  } finally {
    state.busy.drivers = false;
    render();
  }
}
async function refreshCurrentTrip() {
  if (!state.currentTripId) {
    await loadTripsForCurrentUser();
    return;
  }
  const trip = await getTripRecord(state.currentTripId);
  state.currentTrip = trip;
  await loadTripsForCurrentUser();
}
async function handleCreditCheckout(packId){
  const pack=state.subscription.creditPacks?.packs?.[packId];
  if(!state.authUser||!state.subscription.creditPacks?.enabled||!pack){setAlert('info','Extra-use checkout is not available yet. Your existing plan is unchanged.');return;}
  if(!window.confirm('Buy one Farad extra-use pack for USD '+pack.priceUsd+'? It adds '+pack.credits.aiCommands+' messages, '+pack.credits.driverSearches+' searches and '+pack.credits.dispatches+' trip requests after server verification. No subscription is started or changed.'))return;
  state.busy.payment=true;render();try{await openCreditCheckout(packId);}catch(error){setAlert('error',error.message);}finally{state.busy.payment=false;render();}
}
async function handleSubscriptionCheckout(productTier = PRODUCT_TIER) {
  if(!state.authUser){assistantUI.showAuth=true;assistantUI.showPlans=true;state.roleView='user-login';window.location.hash='home';setAlert('info','Sign in to choose your monthly plan.');return;}
  const plan=planConfiguration[productTier];if(!plan?.purchasable){setAlert('error','Choose a current monthly plan.');return;}
  if(!window.confirm('Subscribe to '+plan.name+' for USD '+plan.priceUsd+' for '+plan.accessDays+' days? Flutterwave will handle checkout, and the server must verify payment.'))return;
  state.busy.payment = true;
  render();
  try {
    await openSubscriptionCheckout({
      planId: productTier
    });
  } catch (error) {
    setAlert("error", error.message);
  } finally {
    state.busy.payment = false;
    render();
  }
}
async function handleActivationRequestSubmit(event) {
  event.preventDefault();
  const {
    fullName,
    email,
    portal,
    txRef,
    note
  } = state.activationRequest;
  if (!fullName.trim() || !email.trim() || !txRef.trim()) {
    setAlert("error", "Enter your full name, email, and payment reference before sending your verification request.");
    return;
  }
  if (!db) {
    setAlert("error", "Verification requests are not available right now. Please contact support.");
    return;
  }
  try {
    await addDoc(collection(db, "activation_requests"), {
      fullName: fullName.trim(),
      email: email.trim(),
      emailLower: email.trim().toLowerCase(),
      portal,
      txRef: txRef.trim(),
      note: note.trim(),
      status: "pending",
      source: "farad-web",
      createdAt: serverTimestamp()
    });
    state.activationRequest = {
      fullName: "",
      email: email.trim(),
      portal,
      txRef: "",
      note: ""
    };
    setAlert("success", "Your verification request has been sent. Access will be updated after payment review.");
  } catch (error) {
    captureAppError(error, {
      area: "activation",
      action: "request-submit"
    });
    setAlert("error", "Verification request could not be sent right now. Please contact support with your payment reference.");
  } finally {
    render();
  }
}
async function handleActivationStatusLookup(event) {
  event.preventDefault();
  const email = state.activationLookup.email.trim();
  const txRef = state.activationLookup.txRef.trim();
  if (!email) {
    setAlert("error", "Enter your email first to check your access status.");
    return;
  }
  try {
    const approval = await loadAccessApprovalByEmail(email);
    if (approval?.status === "active") {
      state.activationLookupResult = {
        status: "approved",
        message: "Your access is active. You can now continue with login using this email.",
        reference: txRef || approval.lastTxRef || ""
      };
      render();
      return;
    }
    const requestSnapshot = await getDocs(query(collection(db, "activation_requests"), where("emailLower", "==", email.toLowerCase()), limit(10)));
    const requests = requestSnapshot.docs.map(item => ({
      id: item.id,
      ...item.data()
    }));
    const matched = txRef ? requests.find(item => String(item.txRef || "").trim().toLowerCase() === txRef.toLowerCase()) : requests[0];
    if (!matched) {
      state.activationLookupResult = {
        status: "not_found",
        message: "No access request was found for this email yet. Activate your subscription and send your payment reference first.",
        reference: txRef
      };
      render();
      return;
    }
    const statusMap = {
      pending: "Your verification request is pending review. Please check back shortly.",
      approved: "Your payment has been approved. You can continue with login using this email.",
      rejected: "Your request was not approved yet. Please contact support with your payment reference."
    };
    state.activationLookupResult = {
      status: matched.status || "pending",
      message: statusMap[matched.status || "pending"] || "Your request is being reviewed.",
      reference: matched.txRef || txRef
    };
  } catch (error) {
    captureAppError(error, {
      area: "activation",
      action: "status-lookup"
    });
    state.activationLookupResult = {
      status: "unavailable",
      message: "Status lookup is not available right now. Please contact support with your payment reference.",
      reference: txRef
    };
  } finally {
    render();
  }
}
async function loadActivationRequests() {
  if (!db || !isAdminAccount()) {
    state.activationRequests = [];
    return;
  }
  const snapshot = await getDocs(query(collection(db, "activation_requests"), where("status", "==", "pending"), limit(20)));
  state.activationRequests = snapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));
}
async function handleActivationDecision(requestId, decision) {
  const request = state.activationRequests.find(item => item.id === requestId);
  if (!request || !db || !state.authUser?.email) {
    return;
  }
  state.busy.activationReview = true;
  render();
  try {
    if (decision === "approve") {
      await setDoc(doc(db, "access_approvals", String(request.emailLower || request.email || "").trim().toLowerCase()), {
        email: request.email,
        emailLower: String(request.emailLower || request.email || "").trim().toLowerCase(),
        portal: request.portal || "user",
        status: "active",
        premium_access: {
          farad: true,
          praehire: true
        },
        subscription_status: "active",
        approvedAt: serverTimestamp(),
        approvedBy: state.authUser.email
      }, {
        merge: true
      });
    }
    await updateDoc(doc(db, "activation_requests", requestId), {
      status: decision === "approve" ? "approved" : "rejected",
      reviewedAt: serverTimestamp(),
      reviewedBy: state.authUser.email
    });
    state.activationRequests = state.activationRequests.filter(item => item.id !== requestId);
    setAlert("success", decision === "approve" ? "Access approved successfully." : "Verification request rejected.");
  } catch (error) {
    captureAppError(error, {
      area: "activation",
      action: "admin-decision"
    });
    setAlert("error", "Activation review could not be completed right now.");
  } finally {
    state.busy.activationReview = false;
    render();
  }
}
async function handleTripPayment() {
  const t = state.currentTrip;
  if (!t || state.busy.payment) return;
  if (!window.confirm('Approve payment of ' + formatCurrency(t.quote?.totalUsd || 0) + ' for this completed, driver-confirmed booking?')) return;
  state.busy.payment = true;
  render();
  try {
    await openTripSettlementCheckout({
      bookingId: t.id
    });
    await refreshCurrentTrip();
  } catch (error) {
    setAlert('error', error.message);
  } finally {
    state.busy.payment = false;
    render();
  }
}
function render() {
  renderApp();
}
window.addEventListener('farad-usage',event=>{state.subscription={...state.subscription,...event.detail};});
window.addEventListener("hashchange", () => {
  if (landingPage() === "driver-portal") {
    assistantUI.portal = "driver";
    rememberPreferredRole('driver');
    if (!state.authUser) state.roleView = "driver-login";
    else { assistantUI.showAuth=true; state.roleView='driver-login'; hydrateSession(state.authUser); return; }
  }
  render();
});
if (!firebaseReady) {
  state.loading = false;
  state.alert = {
    type: "error",
    message: "Farad is having trouble connecting. Please try again in a moment."
  };
}
capturePraeHireTransitFromUrl();
window.addEventListener("farad-payment-closed", event => {
  if (event.detail?.type !== "subscription") return;
  state.alert = {
    type: "error",
    message: "Upgrade checkout was closed or cancelled. Your free access remains active."
  };
  clearPendingPayment();
  render();
});
window.addEventListener("farad-payment-verifying", () => {
  state.alert = {
    type: "success",
    message: "Verifying payment securely. Please keep this page open."
  };
  render();
});
window.addEventListener("farad-payment-verification-failed", event => {
  state.alert = {
    type: "error",
    message: event.detail?.message || "Payment verification failed. Your free access remains active."
  };
  clearPendingPayment();
  render();
});
async function bootstrapApp() {
  try {
    resolveIntegrationCallback();
    await ensureAuthPersistence();
    const googleResult = await resolveGoogleRedirectFlow();
    if (googleResult) {
      setAlert("success", `Google ${googleResult.intent === "signup" ? "sign-up" : "login"} completed successfully.`);
      await hydrateSession(googleResult.user);
    } else {
      const currentUser = await waitForCurrentAuthUser(5000);
      if (currentUser?.uid) {
        await hydrateSession(currentUser);
      }
    }
  } catch (error) {
    captureAppError(error, {
      area: "bootstrap",
      action: "initial-auth-routing"
    });
    state.loading = false;
    setAlert("error", friendlyAuthError(error));
  } finally {
    render();
    subscribeToAuth(hydrateSession);
  }
}
state.loading=false;render();
bootstrapApp();
function intentFromDraft() {
  const d = state.tripDraft;
  return {
    ...state.intent,
    country: d.country,
    timeZone: state.intent?.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    pickup: d.pickup,
    destination: d.destination,
    departureDate: d.departureDate,
    departureWindow: d.departureWindow,
    vehicleType: d.vehiclePreference,
    cargo: d.cargoNotes,
    cargoKg: d.cargoKg === '' ? null : Number(d.cargoKg),
    extraStop: d.extraStop,
    arrivalDeadline: d.arrivalTime
  };
}
async function shareTripLocation(tripId) {
 const trip=state.trips.find(t=>t.id===tripId);
 if(!trip||trip.driverUid!==(state.account?.uid||state.authUser?.uid)||!['confirmed','en_route','arrived','in_transit'].includes(trip.status)){setAlert('info','Location sharing is available only to the assigned driver on a confirmed active trip.');return;}
 if(!window.confirm('Share your live location with this trip’s participants while this screen stays open? You can stop at any time.'))return;
 locationTools.start(tripId);
}
window.addEventListener('pagehide',()=>{locationTools.stop();stopTripSubscription();});
document.addEventListener('visibilitychange',()=>{if(document.hidden){locationTools.stop();stopTripSubscription();}else if(state.authUser)subscribeToTrips();});
window.addEventListener('hashchange',()=>{if(locationTools.state.tripId)locationTools.stop();});
async function handleTransportPrompt(event) {
  event.preventDefault();
  if (state.busy.tripAi || !state.commandInput.trim()) return;
  const prompt = state.commandInput.trim();
  state.intent={...state.intent,publicLandmarksConfirmed:false};
  state.conversation.push({
    role: 'user',
    content: prompt,
    time: new Date()
  });
  state.commandInput = '';
  state.busy.tripAi = true;
  state.approvedQuoteId = '';
  state.selectedDriverId = '';
  state.availableDrivers = [];
  state.bookingRequestId = '';
  render();
  try {
    const result = await runFleetConversation({
      prompt,
      intent: intentFromDraft(),
      answerTo: state.intentMissing[0]?.field || ''
    });
    state.intent = result.intent;
    state.intentMissing = result.missing;
    const i = result.intent;
    Object.assign(state.tripDraft, {
      country: i.country,
      pickup: i.pickup,
      destination: i.destination,
      departureDate: i.departureDate,
      departureWindow: i.departureWindow,
      vehiclePreference: i.vehicleType,
      cargoNotes: i.cargo,
      cargoKg: i.cargoKg ?? '',
      arrivalTime: i.arrivalDeadline || ''
    });
    state.conversation.push({
      role: 'ai',
      content: result.text,
      source: result.source,
      time: new Date()
    });
  } catch (error) {
    state.conversation.push({
      role: 'ai',
      content: error.message + ' No booking or payment has been made.',
      source: 'error',
      time: new Date()
    });
  } finally {
    state.busy.tripAi = false;
    state.conversation = state.conversation.slice(-30);
    render();
  }
}
async function persistDriverProfile(event) {
  event.preventDefault();
  if (!state.authUser) {
    return;
  }
  state.busy.driverSave = true;
  render();
  try {
    const verification = await saveDriverOnboarding(state.authUser.uid, state.driverForm);
    state.account = await loadAccountRecord(state.authUser.uid);
    setAlert(verification.state === "pending_review" ? "success" : "error", verification.state === "pending_review" ? "Profile submitted for authorized human review. You are not yet approved to receive bookings." : "Driver verification is not complete. Contact support for review.");
    await loadTripsForCurrentUser();
    return verification;
  } catch (error) {
    setAlert("error", error.message || "Driver verification failed.");
    throw error;
  } finally {
    state.busy.driverSave = false;
    render();
  }
}
