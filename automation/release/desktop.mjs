import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {sha,product,ROOT} from './core.mjs';
export function verifyFeed(envelope,publicKey,{id,platform,installedSequence=0,now=Date.now()}={}){
  if(!envelope||typeof envelope.payload!=='string'||envelope.payload.length>100000||typeof envelope.signature!=='string')throw Error('Invalid update envelope');
  const bytes=Buffer.from(envelope.payload,'base64');
  if(!crypto.verify(null,bytes,publicKey,Buffer.from(envelope.signature,'base64')))throw Error('Update signature invalid');
  const feed=JSON.parse(bytes.toString('utf8')),p=product(id);
  if(feed.schema!==1||feed.product!==id||feed.platform!==platform||!Number.isSafeInteger(feed.sequence)||feed.sequence<=installedSequence)throw Error('Wrong or replayed update');
  if(!Number.isFinite(Date.parse(feed.expires))||Date.parse(feed.expires)<=now||Date.parse(feed.issued)>now+300000||Date.parse(feed.expires)-Date.parse(feed.issued)>45*86400000)throw Error('Expired or invalid update lifetime');
  if(!/^[a-f0-9]{64}$/.test(feed.sha256)||!Number.isSafeInteger(feed.bytes)||feed.bytes<1||feed.bytes>500000000)throw Error('Invalid update size/hash');
  const url=new URL(feed.url),prefix=`https://github.com/${p.repository}/releases/download/`;
  if(!feed.url.startsWith(prefix)||url.protocol!=='https:'||url.username||url.password||url.hash||url.search)throw Error('Untrusted update location');
  if(!feed.codeSigned||!['windows-msix','macos-pkg'].includes(platform))throw Error('Unsupported or unsigned native update');
  if(platform==='windows-msix'&&!url.pathname.endsWith('.msix')||platform==='macos-pkg'&&!url.pathname.endsWith('.pkg'))throw Error('Wrong package type');
  return feed;
}
export function signFeed(feed,privateKey){const bytes=Buffer.from(JSON.stringify(feed));return {payload:bytes.toString('base64'),signature:crypto.sign(null,bytes,privateKey).toString('base64')};}
async function main(){
  const [command,id,platform,input,installed='0',destination]=process.argv.slice(2);
  if(command==='sign'){
    if(!process.env.DESKTOP_UPDATE_PRIVATE_KEY)throw Error('Protected update signing key missing');
    const feed=JSON.parse(fs.readFileSync(input,'utf8')),envelope=signFeed(feed,process.env.DESKTOP_UPDATE_PRIVATE_KEY);
    verifyFeed(envelope,fs.readFileSync(path.join(ROOT,'desktop-public-key.pem')),{id,platform,installedSequence:Number(installed)});
    fs.writeFileSync(destination,JSON.stringify(envelope)+'\n',{flag:'wx'});return;
  }
  if(command!=='check')throw Error('Use check or sign');
  const feed=verifyFeed(JSON.parse(fs.readFileSync(input,'utf8')),fs.readFileSync(path.join(ROOT,'desktop-public-key.pem')),{id,platform,installedSequence:Number(installed)});
  // Installation belongs to the OS/store updater. This tool never executes downloaded code.
  console.log(JSON.stringify({updateAvailable:true,version:feed.version,sequence:feed.sequence,url:feed.url,sha256:feed.sha256,bytes:feed.bytes,installerExecution:false}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
