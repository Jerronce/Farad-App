'use strict';
const fs=require('node:fs'),path=require('node:path');
const {hardenQuestProject}=require('./quest-manifest-privacy.cjs');
const {TwaManifest,TwaGenerator,ConsoleLog}=require(process.env.FARAD_BUBBLEWRAP_MODULE);
(async()=>{
 const webUrl='https://farad.praetechnologies.online/xr.webmanifest';
 const manifest=await TwaManifest.fromWebManifest(webUrl);
 const data={...manifest.toJson(),packageId:'com.example.farad.xr',applicationId:'com.example.farad.xr',name:'Farad',launcherName:'Farad',appVersion:'2.2.88',appVersionCode:10086,isMetaQuest:true,horizonOSAppMode:'immersive',enableXRScene:false,enableMicrophone:true,enableNotifications:false,enableSiteSettingsShortcut:true,minSdkVersion:32,orientation:'landscape',signingKey:{path:'NOT_CONFIGURED',alias:'farad-upload'},features:{},additionalTrustedOrigins:[]};
 const twa=new TwaManifest(data);const error=twa.validate();if(error)throw Error(error);
 const target=path.join(process.env.RUNNER_TEMP,'farad-quest');fs.mkdirSync(target,{recursive:true});
 const log=ConsoleLog?new ConsoleLog('Farad'): {debug(){},info:console.log,warn:console.warn,error:console.error};
 await new TwaGenerator().createTwaProject(target,twa,log);
 hardenQuestProject(target);
 await twa.saveToFile(path.join(target,'twa-manifest.json'));
 console.log('Official Meta Quest project generated; hardware and domain-association verification remain required.');
})().catch(error=>{console.error(error.message);process.exitCode=1;});
