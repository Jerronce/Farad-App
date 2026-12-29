import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {sha} from './core.mjs';
const sources={
  linux:['https://storage.googleapis.com/flutter_infra_release/releases/stable/linux/flutter_linux_3.38.7-stable.tar.xz','2d72de31119ccba1421391aa9ab53891a3e4905987a13f8272766ad78e3bbf93','tar'],
  darwin:['https://storage.googleapis.com/flutter_infra_release/releases/stable/macos/flutter_macos_arm64_3.38.7-stable.zip','3190888b429cac26ba19b0e1d27db9ba42fb12e7eb2ee3c40bd70d976020126f','zip']
};
// Windows is verified against Flutter's official release manifest, not an unpinned action.
let spec=sources[process.platform];
if(process.platform==='win32'){
  const response=await fetch('https://storage.googleapis.com/flutter_infra_release/releases/releases_windows.json');if(!response.ok)throw Error('Official Flutter manifest failed');
  const manifest=await response.json(),release=manifest.releases.find(r=>r.version==='3.38.7'&&r.channel==='stable'&&r.dart_sdk_arch==='x64');
  if(!release||!/^[a-f0-9]{64}$/.test(release.sha256)||!/^stable\/windows\/flutter_windows_[A-Za-z0-9_.-]+\.zip$/.test(release.archive))throw Error('Pinned Windows Flutter release absent');
  spec=[manifest.base_url+'/'+release.archive,release.sha256,'zip'];
}
if(!spec||process.platform==='darwin'&&process.arch!=='arm64')throw Error('Unsupported runner architecture');
const [url,hash,type]=spec,file=path.join(process.env.RUNNER_TEMP,'prae-flutter.'+(type==='tar'?'tar.xz':'zip'));
execFileSync('curl',['-fL','--retry','2',url,'-o',file],{stdio:'inherit'});
if(sha(fs.readFileSync(file))!==hash)throw Error('Flutter SDK checksum mismatch');
if(type==='tar')execFileSync('tar',['-xJf',file,'-C',process.env.RUNNER_TEMP]);
else if(process.platform==='win32')execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command','Expand-Archive -LiteralPath $env:PRAE_FLUTTER_ARCHIVE -DestinationPath $env:RUNNER_TEMP -Force'],{stdio:'inherit',env:{...process.env,PRAE_FLUTTER_ARCHIVE:file}});
else execFileSync('unzip',['-q',file,'-d',process.env.RUNNER_TEMP]);
fs.appendFileSync(process.env.GITHUB_PATH,path.join(process.env.RUNNER_TEMP,'flutter','bin')+'\n');
fs.appendFileSync(process.env.GITHUB_ENV,'FLUTTER_ROOT='+path.join(process.env.RUNNER_TEMP,'flutter')+'\n');
