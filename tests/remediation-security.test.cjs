const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const root=path.resolve(__dirname,'..'),availability=JSON.parse(fs.readFileSync(path.join(root,'public/service-availability.json')));
test('unverified transport regions, operators and real booking claims are never advertised as available',()=>{
 assert.equal(availability.liveTransportationEnabled,false);assert.equal(availability.bindingBookingsAvailable,false);assert.deepEqual(availability.operatingRegions,[]);assert.deepEqual(availability.verifiedTransportationOperators,[]);assert.equal(availability.turnByTurnNavigationAvailable,false);assert.equal(availability.support,'support@praetechnologies.online');
});
test('static Farad CSP rejects inline executable/event-handler injection while preserving reviewed auth/payment/headset dependencies',()=>{
 const config=JSON.parse(fs.readFileSync(path.join(root,'firebase.json'))),html=fs.readFileSync(path.join(root,'index.html'),'utf8');assert.equal(config.hosting.site,'farad');let count=0;
 for(const row of config.hosting.headers)for(const header of row.headers)if(header.key==='Content-Security-Policy'){
  const parts=header.value.split(';').map(d=>d.trim()),script=parts.find(d=>d.startsWith('script-src '));assert.ok(script);assert.ok(!script.includes("'unsafe-inline'"));assert.ok(!script.includes("'unsafe-eval'"));assert.ok(parts.includes("script-src-attr 'none'"));assert.ok(parts.includes("object-src 'none'"));assert.ok(parts.includes("frame-ancestors 'none'"));assert.ok(script.includes('https://apis.google.com'));assert.ok(header.value.includes('https://ghilioncpsqcaixzppid.supabase.co'));assert.ok(header.value.includes('https://checkout.flutterwave.com'));
  for(const m of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))if(!m[1].includes('src='))assert.ok(script.includes("'sha256-"+crypto.createHash('sha256').update(m[2]).digest('base64')+"'"));count++;
 }assert.equal(count,4);
});
