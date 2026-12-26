// offline cache for the app shell.
// CACHE gets the commit SHA stamped in by the deploy workflow; this value is only for local runs
const CACHE = "odia-keyboard-dev";
const ASSETS = [
  "./",
  "./index.html",
  "./styles/base.css",
  "./styles/editor.css",
  "./styles/keyboard.css",
  "./styles/print.css",
  "./scripts/app.js",
  "./scripts/app-init.js",
  "./scripts/editor.js",
  "./scripts/keyboard.js",
  "./scripts/phonetic.js",
  "./scripts/phonetic-mode.js",
  "./scripts/formatter.js",
  "./scripts/data.js",
  "./manifest.json",
  "./assets/favicon.svg",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-192.png",
  "./assets/icon-maskable-512.png",
  "./assets/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        cache.addAll(ASSETS.map((url) => new Request(url, { cache: "reload" })))
      )
  );
});
self.addEventListener("message", (event) => {
  const type = event.data && event.data.type;
  if (type === "SKIP_WAITING") event.waitUntil(self.skipWaiting());
  // the page asks a waiting worker which build it carries, for the update dialog
  else if (type === "GET_VERSION" && event.ports[0])
    event.ports[0].postMessage({
      version: CACHE.replace("odia-keyboard-", ""),
    });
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
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin)
    return;
  event.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const cached = await cache.match(req, {
        ignoreSearch: req.mode === "navigate",
      });
      if (cached) return cached;
      if (req.mode === "navigate") {
        const shell = await cache.match("./index.html");
        if (
          shell &&
          new URL(req.url).pathname ===
            new URL(self.registration.scope).pathname
        )
          return shell;
      }
      return fetch(req);
    })
  );
});
