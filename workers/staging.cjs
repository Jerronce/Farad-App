'use strict';
// Owner-only staged personas are fixtures, never production customer identities.
const {Fault}=require('../functions/logistics/core.cjs');
function settings(env){
 if(!env.FARAD_DEPLOYMENT_ENV&&!env.FARAD_STAGING_NAMESPACE)return null;
 if(env.FARAD_DEPLOYMENT_ENV!=='staging'||!/^stage_[a-f0-9]{12}_$/.test(env.FARAD_STAGING_NAMESPACE||''))throw new Fault(503,'STAGING_UNCONFIGURED','The isolated test environment is not configured.');
 if(env.FLUTTERWAVE_SECRET_KEY||env.FLUTTERWAVE_WEBHOOK_SECRET||env.FARAD_PAYMENT_POLICY_CONFIRMED==='true'||env.PRAEHIRE_FIREBASE_SERVICE_ACCOUNT_JSON)throw new Fault(503,'STAGING_CONFIGURATION_REJECTED','Payment and cross-product credentials are not allowed in this non-payment staging environment.');
 const owners=new Set(String(env.FARAD_STAGING_OWNER_UIDS||'').split(',').filter(v=>/^[\w-]{1,100}$/.test(v)));
 if(!owners.size)throw new Fault(503,'STAGING_UNCONFIGURED','The staging owner is not configured.');
 return {prefix:env.FARAD_STAGING_NAMESPACE,owners};
}
function namespacedStore(store,config){
 const table=name=>{if(!/^[a-z][a-z0-9_]{0,75}$/.test(name))throw Error('Invalid staging collection');return config.prefix+name;};
 return {get:(name,id)=>store.get(table(name),id),query:(name,field,value,limit)=>store.query(table(name),field,value,limit),run:fn=>store.run(tx=>fn({get:(name,id)=>tx.get(table(name),id),set:(name,id,value)=>tx.set(table(name),id,value)}))};
}
function stageIdentity(decoded,req,config){
 if(!config.owners.has(decoded.uid)||decoded.email_verified!==true)throw new Fault(401,'STAGING_OWNER_REQUIRED','This preview is limited to the authorized test owner.');
 const persona=req?.headers?.['x-farad-test-persona']||'free';
 if(!['free','paid29','paid39','driver'].includes(persona))throw new Fault(400,'INVALID_TEST_PERSONA','Choose a prepared staging persona.');
 return {...decoded,uid:decoded.uid+'__'+persona,admin:false};
}
async function account(store,actor,role){
 const driver=actor.uid.endsWith('__driver');if((role==='driver')!==driver)throw new Fault(400,'INVALID_TEST_PERSONA','Select the matching staging portal.');
 const table=driver?'drivers':'users',existing=await store.get(table,actor.uid);
 if(existing){if(existing.fixtureOnly!==true)throw new Fault(503,'STAGING_DATA_REVIEW','The test record needs review.');if(driver&&!existing.verification?.serviceAreas){await store.run(async tx=>{const saved=await tx.get(table,actor.uid);if(saved?.fixtureOnly!==true)throw new Fault(503,'STAGING_DATA_REVIEW','The test record needs review.');tx.set(table,actor.uid,{...saved,verification:{...saved.verification,serviceAreas:[{country:'NG',city:'Lagos sandbox only',lat:6.6,lon:3.35,radiusKm:30}]}});});return store.get(table,actor.uid);}return existing;}
 const base={uid:actor.uid,role:driver?'driver':'user',fullName:driver?'SANDBOX Driver':'SANDBOX Customer',email:actor.email,emailLower:actor.email.toLowerCase(),phone:'00000000000',fixtureOnly:true,createdAt:Date.now()};
 const record=driver?{...base,status:'verified',available:false,verification:{state:'verified',approved:true,method:'human-review-v1',serviceAreas:[{country:'NG',city:'Lagos sandbox only',lat:6.6,lon:3.35,radiusKm:30}],fixtureOnly:true},contact:{country:'NG',phone:'00000000000'},vehicle:{type:'car',brandModel:'SANDBOX TEST CAR'},pricing:{currency:'USD',baseFeeUsd:1,perKmUsd:.1},pricingVersion:'staging-fixture-v1'}:{...base,subscription_status:'inactive'};
 await store.run(async tx=>{const current=await tx.get(table,actor.uid);if(current)return;tx.set(table,actor.uid,record);const plan=actor.uid.endsWith('__paid29')?'farad_enterprise':actor.uid.endsWith('__paid39')?'ecosystem_pass':null;if(plan)tx.set('farad_entitlements',actor.uid,{status:'active',planId:plan,expiresAt:Date.now()+30*86400000,fixtureOnly:true,source:'synthetic staging entitlement; no payment verified'});});
 return store.get(table,actor.uid);
}
function restrictedGeocoder(provider){
 const publicLandmarks=new Set(['Maryland Mall, Lagos','Ikeja City Mall, Lagos']);
 return {requiresPublicLandmarks:provider.requiresPublicLandmarks,resolve:(query,country)=>{if(country!=='NG'||!publicLandmarks.has(query))throw new Fault(422,'STAGING_LANDMARK_ONLY','This test preview uses only Maryland Mall, Lagos and Ikeja City Mall, Lagos. No private address or GPS point is sent to the public map service.');return provider.resolve(query,country);}};
}
module.exports={settings,namespacedStore,stageIdentity,account,restrictedGeocoder};
