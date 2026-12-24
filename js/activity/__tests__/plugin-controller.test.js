// Copyright (c) 2026 Sugarlabs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

"use strict";

const { setupPluginController, PluginController } = require("../plugin-controller.js");

// ---------------------------------------------------------------------------
// Globals required by plugin-controller.js in the Node/Jest environment
// ---------------------------------------------------------------------------

if (typeof global.debugLog !== "function") {
    global.debugLog = () => {};
}

if (typeof global.safeJSONParse !== "function") {
    global.safeJSONParse = (data, fallback = null) => {
        try {
            if (data === null || data === undefined) return fallback;
            return JSON.parse(data);
        } catch (e) {
            return fallback;
        }
    };
}

// Async stubs for utils.js functions used by the controller.
// Each test overrides them as needed.
global.processPluginData = jest.fn();
global.processRawPluginData = jest.fn();
global.preparePluginExports = jest.fn();
global.updatePluginObj = jest.fn();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeStorage(initial = {}) {
    // Mimics the localStorage surface used by the controller (plain object).
    return Object.assign({ plugins: null }, initial);
}

function makeActivity(storageOverrides = {}) {
    return {
        storage: makeStorage(storageOverrides),
        pluginObjs: null,
        pluginsImages: null
    };
}

// ---------------------------------------------------------------------------
// setupPluginController
// ---------------------------------------------------------------------------

describe("setupPluginController", () => {
    test("attaches pluginController instance to activity", () => {
        const activity = makeActivity();
        setupPluginController(activity);

        expect(activity.pluginController).toBeInstanceOf(PluginController);
    });

    test("does not attach any other properties to activity", () => {
        const activity = makeActivity();
        const keysBefore = new Set(Object.keys(activity));
        setupPluginController(activity);
        const keysAfter = Object.keys(activity);

        const newKeys = keysAfter.filter(k => !keysBefore.has(k));
        expect(newKeys).toEqual(["pluginController"]);
    });
});

// ---------------------------------------------------------------------------
// initializePluginState
// ---------------------------------------------------------------------------

describe("PluginController.initializePluginState", () => {
    test("sets pluginObjs with all expected keys", () => {
        const activity = makeActivity();
        setupPluginController(activity);
        activity.pluginController.initializePluginState();

        expect(activity.pluginObjs).toEqual({
            PALETTEPLUGINS: {},
            PALETTEFILLCOLORS: {},
            PALETTESTROKECOLORS: {},
            PALETTEHIGHLIGHTCOLORS: {},
            HIGHLIGHTSTROKECOLORS: {},
            FLOWPLUGINS: {},
            ARGPLUGINS: {},
            BLOCKPLUGINS: {},
            MACROPLUGINS: {},
            SETTERPLUGINS: {},
            PARAMETERPLUGINS: {},
            ONLOAD: {},
            ONSTART: {},
            ONSTOP: {}
        });
    });

    test("sets pluginsImages to an empty object", () => {
        const activity = makeActivity();
        setupPluginController(activity);
        activity.pluginController.initializePluginState();

        expect(activity.pluginsImages).toEqual({});
    });

    test("resets existing pluginObjs on a second call", () => {
        const activity = makeActivity();
        setupPluginController(activity);
        activity.pluginController.initializePluginState();
        activity.pluginObjs.PALETTEPLUGINS["test"] = { foo: "bar" };

        activity.pluginController.initializePluginState();

        expect(activity.pluginObjs.PALETTEPLUGINS).toEqual({});
    });
});

// ---------------------------------------------------------------------------
// loadStoredPlugins
// ---------------------------------------------------------------------------

