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

    it("rolls back pending eval entries and skips detached script removal when main blob fails", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        const activity = createActivity();
        const originalFlow = jest.fn();
        activity.logo.evalFlowDict.kept = originalFlow;
        activity.logo.evalFlowDict.untrusted = "return 'kept_untrusted';";

        appendChildSpy = jest.spyOn(document.head, "appendChild").mockImplementation(script => {
            // Leave script detached before onerror fires
            script.onerror({ type: "error" });
            return script;
        });

        await expect(
            processPluginData(
                activity,
                JSON.stringify({
                    FLOWPLUGINS: {
                        kept: "return true;",
                        addedFlow: "return 1;"
                    },
                    PARAMETERPLUGINS: {
                        addedParam: "value = 42;"
                    }
                }),
                "plugins/failing.json"
            )
        ).rejects.toThrow("Failed to load plugin script");

        expect(activity.logo.evalFlowDict.kept).toBe(originalFlow);
        expect(activity.logo.evalFlowDict.addedFlow).toBeUndefined();
        expect(activity.logo.evalParameterDict.addedParam).toBeUndefined();
        expect(activity.logo.evalFlowDict.untrusted).toBe("return 'kept_untrusted';");
        expect(Object.keys(window.__mb_plugin_registry)).toHaveLength(0);

        errorSpy.mockRestore();
    });

    it("safely quotes registry names containing quotes or newlines and tolerates pre-detached scripts on load", async () => {
        const originalAppendChild = document.head.appendChild.bind(document.head);
        const activity = createActivity();
        appendChildSpy = jest.spyOn(document.head, "appendChild").mockImplementation(script => {
            originalAppendChild(script);
            blobUrls
                .get(script.src)
                .text()
                .then(code => {
                    Function(code)();
                    script.remove();
                    script.onload();
                });
            return script;
        });

        await processPluginData(
            activity,
            JSON.stringify({
                FLOWPLUGINS: {
                    'quoted"block\nline': "return 7;"
                },
                PARAMETERPLUGINS: {
                    'param"\\key': "value = 99;"
                }
            }),
            "plugins/special-keys.json"
        );

        expect(typeof activity.logo.evalFlowDict['quoted"block\nline']).toBe("function");
        expect(activity.logo.evalFlowDict['quoted"block\nline']()).toBe(7);
        expect(typeof activity.logo.evalParameterDict['param"\\key']).toBe("function");
        expect(activity.logo.evalParameterDict['param"\\key']()).toBe(99);
    });

    it("cleans unresolved registry entries if onload fires without populating them", async () => {
        const originalAppendChild = document.head.appendChild.bind(document.head);
        const activity = createActivity();
        const priorFn = jest.fn();
        activity.logo.evalFlowDict.kept = priorFn;
        appendChildSpy = jest.spyOn(document.head, "appendChild").mockImplementation(script => {
            originalAppendChild(script);
            script.onload();
            return script;
        });

        await processPluginData(
            activity,
            JSON.stringify({
                FLOWPLUGINS: {
                    kept: "return 1;",
                    missingFn: "return 2;"
                }
            }),
            "plugins/empty-load.json"
        );

        expect(activity.logo.evalFlowDict.kept).toBe(priorFn);
        expect(activity.logo.evalFlowDict.missingFn).toBeUndefined();
    });

    it("preserves newer callbacks and pre-existing functions across overlapping concurrent plugin loads", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        const activity = createActivity();
        const originalFlow = jest.fn(() => "original");
        activity.logo.evalFlowDict.shared = originalFlow;

        const pendingScripts = [];
        const originalAppendChild = document.head.appendChild.bind(document.head);
        appendChildSpy = jest.spyOn(document.head, "appendChild").mockImplementation(script => {
            originalAppendChild(script);
            pendingScripts.push(script);
            return script;
        });

        // Case 1: Overlapping failures (A fails, then B fails) must keep originalFlow intact
        const failA = processPluginData(
            activity,
            JSON.stringify({ FLOWPLUGINS: { shared: "return 'a';" } }),
            "plugins/a.json"
        );
        const failB = processPluginData(
            activity,
            JSON.stringify({ FLOWPLUGINS: { shared: "return 'b';" } }),
            "plugins/b.json"
        );
        pendingScripts[0].onerror({ type: "error" });
        pendingScripts[1].onerror({ type: "error" });
        await expect(failA).rejects.toThrow("Failed to load plugin script");
        await expect(failB).rejects.toThrow("Failed to load plugin script");
        expect(activity.logo.evalFlowDict.shared).toBe(originalFlow);
        expect(Object.keys(window.__mb_plugin_registry)).toHaveLength(0);

        // Case 2: Overlapping failures in reverse order (newer fails first, older fails second)
        // must preserve originalFlow and detach both temporary scripts
        pendingScripts.length = 0;
        const revA = processPluginData(
            activity,
            JSON.stringify({ FLOWPLUGINS: { shared: "return 'rev-a';" } }),
            "plugins/rev-a.json"
        );
        const revB = processPluginData(
            activity,
            JSON.stringify({ FLOWPLUGINS: { shared: "return 'rev-b';" } }),
            "plugins/rev-b.json"
        );
        const [revScriptA, revScriptB] = pendingScripts;
        revScriptB.onerror({ type: "error" });
        revScriptA.onerror({ type: "error" });
        await expect(revB).rejects.toThrow("Failed to load plugin script");
        await expect(revA).rejects.toThrow("Failed to load plugin script");
        expect(activity.logo.evalFlowDict.shared).toBe(originalFlow);
        expect(revScriptA.parentNode).toBeNull();
        expect(revScriptB.parentNode).toBeNull();
        expect(Object.keys(window.__mb_plugin_registry)).toHaveLength(0);

        // Case 3: Newer load resolves first; older load completing later must not overwrite newer
        pendingScripts.length = 0;
        const loadOld = processPluginData(
            activity,
            JSON.stringify({ FLOWPLUGINS: { shared: "return 'older';" } }),
            "plugins/old.json"
        );
        const loadNew = processPluginData(
            activity,
            JSON.stringify({ FLOWPLUGINS: { shared: "return 'newer';" } }),
            "plugins/new.json"
        );
        const [oldScript, newScript] = pendingScripts;
        Function(await blobUrls.get(newScript.src).text())();
        newScript.onload();
        await loadNew;

        Function(await blobUrls.get(oldScript.src).text())();
        oldScript.onload();
        await loadOld;

        expect(typeof activity.logo.evalFlowDict.shared).toBe("function");
        expect(activity.logo.evalFlowDict.shared()).toBe("newer");
        expect(Object.keys(window.__mb_plugin_registry)).toHaveLength(0);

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

    it("loads all bundled plugins in plugins/ without errors", async () => {
        const fs = require("fs");
        const path = require("path");
        const pluginsDir = path.resolve(__dirname, "../../../plugins");
        const pluginFiles = fs
            .readdirSync(pluginsDir)
            .filter(file => file.endsWith(".json"))
            .sort();
        expect(pluginFiles.length).toBeGreaterThan(0);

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

        const debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        const originalGlobalActivity = global.globalActivity;
        const originalProtoBlock = global.ProtoBlock;
        const mockProtoBlock = class {
            constructor(name) {
                this.name = name;
                this.staticLabels = [];
                this.defaults = [];
                this.dockTypes = [];
            }

            adjustWidthToLabel() {}
            parameterBlock() {}
            zeroArgBlock() {}
            oneArgBlock() {}
            twoArgBlock() {}
            threeArgBlock() {}
            oneArgMathBlock() {}
            twoArgMathBlock() {}
            mediaBlock() {}
        };
        global.ProtoBlock = mockProtoBlock;

        try {
            for (const pluginFile of pluginFiles) {
                const activity = createActivity();
                activity.errorMsg = jest.fn();
                activity.textMsg = jest.fn();
                activity.stage = { addEventListener: jest.fn() };
                activity.palettes.dict = {};
                activity.palettes.add = jest.fn(name => {
                    activity.palettes.dict[name] = { name };
                });
                activity.logo.pluginVars = {};
                global.globalActivity = activity;

                const rawJson = fs.readFileSync(path.join(pluginsDir, pluginFile), "utf8");
                const parsed = JSON.parse(rawJson);

                const result = await processPluginData(activity, rawJson, `plugins/${pluginFile}`);

                expect(result).toEqual(parsed);
                expect(errorSpy).not.toHaveBeenCalled();

                for (const paletteName of Object.keys(parsed.PALETTEPLUGINS || {})) {
                    expect(global.PALETTEICONS[paletteName]).toBe(
                        parsed.PALETTEPLUGINS[paletteName]
                    );
                    expect(activity.palettes.dict[paletteName]).toBeDefined();
                }
                for (const flowName of Object.keys(parsed.FLOWPLUGINS || {})) {
                    expect(typeof activity.logo.evalFlowDict[flowName]).toBe("function");
                }
                for (const argName of Object.keys(parsed.ARGPLUGINS || {})) {
                    expect(typeof activity.logo.evalArgDict[argName]).toBe("function");
                }
                for (const paramName of Object.keys(parsed.PARAMETERPLUGINS || {})) {
                    expect(typeof activity.logo.evalParameterDict[paramName]).toBe("function");
                }
                for (const blkName of Object.keys(parsed.BLOCKPLUGINS || {})) {
                    expect(activity.blocks.protoBlockDict[blkName]).toBeDefined();
                }
                for (const imgName of Object.keys(parsed.IMAGES || {})) {
                    expect(activity.pluginsImages[imgName]).toBe(parsed.IMAGES[imgName]);
                }
            }
        } finally {
            global.globalActivity = originalGlobalActivity;
            global.ProtoBlock = originalProtoBlock;
            errorSpy.mockRestore();
            debugSpy.mockRestore();
        }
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

describe("processPluginData - plugin vetting", () => {
    let processPluginData;
    let originalCreateObjectURL;
    let originalRevokeObjectURL;
    let originalBlob;
    let appendChildSpy;

    const mockScriptLoading = () => {
        const blobUrls = new Map();
        let blobUrlIndex = 0;
        URL.createObjectURL = jest.fn(blob => {
            const url = `blob:plugin-vetting-${blobUrlIndex}`;
            blobUrlIndex += 1;
            blobUrls.set(url, blob);
            return url;
        });
        URL.revokeObjectURL = jest.fn();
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
        return blobUrls;
    };

    beforeEach(() => {
        jest.useFakeTimers();
        jest.resetModules();
        document.head.innerHTML = "";

        global._ = msg => msg;
        global.confirm = jest.fn();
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
        delete global.confirm;
        jest.useRealTimers();
    });

    it.each([["plugins/test.json"], ["./plugins/test.json"], ["localStorage:plugins"]])(
        "does not ask for confirmation for vetted source %s",
        async source => {
            const activity = createActivity();
            const result = await processPluginData(
                activity,
                JSON.stringify({ IMAGES: { img1: "data:image/png;base64,abc" } }),
                source
            );

            expect(global.confirm).not.toHaveBeenCalled();
            expect(result).not.toBeNull();
            expect(activity.pluginsImages["img1"]).toBe("data:image/png;base64,abc");
        }
    );

    it("returns null without side effects when the user declines an unvetted plugin", async () => {
        global.confirm.mockReturnValue(false);
        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

        const activity = createActivity();
        const result = await processPluginData(
            activity,
            JSON.stringify({
                PALETTEPLUGINS: { evilpal: "<svg/>" },
                IMAGES: { img1: "data:image/png;base64,abc" }
            }),
            "https://example.com/plugin.json"
        );

        expect(global.confirm).toHaveBeenCalledTimes(1);
        expect(result).toBeNull();
        expect(activity.palettes.add).not.toHaveBeenCalled();
        expect(activity.pluginsImages["img1"]).toBeUndefined();
        expect(PALETTEICONS["evilpal"]).toBeUndefined();
        expect(warnSpy).toHaveBeenCalledWith(
            "User declined unvetted plugin execution:",
            "https://example.com/plugin.json"
        );

        warnSpy.mockRestore();
    });

    it("stores raw code in the eval dictionaries when the user confirms an unvetted plugin", async () => {
        global.confirm.mockReturnValue(true);

        const activity = createActivity();
        await processPluginData(
            activity,
            JSON.stringify({
                FLOWPLUGINS: { myFlow: "return receivedArg + 1;" },
                ARGPLUGINS: { myArg: "return 42;" },
                SETTERPLUGINS: { mySetter: "logo.setTurtle(turtle);" },
                PARAMETERPLUGINS: { myParam: "return blk;" },
                ONSTART: { myStart: "logo.runLogoCommands();" },
                ONSTOP: { myStop: "logo.onStopTurtle();" }
            }),
            "https://example.com/plugin.json"
        );

        expect(global.confirm).toHaveBeenCalledTimes(1);
        // Unvetted code is kept as strings, not pre-compiled into the blob registry.
        expect(activity.logo.evalFlowDict["myFlow"]).toBe("return receivedArg + 1;");
        expect(activity.logo.evalArgDict["myArg"]).toBe("return 42;");
        expect(activity.logo.evalSetterDict["mySetter"]).toBe("logo.setTurtle(turtle);");
        expect(activity.logo.evalParameterDict["myParam"]).toBe("return blk;");
        expect(activity.logo.evalOnStartList["myStart"]).toBe("logo.runLogoCommands();");
        expect(activity.logo.evalOnStopList["myStop"]).toBe("logo.onStopTurtle();");
    });

    it("compiles vetted plugin code into registry functions", async () => {
        mockScriptLoading();

        const activity = createActivity();
        await processPluginData(
            activity,
            JSON.stringify({
                FLOWPLUGINS: { myFlow: "return receivedArg + 1;" },
                ARGPLUGINS: { myArg: "return 42;" },
                ONSTART: { myStart: "logo.started = true;" },
                ONSTOP: { myStop: "logo.stopped = true;" }
            }),
            "plugins/test.json"
        );

        expect(global.confirm).not.toHaveBeenCalled();

        const flow = activity.logo.evalFlowDict["myFlow"];
        const arg = activity.logo.evalArgDict["myArg"];
        expect(typeof flow).toBe("function");
        expect(typeof arg).toBe("function");
        expect(flow(null, null, null, 1)).toBe(2);
        expect(arg()).toBe(42);

        // Registry entries are consumed once mapped back into the dictionaries.
        expect(Object.keys(window.__mb_plugin_registry)).toHaveLength(0);
    });

    it("compiles vetted setter and parameter plugins with their callback signatures", async () => {
        mockScriptLoading();

        const activity = createActivity();
        await processPluginData(
            activity,
            JSON.stringify({
                SETTERPLUGINS: {
                    mySetter: "logo.seen = [blk, value, turtle]; return value + 1;"
                },
                PARAMETERPLUGINS: {
                    myParam: "logo.seen = [turtle, blk]; return turtle + blk;"
                }
            }),
            "plugins/test.json"
        );

        const logo = {};
        const setter = activity.logo.evalSetterDict["mySetter"];
        const param = activity.logo.evalParameterDict["myParam"];
        expect(typeof setter).toBe("function");
        expect(typeof param).toBe("function");

        // Setter callbacks are invoked as (logo, turtle, blk, value).
        expect(setter(logo, "TURTLE", "BLK", 10)).toBe(11);
        expect(logo.seen).toEqual(["BLK", 10, "TURTLE"]);

        // Parameter callbacks are invoked as (logo, turtle, blk).
        expect(param(logo, 2, 3)).toBe(5);
        expect(logo.seen).toEqual([2, 3]);
    });

    it("declining an unvetted plugin executes no code and registers no eval entries", async () => {
        global.confirm.mockReturnValue(false);
        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
        const createUrlSpy = jest.fn();
        URL.createObjectURL = createUrlSpy;

        const activity = createActivity();
        const result = await processPluginData(
            activity,
            JSON.stringify({
                GLOBALS: "globalThis.declinedGlobalsRan = true;",
                BLOCKPLUGINS: { declinedBlock: "globalThis.declinedBlockRan = true;" },
                FLOWPLUGINS: { declinedFlow: "return 1;" },
                SETTERPLUGINS: { declinedSetter: "return value;" },
                PARAMETERPLUGINS: { declinedParam: "return blk;" }
            }),
            "https://example.com/plugin.json"
        );

        expect(global.confirm).toHaveBeenCalledTimes(1);
        expect(result).toBeNull();
        expect(createUrlSpy).not.toHaveBeenCalled();
        expect(globalThis.declinedGlobalsRan).toBeUndefined();
        expect(globalThis.declinedBlockRan).toBeUndefined();
        expect(activity.logo.evalFlowDict["declinedFlow"]).toBeUndefined();
        expect(activity.logo.evalSetterDict["declinedSetter"]).toBeUndefined();
        expect(activity.logo.evalParameterDict["declinedParam"]).toBeUndefined();
        expect(warnSpy).toHaveBeenCalledWith(
            "User declined unvetted plugin execution:",
            "https://example.com/plugin.json"
        );

        warnSpy.mockRestore();
    });

    it("runs ONSTART/ONSTOP registry functions with the logo object", async () => {
        mockScriptLoading();

        const activity = createActivity();
        await processPluginData(
            activity,
            JSON.stringify({
                ONSTART: { myStart: "logo.started = true;" },
                ONSTOP: { myStop: "logo.stopped = true;" }
            }),
            "plugins/test.json"
        );

        const logo = {};
        activity.logo.evalOnStartList["myStart"](logo);
        activity.logo.evalOnStopList["myStop"](logo);
        expect(logo.started).toBe(true);
        expect(logo.stopped).toBe(true);
    });
});

describe("processPluginData - palette registration", () => {
    let processPluginData;

    beforeEach(() => {
        jest.useFakeTimers();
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

    afterEach(() => {
        jest.useRealTimers();
    });

    it("registers a new palette with default colors", async () => {
        const activity = createActivity();
        await processPluginData(
            activity,
            JSON.stringify({ PALETTEPLUGINS: { mypal: "<svg/>" } }),
            "plugins/test.json"
        );

        expect(PALETTEICONS["mypal"]).toBe("<svg/>");
        expect(PALETTEFILLCOLORS["mypal"]).toBe("#ff0066");
        expect(PALETTESTROKECOLORS["mypal"]).toBe("#ef003e");
        expect(PALETTEHIGHLIGHTCOLORS["mypal"]).toBe("#ffb1b3");
        expect(HIGHLIGHTSTROKECOLORS["mypal"]).toBe("#404040");
        expect(platformColor.paletteColors["mypal"]).toEqual([
            "#ff0066",
            "#ef003e",
            "#ffb1b3",
            "#404040"
        ]);
        expect(activity.palettes.add).toHaveBeenCalledWith("mypal");
        expect(MULTIPALETTES[2]).toContain("mypal");
        expect(activity.palettes.makePalettes).toHaveBeenCalledWith(1);
        expect(activity.palettes.updatePalettes).toHaveBeenCalledWith("mypal");
    });

    it("uses custom palette colors when provided", async () => {
        const activity = createActivity();
        await processPluginData(
            activity,
            JSON.stringify({
                PALETTEPLUGINS: { mypal: "<svg/>" },
                PALETTEFILLCOLORS: { mypal: "#111111" },
                PALETTESTROKECOLORS: { mypal: "#222222" },
                PALETTEHIGHLIGHTCOLORS: { mypal: "#333333" },
                HIGHLIGHTSTROKECOLORS: { mypal: "#444444" }
            }),
            "plugins/test.json"
        );

        expect(platformColor.paletteColors["mypal"]).toEqual([
            "#111111",
            "#222222",
            "#333333",
            "#444444"
        ]);
    });

    it("does not re-add a palette that already exists", async () => {
        const activity = createActivity();
        activity.palettes.buttons = { mypal: {} };
        const debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});

        await processPluginData(
            activity,
            JSON.stringify({ PALETTEPLUGINS: { mypal: "<svg/>" } }),
            "plugins/test.json"
        );

        expect(activity.palettes.add).not.toHaveBeenCalled();
        expect(MULTIPALETTES[2]).not.toContain("mypal");
        expect(activity.palettes.makePalettes).not.toHaveBeenCalled();

        debugSpy.mockRestore();
    });

    it("schedules a palette refresh after loading", async () => {
        const activity = createActivity();
        await processPluginData(
            activity,
            JSON.stringify({ IMAGES: { img1: "data:image/png;base64,abc" } }),
            "plugins/test.json"
        );

        expect(activity.palettes.show).not.toHaveBeenCalled();
        jest.advanceTimersByTime(2000);
        expect(activity.palettes.show).toHaveBeenCalledTimes(1);
    });
});

describe("processPluginData - macros, images and setup code", () => {
    let processPluginData;
    let originalCreateObjectURL;
    let originalRevokeObjectURL;
    let originalBlob;
    let appendChildSpy;

    const mockScriptLoading = () => {
        const blobUrls = new Map();
        let blobUrlIndex = 0;
        URL.createObjectURL = jest.fn(blob => {
            const url = `blob:plugin-misc-${blobUrlIndex}`;
            blobUrlIndex += 1;
            blobUrls.set(url, blob);
            return url;
        });
        URL.revokeObjectURL = jest.fn();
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
        return blobUrls;
    };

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
        jest.useRealTimers();
    });

    it("parses valid macro JSON into pluginMacros", async () => {
        const activity = createActivity();
        await processPluginData(
            activity,
            JSON.stringify({ MACROPLUGINS: { mymacro: '[["note",{"x":0}]]' } }),
            "plugins/test.json"
        );

        expect(activity.palettes.pluginMacros["mymacro"]).toEqual([["note", { x: 0 }]]);
    });

    it("skips macros with invalid JSON without throwing", async () => {
        const debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});
        const activity = createActivity();

        await expect(
            processPluginData(
                activity,
                JSON.stringify({ MACROPLUGINS: { badmacro: "{oops" } }),
                "plugins/test.json"
            )
        ).resolves.not.toBeNull();

        expect(activity.palettes.pluginMacros["badmacro"]).toBeUndefined();
        debugSpy.mockRestore();
    });

    it("executes GLOBALS setup code", async () => {
        mockScriptLoading();

        const activity = createActivity();
        await processPluginData(
            activity,
            JSON.stringify({ GLOBALS: "globalThis.globalsRan = true;" }),
            "plugins/test.json"
        );

        expect(globalThis.globalsRan).toBe(true);
        delete globalThis.globalsRan;
    });

    it("skips setup code larger than 500000 characters", async () => {
        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
        const createUrlSpy = jest.fn();
        URL.createObjectURL = createUrlSpy;

        const activity = createActivity();
        await processPluginData(
            activity,
            JSON.stringify({ BLOCKPLUGINS: { bigBlock: "x".repeat(500001) } }),
            "plugins/test.json"
        );

        expect(warnSpy).toHaveBeenCalledWith("Plugin code too large:", "BLOCKPLUGINS:bigBlock");
        expect(createUrlSpy).not.toHaveBeenCalled();

        warnSpy.mockRestore();
    });

    it("executes setup code at the 500000-character limit", async () => {
        mockScriptLoading();

        const base = "globalThis.limitProbe = 1;";
        const padded = base + " ".repeat(500000 - base.length);

        const activity = createActivity();
        await processPluginData(
            activity,
            JSON.stringify({ BLOCKPLUGINS: { limitBlock: padded } }),
            "plugins/test.json"
        );

        expect(globalThis.limitProbe).toBe(1);
        delete globalThis.limitProbe;
    });

    it("rewrites Function('return this')() so CSP does not block the setup code", async () => {
        const blobUrls = mockScriptLoading();

        const activity = createActivity();
        await processPluginData(
            activity,
            JSON.stringify({
                BLOCKPLUGINS: {
                    myBlock: "globalThis.cspProbe = Function('return this')();"
                }
            }),
            "plugins/test.json"
        );

        // The generated setup Blob source must carry the rewritten probe, not the
        // CSP-blocked form - executing Function('return this')() would also return
        // window here, so the execution assertion alone cannot prove the rewrite.
        const blobSources = [];
        for (const blob of blobUrls.values()) {
            blobSources.push(await blob.text());
        }
        const combinedSource = blobSources.join("\n");
        expect(combinedSource).toContain("globalThis.cspProbe = window;");
        expect(combinedSource).not.toContain("Function('return this')()");

        expect(globalThis.cspProbe).toBe(window);
        delete globalThis.cspProbe;
    });
});

