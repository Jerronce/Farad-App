'use strict';
// Staging-only in-process SQL transaction rehearsal. No HTTP listener, provider, disk or production account access.
const {DatabaseSync}=require('node:sqlite');
const {createService,Fault}=require('../functions/logistics/core.cjs');
const {createHandler}=require('../functions/logistics/http.cjs');
const TABLES=new Set(['users','drivers','trips','farad_audit','farad_rate_limits','farad_quotes','farad_booking_requests','farad_lifetime_usage','farad_monthly_usage','farad_entitlements','farad_credit_wallets','subscriptions']);
const WRITABLE=new Set([...TABLES].filter(x=>!['farad_entitlements','farad_credit_wallets','subscriptions'].includes(x)));
class SyntheticSqlStore{
 constructor(){
  this.db=new DatabaseSync(':memory:');
  this.db.exec('CREATE TABLE records(t TEXT NOT NULL,k TEXT NOT NULL,value TEXT NOT NULL,PRIMARY KEY(t,k));');
  this.tail=Promise.resolve();this.failTable=null;
  this.read=this.db.prepare('SELECT value FROM records WHERE t=? AND k=?');
  this.write=this.db.prepare('INSERT INTO records(t,k,value) VALUES(?,?,?) ON CONFLICT(t,k) DO UPDATE SET value=excluded.value');
  this.scan=this.db.prepare('SELECT value FROM records WHERE t=? ORDER BY k');
 }
 check(t,k){if(!TABLES.has(t)||typeof k!=='string'||!/^[-_a-zA-Z0-9]{1,160}$/.test(k))throw Error('Synthetic SQL scope violation.');}
 getRow(t,k){this.check(t,k);const row=this.read.get(t,k);return row?JSON.parse(row.value):null;}
 setRow(t,k,value,seed=false){this.check(t,k);if(!seed&&!WRITABLE.has(t))throw Error('Payment/entitlement writes are disabled.');if(this.failTable===t){this.failTable=null;throw Error('Injected transaction failure');}const serialized=JSON.stringify({...value,id:k});if(Buffer.byteLength(serialized)>65536)throw Error('Synthetic record exceeds bound.');this.write.run(t,k,serialized);}
 seed(t,k,v){this.setRow(t,k,v,true);}
 async get(t,k){await this.tail;return this.getRow(t,k);}
 async query(t,f,v,n){await this.tail;if(!TABLES.has(t)||!/^\w+$/.test(f)||!Number.isSafeInteger(n)||n<0||n>100)throw Error('Synthetic query scope violation.');return this.scan.all(t).map(r=>JSON.parse(r.value)).filter(r=>r[f]===v).slice(0,n);}
 async run(fn){
  const previous=this.tail;let release;this.tail=new Promise(r=>{release=r;});await previous;
  try{this.db.exec('BEGIN IMMEDIATE');try{const result=await fn({get:async(t,k)=>this.getRow(t,k),set:(t,k,v)=>this.setRow(t,k,v)});this.db.exec('COMMIT');return structuredClone(result);}catch(error){this.db.exec('ROLLBACK');throw error;}}finally{release();}
 }
 failNextWrite(table){if(!WRITABLE.has(table))throw Error('Unsupported rehearsal fault.');this.failTable=table;}
 async count(table){await this.tail;if(!TABLES.has(table))throw Error('Unknown table.');return this.scan.all(table).length;}
 async close(){await this.tail;this.db.close();}
}
const PERSONAS=Object.freeze({
 rider:'11111111-1111-4111-8111-111111111111',
 driver:'22222222-2222-4222-8222-222222222222',
 outsider:'33333333-3333-4333-8333-333333333333'
});
const ROUTE=/^\/(?:intent|quotes|bookings(?:\/[\w-]+(?:\/(?:accept|reject|cancel|en_route|arrived|in_transit|completed|tracking))?)?|subscription)$/;
function createLogisticsRehearsal({mode,providedStore=null}={}){
 if(mode!=='synthetic-transaction-rehearsal'||process.env.NODE_ENV==='production')throw Error('Logistics rehearsal disabled.');
 if(providedStore&&providedStore.stageOnly!==true)throw Error('Unapproved fixture store.');
 const store=providedStore||new SyntheticSqlStore(),seedResults=[];
 for(const [role,uid] of Object.entries(PERSONAS))seedResults.push(store.seed('users',uid,{uid,email:role+'@example.invalid',phone:'SYNTHETIC',fullName:role}));
 seedResults.push(store.seed('drivers',PERSONAS.driver,{status:'verified',verification:{approved:true,method:'volunteer-simulation-v1',serviceAreas:[{country:'NG',city:'Fixture City',lat:6.5,lon:3.3,radiusKm:50}]},available:true,contact:{country:'NG',phone:'SYNTHETIC'},fullName:'Fixture driver',vehicle:{type:'truck',brandModel:'Fixture truck'},verifiedCapacityKg:1000,pricing:{baseFeeUsd:10,perKmUsd:0.2,currency:'USD'},pricingVersion:'fixture-only'}));
 const seeded=Promise.all(seedResults);
 const deny=()=>{throw new Fault(403,'SYNTHETIC_ONLY','Provider operations disabled.');};
 const service=createService({store,simulationOnly:true,geocoder:{requiresPublicLandmarks:true,resolve:async(label,country)=>{if(country!=='NG'||!['Fixture Pickup A','Fixture Destination B'].includes(label))throw new Fault(422,'FIXTURE_LOCATION_REQUIRED','Use only rehearsal landmarks.');return {lat:6.5+(label.endsWith('B')?.01:0),lon:3.3,country,label,precise:true};}},payments:{create:deny,verify:deny,refund:deny,isConfigured:()=>false},creditPurchasesEnabled:false,ecosystemProvisioner:null});
 // Bridge only a synthetic immutable v3 identity shape; not production authentication.
 const auth=persona=>Object.freeze({owner:PERSONAS[persona],product:'farad',assurance:'aal2'});
 const context=new Map(Object.keys(PERSONAS).map(persona=>['local-fixture-'+persona,auth(persona)]));
 const handler=createHandler({service,origins:['http://127.0.0.1:4173'],interpreter:{enabled:false},verifyIdToken:async token=>{
  const me=context.get(token);if(!me||me.product!=='farad'||me.assurance!=='aal2')throw Error('Fixture identity missing.');
  const role=Object.keys(PERSONAS).find(p=>PERSONAS[p]===me.owner);if(!role)throw Error('Fixture identity mismatch.');
  return {uid:me.owner,email:role+'@example.invalid',email_verified:true,name:role,admin:false};
 }});
 async function request({method='GET',path,token,body,origin='http://127.0.0.1:4173'}={}){
  await seeded;
  if(!['GET','POST'].includes(method)||typeof path!=='string'||!ROUTE.test(path))return {status:403,headers:{'content-type':'application/json'},data:{ok:false,error:{code:'SYNTHETIC_ONLY',message:'Endpoint unavailable in rehearsal.'}}};
  let status=500,data;const headers={};const res={setHeader:(k,v)=>{headers[k.toLowerCase()]=v;},status(s){status=s;return this;},json(value){headers['content-type']='application/json';data=value;return this;},end(){return this;}};
  await handler({path:'/api/farad'+path,method,headers:{origin,authorization:typeof token==='string'?'Bearer '+token:'','content-type':'application/json'},body},res);
  return {status,headers,data};
 }
 return Object.freeze({request,store,token:persona=>context.has('local-fixture-'+persona)?'local-fixture-'+persona:null,close:async()=>{try{await seeded;}finally{await store.close();}}});
}
module.exports={createLogisticsRehearsal,SyntheticSqlStore,PERSONAS};
