const CACHE_NAME = "travelmate-v4";
const MAP_CACHE_NAME = "travelmate-map-tiles-v2";

const APP_FILES = [
    "./",
    "./index.html",
    "./style.css",
    "./app.js",
    "./database.js",
    "./images/hero.jpg",
    "./images/ooty.jpg",
    "./images/kodaikanal.jpg",
    "./images/mysore-palace.jpg",
    "./images/eiffel.jpg",
    "./images/colosseum.jpg",
    "./images/burj-khalifa.jpg",
    encodeURI("./images/taj mahal.jpg")
];

const OFFLINE_MAP_FILE = "./ooty.pmtiles";

// Install and cache application files, images, and offline map archive
self.addEventListener("install", event => {
    event.waitUntil(
        Promise.all([
            caches.open(CACHE_NAME).then(async cache => {
                await Promise.allSettled(
                    APP_FILES.map(file =>
                        cache.add(new Request(file, { cache: "reload" }))
                    )
                );
            }),

            caches.open(MAP_CACHE_NAME).then(cache => {
                return cache.add(OFFLINE_MAP_FILE);
            })
        ])
    );

    self.skipWaiting();
});

// Activate service worker and remove stale caches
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
        }).then(() => self.clients.claim())
    );
});

// Serve application files, images, and offline PMTiles archive
self.addEventListener("fetch", event => {
    if (event.request.method !== "GET") return;

    const url = new URL(event.request.url);

    const archiveURL = new URL(
        OFFLINE_MAP_FILE,
        self.registration.scope
    ).href;

    // Handle PMTiles archive and byte-range requests
    if (url.href === archiveURL) {
        event.respondWith(
            (async () => {
                const cache = await caches.open(MAP_CACHE_NAME);
                const cachedArchive = await cache.match(archiveURL);

                if (!cachedArchive) {
                    return fetch(event.request);
                }

                const range = event.request.headers.get("Range");

                // Return complete archive when no range is requested
                if (!range) {
                    return cachedArchive;
                }

                const archiveBytes = await cachedArchive.arrayBuffer();
                const totalSize = archiveBytes.byteLength;

                // Read requested byte range
                const match = range.match(/^bytes=(\d+)-(\d*)$/);

                if (!match) {
                    return new Response(null, { status: 416 });
                }

                const start = Number(match[1]);
                const end = match[2]
                    ? Math.min(Number(match[2]), totalSize - 1)
                    : totalSize - 1;

                if (start >= totalSize || start > end) {
                    return new Response(null, {
                        status: 416,
                        headers: {
                            "Content-Range": `bytes */${totalSize}`
                        }
                    });
                }

                const partialBytes = archiveBytes.slice(
                    start,
                    end + 1
                );

                const headers = new Headers(
                    cachedArchive.headers
                );

                headers.set("Accept-Ranges", "bytes");
                headers.set(
                    "Content-Range",
                    `bytes ${start}-${end}/${totalSize}`
                );
                headers.set(
                    "Content-Length",
                    partialBytes.byteLength.toString()
                );

                return new Response(partialBytes, {
                    status: 206,
                    statusText: "Partial Content",
                    headers: headers
                });
            })()
        );

        return;
    }

    // Cache OpenStreetMap raster tiles if requested
    if (url.hostname.endsWith("tile.openstreetmap.org")) {
        event.respondWith(
            caches.open(MAP_CACHE_NAME).then(async cache => {
                const cached = await cache.match(event.request);

                if (cached) return cached;

                try {
                    const response = await fetch(event.request);

                    if (response.ok) {
                        await cache.put(
                            event.request,
                            response.clone()
                        );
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

    // Cache-first for TravelMate application files & local images
    event.respondWith(
        caches.match(event.request).then(async cachedResponse => {
            if (cachedResponse) return cachedResponse;

            try {
                const networkResponse = await fetch(event.request);
                const isSameOriginImage =
                    url.origin === self.location.origin &&
                    /\.(png|jpe?g|webp|gif|svg)$/i.test(url.pathname);

                if (networkResponse.ok && isSameOriginImage) {
                    const cache = await caches.open(CACHE_NAME);
                    await cache.put(event.request, networkResponse.clone());
                }

                return networkResponse;
            } catch (error) {
                if (event.request.destination === "image") {
                    return caches.match("./images/hero.jpg");
                }
                return caches.match("./index.html");
            }
        })
    );
});
