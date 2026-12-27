import {mkdir,copyFile,readFile,readdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const src=new URL('../fresh-farad/',import.meta.url),dst=new URL('../dist-farad-fresh/',import.meta.url);
const files=['404.html','_headers','app.mjs','index.html','planner.mjs','robots.txt','style.css'];
const actual=(await readdir(src)).sort();if(JSON.stringify(actual)!==JSON.stringify(files))throw Error('Unexpected preview file');
await mkdir(dst,{recursive:true});
const checks=[];
for(const file of files){const raw=await readFile(new URL(file,src));const s=raw.toString('utf8');
 if(/(?:firebaseapp\.com|web\.app|supabase\.co|onrender\.com|flutterwave|sb_(?:secret|publishable)_|localStorage|sessionStorage|fetch\s*\(|XMLHttpRequest|navigator\.serviceWorker)/i.test(s))throw Error('Unexpected live endpoint, secret, storage or network API: '+file);
 await copyFile(new URL(file,src),new URL(file,dst));const copied=await readFile(new URL(file,dst));if(!raw.equals(copied))throw Error('Artifact mismatch');
 checks.push(createHash('sha256').update(raw).digest('hex')+'  '+file);
}
await writeFile(new URL('../farad-fresh-artifact.sha256',import.meta.url),checks.join('\n')+'\n');
console.log('Built and verified '+checks.length+' exact static assets; no deploy.');
