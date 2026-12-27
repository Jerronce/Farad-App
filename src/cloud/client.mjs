// Private Farad cloud client. Durable account details and photos never use browser storage.
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const origins=['https://farad.praetechnologies.online','https://migration-preview.prae-farad-ai.pages.dev'];
const errors={AUTH_REQUIRED:'Please sign in again.',FORBIDDEN:'Your Farad account is not ready for this step. Contact support if this continues.',CONFLICT:'These details changed on another screen. Reload them before saving.',INVALID_REQUEST:'Check your details and try again.',NOT_FOUND:'That photo is no longer available.',PHOTO_IN_USE:'Remove this photo from your profile or vehicle before deleting it.',DRIVER_ACCOUNT_REQUIRED:'Choose to apply as a driver before adding a vehicle.',IMAGE_TOO_LARGE:'Choose a JPG or PNG photo smaller than 2 MB.',INVALID_IMAGE:'Choose a clear JPG or PNG photo.',CAPACITY_REACHED:'Photo storage is full. Remove an unused photo or contact support.',BUSY:'Please wait a moment and try again.'};
const failure=code=>Object.assign(Error(errors[code]||'Farad could not finish this step. Please try again.'),{code});
export function createFaradCloudClient({origin=globalThis.location?.origin,verifiedSession,fetchImpl=globalThis.fetch,urlApi=globalThis.URL}={}){
 if(!origins.includes(origin)||typeof verifiedSession!=='function'||typeof fetchImpl!=='function')throw failure('CONFIGURATION');
 let generation=0;const active=new Set(),photos=new Set();
 function clear(){generation++;for(const controller of active)controller.abort();active.clear();for(const url of photos)urlApi.revokeObjectURL(url);photos.clear();}
 const same=(a,b)=>a.owner===b.owner&&a.token===b.token;
 async function call(resource,method='GET',body,extra={}){
  if(!['profile','vehicles','driver-application','images'].includes(resource)&&!/^images\/[a-f0-9-]{36}$/.test(resource))throw failure('INVALID_REQUEST');
  const epoch=generation,session=await verifiedSession();if(epoch!==generation||!UUID.test(session?.owner||'')||typeof session?.token!=='string')throw failure('AUTH_REQUIRED');
  const controller=new AbortController();active.add(controller);const timer=setTimeout(()=>controller.abort(),60000);
  try{
   const response=await fetchImpl(origin+'/api/farad/v1/'+resource,{method,headers:{authorization:'Bearer '+session.token,...(body===undefined?{}:{'content-type':body instanceof Blob?body.type:'application/json'}),...extra},...(body===undefined?{}:{body:body instanceof Blob?body:JSON.stringify(body)}),cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal});
   if(epoch!==generation||!same(session,await verifiedSession()))throw failure('AUTH_REQUIRED');
   const jpeg=resource.startsWith('images/')&&method==='GET'&&response.ok;
   if(response.redirected||!response.headers.get('cache-control')?.includes('no-store')||!response.headers.get('content-type')?.toLowerCase().startsWith(jpeg?'image/jpeg':'application/json'))throw failure('UNAVAILABLE');
   const max=jpeg?2097152:49152,len=response.headers.get('content-length');if(len!==null&&(!/^\d+$/.test(len)||Number(len)>max))throw failure('UNAVAILABLE');
   const reader=response.body?.getReader();if(!reader)throw failure('UNAVAILABLE');let count=0,chunks=[];
   try{for(;;){const {done,value}=await reader.read();if(done)break;count+=value.length;if(count>max){await reader.cancel();throw failure('UNAVAILABLE');}chunks.push(value);}}finally{reader.releaseLock();}
   if(epoch!==generation)throw failure('AUTH_REQUIRED');
   const bytes=new Uint8Array(count);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
   if(jpeg){if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)throw failure('UNAVAILABLE');return new Blob([bytes],{type:'image/jpeg'});}
   let data;try{data=JSON.parse(new TextDecoder().decode(bytes));}catch{throw failure('UNAVAILABLE');}
   if(!response.ok)throw failure(Object.hasOwn(errors,data.error?.code)?data.error.code:'UNAVAILABLE');
   if(!data||typeof data!=='object'||Array.isArray(data))throw failure('UNAVAILABLE');return data;
  }catch(error){if(epoch!==generation)throw failure('AUTH_REQUIRED');if(error?.code&&Object.hasOwn(errors,error.code))throw error;throw failure('UNAVAILABLE');}finally{clearTimeout(timer);active.delete(controller);}
 }
 function validId(id){if(!UUID.test(id??''))throw failure('INVALID_REQUEST');return id;}
 return Object.freeze({
  clear,
  profile:()=>call('profile'),
  vehicles:()=>call('vehicles'),
  async photos(){const result=await call('images');if(!Array.isArray(result.images)||result.images.length>12||result.images.some(p=>!UUID.test(p.id??'')||!['avatar','vehicle'].includes(p.purpose)||!['pending','ready','deleting'].includes(p.state)))throw failure('UNAVAILABLE');return result;},
  async saveProfile(value){const saved=await call('profile','PUT',value);if(!Number.isSafeInteger(saved.revision)||saved.revision<=value.expectedRevision||saved.displayName!==value.displayName.trim())throw failure('UNAVAILABLE');return saved;},
  async applyDriver({consent=false}={}){if(consent!==true)throw failure('INVALID_REQUEST');const saved=await call('driver-application','POST',{consent:true,policyVersion:'driver-review-2026-12'});if(saved.exists!==true||!['pending','approved','rejected','suspended'].includes(saved.status))throw failure('UNAVAILABLE');return saved;},
  async saveVehicle(value){validId(value.id);const saved=await call('vehicles','PUT',value);if(saved.id!==value.id||!Number.isSafeInteger(saved.revision)||saved.revision<=value.expectedRevision||saved.reviewStatus!=='pending')throw failure('UNAVAILABLE');return saved;},
  async uploadPhoto(file,{purpose='avatar',vehicleId=null}={}){if(!(file instanceof Blob)||!['image/jpeg','image/png'].includes(file.type)||file.size<1||file.size>2097152)throw failure(file?.size>2097152?'IMAGE_TOO_LARGE':'INVALID_IMAGE');if(!['avatar','vehicle'].includes(purpose)||purpose==='avatar'&&vehicleId!==null||purpose==='vehicle'&&!UUID.test(vehicleId??''))throw failure('INVALID_REQUEST');const saved=await call('images','POST',file,{'x-farad-image-purpose':purpose,...(vehicleId?{'x-farad-vehicle-id':vehicleId}:{})});if(!UUID.test(saved.id??'')||saved.savedInCloud!==true||saved.contentType!=='image/jpeg')throw failure('UNAVAILABLE');return saved;},
  async photoUrl(id){validId(id);const epoch=generation,blob=await call('images/'+id);if(epoch!==generation)throw failure('AUTH_REQUIRED');const url=urlApi.createObjectURL(blob);photos.add(url);return url;},
  releasePhoto(url){if(photos.delete(url))urlApi.revokeObjectURL(url);},
  async deletePhoto(id,{confirmed=false}={}){validId(id);if(confirmed!==true)throw failure('INVALID_REQUEST');const result=await call('images/'+id,'DELETE',undefined,{'x-farad-confirm':'delete-photo'});if(result.id!==id||result.deleted!==true)throw failure('UNAVAILABLE');return result;}
 });
}
