import {createWebHandler} from './runtime.mjs';
const keys=['FARAD_PRODUCTION_FIREBASE_SERVICE_ACCOUNT_JSON','FARAD_PRODUCTION_GROQ_API_KEY','FARAD_PRODUCTION_GROQ_FREE_TIER_CONFIRMED','FARAD_PRODUCTION_GROQ_MODEL'];
if(typeof Deno!=='undefined')Deno.serve(createWebHandler(Object.fromEntries(keys.map(k=>[k,Deno.env.get(k)||''])),{testOnly:true}));
