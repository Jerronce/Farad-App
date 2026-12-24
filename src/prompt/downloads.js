// Device detection is only for presentation. Users can always pick another device.
// Keep distribution links explicit and public. Never link unpublished builds.
const RELEASES = Object.freeze({
  androidArm64: 'https://github.com/Jerronce/Farad-App/releases/download/v2.2.3-android-preview.1/Farad-2.2.3-Android-arm64.apk',
  androidArmv7: 'https://github.com/Jerronce/Farad-App/releases/download/v2.2.3-android-preview.1/Farad-2.2.3-Android-armv7.apk',
  android: 'https://github.com/Jerronce/Farad-App/releases/tag/v2.2.3-android-preview.1',
  ios: 'https://github.com/Jerronce/Farad-App/releases/tag/v2.2.3-ios-preview.1',
  iosSource: 'https://github.com/Jerronce/Farad-App/releases/download/v2.2.3-ios-preview.1/altstore-source.json',
  macos: 'https://github.com/Jerronce/Farad-App/releases/tag/v2.2.3-macos-preview.1',
  linux: 'https://github.com/Jerronce/Farad-App/releases/tag/v2.2.3-linux-preview.1'
});

export function detectDownloadPlatform({userAgent='', platform='', maxTouchPoints=0, userAgentData}={}) {
  const ua=String(userAgent).toLowerCase();
  const hint=String(userAgentData?.platform || platform).toLowerCase();
  if (/watch os|watchos|applewatch|apple watch/.test(ua+' '+hint)) return 'apple-watch';
  if (/wear os|wearos|android wear/.test(ua+' '+hint)) return 'wear-os';
  if (/iphone|ipad|ipod/.test(ua+' '+hint)) return 'ios';
  // iPad Safari may report itself as a Mac when requesting desktop websites.
  if (/mac/.test(ua+' '+hint) && Number(maxTouchPoints)>1) return 'ios';
  if (/android/.test(ua+' '+hint)) return 'android';
  if (/cros|chrome os|chromium os/.test(ua+' '+hint)) return 'other';
  if (/windows|win32|win64/.test(ua+' '+hint)) return 'windows';
  if (/macintosh|mac os|macos|macintel/.test(ua+' '+hint)) return 'macos';
  if (/linux|x11/.test(ua+' '+hint)) return 'linux';
  return 'other';
}

const cards = Object.freeze([
  {
    id:'android',name:'Android phone or tablet',status:'Signed Android preview · free download',
    body:'Download the Android APK for your phone or tablet. Choose ARM64 for most newer devices or ARMv7 only for a compatible 32-bit ARM device. We cannot reliably identify your chip from the browser. These are signed previews, not approved store releases. Native sign-in and device use are not verified end-to-end; live rides, fares and payments are not offered. Android may request permission to install the APK; never disable device security. For everyday use, open Farad online or choose Install app / Add to Home screen in Chrome if offered.',
    actions:[
      {label:'Download ARM64 APK',href:RELEASES.androidArm64},
      {label:'Download ARMv7 APK',href:RELEASES.androidArmv7},
      {label:'Preview notes and checksums',href:RELEASES.android},
      {label:'Open Farad on Android',href:'#home'}
    ]
  },
  {
    id:'ios',name:'iPhone or iPad',status:'Use the web app today',
    body:'Open Farad in Safari, tap Share, then Add to Home Screen (under More if needed). Choose Open as Web App if offered and tap Add. This creates a web app shortcut, not a native iOS download. For voluntary developer testing only, a separate unsigned preview IPA is available in the release notes. Safari cannot install that IPA directly. AltStore Classic users may try importing the source link into AltStore Classic and signing with their own Apple account; free personal signatures normally need refreshing every seven days. Signing, physical installation and operation of this preview are unverified. Native account and transport features are not verified; no live payments, dispatch or guaranteed rides are promised. This is not an approved App Store release. Use Safari for everyday use and never disable device security.',
    actions:[
      {label:'Open Farad for Safari',href:'#home'},
      {label:'View unsigned iOS developer preview',href:RELEASES.ios},
      {label:'AltStore Classic source (copy link for testing)',href:RELEASES.iosSource}
    ]
  },
  {
    id:'apple-watch',name:'Apple Watch',status:'Native app not available yet',
    body:'Apple Watch requires a compatible watchOS app. A Safari home screen shortcut on the paired iPhone does not install it on the watch. Use Farad on the paired iPhone for now.',
    action:{label:'See iPhone options',href:'#download-ios'}
  },
  {
    id:'wear-os',name:'Wear OS watch',status:'Experimental watch build under review',
    body:'There is no verified public Wear OS download yet; the phone APK is not a watch app. Use Farad on your paired Android phone.',
    action:{label:'See Android options',href:'#download-android'}
  },
  {
    id:'macos',name:'Mac',status:'Unsigned developer preview',
    body:'Intel and Apple Silicon preview for macOS 11 or later. No Apple Developer ID signature or notarization; normal installation may be blocked. Not an approved Mac App Store release. Use the browser version instead for everyday use.',
    action:{label:'View macOS preview',href:RELEASES.macos}
  },
  {
    id:'linux',name:'Linux',status:'Developer preview',
    body:'x86-64 AppImage and Ubuntu amd64 DEB previews. Broader Linux compatibility and physical-device use are unverified. This is a local journey planner, not a live transport or payment app.',
    action:{label:'View Linux preview',href:RELEASES.linux}
  },
  {
    id:'windows',name:'Windows',status:'Native app not published',
    body:'No verified public Windows-native installer is available. Use Farad in your browser for now.',
    action:{label:'Open Farad on Windows',href:'#home'}
  }
]);

export function renderDownloads(device={},route='download') {
  const detected=detectDownloadPlatform(device);
  const explicit=cards.find(card=>route==='download-'+card.id)?.id;
  const selected=explicit||detected;
  const ordered=[...cards].sort((a,b)=>Number(b.id===selected)-Number(a.id===selected));
  // All text and URLs originate in the static allowlist above, never browser data.
  return '<section class="plans-section" aria-labelledby="downloads-title"><div class="section-heading"><p class="eyebrow">FARAD ON YOUR DEVICES</p><h1 id="downloads-title">Download Farad</h1><p>Choose the version for your device. Where native downloads are still in review or not available, use the web version. Device selection is a suggestion; you can always choose another option.</p></div>'+
    '<div class="support-note"><h2>Want to use Farad right now?</h2><p>Open the full browser version. No installer is needed.</p><a class="button primary" href="#home">Open Farad online</a></div>'+
    '<div class="plans-grid download-grid">'+ordered.map(card=>'<article class="plan-card" id="download-'+card.id+'"><p class="plan-label">'+(card.id===selected?(explicit?'Selected device · ':'Suggested for this device · '):'')+card.status+'</p><h2>'+card.name+'</h2><p>'+card.body+'</p><div class="top-actions">'+(card.actions||[card.action]).map(action=>'<a class="button secondary" href="'+action.href+'">'+action.label+'</a>').join('')+'</div></article>').join('')+'</div><p class="plan-note">Support: <a href="mailto:support@praetechnologies.online">support@praetechnologies.online</a>. Never disable device security to install an app.</p></section>';
}
