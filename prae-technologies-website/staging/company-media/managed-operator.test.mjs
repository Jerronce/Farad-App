import {test} from "node:test";
import assert from "node:assert/strict";
import {companyOperator} from "./managed-operator.mjs";
const owner="11111111-1111-4111-8111-111111111111",id="22222222-2222-4222-8222-222222222222.txt",bytes=new TextEncoder().encode("synthetic test");
function setup({aal="aal2",allow=true,mode="synthetic-staging"}={}){
 const calls=[];let user={id:owner};const client={auth:{getSession:async()=>({data:{session:{user,access_token:"fixture"}}}),getUser:async()=>({data:{user}}),mfa:{getAuthenticatorAssuranceLevel:async()=>({data:{currentLevel:aal}})}}};
 const transport=async(url,opts)=>{calls.push(opts.method);assert.equal(opts.headers.Authorization,"Bearer fixture");assert.match(url,/^http:\/\/127\.0\.0\.1:8080\/v5\/company\/assets\/document/);
 if(!allow)return new Response(null,{status:403});if(opts.method==="POST")return Response.json({id,category:"document",contentType:"text/plain",size:bytes.length});
 if(opts.method==="DELETE")return Response.json({id,category:"document"});
 return new Response(bytes,{headers:{"Content-Type":"application/octet-stream","Content-Disposition":"attachment"}});
 };
 return {calls,change:()=>{user={id:"33333333-3333-4333-8333-333333333333"}},op:companyOperator({mode,environment:"test",origin:"http://127.0.0.1:8080",client,transport})};
}
test("private operator authorized raw document roundtrip",async()=>{const {op,calls}=setup();const result=await op.uploadSyntheticBytes(bytes,"text/plain");assert.equal(result.id,id);assert.deepEqual(await op.download(id),bytes);await op.remove(id);await assert.rejects(op.download(id));assert.deepEqual(calls,["POST","GET","DELETE"]);});
test("AAL1, backend denial, owner change, invalid type and no production",async()=>{let s=setup({aal:"aal1"});await assert.rejects(s.op.uploadSyntheticBytes(bytes,"text/plain"));assert.equal(s.calls.length,0);
 s=setup({allow:false});await assert.rejects(s.op.uploadSyntheticBytes(bytes,"text/plain"));assert.deepEqual(s.calls,["POST"]);await assert.rejects(s.op.download(id));
 s=setup();await s.op.uploadSyntheticBytes(bytes,"text/plain");s.change();await assert.rejects(s.op.download(id));await assert.rejects(s.op.uploadSyntheticBytes(bytes,"text/html"));assert.deepEqual(s.calls,["POST"]);assert.throws(()=>setup({mode:"production"}));
});
