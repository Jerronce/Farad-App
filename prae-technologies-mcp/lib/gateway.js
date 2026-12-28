import {timingSafeEqual} from 'node:crypto';
import {createProtocol} from './mcp-server.js';
import {VERSION} from './catalog.js';
import {RELEASE_ID} from './release-id.js';
import {digest,SCOPES} from './oauth.js';
import {Fault,fail} from './fault.js';
const ORIGINS=['https://praetechnologies.online','https://praetechnologies.web.app','https://praetechnologies.firebaseapp.com','https://prae-technologies.web.app','https://prae-technologies.firebaseapp.com','https://chatgpt.com','https://chat.openai.com','https://claude.ai','https://grok.com','https://console.x.ai','https://vscode.dev','https://insiders.vscode.dev'];
const compare=(a,b)=>a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const buckets=new Map();
export function memoryRate(key,limit=30,now=Date.now()){
  if(buckets.size>4096)for(const [k,v] of buckets){if(v.reset<=now)buckets.delete(k);}
  if(buckets.size>=5000&&!buckets.has(key))return false;
  let b=buckets.get(key);if(!b||b.reset<=now)b={count:0,reset:now+60000};b.count++;buckets.set(key,b);return b.count<=limit;
}
async function body(request,form=false){
  const ct=request.headers.get('Content-Type')||'';if(!ct.startsWith(form?'application/x-www-form-urlencoded':'application/json'))fail(400,'INVALID_BODY','Use the documented request format.');
  const reader=request.body?.getReader();let size=0;const chunks=[];if(reader)while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>24000){await reader.cancel();fail(413,'BODY_TOO_LARGE','Use a shorter request.');}chunks.push(value);}
  const raw=Buffer.concat(chunks).toString();try{const result=form?Object.fromEntries(new URLSearchParams(raw)):JSON.parse(raw);if(!result||typeof result!=='object'||Array.isArray(result))throw Error();return result;}catch{fail(400,'INVALID_BODY','That request could not be read.');}
}
export function createGateway({runtime,oauth,resource,issuer,apiKeyHashes=[],testOnly=false,consentPage=issuer,domainTransport=false,verifyFirebase}){
  const protocol=createProtocol(runtime);
  return async function handler(request){
    const url=new URL(request.url),route=(url.pathname.replace(/^\/(?:functions\/v1\/)?prae-mcp(?:-staging)?(?=\/|$)/,'')||'/').replace(/^\/api\/mcp$/,'/mcp'),origin=request.headers.get('Origin');
    const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Vary':'Origin',...(ORIGINS.includes(origin)?{'Access-Control-Allow-Origin':origin}:{})};
    const json=(v,status=200,extra={})=>new Response(JSON.stringify(v),{status,headers:{...headers,'Content-Type':'application/json',...extra}});
    try{
      if(!testOnly&&url.origin!==new URL(resource).origin)fail(403,'HOST_NOT_ALLOWED','This host is not allowed.');
      if(origin&&!ORIGINS.includes(origin)&&!(testOnly&&/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)))fail(403,'ORIGIN_NOT_ALLOWED','This website is not allowed.');
      if(request.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Authorization,Content-Type,X-API-Key,X-Prae-API-Key,MCP-Protocol-Version,MCP-Session-Id,Mcp-Method','Access-Control-Expose-Headers':'WWW-Authenticate,MCP-Protocol-Version,MCP-Session-Id'}});
      const ip=request.headers.get('cf-connecting-ip')||request.headers.get('x-forwarded-for')?.split(',')[0]||'unknown';
      if(!memoryRate(digest(ip),60))fail(429,'RATE_LIMIT','Please wait a minute before trying again.');
      if(route==='/health'||route==='/api/health')return json({ok:true,version:VERSION,releaseId:RELEASE_ID,testOnly,externalWritesEnabled:false});
      if(route==='/.well-known/oauth-protected-resource')return json({resource,authorization_servers:[issuer],scopes_supported:SCOPES,bearer_methods_supported:['header']});
      if(route==='/.well-known/oauth-authorization-server')return json({issuer,authorization_endpoint:resource.replace(/\/mcp$/,'')+'/oauth/authorize',token_endpoint:resource.replace(/\/mcp$/,'')+'/oauth/token',registration_endpoint:resource.replace(/\/mcp$/,'')+'/oauth/register',revocation_endpoint:resource.replace(/\/mcp$/,'')+'/oauth/revoke',response_types_supported:['code'],grant_types_supported:['authorization_code','refresh_token'],code_challenge_methods_supported:['S256'],token_endpoint_auth_methods_supported:['none','client_secret_post','client_secret_basic'],scopes_supported:SCOPES,authorization_response_iss_parameter_supported:true,client_id_metadata_document_supported:true});
      if(route==='/oauth/register'&&request.method==='POST'){await runtime.rate('register:'+digest(ip),5);return json(await oauth.register(await body(request)),201);}
      if(route==='/oauth/authorize'&&request.method==='GET'){await runtime.rate('authorize:'+digest(ip),10);const id=await oauth.begin(Object.fromEntries(url.searchParams));const destination=new URL(consentPage);if(domainTransport)destination.searchParams.set('mcp_domain','1');destination.searchParams.set('mcp_request',id);if(testOnly)destination.searchParams.set('mcp_stage','1');destination.hash='talk';return new Response(null,{status:302,headers:{...headers,Location:destination.href}});}
      if(route==='/oauth/request'&&request.method==='GET'){const details=await oauth.details(url.searchParams.get('id'));return json({clientName:details.clientName,scope:details.scope,expiresAt:details.expiresAt,redirectOrigin:new URL(details.redirectUri).origin});}
      if(route==='/oauth/approve'&&request.method==='POST'){const input=await body(request);if(typeof input.id!=='string'||typeof input.approve!=='boolean'||Object.keys(input).some(k=>!['id','approve'].includes(k)))fail(400,'INVALID_BODY','Choose Allow or Cancel.');const firebase=request.headers.get('Authorization')?.match(/^Bearer +(\S+)$/i)?.[1];if(!firebase)fail(401,'SIGN_IN_REQUIRED','Sign in to approve this connection.');return json(await oauth.approve(input.id,firebase,input.approve));}
      if(route==='/oauth/token'&&request.method==='POST'){await runtime.rate('token:'+digest(ip),20);return json(await oauth.token(await body(request,true),request.headers.get('Authorization')?.match(/^Basic +(.+)$/i)?.[1]));}
      if(route==='/oauth/revoke'&&request.method==='POST'){await oauth.revoke((await body(request,true)).token);return json({});}
      if(route==='/concierge'&&request.method==='POST'){
        const token=request.headers.get('Authorization')?.match(/^Bearer +(\S+)$/i)?.[1];
        if(!token||!verifyFirebase)fail(401,'SIGN_IN_REQUIRED','Sign in to continue the conversation.');
        let account;try{account=await verifyFirebase(token,true);}catch{fail(401,'SIGN_IN_REQUIRED','Please sign in again to continue.');}
        if(!account?.uid)fail(401,'SIGN_IN_REQUIRED','Please sign in again to continue.');
        const input=await body(request);if(typeof input.task!=='string'||!input.task.trim()||input.task.length>1500||Object.keys(input).some(k=>k!=='task'))fail(400,'INVALID_INPUT','Write a short question or task.');
        await runtime.rate('company:'+account.uid,6);return json(await runtime.concierge(input.task,{uid:account.uid,clientId:'company:'+account.uid,mode:'company'}));
      }
      if(!['/mcp','/sse','/api/tools','/api/status','/status','/tools'].includes(route))fail(404,'NOT_FOUND','This route is not available.');
      const bearer=request.headers.get('Authorization')?.match(/^Bearer +(\S+)$/i)?.[1];
      const key=request.headers.get('X-API-Key')||request.headers.get('X-Prae-API-Key')||bearer||'';
      let actor=apiKeyHashes.some(h=>/^[a-f0-9]{64}$/.test(h)&&compare(digest(key),h))?{mode:'api-key',clientId:'key:'+digest(key).slice(0,16),scopes:['catalog:read']}:null;
      if(!actor&&bearer)actor=await oauth.verify(bearer);
      if(!actor)return json({error:'invalid_token',message:'Connect with OAuth or use a valid rotated API key.'},401,{'WWW-Authenticate':'Bearer resource_metadata="'+issuer+'/.well-known/oauth-protected-resource", scope="catalog:read offline_access"'});
      await runtime.rate(actor.uid||actor.clientId,30);
      if(route==='/api/tools'||route==='/tools'){const {DEFINITIONS}=await import('./mcp-server.js');return json({tools:DEFINITIONS.filter(t=>actor.scopes.includes(t[3])).map(t=>({name:t[0],description:t[1]}))});}
      if(route==='/api/status'||route==='/status')return json({version:VERSION,transport:'streamable-http',externalWritesEnabled:false,privateToolsExposed:false});
      let bounded=request;
      if(request.method==='POST'){
        const input=await body(request);
        if(input.method==='tools/call'&&actor.mode==='oauth'){
          const {DEFINITIONS}=await import('./mcp-server.js'),required=DEFINITIONS.find(t=>t[0]===input.params?.name)?.[3];
          if(required&&!actor.scopes.includes(required))return json({error:'insufficient_scope',message:'Approve this product permission before continuing.'},403,{'WWW-Authenticate':'Bearer error="insufficient_scope", resource_metadata="'+issuer+'/.well-known/oauth-protected-resource", scope="'+[...new Set([...actor.scopes,required])].join(' ')+'"'});
        }
        bounded=new Request(request.url,{method:'POST',headers:request.headers,body:JSON.stringify(input)});
      }
      const response=await protocol.fetch(bounded,{authInfo:{token:bearer||key,clientId:actor.clientId,scopes:actor.scopes,extra:{actor}}});
      const finalHeaders=new Headers(response.headers);for(const [k,v] of Object.entries(headers))finalHeaders.set(k,v);return new Response(response.body,{status:response.status,headers:finalHeaders});
    }catch(e){return json({error:e instanceof Fault?e.code:'SERVICE_UNAVAILABLE',message:e instanceof Fault?e.message:'The service could not finish. No external action was confirmed.'},e instanceof Fault?e.status:503);}
  };
}
