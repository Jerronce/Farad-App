import {catalog,api} from './core.mjs';
// Conservative guard below GitHub Free's included artifact storage. No paid runner/fallback.
let bytes=0;
for(const p of Object.values(catalog.products)){
  for(let page=1;page<=10;page++){
    const result=await api(`https://api.github.com/repos/${p.repository}/actions/artifacts?per_page=100&page=${page}`);
    for(const a of result.artifacts||[])if(!a.expired)bytes+=a.size_in_bytes;
    if((result.artifacts||[]).length<100)break;
    if(page===10)throw Error('Artifact inventory incomplete');
  }
}
if(bytes+200*1024*1024>400*1024*1024)throw Error('Included storage guard reached. Wait for configured retention; no paid build/storage fallback is allowed.');
console.log(JSON.stringify({existingArtifactBytes:bytes,reservedNativeBytes:200*1024*1024,limitBytes:400*1024*1024,paidFallback:false}));
