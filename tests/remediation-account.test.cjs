const test=require('node:test'),assert=require('node:assert/strict');
const {createAccountDeletion}=require('../functions/logistics/account-deletion.cjs');
const {guardNewBookings}=require('../workers/operations.cjs');
const {createHandler}=require('../functions/logistics/http.cjs');
const time=1800000000000,actor={uid:'sample-owner'},body={scope:'farad',confirmation:'DELETE FARAD'};
function fixture(){const rows=new Map();return {rows,get:async(t,k)=>rows.get(t+'/'+k)||null,run:async fn=>fn({get:async(t,k)=>rows.get(t+'/'+k)||null,set:(t,k,v)=>rows.set(t+'/'+k,structuredClone(v))})};}
test('deletion intake is fresh-login, self-only, idempotent and never claims erased data',async()=>{
 const store=fixture(),api=createAccountDeletion({store,now:()=>time});
 for(const stamp of [undefined,0,time/1000-301,time/1000+31,'1800000000'])await assert.rejects(api.request(actor,body,stamp),{code:'RECENT_LOGIN_REQUIRED'});
 await assert.rejects(api.request(actor,{...body,uid:'another-person'},time/1000),{code:'DELETION_CONFIRMATION_REQUIRED'});
 await assert.rejects(api.request(actor,{...body,scope:'all'},time/1000));
 const first=await api.request(actor,body,time/1000),again=await api.request(actor,body,time/1000);
 assert.deepEqual(first,again);assert.equal(store.rows.size,1);assert.equal(first.completed,false);assert.equal(first.sharedSignInPreserved,true);
 assert.equal((await api.status({uid:'another-person'})).status,'not_requested');
 assert.deepEqual([...store.rows.keys()],['farad_deletion_requests/sample-owner']);
});
test('HTTP binds deletion to verified token uid and authentication time, never request claims',async()=>{
 const store=fixture(),api=createAccountDeletion({store,now:()=>time}),service={rate:async()=>{},accountDeletion:api};
 async function call(token,requestBody){const res={headers:{},setHeader(k,v){this.headers[k]=v;},status(v){this.code=v;return this;},json(v){this.body=v;},end(){}};
 await createHandler({service,verifyIdToken:async()=>({uid:'sample-owner',auth_time:time/1000})})({method:'POST',path:'/account/deletion',headers:{'content-type':'application/json',...(token?{authorization:'Bearer fixture'}:{})},body:requestBody},res);return res;}
 assert.equal((await call(false,body)).code,401);assert.equal((await call(true,{...body,auth_time:time/1000})).code,400);
 assert.equal((await call(true,body)).body.status,'pending_review');assert.equal(store.rows.size,1);
});
test('new live bookings require both operational gates; old record readers stay unchanged',async()=>{
 let called=0;const list=async()=>['existing-record'];
 for(const env of [{},{FARAD_REAL_DISPATCH_ENABLED:'true'},{FARAD_OPERATIONAL_REVIEW_CONFIRMED:'true'}]){const s=guardNewBookings({book:async()=>called++,list},env);await assert.rejects(s.book(),{code:'REAL_DISPATCH_DISABLED'});assert.deepEqual(await s.list(),['existing-record']);}
 assert.equal(called,0);
 await guardNewBookings({book:async()=>called++},{FARAD_REAL_DISPATCH_ENABLED:'true',FARAD_OPERATIONAL_REVIEW_CONFIRMED:'true'}).book();assert.equal(called,1);
 await guardNewBookings({book:async()=>called++},{},true).book();assert.equal(called,2);
});
