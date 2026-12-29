import fs from 'node:fs';
const target=process.argv[2];
if(process.env.GITHUB_REPOSITORY!=='Jerronce/Farad-App'||!['review/farad-desktop-continuity-20261230','review/farad-snap-offline-2.2.5-20261230'].includes(process.env.GITHUB_REF_NAME)||!['linux','windows','macos'].includes(target))throw Error('Only isolated desktop candidate branch');
const pub=fs.readFileSync('pubspec.yaml','utf8');
const out=pub.replace(/^  (?:firebase_core|firebase_auth|cloud_firestore|firebase_storage|google_sign_in|geolocator|flutter_dotenv|http):.*\r?\n/gm,'').replace(/^    - (?:lib\/mobile\/public-auth\.json|assets\/mobile\/|functions\/logistics\/(?:plans|countries)\.json)\r?\n/gm,'');
if(out===pub||/^(?:  (?:firebase_core|firebase_auth|cloud_firestore|firebase_storage|google_sign_in|geolocator):|    - lib\/mobile\/public-auth\.json)/m.test(out))throw Error('Inactive provider configuration was not removed');
fs.writeFileSync('pubspec.yaml',out.replace(/^version: .*$/m,'version: 2.2.5+27'));
if(target==='macos'){
 const p='macos/Runner.xcodeproj/project.pbxproj';
 let t=fs.readFileSync(p,'utf8');
 fs.writeFileSync(p,t.split(/\r?\n/).filter(x=>!x.includes('GoogleService-Info.plist')).join('\n'));
}
console.log('Desktop-only dependency and asset overlay prepared; no native auth or cloud provider enabled');
