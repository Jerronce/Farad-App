// Farad-only same-origin transport. Fixed upstream; no secrets, storage, cookies or request logging.
const origins=new Set(['https://migration-preview.prae-farad-ai.pages.dev','https://farad.praetechnologies.online']);
const upstream='https://prae-backend-staging.onrender.com';
const route=/^\/api\/farad\/v1\/(profile|vehicles|driver-application|images(?:\/[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})?)$/;
const headers={'cache-control':'no-store','content-type':'application/json','x-content-type-options':'nosniff','referrer-policy':'no-referrer','content-security-policy':"default-src 'none'; frame-ancestors 'none'"};
const fail=status=>new Response(JSON.stringify({error:{code:status===401?'AUTH_REQUIRED':status===403?'FORBIDDEN':status===413?'IMAGE_TOO_LARGE':'UNAVAILABLE'}}),{status,headers});
async function read(stream,max){if(!stream)return new Uint8Array();const reader=stream.getReader(),chunks=[];let n=0;try{for(;;){const{done,value}=await reader.read();if(done)break;n+=value.length;if(n>max){await reader.cancel();throw Error('SIZE');}chunks.push(value);}}finally{reader.releaseLock();}const bytes=new Uint8Array(n);let p=0;for(const v of chunks){bytes.set(v,p);p+=v.length;}return bytes;}
export function createFaradTransport(fetchImpl=globalThis.fetch){return Object.freeze({async fetch(request,env){
 const url=new URL(request.url);if(!url.pathname.startsWith('/api/'))return env.ASSETS.fetch(request);
 if(!origins.has(url.origin)||url.search||url.hash||!route.test(url.pathname))return fail(403);
 const origin=request.headers.get('origin');if(origin&&origin!==url.origin||request.headers.has('cookie')||request.headers.has('content-encoding'))return fail(403);
 const resource=route.exec(url.pathname)[1],method=request.method;
 if(!(resource==='profile'&&['GET','PUT'].includes(method)||resource==='vehicles'&&['GET','PUT'].includes(method)||resource==='driver-application'&&method==='POST'||resource==='images'&&['GET','POST'].includes(method)||resource.startsWith('images/')&&['GET','DELETE'].includes(method)))return fail(405);
 const auth=request.headers.get('authorization');if(!/^Bearer [A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(auth||'')||auth.length>4103)return fail(401);
 const isUpload=resource==='images',max=isUpload?2097152:8192,length=request.headers.get('content-length');if(length!==null&&(!/^\d+$/.test(length)||Number(length)>max))return fail(413);
 const outgoing=new Headers({origin:url.origin,authorization:auth});for(const name of ['content-type','x-farad-image-purpose','x-farad-vehicle-id','x-farad-confirm'])if(request.headers.has(name))outgoing.set(name,request.headers.get(name));
 try{const bytes=await read(request.body,max);if(!['POST','PUT'].includes(method)&&bytes.length)return fail(400);
 const response=await fetchImpl(upstream+url.pathname.slice(4),{method,headers:outgoing,...(['POST','PUT'].includes(method)?{body:bytes}:{}),redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(55000)});
 if(response.status>=300&&response.status<400||response.redirected)return fail(503);
 const jpeg=method==='GET'&&resource.startsWith('images/')&&response.ok,type=response.headers.get('content-type')??'';if(!type.toLowerCase().startsWith(jpeg?'image/jpeg':'application/json'))return fail(503);
 const body=await read(response.body,jpeg?2097152:49152);return new Response(body,{status:response.status,headers:{...headers,'content-type':jpeg?'image/jpeg':'application/json',...(jpeg?{'content-disposition':'inline; filename="farad-photo.jpg"'}:{})}});
 }catch(error){return fail(error.message==='SIZE'?413:503);}
 }});}
export default createFaradTransport();
