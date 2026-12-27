import assert from "node:assert/strict";
import {test} from "node:test";
import {rehearsal} from "./company-upload.mjs";
import {randomUUID} from "node:crypto";
const valid={id:"synthetic-company-owner",aal:"aal2",operatorScope:"company-assets",provisionedBy:"synthetic-operator",role:"owner"};
function setup(overrides={}){
 const files=new Map(), calls=[];
 const request=async(url,options)=>{
  calls.push({url,options});
  assert.equal(new URL(url).origin,"http://127.0.0.1:8765");
  assert.equal(options.headers.Authorization,"Bearer synthetic-owner-fixture");
  assert.equal(options.redirect,"error");
  const [,category,id]=new URL(url).pathname.match(/^\/v5\/company\/assets\/(image|document)(?:\/([^/]+))?$/);
  if(options.method==="POST"){
    const type=options.headers["Content-Type"], bytes=options.body;
    const newId=randomUUID()+(category==="image"?".png":".txt");
    files.set(newId,bytes);
    return Response.json({id:newId,category,contentType:type,size:bytes.length});
  }
  if(!files.has(id)) return new Response(null,{status:404});
  if(options.method==="DELETE"){files.delete(id);return Response.json({id,category});}
  return new Response(files.get(id),{headers:{"Content-Type":"application/octet-stream","Content-Disposition":"attachment"}});
 };
 return {calls,files,app:rehearsal({mode:"synthetic-staging",environment:"test",origin:"http://127.0.0.1:8765",session:{...valid},request,...overrides})};
}
test("three synthetic company upload categories round-trip and delete privately",async()=>{
 const {app,calls,files}=setup();
 for(const kind of ["brand-asset","product-screenshot","press-document"]){
   const data=await app.upload(kind);
   assert.equal(data.kind,kind);
   assert.equal((await app.download(data.id)).length,data.size);
   assert.deepEqual(Object.keys(data).sort(),["category","contentType","id","kind","size"]);
   await app.remove(data.id);
 }
 assert.equal(app.list().length,0);
 assert.equal(files.size,0);
 assert.equal(calls.length,9);
});
test("public, wrong product, AAL1, self-appointed and non-owner sessions denied before transport",async()=>{
 for(const session of [null,{...valid,aal:"aal1"},{...valid,operatorScope:"farad"},{...valid,role:"member"},{...valid,provisionedBy:"self"},{...valid,id:"another-user"}]){
  const {app,calls}=setup({session});
  await assert.rejects(app.upload("brand-asset"),/owner required/);
  await assert.rejects(app.download(randomUUID()+".png"),/owner required/);
  await assert.rejects(app.remove(randomUUID()+".png"),/owner required/);
  assert.throws(()=>app.list(),/owner required/);
  assert.equal(calls.length,0);
 }
});
test("no production, public hosts, URLs or arbitrary inputs",async()=>{
 for(const opt of [{mode:"off"},{environment:"production"},{origin:"https://example.com"},{origin:"http://127.0.0.1:8765/path"},{origin:"http://127.0.0.1:8765/?x=1"}])
  assert.throws(()=>setup(opt));
 const {app,calls}=setup();
 await assert.rejects(app.upload("https://example.com/asset.png"));
 await assert.rejects(app.download(randomUUID()+".png"));
 assert.equal(calls.length,0);
});
test("missing dedicated operator route/authorization: rejection and no local metadata",async()=>{
 const {app}=setup({request:async()=>new Response(null,{status:403})});
 await assert.rejects(app.upload("brand-asset"),/rejected/);
 assert.deepEqual(app.list(),[]);
});
test("malformed metadata or inline downloads fail closed",async()=>{
 const {app}=setup({request:async()=>Response.json({id:"/public.png",category:"image",size:33,contentType:"image/png"})});
 await assert.rejects(app.upload("brand-asset"),/metadata/);
 assert.deepEqual(app.list(),[]);
 const id=randomUUID()+".png";
 const other=setup({request:async(url,opts)=>opts.method==="POST"?
  Response.json({id,category:"image",size:opts.body.length,contentType:"image/png"}):
  new Response("untrusted",{headers:{"Content-Type":"image/png"}})});
 await other.app.upload("brand-asset");
 await assert.rejects(other.app.download(id),/Inline/);
});
