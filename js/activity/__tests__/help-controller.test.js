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

if (typeof global._ !== "function") {
    global._ = s => s;
}

global.lazyLoad = jest.fn(() => Promise.resolve());
global.ensureJSEditorLibs = jest.fn(() => Promise.resolve());
global.getMacroExpansion = jest.fn(() => []);
global.debugLog = jest.fn();

class HelpWidgetMock {
    constructor(activity, showWelcome) {
        HelpWidgetMock.instances.push({ activity, showWelcome });
    }
}
HelpWidgetMock.instances = [];
global.HelpWidget = HelpWidgetMock;

class StatsWindowMock {
    constructor(activity) {
        this.activity = activity;
        this.isOpen = true;
        StatsWindowMock.instances.push(this);
    }
}
StatsWindowMock.instances = [];
global.StatsWindow = StatsWindowMock;

class ProjectCheckerWindowMock {
    constructor(activity) {
        this.activity = activity;
        this.isOpen = true;
        ProjectCheckerWindowMock.instances.push(this);
    }
}
ProjectCheckerWindowMock.instances = [];
global.ProjectCheckerWindow = ProjectCheckerWindowMock;

class JSEditorMock {
    constructor(activity) {
        JSEditorMock.instances.push(activity);
    }
}
JSEditorMock.instances = [];
global.JSEditor = JSEditorMock;

class CallGraphWidgetMock {
    constructor(activity) {
        this.activity = activity;
        this.isOpen = true;
        this.refresh = jest.fn();
        CallGraphWidgetMock.instances.push(this);
    }
}
CallGraphWidgetMock.instances = [];
global.CallGraphWidget = CallGraphWidgetMock;

const { setupHelpController, HelpController } = require("../help-controller.js");

/**
 * Builds a minimal activity mock with the dependencies HelpController touches.
 */
function makeActivity() {
    return {
        blocks: {
            protoBlockDict: {
                note: { helpString: ["a", "b", "c"] },
                empty: { helpString: "" }
            },
            loadNewBlocks: jest.fn(),
            moveBlock: jest.fn()
        },
        palettes: {
            getProtoNameAndPalette: jest.fn(() => ["proto", "paletteName", "note"]),
            dict: {
                paletteName: {
                    makeBlockFromSearch: jest.fn((protoblk, protoName, cb) => cb("newBlockId"))
                }
            }
        },
        save: {
            download: jest.fn()
        },
        sendAllToTrash: jest.fn(),
        printBlockSVG: jest.fn(() => "<svg></svg>")
    };
}

beforeEach(() => {
    jest.useFakeTimers();
    HelpWidgetMock.instances = [];
    StatsWindowMock.instances = [];
    ProjectCheckerWindowMock.instances = [];
    JSEditorMock.instances = [];
    CallGraphWidgetMock.instances = [];
    window.widgetWindows = {
        openWindows: {},
        isOpen: jest.fn(() => false),
        clear: jest.fn(),
        windowFor: jest.fn(() => ({
            clear: jest.fn(),
            show: jest.fn(),
            getWidgetBody: jest.fn(() => document.createElement("div")),
            sendToCenter: jest.fn()
        }))
    };
    global.requestAnimationFrame = jest.fn(cb => cb());
});

afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
});

