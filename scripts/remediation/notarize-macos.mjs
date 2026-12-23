// Optional future activation. No enrollment, certificate purchase, test-root
// installation, Gatekeeper override or credential generation is performed.
import fs from 'node:fs';import path from 'node:path';import {execFileSync} from 'node:child_process';
const [input,output]=process.argv.slice(2),env=process.env;
if(process.platform!=='darwin'||env.FARAD_MACOS_SIGNING_ENABLED!=='true'||env.GITHUB_REPOSITORY!=='Jerronce/Farad-App'||!input||!output)throw Error('Existing authorized macOS signing environment required');
const identity=env.APPLE_DEVELOPER_IDENTITY||'',team=env.APPLE_TEAM_ID||'',profile=env.APPLE_NOTARY_KEYCHAIN_PROFILE||'';
if(!/^Developer ID Application: [^\r\n<>]+ \([A-Z0-9]{10}\)$/.test(identity)||!new RegExp('\\('+team+'\\)$').test(identity)||!/^[A-Z0-9]{10}$/.test(team)||!/^[A-Za-z0-9_.-]{1,80}$/.test(profile))throw Error('An existing Developer ID identity, matching team and protected notary profile are required');
const app=fs.realpathSync(input),base=fs.realpathSync('build');if(!app.startsWith(base+path.sep)||!app.endsWith('.app')||fs.existsSync(output))throw Error('Only a new artifact from this build can be signed');
function run(command,args){try{return execFileSync(command,args,{encoding:'utf8',stdio:'pipe',maxBuffer:16*1024*1024});}catch{throw Error('Apple signing/notarization failed; private command output withheld');}}
if(!run('security',['find-identity','-v','-p','codesigning']).includes('"'+identity+'"'))throw Error('Developer ID is not available in the protected build keychain');
const nested=[];function walk(dir){for(const file of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,file.name);if(file.isSymbolicLink())continue;if(file.isDirectory()){walk(p);if(/\.(framework|app|xpc|appex)$/.test(file.name))nested.push(p);}else if(/\.(dylib|so)$/.test(file.name))nested.push(p);}}
walk(app);for(const target of [...nested,app])run('codesign',['--force','--timestamp','--options','runtime','--sign',identity,...(target===app?['--entitlements','macos/Runner/Release.entitlements']:[]),target]);
run('codesign',['--verify','--deep','--strict',app]);
const zip=path.resolve(output);run('ditto',['-c','-k','--sequesterRsrc','--keepParent',app,zip]);
const response=JSON.parse(run('xcrun',['notarytool','submit',zip,'--keychain-profile',profile,'--wait','--output-format','json']));
if(response.status!=='Accepted')throw Error('Apple did not accept notarization');
run('xcrun',['stapler','staple',app]);run('xcrun',['stapler','validate',app]);run('spctl',['--assess','--type','execute','--verbose=2',app]);
// Recreate only our own new ZIP so it contains the stapled ticket.
fs.unlinkSync(zip);run('ditto',['-c','-k','--sequesterRsrc','--keepParent',app,zip]);
fs.writeFileSync(zip+'.verification.json',JSON.stringify({source:env.GITHUB_SHA,developerIdSigned:true,notarization:'Accepted',ticketStapled:true,gatekeeperAssessmentPassed:true,storeApproval:false},null,2));
