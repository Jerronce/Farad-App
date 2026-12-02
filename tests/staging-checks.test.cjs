'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {MemoryStore}=require('./fixtures/synthetic.cjs'),{createService,extractIntent}=require('../functions/logistics/core.cjs');
const staging=require('../workers/staging.cjs'),paymentStage=require('../workers/payment-staging.cjs');
for(const payment of [false,true])test('staging workflow preserves approval, isolation and preferences in '+(payment?'TEST payment':'non-payment')+' mode',async()=>{
 const built=await require('esbuild').build({entryPoints:[path.resolve(__dirname,'../src/prompt/staging-checks.js')],bundle:true,platform:'node',format:'cjs',write:false});
 const output=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'farad-staging-checks-')),'checks.cjs');fs.writeFileSync(output,built.outputFiles[0].contents);const {runStagingChecks}=require(output);
 const raw=new MemoryStore(),store=staging.namespacedStore(raw,{prefix:'stage_0123456789ab_'}),values=new Map([['farad_preferred_role','driver'],['farad_stage_plan','paid39']]),before=[...values];let checkoutCalls=0;
 global.window={env:{FARAD_STAGE_MODE:true,FARAD_PAYMENT_STAGE_MODE:payment}};global.localStorage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
 const service=createService({store,geocoder:{requiresPublicLandmarks:true,resolve:async(label,country)=>({label,country,lat:label.startsWith('Maryland')?6.56:6.60,lon:3.35,precise:true})},payments:{isConfigured:()=>true,create:async()=>{checkoutCalls++;throw Error('No checkout is permitted by this workflow');}}});
 const request=async(route,body)=>{const persona=values.get('farad_preferred_role')==='driver'?'driver':values.get('farad_stage_plan')||'free',actor={uid:'owner__'+persona,email:'fixture@example.invalid',emailVerified:true};
  if(route==='/staging/account')return {account:await (payment?paymentStage:staging).account(store,actor,body.role)};
  if(route==='/subscription')return service.subscription(actor);
  if(route==='/drivers/availability')return service.availability(actor,body.available);
  if(route==='/intent'){await service.consumeUsage(actor,'aiCommands');return extractIntent(body.message,body.previous);}
  if(route==='/quotes')return service.quotes(actor,body.intent);
  if(route==='/bookings')return service.book(actor,body);
  if(route==='/payments/intents'){if(!payment)throw Error('Secure payment setup is awaiting verification');return service.paymentIntent(actor,body);}
  const [,section,id,action]=route.split('/');assert.equal(section,'bookings');return action==='tracking'?service.tracking(actor,id,body):action?service.transition(actor,id,action):service.getBooking(actor,id);
 };
 try{const result=await runStagingChecks(request,()=>{});assert.equal(result.passed,true);assert.equal(result.providerPaymentsVerified,false);assert.equal(checkoutCalls,0);assert.deepEqual([...values],before);assert.ok([...raw.rows.keys()].every(k=>k.startsWith('stage_0123456789ab_')));const trips=await store.query('trips','status','completed',10);assert.equal(trips.length,1);assert.equal(trips[0].tracking,null);if(payment)for(const persona of ['paid29','paid39'])assert.equal(await store.get('farad_entitlements','owner__'+persona),null);
 }finally{delete global.window;delete global.localStorage;}
});
