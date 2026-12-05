// Copyright (c) 2026 Music Blocks contributors
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

const createActivity = () => ({
    blocks: {
        protoBlockDict: {}
    },
    logo: {
        evalFlowDict: {},
        evalArgDict: {},
        evalSetterDict: {},
        evalParameterDict: {},
        evalOnStartList: {},
        evalOnStopList: {}
    },
    palettes: {
        buttons: {},
        add: jest.fn(),
        makePalettes: jest.fn(),
        updatePalettes: jest.fn(),
        show: jest.fn(),
        pluginMacros: {}
    },
    pluginsImages: {}
});

describe("processPluginData script cleanup", () => {
    let processPluginData;
    let originalCreateObjectURL;
    let originalRevokeObjectURL;
    let originalBlob;
    let appendChildSpy;
    let blobUrls;
    let blobUrlIndex;

    beforeEach(() => {
        jest.useFakeTimers();
        jest.resetModules();
        document.head.innerHTML = "";

        global._ = msg => msg;
        global.PALETTEICONS = {};
        global.PALETTEFILLCOLORS = {};
        global.PALETTESTROKECOLORS = {};
        global.PALETTEHIGHLIGHTCOLORS = {};
        global.HIGHLIGHTSTROKECOLORS = {};
        global.MULTIPALETTES = [[], [], []];
        global.platformColor = { paletteColors: {} };
        window.__mb_plugin_registry = {};

        originalCreateObjectURL = URL.createObjectURL;
        originalRevokeObjectURL = URL.revokeObjectURL;
        originalBlob = global.Blob;
        global.Blob = class {
            constructor(parts) {
                this.parts = parts;
            }

            text() {
                return Promise.resolve(this.parts.join(""));
            }
        };
        blobUrls = new Map();
        blobUrlIndex = 0;
        URL.createObjectURL = jest.fn(blob => {
            const url = `blob:plugin-setup-${blobUrlIndex}`;
            blobUrlIndex += 1;
            blobUrls.set(url, blob);
            return url;
        });
        URL.revokeObjectURL = jest.fn();

        ({ processPluginData } = require("../plugin-utils.js"));
    });

    afterEach(() => {
        if (appendChildSpy) {
            appendChildSpy.mockRestore();
            appendChildSpy = undefined;
        }
        URL.createObjectURL = originalCreateObjectURL;
        URL.revokeObjectURL = originalRevokeObjectURL;
        global.Blob = originalBlob;
        document.head.innerHTML = "";
        delete window.__mb_plugin_registry;
        delete globalThis.pluginSetupLoaded;
        jest.useRealTimers();
    });

    it("removes setup script elements after they load", async () => {
        const originalAppendChild = document.head.appendChild.bind(document.head);
        appendChildSpy = jest.spyOn(document.head, "appendChild").mockImplementation(script => {
            originalAppendChild(script);
            blobUrls
                .get(script.src)
                .text()
                .then(code => {
                    Function(code)();
                    script.onload();
                });
            return script;
        });

        await processPluginData(
            createActivity(),
            JSON.stringify({
                BLOCKPLUGINS: {
                    testBlock: "globalThis.pluginSetupLoaded = true;"
                }
            }),
            "plugins/test.json"
        );

        expect(globalThis.pluginSetupLoaded).toBe(true);
        expect(document.head.querySelectorAll("script[src^='blob:plugin-setup']")).toHaveLength(0);
        expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:plugin-setup-0");
    });

    it("removes setup script elements after load errors", async () => {
        const originalAppendChild = document.head.appendChild.bind(document.head);
        appendChildSpy = jest.spyOn(document.head, "appendChild").mockImplementation(script => {
            originalAppendChild(script);
            script.onerror({ type: "error" });
            return script;
        });

        let err;
        try {
            await processPluginData(
                createActivity(),
                JSON.stringify({
                    BLOCKPLUGINS: {
                        testBlock: "globalThis.pluginSetupLoaded = true;"
                    }
                }),
                "plugins/test.json"
            );
        } catch (e) {
            err = e;
        }

        expect(err).toBeInstanceOf(Error);
        expect(err.message).toBe("Failed to execute plugin script");

        expect(document.head.querySelectorAll("script[src^='blob:plugin-setup']")).toHaveLength(0);
        expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:plugin-setup-0");
    });

    it("rejects when main blob script fails to load", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        const originalAppendChild = document.head.appendChild.bind(document.head);
        appendChildSpy = jest.spyOn(document.head, "appendChild").mockImplementation(script => {
            originalAppendChild(script);
            script.onerror({ type: "error" });
            return script;
        });

        let err;
        try {
            await processPluginData(
                createActivity(),
                JSON.stringify({
                    FLOWPLUGINS: {
                        testFlow: "return true;"
                    }
                }),
                "plugins/test.json"
            );
        } catch (e) {
            err = e;
        }

        expect(err).toBeInstanceOf(Error);
        expect(err.message).toBe("Failed to load plugin script");

        errorSpy.mockRestore();
    });

    it("returns null and logs error when plugin data is invalid JSON", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        const debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});

        const result = await processPluginData(createActivity(), "{invalid", "plugins/test.json");

        expect(result).toBeNull();
        expect(errorSpy).toHaveBeenCalled();
        expect(debugSpy).toHaveBeenCalledWith("Malformed plugin data:", "{invalid");

        errorSpy.mockRestore();
        debugSpy.mockRestore();
    });
});