describe("PluginController.loadStoredPlugins", () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test("does nothing when storage.plugins is null", async () => {
        const activity = makeActivity({ plugins: null });
        setupPluginController(activity);

        await activity.pluginController.loadStoredPlugins();

        expect(global.processPluginData).not.toHaveBeenCalled();
        expect(global.updatePluginObj).not.toHaveBeenCalled();
    });

    test('does nothing when storage.plugins is the string "null"', async () => {
        const activity = makeActivity({ plugins: "null" });
        setupPluginController(activity);

        await activity.pluginController.loadStoredPlugins();

        expect(global.processPluginData).not.toHaveBeenCalled();
    });

    test("does nothing when storage.plugins is undefined", async () => {
        const activity = makeActivity({ plugins: undefined });
        setupPluginController(activity);

        await activity.pluginController.loadStoredPlugins();

        expect(global.processPluginData).not.toHaveBeenCalled();
    });

    test("calls processPluginData and updatePluginObj for valid data", async () => {
        const pluginData = JSON.stringify({ PALETTEPLUGINS: { weather: {} } });
        const activity = makeActivity({ plugins: pluginData });
        const parsed = { PALETTEPLUGINS: { weather: {} } };
        global.processPluginData.mockResolvedValue(parsed);
        setupPluginController(activity);

        await activity.pluginController.loadStoredPlugins();

        expect(global.processPluginData).toHaveBeenCalledWith(
            activity,
            pluginData,
            "localStorage:plugins"
        );
        expect(global.updatePluginObj).toHaveBeenCalledWith(activity, parsed);
    });

    test("does not call updatePluginObj when processPluginData returns null", async () => {
        // Simulates malformed persisted plugin data that processPluginData cannot parse.
        const activity = makeActivity({ plugins: "not-valid-json" });
        global.processPluginData.mockResolvedValue(null);
        setupPluginController(activity);

        await activity.pluginController.loadStoredPlugins();

        expect(global.processPluginData).toHaveBeenCalled();
        expect(global.updatePluginObj).not.toHaveBeenCalled();
    });

    test("does not call updatePluginObj when processPluginData returns undefined", async () => {
        const activity = makeActivity({ plugins: "{}" });
        global.processPluginData.mockResolvedValue(undefined);
        setupPluginController(activity);

        await activity.pluginController.loadStoredPlugins();

        expect(global.updatePluginObj).not.toHaveBeenCalled();
    });
});

// ---------------------------------------------------------------------------
// loadBuiltInPluginFromXHR
// ---------------------------------------------------------------------------

