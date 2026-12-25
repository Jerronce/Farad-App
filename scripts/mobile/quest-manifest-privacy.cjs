'use strict';
const fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');

// This is a deliberately narrow edit of the pinned Bubblewrap application's
// opening tag. Preserve permissions, activity names, Quest metadata and origin.
function disableBackup(xml){
 const app=[...xml.matchAll(/^[ \t]*<application\b(?:[^>"']|"[^"]*"|'[^']*')*>/gm)];
 if(app.length!==1||!/\bxmlns:android\s*=\s*["']http:\/\/schemas\.android\.com\/apk\/res\/android["']/.test(xml))throw Error('Unexpected Quest AndroidManifest.xml: review required');
 const original=app[0][0],attribute=/\bandroid:allowBackup\s*=\s*(?:"[^"]*"|'[^']*')/g;
 const found=[...original.matchAll(attribute)];
 if(found.length>1)throw Error('Duplicate Quest android:allowBackup declaration');
 const hardened=found.length?original.replace(attribute,'android:allowBackup="false"'):original.replace(/<application\b/,'<application android:allowBackup="false"');
 return xml.slice(0,app[0].index)+hardened+xml.slice(app[0].index+original.length);
}

function assertPackagedPermissions(tree){
 if(/\bcom\.oculus\.permission\.USE_SCENE\b/.test(tree))throw Error('Packaged Quest APK must not request physical scene access');
 const permissions=[...tree.matchAll(/^\s*E: uses-permission(?:-sdk-\d+)?(?:\s|\()[^\n]*\n((?:^[ \t]*A: [^\n]*\n?)*)/gm)];
 const microphone=permissions.some(([,attributes])=>/^\s*A: android:name(?:\(0x[0-9a-f]+\))?="android\.permission\.RECORD_AUDIO"(?:\s|$)/im.test(attributes));
 if(!microphone)throw Error('Packaged Quest APK must retain user-initiated microphone permission');
}

// aapt returns the typed, compiled binary manifest, rather than source XML.
function assertPackagedBackupDisabled(tree){
 const lines=tree.split(/\r?\n/);
 const apps=lines.map((line,index)=>({line,index})).filter(({line})=>/^\s*E: application(?:\s|\()/i.test(line));
 if(apps.length!==1)throw Error('Expected a single application in compiled Quest manifest');
 const {line,index}=apps[0],indent=line.match(/^\s*/)[0].length;
 let attributes=[];
 for(const child of lines.slice(index+1)){
  if(child.trim()==='')continue;
  const spaces=child.match(/^\s*/)[0].length;
  if(spaces<=indent||/^\s*E: /.test(child))break;
  if(/^\s*A: android:allowBackup(?:\(|=)/.test(child))attributes.push(child.trim());
 }
 if(attributes.length!==1||!/^A: android:allowBackup(?:\(0x[0-9a-f]+\))?=\(type 0x12\)0x0+\s*$/i.test(attributes[0]))throw Error('Packaged Quest application must explicitly disable Android backup');
}
function auditApk(apk){
 const home=process.env.ANDROID_HOME||process.env.ANDROID_SDK_ROOT;
 if(!home||!apk||!fs.statSync(apk).isFile())throw Error('Quest APK and Android SDK are required for privacy audit');
 const root=path.join(home,'build-tools');
 const tools=fs.readdirSync(root).filter(name=>fs.existsSync(path.join(root,name,'aapt'))).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).at(-1);
 if(!tools)throw Error('Android aapt is unavailable for Quest APK privacy audit');
 const tree=execFileSync(path.join(root,tools,'aapt'),['dump','xmltree',apk,'AndroidManifest.xml'],{encoding:'utf8'});
 assertPackagedBackupDisabled(tree);
 assertPackagedPermissions(tree);
 console.log('Verified compiled Quest AndroidManifest.xml: backup denied, scene permission absent, microphone retained');
}
function groovyString(value){return "'"+value.replace(/\\/g,'\\\\').replace(/'/g,"\\'")+"'";}
function hardenQuestProject(target){
 const manifest=path.join(target,'app','src','main','AndroidManifest.xml');
 const gradle=path.join(target,'app','build.gradle');
 fs.writeFileSync(manifest,disableBackup(fs.readFileSync(manifest,'utf8')));
 if(!fs.statSync(gradle).isFile())throw Error('Expected Quest app Gradle project');
 // Attach the package audit to the existing assembleRelease entry point used
 // by both the authorized signing runner and unsigned review build. No keys are
 // needed to inspect AndroidManifest.xml in the generated release APK.
 const command=[process.execPath,__filename,'--audit-apk'].map(groovyString).join(', ');
 fs.appendFileSync(gradle,'\n// Farad: fail the release build unless compiled application disables backup.\n'+
  'tasks.matching { it.name == "assembleRelease" }.configureEach {\n  doLast {\n'+
  '    def apk = project.file("build/outputs/apk/release/app-release-unsigned.apk")\n'+
  '    def audit = new ProcessBuilder(['+command+', apk.absolutePath]).inheritIO().start()\n'+
  '    if (audit.waitFor() != 0) throw new GradleException("Quest APK privacy audit failed")\n  }\n}\n');
}
module.exports={disableBackup,assertPackagedBackupDisabled,assertPackagedPermissions,auditApk,hardenQuestProject};
if(require.main===module){
 if(process.argv[2]!=='--audit-apk')throw Error('Usage: quest-manifest-privacy.cjs --audit-apk <APK>');
 auditApk(process.argv[3]);
}
