'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const sandbox=require('../workers/payment-staging.cjs'),staging=require('../workers/staging.cjs');
const {MemoryStore}=require('./fixtures/synthetic.cjs');
const config={FARAD_DEPLOYMENT_ENV:'payment-staging',FARAD_PAYMENT_MODE:'test',FARAD_STAGING_NAMESPACE:'stage_0123456789ab_',FARAD_STAGING_OWNER_UIDS:'owner',FLUTTERWAVE_SECRET_KEY:'FLWSECK_TEST-x',FLUTTERWAVE_WEBHOOK_SECRET:'fixture-webhook-secret',FARAD_PAYMENT_POLICY_CONFIRMED:'true'};
test('TEST payment staging rejects Live credentials, missing policy and cross-product secrets',()=>{
 assert.equal(sandbox.settings(config).paymentTestOnly,true);
 for(const patch of [{FLUTTERWAVE_SECRET_KEY:'live-placeholder'},{FARAD_PAYMENT_MODE:'live'},{FARAD_PAYMENT_POLICY_CONFIRMED:'false'},{FLUTTERWAVE_WEBHOOK_SECRET:''},{PRAEHIRE_FIREBASE_SERVICE_ACCOUNT_JSON:'forbidden'},{FARAD_STAGING_NAMESPACE:'users'},{FARAD_STAGING_OWNER_UIDS:'owner,other'}])assert.throws(()=>sandbox.settings({...config,...patch}),e=>e.code==='PAYMENT_STAGING_REJECTED');
 assert.throws(()=>staging.settings({...config,FARAD_DEPLOYMENT_ENV:'staging'}),e=>e.code==='STAGING_CONFIGURATION_REJECTED');
});
test('only the verified owner can select personas and admin claims are removed',()=>{
 const conf=sandbox.settings(config);assert.throws(()=>staging.stageIdentity({uid:'other',email_verified:true},{},conf));assert.throws(()=>staging.stageIdentity({uid:'owner',email_verified:false},{},conf));
 assert.deepEqual(staging.stageIdentity({uid:'owner',email_verified:true,admin:true},{headers:{'x-farad-test-persona':'paid39'}},conf),{uid:'owner__paid39',email_verified:true,admin:false});
});
test('payment personas start without synthetic paid access and never overwrite production records',async()=>{
 const raw=new MemoryStore();raw.seed('users','owner__paid39',{production:true});const conf=sandbox.settings(config),store=staging.namespacedStore(raw,conf);
 const actor={uid:'owner__paid39',email:'owner@example.invalid',emailVerified:true};await sandbox.account(store,actor,'user');
 assert.equal((await store.get('users',actor.uid)).fixtureOnly,true);assert.equal(await store.get('farad_entitlements',actor.uid),null);assert.equal((await raw.get('users',actor.uid)).production,true);
});
test('sandbox ecosystem activation writes only its separate fixture namespace and replay cannot extend access',async()=>{
 const raw=new MemoryStore(),conf=sandbox.settings(config),bridge=sandbox.syntheticEcosystem(raw,conf),actor={uid:'owner__paid39',email:'owner@example.invalid',emailVerified:true};await bridge.ready(actor);
 const request={intent:{customerEmail:actor.email,ownerUid:actor.uid,reference:'fixture-reference'},transactionId:'123'};const first=await bridge.activateVerified(request),before=JSON.stringify([...raw.rows]);assert.deepEqual(await bridge.activateVerified(request),first);assert.equal(JSON.stringify([...raw.rows]),before);assert.ok([...raw.rows.keys()].every(k=>k.startsWith(conf.prefix+'eco_')));assert.equal(await raw.get('subscriptions',actor.uid),null);
});
