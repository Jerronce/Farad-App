export const ORIGIN='https://farad.praetechnologies.online';
export const CALLBACK=ORIGIN+'/migration/identity';
const PROJECT='farad-5bc61', AUTH_DOMAIN=PROJECT+'.firebaseapp.com';
const fail=()=>new Error('SOURCE_ACCOUNT_UNAVAILABLE');
export function sourceConfiguration(environment,location){
 if(location?.origin!==ORIGIN||location.pathname!=='/migration/identity'||environment?.FARAD_STAGE_MODE===true||environment?.VITE_FIREBASE_PROJECT_ID!==PROJECT||environment?.VITE_FIREBASE_AUTH_DOMAIN!==AUTH_DOMAIN)throw fail();
 const apiKey=environment.VITE_FIREBASE_API_KEY,appId=environment.VITE_FIREBASE_APP_ID;
 if(!/^AIza[A-Za-z0-9_-]{35}$/.test(apiKey??'')||!/^1:[0-9]+:web:[a-f0-9]+$/i.test(appId??''))throw fail();
 return {apiKey,appId,projectId:PROJECT,authDomain:AUTH_DOMAIN};
}
export async function confirmFreshGoogleSource({auth,reauthenticate,now=Date.now}){
 const before=auth.currentUser,uid=before?.uid;
 if(!uid||before.emailVerified!==true||!before.providerData?.some(x=>x.providerId==='google.com'))throw fail();
 const result=await reauthenticate(before);
 const after=auth.currentUser;
 if(result?.user?.uid!==uid||after?.uid!==uid||after.emailVerified!==true)throw fail();
 const token=await after.getIdTokenResult(true);
 const authTime=Date.parse(token.authTime);
 if(auth.currentUser?.uid!==uid||!Number.isFinite(authTime)||authTime>now()+5000||now()-authTime>300000||token.claims?.aud!==PROJECT||token.claims?.iss!=='https://securetoken.google.com/'+PROJECT||token.claims?.sub!==uid)throw fail();
 return {uid}; // raw Firebase token never leaves SDK or enters DOM/storage/URL
}
export function parseCallback(url){
 const u=new URL(url);if(u.origin!==ORIGIN||u.pathname!=='/migration/identity')throw fail();
 if(!u.search&&!u.hash)return null;
 const code=u.searchParams.get('code');
 if(u.hash||u.searchParams.getAll('code').length!==1||[...u.searchParams.keys()].some(k=>k!=='code')||!/^[A-Za-z0-9_-]{8,200}$/.test(code??''))throw fail();
 return code;
}