describe("processRawPluginData", () => {
    let processRawPluginData;

    beforeEach(() => {
        jest.useFakeTimers();
        jest.resetModules();
        global._ = msg => msg;
        global.PALETTEICONS = {};
        global.PALETTEFILLCOLORS = {};
        global.PALETTESTROKECOLORS = {};
        global.PALETTEHIGHLIGHTCOLORS = {};
        global.HIGHLIGHTSTROKECOLORS = {};
        global.MULTIPALETTES = [[], [], []];
        global.platformColor = { paletteColors: {} };
        ({ processRawPluginData } = require("../plugin-utils.js"));
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it("strips blank lines and comment lines before parsing", async () => {
        const activity = createActivity();
        const raw = [
            "",
            "// a plugin comment",
            "/*****************************************",
            "{",
            '  "IMAGES": { "img1": "data:image/png;base64,abc" }',
            "}"
        ].join("\n");

        const result = await processRawPluginData(activity, raw, "plugins/test.json");

        expect(result).not.toBeNull();
        expect(activity.pluginsImages["img1"]).toBe("data:image/png;base64,abc");
    });

    it("returns null when the cleaned data is not valid JSON", async () => {
        const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        const debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});

        const activity = createActivity();
        const result = await processRawPluginData(activity, "{invalid", "plugins/test.json");

        expect(result).toBeNull();

        errorSpy.mockRestore();
        debugSpy.mockRestore();
    });
});

