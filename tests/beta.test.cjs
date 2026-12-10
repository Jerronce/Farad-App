'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createBeta,PREFIX,CONSENT}=require('../workers/beta.cjs');
const {MemoryStore}=require('./fixtures/synthetic.cjs');
const {activeDriver}=require('../functions/logistics/core.cjs');
const NOW=Date.parse('2026-12-10T10:00:00Z');
const admin={uid:'owner',email:'owner@example.invalid',admin:true,emailVerified:true};
const customer={uid:'customer',email:'customer@example.invalid',name:'PRIVATE LEGAL NAME',emailVerified:true};
const driver={uid:'driver',email:'driver@example.invalid',emailVerified:true};
function setup(){const raw=new MemoryStore(),app=createBeta({rawStore:raw,verify:async token=>({uid:token,email_verified:token!=='unverified'}),clock:()=>NOW});return {raw,app};}
async function join(app,actor,role){return app.request(actor,'/beta/join','POST',{role,alias:actor.uid,consent:true,consentVersion:CONSENT});}
async function approve(app,actor){return app.request(admin,'/beta/review','POST',{uid:actor.uid,status:'approved'});}
const intent={country:'NG',timeZone:'Africa/Lagos',pickup:'Maryland Mall, Lagos',destination:'Ikeja City Mall, Lagos',departureDate:'2026-12-11',departureWindow:'morning',vehicleType:'car',cargo:'one passenger',publicLandmarksConfirmed:true};
test('volunteer approval, real identities and consent never change production profiles or allowances',async()=>{
 const {raw,app}=setup();raw.seed('users',customer.uid,{private:'preserve',subscription_status:'active'});raw.seed('drivers',driver.uid,{verification:{method:'human-review-v1',approved:false}});raw.seed('subscriptions',customer.uid,{amount:29,status:'active'});const before=structuredClone(raw.rows);
 await assert.rejects(app.identity('unverified'),{code:'VERIFY_EMAIL'});assert.equal((await app.identity('customer')).uid,'customer');
 await assert.rejects(join(app,customer,'admin'));await assert.rejects(app.request(customer,'/beta/join','POST',{role:'customer',alias:'hello',consent:false,consentVersion:CONSENT}));
 await join(app,customer,'customer');await join(app,driver,'driver');await assert.rejects(app.request(customer,'/quotes','POST',{intent}),{code:'BETA_APPROVAL_REQUIRED'});
 await assert.rejects(approve({request:(...args)=>app.request(customer,...args.slice(1))},driver));
 await approve(app,customer);await approve(app,driver);await join(app,driver,'customer');assert.equal((await app.request(driver,'/beta/me','GET')).member.role,'driver');
 for(const [key,value]of before)assert.deepEqual(raw.rows.get(key),value);for(const key of raw.rows.keys())if(!before.has(key))assert.ok(key.startsWith(PREFIX));
});
test('volunteer driver and customer complete a simulated request and cannot spend, track real GPS or see someone else’s trip',async()=>{
 const {raw,app}=setup();for(const [actor,role]of [[customer,'customer'],[driver,'driver']]){await join(app,actor,role);await approve(app,actor);}
 assert.equal((await app.request(customer,'/quotes','POST',{intent})).quotes.length,0);
 await app.request(driver,'/drivers/availability','POST',{available:true});const d=await app.store.get('drivers',driver.uid);assert.equal(d.verification.method,'volunteer-simulation-v1');assert.equal(activeDriver(d,intent,NOW,{pickup:{lat:6.57,lon:3.36},destination:{lat:6.61,lon:3.35}}),false);
 const q=(await app.request(customer,'/quotes','POST',{intent})).quotes[0];assert.ok(q.simulationOnly);await assert.rejects(app.request(driver,'/bookings','POST',{quoteId:q.quoteId}),{code:'CUSTOMER_REQUIRED'});
 const args={quoteId:q.quoteId,approvalToken:q.approvalToken,approved:true,idempotencyKey:'practice-1'};
 await assert.rejects(app.request(customer,'/bookings','POST',{...args,approved:false}),{code:'APPROVAL_REQUIRED'});
 const t=await app.request(customer,'/bookings','POST',args);assert.equal(t.simulationOnly,true);assert.equal(t.riderName,customer.uid);assert.equal(t.status,'awaiting_driver_response');assert.equal((await app.request(customer,'/bookings','POST',args)).id,t.id);
 await assert.rejects(app.request(customer,'/bookings/'+t.id+'/accept','POST',{}),{code:'DRIVER_REQUIRED'});
 const outsider={...customer,uid:'other'};await join(app,outsider,'customer');await approve(app,outsider);await assert.rejects(app.request(outsider,'/bookings/'+t.id,'GET'),{code:'BOOKING_NOT_FOUND'});
 for(const action of ['accept','en_route','arrived','in_transit','completed'])await app.request(driver,'/bookings/'+t.id+'/'+action,'POST',{});
 const done=await app.request(customer,'/bookings/'+t.id,'GET');assert.equal(done.status,'completed');assert.match(done.receipt.provider,/simulation/);assert.equal(done.paymentStatus,'unpaid');
 for(const path of ['/payments/intents','/payments/verify','/payments/webhook','/drivers/review','/drivers/profile','/bookings/'+t.id+'/tracking','/bookings/'+t.id+'/refund'])await assert.rejects(app.request(admin,path,'POST',{}),{code:'BETA_SIMULATION_ONLY'});
 assert.equal(await raw.get('trips',t.id),null);assert.equal(await raw.get('drivers',driver.uid),null);
});
test('membership revocation and voluntary withdrawal close access without resetting test usage',async()=>{
 const {app}=setup();await join(app,driver,'driver');await approve(app,driver);await app.request(driver,'/drivers/availability','POST',{available:true});await app.request(driver,'/beta/leave','POST',{});assert.equal((await app.store.get('drivers',driver.uid)).available,false);await assert.rejects(app.request(driver,'/bookings','GET'),{code:'BETA_APPROVAL_REQUIRED'});
 await approve(app,driver);assert.equal((await app.store.get('drivers',driver.uid)).available,false);await app.request(admin,'/beta/review','POST',{uid:driver.uid,status:'revoked'});await assert.rejects(app.request(driver,'/drivers/availability','POST',{available:true}),{code:'BETA_APPROVAL_REQUIRED'});
});
test('beta feedback is bounded, private and supports organizer review',async()=>{
 const {app}=setup();await join(app,customer,'customer');await app.request(customer,'/beta/feedback','POST',{message:'The text is clear.'});await assert.rejects(app.request(customer,'/beta/feedback','GET'),{code:'ADMIN_REQUIRED'});await assert.rejects(app.request(customer,'/beta/members','GET'),{code:'ADMIN_REQUIRED'});assert.equal((await app.request(admin,'/beta/feedback','GET')).feedback.length,1);await assert.rejects(app.request(customer,'/beta/feedback','POST',{message:'x'.repeat(1001)}),{code:'INVALID_FEEDBACK'});
});
test('only fixed public test landmarks are supported, and exact free and paid production limits stay intact',async()=>{
 const {app}=setup();await join(app,customer,'customer');await approve(app,customer);await assert.rejects(app.request(customer,'/quotes','POST',{intent:{...intent,pickup:'my private address'}}),{code:'BETA_LANDMARK_ONLY'});
 const summary=await app.request(customer,'/subscription','GET');assert.deepEqual(summary.limits,{aiCommands:10,driverSearches:6,dispatches:2});assert.equal(summary.creditPacks.enabled,false);
 const plans=require('../functions/logistics/plans.json');assert.equal(plans.farad_enterprise.priceUsd,29);assert.equal(plans.ecosystem_pass.priceUsd,39);
});
