import fs from 'node:fs';
import path from 'node:path';
const OUTPUT='dist-cloudflare-preview';
const origin='https://migration-preview.prae-autonomous-systems.pages.dev';
export function once(source,before,after,label){if(source.split(before).length!==2)throw Error('Preview source mismatch: '+label);return source.replace(before,()=>after);}
export function previewIndex(html){
 html=html.replace(/<script\s+src=["']\/env\.js["'][^>]*><\/script>/gi,'');
 html=html.replace(/<script>\s*if\s*\(\s*"serviceWorker"\s+in\s+navigator\s*\)[\s\S]*?<\/script>/g,'');
 html=html.replace(/<meta\s+name=["']robots["'][^>]*>/gi,'<meta name="robots" content="noindex,nofollow">');
 if(!/<meta name="robots"/i.test(html))html=html.replace('</head>','<meta name="robots" content="noindex,nofollow"></head>');
 html=html.replace(/<link\s+rel=["'](?:canonical|manifest)["'][^>]*>/gi,'');
 if(/serviceWorker\.register|src=["']\/env\.js/.test(html))throw Error('Unsafe preview registration');
 return html;
}
export function finishPreview(){
 const out=path.resolve(OUTPUT);
 if(!fs.existsSync(path.join(out,'index.html')))throw Error('Missing original website build');
 for(const file of ['sw.js','env.js','404.html','_redirects','manifest.json','manifest.webmanifest'])fs.rmSync(path.join(out,file),{force:true});
 fs.rmSync(path.join(out,'.well-known'),{recursive:true,force:true});
 fs.rmSync(path.join(out,'sitemap.xml'),{force:true});fs.writeFileSync(path.join(out,'robots.txt'),'User-agent: *\nDisallow: /\n');
 fs.copyFileSync(path.join(out,'index.html'),path.join(out,'migration-preview.html'));
 const csp="default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self' https://ghilioncpsqcaixzppid.supabase.co; frame-src 'none'; media-src 'self' blob:; manifest-src 'self'; worker-src 'self'; upgrade-insecure-requests";
 fs.writeFileSync(path.join(out,'_headers'),"/*\n  Content-Security-Policy: "+csp+"\n  X-Robots-Tag: noindex, nofollow\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n  X-Frame-Options: DENY\n  Cache-Control: no-store\n  Permissions-Policy: microphone=(), camera=(), geolocation=(), payment=(), xr-spatial-tracking=(self)\n  Cross-Origin-Opener-Policy: same-origin-allow-popups\n");
 let files=0,total=0;
 function visit(dir){for(const f of fs.readdirSync(dir,{withFileTypes:true})){
  const p=path.join(dir,f.name);if(f.isDirectory()){visit(p);continue;}if(!f.isFile()||/^\.env(?:\.|$)|\.map$/i.test(f.name))throw Error('Unexpected private/build artifact file');
  const stat=fs.statSync(p);files++;total+=stat.size;if(stat.size>25*1024*1024)throw Error('Cloudflare Pages file exceeds size limit');
  if(/\.(js|mjs|html|json|css|txt)$/i.test(f.name)){
   const text=fs.readFileSync(p,'utf8');if(/-----BEGIN (?:RSA |EC )?PRIVATE KEY-----|sb_secret_[A-Za-z0-9_-]{20,}|sk-(?:proj-)?[A-Za-z0-9_-]{30,}/.test(text))throw Error('Potential private secret in preview artifact');
  }
 }}
 visit(out);console.log(JSON.stringify({targetOrigin:origin,files,totalBytes:total,output:OUTPUT}));
}