describe("updatePluginObj and preparePluginExports", () => {
    let updatePluginObj;
    let preparePluginExports;

    const createPluginObjActivity = () => ({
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
    });

    beforeEach(() => {
        jest.resetModules();
        ({ updatePluginObj, preparePluginExports } = require("../plugin-utils.js"));
    });

    it("ignores a null plugin object", () => {
        const activity = createPluginObjActivity();
        expect(() => updatePluginObj(activity, null)).not.toThrow();
        expect(activity.pluginObjs["FLOWPLUGINS"]).toEqual({});
    });

    it("concatenates GLOBALS across plugins", () => {
        const activity = createPluginObjActivity();
        updatePluginObj(activity, { GLOBALS: "var a = 1;" });
        updatePluginObj(activity, { GLOBALS: "var b = 2;" });

        expect(activity.pluginObjs["GLOBALS"]).toBe("var a = 1;var b = 2;");
    });

    it("replaces IMAGES with the latest plugin images", () => {
        const activity = createPluginObjActivity();
        updatePluginObj(activity, { IMAGES: { old: "img-old" } });
        updatePluginObj(activity, { IMAGES: { fresh: "img-new" } });

        expect(activity.pluginObjs["IMAGES"]).toEqual({ fresh: "img-new" });
    });

    it("preparePluginExports merges and JSON-encodes the plugin objects", () => {
        const activity = createPluginObjActivity();
        const exported = preparePluginExports(activity, {
            FLOWPLUGINS: { myFlow: "return 1;" },
            ONLOAD: { myLoad: "init();" }
        });

        const parsed = JSON.parse(exported);
        expect(parsed["FLOWPLUGINS"]["myFlow"]).toBe("return 1;");
        expect(parsed["ONLOAD"]["myLoad"]).toBe("init();");
    });
});

