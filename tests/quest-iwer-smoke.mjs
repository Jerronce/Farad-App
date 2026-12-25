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
  window.__faradSim={device,requests:[],sessions:[],ended:0,frames:0,draws:0,labels:[],highlights:[],selects:0};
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
  const draw=WebGLRenderingContext.prototype.drawArrays;
  WebGLRenderingContext.prototype.drawArrays=function(...args){if(this.canvas.classList?.contains('prae-headset-canvas'))t.draws++;return draw.apply(this,args)};
  const fillText=CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText=function(text,...args){if(this.canvas.width===1024&&this.canvas.height===1024)t.labels.push(String(text));return fillText.call(this,text,...args)};
  const fillRect=CanvasRenderingContext2D.prototype.fillRect;
  CanvasRenderingContext2D.prototype.fillRect=function(x,y,w,h){if(this.canvas.width===1024&&this.canvas.height===1024&&x===0&&y===0&&w===1024&&h===1024){t.labels=[];t.highlights=[];}return fillRect.call(this,x,y,w,h)};
  const strokeRect=CanvasRenderingContext2D.prototype.strokeRect;
  CanvasRenderingContext2D.prototype.strokeRect=function(x,y,w,h){if(this.canvas.width===1024&&this.canvas.height===1024&&this.lineWidth===4)t.highlights.push({x,y,w,h});return strokeRect.call(this,x,y,w,h)};
`},format:'iife',bundle:true,write:false,platform:'browser'});
const browser=await chromium.launch({headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const context=await browser.newContext({viewport:{width:2560,height:1440},deviceScaleFactor:1,serviceWorkers:'block'});
// No live-account auth, API submission, booking, payment or external data.
await context.route('**/*',r=>new URL(r.request().url()).origin==='http://127.0.0.1:4173'||r.request().url().startsWith('data:')?r.continue():r.abort());
await context.addInitScript({content:entry.outputFiles[0].text});
const page=await context.newPage();
const errors=[];page.on('pageerror',error=>{errors.push(error.message);console.log('PAGE ERROR',error.message)});page.on('console',msg=>{if(msg.type()==='error'||msg.type()==='warning')console.log('BROWSER',msg.text().slice(0,300));}); const results=[];
async function snapshot(name){
  const state=await page.evaluate(()=>{const t=window.__faradSim;return {requests:t.requests,sessions:t.sessions.length,ended:t.ended,frames:t.frames,draws:t.draws,labels:t.labels,highlights:t.highlights,selects:t.selects,canvas:!!document.querySelector('.prae-headset-canvas'),diagnostic:{url:location.href,body:document.body.innerText.slice(0,500),app:document.querySelector('#app')?.childElementCount,headsetStatus:document.querySelector('[data-headset-status]')?.textContent,installedApi:typeof window.getDigitalGoodsService,requestApi:typeof navigator.xr?.requestSession,supportApi:typeof navigator.xr?.isSessionSupported}}});
  results.push({name,...state});console.log(JSON.stringify(results.at(-1)));
  await page.screenshot({path:path.join(output,name+'.png')});
  return state;
}
const waitXR=async count=>{
  await page.waitForFunction(n=>{const t=window.__faradSim;return t?.sessions.length===n&&t.frames>=10&&t.draws>=10&&t.labels.includes('Farad')&&!!document.querySelector('.prae-headset-canvas')},count,{timeout:25000});
};
try{
  await page.goto('http://127.0.0.1:4173/?xr=1#home',{waitUntil:'domcontentloaded'});
  await waitXR(1);
  let initial=await snapshot('01-simulated-auto-launch');
  assert.deepEqual(initial.requests,['immersive-vr']);
  assert.ok(initial.labels.includes('Menu')&&initial.labels.includes('Exit'));
  // Focus is driven by the UI's real remote-navigation key handlers.
  for(let i=0;i<100;i++){
    await page.keyboard.press('Tab');
    await page.waitForTimeout(100);
    if(await page.evaluate(()=>window.__faradSim.highlights.some(b=>b.x===770&&b.y===14)))break;
  }
  assert.ok(await page.evaluate(()=>window.__faradSim.highlights.some(b=>b.x===770&&b.y===14)),'XR menu reached by keyboard navigation');
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>window.__faradSim.labels.includes('Centre the view'),{},{timeout:10000});
  await snapshot('02-simulated-settings-menu');
  // Exercise actual IWER visibility state changes; do not emulate the app itself.
  await page.evaluate(()=>window.__faradSim.device.updateVisibilityState('visible-blurred'));
  await page.waitForTimeout(250);
  await page.evaluate(()=>window.__faradSim.device.updateVisibilityState('visible'));
  const previousFrames=await page.evaluate(()=>window.__faradSim.frames);
  await page.waitForFunction(n=>window.__faradSim.frames>n+10,previousFrames,{timeout:12000});
  await snapshot('03-simulated-resumed-session');
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>window.__faradSim.ended===1&&!document.querySelector('.prae-headset-canvas'),{},{timeout:12000});
  await snapshot('04-simulated-normal-view-after-exit');
  const before=await page.evaluate(()=>window.__faradSim.frames);
  await page.locator('[data-headset="auto"]').first().scrollIntoViewIfNeeded();
  await page.locator('[data-headset="auto"]').first().click();
  await waitXR(2);
  await page.waitForFunction(n=>window.__faradSim.frames>n+10,before,{timeout:12000});
  const again=await snapshot('05-simulated-manual-reentry');
  assert.equal(again.requests.length,2);
  // Move headset position/recenter via real IWER runtime.
  await page.evaluate(()=>{const d=window.__faradSim.device;d.position.x=.12;d.recenter();});
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>window.__faradSim.ended===2&&!document.querySelector('.prae-headset-canvas'),{},{timeout:12000});
  results.push({name:'clean-second-exit',passed:true});
  assert.deepEqual(errors,[],'no uncaught page errors');
} catch(error) {
  await snapshot('failed-state').catch(()=>{});
  throw error;
} finally {
  await fs.writeFile(path.join(output,'report.json'),JSON.stringify({disclaimer:'Meta IWER desktop simulation only; no physical Quest or APK installation. Local build from exact hosted source; no external network operations by browser.',source:process.env.FARAD_SOURCE_SHA,iwer:'2.11.0',browser:'Playwright Chromium SwiftShader',results,errors},null,2));
  await browser.close();
}
