// Developer-only managed v5 company operator adapter. Not imported by public site.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KINDS={"image/png":{category:"image",ext:"png"},"image/jpeg":{category:"image",ext:"jpg"},"application/pdf":{category:"document",ext:"pdf"},"text/plain":{category:"document",ext:"txt"}};
const CAP=2*1024*1024;
export function companyOperator({mode,environment,origin,client,transport}){
 if(mode!=="synthetic-staging"||environment==="production")throw Error("Staging disabled");
 const base=new URL(origin);
 if(base.protocol!=="http:"||base.hostname!=="127.0.0.1"||!base.port||base.pathname!=="/"||base.username||base.password||base.search||base.hash||typeof transport!=="function")throw Error("Loopback only");
 const registry=new Map();
 async function session(){
  const first=await client.auth.getSession(),s=first.data?.session;
  if(first.error||!s?.access_token||!UUID.test(s.user?.id??""))throw Error("Managed operator sign-in required");
  const verified=await client.auth.getUser(s.access_token),aal=await client.auth.mfa.getAuthenticatorAssuranceLevel(),last=await client.auth.getSession();
  if(verified.error||verified.data?.user?.id!==s.user.id||aal.error||aal.data?.currentLevel!=="aal2"||last.error||last.data?.session?.access_token!==s.access_token||last.data?.session?.user?.id!==s.user.id)throw Error("Verified AAL2 required");
  return {owner:s.user.id,token:s.access_token};
 }
 async function call(path,s,method,body,type){
  // Backend v5 separately checks trusted operator table and private storage RLS.
  const response=await transport(base.origin+"/v5/company/assets/"+path,{method,headers:{Authorization:"Bearer "+s.token,...(type?{"Content-Type":type}:{})},cache:"no-store",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(5000),...(body?{body}:{})});
  if(!response.ok)throw Error("Private operator request rejected");
  return response;
 }
 function valid(id,ext){return typeof id==="string"&&id.endsWith("."+ext)&&UUID.test(id.slice(0,-4));}
 async function owned(id){
  const s=await session(),row=registry.get(id);
  if(!row||row.owner!==s.owner)throw Error("No matching private asset");
  return {s,row};
 }
 return Object.freeze({
  async uploadSyntheticBytes(bytes,mime){
   if(!Object.hasOwn(KINDS,mime)||!(bytes instanceof Uint8Array)||bytes.length<1||bytes.length>CAP)throw Error("Unsupported synthetic bytes");
   const spec=KINDS[mime],s=await session(),response=await call(spec.category,s,"POST",bytes.slice(),mime),r=await response.json();
   if(!valid(r.id,spec.ext)||r.category!==spec.category||r.contentType!==mime||r.size!==bytes.length||registry.has(r.id))throw Error("Invalid asset receipt");
   registry.set(r.id,{owner:s.owner,id:r.id,category:spec.category,contentType:mime,size:bytes.length});
   return {id:r.id,category:r.category,contentType:mime,size:r.size};
  },
  async download(id){
   const {s,row}=await owned(id),response=await call(row.category+"/"+id,s,"GET");
   if(response.headers.get("content-type")!=="application/octet-stream"||!response.headers.get("content-disposition")?.startsWith("attachment"))throw Error("Unsafe inline response");
   const bytes=new Uint8Array(await response.arrayBuffer());
   if(bytes.length!==row.size)throw Error("Invalid asset size");
   return bytes;
  },
  async remove(id){
   const {s,row}=await owned(id),response=await call(row.category+"/"+id,s,"DELETE"),r=await response.json();
   if(r.id!==id||r.category!==row.category)throw Error("Invalid deletion receipt");
   registry.delete(id);
  }
 });
}