describe("processPluginData - prototype pollution guard", () => {
    let processPluginData;

    beforeEach(() => {
        jest.resetModules();
        global._ = msg => msg;
        global.PALETTEICONS = {};
        global.PALETTEFILLCOLORS = {};
        global.PALETTESTROKECOLORS = {};
        global.PALETTEHIGHLIGHTCOLORS = {};
        global.HIGHLIGHTSTROKECOLORS = {};
        global.MULTIPALETTES = [[], [], []];
        global.platformColor = { paletteColors: {} };
        ({ processPluginData } = require("../plugin-utils.js"));
    });

    it("skips __proto__ and constructor keys in every plugin-data section", async () => {
        const activity = createActivity();

        const unsafe = '{"__proto__": {"polluted": true}, "constructor": {"polluted": true}}';
        const maliciousData = `{
            "PALETTEPLUGINS": ${unsafe}, "IMAGES": ${unsafe}, "FLOWPLUGINS": ${unsafe},
            "ARGPLUGINS": ${unsafe}, "MACROPLUGINS": ${unsafe}, "SETTERPLUGINS": ${unsafe},
            "BLOCKPLUGINS": ${unsafe}, "PARAMETERPLUGINS": ${unsafe}, "ONLOAD": ${unsafe},
            "ONSTART": ${unsafe}, "ONSTOP": ${unsafe}
        }`;

        await processPluginData(activity, maliciousData, "plugins/test.json");

        expect(Object.prototype.polluted).toBeUndefined();
        expect({}.polluted).toBeUndefined();

        const targets = [
            PALETTEICONS,
            activity.pluginsImages,
            activity.logo.evalFlowDict,
            activity.logo.evalArgDict,
            activity.palettes.pluginMacros,
            activity.logo.evalSetterDict,
            activity.logo.evalParameterDict,
            activity.logo.evalOnStartList,
            activity.logo.evalOnStopList
        ];
        for (const dict of targets) {
            expect(Object.prototype.hasOwnProperty.call(dict, "__proto__")).toBe(false);
            expect(Object.prototype.hasOwnProperty.call(dict, "constructor")).toBe(false);
        }
    });
});

