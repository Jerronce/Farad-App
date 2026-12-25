// Keep the XR startup regressions within the already selected release-CI entry point.
import './quest-launch.test.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import {phoneViewport,phonePoint,phoneRay,phoneMotion} from '../src/prompt/phone-headset.js';
import {intersectPanel} from '../prae-technologies-website/src/xr-math.js';
const identity=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]);
test('Hot40i portrait and landscape both produce a landscape stereo buffer',()=>{
 assert.deepEqual(phoneViewport(720,1612,1),{rotated:true,cssWidth:1612,cssHeight:720,width:1612,height:720});
 assert.equal(phoneViewport(1612,720,1).rotated,false);assert.equal(phoneViewport(720,1612,4).width,3224);
});
test('both eyes and the rotated screen map taps to the actual centre of the panel',()=>{
 const rect={left:0,top:0,width:720,height:1612};
 for(const y of [403,1209]){const point=phonePoint(360,y,rect,true),hit=intersectPanel(phoneRay(point,806/720,identity));assert.ok(Math.abs(hit.x-512)<.01);assert.ok(Math.abs(hit.y-512)<.01);}
});
test('zero-valued and partial sensor samples remain usable, without inventing a missing heading',()=>{
 const first=phoneMotion({alpha:null,beta:0,gamma:0},90);assert.ok(first);assert.equal(first.partial,true);
 first.matrix.forEach((x,i)=>assert.ok(Math.abs(x-identity[i])<.00001));
 const moved=phoneMotion({alpha:null,beta:10,gamma:5},90,first.baseline);assert.ok([...moved.matrix].some((x,i)=>Math.abs(x-identity[i])>.01));
 assert.equal(phoneMotion({alpha:null,beta:null,gamma:null}),null);
});
test('screen calibration produces finite orthonormal rotations',()=>{
 const first=phoneMotion({alpha:15,beta:60,gamma:-10},90);
 for(const sample of [{alpha:25,beta:65,gamma:-8},{alpha:15,beta:60,gamma:-10}]){
  const {matrix:m}=phoneMotion(sample,90,first.baseline);assert.ok([...m].every(Number.isFinite));
  for(const col of [0,4,8])assert.ok(Math.abs(m[col]**2+m[col+1]**2+m[col+2]**2-1)<.00001);
 }
});
