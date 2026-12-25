import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {product,sha} from './core.mjs';
import {signApple} from './apple-sign.mjs';
import {fileURLToPath} from 'node:url';
const [id,platform,version,buildText,outDir]=process.argv.slice(2),p=product(id,process.env.GITHUB_REPOSITORY),build=Number(buildText);
if(p.native!=='flutter'||id!=='farad'||!p.nativePlatforms.includes(platform)||!/^\d+\.\d+\.\d+$/.test(version)||!Number.isSafeInteger(build)||build<10001||build>=1999998000)throw Error('Native target not supported/validated');
if(process.env.GITHUB_REF_NAME!==p.branch||process.env.GITHUB_EVENT_NAME!=='push')throw Error('Native signing requires a trusted release-branch push');
const out=path.resolve(outDir),temp=fs.mkdtempSync(path.join(os.tmpdir(),'prae-signing-'));fs.mkdirSync(out,{recursive:true});
const env={...process.env},artifacts=[];
function run(command,args,options={}){try{
  if(process.platform==='win32'&&command==='flutter.bat')return execFileSync('pwsh.exe',['-NoProfile','-File',path.join(path.dirname(fileURLToPath(import.meta.url)),'invoke-flutter.ps1')],{encoding:'utf8',maxBuffer:32*1024*1024,...options,env:{...env,PRAE_FLUTTER_COMMAND:command,PRAE_FLUTTER_ARGUMENTS:JSON.stringify(args)}});
  return execFileSync(command,args,{encoding:'utf8',env,maxBuffer:32*1024*1024,...options});
}catch{throw Error('Native step failed: '+path.basename(command)+' (private output withheld)');}}
const flutter=process.platform==='win32'?'flutter.bat':'flutter';
function compile(args){run(flutter,[...args,'--release','--target','lib/mobile/main.dart','--build-name',version,'--build-number',String(build)],{stdio:'inherit'});}
function add(file,name,kind,signed=false){const dest=path.join(out,name);fs.copyFileSync(file,dest);artifacts.push({file:name,bytes:fs.statSync(dest).size,sha256:sha(fs.readFileSync(dest)),kind,signed,packageId:kind==='quest'?p.questPackageId:p.packageId});}
try{
  run(flutter,['pub','get'],{stdio:'inherit'});
  run(flutter,['analyze','lib/mobile','test/mobile'],{stdio:'inherit'});
  run(flutter,['test','test/mobile','--reporter','expanded','--timeout','2m'],{stdio:'inherit'});
  if(platform==='android'||platform==='quest'){
    if(!env.ANDROID_KEYSTORE_B64||!env.ANDROID_STORE_PASSWORD||!env.ANDROID_KEY_ALIAS)throw Error('Existing Android signing secrets are required; key generation is forbidden');
    const store=path.join(temp,'existing.p12');fs.writeFileSync(store,Buffer.from(env.ANDROID_KEYSTORE_B64,'base64'),{mode:0o600});
    env.FARAD_UPLOAD_STORE_FILE=store;env.FARAD_UPLOAD_STORE_PASSWORD=env.ANDROID_STORE_PASSWORD;env.FARAD_UPLOAD_KEY_ALIAS=env.ANDROID_KEY_ALIAS;env.FARAD_UPLOAD_KEY_PASSWORD=env.ANDROID_KEY_PASSWORD||env.ANDROID_STORE_PASSWORD;
    const cert=new crypto.X509Certificate(run('keytool',['-exportcert','-rfc','-keystore',store,'-storepass:env','ANDROID_STORE_PASSWORD','-alias',env.ANDROID_KEY_ALIAS]));
    if(cert.fingerprint256.replaceAll(':','')!==p.certificateSha256)throw Error('Existing distribution certificate mismatch');
    if(platform==='android'){
      compile(['build','appbundle','--dart-define=FARAD_STORE_CHANNEL=play']);
      compile(['build','apk','--split-per-abi','--target-platform','android-arm,android-arm64','--dart-define=FARAD_STORE_CHANNEL=galaxy']);
      add('build/app/outputs/bundle/release/app-release.aab',`${id}-${version}-b${build}-play.aab`,'android-aab',true);
      for(const [abi,name]of [['arm64-v8a','arm64'],['armeabi-v7a','armv7']])add(`build/app/outputs/flutter-apk/app-${abi}-release.apk`,`${id}-${version}-b${build}-${name}.apk`,'android-apk',true);
    }else{
      if(!env.FARAD_BUBBLEWRAP_MODULE)throw Error('Pinned official Meta Bubblewrap module missing');
      const script=fs.readFileSync('scripts/mobile/generate-quest.cjs','utf8').replace("appVersion:'2.2.2',appVersionCode:24",`appVersion:'${version}',appVersionCode:${build}`);
      if(script===fs.readFileSync('scripts/mobile/generate-quest.cjs','utf8'))throw Error('Quest version template changed; review required');
      // This is a fixed, reviewed source transformation; identifiers remain unchanged.
      fs.writeFileSync('scripts/mobile/generate-quest.cjs',script);run(process.execPath,['scripts/mobile/generate-quest.cjs'],{stdio:'inherit'});
      const quest=path.join(env.RUNNER_TEMP,'farad-quest');fs.chmodSync(path.join(quest,'gradlew'),0o755);run('./gradlew',['assembleRelease','--no-daemon'],{cwd:quest,stdio:'inherit'});
      const sdk=path.join(env.ANDROID_HOME,'build-tools'),latest=fs.readdirSync(sdk).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).at(-1),signer=path.join(sdk,latest,'apksigner');
      const apk=path.join(temp,'quest.apk');run(signer,['sign','--ks',store,'--ks-key-alias',env.ANDROID_KEY_ALIAS,'--ks-pass','env:ANDROID_STORE_PASSWORD','--key-pass','env:FARAD_UPLOAD_KEY_PASSWORD','--out',apk,path.join(quest,'app/build/outputs/apk/release/app-release-unsigned.apk')]);
      add(apk,`${id}-${version}-b${build}-quest.apk`,'quest',true);
    }
    const sdk=path.join(env.ANDROID_HOME,'build-tools'),latest=fs.readdirSync(sdk).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).at(-1);
    for(const f of artifacts){
      const file=path.join(out,f.file);
      if(f.file.endsWith('.apk')){
        const proof=run(path.join(sdk,latest,'apksigner'),['verify','--verbose','--print-certs',file]);if(!proof.toLowerCase().includes(p.certificateSha256.toLowerCase())||proof.includes('Android Debug'))throw Error('Unexpected signing certificate');
        run(path.join(sdk,latest,'zipalign'),['-c','-P','16','4',file]);
        const badge=run(path.join(sdk,latest,'aapt'),['dump','badging',file]);if(!badge.includes(`package: name='${f.packageId}'`))throw Error('Package ID changed');
      }else if(!run('jarsigner',['-verify',file]).includes('jar verified.'))throw Error('Bundle signature failed');
    }
  }else if(platform==='ios'&&env.PRAE_APPLE_SIGNING_ENABLED==='true'){
    const file=path.join(temp,'signed.ipa');signApple(id,version,build,file);add(file,`${id}-${version}-b${build}.ipa`,'ios-ipa',true);
  }else if(platform==='ios'){
    compile(['build','ios','--no-codesign','--dart-define=FARAD_STORE_CHANNEL=apple']);
    const file=path.join(temp,'ios.zip');run('ditto',['-c','-k','--sequesterRsrc','--keepParent','build/ios/iphoneos/Runner.app',file]);add(file,`${id}-${version}-b${build}-ios-UNSIGNED.zip`,'ios-unsigned');
  }else if(platform==='macos'){
    run(flutter,['build','macos','--release','--config-only','--target','lib/mobile/main.dart','--build-name',version,'--build-number',String(build),'--dart-define=FARAD_STORE_CHANNEL=apple'],{stdio:'inherit'});
    run('xcodebuild',['-workspace','macos/Runner.xcworkspace','-scheme','Runner','-configuration','Release','-derivedDataPath','build/macos-unsigned','CODE_SIGNING_ALLOWED=NO','CODE_SIGNING_REQUIRED=NO','build'],{stdio:'inherit'});
    const folder='build/macos-unsigned/Build/Products/Release',app=fs.readdirSync(folder).find(n=>n.endsWith('.app'));if(!app)throw Error('Mac app missing');
    const file=path.join(temp,'macos.zip');run('ditto',['-c','-k','--sequesterRsrc','--keepParent',path.join(folder,app),file]);add(file,`${id}-${version}-b${build}-macos-UNSIGNED.zip`,'macos-unsigned');
  }else if(platform==='windows'){
    run('python',['scripts/mobile/fix-pinned-windows-provider.py'],{stdio:'inherit'});compile(['build','windows','--dart-define=FARAD_STORE_CHANNEL=windows']);
    const file=path.join(temp,'windows.zip');run('pwsh',['-NoProfile','-Command','Compress-Archive -LiteralPath $env:PRAE_WINDOWS_INPUT -DestinationPath $env:PRAE_WINDOWS_OUTPUT'],{env:{...env,PRAE_WINDOWS_INPUT:path.resolve('build/windows/x64/runner/Release'),PRAE_WINDOWS_OUTPUT:file}});add(file,`${id}-${version}-b${build}-windows-UNSIGNED.zip`,'windows-unsigned');
  }
  fs.writeFileSync(path.join(out,'native.json'),JSON.stringify({schema:1,product:id,repository:p.repository,sourceSha:env.GITHUB_SHA,version,build,platform,files:artifacts,storeReady:false,physicalDeviceTested:false},null,2));
  run(process.platform==='win32'?'python':'python3',[path.join(path.dirname(fileURLToPath(import.meta.url)),'audit-native.py'),out],{stdio:'inherit'});
  console.log(JSON.stringify({platform,files:artifacts.map(f=>f.file),storeReady:false}));
}finally{if(fs.existsSync(temp)&&fs.realpathSync(temp).startsWith(fs.realpathSync(os.tmpdir())+path.sep))fs.rmSync(temp,{recursive:true,force:true});}