describe("setupHelpController", () => {
    test("attaches a HelpController instance to the activity", () => {
        const activity = makeActivity();
        const controller = setupHelpController(activity);

        expect(controller).toBeInstanceOf(HelpController);
        expect(activity.helpController).toBe(controller);
        expect(activity.helpController.activity).toBe(activity);
    });

    test("installs delegation methods on the activity", () => {
        const activity = makeActivity();
        setupHelpController(activity);

        expect(typeof activity.showHelp).toBe("function");
        expect(typeof activity.showAboutPage).toBe("function");
        expect(typeof activity.showKeyboardShortcuts).toBe("function");
        expect(typeof activity.toggleJSWindow).toBe("function");
        expect(typeof activity.doAnalytics).toBe("function");
        expect(typeof activity.showCodeMap).toBe("function");
        expect(typeof activity.showProjectChecker).toBe("function");
        expect(typeof activity._saveHelpBlocks).toBe("function");
    });

    test("delegation methods forward to the controller's public API", async () => {
        const activity = makeActivity();
        setupHelpController(activity);
        const controller = activity.helpController;

        jest.spyOn(controller, "showHelp").mockResolvedValue();
        jest.spyOn(controller, "showAboutPage").mockResolvedValue();
        jest.spyOn(controller, "showKeyboardShortcuts").mockReturnValue();
        jest.spyOn(controller, "toggleJSEditor").mockResolvedValue();
        jest.spyOn(controller, "showStats").mockResolvedValue();
        jest.spyOn(controller, "showCodeMap").mockResolvedValue();
        jest.spyOn(controller, "showProjectChecker").mockResolvedValue();
        jest.spyOn(controller, "saveHelpBlocks").mockReturnValue();

        await activity.showHelp();
        await activity.showAboutPage();
        activity.showKeyboardShortcuts();
        await activity.toggleJSWindow();
        await activity.doAnalytics();
        await activity.showCodeMap();
        await activity.showProjectChecker();
        activity._saveHelpBlocks();

        expect(controller.showHelp).toHaveBeenCalledTimes(1);
        expect(controller.showAboutPage).toHaveBeenCalledTimes(1);
        expect(controller.showKeyboardShortcuts).toHaveBeenCalledTimes(1);
        expect(controller.toggleJSEditor).toHaveBeenCalledTimes(1);
        expect(controller.showStats).toHaveBeenCalledTimes(1);
        expect(controller.showCodeMap).toHaveBeenCalledTimes(1);
        expect(controller.showProjectChecker).toHaveBeenCalledTimes(1);
        expect(controller.saveHelpBlocks).toHaveBeenCalledTimes(1);
    });
});

describe("HelpController.showHelp", () => {
    test("clears an open keyboard-shortcuts widget and creates a help widget", async () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);
        window.widgetWindows.isOpen.mockImplementation(name => name === "keyboard-shortcuts");

        await controller.showHelp();

        expect(window.widgetWindows.clear).toHaveBeenCalledWith("keyboard-shortcuts");
        expect(global.lazyLoad).toHaveBeenCalledWith("widgets/help");
        expect(HelpWidgetMock.instances).toHaveLength(1);
        expect(HelpWidgetMock.instances[0]).toEqual({ activity, showWelcome: false });
    });

    test("does not clear anything when keyboard-shortcuts widget is not open", async () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);

        await controller.showHelp();

        expect(window.widgetWindows.clear).not.toHaveBeenCalled();
        expect(HelpWidgetMock.instances).toHaveLength(1);
    });
});

describe("HelpController.showAboutPage", () => {
    test("creates a help widget without touching other widgets", async () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);

        await controller.showAboutPage();

        expect(window.widgetWindows.clear).not.toHaveBeenCalled();
        expect(global.lazyLoad).toHaveBeenCalledWith("widgets/help");
        expect(HelpWidgetMock.instances).toHaveLength(1);
        expect(HelpWidgetMock.instances[0]).toEqual({ activity, showWelcome: false });
    });
});

