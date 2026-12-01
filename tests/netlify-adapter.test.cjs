'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
test('built Netlify candidate preserves CORS, auth, body limits and fail-closed payments with no credentials',async()=>{
  // Isolated process: these are intentionally empty fixture inputs, never a server export.
  for(const name of ['FARAD_FIREBASE_SERVICE_ACCOUNT_JSON','PRAEHIRE_FIREBASE_SERVICE_ACCOUNT_JSON','FLUTTERWAVE_SECRET_KEY','FLUTTERWAVE_WEBHOOK_SECRET','FARAD_PAYMENT_POLICY_CONFIRMED'])delete process.env[name];
  const {default:handler,config}=await import('../netlify-dist/farad.mjs');
  assert.equal(config.path,'/api/farad/*');
  const request=(route,options)=>new Request('https://candidate.invalid/api/farad'+route,options);
  const health=await handler(request('/health'));assert.equal(health.status,200);const body=await health.json();assert.equal(body.billingConfigured,false);assert.equal(body.aiConfigured,false);
  const denied=await handler(request('/health',{headers:{Origin:'https://untrusted.invalid'}}));assert.equal(denied.status,403);
  const cors=await handler(request('/intent',{method:'OPTIONS',headers:{Origin:'https://farad.web.app'}}));assert.equal(cors.status,204);assert.equal(cors.headers.get('Access-Control-Allow-Origin'),'https://farad.web.app');
  for(const route of ['/payments/intents','/payments/verify','/payments/webhook']){const response=await handler(request(route,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}));assert.equal(response.status,503);assert.equal((await response.json()).error.code,'PAYMENT_SETUP_PENDING');}
  const unauthorized=await handler(request('/subscription'));assert.equal(unauthorized.status,503);assert.equal((await unauthorized.json()).error.code,'BACKEND_NOT_CONFIGURED');
});

test('built Netlify candidate verifies signed fixture tokens and uses actual local Firestore; revoked tokens and oversized bodies fail',async()=>{
  require('./fixtures/synthetic.cjs').requireLocalEmulators();
  const {generateKeyPairSync,createSign}=require('node:crypto');
  const pair=generateKeyPairSync('rsa',{modulusLength:2048}),project='demo-farad-security';
  const jwk=pair.publicKey.export({format:'jwk'});jwk.kid='netlify-fixture-key';
  process.env.FARAD_FIREBASE_PROJECT_ID=project;
  process.env.FARAD_FIREBASE_SERVICE_ACCOUNT_JSON=JSON.stringify({project_id:project,client_email:'synthetic@farad-fixture.invalid',private_key:pair.privateKey.export({format:'pem',type:'pkcs8'})});
  const nativeFetch=global.fetch;let disabled=false,localCalls=0;
  global.fetch=async(url,options)=>{
    const target=String(url);
    if(target==='https://oauth2.googleapis.com/token')return new Response(JSON.stringify({access_token:'synthetic-only',expires_in:3600}));
    if(target.startsWith('https://www.googleapis.com/service_accounts/'))return new Response(JSON.stringify({keys:[jwk]}));
    if(target==='https://identitytoolkit.googleapis.com/v1/projects/'+project+'/accounts:lookup')return new Response(JSON.stringify({users:[{localId:'fixture-netlify-user',disabled,validSince:'0'}]}));
    assert.ok(target.startsWith('https://firestore.googleapis.com/v1/projects/'+project+'/'),'No external provider calls permitted');
    localCalls++;return nativeFetch('http://127.0.0.1:18080'+new URL(target).pathname,{...options,headers:{...options.headers,Authorization:'Bearer owner'}});
  };
  try{
    const url=require('node:url').pathToFileURL(require('node:path').resolve(__dirname,'../netlify-dist/farad.mjs'));url.search='signed-fixture';
    const {default:handler}=await import(url.href);
    const now=Math.floor(Date.now()/1000),b64=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
    const head=b64({alg:'RS256',typ:'JWT',kid:jwk.kid}),claims=b64({sub:'fixture-netlify-user',aud:project,iss:'https://securetoken.google.com/'+project,iat:now-10,auth_time:now-10,exp:now+300,email:'synthetic@farad-fixture.invalid',email_verified:true});
    const data=head+'.'+claims,token=data+'.'+createSign('RSA-SHA256').update(data).sign(pair.privateKey).toString('base64url');
    const request=(path,options={})=>new Request('https://candidate.invalid/api/farad'+path,{...options,headers:{Authorization:'Bearer '+token,...options.headers}});
    const result=await handler(request('/subscription'));assert.equal(result.status,200);assert.equal((await result.json()).planId,'free');assert.ok(localCalls>0);
    const oversized=await handler(request('/intent',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:'x'.repeat(20000)})}));assert.equal(oversized.status,413);
    disabled=true;const revoked=await handler(request('/subscription'));assert.equal(revoked.status,401);
  }finally{global.fetch=nativeFetch;delete process.env.FARAD_FIREBASE_SERVICE_ACCOUNT_JSON;delete process.env.FARAD_FIREBASE_PROJECT_ID;}
});
