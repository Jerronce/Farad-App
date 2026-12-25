const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {disableBackup,assertPackagedBackupDisabled,assertPackagedPermissions,hardenQuestProject}=require('../scripts/mobile/quest-manifest-privacy.cjs');
const manifest=attribute=>'<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n <uses-permission android:name="android.permission.INTERNET"/>\n <application android:label="Farad" '+attribute+' >\n  <meta-data android:name="horizonos.pwa.APP_MODE" android:value="immersive"/>\n </application>\n</manifest>';
test('Quest generator explicitly denies backup without changing other manifest entries',()=>{
 for(const input of ['', 'android:allowBackup="true"', "android:allowBackup='false'", 'android:allowBackup="@bool/backup_enabled"']){
  const result=disableBackup(manifest(input));
  assert.equal((result.match(/android:allowBackup="false"/g)||[]).length,1);
  assert.match(result,/android:name="android.permission.INTERNET"/);
  assert.match(result,/android:name="horizonos.pwa.APP_MODE" android:value="immersive"/);
  assert.equal(disableBackup(result),result);
 }
});
test('Quest manifest patch fails closed on wrong namespace, duplicate or missing application',()=>{
 assert.throws(()=>disableBackup('<manifest><application/></manifest>'));
 assert.throws(()=>disableBackup(manifest('android:allowBackup="true" android:allowBackup="false"')));
 assert.throws(()=>disableBackup(manifest('').replace('<application','<activity')));
});
const tree=value=>"E: manifest (line=2)\n  E: application (line=4)\n    A: android:label(0x01010001)=\"Farad\"\n"+(value===null?'':"    A: android:allowBackup(0x01010280)="+value+"\n")+"    E: activity (line=5)\n      A: android:allowBackup(0x01010280)=(type 0x12)0x0\n";
test('compiled APK audit requires explicit false at application level, never child values',()=>{
 assert.doesNotThrow(()=>assertPackagedBackupDisabled(tree('(type 0x12)0x0')));
 assert.doesNotThrow(()=>assertPackagedBackupDisabled(tree('(type 0x12)0x00000000')));
 for(const value of [null,'(type 0x12)0xffffffff','(type 0x01)0x7f010001','"false"'])assert.throws(()=>assertPackagedBackupDisabled(tree(value)));
 assert.throws(()=>assertPackagedBackupDisabled(tree('(type 0x12)0x0').replace('    E: activity','    A: android:allowBackup(0x01010280)=(type 0x12)0x0\n    E: activity')));
});
test('generated project attaches binary verification to the actual release task',()=>{
 const target=fs.mkdtempSync(path.join(os.tmpdir(),'farad-quest-privacy-test-'));
 try {
  const main=path.join(target,'app','src','main');fs.mkdirSync(main,{recursive:true});
  fs.writeFileSync(path.join(main,'AndroidManifest.xml'),manifest(''));
  fs.writeFileSync(path.join(target,'app','build.gradle'),'apply plugin: "com.android.application"\n');
  hardenQuestProject(target);
  assert.match(fs.readFileSync(path.join(main,'AndroidManifest.xml'),'utf8'),/android:allowBackup="false"/);
  const task=fs.readFileSync(path.join(target,'app','build.gradle'),'utf8');
  assert.match(task,/it.name == "assembleRelease"/);assert.match(task,/--audit-apk/);assert.match(task,/audit.waitFor\(\) != 0/);
 }finally{fs.rmSync(target,{recursive:true,force:true});}
});

test('compiled Quest privacy rejects scene access and requires a real microphone permission',()=>{
 const apply=(node,name)=>'  E: '+node+' (line=3)\n    A: android:name(0x01010003)="'+name+'" (Raw: "'+name+'")\n';
 const microphone=apply('uses-permission','android.permission.RECORD_AUDIO');
 const scene=apply('uses-permission','com.oculus.permission.USE_SCENE');
 const base=tree('(type 0x12)0x0');
 assert.doesNotThrow(()=>assertPackagedPermissions(base+microphone));
 assert.throws(()=>assertPackagedPermissions(base+microphone+scene),/scene access/);
 assert.throws(()=>assertPackagedPermissions(base+apply('meta-data','android.permission.RECORD_AUDIO')),/microphone/);
 assert.throws(()=>assertPackagedPermissions(base),/microphone/);
});
