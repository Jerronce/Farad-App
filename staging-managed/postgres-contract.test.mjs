import './identity-link-client.test.mjs';
import './identity-link-sdk.test.mjs';
import './source-mapping.test.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import postgres from 'postgres';
import rehearsal from './logistics-rehearsal.cjs';
import {connectLocalStageStore} from './postgres-adapter.mjs';
import {assertApiResponse} from '../src/services/api-response.js';
const {createLogisticsRehearsal,PERSONAS}=rehearsal;
test('real disposable PostgreSQL: HTTP logistics, conflict retry, rollback, participant RLS and protected finance',async t=>{
 // Fixed local GitHub service credentials are synthetic, never deployment config.
 assert.equal(process.env.FARAD_TEST_DB,'disposable-local-only');
 const admin=postgres({host:'127.0.0.1',port:5432,database:'farad_stage_test',username:'postgres',password:'fixture-local-only',max:1,ssl:false,onnotice:()=>{}});
 t.after(()=>admin.end({timeout:5}));
 // The disposable DB mimics only Supabase's auth helper functions; provider/Auth integration is tested separately.
 await admin.unsafe(`CREATE ROLE authenticated NOLOGIN;
 CREATE SCHEMA auth;
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$SELECT (nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;
 CREATE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$SELECT nullif(current_setting('request.jwt.claims',true),'')::jsonb$$;
 GRANT USAGE ON SCHEMA auth TO authenticated; GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA auth TO authenticated;
 CREATE ROLE farad_stage_test_login LOGIN NOINHERIT PASSWORD 'fixture-local-only';`).simple();
 await admin.unsafe(await fs.readFile(new URL('./postgres-migration.sql',import.meta.url),'utf8')).simple();
 await admin.unsafe(await fs.readFile(new URL('./postgres-typed-logistics.sql',import.meta.url),'utf8')).simple();
 await admin`GRANT farad_stage_writer TO farad_stage_test_login`;
 const store=connectLocalStageStore({mode:'synthetic-postgres-staging',database:'farad_stage_test',password:'fixture-local-only'});
 const h=createLogisticsRehearsal({mode:'synthetic-transaction-rehearsal',providedStore:store});t.after(()=>h.close());
 const nextDay=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(Date.now()+86400000));
 async function call(who,path,body){return h.request({token:h.token(who),path,method:body===undefined?'GET':'POST',body});}
 async function ok(who,path,body){const r=await call(who,path,body);assert.equal(r.status,200,JSON.stringify(r.data));return assertApiResponse(path,r.data,r.headers['content-type'],body===undefined?'GET':'POST');}
 const intent={country:'NG',pickup:'Fixture Pickup A',destination:'Fixture Destination B',departureDate:nextDay,departureWindow:'morning',vehicleType:'truck',cargo:'Fixture cargo',cargoKg:50,publicLandmarksConfirmed:true};
 const parsed=await ok('rider','/intent',{message:'Truck carrying 50 kg from Fixture Pickup A to Fixture Destination B tomorrow morning in Nigeria.',previous:{country:'NG'}});assert.equal(parsed.intent.cargoKg,50);
 const a=(await ok('rider','/quotes',{intent})).quotes[0],b=(await ok('rider','/quotes',{intent})).quotes[0];
 const approval=(quote,key)=>({quoteId:quote.quoteId,approvalToken:quote.approvalToken,approved:true,idempotencyKey:key});
 store.failNextWrite('farad_quotes');const failure=await call('rider','/bookings',approval(a,'fixture-first'));assert.equal(failure.status,500);assert.equal(await store.count('trips'),0);assert.equal((await ok('rider','/subscription')).usage.dispatches,0);
 const pair=await Promise.all([call('rider','/bookings',approval(a,'fixture-first')),call('rider','/bookings',approval(a,'fixture-first'))]);
 assert.ok(pair.every(x=>x.status===200),JSON.stringify(pair.map(x=>x.data)));assert.equal(pair[0].data.id,pair[1].data.id);const trip=pair[0].data;
 const conflict=await call('rider','/bookings',approval(b,'fixture-second'));assert.equal(conflict.data.error.code,'DRIVER_UNAVAILABLE');assert.equal(await store.count('trips'),1);assert.equal((await ok('rider','/subscription')).usage.dispatches,1);
 const collision=await call('rider','/bookings',{...approval(a,'fixture-first'),approvalToken:'changed'});assert.equal(collision.data.error.code,'IDEMPOTENCY_CONFLICT');
 const stranger=await call('outsider','/bookings/'+trip.id);assert.equal(stranger.data.error.code,'BOOKING_NOT_FOUND');
 const wrongDriver=await call('rider','/bookings/'+trip.id+'/accept',{});assert.equal(wrongDriver.data.error.code,'DRIVER_REQUIRED');
 const confirmed=await ok('driver','/bookings/'+trip.id+'/accept',{});assert.match(confirmed.receipt.provider,/simulation/i);
 async function serviceWrite(fn){return admin.begin(async tx=>{await tx`SET LOCAL ROLE farad_stage_writer`;return fn(tx);});}
 // Typed relations, source invariants and direct-service guardrails are checked independently of the core HTTP route.
 const joined=await serviceWrite(tx=>tx`SELECT t.rider_uid::text AS rider,t.driver_uid::text AS driver,t.status,q.amount_cents::text AS amount,q.used_by,r.owner_uid::text AS request_owner FROM farad_stage_typed.trips t JOIN farad_stage_typed.quotes q ON q.namespace=t.namespace AND q.used_by=t.record_id JOIN farad_stage_typed.booking_requests r ON r.namespace=t.namespace AND r.booking_id=t.record_id WHERE t.record_id=${trip.id}`);
 assert.equal(joined.length,1);assert.equal(joined[0].rider,PERSONAS.rider);assert.equal(joined[0].driver,PERSONAS.driver);assert.equal(joined[0].request_owner,PERSONAS.rider);assert.equal(joined[0].status,'confirmed');assert.equal(joined[0].used_by,trip.id);
 await assert.rejects(serviceWrite(tx=>tx`UPDATE farad_stage_typed.trips SET payload=jsonb_set(payload,'{riderUid}',to_jsonb(${PERSONAS.outsider}::text)) WHERE record_id=${trip.id}`),e=>e.code==='23514');
 await assert.rejects(serviceWrite(tx=>tx`UPDATE farad_stage_typed.trips SET payload=jsonb_set(payload,'{status}','\"completed\"') WHERE record_id=${trip.id}`),e=>e.code==='23514');
 await assert.rejects(serviceWrite(tx=>tx`UPDATE farad_stage_typed.quotes SET payload=payload-'usedBy' WHERE used_by=${trip.id}`),e=>e.code==='23514');
 await assert.rejects(serviceWrite(tx=>tx`UPDATE farad_stage_typed.booking_requests SET payload=jsonb_set(payload,'{ownerUid}',to_jsonb(${PERSONAS.outsider}::text)) WHERE booking_id=${trip.id}`),e=>e.code==='23514');
 await assert.rejects(serviceWrite(tx=>tx`UPDATE farad_stage_typed.usage_counters SET payload=jsonb_set(payload,'{dispatches}','0') WHERE owner_uid=${PERSONAS.rider}::uuid AND kind='farad_lifetime_usage'`),e=>e.code==='23514');
 const orphan='55555555-5555-4555-8555-555555555555';
 await assert.rejects(serviceWrite(tx=>tx`INSERT INTO farad_stage_typed.trips(namespace,kind,record_id,payload) VALUES('synthetic-farad-v1','trips',${orphan},${tx.json({...trip,id:orphan})})`),e=>e.code==='23514');
 await assert.rejects(serviceWrite(tx=>tx`INSERT INTO farad_stage.records(namespace,kind,record_id,payload) VALUES('synthetic-farad-v1','trips',${orphan},${tx.json({...trip,id:orphan})})`),e=>e.code==='42501');
 assert.equal((await call('rider','/bookings/'+trip.id+'/tracking',{lat:6.5,lon:3.3,accuracy:15})).data.error.code,'BOOKING_NOT_FOUND');
 const tracked=await call('driver','/bookings/'+trip.id+'/tracking',{lat:6.5,lon:3.3,accuracy:15});assert.equal(tracked.status,200);assert.equal(tracked.data.tracking.source,'assigned_driver_browser');
 for(const step of ['en_route','arrived','in_transit','completed'])await ok('driver','/bookings/'+trip.id+'/'+step,{});
 assert.equal((await ok('rider','/bookings/'+trip.id)).status,'completed');assert.equal((await ok('rider','/bookings')).bookings.length,1);assert.equal((await ok('driver','/bookings')).bookings.length,1);assert.equal((await ok('outsider','/bookings')).bookings.length,0);assert.equal((await store.get('drivers',PERSONAS.driver)).activeTripId,null);
 async function roleRead(persona,aal,fn){
  return admin.begin(async tx=>{await tx`SET LOCAL ROLE authenticated`;await tx`SELECT set_config('request.jwt.claims',${JSON.stringify({sub:PERSONAS[persona],aal})},true)`;return fn(tx);});
 }
 for(const who of ['driver','rider']){const rows=await roleRead(who,'aal2',tx=>tx`SELECT record_id FROM farad_stage_typed.trips WHERE kind='trips'`);assert.equal(rows.length,1);assert.equal(rows[0].record_id,trip.id);}
 for(const [who,aal] of [['outsider','aal2'],['rider','aal1']]){const rows=await roleRead(who,aal,tx=>tx`SELECT record_id FROM farad_stage_typed.trips WHERE kind='trips'`);assert.equal(rows.length,0);}
 await assert.rejects(roleRead('rider','aal2',tx=>tx`SELECT payload FROM farad_stage_typed.trips WHERE kind='trips'`),e=>e.code==='42501');
 await assert.rejects(roleRead('rider','aal2',tx=>tx`UPDATE farad_stage_typed.trips SET record_id='mutated' WHERE kind='trips'`),e=>e.code==='42501');
 await assert.rejects(admin.begin(async tx=>{await tx`SET LOCAL ROLE farad_stage_writer`;return tx`INSERT INTO farad_stage.records(namespace,kind,record_id,payload) VALUES('synthetic-farad-v1','subscriptions','x','{"id":"x"}')`;}),e=>e.code==='42501');
 await assert.rejects(roleRead('rider','aal2',tx=>tx`SELECT record_id FROM farad_stage_typed.quotes`),e=>e.code==='42501');
 await assert.rejects(roleRead('rider','aal2',tx=>tx`SELECT record_id FROM farad_stage_typed.usage_counters`),e=>e.code==='42501');
 const counters=await serviceWrite(tx=>tx`SELECT kind,dispatches::text AS dispatches FROM farad_stage_typed.usage_counters WHERE owner_uid=${PERSONAS.rider}::uuid ORDER BY kind`);assert.deepEqual(counters.map(x=>[x.kind,x.dispatches]),[['farad_lifetime_usage','1'],['farad_monthly_usage','1']]);
 assert.equal((await call('rider','/payments/intents',{})).data.error.code,'SYNTHETIC_ONLY');
});
