import './xr.css';
import {mountHeadsetChoices} from '../../src/prompt/headset-workspace.js';
import {hasCompanyAccount} from './concierge.js';
const section=document.querySelector('#talk');
if(section){
 const controls=document.createElement('div');controls.innerHTML='<button class="button" type="button" id="company-comfort" aria-pressed="false">Larger view</button><button class="button" type="button" id="company-read-reply">Read reply aloud</button><p id="company-xr-status" role="status"></p>';section.append(controls);
 const reply=()=>[...document.querySelectorAll('.company-message.assistant p')].at(-1)?.textContent||'What would you like help with?';
 controls.querySelector('#company-comfort').onclick=event=>{const on=event.currentTarget.getAttribute('aria-pressed')!=='true';event.currentTarget.setAttribute('aria-pressed',String(on));document.documentElement.classList.toggle('company-comfort-view',on);};
 controls.querySelector('#company-read-reply').onclick=()=>{if(!hasCompanyAccount()){document.querySelector('#company-account')?.click();return;}if(window.speechSynthesis){speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(reply()));}};
 mountHeadsetChoices(section,{brand:'Prae Autonomous Systems',composer:'#company-prompt',voice:'#company-voice',reply,guestReply:()=>[...document.querySelectorAll('[data-intro-log] .intro-assistant')].at(-1)?.textContent||'What would you like help with?',isSignedIn:hasCompanyAccount,openSignIn:()=>document.querySelector('#company-account')?.click()});
 window.addEventListener('pagehide',()=>window.speechSynthesis?.cancel(),{once:true});
}
