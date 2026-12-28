/**
 * sw.js — Service Worker khusus repo watermark-saturnverfied (V2-r8-v2)
 * CACHE_NAME terpisah dari monitoring-cs-inkes agar tidak pernah bentrok.
 */
const CACHE_NAME = "watermark-saturnverfied-v2-20261228-r8-v2";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./style.css?v=20261228-2-r8-v2",
  "./style.css",
  "./app.js?v=20261228-2-r8-v2",
  "./app.js",
  "./watermark.js?v=20261228-2-r8-v2",
  "./watermark.js",
  "./offline-db.js?v=20261228-2-r8-v2",
  "./offline-db.js",
  "./sync.js?v=20261228-2-r8-v2",
  "./sync.js",
  "./firebase-config.js?v=20261228-2-r8-v2",
  "./firebase-config.js",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./logo-saturnus.webp",
  "./logo-INKES.webp"
];

// Aset opsional (disalin dari root monitoring-cs-inkes). Gagal 404 tidak menggagalkan install SW.
const OPTIONAL_ASSETS = [
  "./NotoSansExtraCondensed-Medium.woff2",
  "./NotoSansExtraCondensed-SemiBold.woff2",
  "./NotoSansExtraCondensed-Bold.woff2",
  "./ironman-head.webp",
  "./logo-INKES.png",
  "./logo-CS-INHOUSE.webp",
  "./logo-K3.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.allSettled(
        CORE_ASSETS.map((url) => cache.add(new Request(url, { cache: "reload" })))
      );
      await Promise.allSettled(
        OPTIONAL_ASSETS.map((url) => cache.add(url))
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith("watermark-saturnverfied-") && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Jangan cache request lintas origin (Firebase SDK, Firestore, Nominatim)
  if (url.origin !== self.location.origin) return;

  // Font & aset gambar: Cache-first (instan saat offline)
  if (/\.(woff2|webp|png|jpg|jpeg|svg)$/i.test(url.pathname)) {
    event.respondWith(
      caches.match(req, { ignoreSearch: true }).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return resp;
        });
      })
    );
    return;
  }

  // App shell HTML/JS/CSS: Stale-while-revalidate (terbuka instan meski sinyal lemah/offline)
  event.respondWith(
    caches.match(req, { ignoreSearch: false }).then((cached) => {
      const networkFetch = fetch(req)
        .then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return resp;
        })
        .catch(() => cached || caches.match("./index.html"));

      return cached || networkFetch;
    })
  );
});
