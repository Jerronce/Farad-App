import {defineConfig} from 'vite';
import path from 'node:path';
import {once,previewIndex,finishPreview} from './preview-build.mjs';
export default defineConfig({
 resolve:{alias:{'@supabase/supabase-js':path.resolve('staging/cloudflare-preview/auth-sdk/node_modules/@supabase/supabase-js')}},
 plugins:[{name:'company-cloudflare-preview',enforce:'pre',transform(source,id){
  if(!id.endsWith('/src/main.js'))return;
  let s=source;
  s=once(s,'<main id="main">','<main id="main"><aside class="section is-visible" role="status" id="migration-preview-notice">Company migration preview only. Existing public showcase and product catalog are visible. API keys, billing, contact submission, live AI and protected account/admin features are disabled.</aside>','banner');
  s=once(s,'handleBillingReturn();','/* Preview never verifies payment callbacks. */','billing return');
  s=once(s,'if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});','/* Preview never registers a service worker. */','SW');
  s=s.replaceAll("import('./concierge.js')","import('../staging/cloudflare-preview/preview-concierge.mjs')");
  if(s.includes("import('./concierge.js')"))throw Error('Legacy concierge import survived');
  s=once(s,'function bindContactForm() {','function bindContactForm() { return;','contact events');
  s=once(s,'function bindApiProduct() {','function bindApiProduct() { return;','API events');
  s=once(s,'async function handlePraeFormSubmit(event) {','async function handlePraeFormSubmit(event) { event.preventDefault();return;','contact transport');
  const line=s.split('\n').find(l=>l.startsWith('async function apiAccountRequest('));
  if(!line)throw Error('API account request source absent');
  s=once(s,line,"async function apiAccountRequest(){throw Error('Developer account and billing disabled in migration preview.');}",'API network');
  return s;
 },transformIndexHtml:previewIndex,closeBundle:finishPreview}],
 build:{outDir:'dist-cloudflare-preview',emptyOutDir:true,sourcemap:false,assetsInlineLimit:4096,rollupOptions:{output:{manualChunks:undefined}}}
});