describe("PluginController.loadBuiltInPluginFromXHR", () => {
    let xhrMock;

    beforeEach(() => {
        jest.clearAllMocks();
        // Minimal XMLHttpRequest stub
        xhrMock = {
            open: jest.fn(),
            send: jest.fn(),
            status: 200,
            responseText: "",
            onload: null,
            onerror: null,
            onabort: null
        };
        global.XMLHttpRequest = jest.fn(() => xhrMock);
    });

    test("resolves true and persists plugin on HTTP 200", async () => {
        const activity = makeActivity();
        const parsed = { PALETTEPLUGINS: { maths: {} } };
        global.processRawPluginData.mockResolvedValue(parsed);
        global.preparePluginExports.mockReturnValue(JSON.stringify(parsed));
        setupPluginController(activity);

        xhrMock.responseText = '{"PALETTEPLUGINS":{"maths":{}}}';

        const promise = activity.pluginController.loadBuiltInPluginFromXHR("maths");
        // Trigger the XHR onload callback synchronously
        xhrMock.status = 200;
        await xhrMock.onload();

        const result = await promise;
        expect(result).toBe(true);
        expect(global.processRawPluginData).toHaveBeenCalledWith(
            activity,
            xhrMock.responseText,
            "plugins/maths.json"
        );
        expect(global.preparePluginExports).toHaveBeenCalledWith(activity, parsed);
        expect(activity.storage.plugins).toBe(JSON.stringify(parsed));
    });

    test("resolves false on HTTP 404 and does not persist", async () => {
        const activity = makeActivity();
        setupPluginController(activity);

        const promise = activity.pluginController.loadBuiltInPluginFromXHR("nonexistent");
        xhrMock.status = 404;
        await xhrMock.onload();

        const result = await promise;
        expect(result).toBe(false);
        expect(global.processRawPluginData).not.toHaveBeenCalled();
        expect(activity.storage.plugins).toBeNull();
    });

    test("does not persist when processRawPluginData returns null", async () => {
        const activity = makeActivity();
        global.processRawPluginData.mockResolvedValue(null);
        setupPluginController(activity);

        const promise = activity.pluginController.loadBuiltInPluginFromXHR("badplugin");
        xhrMock.status = 200;
        await xhrMock.onload();

        const result = await promise;
        expect(result).toBe(false);
        expect(global.preparePluginExports).not.toHaveBeenCalled();
        expect(activity.storage.plugins).toBeNull();
    });

    test("does not persist when processRawPluginData returns undefined", async () => {
        const activity = makeActivity();
        global.processRawPluginData.mockResolvedValue(undefined);
        setupPluginController(activity);

        const promise = activity.pluginController.loadBuiltInPluginFromXHR("badplugin");
        xhrMock.status = 200;
        await xhrMock.onload();

        const result = await promise;
        expect(result).toBe(false);
        expect(global.preparePluginExports).not.toHaveBeenCalled();
        expect(activity.storage.plugins).toBeNull();
    });

    test("resolves false cleanly when processRawPluginData rejects", async () => {
        const activity = makeActivity();
        global.processRawPluginData.mockRejectedValue(new Error("parse failure"));
        setupPluginController(activity);

        const promise = activity.pluginController.loadBuiltInPluginFromXHR("weather");
        xhrMock.status = 200;
        await xhrMock.onload();

        await expect(promise).resolves.toBe(false);
        expect(activity.storage.plugins).toBeNull();
    });

    test("resolves false cleanly when xhr.send throws synchronously", async () => {
        const activity = makeActivity();
        xhrMock.send.mockImplementation(() => {
            throw new Error("network failure");
        });
        setupPluginController(activity);

        const result = await activity.pluginController.loadBuiltInPluginFromXHR("weather");
        expect(result).toBe(false);
    });

    test("accepts status 0 with non-empty body under file:// protocol", async () => {
        const originalSelf = global.self;
        global.self = { location: { protocol: "file:" } };

        try {
            const activity = makeActivity();
            const parsed = { PALETTEPLUGINS: { weather: {} } };
            global.processRawPluginData.mockResolvedValue(parsed);
            global.preparePluginExports.mockReturnValue(JSON.stringify(parsed));
            setupPluginController(activity);

            xhrMock.responseText = '{"PALETTEPLUGINS":{"weather":{}}}';
            xhrMock.status = 0;

            const promise = activity.pluginController.loadBuiltInPluginFromXHR("weather");
            await xhrMock.onload();

            expect(await promise).toBe(true);
        } finally {
            global.self = originalSelf;
        }
    });

    test("resolves false on network error (onerror)", async () => {
        const activity = makeActivity();
        setupPluginController(activity);

        const promise = activity.pluginController.loadBuiltInPluginFromXHR("weather");
        await xhrMock.onerror();

        const result = await promise;
        expect(result).toBe(false);
        expect(activity.storage.plugins).toBeNull();
    });

    test("resolves false on request abort (onabort)", async () => {
        const activity = makeActivity();
        setupPluginController(activity);

        const promise = activity.pluginController.loadBuiltInPluginFromXHR("weather");
        await xhrMock.onabort();

        const result = await promise;
        expect(result).toBe(false);
        expect(activity.storage.plugins).toBeNull();
    });
});

// ---------------------------------------------------------------------------
// loadPluginFromFileContent
// ---------------------------------------------------------------------------

describe("PluginController.loadPluginFromFileContent", () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    test("processes content and persists when obj is non-null", async () => {
        const activity = makeActivity();
        const raw = '{"PALETTEPLUGINS":{"nutrition":{}}}';
        const parsed = { PALETTEPLUGINS: { nutrition: {} } };
        global.processRawPluginData.mockResolvedValue(parsed);
        global.preparePluginExports.mockReturnValue(raw);
        setupPluginController(activity);

        const loaded = await activity.pluginController.loadPluginFromFileContent(
            raw,
            "file:nutrition.json"
        );

        expect(loaded).toBe(true);
        expect(global.processRawPluginData).toHaveBeenCalledWith(
            activity,
            raw,
            "file:nutrition.json"
        );
        expect(global.preparePluginExports).toHaveBeenCalledWith(activity, parsed);
        expect(activity.storage.plugins).toBe(raw);
    });

    test("does not persist and returns false when processRawPluginData returns null", async () => {
        const activity = makeActivity();
        global.processRawPluginData.mockResolvedValue(null);
        setupPluginController(activity);

        const loaded = await activity.pluginController.loadPluginFromFileContent(
            "bad",
            "file:bad.json"
        );

        expect(loaded).toBe(false);
        expect(global.preparePluginExports).not.toHaveBeenCalled();
        expect(activity.storage.plugins).toBeNull();
    });

    test("does not persist and returns false when processRawPluginData returns undefined", async () => {
        const activity = makeActivity();
        global.processRawPluginData.mockResolvedValue(undefined);
        setupPluginController(activity);

        const loaded = await activity.pluginController.loadPluginFromFileContent(
            "bad",
            "file:bad.json"
        );

        expect(loaded).toBe(false);
        expect(global.preparePluginExports).not.toHaveBeenCalled();
        expect(activity.storage.plugins).toBeNull();
    });
});

