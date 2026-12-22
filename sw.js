const CACHE_NAME = "travelmate-v15";
const MAP_CACHE_NAME = "travelmate-map-tiles-v2";
const MEDIA_CACHE_NAME = "travelmate-media-v1";

const APP_FILES = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./phase2.js",
  "./phase3.js",
  "./phase4.js",
  "./phase5.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./database.js",
  "./images/hero.jpg",
  "./images/ooty.jpg",
  "./images/kodaikanal.jpg",
  "./images/mysore-palace.jpg",
  "./images/eiffel.jpg",
  "./images/colosseum.jpg",
  "./images/burj-khalifa.jpg",
  "./images/taj-mahal.jpg"
];

const CDN_FILES = [
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js",
  "https://unpkg.com/protomaps-leaflet@5.0.0/dist/protomaps-leaflet.js",
  "https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,500;0,600;0,700;1,500&display=swap"
];

const OFFLINE_MAP_FILE = "./ooty.pmtiles";

const STATIC_CDN_HOSTS = [
  "unpkg.com",
  "fonts.googleapis.com",
  "fonts.gstatic.com"
];

const MEDIA_HOSTS = [
  "upload.wikimedia.org"
];

const PRESERVED_CACHES = [CACHE_NAME, MAP_CACHE_NAME, MEDIA_CACHE_NAME];

function matchesHost(url, hosts) {
  return hosts.some((host) => url.hostname === host || url.hostname.endsWith("." + host));
}

// Install and cache app shell, images, CDN assets, and offline map archive
self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_NAME).then(async (cache) => {
        await Promise.allSettled(
          APP_FILES.map((file) => cache.add(new Request(file, { cache: "reload" })))
        );
        await Promise.allSettled(
          CDN_FILES.map((url) => cache.add(new Request(url)))
        );
      }),
      caches.open(MAP_CACHE_NAME).then(async (cache) => {
        const existing = await cache.match(OFFLINE_MAP_FILE);
        if (!existing) {
          await cache.add(OFFLINE_MAP_FILE);
        }
      })
    ])
  );

  self.skipWaiting();
});

// Activate service worker and remove stale caches (keeps map + fetched media caches)
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((name) => !PRESERVED_CACHES.includes(name))
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

// Serve app files, fetched media, map tiles, and offline PMTiles archive
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  const archiveURL = new URL(OFFLINE_MAP_FILE, self.registration.scope).href;

  // Handle PMTiles archive and byte-range (206) requests
  if (url.href === archiveURL) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(MAP_CACHE_NAME);
        const cachedArchive = await cache.match(archiveURL);
        if (!cachedArchive) return fetch(event.request);

        const range = event.request.headers.get("Range");
        if (!range) return cachedArchive;

        const archiveBytes = await cachedArchive.arrayBuffer();
        const totalSize = archiveBytes.byteLength;
        const match = range.match(/^bytes=(\d+)-(\d*)$/);
        if (!match) return new Response(null, { status: 416 });

        const start = Number(match[1]);
        const end = match[2] ? Math.min(Number(match[2]), totalSize - 1) : totalSize - 1;
        if (start >= totalSize || start > end) {
          return new Response(null, {
            status: 416,
            headers: { "Content-Range": `bytes */${totalSize}` }
          });
        }

        const partialBytes = archiveBytes.slice(start, end + 1);
        const headers = new Headers(cachedArchive.headers);
        headers.set("Accept-Ranges", "bytes");
        headers.set("Content-Range", `bytes ${start}-${end}/${totalSize}`);
        headers.set("Content-Length", partialBytes.byteLength.toString());

        return new Response(partialBytes, {
          status: 206,
          statusText: "Partial Content",
          headers
        });
      })()
    );
    return;
  }

  // Cache OpenStreetMap raster tiles
  if (url.hostname.endsWith("tile.openstreetmap.org")) {
    event.respondWith(
      caches.open(MAP_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(event.request);
        if (cached) return cached;

        try {
          const response = await fetch(event.request);
          if (response.ok) {
            await cache.put(event.request, response.clone());
          }
          return response;
        } catch (_) {
          return new Response("Map tile is not available offline.", { status: 503 });
        }
      })
    );
    return;
  }

  // Persist fetched destination & attraction photos in dedicated media cache
  if (matchesHost(url, MEDIA_HOSTS)) {
    event.respondWith(
      caches.open(MEDIA_CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(event.request);
        if (cached) return cached;

        try {
          const response = await fetch(event.request);
          if (response.ok || response.type === "opaque") {
            await cache.put(event.request, response.clone());
          }
          return response;
        } catch (_) {
          return new Response("", { status: 504 });
        }
      })
    );
    return;
  }

  // Cache-first for same-origin app shell & static CDN libraries/fonts
  const isSameOrigin = url.origin === self.location.origin;
  const isStaticCdn = matchesHost(url, STATIC_CDN_HOSTS);

  if (isSameOrigin || isStaticCdn) {
    event.respondWith(
      caches.match(event.request).then(async (cachedResponse) => {
        if (cachedResponse) return cachedResponse;

        try {
          const networkResponse = await fetch(event.request);
          const shouldCache =
            (isSameOrigin && (networkResponse.ok || networkResponse.type === "basic")) ||
            (isStaticCdn && (networkResponse.ok || networkResponse.type === "opaque"));

          if (shouldCache) {
            const cache = await caches.open(CACHE_NAME);
            await cache.put(event.request, networkResponse.clone());
          }
          return networkResponse;
        } catch (_) {
          if (event.request.mode === "navigate") {
            return caches.match("./index.html");
          }
          if (event.request.destination === "image") {
            return new Response("", { status: 503 });
          }
          return new Response("Offline", { status: 503 });
        }
      })
    );
    return;
  }

  // External live APIs: return clean 503 JSON instead of index.html when offline
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(JSON.stringify({ error: "offline" }), {
          status: 503,
          headers: { "Content-Type": "application/json" }
        })
    )
  );
});