describe("updatePluginObj - non-object guards and IMAGES filtering", () => {
    let updatePluginObj;

    beforeEach(() => {
        jest.resetModules();
        ({ updatePluginObj } = require("../plugin-utils.js"));
    });

    it("ignores non-object obj values and non-object sections without throwing", () => {
        const activity = {
            pluginObjs: {
                PALETTEPLUGINS: { existing: "icon" },
                IMAGES: { existingImg: "data:existing" }
            }
        };

        for (const badObj of [null, undefined, true, 42, "string", []]) {
            expect(() => updatePluginObj(activity, badObj)).not.toThrow();
        }

        expect(() =>
            updatePluginObj(activity, {
                PALETTEPLUGINS: null,
                PALETTEFILLCOLORS: "bad",
                IMAGES: null,
                FLOWPLUGINS: 123,
                ARGPLUGINS: [],
                GLOBALS: 999
            })
        ).not.toThrow();

        expect(activity.pluginObjs.PALETTEPLUGINS.existing).toBe("icon");
        expect(activity.pluginObjs.IMAGES.existingImg).toBe("data:existing");
        expect(activity.pluginObjs.GLOBALS).toBeUndefined();
    });

    it("replaces IMAGES with a fresh safe object and filters unsafe keys", () => {
        const activity = {
            pluginObjs: {
                IMAGES: { staleImg: "data:stale" }
            }
        };
        const maliciousImages = JSON.parse(
            '{"IMAGES": {"__proto__": {"polluted": true}, "constructor": "bad", "newImg": "data:new"}}'
        );

        updatePluginObj(activity, maliciousImages);

        expect(Object.prototype.polluted).toBeUndefined();
        expect(Object.prototype.hasOwnProperty.call(activity.pluginObjs.IMAGES, "__proto__")).toBe(
            false
        );
        expect(
            Object.prototype.hasOwnProperty.call(activity.pluginObjs.IMAGES, "constructor")
        ).toBe(false);
        expect(activity.pluginObjs.IMAGES).toEqual({ newImg: "data:new" });
    });
});

