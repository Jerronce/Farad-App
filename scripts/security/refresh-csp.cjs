// Farad site only. Static inline structured data uses content hashes, never
// unsafe-inline/eval for executable scripts. No other product is rewritten.
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),file=path.join(root,'firebase.json'),config=JSON.parse(fs.readFileSync(file));
if(config.hosting?.site!=='farad'||Array.isArray(config.hosting))throw Error('Expected exact Farad Hosting config');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),hashes=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!m[1].includes('src=')).map(m=>"'sha256-"+crypto.createHash('sha256').update(m[2]).digest('base64')+"'");
let changed=0;
for(const rule of config.hosting.headers)for(const header of rule.headers)if(header.key.toLowerCase()==='content-security-policy'){
 const directives=header.value.split(';').map(d=>d.trim()).filter(Boolean).map(d=>d.startsWith('script-src ')?d.split(/\s+/).filter(v=>v!=="'unsafe-inline'").join(' ')+' '+hashes.join(' '):d);
 if(!directives.some(d=>d.startsWith('script-src-attr ')))directives.push("script-src-attr 'none'");
 if(!directives.some(d=>d.startsWith('frame-ancestors ')))throw Error('Clickjacking protection missing');
 header.value=directives.join('; ');changed++;
}
if(changed!==4)throw Error('Unexpected Farad CSP rule count');
fs.writeFileSync(file,JSON.stringify(config,null,2)+'\n');console.log(JSON.stringify({faradPoliciesUpdated:changed,inlineScriptHashes:hashes.length,otherSitesModified:false}));
