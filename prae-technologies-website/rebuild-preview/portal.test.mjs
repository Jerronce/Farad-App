import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {PRODUCT_IDS, matchProducts, EXAMPLES, resultLabel, initPortal} from "./site/main.mjs";
const html = readFileSync(new URL("./site/index.html", import.meta.url), "utf8");
const headers = readFileSync(new URL("./site/_headers", import.meta.url), "utf8");
class El {
  constructor(dataset={}) {this.dataset=dataset;this.textContent="";this.hidden=false;this.value="";this.handlers={};this.attrs={};}
  addEventListener(k,fn) {(this.handlers[k] ||= []).push(fn);}
  setAttribute(k,v) {this.attrs[k]=v;}
  async fire(k,data={}) {for(const fn of (this.handlers[k]||[])) await fn(data);}
}
function fixture(clipboard) {
  const els=Object.fromEntries(["goal","result","copy-result","search","example-title","example-desc","example-code","copy"].map(k=>[k,new El()]));
  const cards=PRODUCT_IDS.map(product=>new El({product}));
  const filters=["all",...PRODUCT_IDS].map(filter=>new El({filter}));
  const tabs=Object.keys(EXAMPLES).map(example=>new El({example}));
  const doc={getElementById:k=>els[k],querySelectorAll:s=>({"[data-product]":cards,"[data-filter]":filters,"[data-example]":tabs}[s])};
  const visible=()=>cards.filter(c=>!c.hidden).map(c=>c.dataset.product);
  initPortal(doc,clipboard);
  return {els,cards,filters,tabs,visible};
}
test("empty input, punctuation and null return every public product",()=> {
  for(const val of ["",null," !! "]) assert.deepEqual(matchProducts(val), PRODUCT_IDS);
});
test("common natural-language goals route to one relevant product",()=> {
  for(const [q,id] of [["Book a delivery","farad"],["Prepare for an interview","praehire"],["Support a stroke survivor","prachat"],["Explore Jerry's music","mexty"]]) assert.deepEqual(matchProducts(q),[id]);
});
test("multiple goals remain visible; unknown and markup not reinterpreted",()=> {
  assert.deepEqual(matchProducts("trip and interview"),["farad","praehire"]);
  assert.deepEqual(matchProducts("<iframe malicious>"),[]);
  assert.match(resultLabel([], "x"),/No matching/);
});
test("finder wires real click, keyboard and filter states",async()=> {
  const f=fixture();f.els.goal.value="interview";await f.els.search.fire("click");
  assert.deepEqual(f.visible(),["praehire"]);assert.equal(f.els.result.textContent,"1 matching product.");
  f.els.goal.value="delivery";let prevented=false;await f.els.goal.fire("keydown",{key:"Enter",preventDefault(){prevented=true;}});
  assert.equal(prevented,true);assert.deepEqual(f.visible(),["farad"]);
  await f.filters[3].fire("click");assert.deepEqual(f.visible(),["prachat"]);assert.equal(f.filters[3].attrs["aria-pressed"],"true");assert.equal(f.els.goal.value,"");
  await f.filters[0].fire("click");assert.deepEqual(f.visible(),PRODUCT_IDS);
});
test("clearing input and unknown searches are honest",async()=> {
  const f=fixture();f.els.goal.value="unrelated";await f.els.search.fire("click");assert.deepEqual(f.visible(),[]);assert.match(f.els.result.textContent,/No matching/);
  f.els.goal.value="";await f.els.goal.fire("input");assert.deepEqual(f.visible(),PRODUCT_IDS);
});
test("examples only contain documented public endpoints and a placeholder key",()=> {
  assert.match(EXAMPLES.time.code,/\/api\/v1\/time\?time_zone=Africa\/Lagos/);
  assert.match(EXAMPLES.health.code,/\/api\/v1\/health/);
  assert.match(EXAMPLES.time.code,/YOUR_CUSTOMER_API_KEY/);
  assert.equal(EXAMPLES.mcp.code,"https://mcp.praetechnologies.online/mcp");
});
test("copy writes exact selected example only, with success reported after write",async()=> {
  let copied;const f=fixture({writeText:async s=>{copied=s;}});
  assert.equal(f.els["example-code"].textContent,EXAMPLES.time.code);
  await f.tabs.find(t=>t.dataset.example==="mcp").fire("click");
  assert.equal(f.tabs.find(t=>t.dataset.example==="mcp").attrs["aria-pressed"],"true");
  await f.els.copy.fire("click");assert.equal(copied,EXAMPLES.mcp.code);assert.equal(f.els["copy-result"].textContent,"Example copied.");
});
test("clipboard denial and stale success are never misrepresented", async()=> {
  const d=fixture({writeText:async()=>{throw Error("denied");}});await d.els.copy.fire("click");assert.match(d.els["copy-result"].textContent,/unavailable/);
  let release;const f=fixture({writeText:()=>new Promise(r=>{release=r;})});const pending=f.els.copy.fire("click");
  await f.tabs.find(t=>t.dataset.example==="health").fire("click");release();await pending;assert.equal(f.els["copy-result"].textContent,"");
  const none=fixture();await none.els.copy.fire("click");assert.match(none.els["copy-result"].textContent,/unavailable/);
});
test("entry point exposes exact four public product domains and no private JerryAI link",()=> {
  assert.equal((html.match(/data-product="/g)||[]).length,4);
  for(const host of ["farad.praetechnologies.online","praehire.com","prachat.praetechnologies.online","mexty.praetechnologies.online"]) assert.ok(html.includes("https://"+host+"/"));
  assert.doesNotMatch(html,/jerryai\./i);
  assert.ok(html.includes("mailto:support@praetechnologies.online"));
});
test("preview clearly fences account and billing actions and excludes direct network/storage writes",()=> {
  assert.match(html,/Design preview/);assert.match(html,/New portal sign-in unavailable/);
  assert.match(html,/disabled>New portal sign-in unavailable/);
  assert.match(html,/Not connected/);assert.match(html,/This review cannot sign in or retrieve, issue, rotate or revoke keys, change plans, or take payments/);
  assert.doesNotMatch(html,/<form|<script[^>]+src="https?:/i);
  assert.match(headers,/connect-src 'none'/);assert.match(headers,/X-Robots-Tag: noindex, nofollow, noarchive/);
});
test("HTML links all local assets and local navigation targets",()=> {
  for(const id of ["home","main","products","talk","developers","api-dashboard","company","contact","founder","platform"]) {
    assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id);
  }
  for(const path of [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map(m=>m[1])) assert.ok(readFileSync(new URL("./site/"+path.slice(2),import.meta.url)).length>0,path);
});
