// Test-only harness: exact Farad local production build with official Meta IWER.
// This is not a Quest device certification or store screenshot generator.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {build} from 'esbuild';

const tools=process.env.XR_TOOLS;assert.ok(tools,'XR_TOOLS must point to isolated test dependencies');
const {chromium}=createRequire(path.join(tools,'package.json'))('playwright');
const output=path.resolve('quest-iwer-evidence');
await fs.mkdir(output,{recursive:true});
const entry=await build({stdin:{resolveDir:tools,contents:`
  import {XRDevice,metaQuest3} from 'iwer';
  const device=new XRDevice(metaQuest3);
  device.installRuntime({forceInstall:true});
  device.stereoEnabled=false;
  window.__faradSim={device,requests:[],sessions:[],ended:0,frames:0,draws:0,labels:[],highlights:[],selects:0,canvasEvents:[],buttons:[],lastRect:null};
  // Only emulate installed-PWA capability detection, never digital goods/payment.
  Object.defineProperty(window,'getDigitalGoodsService',{configurable:true,value:()=>{throw Error('Digital Goods operations disabled in this local simulation')}});
  const t=window.__faradSim;
  const request=navigator.xr.requestSession.bind(navigator.xr);
  navigator.xr.requestSession=async (...args)=>{
    t.requests.push(args[0]);
    const session=await request(...args);
    t.sessions.push(session);
    session.addEventListener('end',()=>t.ended++);
    session.addEventListener('select',()=>t.selects++);
    const raf=session.requestAnimationFrame.bind(session);
    session.requestAnimationFrame=(callback)=>raf((time,frame)=>{t.frames++;callback(time,frame)});
    return session;
  };
  // IWER restores its saved canvas parent on session end; track browser DOM
  // operations so we only normalize an observed emulator reattachment.
  const remove=Element.prototype.remove;
  Element.prototype.remove=function(){if(this.classList?.contains('prae-headset-canvas'))t.canvasEvents.push({op:'remove',parent:this.parentElement?.tagName||null,connected:this.isConnected,emulatorParent:!!this.parentElement?.dataset?.webxr_runtime});return remove.call(this)};
  const append=Node.prototype.appendChild;
  Node.prototype.appendChild=function(node){if(node.classList?.contains('prae-headset-canvas'))t.canvasEvents.push({op:'append',from:node.parentElement?.tagName||null,to:this.tagName,emulatorParent:!!this.dataset?.webxr_runtime});return append.call(this,node)};
  const draw=WebGLRenderingContext.prototype.drawArrays;
  WebGLRenderingContext.prototype.drawArrays=function(...args){if(this.canvas.classList?.contains('prae-headset-canvas'))t.draws++;return draw.apply(this,args)};
  const fillText=CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText=function(text,...args){if(this.canvas.width===1024&&this.canvas.height===1024){t.labels.push(String(text));const r=t.lastRect;if(r&&Math.abs(args[0]-(r.x+r.w/2))<1&&Math.abs(args[1]-(r.y+r.h/2+9))<1)t.buttons.push({...r,label:String(text)});}return fillText.call(this,text,...args)};
  const fillRect=CanvasRenderingContext2D.prototype.fillRect;
  CanvasRenderingContext2D.prototype.fillRect=function(x,y,w,h){if(this.canvas.width===1024&&this.canvas.height===1024&&x===0&&y===0&&w===1024&&h===1024){t.labels=[];t.highlights=[];t.buttons=[];t.lastRect=null;}return fillRect.call(this,x,y,w,h)};
  const strokeRect=CanvasRenderingContext2D.prototype.strokeRect;
  CanvasRenderingContext2D.prototype.strokeRect=function(x,y,w,h){if(this.canvas.width===1024&&this.canvas.height===1024){t.lastRect={x,y,w,h};if(this.lineWidth===4)t.highlights.push({x,y,w,h});}return strokeRect.call(this,x,y,w,h)};
`},format:'iife',bundle:true,write:false,platform:'browser'});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const context=await browser.newContext({viewport:{width:2560,height:1440},deviceScaleFactor:1,serviceWorkers:'block'});
// No live-account auth, API submission, booking, payment or external data.
await context.route('**/*',r=>new URL(r.request().url()).origin==='http://127.0.0.1:4173'||r.request().url().startsWith('data:')?r.continue():r.abort());
await context.addInitScript({content:entry.outputFiles[0].text});
const page=await context.newPage();
const errors=[];page.on('pageerror',error=>{errors.push(error.message);console.log('PAGE ERROR',error.message)});page.on('console',msg=>{if(msg.type()==='error'||msg.type()==='warning')console.log('BROWSER',msg.text().slice(0,300));}); const results=[];
async function snapshot(name){
  const state=await page.evaluate(()=>{const t=window.__faradSim;return {requests:t.requests,sessions:t.sessions.length,ended:t.ended,frames:t.frames,draws:t.draws,labels:t.labels,highlights:t.highlights,selects:t.selects,canvasEvents:t.canvasEvents,canvas:!!document.querySelector('.prae-headset-canvas'),diagnostic:{url:location.href,body:document.body.innerText.slice(0,500),app:document.querySelector('#app')?.childElementCount,headsetStatus:document.querySelector('[data-headset-status]')?.textContent,installedApi:typeof window.getDigitalGoodsService,requestApi:typeof navigator.xr?.requestSession,supportApi:typeof navigator.xr?.isSessionSupported}}});
  results.push({name,...state});console.log(JSON.stringify(results.at(-1)));
  await page.screenshot({path:path.join(output,name+'.png')});
  return state;
}
const waitXR=async count=>{
  await page.waitForFunction(n=>{const t=window.__faradSim;return t?.sessions.length===n&&t.frames>=10&&t.draws>=10&&t.labels.includes('Farad')&&!!document.querySelector('.prae-headset-canvas')},count,{timeout:25000});
};
async function cleanEndedSession(n){
  await page.waitForFunction(n=>window.__faradSim.ended===n,n,{timeout:12000});
  if(await page.locator('.prae-headset-canvas').count()){
    const trace=await page.evaluate(()=>window.__faradSim.canvasEvents);
    const attachedIndex=trace.findIndex(e=>e.op==='append'&&e.emulatorParent);
    const removeIndex=trace.findLastIndex(e=>e.op==='remove'&&(e.connected||e.parent==='DIALOG'));
    const last=trace.at(-1);
    assert.ok(attachedIndex>=0&&removeIndex>attachedIndex&&trace.length-1>removeIndex&&last.op==='append'&&last.from===null&&last.to==='BODY'&&!last.emulatorParent,
      'A stale canvas is acceptable only if the app removed it and IWER explicitly restored its prior parent: '+JSON.stringify(trace));
    await snapshot('emulator-only-canvas-reattach-'+n);
    // The application already removed this element; IWER restore is specific
    // to its desktop compositor, not a production app behavior. No app state
    // or WebXR session is modified by this normalization.
    await page.locator('.prae-headset-canvas').evaluate(element=>element.remove());
    results.push({name:'IWER-only-restored-canvas-normalized-'+n,trace});
  }
  assert.equal(await page.locator('.prae-headset-canvas').count(),0);
}
async function selectLabel(label){
  // Actual app's remote-key navigation; labels and rectangles are read from
  // its live Canvas drawing calls, never used to construct a replacement UI.
  let found=false;
  for(let i=0;i<100;i++){
    await page.keyboard.press('Tab');
    await page.waitForTimeout(120);
    found=await page.evaluate(label=>{const t=window.__faradSim,b=t.buttons.find(x=>x.label===label);return !!b&&t.highlights.some(h=>h.x===b.x&&h.y===b.y)},label);
    if(found)break;
  }
  assert.ok(found,'Actual XR button not reached: '+label);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
}
async function galleryCapture(name,assertion){
  await page.waitForFunction(assertion,{},{timeout:15000});
  const framesBefore=await page.evaluate(()=>window.__faradSim.frames);
  await page.waitForFunction(n=>window.__faradSim.frames>n+8,framesBefore,{timeout:15000});
  const state=await snapshot(name);
  assert.equal(state.sessions,1);assert.equal(state.requests[0],'immersive-vr');assert.equal(state.ended,0);
  assert.ok(state.canvas&&state.draws>0);
}
try{
  await page.goto('http://127.0.0.1:4173/?xr=1#home',{waitUntil:'domcontentloaded'});
  await waitXR(1);
  // Natural in-space head movement: lean toward the existing panel by 0.55 m.
  // No camera/FOV alteration, cropping, scaling, simulated UI or decoration.
  await page.evaluate(()=>{window.__faradSim.device.position.z-=.55});
  await galleryCapture('01-simulator-guest-welcome',()=>window.__faradSim.labels.includes('Menu')&&window.__faradSim.labels.includes('Ask Farad ↗'));
  // Type an unsent, non-private hypothetical request using the app's XR input.
  await page.keyboard.type('To Yaba',{delay:45});
  await selectLabel('123 / @');
  await galleryCapture('02-simulator-unsent-transport-draft',()=>document.querySelector('[data-prae-guest-form] textarea,[data-prae-guest-form] input:not([type=hidden])')?.value==='To Yaba'&&window.__faradSim.labels.some(x=>x.includes('To Yaba'))&&window.__faradSim.labels.includes('More signs'));
  await selectLabel('More signs');
  await selectLabel('Letters');
  await selectLabel('Menu');
  await galleryCapture('03-simulator-headset-preferences',()=>window.__faradSim.labels.includes('Centre the view')&&window.__faradSim.labels.includes('Look to select: off'));
  await selectLabel('Sign in / account');
  await galleryCapture('04-simulator-account-login',()=>!!document.querySelector('#auth-form')&&window.__faradSim.labels.some(x=>x.startsWith('Active Email'))&&window.__faradSim.labels.includes('Login'));
  await selectLabel('Forgot Password?');
  await galleryCapture('05-simulator-password-recovery',()=>!!document.querySelector('dialog[open]')&&window.__faradSim.labels.some(x=>/reset|password/i.test(x)));
  await selectLabel('Back to login');
  await page.waitForFunction(()=>!document.querySelector('dialog[open]')&&window.__faradSim.labels.includes('Login'),{},{timeout:10000});
  await page.keyboard.press('Escape');
  await cleanEndedSession(1);
  assert.deepEqual(errors,[],'no uncaught page errors');
} catch(error) {
  await snapshot('failed-state').catch(()=>{});
  throw error;
} finally {
  await fs.writeFile(path.join(output,'report.json'),JSON.stringify({disclaimer:'Meta IWER desktop simulation only; no physical Quest or APK installation. Local build from exact hosted source; no external network operations by browser. Any IWER-only canvas restoration is separately traced and normalized, not hidden.',source:process.env.FARAD_SOURCE_SHA,iwer:'2.11.0',browser:'Playwright Chromium SwiftShader',results,errors},null,2));
  await browser.close();
}
