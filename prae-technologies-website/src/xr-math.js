export function intersectPanel(matrix,{z=-1.6,width=1.8,height=1.8,y=0}={}){
 if(!matrix||matrix.length!==16)return null;const dz=-matrix[10];if(Math.abs(dz)<1e-5)return null;const t=(z-matrix[14])/dz;if(t<=0)return null;const x=matrix[12]-matrix[8]*t,hitY=matrix[13]-matrix[9]*t-y;if(Math.abs(x)>width/2||Math.abs(hitY)>height/2)return null;return {x:(x/width+.5)*1024,y:(.5-hitY/height)*1024};
}
export function multiply(a,b){const out=new Float32Array(16);for(let col=0;col<4;col++)for(let row=0;row<4;row++){let n=0;for(let k=0;k<4;k++)n+=a[k*4+row]*b[col*4+k];out[col*4+row]=n;}return out;}
export function keyboardInput(current,key){if(key==='Back')return current.slice(0,-1);if(key==='Space')return (current+' ').slice(0,1500);return (current+key.toLowerCase()).slice(0,1500);}