describe("HelpController.showKeyboardShortcuts", () => {
    test("clears an open help widget before showing the shortcuts dialog", () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);
        window.widgetWindows.isOpen.mockImplementation(name => name === "help");

        controller.showKeyboardShortcuts();

        expect(window.widgetWindows.clear).toHaveBeenCalledWith("help");
        expect(window.widgetWindows.windowFor).toHaveBeenCalledWith(
            activity,
            "Keyboard shortcuts",
            "keyboard-shortcuts",
            true
        );
    });

    test("builds the keyboard shortcut dialog DOM with sections in order", () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);
        const widgetBody = document.createElement("div");
        window.widgetWindows.windowFor.mockReturnValue({
            clear: jest.fn(),
            show: jest.fn(),
            getWidgetBody: jest.fn(() => widgetBody),
            sendToCenter: jest.fn()
        });

        controller.showKeyboardShortcuts();

        const sectionTitles = Array.from(
            widgetBody.querySelectorAll(".keyboard-shortcuts-section-title")
        ).map(el => el.textContent);

        expect(sectionTitles).toEqual([
            "Workspace",
            "Editing",
            "Navigation",
            "Toolbar",
            "Widget Windows",
            "Help and Pitch Slider"
        ]);

        const firstRowAction = widgetBody.querySelector(".keyboard-shortcuts-action");
        expect(firstRowAction.textContent).toBe("Play project");

        const firstRowKey = widgetBody.querySelector(".keyboard-shortcuts-key");
        expect(firstRowKey.textContent).toBe("Windows/Linux: Alt + R\nMac: Option + R");
    });

    describe("with a real WidgetWindow", () => {
        let realWidgetWindows;
        let originalDocById;
        let originalMakeKeyboardAccessible;
        let originalWidgetWindows;
        let createdFloatingWindows = false;
        let createdCanvas = false;

        beforeAll(() => {
            originalDocById = global.docById;
            originalMakeKeyboardAccessible = global.makeKeyboardAccessible;
            originalWidgetWindows = window.widgetWindows;

            global.makeKeyboardAccessible =
                require("../../utils/dom-helpers").makeKeyboardAccessible;
            global.docById = id => document.getElementById(id);

            if (!document.getElementById("floatingWindows")) {
                const floatingWindows = document.createElement("div");
                floatingWindows.id = "floatingWindows";
                document.body.appendChild(floatingWindows);
                createdFloatingWindows = true;
            }

            if (!document.getElementById("myCanvas")) {
                const canvas = document.createElement("canvas");
                canvas.id = "myCanvas";
                document.body.appendChild(canvas);
                createdCanvas = true;
            }

            require("../../widgets/widgetWindows.js");
            realWidgetWindows = window.widgetWindows;
        });

        afterAll(() => {
            if (originalDocById === undefined) {
                delete global.docById;
            } else {
                global.docById = originalDocById;
            }

            if (originalMakeKeyboardAccessible === undefined) {
                delete global.makeKeyboardAccessible;
            } else {
                global.makeKeyboardAccessible = originalMakeKeyboardAccessible;
            }

            window.widgetWindows = originalWidgetWindows;

            if (createdFloatingWindows) {
                document.getElementById("floatingWindows")?.remove();
            }
            if (createdCanvas) {
                document.getElementById("myCanvas")?.remove();
            }
        });

        beforeEach(() => {
            window.widgetWindows = realWidgetWindows;
            window.widgetWindows.openWindows = {};
            window.widgetWindows._posCache = {};
            window.widgetWindows.draggingWindow = null;
            document.getElementById("floatingWindows").replaceChildren();
        });

        test("wheel over the shortcuts panel is not consumed by the widget body", () => {
            const activity = makeActivity();
            const controller = new HelpController(activity);

            controller.showKeyboardShortcuts();

            const win = window.widgetWindows.openWindows["keyboard-shortcuts"];
            const widgetBody = win.getWidgetBody();
            const panel = widgetBody.querySelector(".keyboard-shortcuts-panel");
            const row = panel.querySelector(".keyboard-shortcuts-row");

            widgetBody.scrollTop = 0;

            const wheelEvent = new window.WheelEvent("wheel", {
                deltaY: 40,
                deltaX: 0,
                bubbles: true,
                cancelable: true
            });
            row.dispatchEvent(wheelEvent);

            expect(wheelEvent.defaultPrevented).toBe(false);
            expect(widgetBody.scrollTop).toBe(0);

            const mouseDown = new window.MouseEvent("mousedown", {
                bubbles: true,
                cancelable: true
            });
            const mouseMove = new window.MouseEvent("mousemove", {
                bubbles: true,
                cancelable: true
            });
            panel.dispatchEvent(mouseDown);
            panel.dispatchEvent(mouseMove);

            expect(mouseDown.defaultPrevented).toBe(false);
            expect(mouseMove.defaultPrevented).toBe(false);
        });

        test("lets responsive CSS size the shortcuts frame and body", () => {
            const activity = makeActivity();
            const controller = new HelpController(activity);

            controller.showKeyboardShortcuts();

            const win = window.widgetWindows.openWindows["keyboard-shortcuts"];
            const widgetBody = win.getWidgetBody();

            expect(win.getWidgetFrame().classList.contains("keyboard-shortcuts-frame")).toBe(true);
            expect(widgetBody.classList.contains("keyboard-shortcuts-widget")).toBe(true);
            expect(widgetBody.style.height).toBe("");
            expect(widgetBody.style.width).toBe("");
            expect(widgetBody.style.maxWidth).toBe("");
            expect(widgetBody.style.overflow).toBe("hidden");
        });

        test("keeps shortcuts scrollable with consistent titlebar styling on small viewports", () => {
            const fs = require("fs");
            const path = require("path");
            const themesCss = fs.readFileSync(
                path.join(__dirname, "..", "..", "..", "css", "themes.css"),
                "utf8"
            );
            const windowsCss = fs.readFileSync(
                path.join(__dirname, "..", "..", "..", "dist", "css", "windows.css"),
                "utf8"
            );
            const mediaBlocks = [
                ...themesCss.matchAll(/@media\s*\(max-width:\s*600px\)\s*\{([\s\S]*?)\n\}/g)
            ];
            const smallViewport = mediaBlocks.find(block =>
                block[1].includes("keyboard-shortcuts-frame")
            );

            expect(smallViewport).toBeDefined();
            const css = smallViewport[1];

            expect(css).toMatch(
                /\.windowFrame\.keyboard-shortcuts-frame[^{]*\{[^}]*min-width:\s*0\s*!important/
            );
            expect(css).toMatch(
                /\.windowFrame\.keyboard-shortcuts-frame:not\([^)]*\[style\*="display:\s*none"\][^)]*\)[^{]*\{[^}]*display:\s*flex\s*!important/
            );
            expect(css).toMatch(
                /\.windowFrame\.keyboard-shortcuts-frame[^{]*\{[^}]*(?<![-\w])height:\s*calc\(100vh - var\(--toolbar-total-height, 64px\)\)/
            );

            const mobileMedia = [
                ...windowsCss.matchAll(/@media\s*\(max-width:\s*\d+px\)\s*\{([\s\S]*?)\n\}/g)
            ];
            expect(mobileMedia.length).toBeGreaterThan(0);
            for (const block of mobileMedia) {
                expect(block[1]).not.toMatch(
                    /#floatingWindows\s*>\s*\.windowFrame\s*>\s*\.wfTopBar/
                );
            }
        });

        test("removes panel wheel listeners and discards the window DOM on close", () => {
            const activity = makeActivity();
            const controller = new HelpController(activity);

            controller.showKeyboardShortcuts();

            const win = window.widgetWindows.openWindows["keyboard-shortcuts"];
            const panel = win.getWidgetBody().querySelector(".keyboard-shortcuts-panel");
            const removeSpy = jest.spyOn(panel, "removeEventListener");

            win.onclose();

            expect(removeSpy).toHaveBeenCalledWith("wheel", expect.any(Function));
            expect(removeSpy).toHaveBeenCalledWith("DOMMouseScroll", expect.any(Function));
            expect(document.body.contains(panel)).toBe(false);
            expect(document.getElementById("floatingWindows").contains(win._frame)).toBe(false);
        });
    });
});

