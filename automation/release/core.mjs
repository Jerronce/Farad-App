import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
export const ROOT = path.dirname(fileURLToPath(import.meta.url));
export const catalog = JSON.parse(fs.readFileSync(path.join(ROOT,'products.json'),'utf8'));
export const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
export function product(id, repository) {
  const p = catalog.products[id];
  if (!p || repository && p.repository !== repository) throw Error('Unknown product/repository');
  return p;
}
export function safePath(value) {
  return typeof value === 'string' && value.length < 512 && /^\/(?:[A-Za-z0-9_@.-]+\/)*[A-Za-z0-9_@.-]+$/.test(value) &&
    !value.split('/').some(x => x === '..' || x === '.' || x.startsWith('.') && x !== '.well-known') &&
    !/\.(?:env|map|pem|p8|p12|key|jks|keystore|mobileprovision)(?:$|\.)/i.test(value);
}
export function scan(bytes, name) {
  if (!safePath('/'+name) || /(?:^|\/)(?:node_modules|server|api|functions|sandbox-preview)\//.test(name)) throw Error('Unsafe public file');
  if (/-----BEGIN (?:RSA |EC |ENCRYPTED )?PRIVATE KEY-----|FLWSECK(?:_TEST)?[-_][A-Za-z0-9_-]{16,}|gsk_[A-Za-z0-9]{25,}|sbp_[A-Za-z0-9]{20,}|"type"\s*:\s*"service_account"/.test(bytes.toString())) throw Error('Private credential in public asset');
}
export function plan(id, repository, files, runNumber=1) {
  const p = product(id, repository);
  if (!Array.isArray(files) || files.some(f => typeof f !== 'string' || f.startsWith('/') || f.split('/').some(part=>part==='..'||part==='.') || /[\r\n\0]/.test(f))) throw Error('Invalid diff');
  const match = prefixes => files.some(f => prefixes.some(prefix => f === prefix || f.startsWith(prefix)));
  const web = match(p.webPaths) || files.some(f => f.startsWith('automation/release/browser/'));
  const nativeFiles = files.filter(f => p.nativePaths.some(prefix => f === prefix || f.startsWith(prefix)));
  const nativeChanged = nativeFiles.length > 0;
  // Only exact Quest-specific generator/privacy/intent files may narrow Farad's
  // native matrix. Shared, mixed, unknown and prefix-lookalike files always keep
  // the full existing matrix; nothing accepts an arbitrary caller platform.
  const questOnly = id === 'farad' && nativeChanged && p.nativePlatforms.includes('quest') &&
    Array.isArray(p.questOnlyPaths) && nativeFiles.every(f => p.questOnlyPaths.includes(f));
  const build = 10000 + Number(runNumber);
  if (!Number.isSafeInteger(build) || build < 10001 || build >= 2000000000) throw Error('Invalid build counter');
  const parts=p.version.split('.').map(Number);
  const version=`${parts[0]}.${parts[1]}.${parts[2]+Number(runNumber)}`;
  return { product:id, repository:p.repository, web, nativeChanged, native: nativeChanged && p.native === 'flutter', nativePlatforms:nativeChanged ? (questOnly ? ['quest'] : p.nativePlatforms) : [], version, build, releaseId:`${id}-${version}-b${build}`, nativeBlocked:nativeChanged && p.native !== 'flutter' };
}
export async function api(url, options={}) {
  const r = await fetch(url,{...options,signal:AbortSignal.timeout(60000),redirect:'error'});
  if (!r.ok) throw Error(`Provider request failed (${r.status})`);
  if (r.status === 204) return {};
  return r.json();
}
export async function github(route, options={}) {
  const token = process.env.GH_TOKEN;
  if (!token) throw Error('GitHub authorization missing');
  return api('https://api.github.com/'+route,{...options,headers:{authorization:`Bearer ${token}`,accept:'application/vnd.github+json','x-github-api-version':'2022-11-28',...options.headers}});
}
export function requireGate(environment, action, repository) {
  if (!environment || environment.can_admins_bypass !== false) throw Error('Environment must forbid bypass');
  const rule=environment.protection_rules?.find(r=>r.type==='required_reviewers');
  if (rule?.reviewers?.length!==1 || rule.reviewers[0].type!=='User' || rule.reviewers[0].reviewer?.login?.toLowerCase()!=='jerronce') throw Error('The sole required reviewer must be the owner');
  if (!['inspect','preview','live','rollback','meta-draft','play-draft','apple-upload','publish-download'].includes(action)) throw Error('Unsupported release action');
  if (!Object.values(catalog.products).some(p=>p.repository===repository)) throw Error('Unknown caller');
}
export async function guard(id, action, controlRef) {
  const p = product(id, process.env.GITHUB_REPOSITORY);
  if (!/^[a-f0-9]{40}$/.test(controlRef) || controlRef !== process.env.PRAE_CONTROL_SHA) throw Error('Control commit is not activated');
  const info=await github(`repos/${p.repository}`);
  if (info.private || info.owner?.login!=='Jerronce') throw Error('Only existing public repositories/free standard runners are allowed');
  const envName=`${id}-production`;
  const environment=await github(`repos/${p.repository}/environments/${envName}`);
  requireGate(environment,action,p.repository);
  return p;
}
export function assertBundle(bundle, id, sourceSha) {
  const p=product(id);
  if (bundle.product!==id || bundle.repository!==p.repository || bundle.sourceSha!==sourceSha || !/^[a-f0-9]{40}$/.test(sourceSha) || !/^[a-z]+-[\d.]+-b\d+$/.test(bundle.releaseId)) throw Error('Artifact provenance mismatch');
  if (!Array.isArray(bundle.files) || !bundle.files.length || bundle.files.length>5000) throw Error('Invalid bundle');
  const seen=new Set();
  for(const f of bundle.files){
    if(!safePath(f.path)||seen.has(f.path)||!/^[a-f0-9]{64}$/.test(f.sha256)||!/^[a-f0-9]{64}$/.test(f.hostingHash)||!Number.isSafeInteger(f.bytes)||f.bytes<1)throw Error('Invalid artifact file');
    if(p.protectedFiles.includes(f.path))throw Error('Protected live file overwrite');
    seen.add(f.path);
  }
  if(!seen.has('/index.html'))throw Error('Missing public entry point');
  return p;
}
