import {createClient} from '@supabase/supabase-js';
import {createManagedStagingClient} from '../src/services/managed-staging.js';
const PROJECT_URL='http://127.0.0.1:54321';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const invalid=()=>Error('Synthetic managed authentication failed.');
export function createFaradSyntheticSdk({dev=false,mode='',origin='',fixtureOwner,fixtureEmail,publishableKey,authFetch=globalThis.fetch,apiFetch=globalThis.fetch}={}){
  if(dev!==true||mode!=='managed-staging'||origin!=='http://127.0.0.1:4173')throw Error('Managed SDK staging is disabled.');
  if(!UUID.test(fixtureOwner||'')||!/^fixture[-a-z0-9.]*@example\.invalid$/.test(fixtureEmail||'')||!/^sb_publishable_[A-Za-z0-9_-]{15,200}$/.test(publishableKey||''))throw invalid();
  // Fixed local stack only; never accept a cloud URL or service-role key.
  // Memory-only session; no browser storage, logs, callback tokens, or implicit refresh.
  const client=createClient(PROJECT_URL,publishableKey,{auth:{flowType:'pkce',persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},global:{fetch:authFetch}});
  const check=async p=>{try{const result=await p;if(result.error)throw invalid();return result.data;}catch{throw invalid();}};
  const who=async token=>{
    const {user}=await check(client.auth.getUser(token));
    if(user?.id!==fixtureOwner||user?.email!==fixtureEmail||user?.is_anonymous===true)throw invalid();
    return user;
  };
  const token=async()=>{
    const {session}=await check(client.auth.getSession());
    if(!session?.access_token)throw invalid();
    await who(session.access_token);
    const assurance=await check(client.auth.mfa.getAuthenticatorAssuranceLevel());
    if(assurance?.currentLevel!=='aal2')throw Error('AAL2 is required for managed staging.');
    return session.access_token;
  };
  const data=createManagedStagingClient({dev,mode,origin,fixtureOwner,getAccessToken:token,fetchImpl:apiFetch});
  return Object.freeze({
    async signIn(password){
      if(typeof password!=='string'||!password||password.length>256)throw invalid();
      const {session,user}=await check(client.auth.signInWithPassword({email:fixtureEmail,password}));
      try{if(!session?.access_token||user?.id!==fixtureOwner)throw invalid();await who(session.access_token);}catch(e){await client.auth.signOut({scope:'local'}).catch(()=>{});throw e;}
      return {assurance:(await check(client.auth.mfa.getAuthenticatorAssuranceLevel())).currentLevel};
    },
    async verifyTotp(factorId,code){
      if(!UUID.test(factorId||'')||!/^\d{6}$/.test(code||''))throw invalid();
      const {session}=await check(client.auth.getSession());if(!session?.access_token)throw invalid();await who(session.access_token);
      const factors=await check(client.auth.mfa.listFactors());
      if(!factors?.totp?.some(f=>f.id===factorId&&f.status==='verified'))throw invalid();
      await check(client.auth.mfa.challengeAndVerify({factorId,code}));
      await token();return {assurance:'aal2'};
    },
    async signOut(){await check(client.auth.signOut({scope:'local'}));},
    data
  });
}

// Review-only extension; never imported or mounted by the production web app.
import {createFaradReviewedLinkSdk} from './identity-link-client.mjs';
export function createFaradIdentityLinkPilot(options={}){return createFaradReviewedLinkSdk({...options,createClient});}
