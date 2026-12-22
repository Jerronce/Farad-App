// Future activation only. Uses an existing owner-provided team/certificate/profile.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {ROOT,product} from './core.mjs';
import {storeGate} from './stores.mjs';
export function signApple(id,version,build,output){
  const p=product(id),env=process.env;
  storeGate(id,'apple-upload',{product:id,repository:p.repository,files:[{}]},JSON.parse(fs.readFileSync(path.join(ROOT,'store-readiness.json'),'utf8')));
  if(process.platform!=='darwin'||!/^\d+\.\d+\.\d+$/.test(version)||!/^\d+$/.test(String(build))||!/^[A-Z0-9]{10}$/.test(env.APPLE_TEAM_ID||'')||!env.APPLE_DISTRIBUTION_P12_B64||!env.APPLE_DISTRIBUTION_P12_PASSWORD||!env.APPLE_PROVISIONING_PROFILE_B64||!/^Apple Distribution: [^\r\n<>]+$/.test(env.APPLE_SIGNING_IDENTITY||''))throw Error('Existing Apple signing prerequisites missing');
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'prae-apple-')),keychain=path.join(temp,'build.keychain-db'),password=crypto.randomBytes(32).toString('base64url');
  let profilePath,priorKeychains;
  function run(command,args){try{return execFileSync(command,args,{encoding:'utf8',stdio:'pipe',maxBuffer:64*1024*1024});}catch{throw Error('Apple signing step failed; private output withheld');}}
  try{
    const cert=path.join(temp,'distribution.p12'),profile=path.join(temp,'profile.mobileprovision');fs.writeFileSync(cert,Buffer.from(env.APPLE_DISTRIBUTION_P12_B64,'base64'),{mode:0o600});fs.writeFileSync(profile,Buffer.from(env.APPLE_PROVISIONING_PROFILE_B64,'base64'),{mode:0o600});
    const plist=path.join(temp,'profile.plist');fs.writeFileSync(plist,run('security',['cms','-D','-i',profile]),{mode:0o600});
    const extract=key=>run('plutil',['-extract',key,'raw','-o','-',plist]).trim();
    const uuid=extract('UUID'),appId=extract('Entitlements.application-identifier');
    if(!/^[A-Fa-f0-9-]{36}$/.test(uuid)||appId!==env.APPLE_TEAM_ID+'.'+p.packageId)throw Error('Provisioning identity mismatch');
    const profiles=path.join(os.homedir(),'Library/MobileDevice/Provisioning Profiles');fs.mkdirSync(profiles,{recursive:true});profilePath=path.join(profiles,uuid+'.mobileprovision');if(fs.existsSync(profilePath))throw Error('Refusing to overwrite an existing profile');fs.copyFileSync(profile,profilePath);
    priorKeychains=run('security',['list-keychains','-d','user']).match(/"([^"]+)"/g)?.map(s=>s.slice(1,-1))||[];
    run('security',['create-keychain','-p',password,keychain]);run('security',['unlock-keychain','-p',password,keychain]);run('security',['set-keychain-settings','-lut','1800',keychain]);
    run('security',['import',cert,'-P',env.APPLE_DISTRIBUTION_P12_PASSWORD,'-A','-t','cert','-f','pkcs12','-k',keychain]);
    run('security',['set-key-partition-list','-S','apple-tool:,apple:,codesign:','-s','-k',password,keychain]);run('security',['list-keychains','-d','user','-s',keychain,...priorKeychains]);
    run('flutter',['build','ios','--release','--config-only','--target','lib/mobile/main.dart','--build-name',version,'--build-number',String(build),'--dart-define=FARAD_STORE_CHANNEL=apple']);
    const archive=path.join(temp,'Farad.xcarchive');run('xcodebuild',['-workspace','ios/Runner.xcworkspace','-scheme','Runner','-configuration','Release','-archivePath',archive,'DEVELOPMENT_TEAM='+env.APPLE_TEAM_ID,'CODE_SIGN_STYLE=Manual','CODE_SIGN_IDENTITY='+env.APPLE_SIGNING_IDENTITY,'PROVISIONING_PROFILE_SPECIFIER='+uuid,'archive']);
    const options=path.join(temp,'ExportOptions.plist');fs.writeFileSync(options,`<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict><key>method</key><string>app-store-connect</string><key>signingStyle</key><string>manual</string><key>teamID</key><string>${env.APPLE_TEAM_ID}</string><key>provisioningProfiles</key><dict><key>${p.packageId}</key><string>${uuid}</string></dict></dict></plist>`);
    run('xcodebuild',['-exportArchive','-archivePath',archive,'-exportOptionsPlist',options,'-exportPath',path.join(temp,'export')]);
    run('codesign',['--verify','--deep','--strict',path.join(archive,'Products/Applications/Runner.app')]);
    const ipa=fs.readdirSync(path.join(temp,'export')).find(n=>n.endsWith('.ipa'));if(!ipa)throw Error('Signed IPA not produced');fs.copyFileSync(path.join(temp,'export',ipa),output);
  }finally{
    if(priorKeychains?.length)try{run('security',['list-keychains','-d','user','-s',...priorKeychains]);}catch{}
    if(fs.existsSync(keychain))try{run('security',['delete-keychain',keychain]);}catch{}
    if(profilePath&&fs.existsSync(profilePath))fs.rmSync(profilePath);
    if(fs.realpathSync(temp).startsWith(fs.realpathSync(os.tmpdir())+path.sep))fs.rmSync(temp,{recursive:true,force:true});
  }
}