describe("updatePluginObj - prototype pollution guard", () => {
    let updatePluginObj;

    beforeEach(() => {
        jest.resetModules();
        global._ = msg => msg;
        ({ updatePluginObj } = require("../plugin-utils.js"));
    });

    it("skips __proto__ and constructor keys when merging into activity.pluginObjs", () => {
        const activity = {
            pluginObjs: {
                PALETTEPLUGINS: {},
                PALETTEFILLCOLORS: {},
                PALETTESTROKECOLORS: {},
                PALETTEHIGHLIGHTCOLORS: {},
                FLOWPLUGINS: {},
                ARGPLUGINS: {},
                BLOCKPLUGINS: {},
                MACROPLUGINS: {},
                ONLOAD: {},
                ONSTART: {},
                ONSTOP: {},
                HIGHLIGHTSTROKECOLORS: {},
                SETTERPLUGINS: {},
                PARAMETERPLUGINS: {}
            }
        };

        const unsafe = '{"__proto__": {"polluted": true}, "constructor": {"polluted": true}}';
        const withSibling = sibling =>
            `{"__proto__": {"polluted": true}, "constructor": {"polluted": true}, ${sibling}}`;
        const maliciousObj = JSON.parse(`{
            "PALETTEPLUGINS": ${unsafe}, "PALETTEFILLCOLORS": ${unsafe},
            "PALETTESTROKECOLORS": ${unsafe}, "PALETTEHIGHLIGHTCOLORS": ${unsafe},
            "FLOWPLUGINS": ${unsafe}, "ARGPLUGINS": ${unsafe}, "BLOCKPLUGINS": ${unsafe},
            "MACROPLUGINS": ${unsafe}, "ONLOAD": ${unsafe}, "ONSTART": ${unsafe},
            "ONSTOP": ${unsafe},
            "HIGHLIGHTSTROKECOLORS": ${withSibling('"food": "#808080"')},
            "SETTERPLUGINS": ${withSibling('"fiber": "logo.saw = value;"')},
            "PARAMETERPLUGINS": ${withSibling('"protein": "value = 1;"')}
        }`);

        updatePluginObj(activity, maliciousObj);

        expect(Object.prototype.polluted).toBeUndefined();
        expect({}.polluted).toBeUndefined();

        for (const section of Object.keys(activity.pluginObjs)) {
            expect(
                Object.prototype.hasOwnProperty.call(activity.pluginObjs[section], "__proto__")
            ).toBe(false);
            expect(
                Object.prototype.hasOwnProperty.call(activity.pluginObjs[section], "constructor")
            ).toBe(false);
            // Assigning to a "__proto__" key replaces the prototype rather than adding a key.
            expect(Object.getPrototypeOf(activity.pluginObjs[section])).toBe(Object.prototype);
        }

        expect(activity.pluginObjs.HIGHLIGHTSTROKECOLORS).toEqual({ food: "#808080" });
        expect(activity.pluginObjs.SETTERPLUGINS).toEqual({ fiber: "logo.saw = value;" });
        expect(activity.pluginObjs.PARAMETERPLUGINS).toEqual({ protein: "value = 1;" });
    });

    it("does not throw when a plugin is missing optional sections", () => {
        const activity = {
            pluginObjs: {
                PALETTEPLUGINS: {},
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
            }
        };

        // Shape of plugins/maths.json: no FLOWPLUGINS, ONLOAD, ONSTART, ONSTOP.
        const mathsLike = JSON.parse(
            '{"PALETTEPLUGINS":{"maths":{"name":"maths"}},"ARGPLUGINS":{"a":"code"},"BLOCKPLUGINS":{"b":"code"}}'
        );
        expect(() => updatePluginObj(activity, mathsLike)).not.toThrow();

        // Shape of plugins/accelerometer.json: no PALETTEPLUGINS at all.
        const accelerometerLike = JSON.parse(
            '{"GLOBALS":"var x=1;","ARGPLUGINS":{"a":"code"},"BLOCKPLUGINS":{"b":"code"}}'
        );
        expect(() => updatePluginObj(activity, accelerometerLike)).not.toThrow();

        expect(activity.pluginObjs["PALETTEPLUGINS"]["maths"]).toEqual({ name: "maths" });
        expect(activity.pluginObjs["ARGPLUGINS"]["a"]).toBe("code");
    });
});

