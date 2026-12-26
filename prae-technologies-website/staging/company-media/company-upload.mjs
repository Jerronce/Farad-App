// Isolated synthetic rehearsal. Do not import from the public Vite entry point.
const OWNER = "synthetic-company-owner";
const PREFIX = "/v5/company/assets/";
const PNG = Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1,8,6,0,0,0,0,0,0,0]);
const TEXT = new TextEncoder().encode("Synthetic press document; not for publication.");
const FIXTURES = Object.freeze({
  "brand-asset": {category:"image",type:"image/png",bytes:PNG},
  "product-screenshot": {category:"image",type:"image/png",bytes:PNG},
  "press-document": {category:"document",type:"text/plain",bytes:TEXT}
});
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(png|txt)$/;
const DENIED = () => new Error("Synthetic company owner required");
export function rehearsal({mode, environment, origin, session, request}) {
  if(mode!=="synthetic-staging" || environment==="production") throw new Error("Staging disabled");
  const address = new URL(origin);
  if(address.protocol!=="http:" || address.hostname!=="127.0.0.1" || !address.port ||
     address.pathname!=="/" || address.search || address.hash || address.username || address.password)
    throw new Error("Loopback rehearsal only");
  if(typeof request!=="function") throw new Error("Inject synthetic transport only");
  const registry = new Map();
  function owner() {
    if(session?.id!==OWNER || session?.aal!=="aal2" || session?.operatorScope!=="company-assets" ||
       session?.provisionedBy!=="synthetic-operator" || session?.role!=="owner")
      throw DENIED();
  }
  async function call(path, options) {
    owner();
    const response = await request(address.origin+path,{
      ...options, redirect:"error", headers:{Authorization:"Bearer synthetic-owner-fixture", ...options.headers}
    });
    if(!response.ok) throw new Error("Private media rejected");
    return response;
  }
  function item(id) {
    owner();
    if(!ID.test(id??"") || !registry.has(id)) throw new Error("Unknown private media");
    return registry.get(id);
  }
  return Object.freeze({
    async upload(kind) {
      owner();
      if(!Object.hasOwn(FIXTURES,kind)) throw new Error("Unknown synthetic asset");
      const fixture=FIXTURES[kind];
      const response=await call(PREFIX+fixture.category,{method:"POST",headers:{"Content-Type":fixture.type},body:fixture.bytes.slice()});
      const data=await response.json();
      if(!ID.test(data.id??"") || data.category!==fixture.category || data.contentType!==fixture.type ||
         data.size!==fixture.bytes.length || !data.id.endsWith(fixture.category==="image"?".png":".txt") ||
         registry.has(data.id)) throw new Error("Invalid private media metadata");
      registry.set(data.id,{kind,category:data.category,contentType:data.contentType,id:data.id,size:data.size});
      return {...registry.get(data.id)};
    },
    list(){ owner(); return [...registry.values()].map(x=>({...x})); },
    async download(id){
      const data=item(id);
      const response=await call(PREFIX+data.category+"/"+id,{method:"GET"});
      if(response.headers.get("content-type")!=="application/octet-stream" ||
        !response.headers.get("content-disposition")?.startsWith("attachment"))
        throw new Error("Inline content rejected");
      const bytes=new Uint8Array(await response.arrayBuffer());
      if(bytes.length!==data.size) throw new Error("Unexpected private media size");
      return bytes; // no rendering, no public link
    },
    async remove(id){
      const data=item(id);
      const response=await call(PREFIX+data.category+"/"+id,{method:"DELETE"});
      const result=await response.json();
      if(result.id!==id || result.category!==data.category) throw new Error("Invalid delete receipt");
      registry.delete(id);
    }
  });
}
