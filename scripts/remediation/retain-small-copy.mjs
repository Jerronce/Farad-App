// Compress an already audited APK on the free runner. Never rebuild/re-sign it.
import fs from 'node:fs';import crypto from 'node:crypto';import zlib from 'node:zlib';import {execFileSync} from 'node:child_process';
if(process.env.GITHUB_REPOSITORY!=='Jerronce/Farad-App'||process.env.GITHUB_REF_NAME!=='codex/farad-uptodown-20261223'||process.env.GITHUB_ACTOR!=='Jerronce'||process.env.GITHUB_EVENT_NAME!=='workflow_dispatch')throw Error('Only the owner review-artifact utility is allowed');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=id=>execFileSync('gh',['api','repos/Jerronce/Farad-App/releases/assets/'+id,'-H','Accept: application/octet-stream'],{maxBuffer:64*1024*1024,stdio:['ignore','pipe','pipe']});
const audit=JSON.parse(read(927678961)),name='Farad-2.2.3-Android-arm64.apk',expected='5e646f2f65b83392cba97b4f221a6a51551931c689d3c2b8fa51075b3d961686';
if(!audit.allPassed||audit.source!=='c5dd2a760c4e9f30bf2e83fcd053568b8c8f1320'||!audit.files.some(f=>f.file===name&&f.sha256===expected&&f.originalSignatureVerified===true))throw Error('The actual original-signature audit is required');
const input=read(927678962);if(hash(input)!==expected||input.length!==20542178)throw Error('Original APK bytes changed');
const output=zlib.brotliCompressSync(input,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:11}});
const dir='small-review-copy';fs.mkdirSync(dir,{recursive:true});const file=dir+'/'+name+'.br';fs.writeFileSync(file,output);
if(hash(zlib.brotliDecompressSync(output))!==expected)throw Error('Compressed copy failed round-trip integrity');
const metadata={file:name+'.br',bytes:output.length,sha256:hash(output),apk:{file:name,bytes:input.length,sha256:expected,source:audit.source},apkUnchanged:true,originalSignatureAuditPassed:true,storeReady:false,physicalDeviceTested:false};
fs.writeFileSync(dir+'/arm64-small-copy.json',JSON.stringify(metadata,null,2));
if(output.length>20000000)throw Error('Compressed copy still exceeds the existing download limit; do not fetch locally');
execFileSync('gh',['release','upload','farad-remediation-51320801837',file,dir+'/arm64-small-copy.json','--repo','Jerronce/Farad-App','--clobber'],{stdio:'inherit'});
console.log(JSON.stringify({compressedBytes:output.length,originalApkUnchanged:true,onlyUnpublishedDraftModified:true}));
