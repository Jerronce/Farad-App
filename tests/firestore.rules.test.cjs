'use strict';
// Actual Firestore emulator contracts. Mock JWTs and the owner seed token are emulator-only.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const host = process.env.FIRESTORE_EMULATOR_HOST || '';
if (!host) {
  test('Firestore emulator authorization contracts', {skip:'Set FIRESTORE_EMULATOR_HOST to run real local emulator contracts'}, () => {});
} else {
  if (!/^(127\.0\.0\.1|localhost):\d{2,5}$/.test(host)) throw Error('Refusing rules tests against a non-local host');
  const project = 'demo-farad-security';
  const origin = 'http://' + host;
  const documents = '/v1/projects/' + project + '/databases/(default)/documents/';
  const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  function token(uid, claims = {}) {
    const now = Math.floor(Date.now()/1000);
    return b64({alg:'none',typ:'JWT'}) + '.' + b64({iss:'https://securetoken.google.com/'+project,aud:project,iat:now,exp:now+3600,auth_time:now,sub:uid,user_id:uid,firebase:{sign_in_provider:'custom',identities:{}},...claims}) + '.';
  }
  function value(item) {
    if (item===null) return {nullValue:null};
    if (typeof item==='boolean') return {booleanValue:item};
    if (typeof item==='number') return Number.isInteger(item)?{integerValue:String(item)}:{doubleValue:item};
    if (Array.isArray(item)) return {arrayValue:{values:item.map(value)}};
    if (typeof item==='object') return {mapValue:{fields:fields(item)}};
    return {stringValue:String(item)};
  }
  function fields(object) { return Object.fromEntries(Object.entries(object).map(([key,item])=>[key,value(item)])); }
  async function call(method, route, actor, data) {
    assert.ok(route.startsWith('/v1/projects/'+project+'/') || route.startsWith('/emulator/v1/projects/'+project), 'demo project only');
    const headers = {'Content-Type':'application/json'};
    if (actor) headers.Authorization='Bearer '+actor;
    const response = await fetch(origin+route,{method,headers,body:data===undefined?undefined:JSON.stringify(data),signal:AbortSignal.timeout(12000)});
    const result = await response.json().catch(()=>({}));
    return {status:response.status,data:result};
  }
  const get = (doc,actor) => call('GET',documents+doc,actor);
  const put = (doc,actor,data) => call('PATCH',documents+doc,actor,{fields:fields(data)});
  const patch = (doc,actor,data) => call('PATCH',documents+doc+'?'+Object.keys(data).map(key=>'updateMask.fieldPaths='+encodeURIComponent(key)).join('&'),actor,{fields:fields(data)});
  function allowed(result) { assert.ok(result.status>=200 && result.status<300,'Expected allowed request; HTTP '+result.status+' '+JSON.stringify(result.data)); }
  function denied(result) { assert.equal(result.status,403,'Expected rules denial; HTTP '+result.status+' '+JSON.stringify(result.data)); }
  const rider=token('rider-a'), driver=token('driver-a'), stranger=token('rider-b'), admin=token('operator',{admin:true});
  test.before(async()=>{
    const ruleText=fs.readFileSync(path.resolve(__dirname,'../firestore.rules'),'utf8');
    const compiled=await call('PUT','/emulator/v1/projects/'+project+':securityRules','owner',{ignore_errors:false,rules:{files:[{name:'firestore.rules',content:ruleText}]}});
    allowed(compiled);
    assert.equal((compiled.data.issues||[]).filter(issue=>issue.severity==='ERROR').length,0,'Rules must compile without errors');
    allowed(await call('DELETE','/emulator/v1/projects/'+project+'/databases/(default)/documents','owner'));
    for(const [doc,data] of Object.entries({
      'users/rider-a':{uid:'rider-a',role:'user',fullName:'Test Rider',subscription_status:'inactive'},
      'users/rider-b':{uid:'rider-b',role:'user',fullName:'Other Test Rider'},
      'drivers/driver-a':{uid:'driver-a',role:'driver',status:'approved',verification:{approved:true,method:'human-review-v1'}},
      'trips/trip-a':{riderUid:'rider-a',driverUid:'driver-a',status:'confirmed',paymentStatus:'unpaid'},
      'trips/trip-a/notifications/n1':{type:'driver_accepted'},
      'subscriptions/rider-a':{status:'active',planId:'farad_enterprise'},
      'access_approvals/test-approval':{status:'reviewed'},
      'paymentIntents/test-intent':{status:'pending'},
      'faradAudit/test-event':{action:'test_only'},
      'farad_deletion_requests/rider-a':{uid:'rider-a',scope:'farad',status:'pending_review'}
    })) allowed(await put(doc,'owner',data));
  });
  test('deletion intake stays server-only even for the requesting user and a client admin claim',async()=>{
    allowed(await get('farad_deletion_requests/rider-a','owner'));
    for(const actor of [rider,driver,stranger,admin,null]){
      denied(await get('farad_deletion_requests/rider-a',actor));
      denied(await patch('farad_deletion_requests/rider-a',actor,{status:'completed'}));
      denied(await put('farad_deletion_requests/injected',actor,{uid:'rider-a',status:'completed'}));
    }
  });
  test('owner and assigned driver can read, other and anonymous users cannot',async()=>{
    allowed(await get('trips/trip-a',rider));allowed(await get('trips/trip-a',driver));
    denied(await get('trips/trip-a',stranger));denied(await get('trips/trip-a',null));
  });
  test('clients cannot create trips or change lifecycle and payment fields',async()=>{
    denied(await put('trips/injected',rider,{riderUid:'rider-a',driverUid:'driver-a',status:'confirmed'}));
    denied(await patch('trips/trip-a',rider,{status:'completed',paymentStatus:'paid'}));
    denied(await patch('trips/trip-a',driver,{status:'completed'}));
  });
  test('owner can edit an allowed profile field, but cannot escalate entitlements or roles',async()=>{
    allowed(await patch('users/rider-a',rider,{fullName:'Updated Test Rider'}));
    for(const change of [{subscription_status:'active'},{root_admin:true},{role:'admin'},{premium_access:{farad:true}},{email:'different@example.invalid'}]) denied(await patch('users/rider-a',rider,change));
    denied(await get('users/rider-a',stranger));
  });
  test('signed admin claim permits reads but never client trip/payment/subscription writes',async()=>{
    allowed(await get('trips/trip-a',admin));allowed(await get('access_approvals/test-approval',admin));
    denied(await patch('trips/trip-a',admin,{paymentStatus:'paid'}));
    denied(await patch('subscriptions/rider-a',admin,{status:'active'}));
  });
  test('contact-number settings cannot grant phone identity, change someone else or alter billing',async()=>{
    allowed(await patch('users/rider-a',rider,{phone:'+442071234567'}));
    allowed(await patch('drivers/driver-a',driver,{phone:'+2348012345678'}));
    denied(await patch('users/rider-b',rider,{phone:'+442071234567'}));
    denied(await patch('drivers/driver-a',rider,{phone:'+442071234567'}));
    for(const change of [{phoneVerified:true},{providerData:[{providerId:'phone'}]},{phone:'+442071234567',subscription_status:'active'}]) denied(await patch('users/rider-a',rider,change));
  });
  test('subscription reads are owner/admin only and all client writes are denied',async()=>{
    allowed(await get('subscriptions/rider-a',rider));allowed(await get('subscriptions/rider-a',admin));
    denied(await get('subscriptions/rider-a',stranger));denied(await get('subscriptions/rider-a',null));
    denied(await patch('subscriptions/rider-a',rider,{status:'active'}));
    denied(await put('subscriptions/rider-b',stranger,{status:'active'}));
  });
  test('credit wallets and payment ledgers cannot be minted, altered or read directly by any client',async()=>{
    for(const actor of [rider,driver,stranger,admin,null])for(const collection of ['farad_credit_wallets','farad_payment_intents','farad_payment_transactions']){
      denied(await put(collection+'/rider-a',actor,{ownerUid:'rider-a',balance:{aiCommands:100000},status:'paid'}));
      denied(await get(collection+'/rider-a',actor));
    }
  });
  test('new user profile creation rejects self-granted access and extra fields',async()=>{
    const actor=token('new-user');
    denied(await put('users/new-user',actor,{uid:'new-user',role:'user',subscription_status:'active'}));
    denied(await put('users/new-user',actor,{uid:'new-user',role:'user',premium_access:{farad:true}}));
    denied(await put('users/new-user',actor,{uid:'new-user',role:'user',unexpectedPrivilege:true}));
    allowed(await put('users/new-user',actor,{uid:'new-user',role:'user',fullName:'New Test User'}));
    denied(await put('users/someone-else',actor,{uid:'someone-else',role:'user'}));
  });
  test('driver creation requires pending review and cannot self-verify or set availability later',async()=>{
    const actor=token('new-driver');
    denied(await put('drivers/new-driver',actor,{uid:'new-driver',role:'driver',status:'approved',verification:{approved:true}}));
    allowed(await put('drivers/new-driver',actor,{uid:'new-driver',role:'driver',fullName:'Test Driver',status:'pending_profile',verification:{approved:false}}));
    for(const change of [{verification:{approved:true,method:'human-review-v1'}},{available:true},{verification:{approved:true,method:'human-review-v1',serviceAreas:[{country:'NG',city:'Forged city',lat:6.5,lon:3.3,radiusKm:100}]}},{pricing:{baseFeeUsd:1}}]) denied(await patch('drivers/new-driver',actor,change));
    allowed(await patch('drivers/new-driver',actor,{phone:'+234000000000'}));
    denied(await get('drivers/driver-a',stranger));
  });
  test('trip notification reads follow participant access and clients cannot forge them',async()=>{
    allowed(await get('trips/trip-a/notifications/n1',rider));allowed(await get('trips/trip-a/notifications/n1',driver));
    denied(await get('trips/trip-a/notifications/n1',stranger));
    denied(await put('trips/trip-a/notifications/forged',rider,{type:'confirmed'}));
  });
  test('payment intents, audit records and unknown collections remain inaccessible to clients',async()=>{
    for(const doc of ['paymentIntents/test-intent','faradAudit/test-event','unknown/test','farad_lifetime_usage/test','farad_monthly_usage/test']) for(const actor of [rider,admin]) {
      denied(await get(doc,actor));denied(await put(doc,actor,{status:'paid'}));
    }
  });
  test('email or browser-style role claims do not substitute for the signed admin claim',async()=>{
    denied(await get('trips/trip-a',token('outsider',{email:'operator@example.invalid',root_admin:true,role:'admin'})));
    denied(await get('access_approvals/test-approval',rider));
  });
}
