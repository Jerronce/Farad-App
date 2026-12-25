import test from 'node:test';
import assert from 'node:assert/strict';
import {createQuestLauncher, isQuestPwaLaunch, withDeadline} from '../src/prompt/quest-launch.js';
const runtime = () => ({location:{search:'?xr=1'},host:{getDigitalGoodsService(){}},navigator:{xr:{isSessionSupported:async()=>true,requestSession:async()=>({})}}});
test('Quest automatic startup requires explicit XR launch path and installed-PWA API',()=>{
  const r=runtime();
  assert.equal(isQuestPwaLaunch(r.location,r.host,r.navigator),true);
  assert.equal(isQuestPwaLaunch({search:''},r.host,r.navigator),false);
  assert.equal(isQuestPwaLaunch(r.location,{},r.navigator),false);
  assert.equal(isQuestPwaLaunch(r.location,r.host,{}),false);
});
test('malformed or inaccessible browser capability APIs never auto-start XR',()=>{
  const cases=[
    r=>{r.host.getDigitalGoodsService=null},
    r=>{r.host.getDigitalGoodsService=false},
    r=>{r.host.getDigitalGoodsService={}},
    r=>{r.navigator.xr.isSessionSupported=null},
    r=>{r.navigator.xr.requestSession=true},
    r=>{Object.defineProperty(r.host,'getDigitalGoodsService',{get(){throw Error('unavailable')}})},
    r=>{Object.defineProperty(r.navigator,'xr',{get(){throw Error('unavailable')}})}
  ];
  for(const mutate of cases){
    const r=runtime();mutate(r);
    assert.equal(isQuestPwaLaunch(r.location,r.host,r.navigator),false);
    const launch=createQuestLauncher({...r,start:()=>{throw Error('unexpected session')},report:()=>{throw Error('unexpected UI change')}});
    assert.equal(launch(),null);
  }
});
test('direct immersive startup is attempted exactly once across repeated application renders',async()=>{
  const r=runtime(); const statuses=[];let started=0;
  const launch=createQuestLauncher({...r,start:async()=>{started++},report:s=>statuses.push(s)});
  const result=launch();
  assert.equal(launch(),null);
  assert.equal(await result,true);
  assert.equal(launch(),null);
  assert.equal(started,1);
  assert.deepEqual(statuses,['Opening the headset view…','']);
});
test('ordinary browser retains explicit gesture and requests no session',()=>{
  const r=runtime();delete r.host.getDigitalGoodsService;
  const launch=createQuestLauncher({...r,start:()=>{throw Error('unexpected')},report:()=>{throw Error('unexpected')}});
  assert.equal(launch(),null);
});
test('unavailable, rejected and hanging capability probes restore visible recovery status',async()=>{
  for(const support of [async()=>false,async()=>{throw Error()},()=>new Promise(()=>{})]){
    const r=runtime();r.navigator.xr.isSessionSupported=support;
    let called=0;const statuses=[];
    const result=await createQuestLauncher({...r,start:()=>{called++},report:s=>statuses.push(s),timeout:15})();
    assert.equal(result,false);assert.equal(called,0);
    assert.match(statuses.at(-1),/could not start/);
  }
});
test('rejected WebXR start restores normal controls without retry loop',async()=>{
  const r=runtime();let started=0,status;
  const launch=createQuestLauncher({...r,start:async()=>{started++;throw Error()},report:s=>{status=s}});
  assert.equal(await launch(),false);assert.equal(launch(),null);assert.equal(started,1);assert.match(status,/try again/);
});
test('bounded startup cancels any XR session arriving past the deadline',async()=>{
  let finish,ended=0;
  const late=new Promise(r=>{finish=r});
  await assert.rejects(withDeadline(late,10,'Timed out',session=>session.end()),/Timed out/);
  finish({end(){ended++;}});
  await new Promise(r=>setTimeout(r,0));
  assert.equal(ended,1);
});
test('bounded successful startup does not close valid XR session',async()=>{
  let closed=0;
  const session={end(){closed++;}};
  assert.equal(await withDeadline(Promise.resolve(session),10,'Timed out',v=>v.end()),session);
  await new Promise(r=>setTimeout(r,15));
  assert.equal(closed,0);
});
