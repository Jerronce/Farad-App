// Source-backed Farad migration audit only. No DB, secrets, provider or import capability.
export const SOURCE_COMMIT='47cef58454baffde9f4d6ec4e046d213887e3b9f';
export const SOURCE_PROJECT='farad-5bc61';
const base={project:SOURCE_PROJECT,scope:'farad',sourceCommit:SOURCE_COMMIT};
const owner=(collection,field)=>({...base,kind:'user',collections:[collection],ownerSelectors:[{kind:'path',documentIndex:0},{kind:'field',fieldPath:[field]}]});
const service=collections=>({...base,kind:'service',collections});
export function reviewedOwnershipRules(){
 return [
  owner('users','uid'),owner('drivers','uid'),owner('subscriptions','userId'),
  ...[['trips'],['trips','notifications'],['access_approvals'],['farad_audit'],['farad_rate_limits'],['farad_quotes'],['farad_booking_requests'],['farad_lifetime_usage'],['farad_monthly_usage'],['farad_entitlements'],['farad_credit_wallets'],['farad_payment_intents'],['farad_checkout_locks'],['farad_payment_refs'],['farad_payment_transactions'],['farad_geocode_cache'],['farad_provider_limits'],['farad_public_geocoder_quota'],['farad_ai_quotas'],['users','pendingInterviewRoutes'],['interview_routes'],['activation_requests']].map(service)
 ];
}
const idOk=x=>typeof x==='string'&&x.length>0&&x.length<=128&&!/[\x00-\x1f\/]/.test(x);
const uuidOk=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const prefix='projects/'+SOURCE_PROJECT+'/databases/(default)/documents/';
function pathParts(row){
 if(typeof row?.name!=='string'||!row.name.startsWith(prefix))throw Error('FOREIGN_SOURCE');
 const parts=row.name.slice(prefix.length).split('/');
 if(parts.length%2||parts.some(p=>!p))throw Error('INVALID_SOURCE_PATH');
 return parts;
}
// Counts only: in particular no original UID, document name, payment, contact or location data exits.
// Use verified provider/identity links prepared independently; this audit cannot create them.
// Dual-role participants may be identical; do not impose a uniqueness rule absent from source.
export function auditParticipantLinks({accounts,verifiedLinks,documents}){
 if(!Array.isArray(accounts)||!Array.isArray(verifiedLinks)||!Array.isArray(documents))throw Error('INVALID_AUDIT');
 const ids=new Set(accounts.map(a=>a.localId));
 if(ids.size!==accounts.length||[...ids].some(v=>!idOk(v)))throw Error('INVALID_SOURCE_IDENTITY');
 const links=new Map(),targetIds=new Set();
 for(const link of verifiedLinks){
  if(link.sourceProject!==SOURCE_PROJECT||link.scope!=='farad'||link.verified!==true||!ids.has(link.sourceUid)||!uuidOk(link.targetUid)||links.has(link.sourceUid)||targetIds.has(link.targetUid.toLowerCase()))throw Error('INVALID_VERIFIED_LINK');
  links.set(link.sourceUid,link.targetUid.toLowerCase());targetIds.add(link.targetUid.toLowerCase());
 }
 const seen=new Set(),trips=new Map(),notify=[];
 const counts={tripRows:0,notificationRows:0,unverifiedTrip:0,linkedTrip:0,unverifiedNotification:0,linkedNotification:0,ignoredRows:0};
 for(const row of documents){
  const parts=pathParts(row);
  if(seen.has(row.name))throw Error('DUPLICATE_SOURCE_PATH');seen.add(row.name);
  if(parts[0]!=='trips'){counts.ignoredRows++;continue;}
  if(parts.length===2){
   counts.tripRows++;
   const {riderUid,driverUid}=row.fields||{};
   const a=riderUid?.stringValue,b=driverUid?.stringValue;
   const ok=ids.has(a)&&ids.has(b)&&links.has(a)&&links.has(b);
   trips.set(parts[1],ok);
   counts[ok?'linkedTrip':'unverifiedTrip']++;
  }else if(parts.length===4&&parts[2]==='notifications'){counts.notificationRows++;notify.push(parts[1]);}
  else counts.ignoredRows++;
 }
 for(const parent of notify)counts[trips.get(parent)===true?'linkedNotification':'unverifiedNotification']++;
 return {...counts,productionImportAllowed:false,authorizationPolicy:'typed-participant-only',sourceCommit:SOURCE_COMMIT};
}
