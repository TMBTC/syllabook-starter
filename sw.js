// Offline cache for Syllabook. Built by tools/build_site.py. Build 20261222-062949.
const V = 'sb-a25fc491';
const CORE = ["courses.json", "fonts/BricolageGrotesque-600.woff2", "fonts/BricolageGrotesque-700.woff2", "fonts/IBMPlexMono-500.woff2", "fonts/SourceSans3-400.woff2", "fonts/SourceSans3-600.woff2", "fonts/fonts.css", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "index.html", "manifest.webmanifest", "./"];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('sb-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// Cache first so it opens instantly offline; refresh the cache in the background so updates arrive on the next open.
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.open(V).then(async c => {
    const hit = await c.match(r, {ignoreSearch: true});
    const net = fetch(r).then(res => { if (res && res.ok) c.put(r, res.clone()); return res; }).catch(() => null);
    e.waitUntil(net);
    return hit || (await net) || (r.mode === 'navigate' ? await c.match('./') : Response.error());
  }));
});
