const KEY='farad_interface_preferences';
const defaults={sound:false,spokenReplies:false};
let activeVoice=null;
let lifecycleWindow=null;
export function readPreferences(){try{const saved=JSON.parse(localStorage.getItem(KEY)||'{}');return {sound:saved?.sound===true,spokenReplies:saved?.spokenReplies===true};}catch{return {...defaults};}}
export function updatePreferences(patch){const next=readPreferences();for(const name of Object.keys(defaults))if(typeof patch?.[name]==='boolean')next[name]=patch[name];try{localStorage.setItem(KEY,JSON.stringify(next));}catch{}return next;}
export function voiceAvailable(){return Boolean(window.SpeechRecognition||window.webkitSpeechRecognition);}
export function stopVoice(){if(!activeVoice)return false;const current=activeVoice;current.finish();try{current.recognition.abort();}catch{}return true;}
export function startVoice(onResult,onError,onFinish=()=>{}){
 stopVoice();
 const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Recognition){onError('Voice input is not supported in this browser. You can type instead.');onFinish();return;}
 let recognition,ended=false;
 const finish=()=>{if(ended)return;ended=true;if(activeVoice?.recognition===recognition)activeVoice=null;onFinish();};
 try{
  recognition=new Recognition();recognition.lang='en-NG';recognition.interimResults=false;recognition.maxAlternatives=1;
  activeVoice={recognition,finish};
  recognition.onresult=event=>{if(ended||activeVoice?.recognition!==recognition)return;const text=event.results?.[0]?.[0]?.transcript;try{if(typeof text==='string'&&text.trim())onResult(text.trim().slice(0,4000));else onError('No speech was detected. You can type your request instead.');}finally{finish();}};
  recognition.onerror=event=>{if(ended)return;if(event.error!=='aborted')onError(event.error==='not-allowed'?'Microphone access was not granted. You can keep typing.':'Voice input stopped. You can keep typing.');finish();};
  recognition.onend=finish;
  if(lifecycleWindow!==window){window.addEventListener('pagehide',stopVoice);window.addEventListener('hashchange',stopVoice);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopVoice();});lifecycleWindow=window;}
  recognition.start();return recognition;
 }catch{if(activeVoice?.recognition===recognition)activeVoice=null;try{recognition?.abort();}catch{}onError('Voice input could not start. You can keep typing.');finish();}
}
export function speakReply(text){if(!readPreferences().spokenReplies||!window.speechSynthesis)return;try{const Utterance=window.SpeechSynthesisUtterance||globalThis.SpeechSynthesisUtterance;if(!Utterance)return;window.speechSynthesis.cancel();const phrase=new Utterance(String(text).slice(0,1200));phrase.volume=0.35;phrase.rate=1;window.speechSynthesis.speak(phrase);}catch{}}
export function quietSound(){
 if(!readPreferences().sound)return;
 try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;const context=new Audio();
 const play=()=>{[523.25,659.25].forEach((frequency,index)=>{const tone=context.createOscillator(),gain=context.createGain(),start=context.currentTime+index*.11;tone.type='sine';tone.frequency.value=frequency;gain.gain.setValueAtTime(.0001,start);gain.gain.exponentialRampToValueAtTime(.018,start+.018);gain.gain.exponentialRampToValueAtTime(.0001,start+.17);tone.connect(gain);gain.connect(context.destination);tone.start(start);tone.stop(start+.18);if(index===1)tone.onended=()=>{void context.close().catch(()=>{});};});};
 if(context.state==='suspended')void context.resume().then(play,()=>context.close().catch(()=>{}));else play();
 }catch{}
}
