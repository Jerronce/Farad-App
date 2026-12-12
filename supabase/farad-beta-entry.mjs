import beta from '../workers/beta.cjs';
import accounts from '../workers/google.cjs';
import database from '../workers/firestore.cjs';
import staging from '../workers/staging.cjs';
import groq from '../workers/groq.cjs';
import core from '../functions/logistics/core.cjs';
const origins=['https://farad.praetechnologies.online','https://farad.web.app','https://farad.firebaseapp.com'];
export function createBetaHandler(input,{makeBeta}={}){
 let app;
 return async request=>{
  const origin=request.headers.get('Origin'),headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...(origins.includes(origin)?{'Access-Control-Allow-Origin':origin,Vary:'Origin'}:{})};
  const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers});
  try{
   if(origin&&!origins.includes(origin))throw new core.Fault(403,'ORIGIN_NOT_ALLOWED','This origin is not allowed.');
   const route=new URL(request.url).pathname.replace(/^\/(?:functions\/v1\/)?farad-beta(?=\/|$)/,'').replace(/^\/api\/farad/,'')||'/';
   if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type,Authorization'}});
   if(route==='/health'&&request.method==='GET')return json({service:'farad-volunteer-beta',simulationOnly:true,paymentsEnabled:false,realTripsEnabled:false,namespaceVersion:'2026-12-10'});
   if(!['GET','POST'].includes(request.method))throw new core.Fault(405,'METHOD_NOT_ALLOWED','Use a supported action.');
   const token=request.headers.get('Authorization')?.match(/^Bearer (\S+)$/)?.[1];if(!token)throw new core.Fault(401,'AUTH_REQUIRED','Sign in to join the beta.');
   if(!app){if(makeBeta)app=makeBeta();else{const google=accounts.googleAccess({credentials:input.FARAD_PRODUCTION_FIREBASE_SERVICE_ACCOUNT_JSON});if(google.project()!=='farad-5bc61')throw new core.Fault(503,'BETA_NOT_CONFIGURED','The volunteer beta is not available yet.');const rawStore=database.firestoreRest({project:'farad-5bc61',google});const scoped=staging.namespacedStore(rawStore,{prefix:beta.PREFIX});const interpreter=groq.createGroqInterpreter({FARAD_AI_ENABLED:input.FARAD_PRODUCTION_AI_ENABLED,FARAD_AI_PROVIDER:'groq',GROQ_API_KEY:input.FARAD_PRODUCTION_GROQ_API_KEY,FARAD_GROQ_MODEL:input.FARAD_PRODUCTION_GROQ_MODEL,FARAD_GROQ_FREE_TIER_CONFIRMED:input.FARAD_PRODUCTION_GROQ_FREE_TIER_CONFIRMED,FARAD_DEPLOYMENT_ENV:'beta'},{store:scoped});app=beta.createBeta({rawStore,verify:accounts.firebaseVerifier({project:'farad-5bc61',google}),interpreter});}}
   let actor;try{actor=await app.identity(token);}catch(e){if(e instanceof core.Fault)throw e;throw new core.Fault(401,'AUTH_REQUIRED','Your session expired. Sign in again.');}
   let body={};if(request.method==='POST'){
    if(!request.headers.get('Content-Type')?.startsWith('application/json'))throw new core.Fault(400,'INVALID_BODY','Use a JSON request.');
    const reader=request.body?.getReader(),chunks=[];let size=0;if(reader)while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>8192){await reader.cancel();throw new core.Fault(413,'INVALID_BODY','Keep your request under 8 KB.');}chunks.push(value);}
    const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}try{body=JSON.parse(new TextDecoder().decode(bytes));}catch{throw new core.Fault(400,'INVALID_BODY','Use valid JSON.');}if(!body||typeof body!=='object'||Array.isArray(body))throw new core.Fault(400,'INVALID_BODY','Use a JSON object.');
   }
   return json({ok:true,simulationOnly:true,...await app.request(actor,route,request.method,body)});
  }catch(e){return json({ok:false,simulationOnly:true,error:{code:e instanceof core.Fault?e.code:'BETA_UNAVAILABLE',message:e instanceof core.Fault?e.message:'The beta could not finish that action. Check its status before retrying.'}},e instanceof core.Fault?e.status:503);}
 };
}
if(typeof Deno!=='undefined'&&typeof Deno.serve==='function')Deno.serve(createBetaHandler(Object.fromEntries(['FARAD_PRODUCTION_FIREBASE_SERVICE_ACCOUNT_JSON','FARAD_PRODUCTION_AI_ENABLED','FARAD_PRODUCTION_GROQ_API_KEY','FARAD_PRODUCTION_GROQ_MODEL','FARAD_PRODUCTION_GROQ_FREE_TIER_CONFIRMED'].map(k=>[k,Deno.env.get(k)||'']))));
