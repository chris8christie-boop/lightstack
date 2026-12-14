/* Serves /_blob/<id>: photos uploaded in this browser come from the cache, demo photos from the _blob folder. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const i = url.pathname.indexOf('/_blob/');
  if (i < 0) return;
  const local = new URL(url.pathname.slice(i + 1), self.registration.scope).href;
  e.respondWith((async () => {
    const c = await caches.open('lightstack-blobs');
    const hit = (await c.match(local)) || (await c.match(e.request.url));
    if (hit) return hit;
    const r = await fetch(local);
    return new Response(await r.blob(), {status: r.status, headers: {'Content-Type': 'image/jpeg'}});
  })());
});
