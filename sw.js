// Deadly End service worker: installable PWA (fullscreen, no browser bar)
// + offline play. Network-first so new versions land immediately; cache
// is only a fallback when the network is gone.
const CACHE = "deadly-end-v2";
self.addEventListener("install", (e) => { self.skipWaiting(); });
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    try {
      const fresh = await fetch(req);
      if (fresh.ok) {
        const cache = await caches.open(CACHE);
        cache.put(req, fresh.clone());
      }
      return fresh;
    } catch {
      const cached = await caches.match(req, { ignoreSearch: true });
      if (cached) return cached;
      if (req.mode === "navigate") {
        const home = await caches.match("index.html", { ignoreSearch: true });
        if (home) return home;
      }
      throw new Error("offline and not cached");
    }
  })());
});
