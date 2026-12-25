import {auth} from '../config/firebase.js';
import {mountHeadsetChoices,openHeadsetWorkspace} from './headset-workspace.js';
import {xrReply} from './xr-input.js';
import {createQuestLauncher} from './quest-launch.js';
const options=()=>({brand:'Farad',composer:'#driver-command-input,#command-input',voice:'[data-voice="driver"],[data-voice="user"]',reply:()=>xrReply(document),guestReply:()=>[...document.querySelectorAll('[data-intro-log] .intro-assistant')].at(-1)?.textContent||'What would you like help with?',isSignedIn:()=>Boolean(auth?.currentUser?.uid&&document.querySelector('#app')?.dataset.accountUid===auth.currentUser.uid&&document.querySelector('#command-input,#driver-command-input')),openSignIn:()=>document.querySelector('[data-account-settings],[data-open-auth]')?.click()});
let launchStatus='';
function report(text){launchStatus=text;const note=document.querySelector('[data-headset-status]');if(note)note.textContent=text||'Use Enter VR to open the headset view again.';}
const launchQuest=createQuestLauncher({location,host:window,navigator,start:()=>openHeadsetWorkspace({...options(),mode:'quest',onError:report}),report});
export function mountImmersiveControls(root){
 if(!root)return;
 if(!root.querySelector('.headset-choices'))mountHeadsetChoices(root,{...options(),onError:report});
 if(launchStatus)report(launchStatus);
 // Call after the first application render, not after Firebase/account bootstrap.
 void launchQuest();
}
export function startImmersive(mode='immersive-vr'){return openHeadsetWorkspace({...options(),mode:mode==='immersive-ar'?'ar':mode==='phone'?'phone':'auto'});}
if(new URLSearchParams(location.search).get('xr')==='1'){const manifest=document.querySelector('link[rel="manifest"]');if(manifest)manifest.href='/xr.webmanifest';}
