// Copyright (c) 2014-26 Sugar Labs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

// This is the "Offline page" service worker

const CACHE = "pwabuilder-precache-v2";
const LEGACY_CACHE = "pwabuilder-precache";
const offlineFallbackPage = "index.html";
const precacheFiles = [
    /* Add an array of files to precache for your app */
    offlineFallbackPage
];

self.addEventListener("install", function (event) {
    console.log("[PWA Builder] Install Event processing");

    console.log("[PWA Builder] Skip waiting on install");
    self.skipWaiting();

    event.waitUntil(
        caches.open(CACHE).then(function (cache) {
            console.log("[PWA Builder] Caching pages during install");
            return cache.addAll(precacheFiles);
        })
    );
});

// Allow sw to control of current page
self.addEventListener("activate", function (event) {
    console.log("[PWA Builder] Claiming clients for current page");
    event.waitUntil(
        Promise.all([
            self.clients.claim(),
            caches.keys().then(function (cacheNames) {
                return Promise.all(
                    cacheNames
                        .filter(
                            name =>
                                (name === LEGACY_CACHE || name.startsWith(LEGACY_CACHE + "-")) &&
                                name !== CACHE
                        )
                        .map(name => caches.delete(name))
                );
            })
        ])
    );
});

function isPrecachedRequest(request) {
    try {
        const url = new URL(request.url);
        const precached = new Set(precacheFiles.map(path => new URL(path, self.location).href));
        return precached.has(url.href);
    } catch {
        return false;
    }
}

function isLocaleFile(url) {
    const locales = new URL("locales/", self.location).pathname;
    return url.pathname.startsWith(locales) && url.pathname.endsWith(".json");
}

function isAppCodeRequest(request) {
    // Scripts, stylesheets and translations, which must match the deployed page.
    if (request.method !== "GET") return false;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return false;

    if (request.destination === "script" || request.destination === "style") return true;

    // i18next loads translations with fetch(), so they have no destination.
    return isLocaleFile(url);
}

function isStaticAssetRequest(request) {
    // Only allow safe, same-origin, static subresources.
    if (request.method !== "GET") return false;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return false;

    // Avoid caching programmatic fetch() calls (often API/data requests).
    if (!request.destination) return false;

    // Avoid range requests.
    if (request.headers.has("range")) return false;

    switch (request.destination) {
        case "image":
        case "font":
        case "manifest":
            return true;
        default:
            return false;
    }
}

function isAppShellNavigation(request) {
    if (request.method !== "GET") return false;
    if (request.mode !== "navigate") return false;

    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return false;

    // Only the app's own page: the service worker's directory (/ on
    // musicblocks.sugarlabs.org, /musicblocks/ on GitHub Pages) and its
    // index.html, with any query (?id=... opens a project). Not other documents,
    // such as planet/index.html.
    const root = new URL(".", self.location).pathname;
    return url.pathname === root || url.pathname.toLowerCase() === root + "index.html";
}

function isCacheableResponse(response) {
    if (!response) return false;
    if (!response.ok) return false;
    if (response.status === 206) return false;

    // Only cache same-origin "basic" responses to avoid opaque caching.
    if (response.type !== "basic") return false;

    const cacheControl = (response.headers.get("Cache-Control") || "").toLowerCase();
    return !cacheControl.includes("no-store") && !cacheControl.includes("private");
}

function shouldCacheResponse(request, response) {
    if (!isCacheableResponse(response)) return false;

    // Only cache responses for allowlisted requests (app code, static assets + explicit
    // precache URLs).
    return (
        isAppCodeRequest(request) || isStaticAssetRequest(request) || isPrecachedRequest(request)
    );
}

function updateCache(request, response) {
    // Cache API only supports http:// and https:// requests.
    if (!request.url.startsWith("http")) {
        return Promise.resolve();
    }

    if (!shouldCacheResponse(request, response)) {
        return Promise.resolve();
    }

    return caches.open(CACHE).then(function (cache) {
        // Store the response in cache so it can be served offline.
        return cache.put(request, response);
    });
}

function fromCache(request, options) {
    // Check to see if you have it in the cache
    // Return response
    // If not in the cache, then return
    return caches.open(CACHE).then(function (cache) {
        return cache.match(request, options).then(function (matching) {
            if (!matching || matching.status === 404) {
                return Promise.reject("no-match");
            }

            return matching;
        });
    });
}

