import {makeRuntime} from '../lib/runtime.js';
import {platformRequest} from './platform.mjs';
const names=['FARAD_PRODUCTION_PRAEHIRE_SERVICE_ACCOUNT_JSON','FARAD_PRODUCTION_FIREBASE_SERVICE_ACCOUNT_JSON','FARAD_PRODUCTION_GROQ_API_KEY','FARAD_PRODUCTION_GROQ_FREE_TIER_CONFIRMED','MCP_API_KEY_SHA256','MCP_STAGE_OWNER_UID_SHA256'];
if(typeof Deno!=='undefined'){const runtime=makeRuntime({...Object.fromEntries(names.map(n=>[n,Deno.env.get(n)||''])),MCP_STAGE:'true'});Deno.serve(request=>runtime.handler(platformRequest(request)));}
