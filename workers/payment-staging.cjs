'use strict';
// Dedicated owner-only TEST environment. Never use production collections or
// PraeHire credentials to exercise hosted checkout/webhook activation.
const {Fault,digest}=require('../functions/logistics/core.cjs');
const staging=require('./staging.cjs');
const {ecosystemProvisioner}=require('./ecosystem.cjs');
function settings(env){
 if(env.FARAD_DEPLOYMENT_ENV!=='payment-staging')return null;
 if(!/^stage_[a-f0-9]{12}_$/.test(env.FARAD_STAGING_NAMESPACE||'')||env.FARAD_PAYMENT_MODE!=='test'||!/^FLWSECK_TEST-[A-Za-z0-9_-]+$/.test(env.FLUTTERWAVE_SECRET_KEY||'')||env.FARAD_PAYMENT_POLICY_CONFIRMED!=='true'||!/^.{16,256}$/.test(env.FLUTTERWAVE_WEBHOOK_SECRET||'')||/^FLW(?:SEC|PUB)K_/.test(env.FLUTTERWAVE_WEBHOOK_SECRET)||env.PRAEHIRE_FIREBASE_SERVICE_ACCOUNT_JSON)throw new Fault(503,'PAYMENT_STAGING_REJECTED','The isolated TEST payment environment needs secure configuration.');
 const owners=new Set(String(env.FARAD_STAGING_OWNER_UIDS||'').split(',').filter(v=>/^[\w-]{1,100}$/.test(v)));
 if(owners.size!==1)throw new Fault(503,'PAYMENT_STAGING_REJECTED','Configure exactly one verified staging owner.');
 return {prefix:env.FARAD_STAGING_NAMESPACE,owners,paymentTestOnly:true};
}
async function account(store,actor,role){
 const driver=actor.uid.endsWith('__driver');if((role==='driver')!==driver)throw new Fault(400,'INVALID_TEST_PERSONA','Select the matching staging portal.');
 const table=driver?'drivers':'users';
 const existing=await store.get(table,actor.uid);if(existing){if(existing.fixtureOnly!==true)throw new Fault(503,'STAGING_DATA_REVIEW','The test record needs review.');if(driver&&!existing.verification?.serviceAreas){await store.run(async tx=>{const saved=await tx.get(table,actor.uid);if(saved?.fixtureOnly!==true)throw new Fault(503,'STAGING_DATA_REVIEW','The test record needs review.');tx.set(table,actor.uid,{...saved,verification:{...saved.verification,serviceAreas:[{country:'NG',city:'Lagos sandbox only',lat:6.6,lon:3.35,radiusKm:30}]}});});return store.get(table,actor.uid);}return existing;}
 const record={uid:actor.uid,role:driver?'driver':'user',fullName:driver?'SANDBOX Driver':'SANDBOX Customer',email:actor.email,emailLower:actor.email.toLowerCase(),phone:'00000000000',fixtureOnly:true,subscription_status:'inactive',createdAt:Date.now()};
 if(driver)Object.assign(record,{status:'verified',available:false,verification:{state:'verified',approved:true,method:'human-review-v1',serviceAreas:[{country:'NG',city:'Lagos sandbox only',lat:6.6,lon:3.35,radiusKm:30}],fixtureOnly:true},contact:{country:'NG',phone:'00000000000'},vehicle:{type:'car',brandModel:'SANDBOX TEST CAR'},pricing:{currency:'USD',baseFeeUsd:1,perKmUsd:.1},pricingVersion:'payment-staging-fixture-v1'});
 await store.run(async tx=>{if(!await tx.get(table,actor.uid))tx.set(table,actor.uid,record);});
 return store.get(table,actor.uid);
}
function syntheticEcosystem(rawStore,config){
 const project='demo-farad-payment-ecosystem';
 return ecosystemProvisioner({project,store:staging.namespacedStore(rawStore,{prefix:config.prefix+'eco_'}),google:{lookup:async(p,input)=>{
  const email=input.email?.[0];if(p!==project||typeof email!=='string'||!email.includes('@'))return null;
  return {localId:'fixture_'+digest(email),email,emailVerified:true};
 }}});
}
module.exports={settings,account,syntheticEcosystem};
