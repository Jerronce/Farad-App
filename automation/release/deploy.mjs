import fs from 'node:fs';
import {guard,github,product} from './core.mjs';
import {googleToken,hostingClient,release,rollback,snapshot} from './firebase.mjs';
const [id,action,controlRef,runId,dir,fromVersion,toVersion]=process.argv.slice(2);
await guard(id,action,controlRef);
if(!['inspect','preview','live','rollback'].includes(action))throw Error('Not a Hosting action');
const p=product(id);
let sourceSha;
if(!['inspect','rollback'].includes(action)){
  if(!/^\d+$/.test(runId))throw Error('Exact successful CI run required');
  const run=await github(`repos/${p.repository}/actions/runs/${runId}`);
  if(run.conclusion!=='success'||run.event!=='push'||run.head_branch!==p.branch||run.path!=='.github/workflows/prae-ci.yml'||run.head_repository?.full_name!==p.repository)throw Error('Untrusted source build');
  sourceSha=run.head_sha;
  const artifact=JSON.parse(fs.readFileSync(dir+'/bundle.json','utf8'));if(artifact.sourceSha!==sourceSha)throw Error('Source run/artifact mismatch');
}
const token=await googleToken(),call=hostingClient(token);
if(action==='inspect'){
  const s=await snapshot(id,call);fs.mkdirSync('receipts',{recursive:true});fs.writeFileSync('receipts/hosting-auth-check.json',JSON.stringify({product:id,project:p.project,site:p.site,version:s.version.name,readOnly:true,federated:Boolean(process.env.FIREBASE_WORKLOAD_IDENTITY_PROVIDER)},null,2));
}else if(action==='rollback'){
  const result=await rollback(id,fromVersion,toVersion,call);fs.mkdirSync('receipts',{recursive:true});fs.writeFileSync('receipts/rollback-release.json',JSON.stringify({product:id,fromVersion,toVersion,release:result.name},null,2));
}else await release(id,dir,sourceSha,action,call,token);
console.log('Hosting operation completed; see the retained receipt.');