describe("PluginController.loadPluginFromFile", () => {
    const originalFileReader = global.FileReader;
    let readerMock;

    beforeEach(() => {
        jest.clearAllMocks();
        jest.useFakeTimers();
        readerMock = {
            result: "",
            error: null,
            onload: null,
            onerror: null,
            onabort: null,
            readAsText: jest.fn()
        };
        global.FileReader = jest.fn(() => readerMock);
    });

    afterEach(() => {
        jest.useRealTimers();
        global.FileReader = originalFileReader;
    });

    test("returns false when no file is provided", async () => {
        const activity = makeActivity();
        setupPluginController(activity);

        await expect(activity.pluginController.loadPluginFromFile(null)).resolves.toBe(false);
    });

    test("reads file content, processes plugin, and resolves true", async () => {
        const activity = makeActivity();
        const raw = '{"PALETTEPLUGINS":{"nutrition":{}}}';
        const parsed = { PALETTEPLUGINS: { nutrition: {} } };
        global.processRawPluginData.mockResolvedValue(parsed);
        global.preparePluginExports.mockReturnValue(raw);
        setupPluginController(activity);

        const promise = activity.pluginController.loadPluginFromFile({ name: "nutrition.json" });
        readerMock.result = raw;
        readerMock.onload();
        jest.advanceTimersByTime(200);

        await expect(promise).resolves.toBe(true);
        expect(global.processRawPluginData).toHaveBeenCalledWith(
            activity,
            raw,
            "file:nutrition.json"
        );
    });

    test("rejects cleanly on FileReader error, abort, or processing failure", async () => {
        const activity = makeActivity();
        setupPluginController(activity);

        const errPromise = activity.pluginController.loadPluginFromFile({ name: "broken.json" });
        readerMock.error = new Error("disk read failed");
        readerMock.onerror();
        await expect(errPromise).rejects.toThrow("disk read failed");

        const abortPromise = activity.pluginController.loadPluginFromFile({ name: "aborted.json" });
        readerMock.onabort();
        await expect(abortPromise).rejects.toThrow("aborted");

        global.processRawPluginData.mockRejectedValueOnce(new Error("corrupt plugin"));
        const procPromise = activity.pluginController.loadPluginFromFile({ name: "bad.json" });
        readerMock.result = "{";
        readerMock.onload();
        jest.advanceTimersByTime(200);
        await expect(procPromise).rejects.toThrow("corrupt plugin");
    });
});

// ---------------------------------------------------------------------------
// deletePluginFromStorage
// ---------------------------------------------------------------------------

