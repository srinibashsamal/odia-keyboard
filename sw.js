// caches the app files so it works offline.
// bump CACHE on every release, otherwise visitors keep the old files
const CACHE = "odia-keyboard-v4";
const ASSETS = [
  "./",
  "./index.html",
  "./styles/base.css",
  "./styles/editor.css",
  "./styles/keyboard.css",
  "./styles/print.css",
  "./scripts/app.js",
  "./scripts/editor.js",
  "./scripts/keyboard.js",
  "./scripts/phonetic.js",
  "./scripts/phonetic-mode.js",
  "./scripts/data.js",
  "./manifest.json",
  "./assets/favicon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("odia-keyboard-") && k !== CACHE)
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  event.respondWith(
    caches.match(req).then((cached) => {
      const fetched = fetch(req)
        .then((res) => {
          // refresh the cached copy in the background (own files only)
          if (res.ok && new URL(req.url).origin === self.location.origin) {
            const clone = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, clone));
          }
          return res;
        })
        .catch(() => cached);
      return cached || fetched;
    })
  );
});
