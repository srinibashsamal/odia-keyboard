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
      // bypass the HTTP cache so the new precache never picks up stale files
      .then((cache) =>
        cache.addAll(ASSETS.map((u) => new Request(u, { cache: "reload" })))
      )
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

// stale-while-revalidate, same-origin GETs only (fonts + GitHub API go straight to network)
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin)
    return;

  const isPage = req.mode === "navigate";

  const fetched = fetch(req).then((res) => {
    if (res.ok) {
      const clone = res.clone();
      caches.open(CACHE).then((cache) => cache.put(req, clone));
    }
    return res;
  });
  event.waitUntil(fetched.catch(() => {}));

  event.respondWith(
    caches
      .match(req, { ignoreSearch: isPage })
      .then(
        (cached) =>
          cached ||
          fetched.catch(() =>
            isPage ? caches.match("./index.html") : Response.error()
          )
      )
  );
});
