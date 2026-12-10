import http from 'node:http';
import {readFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import nodeHandler from './lib/node-handler.js';
const directory=path.dirname(fileURLToPath(import.meta.url));
export function createLocalServer({handler=nodeHandler}={}){
 return http.createServer(async(req,res)=>{try{
 const url=new URL(req.url,'http://localhost');
 if(/^\/(?:mcp|sse|health|status|tools|concierge)$/.test(url.pathname)||/^\/api\/(?:mcp|health|status|tools)$/.test(url.pathname)||/^\/oauth\/(?:authorize|request|approve|token|register|revoke)$/.test(url.pathname)||/^\/\.well-known\/(?:oauth-authorization-server|oauth-protected-resource)$/.test(url.pathname))return await handler(req,res);
 if(['/','/docs','/index.html'].includes(url.pathname)){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(readFileSync(path.join(directory,'public/index.html'),'utf8'));return;}
 res.writeHead(404,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end('{"error":"NOT_FOUND"}');
 }catch{if(!res.headersSent)res.writeHead(503,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end('{"error":"SERVICE_UNAVAILABLE"}');}});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 try{for(const line of readFileSync(path.join(directory,'.env'),'utf8').split(/\r?\n/)){const match=line.match(/^\s*([\w.-]+)\s*=\s*(.*)\s*$/);if(match&&!(match[1] in process.env))process.env[match[1]]=match[2].replace(/^["']|["']$/g,'');}}catch{}
 const port=Number(process.env.PORT||8787),host=process.env.HOST||'127.0.0.1';createLocalServer().listen(port,host,()=>console.log('Prae MCP Node adapter listening on '+host+':'+port+'. Use Streamable HTTP; OAuth discovery is available.'));
}
