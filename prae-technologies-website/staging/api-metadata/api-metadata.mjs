// Unmounted, server-only company API metadata stage reader. No API keys or payments.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JWT=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const deny=()=>Error('Company API account metadata unavailable');
const plans=Object.freeze({free:[2000,15],starter:[10000,60],developer:[50000,180],pro:[200000,600],business:[750000,1800]});
const expected=['plan_id','status','requests_used','requests_remaining','monthly_limit','rate_limit_per_minute','expires_at','key_status','test_only'];
export class PgCompanyApiMetadataRepository{
 constructor(db){if(typeof db?.query!=='function')throw deny();this.db=db;}
 async metadata(owner,session){return (await this.db.query('select prae_company_api_read.metadata($1::uuid,$2::uuid) as result',[owner,session])).rows[0]?.result;}
}
export function createCompanyApiMetadataReader({mode,authAdapter,repository,now=Date.now}={}){
 if(mode!=='verified-company-api-metadata-stage'||typeof authAdapter?.verifiedIdentity!=='function'||typeof repository?.metadata!=='function')throw deny();
 return Object.freeze({async metadata(token){try{
  if(typeof token!=='string'||token.length>4096||!JWT.test(token))throw deny();
  const identity=await authAdapter.verifiedIdentity(token);
  if(!UUID.test(identity?.owner??'')||identity.token!==token)throw deny();
  // Decode only after existing server adapter authenticated exact token.
  const claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8'));
  if(claims.sub!==identity.owner||claims.aal!=='aal2'||claims.role!=='authenticated'||claims.aud!=='authenticated'||claims.is_anonymous===true||
   !Number.isFinite(claims.exp)||claims.exp<=Math.floor(now()/1000)||!UUID.test(claims.session_id??''))throw deny();
  // DB verifies active company scope link and enabled operator-reviewed legacy binding.
  // Company API customers do not need and must not acquire company media/operator status.
  const r=await repository.metadata(identity.owner,claims.session_id);
  if(!r||typeof r!=='object'||Array.isArray(r)||Object.keys(r).length!==expected.length||!expected.every(k=>Object.hasOwn(r,k))||!Object.hasOwn(plans,r.plan_id)||r.test_only!==true)throw deny();
  const [limit,rate]=plans[r.plan_id];
  if(r.monthly_limit!==limit||r.rate_limit_per_minute!==rate||!Number.isSafeInteger(r.requests_used)||r.requests_used<0||
   r.requests_remaining!==Math.max(0,limit-r.requests_used)||!['active','expired'].includes(r.status)||!['active','revoked','not-issued'].includes(r.key_status)||
   (r.expires_at!==null&&(!Number.isSafeInteger(r.expires_at)||r.expires_at<0)))throw deny();
  if((r.plan_id==='free'&&r.status!=='active')||(r.plan_id!=='free'&&(r.expires_at===null||r.status!==(r.expires_at<=now()?'expired':'active'))))throw deny();
  return Object.freeze({...r});
 }catch{throw deny();}}});
}
