export {intersectPanel,multiply,keyboardInput} from '../../prae-technologies-website/src/xr-math.js';
export function xrTargets(driver=false){return {composer:driver?'#driver-command-input':'#command-input',form:driver?'#driver-chat-form':'#ai-form',voice:'[data-voice="'+(driver?'driver':'user')+'"]'};}
export function xrReply(document){return [...document.querySelectorAll('.bubble.ai .bubble-body')].at(-1)?.textContent||'Welcome to Farad. Sign in to your own customer or driver account before planning a trip.';}
