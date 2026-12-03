const PRODUCTION_API='https://ghilioncpsqcaixzppid.supabase.co/functions/v1/farad-production/api/farad';
const RECONNECT='We could not load your Farad data. Refresh the page and try again.';
export function resolveApiBase({buildValue='',runtimeValue='',hostname=''}){
 const configured=String(buildValue||runtimeValue||'').trim();
 // Older cached runtime files did not include the external API origin. A
 // Firebase SPA fallback is HTML, never an authenticated API response.
 if(['farad.web.app','farad.firebaseapp.com'].includes(hostname)&&(!configured||configured==='/api/farad'||configured==='/api/farad/'))return PRODUCTION_API;
 return (configured||'/api/farad').replace(/\/$/,'');
}
export function assertApiResponse(route,result,contentType='application/json',method='GET'){
 if(!String(contentType).toLowerCase().includes('application/json')||!result||typeof result!=='object'||Array.isArray(result)||result.ok!==true)throw Error(RECONNECT);
 if(route==='/bookings'&&(method==='GET'?!Array.isArray(result.bookings):typeof result.id!=='string'))throw Error(RECONNECT);
 if(route==='/quotes'&&!Array.isArray(result.quotes))throw Error(RECONNECT);
 if(route==='/intent'&&(!result.intent||typeof result.intent!=='object'||!Array.isArray(result.missing)))throw Error(RECONNECT);
 if(route==='/subscription'&&(!result.usage||!result.limits||typeof result.planId!=='string'))throw Error(RECONNECT);
 return result;
}
