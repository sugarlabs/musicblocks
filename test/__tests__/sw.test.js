/**
 * MusicBlocks v3.8.0
 *
 * @author Kunal Kumar
 *
 * @copyright 2026 Kunal Kumar
 *
 * @license
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

/* global describe, it, expect, beforeEach, jest */

// Loads sw.js with a fake service worker global and drives its fetch handler.

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const ORIGIN = "https://musicblocks.example";
const SOURCE = fs.readFileSync(path.join(__dirname, "..", "..", "sw.js"), "utf8");

class FakeResponse {
    constructor(body, { status = 200, type = "basic", headers = {} } = {}) {
        this.body = body;
        this.status = status;
        this.ok = status >= 200 && status < 300;
        this.type = type;
        this.headers = { get: name => headers[name] || null };
    }
    clone() {
        return new FakeResponse(this.body, { status: this.status, type: this.type });
    }
}

function request(
    pathname,
    { mode = "no-cors", destination = "", credentials = "same-origin" } = {}
) {
    return {
        url: ORIGIN + pathname,
        method: "GET",
        mode,
        destination,
        credentials,
        headers: { has: () => false }
    };
}

class FakeRequest {
    constructor(url) {
        this.url = String(url);
        this.method = "GET";
        this.mode = "cors";
        this.destination = "";
        this.credentials = "same-origin";
        this.headers = { has: () => false };
    }
}

function load({ cached = {}, network, base = "/", cacheNames = [] }) {
    const store = new Map(Object.entries(cached).map(([p, body]) => [ORIGIN + p, body]));
    const cache = {
        match: jest.fn(async (req, { ignoreSearch = false } = {}) => {
            const url =
                typeof req === "string" ? new URL(req, ORIGIN + base + "sw.js").href : req.url;
            const key = ignoreSearch
                ? [...store.keys()].find(k => k.split("?")[0] === url.split("?")[0])
                : url;
            return store.has(key) ? new FakeResponse(store.get(key)) : undefined;
        }),
        put: jest.fn(async (req, res) => store.set(req.url || req, res.body)),
        addAll: jest.fn(async () => {})
    };
    const names = new Set(cacheNames);
    const listeners = {};
    const sandbox = {
        self: {
            location: new URL(ORIGIN + base + "sw.js"),
            addEventListener: (type, fn) => (listeners[type] = fn),
            skipWaiting: () => {},
            clients: { claim: async () => {} }
        },
        caches: {
            open: async name => {
                names.add(name);
                return cache;
            },
            match: req => cache.match(req),
            keys: async () => [...names],
            delete: async name => names.delete(name)
        },
        fetch: jest.fn(network),
        Response: FakeResponse,
        Request: FakeRequest,
        URL,
        Set,
        Promise,
        console: { log: () => {}, debug: () => {} }
    };
    vm.runInNewContext(SOURCE, sandbox);

    const dispatch = async req => {
        let response;
        const pending = [];
        listeners.fetch({
            request: req,
            respondWith: p => (response = p),
            waitUntil: p => pending.push(p)
        });
        const result = await response;
        await Promise.all(pending);
        return result;
    };
    const lifecycle = async (type, data) => {
        const pending = [];
        listeners[type]({ data, waitUntil: p => pending.push(p) });
        await Promise.all(pending);
    };
    return { dispatch, lifecycle, names, cache, store, fetch: sandbox.fetch };
}

