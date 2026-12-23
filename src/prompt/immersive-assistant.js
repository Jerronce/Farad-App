import {auth} from '../config/firebase.js';
import {mountHeadsetChoices,openHeadsetWorkspace} from './headset-workspace.js';
import {xrReply} from './xr-input.js';
const options=()=>({brand:'Farad',composer:document.querySelector('#driver-command-input')?'#driver-command-input':'#command-input',voice:document.querySelector('#driver-command-input')?'[data-voice="driver"]':'[data-voice="user"]',reply:()=>xrReply(document),guestReply:()=>[...document.querySelectorAll('[data-intro-log] .intro-assistant')].at(-1)?.textContent||'What would you like help with?',isSignedIn:()=>Boolean(auth?.currentUser?.uid&&document.querySelector('#app')?.dataset.accountUid===auth.currentUser.uid&&document.querySelector('#command-input,#driver-command-input')),openSignIn:()=>document.querySelector('[data-account-settings],[data-open-auth]')?.click()});
export function mountImmersiveControls(root){if(!root||root.querySelector('.headset-choices'))return;mountHeadsetChoices(root,options());}
export function startImmersive(mode='immersive-vr'){return openHeadsetWorkspace({...options(),mode:mode==='immersive-ar'?'ar':mode==='phone'?'phone':'auto'});}
if(new URLSearchParams(location.search).get('xr')==='1'){const manifest=document.querySelector('link[rel="manifest"]');if(manifest)manifest.href='/xr.webmanifest';}
