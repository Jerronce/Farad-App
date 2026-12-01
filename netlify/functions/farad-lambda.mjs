// Prebuilt Lambda upload adapter. It delegates all behavior to the same reviewed core.
import farad from './farad.mjs';
export async function handler(event){
 const headers=event.headers||{},host=headers.host||'staging.invalid';
 let path=event.rawPath||event.path||'/';
 if(path.startsWith('/.netlify/functions/farad'))path='/api/farad'+path.slice('/.netlify/functions/farad'.length);
 const response=await farad(new Request('https://'+host+path,{method:event.httpMethod||'GET',headers,...(!['GET','HEAD'].includes(event.httpMethod||'GET')?{body:event.isBase64Encoded?Buffer.from(event.body||'','base64'):event.body||''}:{})}));
 return {statusCode:response.status,headers:Object.fromEntries(response.headers),body:await response.text()};
}
