import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createServer} from 'vite';
import {PREVIEW_ORIGIN,PREVIEW_CALLBACK,STAGING_API,VERIFIED_PROVIDERS,PUBLIC_AUTH_KEY,previewAuthAllowed} from '../cloudflare-preview/config.mjs';
const root=resolve(import.meta.dirname,'..'),out=resolve(root,'dist-cloudflare-farad');
test('only exact Pages branch alias and callback paths enable staging auth',()=>{
 assert.equal(PREVIEW_ORIGIN,'https://migration-preview.prae-farad-ai.pages.dev');assert.equal(PREVIEW_CALLBACK,PREVIEW_ORIGIN+'/migration-preview');assert.equal(STAGING_API,'https://prae-backend-staging.onrender.com');assert.deepEqual(VERIFIED_PROVIDERS,['google','github','custom:yahoo']);assert.match(PUBLIC_AUTH_KEY,/^sb_publishable_/);
 for(const path of ['/migration-preview','/migration-preview.html'])assert.equal(previewAuthAllowed(PREVIEW_ORIGIN,path),true);
 for(const origin of ['https://prae-farad-ai.pages.dev','https://abc.prae-farad-ai.pages.dev','https://farad.praetechnologies.online','http://localhost:4173'])assert.equal(previewAuthAllowed(origin,'/migration-preview'),false);
 for(const path of ['/','/migration-preview/','/migration-preview-private'])assert.equal(previewAuthAllowed(PREVIEW_ORIGIN,path),false);
});
test('build contains actual Farad views, private preview routes, CSP and no production assets',async()=>{
 const names=await readdir(out),js=await readdir(resolve(out,'assets'));for(const file of ['index.html','migration-preview.html','404.html','_headers','_redirects','BUILD-PREVIEW.txt','manifest.json','theme.js','logo.png','transport-journey.svg','robots.txt'])assert.ok(names.includes(file));
 for(const file of ['env.js','sw.js','firebase.json','service-worker.js','.well-known'])assert.ok(!names.includes(file));
 assert.ok(names.includes('_worker.js'));assert.deepEqual(JSON.parse(await readFile(resolve(out,'_routes.json'),'utf8')),{version:1,include:['/api/farad/v1/*'],exclude:[]});
 const main=await readFile(resolve(out,'index.html'),'utf8'),auth=await readFile(resolve(out,'migration-preview.html'),'utf8'),headers=await readFile(resolve(out,'_headers'),'utf8'),redirects=await readFile(resolve(out,'_redirects'),'utf8'),manifest=JSON.parse(await readFile(resolve(out,'manifest.json'),'utf8'));
 assert.match(main,/Farad AI · migration preview/);assert.match(auth,/Continue with Google/);assert.match(auth,/Continue with GitHub/);assert.match(auth,/Continue with Yahoo/);assert.match(auth,/Proof unavailable until legacy account verification/);assert.ok(!auth.includes('textarea'));
 assert.match(headers,/connect-src 'self' https:\/\/ghilioncpsqcaixzppid.supabase.co\/auth\/v1\/ https:\/\/prae-backend-staging.onrender.com\/v7\/identity\/farad\//);assert.match(headers,/worker-src 'none'/);assert.match(headers,/Cache-Control: no-store/);assert.ok(!redirects.includes('/*'));assert.equal(manifest.id,'/farad-migration-preview');assert.equal(manifest.display,'browser');
 const bundle=(await Promise.all(js.filter(f=>f.endsWith('.js')).map(f=>readFile(resolve(out,'assets',f),'utf8')))).join('\n');
 assert.match(bundle,/A journey in mind/);assert.match(bundle,/Your driver assistant/);assert.match(bundle,/What’s the plan/);assert.match(bundle,/No live AI/);assert.match(bundle,/local journey outline/);
 assert.ok(!/farad-production\/api\/farad|prae-web-trial|vercel-ai-proxy|firebaseapp\.com/.test(bundle));
});
test('actual source-inspired local planner handles a safe journey without external transport',async t=>{
 const server=await createServer({configFile:false,root:resolve(root,'cloudflare-preview'),optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,watch:null},appType:'custom'});t.after(()=>server.close());
 const {previewPlan}=await server.ssrLoadModule('/planner.mjs');
 const first=previewPlan('I need a truck from Maryland Mall to Ikeja City Mall tomorrow morning in Nigeria',{},new Date('2026-12-27T08:00:00Z'));
 assert.equal(first.intent.vehicleType,'truck');assert.equal(first.intent.pickup,'Maryland Mall');assert.equal(first.intent.destination,'Ikeja City Mall');assert.equal(first.intent.country,'NG');assert.equal(first.intent.departureDate,'2026-12-28');assert.equal(first.intent.departureWindow,'morning');assert.match(first.reply,/No driver search, booking, payment or external request/);
 const forbidden=previewPlan('Track my trip',first.intent);assert.match(forbidden.reply,/No real trips/);
 const incomplete=previewPlan('car');assert.ok(incomplete.missing.length>0);assert.match(incomplete.reply,/Which country/);
});
