'use strict';
// Real volunteer identities; every database access stays in the beta namespace.
// Approval here permits simulation only. It is never road-driver verification.
const {Fault,extractIntent,normalizeIntent,missing,createService}=require('../functions/logistics/core.cjs');
const {namespacedStore}=require('./staging.cjs');
const PREFIX='beta_20261210_',CONSENT='simulation-2026-12-10';
const landmarks={
 'Maryland Mall, Lagos':{lat:6.5727,lon:3.3674},
 'Ikeja City Mall, Lagos':{lat:6.614,lon:3.3571}
};
const area={country:'NG',city:'Lagos simulation only',lat:6.6,lon:3.36,radiusKm:20};
const denied=()=>{throw new Fault(403,'BETA_SIMULATION_ONLY','This beta has no payments or real trips. No charge or real booking was made.');};
function createBeta({rawStore,verify,interpreter={enabled:false},clock=Date.now}){
 const store=namespacedStore(rawStore,{prefix:PREFIX});
 const service=createService({store,clock,simulationOnly:true,geocoder:{requiresPublicLandmarks:true,async resolve(name,country){
  if(country!=='NG'||!Object.hasOwn(landmarks,name))throw new Fault(422,'BETA_LANDMARK_ONLY','Use Maryland Mall, Lagos and Ikeja City Mall, Lagos for this practice trip. Stay where you are.');
  return {...landmarks[name],country:'NG',precise:true,label:name,simulationOnly:true};
 }},payments:{create:denied,verify:denied}});
 async function identity(token){const d=await verify(token,true);if(!d.email_verified)throw new Fault(403,'VERIFY_EMAIL','Verify your email, then sign in again.');return {uid:d.uid,email:d.email||'',emailVerified:true,name:d.name||'',admin:d.admin===true};}
 const publicMember=m=>m?{uid:m.uid,alias:m.alias,role:m.role,status:m.status,consentVersion:m.consentVersion}:null;
 async function me(actor){return {member:publicMember(await store.get('members',actor.uid)),administrator:actor.admin===true,consentVersion:CONSENT,landmarks:Object.keys(landmarks),simulationOnly:true};}
 async function approved(actor){const m=await store.get('members',actor.uid);if(m?.status!=='approved'||m.consentVersion!==CONSENT)throw new Fault(403,'BETA_APPROVAL_REQUIRED','Request a place in the beta and wait for the organizer to approve it.');return m;}
 async function request(actor,route,method,body={}){
  await service.rate({...actor,admin:false});
  if(route==='/beta/me'&&method==='GET')return me(actor);
  if(route==='/beta/join'&&method==='POST'){
   if(!['customer','driver'].includes(body.role)||body.consentVersion!==CONSENT||body.consent!==true||typeof body.alias!=='string'||!body.alias.trim()||body.alias.length>60||/[\u0000-\u001f]/.test(body.alias))throw new Fault(400,'BETA_CONSENT_REQUIRED','Choose a role, add a short display name and accept the simulation rules.');
   await store.run(async tx=>{const old=await tx.get('members',actor.uid);if(old)return;
    const cohort=await tx.get('cohorts','volunteers');if((cohort?.count||0)>=30)throw new Fault(409,'BETA_FULL','This small beta is full. Ask the organizer about the next group.');
    tx.set('members',actor.uid,{uid:actor.uid,alias:body.alias.trim(),role:body.role,status:'pending',cohort:'volunteers',consentVersion:CONSENT,consentedAt:clock(),createdAt:clock(),simulationOnly:true});
    tx.set('cohorts','volunteers',{count:(cohort?.count||0)+1});
   });return me(actor);
  }
  if(route==='/beta/members'&&method==='GET'){
   if(!actor.admin)throw new Fault(403,'ADMIN_REQUIRED','Only the beta organizer can review participants.');
   return {members:(await store.query('members','cohort','volunteers',50)).map(publicMember)};
  }
  if(route==='/beta/leave'&&method==='POST'){
   await store.run(async tx=>{const m=await tx.get('members',actor.uid);if(!m)throw new Fault(404,'MEMBER_NOT_FOUND','Join the beta first.');const d=m.role==='driver'?await tx.get('drivers',actor.uid):null;tx.set('members',actor.uid,{...m,status:'revoked',leftAt:clock()});if(d)tx.set('drivers',actor.uid,{...d,available:false});});return {left:true};
  }
  if(route==='/beta/feedback'&&method==='GET'){
   if(!actor.admin)throw new Fault(403,'ADMIN_REQUIRED','Only the beta organizer can review feedback.');
   return {feedback:await store.query('feedback','cohort','volunteers',50)};
  }
  if(route==='/beta/review'&&method==='POST'){
   if(!actor.admin)throw new Fault(403,'ADMIN_REQUIRED','Only the beta organizer can review participants.');
   if(!/^[\w-]{1,128}$/.test(body.uid||'')||!['approved','revoked'].includes(body.status))throw new Fault(400,'INVALID_REVIEW','Choose a participant and approve or revoke their beta access.');
   await store.run(async tx=>{const m=await tx.get('members',body.uid);if(!m)throw new Fault(404,'MEMBER_NOT_FOUND','Participant not found.');
    const d=m.role==='driver'?await tx.get('drivers',m.uid):null;
    // Keep active test requests for support review; revocation blocks new access.
    tx.set('members',m.uid,{...m,status:body.status,reviewedBy:actor.uid,reviewedAt:clock()});
    if(m.role==='customer'){const old=await tx.get('users',m.uid);if(!old)tx.set('users',m.uid,{uid:m.uid,fullName:m.alias,role:'user',phone:'SIMULATION ONLY',simulationOnly:true});}
    else tx.set('drivers',m.uid,{...(d||{}),uid:m.uid,fullName:m.alias,role:'driver',status:body.status==='approved'?'verified':'rejected',available:false,simulationOnly:true,verification:{approved:body.status==='approved',state:'simulation_only',method:'volunteer-simulation-v1',serviceAreas:[area],simulationOnly:true},contact:{country:'NG',phone:'SIMULATION ONLY'},vehicle:{type:'car',brandModel:'Practice vehicle — no real ride'},verifiedCapacityKg:1000,pricing:{currency:'USD',baseFeeUsd:1,perKmUsd:.1},pricingVersion:'beta-example-not-payable-v1'});
   });return {reviewed:true,simulationOnly:true};
  }
  if(route==='/beta/feedback'&&method==='POST'){
   const m=await store.get('members',actor.uid);if(!m)throw new Fault(403,'BETA_APPROVAL_REQUIRED','Join the beta first.');
   if(typeof body.message!=='string'||!body.message.trim()||body.message.length>1000)throw new Fault(400,'INVALID_FEEDBACK','Write a short message under 1,000 characters. Do not include private information.');
   // One latest feedback record per volunteer keeps the free beta bounded.
   await store.run(tx=>tx.set('feedback',actor.uid,{ownerUid:actor.uid,cohort:'volunteers',message:body.message.trim(),updatedAt:clock(),simulationOnly:true}));return {saved:true};
  }
  if(/^\/payments(?:\/|$)/.test(route)||route==='/drivers/review'||route==='/drivers/profile'||/\/(?:refund|tracking)$/.test(route))return denied();
  const member=await approved(actor),participant={...actor,name:member.alias,email:'',admin:false};
  if(route==='/subscription'&&method==='GET')return service.subscription(participant);
  if(route==='/intent'&&method==='POST'){
   if(member.role!=='customer')throw new Fault(403,'CUSTOMER_REQUIRED','Use your driver controls to practice responding to requests.');
   const local=extractIntent(body.message,body.previous,clock(),body.answerTo);await service.consumeUsage(participant,'aiCommands');
   if(interpreter.enabled)try{const proposed=await interpreter.extract(body.message,local.intent);if(proposed){const intent=normalizeIntent({...proposed,...Object.fromEntries(Object.entries(local.intent).filter(([,v])=>v!==''&&v!==null))});return {...local,intent,missing:missing(intent),engine:'model-assisted-proposal'};}}catch{}
   return local;
  }
  if(route==='/quotes'&&method==='POST'){if(member.role!=='customer')throw new Fault(403,'CUSTOMER_REQUIRED','Only a customer can request practice estimates.');return service.quotes(participant,body.intent);}
  if(route==='/bookings'&&method==='POST'){if(member.role!=='customer')throw new Fault(403,'CUSTOMER_REQUIRED','Only a customer can send a practice request.');return service.book(participant,body);}
  if(route==='/bookings'&&method==='GET')return service.list(participant);
  if(/^\/bookings\/[\w-]+$/.test(route)&&method==='GET')return service.getBooking(participant,route.split('/')[2]);
  if(/^\/bookings\/[\w-]+\/(accept|reject|cancel|en_route|arrived|in_transit|completed)$/.test(route)&&method==='POST')return service.transition(participant,route.split('/')[2],route.split('/')[3]);
  if(route==='/drivers/availability'&&method==='POST'){if(member.role!=='driver')throw new Fault(403,'DRIVER_REQUIRED','Only an approved volunteer driver can be available for practice.');return service.availability(participant,body.available);}
  throw new Fault(404,'NOT_FOUND','This action is not available in the volunteer beta.');
 }
 return {identity,request,store,service};
}
module.exports={createBeta,PREFIX,CONSENT,landmarks};