describe("PluginController.deletePluginFromStorage", () => {
    function makeStorageObj(overrides = {}) {
        return JSON.stringify(
            Object.assign(
                {
                    PALETTEPLUGINS: { weather: { desc: "weather palette" } },
                    PALETTEFILLCOLORS: { weather: "#aaa" },
                    PALETTESTROKECOLORS: { weather: "#bbb" },
                    PALETTEHIGHLIGHTCOLORS: { weather: "#ccc" },
                    FLOWPLUGINS: { showweather: "code" },
                    ARGPLUGINS: {},
                    BLOCKPLUGINS: { temperature: "code" },
                    MACROPLUGINS: { weather: [[]] },
                    ONLOAD: { weather: "onload code" },
                    ONSTART: { weather: "onstart code" },
                    ONSTOP: {}
                },
                overrides
            )
        );
    }

    test("removes all keys for the active palette and writes back", () => {
        const activity = makeActivity({ plugins: makeStorageObj() });
        const protoList = [{ name: "showweather" }, { name: "temperature" }];
        setupPluginController(activity);

        const result = activity.pluginController.deletePluginFromStorage("weather", protoList);

        expect(result).toBe(true);
        const stored = JSON.parse(activity.storage.plugins);
        expect(stored.PALETTEPLUGINS).not.toHaveProperty("weather");
        expect(stored.PALETTEFILLCOLORS).not.toHaveProperty("weather");
        expect(stored.PALETTESTROKECOLORS).not.toHaveProperty("weather");
        expect(stored.PALETTEHIGHLIGHTCOLORS).not.toHaveProperty("weather");
        expect(stored.FLOWPLUGINS).not.toHaveProperty("showweather");
        expect(stored.BLOCKPLUGINS).not.toHaveProperty("temperature");
        expect(stored.MACROPLUGINS).not.toHaveProperty("weather");
        expect(stored.ONLOAD).not.toHaveProperty("weather");
        expect(stored.ONSTART).not.toHaveProperty("weather");
    });

    test("returns false and does not throw when storage.plugins is null", () => {
        const activity = makeActivity({ plugins: null });
        setupPluginController(activity);

        expect(() => {
            const result = activity.pluginController.deletePluginFromStorage("weather", []);
            expect(result).toBe(false);
        }).not.toThrow();
    });

    test("returns false for invalid JSON in storage", () => {
        const activity = makeActivity({ plugins: "not-json{{}}" });
        setupPluginController(activity);

        const result = activity.pluginController.deletePluginFromStorage("weather", []);
        expect(result).toBe(false);
    });

    test("does not affect other palettes when deleting one", () => {
        const storageObj = {
            PALETTEPLUGINS: { weather: {}, maths: {} },
            PALETTEFILLCOLORS: {},
            PALETTESTROKECOLORS: {},
            PALETTEHIGHLIGHTCOLORS: {},
            FLOWPLUGINS: {},
            ARGPLUGINS: {},
            BLOCKPLUGINS: {},
            MACROPLUGINS: {},
            ONLOAD: {},
            ONSTART: {},
            ONSTOP: {}
        };
        const activity = makeActivity({ plugins: JSON.stringify(storageObj) });
        setupPluginController(activity);

        activity.pluginController.deletePluginFromStorage("weather", []);

        const stored = JSON.parse(activity.storage.plugins);
        expect(stored.PALETTEPLUGINS).not.toHaveProperty("weather");
        expect(stored.PALETTEPLUGINS).toHaveProperty("maths");
    });

    test("handles empty protoList without error", () => {
        const activity = makeActivity({ plugins: makeStorageObj() });
        setupPluginController(activity);

        expect(() => {
            activity.pluginController.deletePluginFromStorage("weather", []);
        }).not.toThrow();
    });

    test("removes the palette's highlight stroke color and its setter and parameter blocks", () => {
        const activity = makeActivity({
            plugins: makeStorageObj({
                HIGHLIGHTSTROKECOLORS: { weather: "#ddd", maths: "#eee" },
                SETTERPLUGINS: { settemperature: "code", setangle: "code" },
                PARAMETERPLUGINS: { temperature: "value = 1;", angle: "value = 2;" }
            })
        });
        const protoList = [{ name: "settemperature" }, { name: "temperature" }];
        setupPluginController(activity);

        expect(activity.pluginController.deletePluginFromStorage("weather", protoList)).toBe(true);

        const stored = JSON.parse(activity.storage.plugins);
        expect(stored.HIGHLIGHTSTROKECOLORS).toEqual({ maths: "#eee" });
        expect(stored.SETTERPLUGINS).toEqual({ setangle: "code" });
        expect(stored.PARAMETERPLUGINS).toEqual({ angle: "value = 2;" });
    });

    test("deletePluginFromSession removes the palette's entries from pluginObjs", () => {
        const activity = makeActivity();
        setupPluginController(activity);
        activity.pluginController.initializePluginState();
        Object.assign(activity.pluginObjs, {
            PALETTEPLUGINS: { weather: "icon", maths: "icon" },
            HIGHLIGHTSTROKECOLORS: { weather: "#ddd", maths: "#eee" },
            SETTERPLUGINS: { settemperature: "code", setangle: "code" },
            PARAMETERPLUGINS: { temperature: "value = 1;", angle: "value = 2;" }
        });

        activity.pluginController.deletePluginFromSession("weather", [
            { name: "settemperature" },
            { name: "temperature" }
        ]);

        expect(activity.pluginObjs.PALETTEPLUGINS).toEqual({ maths: "icon" });
        expect(activity.pluginObjs.HIGHLIGHTSTROKECOLORS).toEqual({ maths: "#eee" });
        expect(activity.pluginObjs.SETTERPLUGINS).toEqual({ setangle: "code" });
        expect(activity.pluginObjs.PARAMETERPLUGINS).toEqual({ angle: "value = 2;" });
    });

    test("deletePluginFromSession clears the same entries as deletePluginFromStorage", () => {
        const activity = makeActivity();
        setupPluginController(activity);
        activity.pluginController.initializePluginState();
        const blockSections = [
            "FLOWPLUGINS",
            "ARGPLUGINS",
            "BLOCKPLUGINS",
            "SETTERPLUGINS",
            "PARAMETERPLUGINS"
        ];
        const remaining = {};
        for (const section of Object.keys(activity.pluginObjs)) {
            const [deletedKey, keptKey] = blockSections.includes(section)
                ? ["temperature", "angle"]
                : ["weather", "maths"];
            activity.pluginObjs[section] = { [deletedKey]: "deleted", [keptKey]: "kept" };
            remaining[section] = { [keptKey]: "kept" };
        }
        activity.storage.plugins = JSON.stringify(activity.pluginObjs);
        const protoList = [{ name: "temperature" }];

        activity.pluginController.deletePluginFromStorage("weather", protoList);
        activity.pluginController.deletePluginFromSession("weather", protoList);

        expect(JSON.parse(activity.storage.plugins)).toEqual(remaining);
        expect(activity.pluginObjs).toEqual(remaining);
    });

    test("deletePluginFromSession tolerates missing sections and pluginObjs", () => {
        const activity = makeActivity();
        setupPluginController(activity);
        activity.pluginObjs = { PALETTEPLUGINS: { weather: "icon" } };

        expect(() =>
            activity.pluginController.deletePluginFromSession("weather", [{ name: "x" }])
        ).not.toThrow();
        expect(activity.pluginObjs.PALETTEPLUGINS).toEqual({});

        activity.pluginObjs = null;
        expect(() =>
            activity.pluginController.deletePluginFromSession("weather", [])
        ).not.toThrow();
    });

    test("handles missing optional keys (BLOCKPLUGINS, ARGPLUGINS, MACROPLUGINS, etc.) without error", () => {
        const activity = makeActivity({
            plugins: JSON.stringify({ PALETTEPLUGINS: { weather: {} } })
        });
        const protoList = [{ name: "showweather" }, { name: "temperature" }];
        setupPluginController(activity);

        expect(() => {
            const result = activity.pluginController.deletePluginFromStorage("weather", protoList);
            expect(result).toBe(true);
        }).not.toThrow();

        const stored = JSON.parse(activity.storage.plugins);
        expect(stored.PALETTEPLUGINS).not.toHaveProperty("weather");
    });
});

