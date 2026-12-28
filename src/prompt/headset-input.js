// Bluetooth remotes often appear as keyboards or ordinary gamepads, not XR rays.
export function remoteKey(key){return ({ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',Enter:'select',NumpadEnter:'select',GamepadA:'select',Select:'select',MediaPlayPause:'select',Escape:'exit',Backspace:'back',Delete:'back',Tab:'next'})[key]||null;}
export function nextFocus(buttons,index,direction){
 if(!buttons.length)return -1;if(index<0)return 0;
 if(direction==='next')return (index+1)%buttons.length;
 const here=buttons[index],x=here.x+here.w/2,y=here.y+here.h/2;
 const vertical=['up','down'].includes(direction),sign=['up','left'].includes(direction)?-1:1;
 let best=-1,score=Infinity;
 buttons.forEach((b,i)=>{if(i===index)return;const dx=b.x+b.w/2-x,dy=b.y+b.h/2-y,forward=(vertical?dy:dx)*sign;if(forward<=1)return;const side=Math.abs(vertical?dx:dy),s=forward+side*3;if(s<score){score=s;best=i;}});
 return best<0?index:best;
}
export function initialFocus(buttons){
 const primary=buttons.findIndex(b=>/^(sign in|send|save|yes, continue|continue|confirm)(\b|$)/i.test(b.label||''));
 return primary>=0?primary:buttons.length?0:-1;
}
export function gamepadActions(pads,previous=new Set()){
 const held=new Set();for(const pad of pads||[]){if(!pad||pad.connected===false)continue;
  const pressed=n=>pad.buttons?.[n]?.pressed||pad.buttons?.[n]?.value>.6;
  if(pressed(0)||pressed(1)||pressed(9))held.add('select');
  if(pressed(12)||(pad.axes?.[1]??0)<-.65)held.add('up');
  if(pressed(13)||(pad.axes?.[1]??0)>.65)held.add('down');
  if(pressed(14)||(pad.axes?.[0]??0)<-.65)held.add('left');
  if(pressed(15)||(pad.axes?.[0]??0)>.65)held.add('right');
 }
 return {held,actions:[...held].filter(k=>!previous.has(k))};
}
export function perspective(aspect,fov=Math.PI/2.4){const f=1/Math.tan(fov/2),n=.05,z=30;return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(z+n)/(n-z),-1,0,0,2*z*n/(n-z),0]);}
export function headRotation(yaw=0,pitch=0){const c=Math.cos(yaw),s=Math.sin(yaw),p=Math.cos(pitch),q=Math.sin(pitch);return new Float32Array([c,0,-s,0,s*q,p,c*q,0,s*p,-q,c*p,0,0,0,0,1]);}
export function inverseRotation(m){return new Float32Array([m[0],m[4],m[8],0,m[1],m[5],m[9],0,m[2],m[6],m[10],0,0,0,0,1]);}
export function safeDisplayValue(input){return input.type==='password'?'•'.repeat(Math.min(24,input.value.length)):String(input.value||'');}
export function editedText(value,key,{literal=false,caps=false,maxLength=0}={}){
 const previous=String(value||'');let next=key==='Back'?previous.slice(0,-1):key==='Space'?previous+' ':previous+(literal?key:caps?key.toUpperCase():key.toLowerCase());
 return maxLength>0?next.slice(0,maxLength):next;
}
