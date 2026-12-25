'use strict';
// A new distribution certificate is created only after unsigned builds/tests pass.
// Private signing material is encrypted to the owner's offline recovery recipient.
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),crypto=require('node:crypto');
const output=process.env.FARAD_PACKAGE_OUTPUT,privateDir=path.join(process.env.RUNNER_TEMP,'farad-private-signing');
if(!output||process.env.GITHUB_REPOSITORY!=='Jerronce/Farad-App')throw Error('Unexpected release context');
if(process.env.FARAD_RELEASE_TAG!=='farad-2.2.2-build24'||fs.existsSync('docs/mobile/android-distribution-certificate.json'))throw Error('Initial signing is retired. Reuse the owner-held distribution/upload key for updates; never generate a replacement automatically.');
fs.mkdirSync(output,{recursive:true});fs.mkdirSync(privateDir,{recursive:true,mode:0o700});
function run(cmd,args,env=process.env){const r=cp.spawnSync(cmd,args,{env,encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:8*1024*1024});if(r.status!==0)throw Error('Signing or verification step failed: '+path.basename(cmd));return r.stdout;}
const keyFile=path.join(privateDir,'farad-upload.p12'),alias='farad-upload',password=crypto.randomBytes(36).toString('base64url');
const env={...process.env,FARAD_SIGN_PASSWORD:password};
run('keytool',['-genkeypair','-keystore',keyFile,'-storetype','PKCS12','-storepass:env','FARAD_SIGN_PASSWORD','-keypass:env','FARAD_SIGN_PASSWORD','-alias',alias,'-dname','CN=Prae Autonomous Systems, O=Prae Autonomous Systems, C=NG','-keyalg','RSA','-keysize','3072','-validity','10000','-noprompt'],env);
const certificatePem=run('keytool',['-exportcert','-rfc','-keystore',keyFile,'-storepass:env','FARAD_SIGN_PASSWORD','-alias',alias],env);
const cert=new crypto.X509Certificate(certificatePem);
const certificate={packageId:'com.example.farad',questPackageId:'com.example.farad.xr',version:'2.2.2',build:24,sha1:cert.fingerprint,sha256:cert.fingerprint256,subject:cert.subject,classification:'New distribution/upload certificate; store ownership and device checks remain required'};
fs.writeFileSync(path.join(output,'ANDROID_CERTIFICATE.json'),JSON.stringify(certificate,null,2));
fs.writeFileSync(path.join(output,'android-upload-certificate.pem'),certificatePem);
const recipient=fs.readFileSync('docs/mobile/release-recovery-recipient.pem');
const envelopeKey=crypto.randomBytes(32),iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',envelopeKey,iv);
const payload=Buffer.from(JSON.stringify({keystore:fs.readFileSync(keyFile).toString('base64'),storeType:'PKCS12',alias,password,certificate}));
const ciphertext=Buffer.concat([cipher.update(payload),cipher.final()]);
const wrapped=crypto.publicEncrypt({key:recipient,padding:crypto.constants.RSA_PKCS1_OAEP_PADDING,oaepHash:'sha256'},envelopeKey);
fs.writeFileSync(path.join(output,'ANDROID_SIGNING_RECOVERY.enc.json'),JSON.stringify({version:1,algorithm:'RSA-OAEP-256+A256GCM',wrappedKey:wrapped.toString('base64'),iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),ciphertext:ciphertext.toString('base64')}));
// Save encrypted recovery before publishing binaries; never log plaintext keys/passwords.
run('gh',['release','upload',process.env.FARAD_RELEASE_TAG,path.join(output,'ANDROID_SIGNING_RECOVERY.enc.json'),path.join(output,'ANDROID_CERTIFICATE.json'),path.join(output,'android-upload-certificate.pem'),'--repo','Jerronce/Farad-App']);
const tools=fs.readdirSync(path.join(process.env.ANDROID_HOME,'build-tools')).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
const toolRoot=path.join(process.env.ANDROID_HOME,'build-tools',tools.at(-1));
const signer=path.join(toolRoot,'apksigner'),aligner=path.join(toolRoot,'zipalign');
const inputs=[['build/app/outputs/flutter-apk/app-arm64-v8a-release.apk','Farad-2.2.2-build24-Android-arm64.apk'],['build/app/outputs/flutter-apk/app-armeabi-v7a-release.apk','Farad-2.2.2-build24-Android-armv7.apk']];
const quest=path.join(process.env.RUNNER_TEMP,'farad-quest','app','build','outputs','apk','release','app-release-unsigned.apk');
if(fs.existsSync(quest))inputs.push([quest,'Farad-2.2.2-build24-Quest-EXPERIMENTAL.apk']);
try{
  for(const [source,name]of inputs){run(aligner,['-c','4',source]);const file=path.join(output,name);run(signer,['sign','--ks',keyFile,'--ks-key-alias',alias,'--ks-pass','env:FARAD_SIGN_PASSWORD','--key-pass','env:FARAD_SIGN_PASSWORD','--out',file,source],env);const proof=run(signer,['verify','--verbose','--print-certs',file]);if(!proof.toLowerCase().includes(cert.fingerprint256.replaceAll(':','').toLowerCase()))throw Error('Signing certificate mismatch');fs.writeFileSync(file+'.certificate.txt',proof);}
  const aab=path.join(output,'Farad-2.2.2-build24-GooglePlay.aab');
  run('jarsigner',['-keystore',keyFile,'-storepass:env','FARAD_SIGN_PASSWORD','-keypass:env','FARAD_SIGN_PASSWORD','-sigalg','SHA256withRSA','-digestalg','SHA-256','-signedjar',aab,'build/app/outputs/bundle/release/app-release.aab',alias],env);
  const verification=run('jarsigner',['-verify',aab]);if(!verification.includes('jar verified.'))throw Error('AAB signature did not verify');fs.writeFileSync(aab+'.verification.txt',verification);
  const files=fs.readdirSync(output).filter(name=>/\.(apk|aab)$/.test(name)).map(name=>({file:name,bytes:fs.statSync(path.join(output,name)).size,sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(output,name))).digest('hex')}));
  fs.writeFileSync(path.join(output,'ANDROID_PACKAGES.json'),JSON.stringify({commit:process.env.GITHUB_SHA,version:'2.2.2+24',certificate,files,storeApproved:false,physicalDeviceTested:false,digitalCheckoutEnabled:false,realTripsActivated:false},null,2));
  console.log(JSON.stringify({signedPackages:files.map(x=>({file:x.file,bytes:x.bytes})),recoveryEncrypted:true,storeApprovalClaimed:false}));
}finally{fs.rmSync(privateDir,{recursive:true,force:true});payload.fill(0);envelopeKey.fill(0);}