describe("processPluginData - malformed non-object inputs and source escaping", () => {
    let processPluginData;
    let originalConfirm;

    beforeEach(() => {
        jest.useFakeTimers();
        jest.resetModules();
        global._ = msg => msg;
        global.PALETTEICONS = {};
        global.PALETTEFILLCOLORS = {};
        global.PALETTESTROKECOLORS = {};
        global.PALETTEHIGHLIGHTCOLORS = {};
        global.HIGHLIGHTSTROKECOLORS = {};
        global.MULTIPALETTES = [[], [], []];
        global.platformColor = { paletteColors: {} };
        originalConfirm = global.confirm;
        global.confirm = jest.fn(() => false);
        ({ processPluginData } = require("../plugin-utils.js"));
    });

    afterEach(() => {
        global.confirm = originalConfirm;
        jest.useRealTimers();
    });

    it.each(["null", "42", "true", '"hello"', "[]"])(
        "returns null instead of throwing TypeError when JSON parses to %s",
        async rawJson => {
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            const res = await processPluginData(createActivity(), rawJson, "plugins/test.json");
            expect(res).toBeNull();
            expect(errorSpy).toHaveBeenCalled();
            errorSpy.mockRestore();
        }
    );

    it("skips null or non-object plugin sections without throwing", async () => {
        const activity = createActivity();
        const data = JSON.stringify({
            PALETTEPLUGINS: null,
            IMAGES: null,
            FLOWPLUGINS: null,
            ARGPLUGINS: "bad",
            MACROPLUGINS: 42,
            SETTERPLUGINS: [],
            BLOCKPLUGINS: null,
            PARAMETERPLUGINS: null,
            ONLOAD: null,
            ONSTART: null,
            ONSTOP: null
        });

        const res = await processPluginData(activity, data, "plugins/test.json");
        expect(res).toEqual(JSON.parse(data));
    });

    it("falls back to default palette colors when color sections are non-objects", async () => {
        const debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});
        const activity = createActivity();
        const data = JSON.stringify({
            PALETTEPLUGINS: { customPal: "icon.svg" },
            PALETTEFILLCOLORS: null,
            PALETTESTROKECOLORS: "bad",
            PALETTEHIGHLIGHTCOLORS: 123,
            HIGHLIGHTSTROKECOLORS: []
        });

        await processPluginData(activity, data, "plugins/test.json");

        expect(global.PALETTEICONS.customPal).toBe("icon.svg");
        expect(global.PALETTEFILLCOLORS.customPal).toBe("#ff0066");
        expect(global.PALETTESTROKECOLORS.customPal).toBe("#ef003e");
        expect(global.PALETTEHIGHLIGHTCOLORS.customPal).toBe("#ffb1b3");
        expect(global.HIGHLIGHTSTROKECOLORS.customPal).toBe("#404040");
        debugSpy.mockRestore();
    });

    it("preserves $ replacement tokens literally in unvetted source warning", async () => {
        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
        const source = "https://example.com/$&$1/$$/plugin.json";

        await processPluginData(createActivity(), "{}", source);

        expect(global.confirm).toHaveBeenCalledTimes(1);
        expect(global.confirm.mock.calls[0][0]).toContain(`Source: ${source}`);
        warnSpy.mockRestore();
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

describe("bundled Nutrition plugin parameters", () => {
    const fs = require("fs");
    const path = require("path");
    const nutritionJson = fs.readFileSync(
        path.resolve(__dirname, "../../../plugins/nutrition.json"),
        "utf8"
    );

    let processPluginData;
    let updatePluginObj;
    let PluginController;
    let activity;
    let originalCreateObjectURL;
    let originalRevokeObjectURL;
    let originalBlob;
    let originalGlobalActivity;
    let originalProtoBlock;
    let appendChildSpy;
    let debugSpy;

    beforeEach(async () => {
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
        global.NOINPUTERRORMSG = "Missing argument.";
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

        // ProtoBlock.parameterBlock() marks the blocks whose labels updateParameterBlock refreshes.
        originalProtoBlock = global.ProtoBlock;
        global.ProtoBlock = class {
            constructor(name) {
                this.name = name;
                this.staticLabels = [];
                this.dockTypes = [];
            }

            adjustWidthToLabel() {}
            parameterBlock() {
                this.parameter = true;
            }
            zeroArgBlock() {}
            oneArgBlock() {}
            oneArgMathBlock() {}
            mediaBlock() {}
        };
        debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});

        ({ processPluginData, updatePluginObj } = require("../plugin-utils.js"));
        ({ PluginController } = require("../../activity/plugin-controller.js"));

        activity = createActivity();
        activity.blocks.blockList = [];
        activity.errorMsg = jest.fn();
        activity.textMsg = jest.fn();
        activity.stage = { addEventListener: jest.fn() };
        activity.palettes.dict = {};
        activity.palettes.add = jest.fn(name => {
            activity.palettes.dict[name] = { name };
        });
        activity.logo.pluginVars = {};
        // The plugin's flow, arg and parameter code reads globalActivity.
        originalGlobalActivity = global.globalActivity;
        global.globalActivity = activity;

        await processPluginData(activity, nutritionJson, "plugins/nutrition.json");
    });

    afterEach(() => {
        appendChildSpy.mockRestore();
        debugSpy.mockRestore();
        URL.createObjectURL = originalCreateObjectURL;
        URL.revokeObjectURL = originalRevokeObjectURL;
        global.Blob = originalBlob;
        global.ProtoBlock = originalProtoBlock;
        global.globalActivity = originalGlobalActivity;
        document.head.innerHTML = "";
        delete window.__mb_plugin_registry;
        jest.useRealTimers();
    });

    const parameterBlockNames = () =>
        Object.values(activity.blocks.protoBlockDict)
            .filter(protoblock => protoblock.parameter)
            .map(protoblock => protoblock.name);

    // As Blocks.updateParameterBlock calls it through Logo.safePluginExecute:
    // code(logo, turtle, blk, name).
    const parameterValue = name => activity.logo.evalParameterDict[name](activity.logo, 0, 0, name);

    // As Logo evaluates an arg plugin: the code stores its result on the block.
    const argValue = name => {
        activity.blocks.blockList = [{ name, value: null }];
        activity.logo.evalArgDict[name](activity.logo, 0, 0);
        return activity.blocks.blockList[0].value;
    };

    const eat = food => {
        activity.blocks.blockList = [{ name: "eat", connections: [null, 1, null] }, { name: food }];
        activity.logo.evalFlowDict.eat(activity.logo, 0, 0);
    };

    const getBlockNames = [
        "get_calories",
        "get_protein",
        "get_carbohydrates",
        "get_fiber",
        "get_fat",
        "get_name"
    ];

    // Starts from the value of an earlier run, which must not be reported again.
    const getValue = (name, food) => {
        activity.blocks.blockList = [
            { name, value: 72, connections: [null, food ? 1 : null] },
            { name: food }
        ];
        activity.logo.evalArgDict[name](activity.logo, 0, 0);
        return activity.blocks.blockList[0].value;
    };

    it("reads each value of the connected food", () => {
        expect(getBlockNames.map(name => getValue(name, "bread"))).toEqual([
            69,
            4,
            12,
            2,
            1,
            "bread"
        ]);
        expect(activity.errorMsg).not.toHaveBeenCalled();
    });

    it.each(getBlockNames)("reports a missing argument when %s has no food", name => {
        expect(getValue(name, null)).toBe(0);
        expect(activity.errorMsg).toHaveBeenCalledWith("Missing argument.", 0);
    });

    const getNutrientNames = getBlockNames.filter(name => name !== "get_name");

    it.each(getNutrientNames)("reports a missing argument when %s has a non-food block", name => {
        expect(getValue(name, "camera")).toBe(0);
        expect(activity.errorMsg).toHaveBeenCalledWith("Missing argument.", 0);
    });

    it("reports a missing argument when get_name points to a missing block", () => {
        activity.blocks.blockList = [{ name: "get_name", value: 72, connections: [null, 5] }];
        activity.logo.evalArgDict["get_name"](activity.logo, 0, 0);
        expect(activity.blocks.blockList[0].value).toBe(0);
        expect(activity.errorMsg).toHaveBeenCalledWith("Missing argument.", 0);
    });

    it.each(getNutrientNames)("reads 0 from water without an error for %s", name => {
        expect(getValue(name, "water")).toBe(0);
        expect(activity.errorMsg).not.toHaveBeenCalled();
    });

    it("registers a parameter function under the name of each parameter block", () => {
        const names = parameterBlockNames();
        expect(names).toEqual(
            expect.arrayContaining(["calories", "protein", "carbohydrates", "fiber", "fat"])
        );

        // Blocks.updateParameterBlock only refreshes a label when the block's name is a key.
        expect(Object.keys(activity.logo.evalParameterDict).sort()).toEqual([...names].sort());
        for (const name of names) {
            expect(typeof activity.logo.evalParameterDict[name]).toBe("function");
        }
    });

    // banana [105, 1, 27, 3, 0] + bread [69, 4, 12, 2, 1]
    it("reports the calories eaten so far under the calories block name", () => {
        eat("banana");
        eat("bread");

        expect(activity.logo.evalParameterDict).toHaveProperty("calories");
        expect(parameterValue("calories")).toBe(174);
        expect(parameterValue("calories")).toBe(argValue("calories"));
    });

    it("reports the carbohydrates eaten so far from the plugin's carbohydrate total", () => {
        eat("banana");
        eat("bread");

        expect(parameterValue("carbohydrates")).toBe(39);
        expect(parameterValue("carbohydrates")).toBe(argValue("carbohydrates"));
    });

    it("reports the same value as the matching arg block for every parameter block", () => {
        eat("banana");
        eat("bread");

        for (const name of parameterBlockNames()) {
            expect(parameterValue(name)).toBe(argValue(name));
        }
    });

    it("shows each total on its block label through Blocks.updateParameterBlock", () => {
        const originalBlockScale = global.DEFAULTBLOCKSCALE;
        const originalDragController = global.setupBlockDragController;
        global.DEFAULTBLOCKSCALE = 1;
        global.setupBlockDragController = () => {};

        try {
            const Blocks = require("../../blocks.js");
            const { Logo } = require("../../logo.js");
            activity.logo.safePluginExecute = Logo.prototype.safePluginExecute;
            const blocks = new Blocks({
                storage: {},
                trashcan: {},
                turtles: {},
                boundary: {},
                macroDict: {},
                palettes: activity.palettes,
                logo: activity.logo,
                blocksContainer: { addChild() {}, removeChild() {}, children: [] },
                canvas: {},
                refreshCanvas() {},
                errorMsg() {},
                setSelectionMode() {},
                stopLoadAnimation() {},
                setHomeContainers() {},
                tick() {}
            });

            eat("banana");
            eat("bread");

            const names = parameterBlockNames();
            blocks.blockList = names.map(name => ({
                name,
                protoblock: activity.blocks.protoBlockDict[name],
                text: { text: "" },
                container: { updateCache: jest.fn() }
            }));
            const label = name => blocks.blockList[names.indexOf(name)].text.text;

            names.forEach((name, blk) => {
                expect(blocks.updateParameterBlock(activity.logo, 0, blk)).toBe(true);
            });
            expect(label("calories")).toBe("174");
            expect(label("carbohydrates")).toBe("39");
            for (const name of names) {
                expect(label(name)).toBe(String(argValue(name)));
            }
        } finally {
            global.DEFAULTBLOCKSCALE = originalBlockScale;
            global.setupBlockDragController = originalDragController;
        }
    });

    it("reports 0 rather than an empty label before eating and after digesting", () => {
        for (const name of parameterBlockNames()) {
            expect(parameterValue(name)).toBe(0);
        }

        eat("cake");
        activity.blocks.blockList = [{ name: "digest", connections: [null, null] }];
        activity.logo.evalFlowDict.digest(activity.logo, 0, 0);

        for (const name of parameterBlockNames()) {
            expect(parameterValue(name)).toBe(0);
        }
    });

    it("removes every parameter entry when the eatme palette is deleted", () => {
        const controller = new PluginController(activity);
        controller.initializePluginState();
        updatePluginObj(activity, JSON.parse(nutritionJson));
        const protoList = Object.values(activity.blocks.protoBlockDict).filter(
            protoblock => protoblock.palette === activity.palettes.dict.eatme
        );

        controller.deletePluginFromSession("eatme", protoList);

        expect(activity.pluginObjs.PARAMETERPLUGINS).toEqual({});
    });
});