describe("sw.js fetch handler", () => {
    const page = () => request("/index.html", { mode: "navigate", destination: "document" });

    it("loads the page from the network first, even with a cached copy", async () => {
        const sw = load({
            cached: { "/index.html": "old page" },
            network: async () => new FakeResponse("new page")
        });

        const response = await sw.dispatch(page());

        expect(sw.fetch).toHaveBeenCalledTimes(1);
        expect(response.body).toBe("new page");
        expect(sw.store.get(ORIGIN + "/index.html")).toBe("new page");
    });

    it("falls back to the cached page when offline", async () => {
        const sw = load({
            cached: { "/index.html": "cached page" },
            network: async () => {
                throw new TypeError("offline");
            }
        });

        const response = await sw.dispatch(page());

        expect(response.body).toBe("cached page");
    });

    it("serves the cached index.html for the site root when offline", async () => {
        const sw = load({
            cached: { "/index.html": "cached page" },
            network: async () => {
                throw new TypeError("offline");
            }
        });

        const response = await sw.dispatch(
            request("/", { mode: "navigate", destination: "document" })
        );

        expect(response.body).toBe("cached page");
    });

    it("opens a shared project link offline with the cached page", async () => {
        const sw = load({
            cached: { "/index.html": "cached page" },
            network: async () => {
                throw new TypeError("offline");
            }
        });

        const response = await sw.dispatch(
            request("/?id=123&run=true", { mode: "navigate", destination: "document" })
        );

        expect(response.body).toBe("cached page");
    });

    it("answers 503 when offline with nothing cached", async () => {
        const sw = load({
            network: async () => {
                throw new TypeError("offline");
            }
        });

        const response = await sw.dispatch(page());

        expect(response.status).toBe(503);
    });

    it("refreshes the offline copy when the page is opened as /", async () => {
        const sw = load({
            cached: { "/index.html": "old page" },
            network: async () => new FakeResponse("new page")
        });

        await sw.dispatch(request("/", { mode: "navigate", destination: "document" }));

        expect(sw.store.get(ORIGIN + "/index.html")).toBe("new page");
    });

    it("treats /musicblocks/ as the page when the worker lives there", async () => {
        const sw = load({
            base: "/musicblocks/",
            cached: { "/musicblocks/index.html": "old page" },
            network: async () => new FakeResponse("new page")
        });

        const response = await sw.dispatch(
            request("/musicblocks/", { mode: "navigate", destination: "document" })
        );

        expect(response.body).toBe("new page");
        expect(sw.store.get(ORIGIN + "/musicblocks/index.html")).toBe("new page");
    });

    it("does not store another document as the app's offline copy", async () => {
        const sw = load({
            cached: { "/index.html": "app page" },
            network: async () => new FakeResponse("planet page")
        });

        await sw.dispatch(
            request("/planet/index.html", { mode: "navigate", destination: "document" })
        );

        expect(sw.store.get(ORIGIN + "/index.html")).toBe("app page");
    });

    it("loads scripts from the network first, so they match a newly deployed page", async () => {
        const sw = load({
            cached: { "/js/app.js": "old script" },
            network: async () => new FakeResponse("new script")
        });

        const response = await sw.dispatch(request("/js/app.js", { destination: "script" }));

        expect(response.body).toBe("new script");
        expect(sw.store.get(ORIGIN + "/js/app.js")).toBe("new script");
    });

    it("keeps serving cached images first and refreshing them in the background", async () => {
        const sw = load({
            cached: { "/images/logo.svg": "old image" },
            network: async () => new FakeResponse("new image")
        });

        const response = await sw.dispatch(request("/images/logo.svg", { destination: "image" }));

        expect(response.body).toBe("old image");
        expect(sw.store.get(ORIGIN + "/images/logo.svg")).toBe("new image");
    });

    // Script and stylesheet tags send credentials: "include"; i18next uses fetch(),
    // which has no destination.
    it.each([
        ["a versioned script", "/js/app.js?v=1", { destination: "script", credentials: "include" }],
        ["a stylesheet", "/css/app.css?v=1", { destination: "style", credentials: "include" }],
        ["a translation", "/locales/es.json?v=1", { mode: "cors" }]
    ])("serves %s offline after it was loaded online", async (_name, url, options) => {
        let online = true;
        const sw = load({
            network: async () => {
                if (!online) throw new TypeError("offline");
                return new FakeResponse("content");
            }
        });

        await sw.dispatch(request(url, options));
        online = false;
        const response = await sw.dispatch(request(url, options));

        expect(response.body).toBe("content");
    });

    // RequireJS asks for js/utils/utils.js with or without ?v=, depending on
    // whether js/loader.js has set urlArgs yet.
    it("uses another cached version of a script only when the exact one is missing", async () => {
        const sw = load({
            cached: { "/js/app.js": "unversioned", "/js/app.js?v=1": "v1" },
            network: async () => {
                throw new TypeError("offline");
            }
        });

        const exact = await sw.dispatch(request("/js/app.js?v=1", { destination: "script" }));
        const other = await sw.dispatch(request("/js/app.js?v=2", { destination: "script" }));
        const missing = await sw.dispatch(request("/js/other.js", { destination: "script" }));

        expect(exact.body).toBe("v1");
        expect(other.body).toBe("unversioned");
        expect(missing.status).toBe(503);
    });

    it("caches translations when the worker lives in /musicblocks/", async () => {
        const sw = load({
            base: "/musicblocks/",
            network: async () => new FakeResponse("translations")
        });

        await sw.dispatch(request("/musicblocks/locales/es.json?v=1", { mode: "cors" }));

        expect(sw.store.get(ORIGIN + "/musicblocks/locales/es.json?v=1")).toBe("translations");
    });

    it("does not cache other data loaded with fetch()", async () => {
        const sw = load({ network: async () => new FakeResponse("data") });

        await sw.dispatch(request("/api/projects.json", { mode: "cors" }));

        expect(sw.store.size).toBe(0);
    });

    it("answers 503, not the app page, for an uncached document when offline", async () => {
        const sw = load({
            cached: { "/index.html": "app page" },
            network: async () => {
                throw new TypeError("offline");
            }
        });

        const response = await sw.dispatch(
            request("/planet/index.html", { mode: "navigate", destination: "iframe" })
        );

        expect(response.status).toBe(503);
    });
});

