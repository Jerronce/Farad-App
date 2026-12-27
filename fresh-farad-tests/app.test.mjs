import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../fresh-farad/index.html',import.meta.url),'utf8');
const css=await readFile(new URL('../fresh-farad/style.css',import.meta.url),'utf8');
const headers=await readFile(new URL('../fresh-farad/_headers',import.meta.url),'utf8');
test('standalone entry has explicit status, accessible labels, external modules and mobile CSS',()=>{assert.match(html,/type="module" src="\.\/app\.mjs"/);assert.match(html,/href="\.\/style\.css"/);assert.match(html,/aria-live="polite"/);assert.match(html,/name="viewport"/);assert.match(css,/@media\(max-width:430px\)/);for(const key of ['kind','pickup','destination','date','time','vehicle','prompt']){assert.match(html,new RegExp('for="'+key+'"'));assert.match(html,new RegExp('id="'+key+'"'));}assert.match(headers,/connect-src 'none'/);assert.match(headers,/form-action 'none'/);assert.match(headers,/noindex, nofollow, noarchive/);assert.match(html,/No live AI, drivers, prices, payments or account storage connected/);});
function element(value=''){return {value,hidden:false,disabled:false,textContent:'',listeners:{},addEventListener(event,fn){this.listeners[event]=fn;},focus(){this.focused=true;},emit(event){let cancelled=false;this.listeners[event]?.({preventDefault(){cancelled=true}});return cancelled;}}}
test('actual entry module parses a prompt, enables explicit confirmation, invalidates on edits, resets and never calls backend',async()=>{
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);const elements=Object.fromEntries(ids.map(id=>[id,element()]));
 const keys=['kind','pickup','destination','date','time','vehicle'];elements['review-form'].elements={namedItem:name=>elements[name]};
 const example={...element(),dataset:{example:'Ride from A to B tomorrow morning.'}};
 globalThis.document={getElementById:id=>elements[id],querySelectorAll:()=>[example]};
 const oldFetch=globalThis.fetch;let network=0;globalThis.fetch=()=>{network++;throw Error('Unexpected network call');};
 try{
  await import('../fresh-farad/app.mjs');
  assert.equal(elements.confirm.disabled,true);
  example.emit('click');assert.match(elements.prompt.value,/Ride from A/);assert.equal(elements.prompt.focused,true);
  assert.equal(elements['prompt-form'].emit('submit'),true);
  assert.equal(elements['map-from'].textContent,'A');assert.equal(elements['map-to'].textContent,'B');
  assert.equal(elements.confirm.disabled,false);assert.equal(elements.confirmation.hidden,true);
  assert.equal(elements['review-form'].emit('submit'),true);
  assert.equal(elements.confirmation.hidden,false);assert.equal(elements['outline-state'].textContent,'Confirmed outline');
  elements.destination.value='a';elements['review-form'].emit('input');
  assert.equal(elements.confirmation.hidden,true);assert.equal(elements.confirm.disabled,true);
  elements.reset.emit('click');assert.equal(elements.prompt.value,'');
  for(const k of keys)assert.equal(elements[k].value,'');
  assert.equal(elements['map-from'].textContent,'Pickup point');assert.equal(network,0);
 }finally{globalThis.fetch=oldFetch;delete globalThis.document;}
});
test('landing preview routes account interactions to the existing exact authorized staging page without app-side sign-in',()=>{const authHrefs=[...html.matchAll(/href="([^"]*\/migration-preview)"/g)].map(x=>x[1]);assert.equal(authHrefs.length,2);assert.ok(authHrefs.every(x=>x==='https://migration-preview.prae-farad-ai.pages.dev/migration-preview'));assert.doesNotMatch(html,/password|access_token|apiKey|<iframe/i);});
