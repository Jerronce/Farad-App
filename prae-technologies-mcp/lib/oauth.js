import {createHash,randomBytes,timingSafeEqual} from 'node:crypto';
import {fail} from './fault.js';
import {METADATA_POLICY,metadataUrl,publicClientMethod,matchesRedirect,metadataExpiry} from './client-metadata.js';
export const digest=value=>createHash('sha256').update(value).digest('hex');
const random=()=>randomBytes(32).toString('base64url');
const equal=(a,b)=>a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
export const SCOPES=['catalog:read','tasks:assist','prachat:assist','farad:plan','offline_access'];
const PUBLIC_CALLBACK_HOSTS=['chatgpt.com','chat.openai.com','claude.ai','grok.com','console.x.ai','cursor.com','vscode.dev','insiders.vscode.dev'];
export function validRedirect(value){try{const u=new URL(value);if(['antigravity.google','antigravity.google.com'].includes(u.hostname))return ['https://antigravity.google/oauth-callback','https://antigravity.google.com/oauth/callback'].includes(u.href);return !u.username&&!u.password&&!u.hash&&((u.protocol==='https:'&&PUBLIC_CALLBACK_HOSTS.some(h=>u.hostname===h||u.hostname.endsWith('.'+h)))||(u.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(u.hostname)));}catch{return false;}}
function scopes(value){const s=String(value||'catalog:read').split(/\s+/).filter(Boolean);if(!s.length||s.some(x=>!SCOPES.includes(x)))fail(400,'invalid_scope','Choose only supported permissions.');return [...new Set(s)];}
export function createOAuth({store,verifyFirebase,lookupUser,issuer,resource,clock=Date.now,fetchImpl=fetch}){
  const expired=row=>!row||row.expiresAt<=clock();
  async function register(body){
    if(!body||Object.keys(body).some(k=>!['client_name','redirect_uris','grant_types','response_types','token_endpoint_auth_method','client_uri','logo_uri','contacts','tos_uri','policy_uri','software_id','software_version','scope'].includes(k)))fail(400,'invalid_client_metadata','Use supported client registration fields.');
    const uris=body.redirect_uris;if(!Array.isArray(uris)||!uris.length||uris.length>8||uris.some(u=>typeof u!=='string'||u.length>2000||!validRedirect(u)))fail(400,'invalid_redirect_uri','Use an official client HTTPS callback or a loopback callback.');
    const method=body.token_endpoint_auth_method||'none';if(!['none','client_secret_post','client_secret_basic'].includes(method))fail(400,'invalid_client_metadata','Unsupported client authentication.');
    if(body.grant_types!==undefined&&(!Array.isArray(body.grant_types)||!body.grant_types.length||body.grant_types.length>2||body.grant_types.some(x=>!['authorization_code','refresh_token'].includes(x)))||body.response_types!==undefined&&(!Array.isArray(body.response_types)||body.response_types.length!==1||body.response_types[0]!=='code'))fail(400,'invalid_client_metadata','Only authorization code with PKCE is supported.');
    if(body.client_name!==undefined&&(typeof body.client_name!=='string'||!body.client_name.trim()||body.client_name.length>80))fail(400,'invalid_client_metadata','Use a short client name.');
    const clientId='prae_'+random(),secret=method==='none'?null:random();const row={clientId,name:String(body.client_name||'MCP client').slice(0,80),redirectUris:uris,method,secretHash:secret?digest(secret):null,createdAt:clock()};
    await store.run(tx=>tx.set('clients',clientId,row));
    return {client_id:clientId,...(secret?{client_secret:secret,client_secret_expires_at:0}:{}),redirect_uris:uris,token_endpoint_auth_method:method,grant_types:['authorization_code','refresh_token'],response_types:['code']};
  }
  async function client(clientId){
    if(typeof clientId!=='string'||clientId.length>500)fail(400,'invalid_client','Unknown client.');
    if(clientId.startsWith('https://')){
      const url=metadataUrl(clientId);
      const id='metadata_'+digest(clientId),cached=await store.get('clients',id);if(cached?.metadataPolicy===METADATA_POLICY&&cached.metadataExpiresAt>clock())return cached;
      let response;try{response=await fetchImpl(clientId,{redirect:'error',headers:{Accept:'application/json'},signal:AbortSignal.timeout(5000)});}catch{fail(400,'invalid_client','The official client metadata could not be read. Use explicit client registration instead.');}
      if(!response.ok||!response.headers.get('Content-Type')?.includes('json'))fail(400,'invalid_client','The official client metadata is unavailable. Use explicit client registration instead.');
      const reader=response.body.getReader(),chunks=[];let size=0;while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>8192){await reader.cancel();fail(400,'invalid_client_metadata','Client metadata is too large.');}chunks.push(value);}
      let data;try{data=JSON.parse(Buffer.concat(chunks).toString());}catch{fail(400,'invalid_client_metadata','Client metadata is unreadable.');}
      if(!data||typeof data!=='object'||Array.isArray(data)||data.client_id!==clientId||!Array.isArray(data.redirect_uris)||!data.redirect_uris.length||data.redirect_uris.length>8||data.redirect_uris.some(u=>typeof u!=='string'||u.length>2000||!validRedirect(u)))fail(400,'invalid_client_metadata','Use an official public client metadata document.');
      const method=publicClientMethod(data),expiresAt=metadataExpiry(response.headers,clock());
      const row={clientId,name:String(data.client_name||url.hostname).slice(0,80),redirectUris:data.redirect_uris,method,secretHash:null,loopbackDynamicPorts:data.application_type==='native',metadataPolicy:METADATA_POLICY,metadataExpiresAt:expiresAt};if(expiresAt>clock())await store.run(tx=>tx.set('clients',id,row));return row;
    }
    if(!/^prae_[-_A-Za-z0-9]{43}$/.test(clientId))fail(400,'invalid_client','Unknown client.');const row=await store.get('clients',clientId);if(!row)fail(400,'invalid_client','Register this client before connecting.');return row;
  }
  function requestedResource(value,c){
    if(value===resource)return;
    // OpenAI's submission portal can omit RFC8707's optional resource parameter.
    // Only validated official CIMD clients may use this server's single fixed
    // resource as the default. Explicit mismatches and all other clients fail.
    if(value===undefined&&c.clientId.startsWith('https://chatgpt.com/oauth/'))return;
    fail(400,'invalid_target','This token must be requested for this MCP endpoint.');
  }
  async function begin(params){
    const c=await client(params.client_id);if(params.response_type!=='code'||!matchesRedirect(c,params.redirect_uri))fail(400,'invalid_request','The callback must match client registration.');
    requestedResource(params.resource,c);if(params.code_challenge_method!=='S256'||!/^[-_A-Za-z0-9]{43}$/.test(params.code_challenge||''))fail(400,'invalid_request','PKCE S256 is required.');
    if(typeof params.state!=='string'||params.state.length<16||params.state.length>1024)fail(400,'invalid_request','A fresh client state is required.');
    const id=random(),row={clientId:c.clientId,clientName:c.name,redirectUri:params.redirect_uri,challenge:params.code_challenge,scope:scopes(params.scope),state:params.state,expiresAt:clock()+600000,used:false};await store.run(tx=>tx.set('requests',digest(id),row));return id;
  }
  async function details(id){if(!/^[-_A-Za-z0-9]{43}$/.test(id||''))fail(400,'invalid_request','This connection request is invalid.');const r=await store.get('requests',digest(id));if(expired(r)||r.used)fail(400,'invalid_request','This connection request has expired. Start again in your AI app.');return r;}
  async function approve(id,firebaseToken,approve){
    const user=await verifyFirebase(firebaseToken);if(user.email_verified!==true)fail(403,'verified_email_required','Verify your account email before connecting.');
    const code=random();return store.run(async tx=>{const r=await tx.get('requests',digest(id));if(expired(r)||r.used)fail(400,'invalid_request','This request has expired or was already used.');tx.set('requests',digest(id),{...r,used:true});const u=new URL(r.redirectUri);u.searchParams.set('state',r.state);u.searchParams.set('iss',issuer);if(!approve){u.searchParams.set('error','access_denied');return {redirect:u.href};}tx.set('codes',digest(code),{clientId:r.clientId,uid:user.uid,authTime:user.auth_time,redirectUri:r.redirectUri,challenge:r.challenge,scope:r.scope,expiresAt:clock()+120000,used:false});u.searchParams.set('code',code);return {redirect:u.href};});
  }
  function authenticateClient(c,body,basic){
    if(body.client_assertion!==undefined||body.client_assertion_type!==undefined)fail(401,'invalid_client','Signed client assertions are not advertised by this server. Use a supported registered authentication method.');
    let id=body.client_id,secret=body.client_secret;
    if(basic){try{const [a,...rest]=Buffer.from(basic,'base64').toString().split(':');id=decodeURIComponent(a);secret=decodeURIComponent(rest.join(':'));}catch{fail(401,'invalid_client','Invalid client authentication.');}}
    if(id!==c.clientId||(c.method==='none'&&secret)||(c.method!=='none'&&(!secret||!equal(digest(secret),c.secretHash))))fail(401,'invalid_client','Client authentication failed.');
    if(c.method==='client_secret_basic'&&!basic||c.method==='client_secret_post'&&basic)fail(401,'invalid_client','Use the registered authentication method.');
  }
  async function token(body,basic){
    let cid=body.client_id;if(basic){try{cid=decodeURIComponent(Buffer.from(basic,'base64').toString().split(':')[0]);}catch{fail(401,'invalid_client','Invalid client authentication.');}}
    const c=await client(cid);authenticateClient(c,body,basic);requestedResource(body.resource,c);
    const access=random(),refresh=random(),family=random(),now=clock();
    const result=await store.run(async tx=>{
      let grant,generation=0,familyId=family;
      if(body.grant_type==='authorization_code'){
        if(!/^[-_A-Za-z0-9]{43}$/.test(body.code||'')||!/^[-._~A-Za-z0-9]{43,128}$/.test(body.code_verifier||''))fail(400,'invalid_grant','Invalid authorization code or PKCE verifier.');
        grant=await tx.get('codes',digest(body.code));if(expired(grant)||grant.used||grant.clientId!==cid||grant.redirectUri!==body.redirect_uri||!equal(createHash('sha256').update(body.code_verifier).digest('base64url'),grant.challenge))fail(400,'invalid_grant','The authorization code is invalid or expired.');
        tx.set('codes',digest(body.code),{...grant,used:true});
      }else if(body.grant_type==='refresh_token'){
        if(!/^[-_A-Za-z0-9]{43}$/.test(body.refresh_token||''))fail(400,'invalid_grant','Invalid refresh token.');
        grant=await tx.get('refresh',digest(body.refresh_token));const f=grant?await tx.get('families',grant.familyId):null;
        if(expired(grant)||expired(f)||f.revoked||grant.clientId!==cid)fail(400,'invalid_grant','This sign-in must be renewed in your AI app.');
        if(f.generation!==grant.generation){tx.set('families',grant.familyId,{...f,revoked:true});return {reused:true};}
        familyId=grant.familyId;generation=grant.generation+1;
      }else fail(400,'unsupported_grant_type','Use authorization_code or refresh_token.');
      const common={uid:grant.uid,authTime:grant.authTime,clientId:cid,scope:grant.scope,familyId,generation};
      const offline=grant.scope.includes('offline_access');
      tx.set('families',familyId,{uid:grant.uid,generation,revoked:false,expiresAt:now+(offline?30*86400000:1800000)});
      tx.set('access',digest(access),{...common,audience:resource,expiresAt:now+1800000});
      if(offline)tx.set('refresh',digest(refresh),{...common,expiresAt:now+30*86400000});
      return {access_token:access,token_type:'Bearer',expires_in:1800,...(offline?{refresh_token:refresh}:{}),scope:grant.scope.join(' ')};
    });
    if(result.reused)fail(400,'invalid_grant','A refresh token was reused. Reconnect this app.');
    return result;
  }
  async function verify(access){
    if(!/^[-_A-Za-z0-9]{43}$/.test(access||''))return null;const r=await store.get('access',digest(access));if(expired(r)||r.audience!==resource)return null;const f=await store.get('families',r.familyId);if(expired(f)||f.revoked||r.generation!==f.generation)return null;const u=await lookupUser(r.uid);if(!u||u.disabled||!u.emailVerified||Number(u.validSince||0)>(r.authTime||0))return null;return {uid:r.uid,clientId:r.clientId,scopes:r.scope,mode:'oauth'};
  }
  async function revoke(value){if(!/^[-_A-Za-z0-9]{43}$/.test(value||''))return;const r=await store.get('access',digest(value))||await store.get('refresh',digest(value));if(r)await store.run(async tx=>{const f=await tx.get('families',r.familyId);if(f)tx.set('families',r.familyId,{...f,revoked:true});});}
  return {register,begin,details,approve,token,verify,revoke};
}
