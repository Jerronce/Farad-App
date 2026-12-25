import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {ROOT,product,sha,guard,api,github} from './core.mjs';
export function storeGate(id,destination,manifest,readiness){
  const p=product(id);
  if(!['meta-draft','play-draft','apple-upload','publish-download'].includes(destination))throw Error('Unsupported distribution target');
  if(!readiness[id]||Object.values(readiness[id]).some(v=>v!==true))throw Error('Store safety/eligibility gates remain unresolved');
  if(manifest.product!==id||manifest.repository!==p.repository||!Array.isArray(manifest.files)||!manifest.files.length)throw Error('Wrong native artifact');
  return p;
}
export async function playUpload(p,file,version){
  let c;try{c=JSON.parse(process.env.GOOGLE_PLAY_SERVICE_ACCOUNT||'');}catch{throw Error('Play publisher credential missing');}
  if(c.token_uri!=='https://oauth2.googleapis.com/token'||c.type!=='service_account')throw Error('Invalid publisher credential');
  const now=Math.floor(Date.now()/1000),enc=o=>Buffer.from(JSON.stringify(o)).toString('base64url'),body=enc({alg:'RS256',typ:'JWT'})+'.'+enc({iss:c.client_email,scope:'https://www.googleapis.com/auth/androidpublisher',aud:c.token_uri,iat:now,exp:now+1800});
  const assertion=body+'.'+crypto.sign('RSA-SHA256',Buffer.from(body),c.private_key).toString('base64url');
  const auth=await api(c.token_uri,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion})});
  const headers={authorization:'Bearer '+auth.access_token,'content-type':'application/json'},base=`https://androidpublisher.googleapis.com/androidpublisher/v3/applications/${p.packageId}/edits`;
  const edit=await api(base,{method:'POST',headers,body:'{}'});
  const uploaded=await api(`https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/${p.packageId}/edits/${edit.id}/bundles?uploadType=media`,{method:'POST',headers:{...headers,'content-type':'application/octet-stream'},body:fs.readFileSync(file)});
  if(!uploaded.versionCode)throw Error('Play did not return a bundle version');
  await api(`${base}/${edit.id}/tracks/internal`,{method:'PUT',headers,body:JSON.stringify({track:'internal',releases:[{name:version,versionCodes:[String(uploaded.versionCode)],status:'draft'}]})});
  await api(`${base}/${edit.id}:validate`,{method:'POST',headers});
  await api(`${base}/${edit.id}:commit?changesNotSentForReview=true`,{method:'POST',headers});
  return {target:'play',versionCode:uploaded.versionCode,track:'internal',status:'draft',submittedForReview:false};
}
export async function upload(id,destination,controlRef,runId,dir){
  await guard(id,destination,controlRef);
  const manifest=JSON.parse(fs.readFileSync(path.join(dir,'native.json'),'utf8')),readiness=JSON.parse(fs.readFileSync(path.join(ROOT,'store-readiness.json'),'utf8')),p=storeGate(id,destination,manifest,readiness);
  const run=await github(`repos/${p.repository}/actions/runs/${runId}`);
  if(run.event!=='push'||run.conclusion!=='success'||run.head_branch!==p.branch||run.head_sha!==manifest.sourceSha||run.path!=='.github/workflows/prae-ci.yml'||run.head_repository?.full_name!==p.repository)throw Error('Untrusted native build');
  const kind={'meta-draft':'quest','play-draft':'android-aab','apple-upload':'ios-ipa'}[destination];
  if(destination==='publish-download')throw Error('Public binary publication requires the separate reviewed release workflow; no implicit publish');
  const entry=manifest.files.find(f=>f.kind===kind&&f.signed===true);if(!entry||path.basename(entry.file)!==entry.file)throw Error('A signed matching native binary is required');
  const file=path.join(dir,entry.file);if(sha(fs.readFileSync(file))!==entry.sha256||fs.statSync(file).size!==entry.bytes||entry.packageId!==(destination==='meta-draft'?p.questPackageId:p.packageId))throw Error('Native binary receipt mismatch');
  let receipt;
  if(destination==='play-draft')receipt=await playUpload(p,file,manifest.version);
  else if(destination==='meta-draft'){
    if(!/^\d+$/.test(process.env.META_APP_ID||'')||!process.env.META_APP_SECRET)throw Error('Existing Meta app credentials missing');
    const url=new URL(process.env.OVR_PLATFORM_UTILITY_URL||'');
    if(url.protocol!=='https:'||!['developers.meta.com','www.oculus.com','securecdn.oculus.com'].includes(url.hostname)||!/^[a-f0-9]{64}$/.test(process.env.OVR_PLATFORM_UTILITY_SHA256||''))throw Error('Official pinned OVR Utility URL/hash required');
    const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(120000)});if(!response.ok)throw Error('OVR download failed');const bytes=Buffer.from(await response.arrayBuffer());
    if(sha(bytes)!==process.env.OVR_PLATFORM_UTILITY_SHA256)throw Error('OVR Utility checksum mismatch');
    const binary=path.join(os.tmpdir(),'prae-ovr-platform-util'+(process.platform==='win32'?'.exe':''));fs.writeFileSync(binary,bytes,{mode:0o700});
    // No age/legal attestation or public STORE channel is selected here. Upload remains draft.
    try{execFileSync(binary,['upload-quest-build','--app-id',process.env.META_APP_ID,'--app-secret',process.env.META_APP_SECRET,'--apk',file,'--channel','ALPHA','--draft','--disable-progress-bar'],{stdio:'pipe',maxBuffer:8*1024*1024});}catch{throw Error('OVR draft upload failed; private provider output withheld');}
    receipt={target:'meta',channel:'ALPHA',draft:true,published:false};
  }else{
    if(process.platform!=='darwin'||!/^[A-Za-z0-9]+$/.test(process.env.APPLE_API_KEY_ID||'')||!process.env.APPLE_API_ISSUER_ID||!process.env.APPLE_API_PRIVATE_KEY)throw Error('Apple upload prerequisites missing');
    const folder=path.join(os.homedir(),'.appstoreconnect/private_keys');fs.mkdirSync(folder,{recursive:true,mode:0o700});const key=path.join(folder,'AuthKey_'+process.env.APPLE_API_KEY_ID+'.p8');fs.writeFileSync(key,process.env.APPLE_API_PRIVATE_KEY,{mode:0o600});
    try{execFileSync('xcrun',['iTMSTransporter','-m','upload','-assetFile',file,'-apiKey',process.env.APPLE_API_KEY_ID,'-apiIssuer',process.env.APPLE_API_ISSUER_ID],{stdio:'pipe',maxBuffer:8*1024*1024});}catch{throw Error('Apple upload failed; private provider output withheld');}finally{fs.rmSync(key,{force:true});}
    receipt={target:'apple',uploaded:true,reviewSubmitted:false,testFlightDistributed:false};
  }
  fs.mkdirSync('receipts',{recursive:true});fs.writeFileSync('receipts/store.json',JSON.stringify({...receipt,product:id,sourceSha:manifest.sourceSha},null,2));
}
if(process.argv[1]&&path.resolve(process.argv[1])===new URL(import.meta.url).pathname.replace(/^\/(?=[A-Za-z]:)/,''))await upload(...process.argv.slice(2));
