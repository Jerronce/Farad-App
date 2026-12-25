import staging from './staging.cjs';
import paymentStaging from './payment-staging.cjs';
import core from '../functions/logistics/core.cjs';
import routes from '../functions/logistics/http.cjs';
import providers from '../functions/logistics/providers.cjs';
import accounts from './google.cjs';
import database from './firestore.cjs';
import ecosystem from './ecosystem.cjs';
import groq from './groq.cjs';
import deletion from '../functions/logistics/account-deletion.cjs';
import operations from './operations.cjs';
const {createService,Fault}=core;const {createHandler}=routes;
const instances=new WeakMap();
function aiInterpreter(env){return {enabled:env.FARAD_AI_ENABLED==='true'&&Boolean(env.AI),async extract(message,previous){const result=await env.AI.run('@cf/meta/llama-3.1-8b-instruct',{max_tokens:256,messages:[{role:'system',content:'Extract a proposed ride, transport or delivery request in any country as one JSON object with only country, pickup, destination, departureDate, departureWindow, vehicleType, cargo, cargoKg, extraStop, arrivalDeadline. Keep any provided timeZone. Ask for the country when unclear. Today in UTC is '+new Date().toISOString().slice(0,10)+'. Never book, approve, grant access, choose prices or claim payment. Missing values must be empty. Preserve provided dates.'},{role:'user',content:JSON.stringify({message,previous})}]});const text=typeof result?.response==='string'?result.response:'';if(text.length>4000)return null;let value;try{value=JSON.parse(text.replace(/^\s*\x60\x60\x60(?:json)?|\x60\x60\x60\s*$/g,''));}catch{return null;}return Object.fromEntries(Object.entries(value).filter(([key])=>['country','pickup','destination','departureDate','departureWindow','vehicleType','cargo','cargoKg','extraStop','arrivalDeadline'].includes(key)));}};}
export function configureWorker(env,{fetchImpl=fetch}={}){
 const project=env.FARAD_FIREBASE_PROJECT_ID||'farad-5bc61';
 const google=accounts.googleAccess({credentials:env.FARAD_FIREBASE_SERVICE_ACCOUNT_JSON,fetchImpl});
 if(google.project()!==project)throw new Fault(503,'BACKEND_NOT_CONFIGURED','The secure backend project is not configured correctly.');
 const stage=paymentStaging.settings(env)||staging.settings(env);const rawStore=database.firestoreRest({project,google});const store=stage?staging.namespacedStore(rawStore,stage):rawStore;
 let bridge=stage?.paymentTestOnly?paymentStaging.syntheticEcosystem(rawStore,stage):null;if(env.PRAEHIRE_FIREBASE_SERVICE_ACCOUNT_JSON){const foreign=accounts.googleAccess({credentials:env.PRAEHIRE_FIREBASE_SERVICE_ACCOUNT_JSON,fetchImpl});const foreignProject=env.PRAEHIRE_FIREBASE_PROJECT_ID||'praehire-ai';if(foreign.project()!==foreignProject)throw new Fault(503,'ECOSYSTEM_SETUP_REQUIRED','Ecosystem account configuration is incomplete.');bridge=ecosystem.ecosystemProvisioner({project:foreignProject,google:foreign,store:database.firestoreRest({project:foreignProject,google:foreign})});}
 const usePhoton=env.FARAD_GEOCODER_PROVIDER==='photon',useGeoapify=env.FARAD_GEOCODER_PROVIDER==='geoapify';
 const provider=(useGeoapify?providers.geoapify:usePhoton?providers.photon:providers.nominatim)({store,quotaStore:rawStore,logger:entry=>console.log(JSON.stringify(entry)),enabled:env.FARAD_NOMINATIM_ENABLED==='true',apiKey:()=>env.GEOAPIFY_API_KEY||'',baseUrl:env.FARAD_GEOCODER_BASE_URL||(useGeoapify?'https://api.geoapify.com':usePhoton?'https://photon.komoot.io':'https://nominatim.openstreetmap.org'),fetchImpl});
 const service=createService({creditPurchasesEnabled:env.FARAD_CREDIT_PURCHASES_ENABLED==='true',store,geocoder:stage?staging.restrictedGeocoder(provider):provider,payments:providers.flutterwave({publicBaseUrl:stage?'https://farad-staging-21725079.netlify.app':'https://farad.praetechnologies.online',secret:()=>env.FLUTTERWAVE_SECRET_KEY||'',fetchImpl}),ecosystemProvisioner:bridge});
 // The presence of a driver profile is not operational service clearance.
 // Preserve old records and their lifecycle, but fail closed for new live trips.
 operations.guardNewBookings(service,env,Boolean(stage));
 service.accountDeletion=deletion.createAccountDeletion({store});
 const origins=['https://farad.praetechnologies.online','https://farad.web.app','https://farad.firebaseapp.com',...String(env.FARAD_ALLOWED_ORIGINS||'').split(',').map(value=>value.trim()).filter(value=>/^https:\/\//.test(value))];
 if(stage)service.stagingAccount=(actor,role)=>(stage.paymentTestOnly?paymentStaging:staging).account(store,actor,role);
 const verify=accounts.firebaseVerifier({project,google,fetchImpl});
 const interpreter=env.FARAD_AI_PROVIDER==='groq'?groq.createGroqInterpreter(env,{store:rawStore,fetchImpl}):aiInterpreter(env);
 const handler=createHandler({service,verifyIdToken:async(token,check,req)=>{const decoded=await verify(token,check);return stage?staging.stageIdentity(decoded,req,stage):decoded;},interpreter,webhookSecret:()=>env.FLUTTERWAVE_WEBHOOK_SECRET||'',sharedWebhookRouter:env.FARAD_SHARED_WEBHOOK_ROUTER==='true',origins,logger:entry=>console.log(JSON.stringify(entry))});
 return {handler,service};
}
function json(body,status=200,headers={}){return new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});}
export default {async fetch(request,env){
 const route=new URL(request.url).pathname.replace(/^\/api\/farad/,'')||'/';
 const origin=request.headers.get('Origin');const allowed=['https://farad.praetechnologies.online','https://farad.web.app','https://farad.firebaseapp.com',...String(env.FARAD_ALLOWED_ORIGINS||'').split(',').map(value=>value.trim()).filter(value=>/^https:\/\//.test(value))];
 if(origin&&!allowed.includes(origin))return json({ok:false,error:{code:'ORIGIN_NOT_ALLOWED',message:'This origin is not allowed.'}},403);
 const cors=origin?{'Access-Control-Allow-Origin':origin,'Vary':'Origin'}:{};
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...cors,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type,Authorization,X-Farad-Test-Persona','Access-Control-Max-Age':'600'}});
 if(route==='/health'&&request.method==='GET')return json({service:'farad-logistics',version:2,infrastructure:'free-tier-only',environment:['staging','payment-staging'].includes(env.FARAD_DEPLOYMENT_ENV)?env.FARAD_DEPLOYMENT_ENV:'production-candidate',fixtureOnly:['staging','payment-staging'].includes(env.FARAD_DEPLOYMENT_ENV),paymentsTestOnly:env.FARAD_DEPLOYMENT_ENV==='payment-staging',syntheticEcosystem:env.FARAD_DEPLOYMENT_ENV==='payment-staging',releaseId:/^[a-f0-9]{64}$/.test(env.FARAD_RELEASE_ID||'')?env.FARAD_RELEASE_ID:'local-candidate',geocoderConfigured:env.FARAD_NOMINATIM_ENABLED==='true',billingConfigured:Boolean(env.FLUTTERWAVE_SECRET_KEY)&&env.FARAD_PAYMENT_POLICY_CONFIRMED==='true',ecosystemConfigured:Boolean(env.PRAEHIRE_FIREBASE_SERVICE_ACCOUNT_JSON),aiConfigured:groq.configured(env)||(Boolean(env.AI)&&env.FARAD_AI_ENABLED==='true'),documentStorageAvailable:false,externalSupplierConfigured:false},200,cors);
 if(/^\/payments(?:\/|$)/.test(route)&&env.FARAD_PAYMENT_POLICY_CONFIRMED!=='true')return json({ok:false,error:{code:'PAYMENT_SETUP_PENDING',message:'Secure payment setup is awaiting verification. No payment or subscription change has been made.'}},503,cors);
 try{if(!instances.has(env))instances.set(env,configureWorker(env));const {handler}=instances.get(env);let body={};if(request.method==='POST'){if(!request.headers.get('Content-Type')?.startsWith('application/json'))throw new Fault(400,'INVALID_BODY','Use a small JSON request.');if(Number(request.headers.get('Content-Length'))>16384)throw new Fault(413,'INVALID_BODY','Use a request smaller than 16 KB.');const reader=request.body?.getReader();let size=0;const chunks=[];if(reader){while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>16384){await reader.cancel();throw new Fault(413,'INVALID_BODY','Use a request smaller than 16 KB.');}chunks.push(value);}}const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}const text=new TextDecoder().decode(bytes);try{body=JSON.parse(text);}catch{throw new Fault(400,'INVALID_BODY','Use a valid JSON request.');}}
 const headers=Object.fromEntries(request.headers);let response;let status=200;const responseHeaders={...cors};const res={setHeader(key,value){responseHeaders[key]=value;return this;},status(value){status=value;return this;},json(value){response=json(value,status,responseHeaders);return response;},end(){response=new Response(null,{status,headers:responseHeaders});return response;}};await handler({method:request.method,path:new URL(request.url).pathname,url:request.url,headers,body},res);return response||json({ok:false,error:{code:'INTERNAL_ERROR',message:'The request could not be completed.'}},500,cors);
 }catch(error){return json({ok:false,error:{code:error instanceof Fault?error.code:'BACKEND_UNAVAILABLE',message:error instanceof Fault?error.message:'The secure service is temporarily unavailable. No booking or payment is implied.'}},error instanceof Fault?error.status:503,cors);}
}};
