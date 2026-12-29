import fs from 'node:fs';
const graph=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
if(!Array.isArray(graph.packages))throw Error('Dependency resolution missing');
const installed=new Set(graph.packages.map(x=>x.name));
for(const p of installed)if(/^(firebase_|cloud_firestore|google_sign_in|geolocator)/.test(p))throw Error('Inactive native provider dependency remains: '+p);
for(const p of ['flutter','shared_preferences','speech_to_text','url_launcher'])if(!installed.has(p))throw Error('Required planner package missing: '+p);
console.log('Actual offline planner dependency graph excludes Firebase, Google sign-in and geolocation; retained local preferences, consent-based speech and external browser');