describe("HelpController.toggleJSEditor", () => {
    test("lazy-loads the JS editor bundle and creates a JSEditor", async () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);

        await controller.toggleJSEditor();

        expect(global.lazyLoad).toHaveBeenCalledWith(
            expect.arrayContaining(["widgets/jseditor", "activity/js-export/export"])
        );
        expect(JSEditorMock.instances).toEqual([activity]);
    });

    test("does not create the JSEditor if loader is missing and globals are absent", async () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);
        const originalLoader = global.ensureJSEditorLibs;
        delete global.ensureJSEditorLibs;
        delete window.acorn;
        delete window.astring;
        delete window.CodeJar;

        try {
            await expect(controller.toggleJSEditor()).rejects.toThrow(
                "JavaScript Editor libraries are unavailable."
            );
            expect(JSEditorMock.instances).toEqual([]);
        } finally {
            global.ensureJSEditorLibs = originalLoader;
        }
    });

    test("does not recreate the JSEditor if already open", async () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);
        window.widgetWindows.isOpen.mockImplementation(name => name === "JavaScript Editor");

        await controller.toggleJSEditor();

        expect(global.lazyLoad).not.toHaveBeenCalled();
        expect(JSEditorMock.instances).toEqual([]);
    });
});

describe("HelpController.showStats", () => {
    test("lazy-loads statistics and creates a StatsWindow when none is open", async () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);

        await controller.showStats();

        expect(global.lazyLoad).toHaveBeenCalledWith("widgets/statistics");
        expect(activity.statsWindow).toBeInstanceOf(StatsWindowMock);
    });

    test("does not recreate a StatsWindow that is already open", async () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);
        const existing = { isOpen: true };
        activity.statsWindow = existing;

        await controller.showStats();

        expect(global.lazyLoad).not.toHaveBeenCalled();
        expect(activity.statsWindow).toBe(existing);
    });
});

