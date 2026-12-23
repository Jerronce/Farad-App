import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {applyFaradPolicy} from '../scripts/security/hosting-policy.mjs';
const source=JSON.parse(fs.readFileSync(new URL('../firebase.json',import.meta.url)));
test('Farad security overlay preserves routing, caching and authentication configuration without mutating its rollback snapshot',()=>{
 const live={cleanUrls:true,rewrites:[{glob:'/api/**',function:'existing-api'}],redirects:[{glob:'/old',location:'/'}],headers:[{glob:'**',headers:{'Cache-Control':'no-store','Permissions-Policy':'gyroscope=(self)','Content-Security-Policy':'old'}}]},before=structuredClone(live);
 const next=applyFaradPolicy(live,source);assert.deepEqual(live,before);assert.deepEqual(next.rewrites,before.rewrites);assert.deepEqual(next.redirects,before.redirects);assert.equal(next.headers[0].headers['Permissions-Policy'],'gyroscope=(self)');assert.equal(next.headers[0].headers['Cache-Control'],'no-store');assert.equal(next.headers.length,5);assert.ok(next.headers.at(-1).headers['Content-Security-Policy'].includes("script-src-attr 'none'"));
});
test('security config refuses a different site, missing security headers or weakened script rules',()=>{
 assert.throws(()=>applyFaradPolicy({headers:[]},{hosting:{...source.hosting,site:'prachat'}}));assert.throws(()=>applyFaradPolicy({},source));const bad=structuredClone(source);bad.hosting.headers[0].headers.find(h=>h.key==='Content-Security-Policy').value+="; script-src 'unsafe-inline'";
 // Duplicate script directives are not accepted as an alternate weak policy.
 bad.hosting.headers[0].headers.find(h=>h.key==='Content-Security-Policy').value=bad.hosting.headers[0].headers.find(h=>h.key==='Content-Security-Policy').value.replace("script-src 'self'","script-src 'unsafe-inline' 'self'");assert.throws(()=>applyFaradPolicy({headers:[]},bad));
});
