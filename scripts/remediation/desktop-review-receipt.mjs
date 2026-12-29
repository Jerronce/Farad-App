import fs from 'node:fs';import path from 'node:path';import crypto from 'node:crypto';
const out='remediation-output',platform=process.argv[2];
if(!fs.existsSync(out))process.exit(0);
const files=fs.readdirSync(out).filter(x=>/\.(msix|zip)$/.test(x)).map(file=>{const bytes=fs.readFileSync(path.join(out,file));return{file,bytes:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex')}});
fs.writeFileSync(path.join(out,'desktop-candidate-receipt.json'),JSON.stringify({platform,source:process.env.GITHUB_SHA,version:'2.2.5',build:27,files,scope:'Native offline planner with external canonical HTTPS account link',nativeAuth:false,storeReady:false,notarizationVerified:false,trustedPublisherSigned:false,physicalDeviceTested:false,publicRelease:false},null,2));
