// Actual source extracts evaluated inside a controlled VM. No browser side effects,
// network, OAuth, provider accounts, checkout or credentials. No production imports changed.
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {hostedCheckoutUrl} from '../../src/apiCheckout.js';

const main=readFileSync(new URL('../../src/main.js',import.meta.url),'utf8');
const concierge=readFileSync(new URL('../../src/concierge.js',import.meta.url),'utf8');
function extract(source,start,end){
 const from=source.indexOf(start),to=source.indexOf(end,from+start.length);
 assert.ok(from>=0&&to>from,'Expected source boundary changed');
 return source.slice(from,to).replaceAll("await import('./concierge.js')","__company");
}
const requestSrc=extract(main,'async function apiAccountRequest(', '\nasync function handleRotateApiKey(');
const checkoutSrc=extract(main,'async function handleApiPlanCheckout(', '\nasync function handleDashboardLookup(');
const dashboardSrc=extract(main,'async function loadDashboardAccess(', '\nfunction renderDashboardSubscription(');
const consentSrc=extract(concierge,'async function approve(', "\n$('company-allow').onclick");
const A={uid:'fixture-a',token:'fixture-a-token'}, B={uid:'fixture-b',token:'fixture-b-token'};
function setup(){
 let identity=A,epoch=0,authCalls=0;const requests=[],messages=[],renders=[],redirects=[],stored=new Map(),feedback={textContent:''};
 let onAuth=()=>{},handler=()=>Response.json({status:'none',pending_checkouts:[]}),deny=false;
 const company={async requireCompanyAccount(){const n=++authCalls;onAuth(n);if(deny)throw Error('Verify your email first.');return identity;},companyAccountEpoch:()=>epoch};
 const context={__company:company,API_BASE_URL:'https://fixture.invalid',fetch:async(url,options)=>{
  const path=new URL(url).pathname;requests.push({path,method:options.method,auth:options.headers.Authorization,body:options.body?JSON.parse(options.body):null});return handler(path,options);
 },describeApiError:(data,fallback)=>data.error||fallback,renderDashboardSubscription:d=>renders.push(d),setDashboardMessage:m=>messages.push(m),
 apiPlans:[{id:'fixture-plan',priceUsd:1}],hostedCheckoutUrl,location:{assign:u=>redirects.push(u)},localStorage:{setItem:(k,v)=>stored.set(k,v)},
 showIssuedKey:()=>{},document:{querySelector:()=>null},URL};
 const functions=runInNewContext(requestSrc+checkoutSrc+dashboardSrc+'\n({ apiAccountRequest, handleApiPlanCheckout, loadDashboardAccess })',context);
 return {...functions,requests,messages,renders,redirects,stored,feedback,button:{dataset:{planId:'fixture-plan'},textContent:'Choose',disabled:false,parentElement:{querySelector:()=>feedback}},
  switchTo:v=>{identity=v;epoch++;},onAuth:f=>{onAuth=f;},onRequest:f=>{handler=f;},refuse:()=>{deny=true;}};
}
test('actual account request refuses unverified identity and drops stale response',async()=>{
 const s=setup();s.refuse();await assert.rejects(s.apiAccountRequest('/account'),/Verify/);assert.equal(s.requests.length,0);
 const x=setup();x.onRequest(()=>{x.switchTo(B);return Response.json({status:'active'});});await assert.rejects(x.apiAccountRequest('/account'),/account changed/i);
});
test('actual dashboard authoritative account status stays pending after payment refusal; no invented entitlement',async()=>{
 const s=setup();s.onRequest(path=>path.endsWith('/billing/verify')?Response.json({error:'Payment not verified'},{status:403}):Response.json({status:'none',pending_checkouts:[{reference:'fixture-ref'}]}));
 await s.loadDashboardAccess('fixture-ref',true);assert.deepEqual(s.requests.map(x=>x.path),['/api/v1/billing/verify','/api/v1/account']);
 assert.equal(s.renders[0].status,'none');assert.equal(s.renders[0].api_key,undefined);assert.match(s.messages.at(-1),/Payment not verified/);
 const noRef=setup();await noRef.loadDashboardAccess('',false);assert.deepEqual(noRef.requests.map(x=>x.path),['/api/v1/account']);
});
test('actual checkout rejects unsafe link and restores UI without navigation',async()=>{
 const s=setup();s.onRequest(()=>Response.json({reference:'fixture-ref',payment_link:'https://unsafe.invalid/'}));
 await s.handleApiPlanCheckout({currentTarget:s.button});assert.equal(s.redirects.length,0);assert.equal(s.button.disabled,false);assert.equal(s.button.textContent,'Choose');assert.match(s.feedback.textContent,/could not be verified/);
});
test('actual checkout rehearsal exposes account switch blocker before migration',async()=>{
 const s=setup();s.onAuth(n=>{if(n===2)s.switchTo(B);});s.onRequest(()=>Response.json({reference:'fixture-b-ref',payment_link:'https://checkout.flutterwave.com/fixture'}));
 await s.handleApiPlanCheckout({currentTarget:s.button});
 assert.equal(s.requests[0].auth,'Bearer '+B.token);
 assert.equal(s.stored.get('prae_api_reference:'+A.uid),'fixture-b-ref','Observed current source cross-identity local reference race; fix before live migration');
});
test.todo('production checkout must bind reference, API request and navigation to one unchanged account epoch');
function consent({callback='https://client.invalid/callback',signed=true}={}){
 const notes=[],calls=[],redirects=[],button={disabled:false};
 const user=signed?{emailVerified:true,getIdToken:async()=>A.token}:null;
 const context={user,requestId:'R'.repeat(43),notice:m=>notes.push(m),$:()=>button,api:async(path,opts)=>{calls.push({path,opts});return {redirect:callback};},location:{assign:u=>redirects.push(u)},URL};
 const approve=runInNewContext(consentSrc+'\napprove',context);
 return {approve,notes,calls,redirects,button};
}
test('actual MCP consent refusal sends approve=false only to controlled transport; unsafe callback refused',async()=>{
 const s=consent();await s.approve(false);assert.equal(s.calls[0].path,'/oauth/approve');assert.equal(s.calls[0].opts.body.approve,false);assert.equal(s.calls[0].opts.token,A.token);assert.equal(s.redirects.length,1);
 const anonymous=consent({signed:false});await anonymous.approve(true);assert.equal(anonymous.calls.length,0);assert.match(anonymous.notes[0],/Sign in/);
 const invalid=consent({callback:'javascript:alert(1)'});await invalid.approve(true);assert.equal(invalid.redirects.length,0);assert.match(invalid.notes[0],/Invalid callback/);
});
test.todo('production MCP consent must fence the account epoch and verify approved exact callback origin before navigation');
