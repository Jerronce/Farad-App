// Candidate upload only. This never replaces Farad Hosting or creates credentials.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const upload=process.argv.includes('--upload-candidate');
const env={...process.env};const config=JSON.parse(await fs.readFile(path.join(root,'wrangler.json'),'utf8'));env.CLOUDFLARE_ACCOUNT_ID ||= config.account_id;
const required=['CLOUDFLARE_API_TOKEN','CLOUDFLARE_ACCOUNT_ID','FARAD_FIREBASE_SERVICE_ACCOUNT_JSON','PRAEHIRE_FIREBASE_SERVICE_ACCOUNT_JSON','FLUTTERWAVE_SECRET_KEY','FLUTTERWAVE_WEBHOOK_SECRET'];
const missing=required.filter(name=>!env[name]);
const scriptName='farad-api-candidate';
const bundle=await fs.readFile(path.join(root,'worker-dist/worker.mjs'));
const digest=createHash('sha256').update(bundle).digest('hex');
const overview={mode:upload?'isolated-sandbox-candidate':'configuration-check',scriptName,bundleBytes:bundle.length,sha256:digest,missing,productionHostingChanged:false};
function fail(message){throw Error(message);}
async function api(account,suffix,options={}){const response=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/workers/'+suffix,{...options,headers:{Authorization:'Bearer '+env.CLOUDFLARE_API_TOKEN,...options.headers},signal:AbortSignal.timeout(30000)});let data;try{data=await response.json();}catch{fail('Cloudflare returned an unreadable response (HTTP '+response.status+').');}if(!response.ok||data.success===false)fail('Cloudflare request failed (HTTP '+response.status+'). No raw provider response is logged.');return data.result;}
try{
 if(!upload){console.log(JSON.stringify({...overview,status:missing.length?'BLOCKED':'CONFIGURATION_PRESENT_NOT_VALIDATED'},null,2));if(missing.length)process.exitCode=2;}
 else{
  if(env.FARAD_CANDIDATE_UPLOAD_APPROVED!=='true')fail('Isolated candidate publication requires separate explicit approval. No Cloudflare request was made.');
  if(env.FARAD_PAYMENT_POLICY_CONFIRMED!=='true')fail('Payment-data eligibility is unresolved. Obtain provider confirmation or use an independently verified permitted data path before uploading payment credentials.');
  if(missing.length)fail('Required server configuration is missing: '+missing.join(', '));
  if(env.FARAD_CONFIRMED_WORKERS_PLAN!=='free')fail('Verify Workers Free in the authenticated dashboard first, then set FARAD_CONFIRMED_WORKERS_PLAN=free. This is operator attestation, not automatic billing verification.');
  if(!/^[a-f0-9]{32}$/.test(env.CLOUDFLARE_ACCOUNT_ID))fail('Invalid Cloudflare account identifier.');
  if(!/^FLWSECK_TEST-/.test(env.FLUTTERWAVE_SECRET_KEY))fail('The candidate requires a dedicated Flutterwave TEST key. Existing live subscriptions must remain unchanged.');
  for(const [name,project] of [['FARAD_FIREBASE_SERVICE_ACCOUNT_JSON',env.FARAD_FIREBASE_PROJECT_ID||'farad-5bc61'],['PRAEHIRE_FIREBASE_SERVICE_ACCOUNT_JSON',env.PRAEHIRE_FIREBASE_PROJECT_ID||'praehire-ai']]){let value;try{value=JSON.parse(env[name]);}catch{fail(name+' must contain valid server JSON.');}if(value.project_id!==project||!value.client_email||!value.private_key)fail(name+' does not match the reviewed backend project.');}
  const account=env.CLOUDFLARE_ACCOUNT_ID;
  const list=await api(account,'scripts');if(!Array.isArray(list))fail('Cannot verify existing Worker scripts.');
  if(list.some(item=>item.id===scriptName))fail('The candidate already exists. Review its deployed version before updating it; this helper refuses to overwrite it.');
  const vars={FARAD_FIREBASE_PROJECT_ID:env.FARAD_FIREBASE_PROJECT_ID||'farad-5bc61',PRAEHIRE_FIREBASE_PROJECT_ID:env.PRAEHIRE_FIREBASE_PROJECT_ID||'praehire-ai',FARAD_AI_ENABLED:'false',FARAD_NOMINATIM_ENABLED:'false',FARAD_INFRA_TIER:'free',FARAD_PAYMENT_POLICY_CONFIRMED:'true',FARAD_RELEASE_ID:digest};
  const bindings=Object.entries(vars).map(([name,text])=>({name,text,type:'plain_text'}));
  for(const name of required.filter(name=>!name.startsWith('CLOUDFLARE_')))bindings.push({name,text:env[name],type:'secret_text'});
  const metadata={main_module:'worker.mjs',compatibility_date:'2026-12-01',compatibility_flags:['nodejs_compat'],bindings,observability:{enabled:false}};
  const form=new FormData();form.append('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}));form.append('worker.mjs',new Blob([bundle],{type:'application/javascript+module'}),'worker.mjs');
  const deployed=await api(account,'scripts/'+scriptName,{method:'PUT',body:form});
  await api(account,'scripts/'+scriptName+'/subdomain',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({enabled:true,previews_enabled:false})});
  const subdomain=await api(account,'subdomain');if(!/^[a-z0-9-]+$/.test(subdomain.subdomain||''))fail('Cannot verify the candidate subdomain.');
  const url='https://'+scriptName+'.'+subdomain.subdomain+'.workers.dev';const health=await fetch(url+'/api/farad/health',{signal:AbortSignal.timeout(15000)});const body=await health.json();if(!health.ok||body.releaseId!==digest)fail('Candidate version could not be verified. Production has not changed.');
  const denied=await fetch(url+'/api/farad/subscription',{signal:AbortSignal.timeout(15000)});if(denied.status!==401)fail('Candidate authentication boundary failed. Production has not changed.');
  console.log(JSON.stringify({...overview,status:'CANDIDATE_HEALTH_AND_AUTH_VERIFIED',url,version:deployed.deployment_id||deployed.id||null,productionReleaseApproved:false,remaining:['Cloudflare CPU/subrequest limits','Free AI/geocoding binding verification','Sandbox transaction/webhook and replay','Existing subscription compatibility','Full end-to-end staging and final source review']},null,2));
 }
}catch(error){console.error(JSON.stringify({...overview,status:'BLOCKED',reason:error.message},null,2));process.exitCode=1;}