describe("HelpController.showCodeMap", () => {
    test("lazy-loads Code Map bundle and creates a CallGraphWidget when none is open", async () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);

        await controller.showCodeMap();

        expect(global.lazyLoad).toHaveBeenCalledWith([
            "widgets/CallGraphAnalyzer",
            "widgets/CallGraphLayout",
            "widgets/CallGraphWidget"
        ]);
        expect(activity.codeMapWidget).toBeInstanceOf(CallGraphWidgetMock);
    });

    test("refreshes and focuses existing CallGraphWidget when already open", async () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);
        const existing = {
            isOpen: true,
            refresh: jest.fn(),
            widgetWindow: { show: jest.fn(), takeFocus: jest.fn() }
        };
        activity.codeMapWidget = existing;

        const returned = await controller.showCodeMap();

        expect(global.lazyLoad).not.toHaveBeenCalled();
        expect(existing.refresh).toHaveBeenCalledTimes(1);
        expect(existing.widgetWindow.show).toHaveBeenCalledTimes(1);
        expect(existing.widgetWindow.takeFocus).toHaveBeenCalledTimes(1);
        expect(returned).toBe(existing);
    });

    test("deduplicates concurrent showCodeMap calls while lazy-loading", async () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);
        let resolveLoad;
        global.lazyLoad.mockImplementationOnce(
            () =>
                new Promise(resolve => {
                    resolveLoad = resolve;
                })
        );

        const p1 = controller.showCodeMap();
        const p2 = controller.showCodeMap();

        expect(global.lazyLoad).toHaveBeenCalledTimes(1);
        resolveLoad();
        const [w1, w2] = await Promise.all([p1, p2]);

        expect(w1).toBe(activity.codeMapWidget);
        expect(w2).toBe(w1);
        expect(controller._codeMapLoadPromise).toBeNull();
    });

    test("recovers from lazyLoad failure and deduplicates concurrent failures without unhandled rejections", async () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);
        let rejectLoad;
        global.lazyLoad.mockImplementationOnce(
            () =>
                new Promise((_resolve, reject) => {
                    rejectLoad = reject;
                })
        );

        const p1 = controller.showCodeMap();
        const p2 = controller.showCodeMap();
        expect(global.lazyLoad).toHaveBeenCalledTimes(1);

        rejectLoad(new Error("network error"));
        const [failed1, failed2] = await Promise.all([p1, p2]);
        expect(failed1).toBeNull();
        expect(failed2).toBeNull();
        expect(controller._codeMapLoadPromise).toBeNull();
        expect(global.debugLog).toHaveBeenCalledWith("Failed to open Code Map:", expect.any(Error));

        const recovered = await controller.showCodeMap();
        expect(recovered).toBeInstanceOf(CallGraphWidgetMock);
        expect(activity.codeMapWidget).toBe(recovered);
    });
});

describe("HelpController.showProjectChecker", () => {
    test("lazy-loads project-validator and project-checker and creates a ProjectCheckerWindow when none is open", async () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);

        await controller.showProjectChecker();

        expect(global.lazyLoad).toHaveBeenCalledWith([
            "utils/project-validator",
            "widgets/project-checker"
        ]);
        expect(activity.projectCheckerWindow).toBeInstanceOf(ProjectCheckerWindowMock);
    });

    test("does not recreate a ProjectCheckerWindow that is already open", async () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);
        const existing = { isOpen: true };
        activity.projectCheckerWindow = existing;

        await controller.showProjectChecker();

        expect(global.lazyLoad).not.toHaveBeenCalled();
        expect(activity.projectCheckerWindow).toBe(existing);
    });

    test("coalesces concurrent overlapping calls while lazy load is pending", async () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);

        let resolveLazyLoad;
        global.lazyLoad = jest.fn(
            () =>
                new Promise(resolve => {
                    resolveLazyLoad = resolve;
                })
        );

        const call1 = controller.showProjectChecker();
        const call2 = controller.showProjectChecker();

        expect(global.lazyLoad).toHaveBeenCalledTimes(1);

        resolveLazyLoad();
        await Promise.all([call1, call2]);

        expect(ProjectCheckerWindowMock.instances).toHaveLength(1);
        expect(activity.projectCheckerWindow).toBeInstanceOf(ProjectCheckerWindowMock);
    });

    test("clears pending-open state on lazyLoad rejection so later opens succeed", async () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);
        const loadError = new Error("Module load failed");

        global.lazyLoad = jest.fn().mockRejectedValueOnce(loadError).mockResolvedValueOnce();

        await expect(controller.showProjectChecker()).rejects.toThrow("Module load failed");
        expect(activity.projectCheckerWindow).toBeUndefined();

        await controller.showProjectChecker();
        expect(global.lazyLoad).toHaveBeenCalledTimes(2);
        expect(activity.projectCheckerWindow).toBeInstanceOf(ProjectCheckerWindowMock);
    });
});

