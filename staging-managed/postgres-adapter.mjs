import postgres from 'postgres';
const NAMESPACE='synthetic-farad-v1';
const names=new Set(['users','drivers','trips','farad_audit','farad_rate_limits','farad_quotes','farad_booking_requests','farad_lifetime_usage','farad_monthly_usage','farad_entitlements','farad_credit_wallets','subscriptions']);
const queryFields=new Set(['status','riderUid','driverUid','ownerUid']);
const typedTables=Object.freeze({trips:'trips',farad_quotes:'quotes',farad_booking_requests:'booking_requests',farad_lifetime_usage:'usage_counters',farad_monthly_usage:'usage_counters'});
const typedField=Object.freeze({riderUid:'rider_uid',driverUid:'driver_uid',ownerUid:'owner_uid'});
const protectedRows=new Set(['farad_entitlements','farad_credit_wallets','subscriptions']);
const ID=/^[-_a-zA-Z0-9]{1,160}$/;
const check=(t,k)=>{if(!names.has(t)||!ID.test(k||''))throw Error('Synthetic row scope violation.');};
const readValue=rows=>rows[0]?.payload??null;
const retryable=e=>e?.code==='40001'||e?.code==='40P01';
// No network configuration defaults, public listener, production runtime, or service role secret.
export function createStagePostgresStore({sql,mode='',expectedDatabase=''}={}){
 if(mode!=='synthetic-postgres-staging'||process.env.NODE_ENV==='production'||typeof sql?.begin!=='function'||!/^[-_a-zA-Z0-9]{1,63}$/.test(expectedDatabase))throw Error('Staging SQL store disabled.');
 async function transact(fn){
  for(let i=0;;i++)try{
   return await sql.begin('isolation level serializable',async tx=>{
    // Only a deliberately configured narrow NOLOGIN writer role may run this port.
    await tx`SET LOCAL ROLE farad_stage_writer`;
    await tx`SET LOCAL statement_timeout = '5000ms'`;
    const [state]=await tx`SELECT current_user AS actor,current_database() AS db, r.rolsuper AS superuser,r.rolbypassrls AS bypass FROM pg_roles r WHERE rolname=current_user`;
    if(state?.actor!=='farad_stage_writer'||state.db!==expectedDatabase||state.superuser||state.bypass)throw Error('Unapproved staging database role.');
    return fn(tx);
   });
  }catch(e){if(!retryable(e)||i===3)throw e;await new Promise(r=>setTimeout(r,10*(i+1)));}
 }
 const getRow=async(tx,t,k,lock=false)=>{
  check(t,k);const table=typedTables[t];if(table)return readValue(lock?await tx`SELECT payload FROM farad_stage_typed.${tx(table)} WHERE namespace=${NAMESPACE} AND kind=${t} AND record_id=${k} FOR UPDATE`:await tx`SELECT payload FROM farad_stage_typed.${tx(table)} WHERE namespace=${NAMESPACE} AND kind=${t} AND record_id=${k}`);
  return readValue(lock?await tx`SELECT payload FROM farad_stage.records WHERE namespace=${NAMESPACE} AND kind=${t} AND record_id=${k} FOR UPDATE`:await tx`SELECT payload FROM farad_stage.records WHERE namespace=${NAMESPACE} AND kind=${t} AND record_id=${k}`);
 };
 async function setRow(tx,t,k,v){
  check(t,k);if(protectedRows.has(t))throw Error('Payment and entitlement mutation disabled.');
  const row={...v,id:k};if(Buffer.byteLength(JSON.stringify(row))>65536)throw Error('Stage row exceeds bound.');
  const table=typedTables[t];if(table)await tx`INSERT INTO farad_stage_typed.${tx(table)}(namespace,kind,record_id,payload) VALUES(${NAMESPACE},${t},${k},${tx.json(row)}) ON CONFLICT(namespace,kind,record_id) DO UPDATE SET payload=excluded.payload`;else await tx`INSERT INTO farad_stage.records(namespace,kind,record_id,payload) VALUES(${NAMESPACE},${t},${k},${tx.json(row)}) ON CONFLICT(namespace,kind,record_id) DO UPDATE SET payload=excluded.payload`;
 }
 let fault=null;
 return Object.freeze({stageOnly:true,
  // Seed only designated fixture account/driver rows, never real users or finance records.
  seed(t,k,v){check(t,k);if(!['users','drivers'].includes(t)||!['11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222','33333333-3333-4333-8333-333333333333'].includes(k)||(t==='users'?v.phone!=='SYNTHETIC'||!/^\w+@example\.invalid$/.test(v.email||''):v.contact?.phone!=='SYNTHETIC'))throw Error('Only isolated fixture accounts may seed.');return transact(tx=>setRow(tx,t,k,v));},
  get(t,k){return transact(tx=>getRow(tx,t,k));},
  query(t,f,v,n){if(!names.has(t)||!queryFields.has(f)||typeof v!=='string'||!Number.isSafeInteger(n)||n<0||n>100)throw Error('Stage query scope violation.');const table=typedTables[t];if(table){if(!(t==='trips'&&['riderUid','driverUid'].includes(f)||['farad_lifetime_usage','farad_monthly_usage'].includes(t)&&f==='ownerUid'))throw Error('Typed stage query scope violation.');return transact(async tx=>(await tx`SELECT payload FROM farad_stage_typed.${tx(table)} WHERE namespace=${NAMESPACE} AND kind=${t} AND ${tx(typedField[f])}=${v}::uuid ORDER BY record_id LIMIT ${n}`).map(x=>x.payload));}return transact(async tx=>(await tx`SELECT payload FROM farad_stage.records WHERE namespace=${NAMESPACE} AND kind=${t} AND payload->>(${f}::text)=${v} ORDER BY record_id LIMIT ${n}`).map(x=>x.payload));},
  run(fn){
   return transact(async tx=>{
    let pending=Promise.resolve();
    // The existing logistics core expects synchronous set scheduling and async get.
    const port={get:async(t,k)=>{await pending;return getRow(tx,t,k,!protectedRows.has(t));},set(t,k,v){pending=pending.then(()=>{if(fault===t){fault=null;throw Error('Synthetic transaction fault');}return setRow(tx,t,k,v);});}};
    try{const result=await fn(port);await pending;return structuredClone(result);}catch(e){try{await pending;}catch{}throw e;}
   });
  },
  count(t){if(!names.has(t))throw Error('Stage scope violation.');const table=typedTables[t];return transact(async tx=>Number((table?await tx`SELECT count(*) AS n FROM farad_stage_typed.${tx(table)} WHERE namespace=${NAMESPACE} AND kind=${t}`:await tx`SELECT count(*) AS n FROM farad_stage.records WHERE namespace=${NAMESPACE} AND kind=${t}`)[0].n));},
  failNextWrite(t){if(!names.has(t)||protectedRows.has(t))throw Error('Invalid rehearsal fault.');fault=t;},
  close:()=>sql.end({timeout:5})
 });
}
// Local disposable CI adapter only; no caller-provided URL, cloud credentials or billing.
export function connectLocalStageStore({mode='',database='',password}={}){
 if(mode!=='synthetic-postgres-staging'||database!=='farad_stage_test'||password!=='fixture-local-only')throw Error('Local test database required.');
 const sql=postgres({host:'127.0.0.1',port:5432,database,username:'farad_stage_test_login',password,max:4,ssl:false,idle_timeout:5,connect_timeout:5,onnotice:()=>{}});
 return createStagePostgresStore({sql,mode,expectedDatabase:database});
}
