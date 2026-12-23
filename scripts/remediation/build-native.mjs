import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
const platform=process.argv[2],out=path.resolve('remediation-output');
if(process.env.GITHUB_REPOSITORY!=='Jerronce/Farad-App'||process.env.GITHUB_REF_NAME!=='codex/farad-uptodown-20261223'||process.env.GITHUB_EVENT_NAME!=='workflow_dispatch'||!['android','ios','macos','windows','linux'].includes(platform))throw Error('Expected explicit owner remediation build');
fs.mkdirSync(out,{recursive:true});
function run(command,args,options={}){return execFileSync(command,args,{stdio:'inherit',...options});}
function flutter(args){if(process.platform==='win32')return run('pwsh.exe',['-NoProfile','-File','automation/release/invoke-flutter.ps1'],{env:{...process.env,PRAE_FLUTTER_COMMAND:'flutter.bat',PRAE_FLUTTER_ARGUMENTS:JSON.stringify(args)}});return run('flutter',args);}
const version=['--build-name','2.2.3','--build-number','25'],target=['--target','lib/mobile/main.dart'];
flutter(['pub','get']);
if(platform==='android'){
 if(!process.env.FARAD_UPLOAD_STORE_FILE)throw Error('Original signing is required');
 flutter(['build','apk','--release','--split-per-abi','--target-platform','android-arm,android-arm64',...target,...version,'--dart-define=FARAD_STORE_CHANNEL=uptodown']);
 flutter(['build','appbundle','--release',...target,...version,'--dart-define=FARAD_STORE_CHANNEL=play']);
 for(const [from,name]of [['build/app/outputs/flutter-apk/app-arm64-v8a-release.apk','Farad-2.2.3-Android-arm64.apk'],['build/app/outputs/flutter-apk/app-armeabi-v7a-release.apk','Farad-2.2.3-Android-armv7.apk'],['build/app/outputs/bundle/release/app-release.aab','Farad-2.2.3-Play.aab']])fs.copyFileSync(from,path.join(out,name));
 const sdk=path.join(process.env.ANDROID_HOME,'build-tools'),tools=path.join(sdk,fs.readdirSync(sdk).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).at(-1));
 for(const name of fs.readdirSync(out).filter(n=>n.endsWith('.apk'))){const file=path.join(out,name),proof=execFileSync(path.join(tools,'apksigner'),['verify','--verbose','--print-certs',file],{encoding:'utf8'});if(!proof.toLowerCase().includes('9aec6ad8e161a6d96d2b95108c326a258a84e9491b4b77181e4daac0562e79ac'))throw Error('Existing signer mismatch');run(path.join(tools,'zipalign'),['-c','-P','16','4',file]);}
 run('jarsigner',['-verify',path.join(out,'Farad-2.2.3-Play.aab')]);
 run('python3',['scripts/remediation/build-wear.py']);
} else if(platform==='linux'){
 // The Linux entry deliberately excludes unsupported native Firebase plugins.
 flutter(['create','--platforms=linux','--project-name','farad_app','.']);
 const cmake='linux/CMakeLists.txt';let text=fs.readFileSync(cmake,'utf8').replace(/set\(BINARY_NAME "[^"]+"\)/,'set(BINARY_NAME "farad")').replace(/set\(APPLICATION_ID "[^"]+"\)/,'set(APPLICATION_ID "com.example.farad")');fs.writeFileSync(cmake,text);
 flutter(['build','linux','--release','--target','lib/journey/main.dart',...version]);
 run('python3',['scripts/remediation/package-linux.py']);
} else if(platform==='windows'){
 run('python',['scripts/mobile/fix-pinned-windows-provider.py']);flutter(['build','windows','--release',...target,...version]);run('pwsh.exe',['-NoProfile','-File','scripts/remediation/package-windows.ps1']);
} else if(platform==='macos'){
 flutter(['build','macos','--release','--config-only',...target,...version]);
 run('xcodebuild',['-workspace','macos/Runner.xcworkspace','-scheme','Runner','-configuration','Release','-derivedDataPath','build/macos-remediation','CODE_SIGNING_ALLOWED=NO','CODE_SIGNING_REQUIRED=NO','build']);
 const folder='build/macos-remediation/Build/Products/Release',app=fs.readdirSync(folder).find(n=>n.endsWith('.app'));if(!app)throw Error('Actual Mac application missing');
 run('ditto',['-c','-k','--sequesterRsrc','--keepParent',path.join(folder,app),path.join(out,'Farad-2.2.3-macOS-UNSIGNED.zip')]);
} else {
 flutter(['build','ios','--release','--no-codesign',...target,...version]);run('ditto',['-c','-k','--sequesterRsrc','--keepParent','build/ios/iphoneos/Runner.app',path.join(out,'Farad-2.2.3-iPhone-iPad-UNSIGNED.zip')]);
}
const files=fs.readdirSync(out).filter(n=>/\.(apk|aab|zip|deb|AppImage|msix)$/.test(n)).map(name=>{const b=fs.readFileSync(path.join(out,name));return {name,bytes:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex')};});
fs.writeFileSync(path.join(out,platform+'-build.json'),JSON.stringify({platform,source:process.env.GITHUB_SHA,version:'2.2.3',build:25,files,storeReady:false,physicalDeviceTested:false,publicTransportation:false},null,2));
