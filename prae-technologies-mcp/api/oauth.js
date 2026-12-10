import handler from '../lib/node-handler.js';
export default async function oauthHandler(req,res){
 const url=new URL(req.url,'https://adapter.invalid');
 const action=req.query?.mcp_action||url.searchParams.get('mcp_action'),discovery=req.query?.mcp_discovery||url.searchParams.get('mcp_discovery');
 if(action&&/^(authorize|request|approve|token|register|revoke)$/.test(action)){url.pathname='/oauth/'+action;url.searchParams.delete('mcp_action');}
 else if(discovery&&/^(oauth-authorization-server|oauth-protected-resource)$/.test(discovery)){url.pathname='/.well-known/'+discovery;url.searchParams.delete('mcp_discovery');}
 else if(action||discovery){res.writeHead(404,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end('{"error":"NOT_FOUND"}');return;}
 req.url=url.pathname+url.search;return handler(req,res);
}
