import {fail} from './fault.js';
export const METADATA_POLICY=2;
const TRUSTED=['grok.com','chatgpt.com','claude.ai','cursor.com','vscode.dev','antigravity.google'];
export function metadataUrl(clientId){
 let u;try{u=new URL(clientId);}catch{fail(400,'invalid_client','Use an official metadata URL or register this client.');}
 if(u.protocol!=='https:'||u.username||u.password||u.hash||u.search||u.port||!TRUSTED.includes(u.hostname))fail(400,'invalid_client','Use an official metadata URL or register this client.');
 if(u.hostname==='chatgpt.com'&&!/^\/oauth\/(?:codex\/)?(?:[A-Za-z0-9_-]{1,128}\/)?client\.json$/.test(u.pathname))fail(400,'invalid_client','Use the official ChatGPT or Codex client metadata document.');
 if(u.hostname==='antigravity.google'&&u.pathname!=='/oauth/client-metadata.json')fail(400,'invalid_client','Use the official Antigravity client metadata document.');
 return u;
}
export function publicClientMethod(data){
 const advertised=data.token_endpoint_auth_methods_supported;
 if(advertised!==undefined&&(!Array.isArray(advertised)||!advertised.length||advertised.length>8||advertised.some(m=>typeof m!=='string'||m.length>60)))fail(400,'invalid_client_metadata','Client authentication methods must be a bounded list.');
 const supported=advertised??[data.token_endpoint_auth_method??'none'];
 if(!supported.includes('none'))fail(400,'invalid_client_metadata','This server requires a public client that supports PKCE without a client secret.');
 return 'none';
}
export function matchesRedirect(client,requested){
 if(client.redirectUris.includes(requested))return true;
 if(!client.loopbackDynamicPorts)return false;
 let actual;try{actual=new URL(requested);}catch{return false;}
 if(actual.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(actual.hostname)||actual.username||actual.password||actual.hash)return false;
 return client.redirectUris.some(value=>{const registered=new URL(value);return registered.protocol==='http:'&&!registered.port&&registered.hostname===actual.hostname&&registered.pathname===actual.pathname&&registered.search===actual.search;});
}
export function metadataExpiry(headers,now){
 const control=headers.get('Cache-Control')||'';if(/\b(?:no-store|no-cache)\b/i.test(control))return now;
 const seconds=Number(control.match(/(?:^|,)\s*max-age=(\d+)/i)?.[1]??3600);return now+Math.min(seconds,3600)*1000;
}
