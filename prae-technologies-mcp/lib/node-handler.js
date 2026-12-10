import {makeRuntime} from './runtime.js';
let instance;
export default async function nodeHandler(req,res){
  try{
    instance ||= makeRuntime(process.env);
    const url=new URL(req.url,new URL(instance.resource).origin),headers=new Headers();
    for(const [k,v] of Object.entries(req.headers))if(typeof v==='string')headers.set(k,v);
    let body;
    if(!['GET','HEAD'].includes(req.method)){
      if(req.body!==undefined)body=typeof req.body==='string'?req.body:JSON.stringify(req.body);
      else {const chunks=[];let length=0;for await(const chunk of req){length+=chunk.length;if(length>24000){res.writeHead(413,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end('{"error":"BODY_TOO_LARGE"}');return;}chunks.push(chunk);}body=Buffer.concat(chunks);}
      if(Buffer.byteLength(body)>24000){res.writeHead(413,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end('{"error":"BODY_TOO_LARGE"}');return;}
    }
    const response=await instance.handler(new Request(url,{method:req.method,headers,...(body===undefined?{}:{body})}));
    res.writeHead(response.status,Object.fromEntries(response.headers));
    if(response.body)for await(const chunk of response.body)res.write(chunk);
    res.end();
  }catch{if(!res.headersSent)res.writeHead(503,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end('{"error":"SERVICE_UNAVAILABLE","message":"The connection is unavailable. No external action was confirmed."}');}
}
