// Phone viewers need a useful layout even when Android keeps the page in portrait.
export function phoneViewport(width,height,ratio=1){
 const rotated=height>width,scale=Math.min(2,Math.max(1,Number(ratio)||1));
 const cssWidth=Math.max(1,rotated?height:width),cssHeight=Math.max(1,rotated?width:height);
 return {rotated,cssWidth,cssHeight,width:Math.min(4096,Math.round(cssWidth*scale)),height:Math.min(2160,Math.round(cssHeight*scale))};
}
export function phonePoint(x,y,rect,rotated=false){
 const u=(x-rect.left)/Math.max(1,rect.width),v=(y-rect.top)/Math.max(1,rect.height);
 const clamp=n=>Math.max(0,Math.min(.9999999,n));return rotated?{u:clamp(v),v:clamp(1-u)}:{u:clamp(u),v:clamp(v)};
}
export function phoneRay(point,aspect,rotation){
 const scale=Math.tan(Math.PI/4.8),x=((point.u*2)%1*2-1)*scale*aspect,y=(1-point.v*2)*scale;
 const ray=new Float32Array(rotation);ray[8]=-(rotation[0]*x+rotation[4]*y-rotation[8]);ray[9]=-(rotation[1]*x+rotation[5]*y-rotation[9]);ray[10]=-(rotation[2]*x+rotation[6]*y-rotation[10]);return ray;
}
const multiply=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
function matrix([x,y,z,w]){return new Float32Array([1-2*(y*y+z*z),2*(x*y+z*w),2*(x*z-y*w),0,2*(x*y-z*w),1-2*(x*x+z*z),2*(y*z+x*w),0,2*(x*z+y*w),2*(y*z-x*w),1-2*(x*x+y*y),0,0,0,0,1]);}
export function phoneMotion(sample,angle=0,baseline){
 const valid=n=>typeof n==='number'&&Number.isFinite(n);
 if(!valid(sample.beta)&&!valid(sample.gamma))return null;
 const radians=n=>(valid(n)?n:0)*Math.PI/180;
 const x=radians(sample.beta)/2,y=radians(sample.alpha)/2,z=-radians(sample.gamma)/2;
 const cx=Math.cos(x),sx=Math.sin(x),cy=Math.cos(y),sy=Math.sin(y),cz=Math.cos(z),sz=Math.sin(z);
 let q=[sx*cy*cz+cx*sy*sz,cx*sy*cz-sx*cy*sz,cx*cy*sz-sx*sy*cz,cx*cy*cz+sx*sy*sz];
 q=multiply(q,[-Math.SQRT1_2,0,0,Math.SQRT1_2]);const screen=radians(angle)/2;q=multiply(q,[0,0,-Math.sin(screen),Math.cos(screen)]);
 const origin=baseline||q,relative=multiply([-origin[0],-origin[1],-origin[2],origin[3]],q);
 return {baseline:origin,matrix:matrix(relative),partial:!valid(sample.alpha)||!valid(sample.beta)||!valid(sample.gamma)};
}
export function setFieldValue(field,value){
 // Use the native setter so controlled React inputs receive virtual-keyboard edits too.
 const prototype=field.tagName==='TEXTAREA'?globalThis.HTMLTextAreaElement?.prototype:globalThis.HTMLInputElement?.prototype;
 const setter=prototype&&Object.getOwnPropertyDescriptor(prototype,'value')?.set;
 if(setter)setter.call(field,value);else field.value=value;
 field.dispatchEvent(new Event('input',{bubbles:true}));field.dispatchEvent(new Event('change',{bubbles:true}));
}
