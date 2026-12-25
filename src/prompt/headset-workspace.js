import {intersectPanel,multiply,keyboardInput} from '../../prae-technologies-website/src/xr-math.js';
import {remoteKey,nextFocus,initialFocus,gamepadActions,perspective,headRotation,inverseRotation,safeDisplayValue,editedText} from './headset-input.js';
import {phoneViewport,phonePoint,phoneRay,phoneMotion,setFieldValue} from './phone-headset.js';
import {withDeadline} from './quest-launch.js';

let current,opening;
const visible=e=>e&&!e.disabled&&!e.closest('[hidden]')&&e.getClientRects().length>0;
const label=e=>e.getAttribute('aria-label')||e.labels?.[0]?.textContent.trim()||e.placeholder||e.textContent.trim()||e.name||'Choose';
const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
const xrAvailable={vr:{supported:false,checked:!globalThis.navigator?.xr},ar:{supported:false,checked:!globalThis.navigator?.xr}};
const xrProbe=globalThis.navigator?.xr?Promise.all(['immersive-vr','immersive-ar'].map(async(mode,i)=>{const check=xrAvailable[i?'ar':'vr'];try{check.supported=await withDeadline(navigator.xr.isSessionSupported(mode),4000,'Headset probe timed out');}catch{}finally{check.checked=true;}})):Promise.resolve();

