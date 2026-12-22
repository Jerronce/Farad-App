import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {api,product,safePath,sha,scan,assertBundle} from './core.mjs';
const BASE='https://firebasehosting.googleapis.com/v1beta1/';
export function mergeOverlay(snapshot,bundle,id){
  const p=assertBundle(bundle,id,bundle.sourceSha);
  if(snapshot.project!==p.project||snapshot.site!==p.site||!new RegExp(`^sites/${p.site}/versions/[A-Za-z0-9_-]+$`).test(snapshot.version?.name)||snapshot.version.status!=='FINALIZED'||!snapshot.version.config||snapshot.channel.release?.version?.name!==snapshot.version.name)throw Error('Wrong live Hosting snapshot');
  const files={};
  for(const [i,page]of snapshot.pages.entries()){
    if(!Array.isArray(page.files)||Boolean(page.nextPageToken)!==(i<snapshot.pages.length-1))throw Error('Incomplete live file pages');
    for(const f of page.files){if(!safePath(f.path)||f.status!=='ACTIVE'||!/^[a-f0-9]{64}$/.test(f.hash)||Object.hasOwn(files,f.path))throw Error('Invalid live file');files[f.path]=f.hash;}
  }
  if(Object.keys(files).length!==Number(snapshot.version.fileCount)||!files['/index.html'])throw Error('Incomplete live inventory');
  const before={...files};
  for(const f of bundle.files)files[f.path]=f.hostingHash;
  for(const name of p.protectedFiles)if(before[name]!==files[name])throw Error('Protected account file changed');
  const config=structuredClone(snapshot.version.config);
  // The existing PraeHire site has no custom headers block. Preserve that legacy
  // configuration; add only the three new update-asset rules. Other sites must
  // retain their established headers instead of silently losing them.
  if(config.headers===undefined && id==='praehire' && config.cleanUrls===true && Array.isArray(config.rewrites))config.headers=[];
  if(!Array.isArray(config.headers))throw Error('Serving security headers missing');
  for(const name of ['/prae-sw.js','/prae-update.js','/release.json'])config.headers.push({glob:name,headers:{'Cache-Control':'no-cache, no-store, must-revalidate','X-Content-Type-Options':'nosniff'}});
  return {files,config,rollbackVersion:snapshot.version.name};
}
export async function googleToken(){
  if(process.env.FIREBASE_WORKLOAD_IDENTITY_PROVIDER){
    const provider=process.env.FIREBASE_WORKLOAD_IDENTITY_PROVIDER;
    if(!/^projects\/\d+\/locations\/global\/workloadIdentityPools\/prae-github-releases\/providers\/github$/.test(provider)||!process.env.ACTIONS_ID_TOKEN_REQUEST_URL||!process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN)throw Error('Invalid GitHub federated identity context');
    const request=new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL);if(request.protocol!=='https:'||!request.hostname.endsWith('.actions.githubusercontent.com'))throw Error('Unexpected GitHub identity issuer');
    request.searchParams.set('audience','https://iam.googleapis.com/'+provider);
    const jwt=await api(request,{headers:{authorization:'Bearer '+process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}});
    const serviceAccount=process.env.FIREBASE_DEPLOY_SERVICE_ACCOUNT;
    if(!/^prae-hosting-ci@(farad-5bc61|praehire-ai|mexty101)\.iam\.gserviceaccount\.com$/.test(serviceAccount||''))throw Error('Approved keyless Hosting-only service account missing');
    const result=await api('https://sts.googleapis.com/v1/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({audience:'//iam.googleapis.com/'+provider,grant_type:'urn:ietf:params:oauth:grant-type:token-exchange',requested_token_type:'urn:ietf:params:oauth:token-type:access_token',scope:'https://www.googleapis.com/auth/cloud-platform',subject_token_type:'urn:ietf:params:oauth:token-type:jwt',subject_token:jwt.value})});
    if(!result.access_token)throw Error('Federated Hosting authentication failed');
    const delegated=await api('https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/'+serviceAccount+':generateAccessToken',{method:'POST',headers:{authorization:'Bearer '+result.access_token,'content-type':'application/json'},body:JSON.stringify({scope:['https://www.googleapis.com/auth/firebase.hosting'],lifetime:'1800s'})});
    if(!delegated.accessToken)throw Error('Short-lived Hosting delegation failed');return delegated.accessToken;
  }
  let c;try{c=JSON.parse(process.env.FIREBASE_HOSTING_SERVICE_ACCOUNT||'');}catch{throw Error('Hosting credential not configured');}
  if(c.type!=='service_account'||!c.client_email||!c.private_key||c.token_uri!=='https://oauth2.googleapis.com/token')throw Error('Invalid Hosting credential');
  const now=Math.floor(Date.now()/1000),enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
  const body=enc({alg:'RS256',typ:'JWT'})+'.'+enc({iss:c.client_email,scope:'https://www.googleapis.com/auth/firebase.hosting',aud:c.token_uri,iat:now,exp:now+1800});
  const assertion=body+'.'+crypto.sign('RSA-SHA256',Buffer.from(body),c.private_key).toString('base64url');
  const r=await api(c.token_uri,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion})});
  if(!r.access_token)throw Error('Hosting authentication failed');return r.access_token;
}
export function hostingClient(token){return async(route,options={})=>api(BASE+route,{...options,headers:{authorization:'Bearer '+token,'content-type':'application/json',...options.headers}});}
export async function snapshot(id,call){
  const p=product(id),site=await call(`projects/${p.project}/sites/${p.site}`),channel=await call(`sites/${p.site}/channels/live`);
  if(!site.name?.endsWith('/sites/'+p.site)||site.defaultUrl!==`https://${p.site}.web.app`)throw Error('Firebase project/site mapping mismatch');
  const name=channel.release?.version?.name;if(!new RegExp(`^sites/${p.site}/versions/[A-Za-z0-9_-]+$`).test(name||''))throw Error('Invalid live version');
  const version=await call(name),pages=[];let next='';
  do{const page=await call(name+'/files?pageSize=1000'+(next?'&pageToken='+encodeURIComponent(next):''));pages.push(page);next=page.nextPageToken||'';if(pages.length>50)throw Error('Unexpected Hosting size');}while(next);
  return {project:p.project,site:p.site,version,channel,pages};
}
export async function release(id,dir,sourceSha,action,call,token,options={}){
  const p=product(id),bundle=JSON.parse(fs.readFileSync(path.join(dir,'bundle.json'),'utf8'));
  assertBundle(bundle,id,sourceSha);
  const old=await snapshot(id,call),plan=mergeOverlay(old,bundle,id);
  fs.mkdirSync('receipts',{recursive:true});fs.writeFileSync('receipts/rollback.json',JSON.stringify(old,null,2));
  for(const f of bundle.files){const gz=fs.readFileSync(path.join(dir,'files',f.hostingHash+'.gz')),bytes=gunzipSync(gz);if(sha(gz)!==f.hostingHash||sha(bytes)!==f.sha256||bytes.length!==f.bytes)throw Error('Artifact content mismatch');scan(bytes,f.path.slice(1));}
  const v=await call(`sites/${p.site}/versions`,{method:'POST',body:JSON.stringify({config:plan.config,labels:{'prae-source':sourceSha,'prae-release':bundle.releaseId}})});
  if(!new RegExp(`^sites/${p.site}/versions/[A-Za-z0-9_-]+$`).test(v.name||''))throw Error('Invalid provider version');
  const populated=await call(v.name+':populateFiles',{method:'POST',body:JSON.stringify({files:plan.files})});
  for(const hash of populated.uploadRequiredHashes||[]){
    if(!bundle.files.some(f=>f.hostingHash===hash))throw Error('Provider requested unavailable preserved content');
    const url=new URL(populated.uploadUrl+'/'+hash);if(url.protocol!=='https:'||url.hostname!=='upload-firebasehosting.googleapis.com')throw Error('Unexpected upload destination');
    const r=await fetch(url,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/octet-stream'},body:fs.readFileSync(path.join(dir,'files',hash+'.gz')),redirect:'error',signal:AbortSignal.timeout(120000)});if(!r.ok)throw Error('Hosting upload failed');
  }
  await call(v.name+'?updateMask=status',{method:'PATCH',body:JSON.stringify({status:'FINALIZED'})});
  // Refuse to overwrite another release that happened during this job.
  if((await call(`sites/${p.site}/channels/live`)).release?.version?.name!==old.version.name)throw Error('Live site changed; rebuild/review the overlay');
  let channel='live';
  if(action==='preview'){
    channel='prae-'+sourceSha.slice(0,12);
    try{await call(`sites/${p.site}/channels/${channel}`);}catch{await call(`sites/${p.site}/channels?channelId=${channel}`,{method:'POST',body:JSON.stringify({ttl:'86400s'})});}
  }
  const receipt=await call(`sites/${p.site}/channels/${channel}/releases?versionName=${encodeURIComponent(v.name)}`,{method:'POST',body:JSON.stringify({message:bundle.releaseId+' '+sourceSha})});
  let verified=false;
  try{
    const ch=await call(`sites/${p.site}/channels/${channel}`);const origin=channel==='live'?p.origin:ch.url;
    if(!origin?.startsWith('https://'))throw Error('Preview URL unavailable');
    for(const pathname of ['/index.html','/prae-sw.js','/prae-update.js','/release.json']){
      const f=bundle.files.find(f=>f.path===pathname);if(!f)throw Error('Missing update asset');
      const verificationPath=pathname==='/index.html'&&plan.config.cleanUrls===true?'/':pathname;
      let matched=false,lastStatus='network';
      // New preview hostnames may initially serve Firebase's 404 while their
      // channel propagates. Keep the content check strict but allow up to 57s
      // between preview attempts; existing production hosts retain 8 attempts.
      const attempts=action==='preview'?20:8,delay=action==='preview'?3000:1500;
      for(let attempt=0;attempt<attempts;attempt++){
        try{const r=await fetch(origin+verificationPath,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});lastStatus=r.status;matched=r.ok&&sha(Buffer.from(await r.arrayBuffer()))===f.sha256;}catch{lastStatus='network';}
        if(matched)break;
        if(attempt<attempts-1)await (options.pause||((ms)=>new Promise(resolve=>setTimeout(resolve,ms))))(delay);
      }
      if(!matched)throw Error('Static verification failed after bounded retry: '+pathname+' status '+lastStatus);
    }
    verified=true;
  }catch(error){
    if(channel==='live'&&(await call(`sites/${p.site}/channels/live`)).release?.version?.name===v.name)await call(`sites/${p.site}/channels/live/releases?versionName=${encodeURIComponent(old.version.name)}`,{method:'POST',body:JSON.stringify({message:'Automatic rollback: failed static verification'})});
    throw error;
  }finally{fs.writeFileSync('receipts/deployment.json',JSON.stringify({product:id,sourceSha,releaseId:bundle.releaseId,version:v.name,rollbackVersion:old.version.name,channel,verified,release:receipt.name},null,2));}
}
export async function rollback(id,fromVersion,toVersion,call){
  const p=product(id),pattern=new RegExp(`^sites/${p.site}/versions/[A-Za-z0-9_-]+$`);
  if(!pattern.test(fromVersion)||!pattern.test(toVersion)||fromVersion===toVersion)throw Error('Exact current and rollback versions required');
  if((await call(`sites/${p.site}/channels/live`)).release?.version?.name!==fromVersion)throw Error('Rollback would overwrite a concurrent release');
  if((await call(toVersion)).status!=='FINALIZED')throw Error('Rollback target is not finalized');
  return call(`sites/${p.site}/channels/live/releases?versionName=${encodeURIComponent(toVersion)}`,{method:'POST',body:JSON.stringify({message:'Owner-approved Hosting rollback'})});
}
