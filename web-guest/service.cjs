'use strict';
const {randomBytes,createHash}=require('node:crypto');
const {emergency,emergencyMessage}=require('../prae-technologies-mcp/lib/adapters/prachat-conversation.cjs');
const digest=value=>createHash('sha256').update(value).digest('hex');
class GuestFault extends Error{constructor(status,code,message){super(message);this.status=status;this.code=code;}}
const fail=(status,code,message)=>{throw new GuestFault(status,code,message);};
const PRODUCTS=Object.freeze({
 hub:{name:'Prae',url:'https://praetechnologies.online',purpose:'Help visitors find the right Prae product and understand its public features.'},
 farad:{name:'Farad',url:'https://farad.praetechnologies.online',purpose:'Help visitors put a ride, transport or delivery request into simple words. Ask one missing trip detail at a time. Do not invent a driver, price, availability, location, booking, payment or trip status. Guests can plan only.'},
 praehire:{name:'PraeHire',url:'https://praehire.com',purpose:'Offer general resume wording, interview practice and career guidance. Never invent qualifications, job vacancies, offers, submitted applications or employer contact.'},
 prachat:{name:'PraChat',url:'https://prachat.praetechnologies.online',purpose:'Offer general education and everyday encouragement for stroke survivors and caregivers. Do not diagnose, assess an individual medical condition, prescribe, change medication, give a prognosis or imply monitoring. Do not ask a guest for medical records. For sudden or new stroke symptoms tell the visitor to seek emergency help immediately.'},
 mexty:{name:'Mexty',url:'https://mexty.praetechnologies.online',purpose:'Discuss Jerry Adedurin’s public work and general technology questions. You are Mexty, not the real Jerry. Never claim access to his private assistant, memories, personal conversations or confidential information.'}
});
const PUBLIC_FACTS='Prae Autonomous Systems is the registered business behind the existing Prae product domains. Jeremiah (Jerry) Adedurin is its founder, an AI Engineer and Software Engineer, and a Bachelor of Science in Computer Science graduate of University of the People, Magna Cum Laude (High Honors). Public products: Prae main hub https://praetechnologies.online; Farad https://farad.praetechnologies.online; PraeHire https://praehire.com; PraChat https://prachat.praetechnologies.online; Mexty https://mexty.praetechnologies.online. Portfolio https://jerronce.github.io. Support support@praetechnologies.online. Never invent additional personal facts, awards, dates or credentials. Existing Farad monthly plans remain USD29 and USD39; PraeHire USD9 and USD39; PraChat USD29 and USD39. These guest conversations do not sell or change plans. Each signed-in product has its own existing allowances.';
function normalize(input){
 if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['prompt','history','requestId'].includes(k)))fail(400,'INVALID_REQUEST','Please send a short message.');
 if(typeof input.prompt!=='string'||!input.prompt.trim()||input.prompt.length>1500||typeof input.requestId!=='string'||!/^[A-Za-z0-9_-]{16,64}$/.test(input.requestId))fail(400,'INVALID_REQUEST','Please send a short message.');
 const history=input.history||[];if(!Array.isArray(history)||history.length>4)fail(400,'INVALID_REQUEST','Please send a short message.');
 for(const item of history)if(!item||typeof item!=='object'||Object.keys(item).some(k=>!['role','content'].includes(k))||!['user','assistant'].includes(item.role)||typeof item.content!=='string'||item.content.length>1000)fail(400,'INVALID_REQUEST','Please send a short message.');
 return {prompt:input.prompt.trim(),history:history.map(({role,content})=>({role,content})),requestId:input.requestId};
}
function plain(value){return String(value||'').replace(/^\s*#{1,6}\s*/gm,'').replace(/\*\*|__/g,'').replace(/^\s*(?:[-*]|\d+[.)])\s+/gm,'').replace(/\p{Extended_Pictographic}|[\uFE0F\u200D]/gu,'').trim().slice(0,5000);}
function createGuestService({store,reply,clock=Date.now,random=()=>randomBytes(32).toString('base64url'),dailyCap=60,minuteCap=3,sessionCap=500,memberCap=30,prefix='web_trial_v1_'}={}){
 if(!store||typeof store.run!=='function'||typeof reply!=='function'||!/^[a-z0-9_]{1,60}$/.test(prefix))throw Error('Guest service configuration is incomplete');
 for(const cap of [dailyCap,minuteCap,sessionCap,memberCap])if(!Number.isSafeInteger(cap)||cap<1||cap>2000)throw Error('Invalid operational capacity');
 const table=name=>prefix+name;
 function product(id){if(!Object.hasOwn(PRODUCTS,id))fail(400,'INVALID_PRODUCT','Choose an available product.');return PRODUCTS[id];}
 const guestId=token=>{if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))fail(401,'GUEST_SESSION_REQUIRED','Please sign in to continue.');return digest(token);};
 async function session(id,existing){product(id);if(existing){const value=await store.get(table('sessions'),guestId(existing));if(!value||value.product!==id)fail(401,'GUEST_SESSION_REQUIRED','Please sign in to continue.');return {remaining:Math.max(0,3-value.used),limit:3};}
  const token=random(),key=guestId(token),day=new Date(clock()).toISOString().slice(0,10),now=clock();
  await store.run(async tx=>{const budget=await tx.get(table('capacity'),'sessions_'+day);if((budget?.used||0)>=sessionCap)fail(503,'SERVICE_BUSY','The assistant is busy. Please try again shortly.');if(await tx.get(table('sessions'),key))fail(503,'SERVICE_BUSY','Please try again.');tx.set(table('capacity'),'sessions_'+day,{used:(budget?.used||0)+1,day});tx.set(table('sessions'),key,{product:id,used:0,createdAt:now});});return {token,remaining:3,limit:3};
 }
 async function run(id,subject,input,isMember){
  const details=product(id),value=normalize(input),now=clock(),day=new Date(now).toISOString().slice(0,10),minute=Math.floor(now/60000),request=digest(subject+':'+value.requestId),actorTable=table(isMember?'members':'sessions'),actorId=isMember?digest(subject+':'+day):subject;
  // Urgent help remains available even when the ordinary trial is used up.
  if(id==='prachat'&&emergency(value.prompt))return {reply:emergencyMessage,emergency:true,externalActionPerformed:false};
  let remaining;
  await store.run(async tx=>{
   const [actor,prior,daily,short]=await Promise.all([tx.get(actorTable,actorId),tx.get(table('requests'),request),tx.get(table('capacity'),'day_'+day),tx.get(table('capacity'),'minute_'+minute)]);
   if(!isMember&&(!actor||actor.product!==id))fail(401,'GUEST_SESSION_REQUIRED','Please sign in to continue.');
   if(prior)fail(409,'ALREADY_RECEIVED','That message was already received. Please send a new message.');
   const used=actor?.used||0,max=isMember?memberCap:3;
   if(used>=max)fail(429,isMember?'ACCOUNT_RATE_LIMIT':'SIGN_IN_REQUIRED',isMember?'You have reached today’s fair-use limit. Please try again tomorrow.':'Sign in or create an account to keep chatting.');
   if((daily?.used||0)>=dailyCap||(short?.used||0)>=minuteCap)fail(503,'SERVICE_BUSY','The assistant is busy. Please try again shortly.');
   remaining=max-used-1;tx.set(actorTable,actorId,{...(actor||{}),product:id,used:used+1,updatedAt:now});tx.set(table('requests'),request,{status:'pending',createdAt:now});tx.set(table('capacity'),'day_'+day,{used:(daily?.used||0)+1,day});tx.set(table('capacity'),'minute_'+minute,{used:(short?.used||0)+1,minute});
  });
  try{
   let text=plain(await reply({product:id,purpose:details.purpose,facts:PUBLIC_FACTS,prompt:value.prompt,history:value.history}));if(!text)throw Error('No reply');
   if(/\b(?:I have|I've|I’ve) (?:booked|charged|dispatched|approved|submitted|contacted)\b/i.test(text)||/\b(?:your|the) (?:booking|payment) (?:is |was |has been )?(?:confirmed|completed|successful|paid)\b/i.test(text))text='I can help you prepare the details. No booking, payment or other outside action has been made. Sign in when you are ready to take the next step.';
   await store.run(async tx=>{const prior=await tx.get(table('requests'),request);if(prior?.status==='pending')tx.set(table('requests'),request,{...prior,status:'complete'});});
   return {reply:text,remaining,limit:isMember?memberCap:3,externalActionPerformed:false};
  }catch{
   try{await store.run(async tx=>{const prior=await tx.get(table('requests'),request),actor=await tx.get(actorTable,actorId);if(prior?.status==='pending'){tx.set(table('requests'),request,{...prior,status:'failed'});if(actor)tx.set(actorTable,actorId,{...actor,used:Math.max(0,actor.used-1)});}});}catch{}
   fail(503,'REPLY_UNAVAILABLE','The assistant could not reply just now. Please try again.');
  }
 }
 return {session,ask:(id,token,input)=>run(id,guestId(token),input,false),member:(uid,input)=>{if(typeof uid!=='string'||!uid||uid.length>128)fail(401,'SIGN_IN_REQUIRED','Please sign in to continue.');return run('mexty','member:'+uid,input,true);}};
}
module.exports={createGuestService,GuestFault,PRODUCTS,normalize,plain};
