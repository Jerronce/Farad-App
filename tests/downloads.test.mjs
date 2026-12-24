import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {detectDownloadPlatform,renderDownloads} from '../src/prompt/downloads.js';

const cases=[
  ['Android phone', {userAgent:'Mozilla/5.0 (Linux; Android 14; Infinix X6528B) AppleWebKit/537.36'},'android'],
  ['Android tablet', {userAgent:'Mozilla/5.0 (Linux; Android 13; Tablet) AppleWebKit/537.36'},'android'],
  ['iPhone', {userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'},'ios'],
  ['iPad', {userAgent:'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)'},'ios'],
  ['desktop-mode iPad', {userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X)',platform:'MacIntel',maxTouchPoints:5},'ios'],
  ['Mac', {userAgent:'Mozilla/5.0 (Macintosh; Intel Mac OS X)',maxTouchPoints:0},'macos'],
  ['Wear OS', {userAgent:'Linux; Android 14; Wear OS'},'wear-os'],
  ['Apple Watch', {userAgent:'Apple Watch watchOS 11'},'apple-watch'],
  ['Windows', {userAgent:'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'},'windows'],
  ['Linux', {userAgent:'Mozilla/5.0 (X11; Linux x86_64)'},'linux'],
  ['ChromeOS', {userAgent:'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0)'},'other'],
  ['reduced Android UA hint', {userAgentData:{platform:'Android'}},'android'],
  ['unknown', {},'other']
];

for (const [label,device,want] of cases) test(label,()=> {
  assert.equal(detectDownloadPlatform(device),want);
  const html=renderDownloads(device);
  const ids=[...html.matchAll(/id="download-([^"]+)"/g)].map(x=>x[1]);
  assert.equal(ids.length,7);
  assert.equal(new Set(ids).size,7);
  if (want!=='other') {
    assert.equal(ids[0],want);
    assert.equal((html.match(/Suggested for this device/g)||[]).length,1);
  } else {
    assert.doesNotMatch(html,/Suggested for this device/);
  }
  assert.doesNotMatch(html,/\.ipa|untagged-|farad-remediation-/i);
  assert.equal((html.match(/\.apk"/g)||[]).length,2);
});

test('only verified public preview links; no fake app store downloads',()=>{
  const html=renderDownloads({});
  const links=[...html.matchAll(/href="([^"]+)"/g)].map(x=>x[1]);
  assert.deepEqual(links.filter(x=>x.startsWith('https:')).sort(),[
    'https://github.com/Jerronce/Farad-App/releases/download/v2.2.3-android-preview.1/Farad-2.2.3-Android-arm64.apk',
    'https://github.com/Jerronce/Farad-App/releases/download/v2.2.3-android-preview.1/Farad-2.2.3-Android-armv7.apk',
    'https://github.com/Jerronce/Farad-App/releases/download/v2.2.3-ios-preview.1/altstore-source.json',
    'https://github.com/Jerronce/Farad-App/releases/tag/v2.2.3-android-preview.1',
    'https://github.com/Jerronce/Farad-App/releases/tag/v2.2.3-ios-preview.1',
    'https://github.com/Jerronce/Farad-App/releases/tag/v2.2.3-linux-preview.1',
    'https://github.com/Jerronce/Farad-App/releases/tag/v2.2.3-macos-preview.1'
  ]);
  assert.match(html,/not a native iOS download/);
  assert.match(html,/Safari cannot install that IPA directly/);
  assert.match(html,/own Apple account/);
  assert.match(html,/refreshing every seven days/);
  assert.match(html,/Signing, physical installation and operation of this preview are unverified/);
  assert.match(html,/does not install it on the watch/);
  assert.match(html,/not approved store releases/);
  assert.match(html,/cannot reliably identify your chip/);
  assert.match(html,/Native sign-in and device use are not verified end-to-end/);
  assert.match(html,/Never disable device security/);
});

test('Android exposes both architectures, with no automatic download or guessed architecture',()=>{
  const html=renderDownloads({userAgent:'Android'});
  assert.match(html,/Download ARM64 APK/);
  assert.match(html,/Download ARMv7 APK/);
  assert.match(html,/Preview notes and checksums/);
  assert.match(html,/Open Farad on Android/);
  assert.doesNotMatch(html,/window\.location|location\.assign|<iframe|<script/i);
});

test('iOS keeps Safari first and offers only opt-in preview documentation and source, not direct install',()=>{
  const html=renderDownloads({userAgent:'iPhone'});
  const ios=html.match(/<article class="plan-card" id="download-ios">([\s\S]*?)<\/article>/)[1];
  const actions=[...ios.matchAll(/href="([^"]+)"/g)].map(x=>x[1]);
  assert.deepEqual(actions,[
    '#home',
    'https://github.com/Jerronce/Farad-App/releases/tag/v2.2.3-ios-preview.1',
    'https://github.com/Jerronce/Farad-App/releases/download/v2.2.3-ios-preview.1/altstore-source.json'
  ]);
  assert.doesNotMatch(ios,/href="[^"]*\.ipa"|itms-services:|<script|<iframe/i);
});

test('cross-device options can override detection safely',()=>{
  const html=renderDownloads({userAgent:'Apple Watch watchOS 11'},'download-ios');
  assert.equal([...html.matchAll(/id="download-([^"]+)"/g)][0][1],'ios');
  assert.match(html,/Selected device/);
  assert.doesNotMatch(html,/Suggested for this device/);
  assert.doesNotMatch(renderDownloads({},'download-<script>'),/<script>/);
});

test('download route and navigation are wired into the production entry source',()=>{
  const src=readFileSync(new URL('../src/app.js',import.meta.url),'utf8');
  assert.match(src,/import \{renderDownloads\} from '\.\/prompt\/downloads\.js'/);
  assert.match(src,/<a href="#download">Download<\/a>/);
  assert.match(src,/page==='download'.*renderDownloads\(window\.navigator,page\)/);
});
