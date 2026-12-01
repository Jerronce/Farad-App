'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {syntheticFixtures,requireLocalEmulators}=require('./fixtures/synthetic.cjs');
const {createUsage,keyFor}=require('../functions/logistics/usage.cjs');
const {createService,Fault}=require('../functions/logistics/core.cjs');
const {ecosystemProvisioner}=require('../workers/ecosystem.cjs');
const plans=require('../functions/logistics/plans.json');
const fail=(status,code,message)=>{throw new Fault(status,code,message);};
function scenario(){
  const f=syntheticFixtures();let seq=0;
  const bridge=ecosystemProvisioner({project:'demo-fixture-ecosystem',store:f.ecosystem,clock:()=>f.now,google:{lookup:async(project,search)=>{assert.equal(project,'demo-fixture-ecosystem');return search.email[0]===f.actors.paid39.email?{localId:f.foreignUid,email:f.actors.paid39.email,emailVerified:true}:null;}}});
  const payments={isConfigured:()=>true,create:async()=> 'https://checkout.flutterwave.com/synthetic-no-request',verify:async()=>payments.record};
  const service=createService({store:f.farad,clock:()=>f.now,newId:()=> 'fixture-id-'+(++seq),ecosystemProvisioner:bridge,payments,geocoder:{resolve:async(label,country)=>({lat:label.includes('Lagos')?6.5:9.1,lon:label.includes('Lagos')?3.3:7.4,country,label,precise:true})}});
  return {...f,payments,service};
}
async function purchase(f,actor,planId,transactionId){
  const intent=await f.service.paymentIntent(actor,{kind:'subscription',planId,approved:true,idempotencyKey:'fixture-purchase-'+transactionId});
  f.payments.record={status:'successful',id:transactionId,tx_ref:intent.reference,currency:'USD',amount:plans[planId].priceUsd,customer:{email:actor.email}};
  await f.service.verifyPayment(actor,intent.reference,transactionId);return intent;
}
test('isolated plan fixtures retain exact prices, free/paid limits and consumed usage',async()=>{
  const f=syntheticFixtures(),usage=createUsage({store:f.farad,clock:()=>f.now,fail});
  assert.equal(plans.farad_enterprise.priceUsd,29);assert.equal(plans.ecosystem_pass.priceUsd,39);
  assert.deepEqual((await usage.summary(f.actors.free)).limits,{aiCommands:10,driverSearches:6,dispatches:2});
  for(const name of ['paid29','paid39','legacy']){const value=await usage.summary(f.actors[name]);assert.deepEqual(value.limits,{aiCommands:300,driverSearches:150,dispatches:60});assert.deepEqual(value.usage,{aiCommands:4,driverSearches:2,dispatches:1});}
  await usage.consume(f.actors.free,'dispatches');await assert.rejects(usage.consume(f.actors.free,'dispatches'),e=>e.code==='MONTHLY_LIMIT_REACHED');
});
test('synthetic $29 renewal preserves later expiry, other product flags, nested fields and usage; replay cannot extend',async()=>{
  const f=scenario(),actor=f.actors.legacy;const intent=await purchase(f,actor,'farad_enterprise','29001');
  const first=await f.farad.get('farad_entitlements',actor.uid);assert.equal(first.expiresAt,f.now+90*f.day);
  const profile=await f.farad.get('users',actor.uid);assert.equal(profile.premium_access.praehire,true);assert.equal(profile.premium_access.prachat,true);assert.equal(profile.unrelated.keep,true);
  assert.equal((await f.farad.get('subscriptions',actor.uid)).legacyNote,'preserve trusted renewal metadata');
  assert.equal((await f.farad.get('farad_monthly_usage',keyFor(actor.uid,'2026-12'))).aiCommands,4);
  await f.service.verifyPayment(actor,intent.reference,'29001');assert.equal((await f.farad.get('farad_entitlements',actor.uid)).expiresAt,first.expiresAt);
});
test('synthetic $39 ecosystem activation maps foreign UID and preserves later periods and custom entitlements',async()=>{
  const f=scenario(),actor=f.actors.paid39;const intent=await purchase(f,actor,'ecosystem_pass','39001');
  const foreign=await f.ecosystem.get('users',f.foreignUid);assert.equal(foreign.premium_access.customProduct,true);assert.equal(foreign.premium_access.praehire,true);assert.equal(foreign.subscription.customNote,'preserve nested metadata');
  assert.equal(await f.ecosystem.get('users',actor.uid),null);
  const first=await f.farad.get('farad_entitlements',actor.uid);assert.equal(first.expiresAt,f.now+120*f.day);
  await f.service.verifyPayment(actor,intent.reference,'39001');assert.equal((await f.farad.get('farad_entitlements',actor.uid)).expiresAt,first.expiresAt);
  assert.equal((await f.ecosystem.get('subscriptions',f.foreignUid)).legacyNote,'preserve foreign renewal metadata');
});
test('a synthetic Free upgrade retains usage and an unverified legacy profile cannot grant paid access',async()=>{
  const f=scenario(),actor=f.actors.free;
  f.farad.seed('subscriptions',actor.uid,{status:'active',productTier:'ecosystem_pass',expiresAt:'2030-01-01T00:00:00Z'});
  assert.equal((await f.service.subscription(actor)).planId,'free');
  await purchase(f,actor,'farad_enterprise','29002');
  const value=await f.service.subscription(actor);assert.equal(value.planId,'farad_enterprise');assert.equal(value.usage.aiCommands,4);assert.equal(value.usage.dispatches,1);
});
test('synthetic driver request stays pending until its assigned approved driver accepts',async()=>{
  const f=scenario(),actor=f.actors.paid29;const quote=(await f.service.quotes(actor,{country:'NG',pickup:'Sandbox Lagos',destination:'Sandbox Abuja',departureDate:'2026-12-02',departureWindow:'morning',vehicleType:'truck',cargo:'SYNTHETIC CARGO',cargoKg:500})).quotes[0];
  assert.equal(quote.driver.id,f.actors.driver.uid);
  const booking=await f.service.book(actor,{quoteId:quote.quoteId,approvalToken:quote.approvalToken,approved:true,idempotencyKey:'fixture-booking'});
  assert.equal(booking.status,'awaiting_driver_response');assert.equal(booking.receipt,null);
  await assert.rejects(f.service.transition(f.actors.pendingDriver,booking.id,'accept'));
  const accepted=await f.service.transition(f.actors.driver,booking.id,'accept');assert.equal(accepted.status,'confirmed');assert.ok(accepted.receipt);
});
test('fixture seeding refuses real Firebase projects, absent emulator hosts and non-loopback endpoints',()=>{
  assert.throws(()=>requireLocalEmulators({GCLOUD_PROJECT:'farad-5bc61'}));
  assert.throws(()=>requireLocalEmulators({GCLOUD_PROJECT:'demo-farad-security',FIRESTORE_EMULATOR_HOST:'example.com:8080',FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:9099'}));
  requireLocalEmulators({GCLOUD_PROJECT:'demo-farad-security',FIRESTORE_EMULATOR_HOST:'127.0.0.1:18080',FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:19099'});
});
test('synthetic accounts and plan/driver records can be created only in actual local demo emulators',async()=>{
  requireLocalEmulators();
  const admin=require('../functions/node_modules/firebase-admin');const f=syntheticFixtures();
  const app=admin.initializeApp({projectId:'demo-farad-security'},'synthetic-fixtures-'+Date.now());
  try{const db=app.firestore();for(const actor of Object.values(f.actors)){
    const uid=actor.uid;let record;try{record=await app.auth().getUser(uid);}catch(error){if(error.code!=='auth/user-not-found')throw error;record=await app.auth().createUser({uid,email:actor.email,emailVerified:true,displayName:actor.name});}assert.equal(record.emailVerified,true);assert.equal(record.email,actor.email);
  }for(const [path,row] of f.farad.rows){await db.doc('synthetic_fixture_runs/current/'+path).set(row);}assert.equal((await db.doc('synthetic_fixture_runs/current/drivers/'+f.actors.driver.uid).get()).data().verification.approved,true);
  }finally{await app.firestore().terminate();await app.delete();}
});
