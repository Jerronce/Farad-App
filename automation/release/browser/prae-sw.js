/* PRAE_RELEASE_STAMP */
// Never cache HTML, prompts, auth callbacks, private APIs, payment data or medical data.
// Installation waits for the user or closed tabs; it never forces a reload.
self.addEventListener('message', event => {
  if (event.data?.type !== 'PRAE_APPLY_UPDATE' || !event.source?.url) return;
  if (new URL(event.source.url).origin === self.location.origin) event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate', event => event.waitUntil((async()=>{
  const owned=['prachat-prompt-','mexty-pwa-','mexty-public-assets-'];
  for(const name of await caches.keys())if(owned.some(prefix=>name.startsWith(prefix)))await caches.delete(name);
  await self.clients.claim();
})()));
// The browser HTTP cache still serves fingerprinted public assets according to Hosting headers.
// No fetch handler means all account and network requests keep their normal behavior.
