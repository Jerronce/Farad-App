import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import vm from 'node:vm';
import {product,plan,scan,safePath,requireGate,assertBundle,ROOT} from '../core.mjs';
import {mergeOverlay,rollback} from '../firebase.mjs';
import {storeGate} from '../stores.mjs';
import {signFeed,verifyFeed} from '../desktop.mjs';
const sha='a'.repeat(40),hash='b'.repeat(64);
const bundle={product:'mexty',repository:'Jerronce/mexty',sourceSha:sha,releaseId:'mexty-1.0.1-b10001',files:[{path:'/index.html',sha256:hash,hostingHash:'c'.repeat(64),bytes:20}]};
const snap={project:'mexty101',site:'mexty',version:{name:'sites/mexty/versions/old12345',status:'FINALIZED',fileCount:3,config:{headers:[{glob:'**',headers:{'Content-Security-Policy':"default-src 'self'"}}],rewrites:[{glob:'**',path:'/index.html'}]}},channel:{release:{version:{name:'sites/mexty/versions/old12345'}}},pages:[{files:['/index.html','/env.js','/private-existing-asset.js'].map(p=>({path:p,hash,status:'ACTIVE'}))}]};
test('exact product/project/site mappings and identities remain preserved',()=>{assert.equal(product('farad').project,'farad-5bc61');assert.equal(product('prachat').site,'prachat');assert.equal(product('praehire').site,'praehire-ai');assert.equal(product('praehire').webOutput,'public');assert.equal(product('farad').packageId,'com.example.farad');assert.throws(()=>product('jerryai'));});
test('repository isolation is mandatory',()=>assert.throws(()=>product('farad','Jerronce/Prachat')));
test('documentation does not rebuild native packages',()=>{const p=plan('farad','Jerronce/Farad-App',['README.md','docs/mobile/report.md'],2);assert.equal(p.web,false);assert.equal(p.native,false);});
test('web changes rebuild web only',()=>{const p=plan('farad','Jerronce/Farad-App',['src/main.js'],2);assert.equal(p.web,true);assert.equal(p.native,false);});
test('native version/build counters advance without editing app identity',()=>{const p=plan('farad','Jerronce/Farad-App',['lib/mobile/screens.dart'],2);assert.equal(p.native,true);assert.equal(p.build,10002);assert.equal(p.version,'2.2.4');});
test('unsupported Cordova/native routes fail visibly rather than fake a build',()=>{const p=plan('prachat','Jerronce/Prachat',['config.xml'],1);assert.equal(p.native,false);assert.equal(p.nativeBlocked,true);assert.deepEqual(p.nativePlatforms,[]);});
test('malformed paths/counters fail closed',()=>{assert.throws(()=>plan('farad','Jerronce/Farad-App',['../private'],1));assert.throws(()=>plan('farad','Jerronce/Farad-App',['lib/main.dart'],NaN));});
test('a tracked Firebase cache filename is not a traversal path and is never packaged',()=>{const p=plan('praehire','Jerronce/PraeHire',['.firebase/hosting..cache'],1);assert.equal(p.web,false);assert.equal(p.native,false);});
test('secret/path exclusions protect public bundles',()=>{for(const value of ['/../key','/.env','/x/private.p12','/server/admin.key'])assert.equal(safePath(value),false);assert.throws(()=>scan(Buffer.from('-----BEGIN PRIVATE KEY-----'),'index.html'));assert.equal(safePath('/.well-known/assetlinks.json'),true);});
test('unsigned admin bypass and missing owner approval are blocked',()=>{assert.throws(()=>requireGate({can_admins_bypass:true},'live','Jerronce/Farad-App'));assert.throws(()=>requireGate({can_admins_bypass:false,protection_rules:[]},'live','Jerronce/Farad-App'));});
test('owner environment review accepted, unknown caller/action rejected',()=>{const env={can_admins_bypass:false,protection_rules:[{type:'required_reviewers',reviewers:[{type:'User',reviewer:{login:'Jerronce'}}]}]};requireGate(env,'live','Jerronce/Farad-App');assert.throws(()=>requireGate(env,'delete-account','Jerronce/Farad-App'));assert.throws(()=>requireGate(env,'live','unknown/repo'));});
test('artifact provenance mismatch and protected runtime overwrite rejected',()=>{assertBundle(bundle,'mexty',sha);assert.throws(()=>assertBundle({...bundle,product:'farad'},'mexty',sha));assert.throws(()=>assertBundle({...bundle,files:[...bundle.files,{path:'/env.js',sha256:hash,hostingHash:hash,bytes:2}]},'mexty',sha));});
test('overlay preserves all existing runtime/private assets and security configuration',()=>{const merged=mergeOverlay(snap,bundle,'mexty');assert.equal(merged.files['/env.js'],hash);assert.equal(merged.files['/private-existing-asset.js'],hash);assert.deepEqual(merged.config.rewrites,snap.version.config.rewrites);assert.deepEqual(merged.config.headers[0],snap.version.config.headers[0]);assert.equal(merged.rollbackVersion,snap.version.name);});
test('wrong sites, incomplete pagination and missing files cannot release',()=>{assert.throws(()=>mergeOverlay({...snap,project:'farad-5bc61'},bundle,'mexty'));assert.throws(()=>mergeOverlay({...snap,pages:[{...snap.pages[0],nextPageToken:'missing'}]},bundle,'mexty'));assert.throws(()=>mergeOverlay({...snap,version:{...snap.version,fileCount:5}},bundle,'mexty'));});
test('known legacy PraeHire config retains rewrites without inventing a global policy',()=>{
 const b={...bundle,product:'praehire',repository:'Jerronce/PraeHire',releaseId:'praehire-1.0.1-b10001'};
 const s={...snap,project:'praehire-ai',site:'praehire-ai',version:{...snap.version,name:'sites/praehire-ai/versions/old12345',config:{cleanUrls:true,rewrites:[{glob:'/dashboard',path:'/dashboard.html'}]}},channel:{release:{version:{name:'sites/praehire-ai/versions/old12345'}}}};
 const result=mergeOverlay(s,b,'praehire');assert.equal(result.config.cleanUrls,true);assert.deepEqual(result.config.rewrites,s.version.config.rewrites);assert.equal(result.config.headers.length,3);assert.ok(result.config.headers.every(r=>r.glob!=='**'));
 assert.throws(()=>mergeOverlay({...snap,version:{...snap.version,config:{rewrites:[]}}},bundle,'mexty'));
});
test('rollback checks current and exact same-site finalized target',async()=>{const calls=[];const call=async(route,opts)=>{calls.push([route,opts]);return route.endsWith('/channels/live')?{release:{version:{name:'sites/mexty/versions/current1'}}}:route.includes('/releases?')?{name:'ok'}:{status:'FINALIZED'};};await assert.rejects(rollback('mexty','sites/mexty/versions/wrong','sites/mexty/versions/older',call));assert.equal(calls.length,1);await assert.rejects(rollback('mexty','sites/mexty/versions/current1','sites/farad/versions/older',call));});
test('store adapters are disabled until all real release gates pass',()=>{assert.throws(()=>storeGate('farad','meta-draft',{product:'farad'}, {farad:{deviceTestsVerified:false}}));});
const {privateKey,publicKey}=crypto.generateKeyPairSync('ed25519');
const now=Date.now(),feed={schema:1,product:'farad',platform:'windows-msix',sequence:10002,version:'2.2.4',issued:new Date(now).toISOString(),expires:new Date(now+86400000).toISOString(),sha256:hash,bytes:12345,url:'https://github.com/Jerronce/Farad-App/releases/download/farad-2.2.4/farad.msix',codeSigned:true};
test('desktop metadata authenticates the exact bytes',()=>assert.equal(verifyFeed(signFeed(feed,privateKey),publicKey,{id:'farad',platform:'windows-msix',now}).sequence,10002));
test('desktop tampering or unknown signing root rejected',()=>{const e=signFeed(feed,privateKey);e.payload=Buffer.from(JSON.stringify({...feed,bytes:999})).toString('base64');assert.throws(()=>verifyFeed(e,publicKey,{id:'farad',platform:'windows-msix',now}));assert.throws(()=>verifyFeed(signFeed(feed,privateKey),crypto.generateKeyPairSync('ed25519').publicKey,{id:'farad',platform:'windows-msix',now}));});
test('desktop rollback/replay and expired metadata rejected',()=>{assert.throws(()=>verifyFeed(signFeed(feed,privateKey),publicKey,{id:'farad',platform:'windows-msix',installedSequence:10002,now}));assert.throws(()=>verifyFeed(signFeed(feed,privateKey),publicKey,{id:'farad',platform:'windows-msix',now:now+2*86400000}));});
test('unsigned native ZIPs and foreign download hosts rejected',()=>{assert.throws(()=>verifyFeed(signFeed({...feed,codeSigned:false},privateKey),publicKey,{id:'farad',platform:'windows-msix',now}));assert.throws(()=>verifyFeed(signFeed({...feed,url:'https://attacker.example/farad.msix'},privateKey),publicKey,{id:'farad',platform:'windows-msix',now}));});
test('PWA worker waits and never intercepts/caches private requests',()=>{const code=fs.readFileSync(ROOT+'/browser/prae-sw.js','utf8'),handlers={};const context={self:{addEventListener:(name,fn)=>{handlers[name]=fn;},location:{origin:'https://test.example'},skipWaiting:()=>{context.skipped=true;},clients:{claim:async()=>{}}},caches:{keys:async()=>[]},URL};vm.runInNewContext(code,context);assert.equal(handlers.fetch,undefined);assert.equal(handlers.install,undefined);assert.equal(context.skipped,undefined);handlers.message({data:{type:'PRAE_APPLY_UPDATE'},source:{url:'https://attacker.example/'}});assert.equal(context.skipped,undefined);});

