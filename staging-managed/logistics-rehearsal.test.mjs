import test from 'node:test';
import assert from 'node:assert/strict';
import rehearsal from './logistics-rehearsal.cjs';
import {assertApiResponse} from '../src/services/api-response.js';
const {createLogisticsRehearsal,PERSONAS,SyntheticSqlStore}=rehearsal;
const fixture=()=>createLogisticsRehearsal({mode:'synthetic-transaction-rehearsal'});
const date=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Date.now()+86400000));
const intent=()=>({country:'NG',pickup:'Fixture Pickup A',destination:'Fixture Destination B',departureDate:date(),departureWindow:'morning',vehicleType:'truck',cargo:'Fixture cargo',cargoKg:50,publicLandmarksConfirmed:true});
async function request(h,who,path,body){const method=body===undefined?'GET':'POST';return h.request({token:h.token(who),path,method,body});}
async function ok(h,who,path,body){const r=await request(h,who,path,body);assert.equal(r.status,200,JSON.stringify(r.data));return assertApiResponse(path,r.data,r.headers['content-type'],body===undefined?'GET':'POST');}
async function bad(h,who,path,body,code){const r=await request(h,who,path,body);assert.equal(r.data.ok,false);assert.equal(r.data.error.code,code);return r;}
const quote=async h=>(await ok(h,'rider','/quotes',{intent:intent()})).quotes[0];
const approval=(q,key='fixture-booking')=>({quoteId:q.quoteId,approvalToken:q.approvalToken,approved:true,idempotencyKey:key});
test('disabled without explicit synthetic stage; no production mode',()=>{assert.throws(()=>createLogisticsRehearsal());assert.throws(()=>createLogisticsRehearsal({mode:'production'}));});
test('real HTTP/core/SQL contract: intent → quote → approved booking → assigned driver lifecycle → completion',async t=>{
 const h=fixture();t.after(()=>h.close());
 const i=await ok(h,'rider','/intent',{message:'Truck carrying 50 kg from Fixture Pickup A to Fixture Destination B tomorrow morning in Nigeria.',previous:{country:'NG'}});
 assert.equal(i.intent.vehicleType,'truck');assert.equal(i.intent.cargoKg,50);assert.equal(await h.store.count('trips'),0);
 const q=await quote(h);assert.equal(q.simulationOnly,true);
 await bad(h,'rider','/bookings',{...approval(q),approved:false},'APPROVAL_REQUIRED');
 const b=await ok(h,'rider','/bookings',approval(q));assert.equal(b.status,'awaiting_driver_response');assert.equal(b.paymentStatus,'unpaid');assert.equal(b.simulationOnly,true);
 await bad(h,'outsider','/bookings/'+b.id,undefined,'BOOKING_NOT_FOUND');await bad(h,'rider','/bookings/'+b.id+'/accept',{},'DRIVER_REQUIRED');
 const first=await ok(h,'driver','/bookings/'+b.id+'/accept',{});assert.equal(first.status,'confirmed');assert.match(first.receipt.provider,/simulation/i);
 await bad(h,'driver','/bookings/'+b.id+'/completed',{},'INVALID_TRANSITION');
 for(const step of ['en_route','arrived','in_transit','completed'])await ok(h,'driver','/bookings/'+b.id+'/'+step,{});
 const done=await ok(h,'rider','/bookings/'+b.id);assert.equal(done.status,'completed');assert.equal(done.paymentStatus,'unpaid');assert.equal((await h.store.get('drivers',PERSONAS.driver)).activeTripId,null);
 assert.equal((await ok(h,'outsider','/bookings')).bookings.length,0);
});
test('SQL serial transaction preserves idempotency and one driver hold under concurrent bookings',async t=>{
 const h=fixture();t.after(()=>h.close());const q=await quote(h);const other=await quote(h);
 const pair=await Promise.all([request(h,'rider','/bookings',approval(q,'same')),request(h,'rider','/bookings',approval(q,'same'))]);
 assert.ok(pair.every(p=>p.status===200));assert.equal(pair[0].data.id,pair[1].data.id);
 await bad(h,'rider','/bookings',{...approval(q,'same'),approvalToken:'other'},'IDEMPOTENCY_CONFLICT');
 await bad(h,'rider','/bookings',approval(other,'different'),'DRIVER_UNAVAILABLE');
 assert.equal(await h.store.count('trips'),1);
 assert.equal((await ok(h,'rider','/subscription')).usage.dispatches,1);
});
test('SQL rollback leaves no trip, quote consumption, driver hold, or dispatch charge and allows retry',async t=>{
 const h=fixture();t.after(()=>h.close());const q=await quote(h);
 h.store.failNextWrite('farad_quotes');const failed=await request(h,'rider','/bookings',approval(q));assert.equal(failed.status,500);
 assert.equal(await h.store.count('trips'),0);assert.equal((await h.store.get('farad_quotes',q.quoteId)).usedBy,undefined);assert.equal((await h.store.get('drivers',PERSONAS.driver)).hold,undefined);
 assert.equal((await ok(h,'rider','/subscription')).usage.dispatches,0);
 const b=await ok(h,'rider','/bookings',approval(q));assert.equal(b.status,'awaiting_driver_response');
});
test('strict fixture routes reject provider operations, foreign origins, unknown identity and private locations',async t=>{
 const h=fixture();t.after(()=>h.close());
 for(const p of ['/payments/intents','/payments/webhook','/payments/verify','/drivers/review','/bookings/x/refund','/v3/farad/documents'])await bad(h,'rider',p,{},'SYNTHETIC_ONLY');
 await bad(h,'unknown','/bookings',undefined,'AUTH_REQUIRED');
 const denial=await h.request({path:'/bookings',token:h.token('rider'),origin:'https://farad.web.app'});assert.equal(denial.data.error.code,'ORIGIN_NOT_ALLOWED');
 await bad(h,'rider','/quotes',{intent:{...intent(),pickup:'Nonfixture location'}},'FIXTURE_LOCATION_REQUIRED');
});
test('SQL storage allowlist rejects unknown table and protected payment/entitlement mutation',async t=>{
 const store=new SyntheticSqlStore();t.after(()=>store.close());await assert.rejects(store.get('farad_payment_transactions','x'));await assert.rejects(store.run(tx=>tx.set('subscriptions','x',{status:'active'})));assert.equal(await store.get('subscriptions','x'),null);
});
