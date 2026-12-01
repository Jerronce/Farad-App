'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const root=path.resolve(__dirname,'..'),directory=fs.mkdtempSync(path.join(os.tmpdir(),'farad-conversation-'));
const modules=new Map();
async function load(name){if(!modules.has(name)){const built=await require('../node_modules/esbuild').build({entryPoints:[root+'/src/prompt/'+name+'.js'],bundle:true,format:'cjs',platform:'node',write:false});const file=directory+'/'+name+'.cjs';fs.writeFileSync(file,built.outputFiles[0].contents);modules.set(name,require(file));}return modules.get(name);}
test('trip replies are plain conversation, ask one missing detail and never claim a booking',async()=>{
  const {tripReply}=await load('replies');const reply=tripReply({intent:{pickup:'Lagos',destination:'Abuja',vehicleType:'truck',cargo:'maize',cargoKg:500},missing:[{field:'departureDate'},{field:'departureWindow'}]});
  assert.match(reply,/truck from Lagos to Abuja/);assert.match(reply,/500 kg of maize/);assert.match(reply,/What day/);assert.equal((reply.match(/\?/g)||[]).length,1);assert.doesNotMatch(reply,/Pickup:|Proposed trip|Mission Summary|\*|#|confirmed|has been booked/);
});
test('follow-up answers are acknowledged without repeating a checklist or inventing a price',async()=>{
  const {tripReply}=await load('replies');const previous={pickup:'Lagos',destination:'Abuja'};const reply=tripReply({intent:{...previous,departureDate:'2026-12-02'},missing:[{field:'departureWindow'}]},previous);
  assert.match(reply,/Thanks, I've added that/);assert.match(reply,/What time/);assert.doesNotMatch(reply,/Pickup:|USD|paid|confirmed/);
});
test('complete details invite estimates and preserve customer and driver approval boundaries',async()=>{
  const {tripReply}=await load('replies');const reply=tripReply({intent:{pickup:'Sandbox A',destination:'Sandbox B',vehicleType:'car'},missing:[]});
  assert.match(reply,/review/);assert.match(reply,/driver estimates/);assert.match(reply,/choose whether to send a request/);assert.match(reply,/driver will need to accept/);assert.doesNotMatch(reply,/driver is waiting|payment successful|your booking is confirmed/i);
});
test('plain replies remove markdown, hashtags, emojis and smileys while retaining amounts and address numbers',async()=>{
  const {plainReply}=await load('replies');const reply=plainReply('## Update\n**Waiting** for approval ✅ :)\nFlat #5, USD 29.00 and 500 kg.');
  assert.doesNotMatch(reply,/[#*✅]|:\)/);assert.match(reply,/Waiting for approval/);assert.match(reply,/number 5, USD 29\.00 and 500 kg/);assert.equal(plainReply('```text\nYour request is waiting.\n```'),'Your request is waiting.');assert.equal(plainReply('```Waiting for approval```'),'Waiting for approval');
});
test('pending and confirmed trips receive distinct factual conversational updates',async()=>{
  const {tripStatusReply}=await load('replies');assert.match(tripStatusReply('awaiting_driver_response'),/waiting for the driver's reply/);assert.doesNotMatch(tripStatusReply('awaiting_driver_response'),/confirmed/);assert.match(tripStatusReply('confirmed'),/driver has accepted/);assert.match(tripStatusReply('unknown'),/don't have a confirmed update/);
});
test('greetings and thanks stay conversational and cannot authorize an action',async()=>{
  const {controlIntent}=await load('actions');for(const role of ['user','driver'])for(const text of ['Hi','hello!','Thank you']){const action=controlIntent(text,{role});assert.equal(action.type,'info');assert.doesNotMatch(action.reply,/[#*]|\p{Extended_Pictographic}/u);assert.ok(!action.tripId);}
});
test('rendered AI conversation stays plain and escaped while user messages retain their original text',async()=>{
  const {chat}=await load('views');const markup=chat({messages:[{role:'ai',content:'## Hello **friend** ✅ <img src=x onerror=alert(1)>'},{role:'user',content:'#5 **my address**'}],preferences:{sound:false,spokenReplies:false},voiceSupported:false});
  assert.ok(markup.includes('Hello friend'));assert.ok(markup.includes('&lt;img'));assert.ok(!markup.includes('<img src=x'));assert.ok(markup.includes('#5 **my address**'));assert.ok(!markup.includes('## Hello'));
});