describe("parameter and setter plugins", () => {
    let processPluginData;
    let updatePluginObj;
    let PluginController;
    let originalCreateObjectURL;
    let originalRevokeObjectURL;
    let originalBlob;
    let appendChildSpy;

    // Same shape as plugins/nutrition.json's parameter blocks, plus a setter.
    const pluginWith = sections =>
        JSON.stringify(
            Object.assign(
                {
                    PALETTEPLUGINS: { food: "<svg></svg>" },
                    HIGHLIGHTSTROKECOLORS: { food: "#123456" },
                    PARAMETERPLUGINS: {
                        fiber: "value = logo.pluginVars.nutrition.fiber + turtle + blk;"
                    },
                    SETTERPLUGINS: {
                        setfiber:
                            "logo.setterCalls.push({ turtle: turtle, blk: blk, value: value });"
                    }
                },
                sections
            )
        );

    const createLogo = () => ({
        pluginVars: { nutrition: { fiber: 3 } },
        setterCalls: []
    });

    beforeEach(() => {
        jest.useFakeTimers();
        jest.resetModules();
        document.head.innerHTML = "";

        global._ = msg => msg;
        global.PALETTEICONS = {};
        global.PALETTEFILLCOLORS = {};
        global.PALETTESTROKECOLORS = {};
        global.PALETTEHIGHLIGHTCOLORS = {};
        global.HIGHLIGHTSTROKECOLORS = {};
        global.MULTIPALETTES = [[], [], []];
        global.platformColor = { paletteColors: {} };
        window.__mb_plugin_registry = {};

        originalCreateObjectURL = URL.createObjectURL;
        originalRevokeObjectURL = URL.revokeObjectURL;
        originalBlob = global.Blob;
        global.Blob = class {
            constructor(parts) {
                this.parts = parts;
            }
        };
        const blobs = new Map();
        URL.createObjectURL = jest.fn(blob => {
            const url = `blob:plugin-${blobs.size}`;
            blobs.set(url, blob);
            return url;
        });
        URL.revokeObjectURL = jest.fn();

        // Run each Blob script the way the browser would: as a classic, non-strict script.
        const originalAppendChild = document.head.appendChild.bind(document.head);
        appendChildSpy = jest.spyOn(document.head, "appendChild").mockImplementation(script => {
            originalAppendChild(script);
            Function(blobs.get(script.src).parts.join(""))();
            script.onload();
            return script;
        });

        ({ processPluginData, updatePluginObj } = require("../plugin-utils.js"));
        ({ PluginController } = require("../../activity/plugin-controller.js"));
    });

    afterEach(() => {
        appendChildSpy.mockRestore();
        URL.createObjectURL = originalCreateObjectURL;
        URL.revokeObjectURL = originalRevokeObjectURL;
        global.Blob = originalBlob;
        document.head.innerHTML = "";
        delete window.__mb_plugin_registry;
        delete globalThis.value;
        jest.useRealTimers();
    });

    it("returns the value a parameter plugin assigns, without leaking it as a global", async () => {
        const activity = createActivity();
        await processPluginData(activity, pluginWith({}), "plugins/nutrition.json");

        const parameter = activity.logo.evalParameterDict.fiber;
        expect(typeof parameter).toBe("function");

        // As Blocks.updateParameterBlock calls it through Logo.safePluginExecute:
        // code(logo, turtle, blk, name).
        expect(parameter(createLogo(), 2, 10, "fiber")).toBe(15);
        expect("value" in globalThis).toBe(false);
    });

    it("supports legacy assignments, direct returns and lexical declarations of value", async () => {
        const activity = createActivity();
        // All parameters of one plugin share a single generated script.
        await processPluginData(
            activity,
            pluginWith({
                PARAMETERPLUGINS: {
                    legacy: "value = 7;",
                    direct: "return 42;",
                    constValue: "const value = 43; return value;",
                    letValue: "let value = 44; return value;",
                    varValue: "var value = 45;"
                }
            }),
            "plugins/nutrition.json"
        );

        const dict = activity.logo.evalParameterDict;
        const logo = createLogo();
        expect(dict.legacy(logo, 0, 1)).toBe(7);
        expect(dict.direct(logo, 0, 1)).toBe(42);
        expect(dict.constValue(logo, 0, 1)).toBe(43);
        expect(dict.letValue(logo, 0, 1)).toBe(44);
        expect(dict.varValue(logo, 0, 1)).toBe(45);
        expect("value" in globalThis).toBe(false);
    });

    it("passes turtle, blk and value to a setter plugin in that order", async () => {
        const activity = createActivity();
        await processPluginData(activity, pluginWith({}), "plugins/nutrition.json");

        const setter = activity.logo.evalSetterDict.setfiber;
        expect(typeof setter).toBe("function");

        // As Blocks.blockSetter calls it through Logo.safePluginExecute:
        // code(logo, turtle, blk, value).
        const logo = createLogo();
        setter(logo, 0, 17, 99);
        expect(logo.setterCalls).toEqual([{ turtle: 0, blk: 17, value: 99 }]);
    });

    it("keeps parameter, setter and highlight stroke sections across a save and reload", async () => {
        // First session: load the plugin and save it as loadPluginFromFileContent does.
        const first = createActivity();
        new PluginController(first).initializePluginState();
        const loaded = await processPluginData(first, pluginWith({}), "plugins/nutrition.json");
        updatePluginObj(first, loaded);
        const stored = JSON.stringify(first.pluginObjs);

        const saved = JSON.parse(stored);
        expect(saved.PARAMETERPLUGINS).toEqual(JSON.parse(pluginWith({})).PARAMETERPLUGINS);
        expect(saved.SETTERPLUGINS).toEqual(JSON.parse(pluginWith({})).SETTERPLUGINS);
        expect(saved.HIGHLIGHTSTROKECOLORS).toEqual({ food: "#123456" });

        // Next session: restore from storage as loadStoredPlugins does.
        global.HIGHLIGHTSTROKECOLORS = {};
        const second = createActivity();
        new PluginController(second).initializePluginState();
        const restored = await processPluginData(second, stored, "localStorage:plugins");
        updatePluginObj(second, restored);

        const logo = createLogo();
        expect(second.logo.evalParameterDict.fiber(logo, 0, 1, "fiber")).toBe(4);
        second.logo.evalSetterDict.setfiber(logo, 0, 17, 99);
        expect(logo.setterCalls).toEqual([{ turtle: 0, blk: 17, value: 99 }]);
        expect(HIGHLIGHTSTROKECOLORS.food).toBe("#123456");
        expect(second.pluginObjs).toEqual(saved);
    });

    it("leaves other sections alone when a plugin has none of the three", async () => {
        const activity = createActivity();
        new PluginController(activity).initializePluginState();
        activity.pluginObjs.PARAMETERPLUGINS.kept = "value = 1;";

        updatePluginObj(activity, { ARGPLUGINS: { a: "code" } });

        expect(activity.pluginObjs.PARAMETERPLUGINS).toEqual({ kept: "value = 1;" });
        expect(activity.pluginObjs.SETTERPLUGINS).toEqual({});
        expect(activity.pluginObjs.HIGHLIGHTSTROKECOLORS).toEqual({});
        expect(activity.pluginObjs.ARGPLUGINS).toEqual({ a: "code" });
    });

    it("adds the sections to plugin objects saved before they were persisted", () => {
        // pluginObjs as an older build initialised it, without the three sections.
        const activity = {
            pluginObjs: {
                PALETTEPLUGINS: {},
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
            }
        };

        updatePluginObj(activity, JSON.parse(pluginWith({})));

        expect(activity.pluginObjs.PARAMETERPLUGINS).toHaveProperty("fiber");
        expect(activity.pluginObjs.SETTERPLUGINS).toHaveProperty("setfiber");
        expect(activity.pluginObjs.HIGHLIGHTSTROKECOLORS).toEqual({ food: "#123456" });
    });
});