// ---------------------------------------------------------------------------
// Deletion lifecycle: the real loader, persistence and search code run against
// the bundled Maths and Weather plugins. Weather's palette is named "mashape".
// ---------------------------------------------------------------------------

describe("Deleting a plugin before loading another one", () => {
    const fs = require("fs");
    const path = require("path");
    const pluginUtils = require("../../utils/plugin-utils.js");
    const { SearchController } = require("../search-controller.js");

    const PLUGIN_FUNCTIONS = [
        "processPluginData",
        "processRawPluginData",
        "preparePluginExports",
        "updatePluginObj"
    ];
    const MATHS_BLOCKS = [
        "power",
        "sin",
        "cos",
        "tan",
        "asin",
        "acos",
        "atan",
        "floor",
        "ceiling",
        "degrees",
        "radians",
        "pi",
        "e"
    ];
    const WEATHER_BLOCKS = ["weatherincity", "weatherincityhigh", "weatherincitylow"];

    const savedGlobals = {};
    let savedCreateObjectURL;
    let savedRevokeObjectURL;

    const setGlobal = (name, value) => {
        if (!(name in savedGlobals)) {
            savedGlobals[name] = Object.getOwnPropertyDescriptor(global, name);
        }
        global[name] = value;
    };

    beforeEach(() => {
        jest.useFakeTimers();
        jest.spyOn(console, "debug").mockImplementation(() => {});

        for (const name of PLUGIN_FUNCTIONS) {
            setGlobal(name, pluginUtils[name]);
        }
        setGlobal("_", msg => msg);
        setGlobal(
            "ProtoBlock",
            class {
                constructor(name) {
                    this.name = name;
                    this.staticLabels = [];
                    this.dockTypes = [];
                    this.defaults = [];
                }

                adjustWidthToLabel() {}
                parameterBlock() {}
                oneArgMathBlock() {}
                twoArgMathBlock() {}
            }
        );
        // Serves the plugin files that ship with Music Blocks.
        setGlobal(
            "XMLHttpRequest",
            class {
                open(method, url) {
                    this.url = url;
                }

                send() {
                    this.status = 200;
                    this.responseText = fs.readFileSync(
                        path.resolve(__dirname, "../../..", this.url),
                        "utf8"
                    );
                    this.onload();
                }
            }
        );
        setGlobal(
            "Blob",
            class {
                constructor(parts) {
                    this.parts = parts;
                }
            }
        );

        const blobs = new Map();
        savedCreateObjectURL = URL.createObjectURL;
        savedRevokeObjectURL = URL.revokeObjectURL;
        URL.createObjectURL = blob => {
            const url = `blob:plugin-${blobs.size}`;
            blobs.set(url, blob);
            return url;
        };
        URL.revokeObjectURL = () => {};

        // Run each Blob script the way the browser would: as a classic, non-strict script.
        const appendChild = document.head.appendChild.bind(document.head);
        jest.spyOn(document.head, "appendChild").mockImplementation(script => {
            appendChild(script);
            Function(blobs.get(script.src).parts.join(""))();
            script.onload();
            return script;
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
        jest.useRealTimers();
        URL.createObjectURL = savedCreateObjectURL;
        URL.revokeObjectURL = savedRevokeObjectURL;
        for (const name of Object.keys(savedGlobals)) {
            if (savedGlobals[name]) {
                Object.defineProperty(global, name, savedGlobals[name]);
            } else {
                delete global[name];
            }
            delete savedGlobals[name];
        }
        delete window.__mb_plugin_registry;
    });

    // A page load: everything is new except localStorage.
    const startSession = async storage => {
        for (const name of [
            "PALETTEICONS",
            "PALETTEFILLCOLORS",
            "PALETTESTROKECOLORS",
            "PALETTEHIGHLIGHTCOLORS",
            "HIGHLIGHTSTROKECOLORS"
        ]) {
            setGlobal(name, {});
        }
        setGlobal("MULTIPALETTES", [[], [], []]);
        setGlobal("platformColor", { paletteColors: {} });

        const palettes = {
            buttons: {},
            dict: {},
            pluginMacros: {},
            add(name) {
                this.dict[name] = {
                    protoList: [],
                    model: { makeBlockInfo: () => ({ artwork64: "" }) },
                    add(protoblock) {
                        if (!this.protoList.includes(protoblock)) {
                            this.protoList.push(protoblock);
                        }
                    }
                };
            },
            makePalettes() {},
            updatePalettes() {},
            show() {}
        };
        const activity = {
            storage,
            palettes,
            blocks: { protoBlockDict: {} },
            logo: {
                evalFlowDict: {},
                evalArgDict: {},
                evalSetterDict: {},
                evalParameterDict: {},
                evalOnStartList: {},
                evalOnStopList: {}
            },
            errorMsg: message => {
                throw new Error(message);
            }
        };
        // Plugin code runs outside this module and reads globalActivity.
        setGlobal("globalActivity", activity);
        activity.searchController = new SearchController(activity);
        setupPluginController(activity);
        activity.pluginController.initializePluginState();
        await activity.pluginController.loadStoredPlugins();
        return activity;
    };

    const load = (activity, name) => activity.pluginController.loadBuiltInPluginFromXHR(name);

    // The same controller calls, in the same order, as Activity._deletePlugin.
    const deletePalette = (activity, name, protoList = activity.palettes.dict[name].protoList) => {
        const deleted = activity.pluginController.deletePluginFromStorage(name, protoList);
        if (deleted) {
            activity.pluginController.deletePluginFromSession(name, protoList);
            delete activity.palettes.dict[name];
        }
        return deleted;
    };

    // Maps each keyed section that has entries to its sorted keys.
    const keysBySection = pluginObjs => {
        const keys = {};
        for (const [section, entries] of Object.entries(pluginObjs)) {
            if (typeof entries === "object" && Object.keys(entries).length > 0) {
                keys[section] = Object.keys(entries).sort();
            }
        }
        return keys;
    };
    const sessionKeys = activity => keysBySection(activity.pluginObjs);
    const storedKeys = storage => keysBySection(JSON.parse(storage.plugins));

    const pluginKeys = (palette, blocks) => ({
        PALETTEPLUGINS: [palette],
        PALETTEFILLCOLORS: [palette],
        PALETTESTROKECOLORS: [palette],
        PALETTEHIGHLIGHTCOLORS: [palette],
        HIGHLIGHTSTROKECOLORS: [palette],
        ARGPLUGINS: [...blocks].sort(),
        BLOCKPLUGINS: [...blocks].sort()
    });
    const WEATHER_KEYS = pluginKeys("mashape", WEATHER_BLOCKS);
    const MATHS_KEYS = pluginKeys("maths", MATHS_BLOCKS);

    test("deleting the only plugin empties both the session and storage", async () => {
        const storage = makeStorage();
        const activity = await startSession(storage);
        await load(activity, "maths");
        expect(sessionKeys(activity)).toEqual(MATHS_KEYS);

        expect(deletePalette(activity, "maths")).toBe(true);

        expect(sessionKeys(activity)).toEqual({});
        expect(storedKeys(storage)).toEqual({});
    });

    test("deleting one of two plugins keeps every entry of the other", async () => {
        const storage = makeStorage();
        const activity = await startSession(storage);
        await load(activity, "maths");
        await load(activity, "weather");

        deletePalette(activity, "maths");

        expect(sessionKeys(activity)).toEqual(WEATHER_KEYS);
        expect(storedKeys(storage)).toEqual(WEATHER_KEYS);
    });

    test("loading another plugin does not save the deleted plugin again", async () => {
        const storage = makeStorage();
        const activity = await startSession(storage);
        await load(activity, "maths");
        deletePalette(activity, "maths");

        await load(activity, "weather");

        expect(storedKeys(storage)).toEqual(WEATHER_KEYS);
    });

    test("a reload restores only the remaining plugin and can build the search list", async () => {
        const storage = makeStorage();
        const before = await startSession(storage);
        await load(before, "maths");
        deletePalette(before, "maths");
        await load(before, "weather");

        const after = await startSession(storage);

        const protoblocks = Object.values(after.blocks.protoBlockDict);
        expect(protoblocks.map(protoblock => protoblock.name).sort()).toEqual(WEATHER_BLOCKS);
        for (const protoblock of protoblocks) {
            expect(protoblock.palette).toBe(after.palettes.dict.mashape);
        }
        for (const name of WEATHER_BLOCKS) {
            expect(typeof after.logo.evalArgDict[name]).toBe("function");
        }
        expect(() => after.searchController.prepSearchWidget()).not.toThrow();
        expect(
            after.searchController.searchSuggestions.map(suggestion => suggestion.value).sort()
        ).toEqual(WEATHER_BLOCKS);
    });

    test("deleting a plugin twice leaves the remaining plugin intact", async () => {
        const storage = makeStorage();
        const activity = await startSession(storage);
        await load(activity, "maths");
        await load(activity, "weather");
        const { protoList } = activity.palettes.dict.maths;
        deletePalette(activity, "maths", protoList);
        const saved = storage.plugins;

        expect(deletePalette(activity, "maths", protoList)).toBe(false);
        activity.pluginController.deletePluginFromSession("maths", protoList);

        expect(storage.plugins).toBe(saved);
        expect(sessionKeys(activity)).toEqual(WEATHER_KEYS);
    });

    test("a deleted plugin can be loaded again and survives a reload", async () => {
        const storage = makeStorage();
        const before = await startSession(storage);
        await load(before, "maths");
        deletePalette(before, "maths");
        await load(before, "maths");

        const after = await startSession(storage);

        expect(storedKeys(storage)).toEqual(MATHS_KEYS);
        expect(Object.keys(after.blocks.protoBlockDict).sort()).toEqual([...MATHS_BLOCKS].sort());
        expect(() => after.searchController.prepSearchWidget()).not.toThrow();
    });
});
