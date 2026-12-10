import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalServer} from '../server.js';
import oauthHandler from '../api/oauth.js';
test('local Node adapter routes OAuth and discovery while private routes and unauthenticated tools stay closed',async()=>{
 const server=createLocalServer();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const base='http://127.0.0.1:'+server.address().port;
 try{const discovery=await fetch(base+'/.well-known/oauth-authorization-server');assert.equal(discovery.status,200);assert.ok((await discovery.json()).code_challenge_methods_supported.includes('S256'));assert.equal((await fetch(base+'/oauth/request?id=invalid')).status,400);assert.equal((await fetch(base+'/mcp')).status,401);assert.equal((await fetch(base+'/api/tools')).status,401);assert.equal((await fetch(base+'/jerryai')).status,404);assert.equal((await fetch(base+'/oauth/admin')).status,404);}finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
test('Vercel OAuth adapter normalizes only explicitly supported discovery and authorization routes',async()=>{
 async function call(url,query){let status,body;const headers={};await oauthHandler({url,query,method:'GET',headers:{}},{writeHead(s,h){status=s;Object.assign(headers,h);},write(v){body=(body||'')+Buffer.from(v);},end(v){if(v)body=(body||'')+v;}});return {status,headers,body};}
 const discovery=await call('/api/oauth?mcp_discovery=oauth-authorization-server');assert.equal(discovery.status,200);assert.equal(JSON.parse(discovery.body).issuer,'https://praetechnologies.web.app');assert.equal((await call('/api/oauth?id=invalid',{mcp_action:'request'})).status,400);assert.equal((await call('/api/oauth',{mcp_action:'admin'})).status,404);assert.equal((await call('/oauth/request?id=invalid')).status,400);
});