describe("sw.js message handler", () => {
    const report = (sw, ...urls) =>
        sw.lifecycle("message", { type: "CACHE_LOADED_FILES", urls: urls.map(u => ORIGIN + u) });

    it("makes files that loaded before the worker available offline", async () => {
        let online = true;
        const sw = load({
            network: async () => {
                if (!online) throw new TypeError("offline");
                return new FakeResponse("content");
            }
        });

        await report(sw, "/js/app.js?v=1", "/css/app.css", "/locales/es.json?v=1", "/images/a.svg");
        online = false;

        for (const [url, destination] of [
            ["/js/app.js?v=1", "script"],
            ["/css/app.css", "style"],
            ["/locales/es.json?v=1", ""],
            ["/images/a.svg", "image"]
        ]) {
            const response = await sw.dispatch(request(url, { destination }));
            expect([url, response.body]).toEqual([url, "content"]);
        }
    });

    it("does not cache videos, other data, or files from another site", async () => {
        const sw = load({ network: async () => new FakeResponse("content") });

        await report(sw, "/loading.mp4", "/api/projects.json");
        await sw.lifecycle("message", {
            type: "CACHE_LOADED_FILES",
            urls: ["https://cdn.example/lib.js"]
        });

        expect(sw.store.size).toBe(0);
    });

    it("skips a file that must not be stored or that fails, and keeps the rest", async () => {
        const sw = load({
            network: async url => {
                if (url.endsWith("/env.js")) {
                    return new FakeResponse("env", { headers: { "Cache-Control": "no-store" } });
                }
                if (url.endsWith("/missing.js")) return new FakeResponse("", { status: 404 });
                if (url.endsWith("/broken.js")) throw new TypeError("network error");
                return new FakeResponse("content");
            }
        });

        await report(sw, "/env.js", "/missing.js", "/broken.js", "/js/app.js");

        expect([...sw.store.keys()]).toEqual([ORIGIN + "/js/app.js"]);
    });

    it("does not replace a newer copy that was cached while it was loading", async () => {
        let finishOldResponse;
        const responses = [
            new Promise(resolve => (finishOldResponse = resolve)),
            new FakeResponse("new script")
        ];
        const sw = load({ network: async () => responses.shift() });

        const reported = report(sw, "/js/app.js");
        await new Promise(resolve => setTimeout(resolve, 0));
        await sw.dispatch(request("/js/app.js", { destination: "script" }));
        finishOldResponse(new FakeResponse("old script"));
        await reported;

        expect(sw.store.get(ORIGIN + "/js/app.js")).toBe("new script");
    });

    it("ignores other messages", async () => {
        const sw = load({ network: async () => new FakeResponse("content") });

        await sw.lifecycle("message", undefined);
        await sw.lifecycle("message", { type: "other", urls: [ORIGIN + "/js/app.js"] });

        expect(sw.store.size).toBe(0);
    });
});

describe("sw.js activate handler", () => {
    it("deletes the app's old caches and keeps the current and unrelated ones", async () => {
        const sw = load({
            cacheNames: ["pwabuilder-precache", "pwabuilder-precache-v1", "another-app"]
        });
        await sw.lifecycle("install");

        await sw.lifecycle("activate");

        expect([...sw.names]).toEqual(["another-app", "pwabuilder-precache-v2"]);
    });
});