describe("HelpController.saveHelpBlocks", () => {
    test("saves artwork only for blocks with a non-empty helpString, then empties the trash", () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);

        controller.saveHelpBlocks();

        jest.advanceTimersByTime(1000 + 500 + 500);

        expect(activity.sendAllToTrash).toHaveBeenCalledWith(false, true);
        expect(activity.sendAllToTrash).toHaveBeenCalledWith(true, true);
        expect(activity.save.download).toHaveBeenCalledWith(
            "svg",
            expect.stringContaining("data:image/svg+xml;utf8,"),
            "note_block.svg"
        );
        expect(activity.save.download).not.toHaveBeenCalledWith(
            "svg",
            expect.anything(),
            "empty_block.svg"
        );
    });

    test("loads the block directly when protoBlockDict has no prototype chain", () => {
        // blocks.js builds protoBlockDict via Object.create(null), so
        // helper code reading it can't rely on inherited Object.prototype
        // methods like .hasOwnProperty() being present.
        const activity = makeActivity();
        activity.blocks.protoBlockDict = Object.assign(Object.create(null), {
            empty: { helpString: "" },
            note: { helpString: ["a", "b", "c"] }
        });
        const controller = new HelpController(activity);

        expect(() => {
            controller.saveHelpBlocks();
            jest.advanceTimersByTime(1000 + 500);
        }).not.toThrow();

        expect(activity.palettes.dict.paletteName.makeBlockFromSearch).toHaveBeenCalled();
    });

    test("loads a macro when the help block message points to a macro name", () => {
        const activity = makeActivity();
        activity.blocks.protoBlockDict = {
            macroBlock: { helpString: ["a", "b", "c", "macroName"] }
        };
        const controller = new HelpController(activity);

        controller.saveHelpBlocks();
        jest.advanceTimersByTime(1000 + 500);

        expect(global.getMacroExpansion).toHaveBeenCalledWith(activity, "macroName", 0, 0);
        expect(activity.blocks.loadNewBlocks).toHaveBeenCalled();
    });

    test("still loads a hidden block, which getProtoNameAndPalette skips", () => {
        const activity = makeActivity();
        activity.blocks.protoBlockDict = {
            temperamentname: {
                name: "temperamentname",
                helpString: ["a", "documentation", ""],
                palette: { name: "paletteName" }
            }
        };
        activity.palettes.getProtoNameAndPalette = jest.fn(() => [null, null, null]);
        const controller = new HelpController(activity);

        controller.saveHelpBlocks();
        jest.advanceTimersByTime(1000 + 500 + 500);

        expect(activity.palettes.dict.paletteName.makeBlockFromSearch).toHaveBeenCalledWith(
            "temperamentname",
            "temperamentname",
            expect.any(Function)
        );
        expect(activity.blocks.moveBlock).toHaveBeenCalledWith("newBlockId", 0, 0);
        expect(activity.save.download).toHaveBeenCalledWith(
            "svg",
            expect.any(String),
            "temperamentname_block.svg"
        );
    });

    test("showKeyboardShortcuts opens keyboard shortcuts widget window containing shortcut entries", () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);
        window.widgetWindows.isOpen = jest.fn(() => true);

        controller.showKeyboardShortcuts();

        expect(window.widgetWindows.clear).toHaveBeenCalledWith("help");
        expect(window.widgetWindows.windowFor).toHaveBeenCalledWith(
            activity,
            "Keyboard shortcuts",
            "keyboard-shortcuts",
            true
        );
    });

    test("showKeyboardShortcuts opens shortcuts window when help window is closed (isOpen returns false)", () => {
        const activity = makeActivity();
        const controller = new HelpController(activity);
        window.widgetWindows.isOpen = jest.fn(() => false);

        controller.showKeyboardShortcuts();

        expect(window.widgetWindows.clear).not.toHaveBeenCalled();
        expect(window.widgetWindows.windowFor).toHaveBeenCalledWith(
            activity,
            "Keyboard shortcuts",
            "keyboard-shortcuts",
            true
        );
    });
});