test('exact Farad Quest-only native changes select just Quest, including dedicated intent metadata',()=>{
 const scoped=['scripts/mobile/generate-quest.cjs','scripts/mobile/quest-manifest-privacy.cjs','automation/quest-review-recipe.json'];
 for(const file of scoped){const p=plan('farad','Jerronce/Farad-App',[file],9);assert.equal(p.native,true);assert.equal(p.nativeChanged,true);assert.deepEqual(p.nativePlatforms,['quest']);assert.equal(p.web,false);}
 const p=plan('farad','Jerronce/Farad-App',[...scoped,'tests/quest-manifest-privacy.test.cjs'],9);
 assert.deepEqual(p.nativePlatforms,['quest']);assert.equal(p.version,'2.2.11');assert.equal(p.build,10009);
 const withWeb=plan('farad','Jerronce/Farad-App',[...scoped,'src/main.js'],9);
 assert.equal(withWeb.web,true);assert.deepEqual(withWeb.nativePlatforms,['quest']);
});
test('mixed, shared, unknown and prefix-lookalike native changes retain the full Farad build matrix',()=>{
 const scoped='scripts/mobile/generate-quest.cjs';
 const all=product('farad').nativePlatforms;
 for(const file of ['lib/mobile/main.dart','assets/farad.png','pubspec.yaml','android/app/build.gradle','ios/Runner/Info.plist','macos/Runner/Info.plist','windows/CMakeLists.txt','automation/native-recipe.json','scripts/mobile/other.cjs','scripts/mobile/generate-quest.cjs.bak','automation/quest-review-recipe.json.bak']){
  assert.deepEqual(plan('farad','Jerronce/Farad-App',[scoped,file],9).nativePlatforms,all,file);
  assert.deepEqual(plan('farad','Jerronce/Farad-App',[file],9).nativePlatforms,all,file);
 }
 assert.deepEqual(plan('farad','Jerronce/Farad-App',['README.md','tests/quest-manifest-privacy.test.cjs'],9).nativePlatforms,[]);
 assert.equal(plan('prachat','Jerronce/Prachat',['automation/quest-review-recipe.json'],9).native,false);
});
