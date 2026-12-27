import {build} from 'vite';
import {readFile,writeFile,copyFile,mkdir,readdir,stat} from 'node:fs/promises';
import {resolve,dirname,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),preview=resolve(root,'cloudflare-preview'),out=resolve(root,'dist-cloudflare-farad');
await build({configFile:false,root:preview,publicDir:false,build:{outDir:out,emptyOutDir:true,sourcemap:false,rollupOptions:{input:{main:resolve(preview,'index.html'),identity:resolve(preview,'migration-preview.html')}}}});
for(const file of ['theme.js','logo.png','favicon.png','transport-journey.svg','icons/Icon-192.png','icons/Icon-512.png']){
 const dest=resolve(out,file);await mkdir(dirname(dest),{recursive:true});await copyFile(resolve(root,'public',file),dest);
}
for(const file of ['_headers','_redirects','manifest.json','service-availability.html','account-deletion.html','404.html','info.css','robots.txt'])await copyFile(resolve(preview,'static',file),resolve(out,file));
// Fixed Farad-only API transport. Never copy a general proxy or production secrets.
await copyFile(resolve(preview,'api-worker.mjs'),resolve(out,'_worker.js'));
await writeFile(resolve(out,'_routes.json'),JSON.stringify({version:1,include:['/api/farad/v1/*'],exclude:[]}));
// Explicit allowlist of public source/static files; the production env.js, assetlinks,
// service worker, Firebase configuration and release automation are never copied.
async function walk(dir){const list=[];for(const name of await readdir(dir)){const file=resolve(dir,name);if((await stat(file)).isDirectory())list.push(...await walk(file));else list.push(file);}return list;}
const files=await walk(out),names=files.map(f=>relative(out,f).replaceAll('\\','/'));
for(const needed of ['index.html','migration-preview.html','_headers','_redirects','404.html','manifest.json','robots.txt','logo.png','transport-journey.svg'])if(!names.includes(needed))throw Error('Missing preview asset '+needed);
for(const name of names)if(/(?:^|\/)(?:env\.js|sw\.js|service-worker\.js|firebase\.json|\.env|functions)(?:$|\/)|\.map$|\.apk$/i.test(name))throw Error('Unexpected live or private asset '+name);
const forbidden=/farad-production\/api\/farad|prae-web-trial|vercel-ai-proxy|api\.flutterwave\.com|api\.groq\.com|firebaseapp\.com|AIza[A-Za-z0-9_-]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|FLWSECK[-_A-Za-z0-9]{10,}|sb_secret_[A-Za-z0-9_-]{10,}|gsk_[A-Za-z0-9]{20,}/i;
for(const file of files.filter(x=>/\.(?:js|css|html|json|txt|svg)$/.test(x)||x.endsWith('/_headers')||x.endsWith('/_redirects'))){const value=await readFile(file,'utf8');if(forbidden.test(value))throw Error('Unsafe live endpoint or credential pattern in '+relative(out,file));}
await writeFile(resolve(out,'BUILD-PREVIEW.txt'),'Farad Cloudflare static migration preview; no production switching or live provider requests.\\n');
// Canonical text line endings make local Windows and Linux CI outputs comparable.
const integrity=[];for(const file of (await walk(out)).sort()){
 if(/\.(?:js|css|html|json|txt|svg)$/.test(file)||['_headers','_redirects'].includes(relative(out,file)))await writeFile(file,(await readFile(file,'utf8')).replaceAll('\r\n','\n'));
 const data=await readFile(file);integrity.push({path:relative(out,file).replaceAll('\\','/'),sha256:createHash('sha256').update(data).digest('hex'),bytes:data.length});
}
console.log('PUBLIC_ASSET_INTEGRITY='+JSON.stringify(integrity));
console.log('Farad static preview prepared: '+names.length+' assets; no production config, private credentials or live endpoints.');
