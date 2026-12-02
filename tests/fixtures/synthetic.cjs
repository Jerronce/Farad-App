'use strict';
// Test data only: no provider requests, credentials or production identities.
const {keyFor} = require('../../functions/logistics/usage.cjs');
const NOW = Date.parse('2026-12-01T12:00:00Z');
const DAY = 86400000;
class MemoryStore {
  constructor() { this.rows = new Map(); this.tail = Promise.resolve(); }
  key(table, id) { return table + '/' + id; }
  seed(table, id, value) { this.rows.set(this.key(table, id), structuredClone({...value, id})); }
  async get(table, id) { return structuredClone(this.rows.get(this.key(table, id)) || null); }
  async query(table, field, value, count) { return [...this.rows.entries()].filter(([key,row]) => key.startsWith(table + '/') && row[field] === value).slice(0,count).map(([,row]) => structuredClone(row)); }
  async run(fn) {
    const wait = this.tail; let release; this.tail = new Promise(resolve => { release = resolve; }); await wait;
    const copy = structuredClone(this.rows);
    try {
      const result = await fn({get: async(t,id) => structuredClone(copy.get(this.key(t,id)) || null), set: (t,id,value) => copy.set(this.key(t,id),structuredClone({...value,id}))});
      this.rows = copy; return structuredClone(result);
    } finally { release(); }
  }
}
function syntheticFixtures() {
  const farad = new MemoryStore(), ecosystem = new MemoryStore();
  const actors = Object.fromEntries(['free','paid29','paid39','legacy','driver','pendingDriver'].map(name => [name,{uid:'fixture-'+name,email:name.toLowerCase()+'@farad-fixture.invalid',emailVerified:true,name:'SYNTHETIC '+name}]));
  for (const actor of Object.values(actors)) farad.seed('users',actor.uid,{uid:actor.uid,email:actor.email,emailLower:actor.email,fullName:actor.name,role:'user',phone:'TEST ONLY',unrelated:{keep:true},premium_access:{praehire:true,prachat:true,farad:false}});
  for (const [name,planId] of [['paid29','farad_enterprise'],['paid39','ecosystem_pass'],['legacy','farad_enterprise']]) {
    const uid=actors[name].uid, expiresAt=NOW+60*DAY;
    farad.seed('farad_entitlements',uid,{status:'active',planId,expiresAt,transactionId:'fixture-original-'+name,verifiedAt:NOW-DAY});
    farad.seed('subscriptions',uid,{userId:uid,status:'active',productTier:planId,expiresAt:new Date(expiresAt).toISOString(),legacyNote:'preserve trusted renewal metadata'});
  }
  for (const actor of Object.values(actors)) farad.seed('farad_monthly_usage',keyFor(actor.uid,'2026-12'),{ownerUid:actor.uid,month:'2026-12',aiCommands:4,driverSearches:2,dispatches:1});
  for (const [name,approved] of [['driver',true],['pendingDriver',false]]) farad.seed('drivers',actors[name].uid,{fullName:actors[name].name,status:approved?'verified':'pending_review',verification:{approved,method:'human-review-v1',evidenceReference:'SYNTHETIC FIXTURE ONLY',serviceAreas:[{country:'NG',city:'Lagos test area',lat:6.5,lon:3.3,radiusKm:100},{country:'NG',city:'Abuja test area',lat:9.1,lon:7.4,radiusKm:100}]},available:true,contact:{country:'NG',phone:'TEST ONLY'},vehicle:{type:'truck',brandModel:'SYNTHETIC TEST VEHICLE'},verifiedCapacityKg:1000,pricing:{baseFeeUsd:10,perKmUsd:.2,currency:'USD'},pricingVersion:'fixture-v1'});
  const foreignUid='fixture-foreign-ecosystem';
  ecosystem.seed('users',foreignUid,{uid:foreignUid,email:actors.paid39.email,unrelated:{keep:true},premium_access:{customProduct:true},subscription:{customNote:'preserve nested metadata'}});
  ecosystem.seed('subscriptions',foreignUid,{status:'active',productTier:'ecosystem_pass',expiresAt:new Date(NOW+90*DAY).toISOString(),legacyNote:'preserve foreign renewal metadata'});
  return {farad,ecosystem,actors,foreignUid,now:NOW,day:DAY,scope:'synthetic fixtures only; no real payment or driver claim'};
}
function requireLocalEmulators(env=process.env) {
  if (env.GCLOUD_PROJECT !== 'demo-farad-security' || !/^127\.0\.0\.1:\d+$/.test(env.FIRESTORE_EMULATOR_HOST||'') || !/^127\.0\.0\.1:\d+$/.test(env.FIREBASE_AUTH_EMULATOR_HOST||'')) throw Error('Fixtures require demo-farad-security and explicit loopback Auth/Firestore emulators.');
}
module.exports={MemoryStore,syntheticFixtures,requireLocalEmulators};
