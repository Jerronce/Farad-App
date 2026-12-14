const test=require('node:test'),assert=require('node:assert/strict');
const load=()=>import('../src/prompt/xr-input.js');
test('headset controls use the matching existing customer/driver forms',async()=>{const m=await load();assert.equal(m.xrTargets(false).form,'#ai-form');assert.equal(m.xrTargets(true).form,'#driver-chat-form');});
test('headset input is bounded and cannot set account roles or submit itself',async()=>{const m=await load();assert.equal(m.keyboardInput('a','Back'),'');assert.equal(m.keyboardInput('a','Space'),'a ');assert.equal(m.keyboardInput('a'.repeat(1500),'Q').length,1500);});
test('controller rays must hit the visible panel in front of the user',async()=>{const {intersectPanel}=await load(),identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];assert.deepEqual(intersectPanel(identity),{x:512,y:512});const away=[...identity];away[10]=-1;assert.equal(intersectPanel(away),null);const outside=[...identity];outside[12]=5;assert.equal(intersectPanel(outside),null);});