// If any fetch fails, it will look for the request in the cache and
// serve it from there first
// add URL scheme check at the top
self.addEventListener("fetch", function (event) {
    // Only handle http/https requests.
    // chrome-extension:// and other schemes are not supported by Cache API.
    if (!event.request.url.startsWith("http")) return;

    if (event.request.method !== "GET") return;

    // The page itself goes to the network first, so a deploy is picked up on
    // the next load instead of the one after; the cached copy is the offline
    // fallback.
    if (isAppShellNavigation(event.request)) {
        event.respondWith(
            fetch(event.request)
                .then(function (response) {
                    if (response.ok) {
                        // "/" and "index.html" are the same page, so keep one
                        // offline copy current, whichever one was opened.
                        const offlineCopy = new Request(
                            new URL(offlineFallbackPage, self.location)
                        );
                        event.waitUntil(updateCache(offlineCopy, response.clone()));
                    }
                    return response;
                })
                .catch(function () {
                    return fromCache(event.request).catch(function () {
                        return caches.match(offlineFallbackPage).then(function (fallback) {
                            return (
                                fallback ||
                                new Response("Service Unavailable", {
                                    status: 503,
                                    statusText: "offline"
                                })
                            );
                        });
                    });
                })
        );
        return;
    }

    // Network first here too: a deploy does not always change these URLs, so a
    // cached copy could be older than the page that is loading it.
    if (isAppCodeRequest(event.request)) {
        event.respondWith(
            fetch(event.request)
                .then(function (response) {
                    event.waitUntil(updateCache(event.request, response.clone()));
                    return response;
                })
                .catch(function () {
                    return fromCache(event.request)
                        .catch(function () {
                            // RequireJS can ask for a file with or without ?v=,
                            // so any cached version is better than none.
                            return fromCache(event.request, { ignoreSearch: true });
                        })
                        .catch(function () {
                            return new Response("Service Unavailable", {
                                status: 503,
                                statusText: "offline"
                            });
                        });
                })
        );
        return;
    }

    event.respondWith(
        fromCache(event.request).then(
            function (response) {
                // The response was found in the cache so we responde
                // with it and update the entry

                // This is where we call the server to get the newest
                // version of the file to use the next time we show view
                event.waitUntil(
                    fetch(event.request)
                        .then(function (response) {
                            if (response.ok) {
                                return updateCache(event.request, response);
                            }
                        })
                        .catch(function () {
                            // Ignore network fetch failures when offline.
                            // The cached response has already been returned.
                        })
                );
                return response;
            },
            async function () {
                // The response was not found in the cache so we look
                // for it on the server
                try {
                    const response = await fetch(event.request);
                    if (response.ok) {
                        event.waitUntil(updateCache(event.request, response.clone()));
                    }
                    return response;
                } catch (error) {
                    console.log("[PWA Builder] Network request failed and no cache." + error);

                    return new Response("Service Unavailable", {
                        status: 503,
                        statusText: "offline"
                    });
                }
            }
        )
    );
});

// On the first visit, much of the app loads before this worker controls the
// page. The page reports those files (see js/utils/service-worker-register.js),
// so the app can start offline without a second visit.
self.addEventListener("message", function (event) {
    if (!event.data || event.data.type !== "CACHE_LOADED_FILES") return;

    const files = event.data.urls.filter(function (file) {
        const url = new URL(file);
        if (url.origin !== self.location.origin) return false;
        return (
            isLocaleFile(url) ||
            /\.(js|css|svg|png|jpe?g|gif|webp|ico|woff2?|ttf)$/i.test(url.pathname)
        );
    });

    event.waitUntil(
        caches.open(CACHE).then(function (cache) {
            return Promise.all(
                files.map(async function (file) {
                    try {
                        const response = await fetch(file);
                        if (!isCacheableResponse(response)) return;

                        // A copy cached in the meantime can come from a newer deploy.
                        if (await cache.match(file)) return;
                        await cache.put(file, response);
                    } catch (error) {
                        console.log("[PWA Builder] Could not cache " + file + ": " + error);
                    }
                })
            );
        })
    );
});

// This is an event that can be fired from your page to tell the SW to
// update the offline page
self.addEventListener("refreshOffline", function () {
    if (typeof offlineFallbackPage !== "string" || offlineFallbackPage.trim().length === 0) {
        console.log("[PWA Builder] refreshOffline ignored: offlineFallbackPage is not set");
        return Promise.resolve();
    }

    const offlinePageRequest = new Request(offlineFallbackPage);

    return fetch(offlineFallbackPage).then(function (response) {
        return caches.open(CACHE).then(function (cache) {
            console.log(
                "[PWA Builder] Offline page updated from refreshOffline event: " + response.url
            );
            return cache.put(offlinePageRequest, response);
        });
    });
});