// Uses the existing authenticated forms, including their approval and role checks.
// Passwords remain local, are masked on the panel and never spoken or logged.
export function openHeadsetWorkspace(options){if(current)return Promise.resolve(current);if(opening)return opening;opening=startWorkspace(options);return opening.finally(()=>{opening=null;});}
async function startWorkspace(options){
 if(current)return current;
 const {brand,composer,voice,reply,openSignIn,isSignedIn}=options;
 let mode=options.mode||'auto',session,space,gl,program,texture,quad,grid,frameId,ended=false,watchdog,lastGoodFrame=0;
 let buttons=[],hit=null,focus=-1,field=null,page=0,inputPage=0,actionPage=0,caps=false,symbols=0,menu=false,lastReply='',lastPaint=0,mirrored=null;
 let yaw=0,pitch=0,baseOrientation=null,held=new Set(),lastSelect=0,dwellStart=0,dwellTarget=null,usingRemote=false;
 let gazeEnabled=false,sounds=false,audio,positioned=false,enteredFullscreen=false;
 let phoneLayout,motionMatrix=identity,motionHint='Move your phone, use your remote, or drag to look around.',pointer=null,lastFrame=0;
 const resources=[],previous=document.activeElement,abort=new AbortController(),signal=abort.signal;
 try{sounds=localStorage.getItem('prae_headset_sounds')==='true';}catch{}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const questLaunch=mode==='quest'; // already checked immersive-vr in the installed PWA
 const check=xrAvailable[mode==='ar'?'ar':'vr'];
 if(mode!=='phone'&&!questLaunch&&!check.checked)throw Error('The headset check is still finishing. Choose Enter VR again in a moment, or choose Phone headset.');
 const xrSupported=questLaunch||(mode!=='phone'&&check.supported);
 if(mode==='ar'&&!xrSupported)throw Error('This browser cannot open a see-through view. Choose Phone headset or VR instead.');
 mode=xrSupported?(mode==='ar'?'immersive-ar':'immersive-vr'):'phone';
 const canvas=document.createElement('canvas'),board=document.createElement('canvas');board.width=1024;board.height=1024;
 canvas.className='prae-headset-canvas';canvas.setAttribute('aria-label',brand+' headset view');canvas.setAttribute('role','application');canvas.tabIndex=0;
 Object.assign(canvas.style,{position:'fixed',inset:'0',width:'100vw',height:'100dvh',maxWidth:'none',maxHeight:'none',zIndex:2147483000,background:'#07131f',touchAction:'none'});
 const paint=board.getContext('2d');if(!paint)throw Error('The headset view could not open.');
 document.body.append(canvas);canvas.focus();
 const mirrorStyle=document.createElement('style');mirrorStyle.textContent='dialog.prae-headset-mirrored{position:fixed!important;inset:0!important;margin:0!important;width:100vw!important;height:100dvh!important;max-width:none!important;max-height:none!important;padding:0!important;border:0!important;background:transparent!important;overflow:visible!important;pointer-events:none!important}dialog.prae-headset-mirrored::backdrop{background:transparent!important}dialog.prae-headset-mirrored>:not(.prae-headset-canvas){opacity:0!important;pointer-events:none!important}dialog.prae-headset-mirrored>.prae-headset-canvas{pointer-events:auto!important;opacity:1!important}';document.body.append(mirrorStyle);
 function mirror(dialog){if(dialog===mirrored&&canvas.isConnected)return;if(mirrored)mirrored.classList.remove('prae-headset-mirrored');mirrored=dialog;inputPage=0;actionPage=0;field=null;focus=-1;if(dialog){dialog.classList.add('prae-headset-mirrored');dialog.append(canvas);}else document.body.append(canvas);canvas.focus({preventScroll:true});}
 const model=new Float32Array([1.8,0,0,0,0,1.8,0,0,0,0,1,0,0,0,-1.6,1]);
 let accountRequested=false;
 const guestRoot=()=>document.querySelector(options.guestRoot||'[data-prae-guest-form]');
 const composerElement=()=>!isSignedIn()&&guestRoot()?guestRoot().querySelector('textarea,input:not([type=hidden])'):document.querySelector(composer);
 const say=()=>isSignedIn()?reply():options.guestReply?.()||'Sign in to continue. You can use your email here, or open your usual sign-in option.';
 const phonePose=()=>multiply(headRotation(yaw,pitch),motionMatrix);
 const centre=()=>{baseOrientation=null;motionMatrix=identity;yaw=0;pitch=0;usingRemote=false;focus=-1;};
 const clickSound=()=>{if(!sounds)return;try{audio??=new (window.AudioContext||window.webkitAudioContext)();const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.value=480;g.gain.setValueAtTime(.025,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.07);o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.08);}catch{}};
 function close(){if(ended)return;ended=true;clearInterval(watchdog);abort.abort();try{if(frameId!=null){if(session)session.cancelAnimationFrame?.(frameId);else cancelAnimationFrame(frameId);}}catch{}
  try{window.speechSynthesis?.cancel();}catch{}try{audio?.close().catch(()=>{});}catch{}
  if(gl){for(const [kind,value]of resources)try{gl[kind](value);}catch{}}try{paint.clearRect(0,0,1024,1024);}catch{}
  if(mirrored)mirrored.classList.remove('prae-headset-mirrored');mirrorStyle.remove();canvas.remove();
  try{if(enteredFullscreen&&document.fullscreenElement===document.documentElement)document.exitFullscreen?.().catch(()=>{});}catch{}try{screen.orientation?.unlock?.();}catch{}current=null;if(previous?.isConnected)try{previous.focus();}catch{}}
 const leave=()=>{close();try{void session?.end()?.catch(()=>{});}catch{}};
 function recover(){if(ended)return;leave();options.onError?.('Headset view stopped responding. Choose Enter VR to try again, or use this standard view.');}
 canvas.addEventListener('webglcontextlost',recover,{signal});
 function checkFrames(){if(ended)return;if(document.hidden||session?.visibilityState==='hidden'){lastGoodFrame=performance.now();return;}if(performance.now()-lastGoodFrame>8000)recover();}

 function add(text,x,y,w,h,action){const i=buttons.length,over=focus===i||(hit&&hit.x>=x&&hit.x<x+w&&hit.y>=y&&hit.y<y+h);buttons.push({label:String(text),x,y,w,h,action});paint.fillStyle=over?'#236e79':'#163347';paint.fillRect(x,y,w,h);paint.strokeStyle=over?'#e8fff7':'#67b8c3';paint.lineWidth=over?4:2;paint.strokeRect(x,y,w,h);paint.fillStyle='#fff';paint.font='25px system-ui';paint.textAlign='center';paint.fillText(String(text).slice(0,43),x+w/2,y+h/2+9,w-12);paint.textAlign='left';}
 function wrap(text,x,y,width,lineHeight,maxLines){let n=0,line='';for(const word of String(text).replace(/\s+/g,' ').split(' ')){const next=line?line+' '+word:word;if(paint.measureText(next).width>width&&line){paint.fillText(line,x,y+n*lineHeight);n++;line=word;if(n>=maxLines)break;}else line=next;}if(n<maxLines)paint.fillText(line,x,y+n*lineHeight);}
 function surface(){const dialog=[...document.querySelectorAll('dialog[open]')].filter(visible).at(-1);const auth=!isSignedIn();const trial=guestRoot();const root=dialog||(!accountRequested&&auth&&visible(trial)?trial:accountRequested?document.querySelector(options.authRoot||'#auth-form'):auth&&!trial?document.querySelector(options.authRoot||'#auth-form'):null);
  if(root)return {root,inputs:[...root.querySelectorAll('input:not([type=hidden]):not([type=file]),textarea,select')].filter(visible),actions:[...root.querySelectorAll('button,[role=button]')].filter(visible)};
  const pending=document.querySelector('#assistant-confirm-action');return {root:null,inputs:[],actions:pending?[pending,document.querySelector('#assistant-dismiss-action')].filter(visible):[]};}
 function edit(key,literal=false){const target=field||composerElement();if(!target||!visible(target)||target.disabled||target.readOnly)return;
  if(target.type==='checkbox'){target.checked=!target.checked;target.dispatchEvent(new Event('change',{bubbles:true}));return;}
  if(target.tagName==='SELECT'){const choices=[...target.options].filter(o=>!o.disabled&&!o.hidden);const next=choices[(choices.findIndex(o=>o.value===target.value)+1)%choices.length];if(next)target.value=next.value;target.dispatchEvent(new Event('change',{bubbles:true}));return;}
  setFieldValue(target,editedText(target.value,key,{literal,caps,maxLength:target.maxLength}));}
 function choose(i){if(i<0||!buttons[i]||performance.now()-lastSelect<180)return;lastSelect=performance.now();buttons[i].action();clickSound();lastPaint=0;}
 function action(key){if(key==='exit'){leave();return;}if(key==='menu'){menu=!menu;focus=-1;return;}if(key==='back'){edit('Back');return;}if(key==='select'){const pointed=buttons.findIndex(b=>hit&&hit.x>=b.x&&hit.x<b.x+b.w&&hit.y>=b.y&&hit.y<b.y+b.h);const i=focus>=0?focus:pointed>=0?pointed:initialFocus(buttons);usingRemote=true;focus=i;choose(i);return;}usingRemote=true;focus=focus<0?initialFocus(buttons):nextFocus(buttons,focus,key);lastPaint=0;}
 function draw(time){if(time-lastPaint<65)return;lastPaint=time;buttons=[];
  paint.fillStyle='#07131f';paint.fillRect(0,0,1024,1024);paint.fillStyle='#a3efe6';paint.font='bold 35px system-ui';paint.fillText(brand,30,47);
  add('Exit',890,14,108,48,leave);add(menu?'Back':'Menu',770,14,108,48,()=>{menu=!menu;focus=-1;});
  const form=surface();mirror(form.root?.tagName==='DIALOG'?form.root:null);if(field&&!field.isConnected)field=null;
  if(menu){paint.font='29px system-ui';paint.fillStyle='#fff';wrap('Use the arrows and select button on your remote. You can also look at a button and choose Look to select.',35,106,940,38,3);
   const entries=[['Sounds: '+(sounds?'on':'off'),()=>{sounds=!sounds;try{localStorage.setItem('prae_headset_sounds',String(sounds));}catch{}}],['Look to select: '+(gazeEnabled?'on':'off'),()=>{gazeEnabled=!gazeEnabled;}],['Centre the view',centre],['Sign in / account',()=>{accountRequested=true;menu=false;openSignIn();}],['Back to chat',()=>{accountRequested=false;menu=false;field=null;}],...([...document.querySelectorAll(options.navigation||'header nav a')].filter(visible).slice(0,9).map(link=>[label(link),()=>link.click()]))];
   entries.forEach(([text,fn],i)=>add(text,35+(i%2)*490,255+Math.floor(i/2)*86,470,72,fn));
  }else{
   const explanation=form.root?[...form.root.querySelectorAll('p,legend,li,[data-message],label')].filter(visible).map(e=>e.textContent.trim()).filter(Boolean).join(' '):'';
   const text=form.root?.hasAttribute('data-prae-guest-form')?say():form.root?(form.root.querySelector('h1,h2,h3')?.textContent||'Your account')+' '+explanation:say();
   if(text!==lastReply){page=0;lastReply=text;}paint.fillStyle='#fff';paint.font='29px system-ui';wrap(text.slice(page*440,page*440+440),32,102,955,38,5);
   if(text.length>440)add('More',850,246,145,46,()=>{page=(page+1)%Math.ceil(text.length/440);});
   if(form.inputs.length){form.inputs.slice(inputPage*5,inputPage*5+5).forEach((input,i)=>add(label(input)+': '+(input.type==='checkbox'?(input.checked?'Yes':'No'):input.tagName==='SELECT'?input.selectedOptions?.[0]?.textContent:safeDisplayValue(input)),32+(i%2)*490,306+Math.floor(i/2)*58,470,50,()=>{field=input;if(input.type==='checkbox'||input.tagName==='SELECT')edit('');}));if(!field)field=form.inputs[inputPage*5];if(form.inputs.length>5)add('More fields',32,246,210,46,()=>{inputPage=(inputPage+1)%Math.ceil(form.inputs.length/5);field=null;});}
   else{const input=composerElement();if(input&&(isSignedIn()||guestRoot())){field=input;paint.fillStyle='#163347';paint.fillRect(30,306,964,115);paint.fillStyle='#fff';paint.font='29px system-ui';wrap(safeDisplayValue(input)||'Choose letters below, or use your voice.',45,343,930,35,2);}}
   const chosen=form.actions.slice(actionPage*4,actionPage*4+4).map(button=>[label(button),()=>button.click()]);if(form.actions.length>4)add('More controls',264,246,240,46,()=>{actionPage=(actionPage+1)%Math.ceil(form.actions.length/4);});
   if(!form.root&&!chosen.length){if(!isSignedIn()&&!guestRoot())chosen.push(['Sign in',()=>{accountRequested=true;openSignIn();}]);else chosen.push(['Send',()=>{const input=composerElement();if(input?.value.trim()){if(options.send)options.send(input.value);else input.form?.requestSubmit();}}],['Speak',()=>options.speak?options.speak():document.querySelector(voice)?.click()],['Read reply',()=>{if(!window.speechSynthesis)return;speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(say()));}]);}
   chosen.forEach(([text,fn],i)=>add(text,32+i*242,492,230,60,fn));
   const rows=symbols===1?['1234567890','@._-+!?#$/','%&*()=:;, ']:symbols===2?['[]{}<>|~^'+String.fromCharCode(96),String.fromCharCode(39,34,92)+'@._-+!?','1234567890']:['QWERTYUIOP','ASDFGHJKL','ZXCVBNM'];
   rows.forEach((row,r)=>[...row].forEach((key,c)=>add(key,32+c*96,582+r*76,86,65,()=>edit(key))));
   add(caps?'abc':'ABC',32,818,170,62,()=>{caps=!caps;});add(symbols===2?'Letters':symbols===1?'More signs':'123 / @',216,818,190,62,()=>{symbols=(symbols+1)%3;});add('Space',420,818,340,62,()=>edit('Space'));add('Back',774,818,220,62,()=>edit('Back'));
   paint.fillStyle='#c5dbe5';paint.font='22px system-ui';const status=[...document.querySelectorAll((form.root?'#'+(form.root.id||'no-dialog')+' ':'')+'[role=status]')].filter(visible).map(e=>e.textContent).filter(Boolean).at(-1);wrap(status||(mode==='phone'?motionHint:'Use your remote arrows, then select. Choose Menu for more options.'),32,932,960,28,2);
  }
  if(hit&&!usingRemote){paint.strokeStyle='#aaffec';paint.lineWidth=3;paint.beginPath();paint.arc(hit.x,hit.y,12,0,Math.PI*2);paint.stroke();}
  gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,board);
 }
 const key=event=>{if(event.ctrlKey||event.metaKey||event.altKey)return;const command=remoteKey(event.key==='Unidentified'?({13:'Enter',19:'ArrowUp',20:'ArrowDown',21:'ArrowLeft',22:'ArrowRight',23:'Enter',66:'Enter'})[event.keyCode]||event.key:event.key);if(command){event.preventDefault();action(event.shiftKey&&command==='next'?'left':command);}else if(event.key.length===1){event.preventDefault();edit(event.key===' '?'Space':event.key,true);}};
 const resize=()=>{phoneLayout=phoneViewport(innerWidth,innerHeight,devicePixelRatio);const {width:w,height:h,cssWidth,cssHeight,rotated}=phoneLayout;if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;Object.assign(canvas.style,{inset:'auto',left:'50%',top:'50%',width:cssWidth+'px',height:cssHeight+'px',transform:'translate(-50%,-50%)'+(rotated?' rotate(90deg)':''),transformOrigin:'center'});};
 const point=event=>phonePoint(event.clientX,event.clientY,canvas.getBoundingClientRect(),phoneLayout?.rotated);
 const touch=event=>{if(mode!=='phone'||pointer?.moved)return;hit=intersectPanel(phoneRay(point(event),canvas.width/2/canvas.height,phonePose()));usingRemote=false;focus=-1;choose(buttons.findIndex(b=>hit&&hit.x>=b.x&&hit.x<b.x+b.w&&hit.y>=b.y&&hit.y<b.y+b.h));};
 try{
  gl=canvas.getContext('webgl',{xrCompatible:mode!=='phone',alpha:mode==='immersive-ar',antialias:true});if(!gl)throw Error('The headset view could not open.');
  if(mode==='phone'){
   // Make gesture-bound requests before awaiting anything. Keep fullscreen on
   // the document so opening a real sign-in dialog cannot remove its element.
   try{if(typeof window.DeviceOrientationEvent?.requestPermission==='function')Promise.resolve(window.DeviceOrientationEvent.requestPermission()).then(value=>{if(value!=='granted')motionHint='Movement is off. You can still use your remote or drag to look around.';}).catch(()=>{motionHint='You can use your remote or drag to look around.';});}catch{}
   try{if(!document.fullscreenElement&&document.documentElement.requestFullscreen)Promise.resolve(document.documentElement.requestFullscreen()).then(async()=>{enteredFullscreen=true;if(ended)return document.exitFullscreen?.();try{await screen.orientation?.lock?.('landscape');}catch{}resize();}).catch(()=>{});}catch{}
  }
  const shader=(type,source)=>{const value=gl.createShader(type);resources.push(['deleteShader',value]);gl.shaderSource(value,source);gl.compileShader(value);if(!gl.getShaderParameter(value,gl.COMPILE_STATUS))throw Error('The headset view could not open.');return value;};
  program=gl.createProgram();resources.push(['deleteProgram',program]);gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec3 p;attribute vec2 uv;uniform mat4 m;varying vec2 v;void main(){v=uv;gl_Position=m*vec4(p,1.0);}'));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 v;uniform sampler2D image;uniform float textured;void main(){gl_FragColor=mix(vec4(.08,.35,.42,1.),texture2D(image,v),textured);}'));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('The headset view could not open.');gl.useProgram(program);
  quad=gl.createBuffer();resources.push(['deleteBuffer',quad]);gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.5,-.5,0,0,1,.5,-.5,0,1,1,-.5,.5,0,0,0,-.5,.5,0,0,0,.5,-.5,0,1,1,.5,.5,0,1,0]),gl.STATIC_DRAW);
  const floor=[];for(let i=-5;i<=5;i++)floor.push(-5,-1.1,i,0,0,5,-1.1,i,0,0,i,-1.1,-5,0,0,i,-1.1,5,0,0);grid=gl.createBuffer();resources.push(['deleteBuffer',grid]);gl.bindBuffer(gl.ARRAY_BUFFER,grid);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(floor),gl.STATIC_DRAW);
  texture=gl.createTexture();resources.push(['deleteTexture',texture]);gl.bindTexture(gl.TEXTURE_2D,texture);for(const [p,v]of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,p,v);
  const p=gl.getAttribLocation(program,'p'),uv=gl.getAttribLocation(program,'uv'),matrix=gl.getUniformLocation(program,'m'),textured=gl.getUniformLocation(program,'textured');
  const bind=b=>{gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,3,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(uv);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,20,12);};
  function renderView(projection,view,viewport,time){gl.viewport(viewport.x,viewport.y,viewport.width,viewport.height);const pv=multiply(projection,view);if(mode!=='immersive-ar'){bind(grid);gl.uniform1f(textured,0);gl.uniformMatrix4fv(matrix,false,multiply(pv,identity));gl.drawArrays(gl.LINES,0,floor.length/5);}bind(quad);gl.uniform1f(textured,1);gl.uniformMatrix4fv(matrix,false,multiply(pv,model));gl.drawArrays(gl.TRIANGLES,0,6);}
  function frame(time,xrFrame){if(ended)return;
   // Cancel and remove the opaque canvas after any rendering fault, instead of
   // continuing an exception loop or leaving input blocked behind the canvas.
   try{if(!session&&time-lastFrame<1000/30)return;lastFrame=time;
   let gamepads=[];try{gamepads=Array.from(navigator.getGamepads?.()||[]);}catch{}
   const remote=gamepadActions([...gamepads,...Array.from(session?.inputSources||[]).map(s=>s.gamepad)],held);held=remote.held;for(const a of remote.actions)action(a);
   let pose;
   if(session){pose=xrFrame.getViewerPose(space);if(!pose)return;if(!positioned&&space.getOffsetReferenceSpace&&typeof XRRigidTransform!=='undefined'){const m=pose.transform.matrix,angle=Math.atan2(m[8],m[10]);space=space.getOffsetReferenceSpace(new XRRigidTransform({x:m[12],y:m[13],z:m[14]},{x:0,y:Math.sin(angle/2),z:0,w:Math.cos(angle/2)}));positioned=true;pose=xrFrame.getViewerPose(space);if(!pose)return;}hit=null;for(const source of session.inputSources){const ray=xrFrame.getPose(source.targetRaySpace,space);const found=ray&&intersectPanel(ray.transform.matrix);if(found){hit=found;break;}}if(!hit)hit=intersectPanel(pose.transform.matrix);}
   else hit=intersectPanel(phonePose());
   if(gazeEnabled&&!usingRemote){const i=buttons.findIndex(b=>hit&&hit.x>=b.x&&hit.x<b.x+b.w&&hit.y>=b.y&&hit.y<b.y+b.h);if(i!==dwellTarget){dwellTarget=i;dwellStart=time;}else if(i>=0&&time-dwellStart>1600){choose(i);dwellStart=time+1600;}}
   if(ended)return;
   const layer=session?.renderState?.baseLayer;
   if(session&&!layer)return;
   draw(time);gl.bindFramebuffer(gl.FRAMEBUFFER,layer?.framebuffer||null);const pulse=reduced?0:Math.sin(time/4000)*.006;gl.clearColor(.02+pulse,.045+pulse,.065+pulse,mode==='immersive-ar'?0:1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   if(session){for(const view of pose.views){const viewport=layer.getViewport(view);if(viewport)renderView(view.projectionMatrix,view.transform.inverse.matrix,viewport,time);}}
   else{resize();const half=Math.floor(canvas.width/2),projection=perspective(half/canvas.height),view=inverseRotation(phonePose());renderView(projection,view,{x:0,y:0,width:half,height:canvas.height},time);renderView(projection,view,{x:half,y:0,width:half,height:canvas.height},time);}
   lastGoodFrame=performance.now();
   }catch{recover();}
   finally{if(!ended)try{frameId=session?session.requestAnimationFrame(frame):requestAnimationFrame(frame);}catch{recover();}}
  }
  document.addEventListener('keydown',key,{signal});window.addEventListener('pagehide',leave,{signal});for(const name of ['farad-session-change','prae-account-change'])window.addEventListener(name,()=>{field=null;page=0;lastReply='';paint.clearRect(0,0,1024,1024);lastPaint=0;},{signal});
  if(mode!=='phone'){
   // Installed WebXR PWA launches have the required activation. Ordinary
   // browser sessions still require a user action (Enter VR).
   const requested=withDeadline(navigator.xr.requestSession(mode,{optionalFeatures:['local-floor','hand-tracking']}),12000,'The headset did not open in time.',late=>late.end());
   const compatible=withDeadline(Promise.resolve().then(()=>gl.makeXRCompatible()),8000,'Rendering setup timed out.');compatible.catch(()=>{});
   session=await requested;
   if(ended){void session.end().catch(()=>{});throw Error('The headset view was closed.');}
   session.addEventListener('end',close,{once:true});
   await compatible;if(ended)throw Error('The headset view was closed.');
   session.addEventListener('select',event=>{if(ended||!space)return;try{const ray=event.frame.getPose(event.inputSource.targetRaySpace,space);hit=ray?intersectPanel(ray.transform.matrix):hit;usingRemote=false;focus=-1;action('select');}catch{recover();}});
   session.updateRenderState({baseLayer:new XRWebGLLayer(session,gl)});
   space=await withDeadline(session.requestReferenceSpace('local'),8000,'The headset position could not be initialized.');
   if(ended)throw Error('The headset view was closed.');
   lastGoodFrame=performance.now();watchdog=setInterval(checkFrames,1000);
   frameId=session.requestAnimationFrame(frame);
  }
  else{
   window.addEventListener('deviceorientation',event=>{const angle=(Number(screen.orientation?.angle||window.orientation)||0)+(phoneLayout?.rotated?90:0),sample=phoneMotion(event,angle,baseOrientation);if(!sample)return;baseOrientation=sample.baseline;motionMatrix=sample.matrix;motionHint=sample.partial?'Phone tilt is working. Use your remote or drag for other directions.':'Phone movement is working. Choose Centre the view in Menu when needed.';},{signal});
   const resized=()=>{centre();resize();};window.addEventListener('resize',resized,{signal});screen.orientation?.addEventListener?.('change',resized,{signal});
   canvas.addEventListener('pointerdown',event=>{pointer={...point(event),moved:false};canvas.setPointerCapture?.(event.pointerId);},{signal});
   canvas.addEventListener('pointermove',event=>{if(!pointer)return;const p=point(event),dx=(p.u-pointer.u)*phoneLayout.cssWidth,dy=(p.v-pointer.v)*phoneLayout.cssHeight;if(!pointer.moved&&Math.hypot(dx,dy)<6)return;pointer.moved=true;yaw-=dx*.003;pitch=Math.max(-1.2,Math.min(1.2,pitch-dy*.003));pointer.u=p.u;pointer.v=p.v;lastPaint=0;},{signal});
   canvas.addEventListener('pointerup',event=>{touch(event);pointer=null;},{signal});canvas.addEventListener('pointercancel',()=>{pointer=null;},{signal});resize();frameId=requestAnimationFrame(frame);
  }
  current={mode,leave,deviceVerified:false};return current;
 }catch(error){leave();throw error;}
}

export function mountHeadsetChoices(host,options){
 const box=document.createElement('section');box.className='support-note headset-choices';box.innerHTML='<h2>A view around you</h2><p>Use a phone viewer such as Shinecon, or a supported standalone headset. Pair your remote with your device first. You can also use the on-screen keys or optional voice.</p><div class="headset-buttons"><button type="button" data-headset="auto">Enter VR</button><button type="button" data-headset="phone">Phone headset</button><button type="button" data-headset="ar">See-through view</button></div><p data-headset-status role="status">Turn your phone sideways for a phone headset. Choose Menu in the view for sounds, look-to-select and more pages.</p>';host.append(box);
 const note=box.querySelector('[data-headset-status]');for(const button of box.querySelectorAll('[data-headset]'))button.onclick=()=>openHeadsetWorkspace({...options,mode:button.dataset.headset}).catch(error=>{const message=error.message||'That view could not open. You can still use this screen.';note.textContent=message;options.onError?.(message);});
 xrProbe.then(()=>{if(xrAvailable.vr.supported){box.dataset.standaloneReady='true';}});
 xrProbe.then(()=>{box.dataset.xrChecked='true';});
}
