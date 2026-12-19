
const CACHE_NAME = "travelmate-v2";
const MAP_CACHE_NAME = "travelmate-map-tiles-v1";

const APP_FILES = [
    "./",
    "./index.html",
    "./style.css",
    "./app.js",
    "./database.js"
];

// Install service worker and cache app files
self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                return cache.addAll(APP_FILES);
            })
    );

    self.skipWaiting();
});

// Activate service worker
self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames
                    .filter(name =>
    name !== CACHE_NAME &&
    name !== MAP_CACHE_NAME
)
                    .map(name => caches.delete(name))
            );
        })
    );

    self.clients.claim();
});

// Serve app files and map tiles offline
self.addEventListener("fetch", event => {
    if (event.request.method !== "GET") return;

    const url = new URL(event.request.url);

    // Cache OpenStreetMap tiles
    if (url.hostname.endsWith("tile.openstreetmap.org")) {
        event.respondWith(
            caches.open(MAP_CACHE_NAME).then(async cache => {
                const cached = await cache.match(event.request);

                if (cached) {
                    return cached;
                }

                try {
                    const response = await fetch(event.request);

                    if (response.ok) {
                        await cache.put(event.request, response.clone());
                    }

                    return response;
                } catch (error) {
                    return new Response(
                        "Map tile is not available offline.",
                        { status: 503 }
                    );
                }
            })
        );
        return;
    }

    // Cache-first for TravelMate app files
    event.respondWith(
        caches.match(event.request).then(cachedResponse => {
            return cachedResponse || fetch(event.request);
        }).catch(() => {
            return caches.match("./index.html");
        })
    );
});