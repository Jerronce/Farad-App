// Optional hosting adapter only. Existing Farad auth/billing/storage core is reused.
import gateway from '../workers/index.mjs';
const allowed=['FARAD_FIREBASE_PROJECT_ID','PRAEHIRE_FIREBASE_PROJECT_ID','FARAD_FIREBASE_SERVICE_ACCOUNT_JSON','PRAEHIRE_FIREBASE_SERVICE_ACCOUNT_JSON','FLUTTERWAVE_SECRET_KEY','FLUTTERWAVE_WEBHOOK_SECRET','FARAD_ALLOWED_ORIGINS','FARAD_DEPLOYMENT_ENV','FARAD_STAGING_NAMESPACE','FARAD_STAGING_OWNER_UIDS','FARAD_PAYMENT_MODE','FARAD_PAYMENT_POLICY_CONFIRMED','FARAD_NOMINATIM_ENABLED','FARAD_GEOCODER_BASE_URL','FARAD_RELEASE_ID','GEOAPIFY_API_KEY','FARAD_CREDIT_PURCHASES_ENABLED','FARAD_AI_ENABLED','FARAD_AI_PROVIDER','GROQ_API_KEY','FARAD_GROQ_MODEL','FARAD_GROQ_FREE_TIER_CONFIRMED'];
export function createCandidateHandler(environment){
 const env=Object.freeze({...Object.fromEntries(allowed.map(key=>[key,environment[key]||''])),FARAD_GEOCODER_PROVIDER:'geoapify',FARAD_INFRA_TIER:'free'});
 return request=>{const url=new URL(request.url);url.pathname=url.pathname.replace(/^\/functions\/v1\/farad(?=\/|$)/,'').replace(/^\/farad(?=\/|$)/,'')||'/';return gateway.fetch(new Request(url,request),env);};
}
if(typeof Deno!=='undefined'&&typeof Deno.serve==='function')Deno.serve(createCandidateHandler(Object.fromEntries(allowed.map(key=>[key,Deno.env.get(key)||'']))));
