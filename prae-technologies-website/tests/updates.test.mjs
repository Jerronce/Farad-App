import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {renderUpdates,updateLink,videoLink} from '../src/updates.mjs';
const site=JSON.parse(fs.readFileSync(new URL('../src/data/site.json',import.meta.url)));
test('all four public products have real dated updates and verified website links',()=>{
  assert.equal(site.news.length,4);
  assert.deepEqual(new Set(site.news.map(n=>new URL(n.href).hostname)),new Set(['farad.praetechnologies.online','prachat.praetechnologies.online','mexty.praetechnologies.online','praehire.com']));
  for(const n of site.news){assert.ok(updateLink(n.href));assert.equal(n.date,'2026-12-22');assert.ok(n.text.length>60);}
});
test('announcement distinguishes testing builds from public app-store listings',()=>{
  const farad=site.news.find(n=>n.href.includes('farad.'));
  assert.match(farad.availability,/not published/i);
  assert.match(farad.text,/private testing/i);
  assert.doesNotMatch(renderUpdates(site.news),/apps\.apple\.com|play\.google\.com|Available on every headset|download on the app store/i);
});
test('untrusted markup and unsupported destinations cannot become executable news links',()=>{
  const html=renderUpdates([{title:'<img src=x onerror=alert(1)>',text:'<script>secret</script>',href:'javascript:alert(1)',category:'test'}]);
  assert.doesNotMatch(html,/<img|<script|javascript:/);
  assert.match(html,/&lt;script&gt;/);
  for(const link of ['https://attacker.example/','https://farad.praetechnologies.online.attacker.example/','https://user:password@praehire.com/'])assert.equal(updateLink(link),null);
});
test('Mexty is described as a public chatbot without exposing private assistant data',()=>{
  const mexty=site.news.find(n=>n.href.includes('mexty.'));assert.match(mexty.text,/public personal chatbot/i);assert.doesNotMatch(mexty.text,/JerryAI|medical records|administrator|API key/i);
});

test('Farad video is an owner-supplied click-to-open link without autoplay or tracking embeds',()=>{
  const html=renderUpdates(site.news);
  assert.ok(html.includes('https://www.youtube.com/shorts/9H9258N5ids'));
  assert.match(html,/rel="noopener noreferrer"/);
  assert.doesNotMatch(html,/<iframe|<video|autoplay|ytimg\.com/);
  for(const link of ['javascript:alert(1)','https://www.youtube.com.attacker.example/shorts/9H9258N5ids','https://user:pass@www.youtube.com/shorts/9H9258N5ids','https://www.youtube.com/shorts/9H9258N5ids?track=yes'])assert.equal(videoLink(link),null);
});
