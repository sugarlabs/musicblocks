// Copyright (c) 2026 Sugar Labs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

// Tells a newly registered worker which files loaded without it, so that it can
// cache them. workerStart is 0 for files that did not go through a worker.
function reportFilesLoadedWithoutWorker() {
    if (!("PerformanceObserver" in window)) return;

    new PerformanceObserver(list => {
        const urls = list
            .getEntries()
            .filter(entry => !entry.workerStart)
            .map(entry => entry.name);
        if (urls.length === 0) return;

        navigator.serviceWorker.ready.then(reg =>
            reg.active.postMessage({ type: "CACHE_LOADED_FILES", urls })
        );
    }).observe({ type: "resource", buffered: true });
}

// Register service worker only in production (not on localhost).
// MB_ENV comes from env.js, which is deferred, so decide once parsing
// is done; deferred scripts have all run by DOMContentLoaded.
document.addEventListener("DOMContentLoaded", () => {
    if (!("serviceWorker" in navigator)) return;
    if (window.location.protocol === "file:") return;

    const readStorage = key => {
        try {
            return localStorage.getItem(key);
        } catch (e) {
            return null;
        }
    };
    // Localhost SW is disabled to avoid caching; set allowLocalPwa to test installs.
    const allowLocalPwa = readStorage("allowLocalPwa") === "true";

    // Detect if running on localhost for development
    const runtimeEnv = window.MB_ENV;
    const isDevMode = runtimeEnv !== "production";

    if (!isDevMode || allowLocalPwa) {
        // Production: Register service worker for offline mode
        if (navigator.serviceWorker.controller) {
            console.debug("[PWA Builder] Active service worker found, no need to register");
        } else {
            reportFilesLoadedWithoutWorker();

            // Register the service worker
            navigator.serviceWorker
                .register("sw.js")
                .then(function (reg) {
                    console.debug(
                        "[PWA Builder] Service worker registered for scope: " + reg.scope
                    );
                })
                .catch(function (err) {
                    console.error("[PWA Builder] Service worker registration failed:", err);
                });
        }
    } else {
        // Development: Skip service worker for instant updates
        console.log("🔥 [DEV MODE] Service worker disabled for instant code updates");
        console.log(
            "Set localStorage.allowLocalPwa = 'true' to enable PWA install testing on localhost."
        );
    }
});
