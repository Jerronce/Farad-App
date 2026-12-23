const test = require('node:test');
const assert = require('node:assert/strict');
const load = () => import('../src/auth/social-providers.js');

test('only declared providers can be selected and unavailable providers remain hidden', async () => {
  const {providerDetails,configuredProviders} = await load();
  for (const name of ['__proto__', 'constructor', 'https://attacker.invalid']) assert.throws(() => providerDetails(name));
  assert.deepEqual(configuredProviders(), ['google']);
  assert.deepEqual(configuredProviders({enabledProviders:['apple.com','github.com']}), ['apple','github']);
  assert.deepEqual(configuredProviders({enabledProviders:[]}), []);
});

test('Apple uses the Firebase OAuth adapter with name/email scopes and no embedded credential', async () => {
  const {createSocialProvider} = await load();
  class Provider { constructor(id) {this.id=id;this.scopes=[];} addScope(s){this.scopes.push(s);} }
  const provider=createSocialProvider('apple',{OAuthProvider:Provider});
  assert.equal(provider.id,'apple.com');assert.deepEqual(provider.scopes,['email','name']);
  assert.equal(Object.hasOwn(provider,'clientSecret'),false);
});

test('phone settings require explicit international numbers and do not guess a country', async () => {
  const {internationalPhone}=await load();
  assert.equal(internationalPhone('+234 (801) 234-5678'),'+2348012345678');
  assert.equal(internationalPhone('+44 7700 900123'),'+447700900123');
  for(const input of ['08012345678','+0123456789','+123','+1234567890123456','+2348012345678 ext 2'])assert.throws(()=>internationalPhone(input));
});

test('credential collisions preserve an existing customer account instead of silently merging',async()=>{
 const {socialAuthMessage}=await load();
 assert.match(socialAuthMessage({code:'auth/account-exists-with-different-credential'}),/existing method first/);
 assert.match(socialAuthMessage({code:'auth/operation-not-allowed'}),/not available/);
 assert.ok(!socialAuthMessage({message:'upstream-private-secret'}).includes('secret'));
});
