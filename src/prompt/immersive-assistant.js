import {intersectPanel,multiply,keyboardInput,xrTargets,xrReply} from './xr-input.js';

// The immersive view delegates to the same authenticated forms as the screen.
// It never creates another account, bypasses a role gate or confirms a booking.
let active=null,checking;
const supported={};
async function support(){
 if(!checking)checking=(async()=>{for(const mode of ['immersive-vr','immersive-ar']){
  try{supported[mode]=window.isSecureContext&&await navigator.xr?.isSessionSupported(mode)===true;}catch{supported[mode]=false;}
 }})();
 await checking;return supported;
}
export function mountImmersiveControls(root){
 if(!root||root.querySelector('[data-xr-controls]'))return;
 const host=document.createElement('section');host.className='support-note farad-xr-controls';host.dataset.xrControls='';
 host.innerHTML='<h2>Your space, your choice</h2><p>Use the normal screen, or open a stationary immersive workspace on a supported headset. No movement or real-world navigation is required.</p><div class="farad-xr-buttons"><button type="button" class="button secondary" data-xr-mode="immersive-vr" disabled>Enter VR</button><button type="button" class="button secondary" data-xr-mode="immersive-ar" disabled>Mixed reality</button></div><p role="status" data-xr-status>Checking headset support…</p>';
 root.append(host);
 const notice=text=>{const target=document.querySelector('[data-xr-status]');if(target)target.textContent=text;};
 support().then(modes=>{for(const button of host.querySelectorAll('[data-xr-mode]'))button.disabled=!modes[button.dataset.xrMode];notice(Object.values(modes).some(Boolean)?'Choose a mode. You can exit at any time. Sign-in and important confirmations use the normal screen.':'A supported headset is not connected here. Typing, optional voice and the normal screen remain available.');});
 for(const button of host.querySelectorAll('[data-xr-mode]'))button.onclick=()=>startImmersive(button.dataset.xrMode).catch(()=>notice('The immersive view could not open. Your account and trips have not changed. Use the normal screen.'));
}
export async function startImmersive(mode='immersive-vr'){
 if(!['immersive-vr','immersive-ar'].includes(mode))throw Error('Unsupported headset mode');
 if(active)throw Error('Close the current immersive view first');
 if(!window.isSecureContext||!navigator.xr||!await navigator.xr.isSessionSupported(mode))throw Error('No supported headset');
 const previous=document.activeElement,canvas=document.createElement('canvas'),board=document.createElement('canvas');
 canvas.className='farad-xr-canvas';canvas.setAttribute('aria-hidden','true');board.width=1024;board.height=1024;
 const paint=board.getContext('2d');if(!paint)throw Error('Canvas unavailable');document.body.append(canvas);
 let session,gl,program,texture,quad,grid,space,frameId,ended=false,hit=null,buttons=[],positioned=false,lastPaint=0,page=0,previousReply='';const shaders=[];
 const model=new Float32Array([1.8,0,0,0,0,1.8,0,0,0,0,1,0,0,0,-1.6,1]);
 const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
 const field=()=>document.querySelector(xrTargets(Boolean(document.querySelector('#driver-command-input'))).composer);
 const targets=()=>xrTargets(Boolean(document.querySelector('#driver-command-input')));
 const clean=()=>{if(ended)return;ended=true;if(frameId!=null)session?.cancelAnimationFrame?.(frameId);window.removeEventListener('pagehide',leave);window.removeEventListener('farad-session-change',leave);document.removeEventListener('keydown',onKey);window.speechSynthesis?.cancel();document.querySelector('[data-voice][aria-pressed="true"]')?.click();
  if(gl){for(const shader of shaders)gl.deleteShader(shader);if(quad)gl.deleteBuffer(quad);if(grid)gl.deleteBuffer(grid);if(texture)gl.deleteTexture(texture);if(program)gl.deleteProgram(program);}paint.clearRect(0,0,1024,1024);canvas.remove();active=null;if(previous?.isConnected)previous.focus();};
 const leave=()=>{void session?.end().catch(()=>{}).finally(clean);};
 const onKey=event=>{if(event.key==='Escape'){event.preventDefault();leave();}};
 const returnToScreen=async selector=>{await session?.end();clean();document.querySelector(selector)?.scrollIntoView({block:'center'});document.querySelector(selector)?.focus();};
 const addButton=(label,x,y,w,h,action)=>{buttons.push({x,y,w,h,action});const over=hit&&hit.x>=x&&hit.x<=x+w&&hit.y>=y&&hit.y<=y+h;paint.fillStyle=over?'#216d77':'#123445';paint.fillRect(x,y,w,h);paint.strokeStyle='#91f2e9';paint.lineWidth=2;paint.strokeRect(x,y,w,h);paint.fillStyle='#fff';paint.textAlign='center';paint.font='28px system-ui';paint.fillText(label,x+w/2,y+h/2+9);paint.textAlign='left';};
 const lines=text=>{const rows=[];let line='';for(const word of String(text).replace(/\s+/g,' ').split(' ')){if(paint.measureText(line+' '+word).width>930&&line){rows.push(line);line=word;}else line=line?line+' '+word:word;}rows.push(line);return rows;};
 function draw(time){if(time-lastPaint<100)return;lastPaint=time;buttons=[];const reply=xrReply(document);if(reply!==previousReply){page=0;previousReply=reply;}
  paint.fillStyle='#08131f';paint.fillRect(0,0,1024,1024);paint.fillStyle='#99f2e9';paint.font='bold 42px system-ui';paint.fillText('Farad',40,62);paint.font='25px system-ui';paint.fillText('Your words. Your journey.',300,60);paint.font='31px system-ui';paint.fillStyle='#f5fbff';const rows=lines(reply),pages=Math.max(1,Math.ceil(rows.length/5));page%=pages;rows.slice(page*5,page*5+5).forEach((row,i)=>paint.fillText(row,40,120+i*43));if(pages>1)addButton('More',830,25,154,56,()=>{page=(page+1)%pages;});
  paint.fillStyle='#123042';paint.fillRect(36,345,952,140);paint.fillStyle='#fff';paint.font='30px system-ui';lines(field()?.value||'Speak, or choose letters below.').slice(0,2).forEach((row,i)=>paint.fillText(row,50,393+i*42));
  const options=[['Speak',()=>document.querySelector(targets().voice)?.click()],['Send',()=>{const form=document.querySelector(targets().form);if(form&&field()?.value.trim())form.requestSubmit();}],['Read',()=>{if(window.speechSynthesis){speechSynthesis.cancel();speechSynthesis.speak(new SpeechSynthesisUtterance(reply));}}],['Exit',leave]];
  options.forEach(([label,action],i)=>addButton(label,40+i*240,510,224,64,action));
  ['QWERTYUIOP','ASDFGHJKL','ZXCVBNM.,?'].forEach((row,r)=>[...row].forEach((key,c)=>addButton(key,40+c*94,605+r*73,84,63,()=>edit(key))));
  addButton('Space',40,832,464,63,()=>edit('Space'));addButton('Back',524,832,460,63,()=>edit('Back'));
  const pending=Boolean(document.querySelector('#assistant-confirm-action'));
  addButton(pending?'Review on screen':field()?'Back to screen':'Sign in',40,916,944,64,()=>{if(!field()){void returnToScreen('#auth-form').then(()=>document.querySelector('[data-open-auth]')?.click());}else void returnToScreen(pending?'#assistant-confirm-action':targets().composer);});
  if(hit){paint.fillStyle='#aaffeb';paint.beginPath();paint.arc(hit.x,hit.y,9,0,Math.PI*2);paint.fill();}
  gl.bindTexture(gl.TEXTURE_2D,texture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,board);
 }
 function edit(key){const input=field();if(!input)return;input.value=keyboardInput(input.value,key);input.dispatchEvent(new Event('input',{bubbles:true}));}
 const point=(frame,source)=>{const pose=frame.getPose(source.targetRaySpace,space);return pose?intersectPanel(pose.transform.matrix):null;};
 try{
  gl=canvas.getContext('webgl',{xrCompatible:true,alpha:mode==='immersive-ar',antialias:true});if(!gl)throw Error('Graphics unavailable');await gl.makeXRCompatible();
  const shader=(type,source)=>{const value=gl.createShader(type);if(!value)throw Error('Graphics unavailable');shaders.push(value);gl.shaderSource(value,source);gl.compileShader(value);if(!gl.getShaderParameter(value,gl.COMPILE_STATUS))throw Error('Shader unavailable');return value;};
  program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,'attribute vec3 p;attribute vec2 uv;uniform mat4 m;varying vec2 v;void main(){v=uv;gl_Position=m*vec4(p,1.0);}'));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,'precision mediump float;varying vec2 v;uniform sampler2D image;uniform float textured;void main(){gl_FragColor=mix(vec4(0.08,0.35,0.42,1.0),texture2D(image,v),textured);}'));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Graphics unavailable');gl.useProgram(program);
  quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.5,-.5,0,0,1,.5,-.5,0,1,1,-.5,.5,0,0,0,-.5,.5,0,0,0,.5,-.5,0,1,1,.5,.5,0,1,0]),gl.STATIC_DRAW);
  const floor=[];for(let i=-4;i<=4;i++){floor.push(-4,-.95,i-4,0,0,4,-.95,i-4,0,0,i,-.95,0,0,0,i,-.95,-8,0,0);}grid=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,grid);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(floor),gl.STATIC_DRAW);
  texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  session=await navigator.xr.requestSession(mode,{optionalFeatures:['local-floor','hand-tracking']});active=session;session.addEventListener('end',clean,{once:true});session.addEventListener('select',event=>{const p=point(event.frame,event.inputSource);if(!p)return;buttons.find(b=>p.x>=b.x&&p.x<=b.x+b.w&&p.y>=b.y&&p.y<=b.y+b.h)?.action();});
  session.updateRenderState({baseLayer:new XRWebGLLayer(session,gl)});space=await session.requestReferenceSpace('local');window.addEventListener('pagehide',leave);window.addEventListener('farad-session-change',leave);document.addEventListener('keydown',onKey);
  const position=gl.getAttribLocation(program,'p'),uv=gl.getAttribLocation(program,'uv'),matrix=gl.getUniformLocation(program,'m'),textured=gl.getUniformLocation(program,'textured');
  const bind=buffer=>{gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,3,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(uv);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,20,12);};
  const frame=(time,xrFrame)=>{if(ended)return;frameId=session.requestAnimationFrame(frame);let pose=xrFrame.getViewerPose(space);if(!pose)return;
   if(!positioned&&space.getOffsetReferenceSpace&&typeof XRRigidTransform!=='undefined'){const m=pose.transform.matrix,yaw=Math.atan2(m[8],m[10]);space=space.getOffsetReferenceSpace(new XRRigidTransform({x:m[12],y:m[13]-.1,z:m[14]},{x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)}));positioned=true;pose=xrFrame.getViewerPose(space);if(!pose)return;}
   hit=null;for(const source of session.inputSources){const p=point(xrFrame,source);if(p){hit=p;break;}}draw(time);gl.bindFramebuffer(gl.FRAMEBUFFER,session.renderState.baseLayer.framebuffer);gl.clearColor(.02,.045,.065,mode==='immersive-ar'?0:1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
   for(const view of pose.views){const v=session.renderState.baseLayer.getViewport(view);gl.viewport(v.x,v.y,v.width,v.height);const pv=multiply(view.projectionMatrix,view.transform.inverse.matrix);
    if(mode==='immersive-vr'){bind(grid);gl.uniform1f(textured,0);gl.uniformMatrix4fv(matrix,false,multiply(pv,identity));gl.drawArrays(gl.LINES,0,floor.length/5);}
    bind(quad);gl.uniform1f(textured,1);gl.uniformMatrix4fv(matrix,false,multiply(pv,model));gl.drawArrays(gl.TRIANGLES,0,6);
   }
  };frameId=session.requestAnimationFrame(frame);return {mode,session,deviceVerified:false};
 }catch(error){if(session)await session.end().catch(()=>{});clean();throw error;}
}

if(new URLSearchParams(location.search).get('xr')==='1'){
 const manifest=document.querySelector('link[rel="manifest"]');if(manifest)manifest.href='/xr.webmanifest';
 // Only a packaged Horizon PWA treats launch as activation. Ordinary browsers
 // always require the user's Enter VR/Mixed reality button.
 if(typeof window.getDigitalGoodsService==='function')void startImmersive().catch(()=>{});
}
