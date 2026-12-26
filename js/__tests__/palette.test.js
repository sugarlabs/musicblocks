/* global MULTIPALETTES, platformColor, docById, TEXTWIDTH */
/**
 * @license
 * MusicBlocks v3.7.0
 * Copyright (C) 2025 Om Santosh Suneri
 *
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

const { Palettes, initPalettes } = require("../palette");
const { mockDocById } = require("../../test/utils/domMocks");
const { createMockActivity } = require("../../test/utils/activityFactory");
const { createMockDOM } = require("../../test/utils/domFactory");
const { setupImageMock } = require("../../test/utils/imageMock");
const { setupSVGMock } = require("../../test/utils/svgMock");
const { setupGlobalEnvironment } = require("../../test/setup/globalSetup");

global.makeKeyboardAccessible = require("../utils/dom-helpers").makeKeyboardAccessible;
global.Blocks = require("../blocks");

const REAL_CREATE_ELEMENT = global.document.createElement;

const createClassListMock = () => {
    const classes = new Set();
    return {
        add: jest.fn((...cls) => cls.forEach(c => classes.add(c))),
        remove: jest.fn((...cls) => cls.forEach(c => classes.delete(c))),
        contains: jest.fn(c => classes.has(c)),
        toggle: jest.fn((c, force) => {
            const has = classes.has(c);
            const next = force !== undefined ? !!force : !has;
            if (next) classes.add(c);
            else classes.delete(c);
            return next;
        })
    };
};

global.LEADING = 10;
global.DEFAULTPALETTE = "default";

global.MULTIPALETTES = [
    ["rhythm", "pitch"],
    ["flow", "action"],
    ["graphics", "pen"]
];

global.PALETTEICONS = {
    search: "<svg></svg>",
    rhythm: "<svg></svg>",
    pitch: "<svg></svg>",
    flow: "<svg></svg>",
    action: "<svg></svg>",
    graphics: "<svg></svg>",
    pen: "<svg></svg>",
    myblocks: "<svg></svg>",
    music: "<svg background_fill_color stroke_color fill_color></svg>",
    logic: "<svg background_fill_color stroke_color fill_color></svg>",
    artwork: "<svg background_fill_color stroke_color fill_color></svg>"
};
global.MULTIPALETTEICONS = ["music", "logic", "artwork"];
global.MULTIPALETTENAMES = ["Music", "Logic", "Arts"];
global.SKIPPALETTES = ["heap", "dictionary"];

global.platformColor = {
    selectorSelected: "#000",
    paletteBackground: "#fff",
    strokeColor: "#333",
    fillColor: "#666",
    paletteLabelBackground: "#ccc",
    paletteLabelSelected: "#aaa",
    hoverColor: "#ddd",
    paletteText: "#000",
    textColor: "#111"
};

global.PALETTEFILLCOLORS = { test: "test_fill" };
global.PALETTESTROKECOLORS = { test: "test_stroke" };

global.DISABLEDFILLCOLOR = "disabled_fill";
global.DISABLEDSTROKECOLOR = "disabled_stroke";

global.NUMBERBLOCKDEFAULT = 1;
global.TEXTWIDTH = 100;
global.STRINGLEN = 10;
global.DEFAULTBLOCKSCALE = 1;
global.STANDARDBLOCKHEIGHT = 18;
global.CLOSEICON = "<svg fill_color></svg>";

global.toTitleCase = str => str.charAt(0).toUpperCase() + str.slice(1);
global._ = str => str;
global.base64Encode = str => str;
global.last = arr => arr[arr.length - 1];
global.safeSVG = str => str;

global.getTextWidth = jest.fn(() => 10);
global.i18nSolfege = jest.fn(() => "sol");

global.blockIsMacro = jest.fn(() => false);
global.getMacroExpansion = jest.fn();

describe("Palettes Class", () => {
    let mockActivity;
    let palettes;

    beforeEach(() => {
        global.document.createElement = REAL_CREATE_ELEMENT;
        // setup shared globals
        setupGlobalEnvironment();
        setupSVGMock();

        // Real DOM instead of fake one
        const { container: paletteElement, body: paletteBody } = createMockDOM();
        mockDocById({
            palette: paletteElement,
            PaletteBody: paletteBody
        });

        setupImageMock();

        mockActivity = createMockActivity();

        palettes = new Palettes(mockActivity);
    });

    describe("Constructor", () => {
        test("initializes properties correctly", () => {
            expect(palettes.activity).toBe(mockActivity);
            expect(palettes.cellSize).toBe(Math.floor(50 * 0.5 + 0.5));
        });

        test("initializes paletteWidth correctly", () => {
            expect(palettes.paletteWidth).toBe(55 * 3);
        });

        test("initializes empty dictionaries", () => {
            expect(palettes.dict).toEqual({});
            expect(palettes.buttons).toEqual({});
            expect(palettes.labels).toEqual({});
        });

        test("initializes default state values", () => {
            expect(palettes.visible).toBe(true);
            expect(palettes.mobile).toBe(false);
            expect(palettes.activePalette).toBeNull();
        });

        test("initializes plugin arrays", () => {
            expect(palettes.pluginMacros).toEqual({});
            expect(palettes.pluginPalettes).toEqual([]);
        });
    });

    describe("init method", () => {
        test("sets halfCellSize", () => {
            palettes.init();
            expect(palettes.halfCellSize).toBe(Math.floor(palettes.cellSize / 2));
        });
    });

    describe("init_selectors method", () => {
        test("creates selector buttons for each multipalette", () => {
            const spyMakeSelectorButton = jest
                .spyOn(palettes, "_makeSelectorButton")
                .mockImplementation(() => {});

            palettes.init_selectors();

            expect(spyMakeSelectorButton).toHaveBeenCalledTimes(MULTIPALETTES.length);
        });
    });

    describe("palette keyboard activation", () => {
        test("consumes Space and activates the current palette item", () => {
            const paletteElement = document.createElement("div");
            paletteElement.id = "palette";
            document.body.appendChild(paletteElement);
            global.docById = jest.fn(id => (id === "palette" ? paletteElement : null));

            palettes._activateCurrentNavItem = jest.fn();
            palettes._setupPaletteKeyboardNav();

            const event = new KeyboardEvent("keydown", {
                key: " ",
                bubbles: true,
                cancelable: true
            });
            paletteElement.dispatchEvent(event);

            expect(event.defaultPrevented).toBe(true);
            expect(palettes._activateCurrentNavItem).toHaveBeenCalledWith([]);
        });

        test("consumes Escape and exits palette keyboard navigation", () => {
            const paletteElement = document.createElement("div");
            paletteElement.id = "palette";
            document.body.appendChild(paletteElement);
            global.docById = jest.fn(id => (id === "palette" ? paletteElement : null));

            const exitKeyboardNavigation = jest.fn();
            const previousFocusManager = window._focusCycleManager;
            window._focusCycleManager = { exitKeyboardNavigation };
            palettes._keyboardNavActive = true;
            palettes._setupPaletteKeyboardNav();

            const event = new KeyboardEvent("keydown", {
                key: "Escape",
                bubbles: true,
                cancelable: true
            });
            paletteElement.dispatchEvent(event);

            expect(event.defaultPrevented).toBe(true);
            expect(palettes._keyboardNavActive).toBe(false);
            expect(exitKeyboardNavigation).toHaveBeenCalled();
            window._focusCycleManager = previousFocusManager;
        });
    });

    describe("search keyboard navigation", () => {
        let searchInput;
        let paletteElement;
        let documentKeydown;

        beforeEach(() => {
            document.body.replaceChildren();
            searchInput = document.createElement("input");
            searchInput.id = "search";
            searchInput.value = "pitch";
            paletteElement = document.createElement("div");
            paletteElement.id = "palette";
            paletteElement.tabIndex = 0;
            document.body.append(searchInput, paletteElement);
            global.docById = jest.fn(id => document.getElementById(id));
            documentKeydown = jest.fn();
            document.addEventListener("keydown", documentKeydown);
            palettes._setupSearchKeyboardNav();
            searchInput.focus();
        });

        afterEach(() => {
            document.removeEventListener("keydown", documentKeydown);
            document.body.replaceChildren();
        });

        test.each(["ArrowLeft", "ArrowRight"])(
            "leaves %s uncancelled without reaching document shortcuts",
            key => {
                const event = new KeyboardEvent("keydown", {
                    key,
                    bubbles: true,
                    cancelable: true
                });
                searchInput.dispatchEvent(event);

                expect(event.defaultPrevented).toBe(false);
                expect(documentKeydown).not.toHaveBeenCalled();
                expect(mockActivity.hideSearchWidget).not.toHaveBeenCalled();
                expect(document.activeElement).toBe(searchInput);
            }
        );

        test.each(["ArrowLeft", "ArrowRight"])(
            "leaves %s uncancelled with the pitch slider open",
            key => {
                const { KeyboardController } = require("../activity/keyboard-controller");
                const controller = new KeyboardController(mockActivity);
                jest.spyOn(controller, "_isWidgetOpen").mockReturnValue(true);
                try {
                    const event = new KeyboardEvent("keydown", {
                        key,
                        keyCode: key === "ArrowLeft" ? 37 : 39,
                        bubbles: true,
                        cancelable: true
                    });
                    searchInput.dispatchEvent(event);

                    expect(event.defaultPrevented).toBe(false);
                    expect(mockActivity.hideSearchWidget).not.toHaveBeenCalled();
                    expect(document.activeElement).toBe(searchInput);
                } finally {
                    controller.dispose();
                }
            }
        );

        test("consumes Escape, closes search, and returns focus to the palette", () => {
            const event = new KeyboardEvent("keydown", {
                key: "Escape",
                bubbles: true,
                cancelable: true
            });
            searchInput.dispatchEvent(event);

            expect(event.defaultPrevented).toBe(true);
            expect(documentKeydown).not.toHaveBeenCalled();
            expect(mockActivity.hideSearchWidget).toHaveBeenCalledTimes(1);
            expect(document.activeElement).toBe(paletteElement);
            expect(palettes._navSection).toBe("search");
        });
    });

    describe("_makeSelectorButton method", () => {
        test("creates a selector cell and hooks hover handlers", () => {
            const tdMock = { style: {}, appendChild: jest.fn(), setAttribute: jest.fn() };
            const trMock = {
                insertCell: jest.fn(() => tdMock),
                children: [{}, { children: [] }],
                setAttribute: jest.fn()
            };
            const paletteElement = {
                children: [
                    {
                        children: [{ children: [{ children: [trMock] }] }, { children: [{}, {}] }],
                        style: { border: "" }
                    }
                ]
            };

            global.docById = jest.fn(id => (id === "palette" ? paletteElement : null));
            global.document.getElementById = jest.fn(() => null);
            const appendSpy = jest.spyOn(document.body, "appendChild");
            palettes.showSelection = jest.fn();
            palettes.makePalettes = jest.fn();

            palettes._makeSelectorButton(0);

            tdMock.onmouseover();

            expect(trMock.insertCell).toHaveBeenCalled();
            expect(appendSpy).toHaveBeenCalled();
            expect(palettes.showSelection).toHaveBeenCalled();
            expect(palettes.makePalettes).toHaveBeenCalled();
            expect(tdMock.setAttribute).toHaveBeenCalledWith("role", "tab");
            expect(tdMock.setAttribute).toHaveBeenCalledWith("aria-selected", "true");
            expect(tdMock.setAttribute).toHaveBeenCalledWith(
                "aria-label",
                global.MULTIPALETTENAMES[0]
            );
            expect(tdMock.title).toBe("Music");
        });

        test("sets aria-selected to false for a nonzero index tab", () => {
            const tdMock = { style: {}, appendChild: jest.fn(), setAttribute: jest.fn() };
            const trMock = {
                insertCell: jest.fn(() => tdMock),
                children: [{}, { children: [] }],
                setAttribute: jest.fn()
            };
            const paletteElement = {
                children: [
                    {
                        children: [{ children: [{ children: [trMock] }] }, { children: [{}, {}] }],
                        style: { border: "" }
                    }
                ]
            };

            global.docById = jest.fn(id => (id === "palette" ? paletteElement : null));
            global.document.getElementById = jest.fn(() => null);
            jest.spyOn(document.body, "appendChild");
            palettes.showSelection = jest.fn();
            palettes.makePalettes = jest.fn();

            palettes._makeSelectorButton(2);

            expect(tdMock.setAttribute).toHaveBeenCalledWith("aria-selected", "false");
            expect(tdMock.setAttribute).toHaveBeenCalledWith(
                "aria-label",
                global.MULTIPALETTENAMES[2]
            );
            expect(tdMock.title).toBe("Arts");
        });
    });

    describe("makeSearchButton method", () => {
        test("sets label styles for kana and default", () => {
            palettes._loadPaletteButtonHandler = jest.fn();
            const icon = {};

            const createListBody = () => {
                const handlers = {};
                const row = {
                    insertCell: jest.fn(),
                    dataset: {},
                    style: {},
                    addEventListener: jest.fn((event, handler) => {
                        handlers[event] = handler;
                    })
                };
                const imgCell = { appendChild: jest.fn(), style: {} };
                const labelCell = { textContent: "", style: {} };
                row.insertCell.mockReturnValueOnce(imgCell).mockReturnValueOnce(labelCell);
                return {
                    listBody: { insertRow: jest.fn(() => row) },
                    row,
                    labelCell
                };
            };

            global.localStorage.kanaPreference = "kana";
            const kanaList = createListBody();
            palettes.makeSearchButton("search", icon, kanaList.listBody);
            expect(kanaList.labelCell.style.fontSize).toBe("12px");
            expect(kanaList.row.title).toBe("Search");

            global.localStorage.kanaPreference = "default";
            const defaultList = createListBody();
            palettes.makeSearchButton("search", icon, defaultList.listBody);
            expect(defaultList.labelCell.style.fontSize).toBe("16px");
        });
    });

    describe("makeButton method", () => {
        test("adds hover handlers and sets label styles", () => {
            palettes._loadPaletteButtonHandler = jest.fn();
            const icon = {};

            const createListBody = () => {
                const handlers = {};
                const row = {
                    insertCell: jest.fn(),
                    dataset: {},
                    style: {},
                    addEventListener: jest.fn((event, handler) => {
                        handlers[event] = handler;
                    })
                };
                const imgCell = { appendChild: jest.fn(), style: {} };
                const labelCell = { textContent: "", style: {} };
                row.insertCell.mockReturnValueOnce(imgCell).mockReturnValueOnce(labelCell);
                return {
                    listBody: { insertRow: jest.fn(() => row) },
                    row,
                    labelCell,
                    handlers
                };
            };

            global.localStorage.kanaPreference = "kana";
            const kanaList = createListBody();
            palettes.makeButton("rhythm", icon, kanaList.listBody);
            kanaList.handlers.mouseover();
            expect(kanaList.row.style.backgroundColor).toBe(platformColor.hoverColor);
            kanaList.handlers.mouseout();
            expect(kanaList.row.style.backgroundColor).toBe(platformColor.paletteBackground);
            expect(kanaList.labelCell.style.fontSize).toBe("12px");
            expect(kanaList.row.title).toBe("Rhythm");

            global.localStorage.kanaPreference = "default";
            const defaultList = createListBody();
            palettes.makeButton("rhythm", icon, defaultList.listBody);
            expect(defaultList.labelCell.style.fontSize).toBe("16px");
        });
    });

    describe("when localStorage access is denied", () => {
        let originalLocalStorage;

        const denyLocalStorage = () => {
            Object.defineProperty(global, "localStorage", {
                configurable: true,
                get() {
                    throw new DOMException("Access is denied", "SecurityError");
                }
            });
        };

        const denyKanaPreference = () => {
            const storage = {};
            Object.defineProperty(storage, "kanaPreference", {
                configurable: true,
                get() {
                    throw new DOMException("Access is denied", "SecurityError");
                }
            });
            Object.defineProperty(global, "localStorage", {
                configurable: true,
                value: storage
            });
        };

        beforeEach(() => {
            originalLocalStorage = Object.getOwnPropertyDescriptor(global, "localStorage");
            palettes._loadPaletteButtonHandler = jest.fn();
        });

        afterEach(() => {
            if (originalLocalStorage) {
                Object.defineProperty(global, "localStorage", originalLocalStorage);
            } else {
                delete global.localStorage;
            }
        });

        test("makeSearchButton falls back to 16px when localStorage throws", () => {
            denyLocalStorage();
            const listBody = document.createElement("tbody");

            expect(() =>
                palettes.makeSearchButton("search", document.createElement("img"), listBody)
            ).not.toThrow();

            const row = listBody.rows[0];
            expect(row).toBeDefined();
            expect(row.title).toBe("Search");
            expect(row.cells[1].style.fontSize).toBe("16px");
            expect(palettes._loadPaletteButtonHandler).toHaveBeenCalledWith("search", row);
        });

        test("makeButton falls back to 16px when localStorage throws", () => {
            denyLocalStorage();
            const listBody = document.createElement("tbody");

            expect(() =>
                palettes.makeButton("rhythm", document.createElement("img"), listBody)
            ).not.toThrow();

            const row = listBody.rows[0];
            expect(row).toBeDefined();
            expect(row.title).toBe("Rhythm");
            expect(row.cells[1].style.fontSize).toBe("16px");
            expect(palettes._loadPaletteButtonHandler).toHaveBeenCalledWith("rhythm", row);
        });

        test("makePalettes renders search and category buttons when localStorage throws", () => {
            denyLocalStorage();
            const originalDocById = global.docById;
            const paletteEl = document.createElement("div");
            const table = document.createElement("table");
            const thead = document.createElement("thead");
            const tbody = document.createElement("tbody");
            const inner = document.createElement("div");
            inner.appendChild(document.createElement("div"));
            inner.appendChild(tbody);
            table.appendChild(thead);
            table.appendChild(inner);
            paletteEl.appendChild(table);
            global.docById = jest.fn(() => paletteEl);

            try {
                expect(() => palettes.makePalettes(0)).not.toThrow();
                const renderedBody = inner.children[1];
                expect(renderedBody.rows).toHaveLength(1 + MULTIPALETTES[0].length);
                expect(renderedBody.rows[0].title).toBe("Search");
                expect(renderedBody.rows[0].cells[1].style.fontSize).toBe("16px");
                expect(renderedBody.rows[1].title).toBe("Rhythm");
                expect(renderedBody.rows[1].cells[1].style.fontSize).toBe("16px");
                expect(renderedBody.rows[2].title).toBe("Pitch");
                expect(renderedBody.rows[2].cells[1].style.fontSize).toBe("16px");
            } finally {
                global.docById = originalDocById;
            }
        });

        test("makeSearchButton and makeButton fall back to 16px when kanaPreference getter throws", () => {
            denyKanaPreference();
            const listBody = document.createElement("tbody");

            expect(() => {
                palettes.makeSearchButton("search", document.createElement("img"), listBody);
                palettes.makeButton("rhythm", document.createElement("img"), listBody);
            }).not.toThrow();

            expect(listBody.rows[0].cells[1].style.fontSize).toBe("16px");
            expect(listBody.rows[1].cells[1].style.fontSize).toBe("16px");
        });
    });

    describe("deltaY method", () => {
        test("adjusts palette top position", () => {
            const paletteElement = { style: { top: "100px" } };
            global.document.getElementById = jest.fn(() => paletteElement);

            palettes.deltaY(20);

            expect(paletteElement.style.top).toBe("120px");
        });
    });

    describe("setSize method", () => {
        test("updates cellSize and returns this", () => {
            const result = palettes.setSize(100);
            expect(palettes.cellSize).toBe(Math.floor(100 * 0.5 + 0.5));
            expect(result).toBe(palettes);
        });

        test("handles small sizes", () => {
            palettes.setSize(10);
            expect(palettes.cellSize).toBe(Math.floor(10 * 0.5 + 0.5));
        });

        test("handles large sizes", () => {
            palettes.setSize(200);
            expect(palettes.cellSize).toBe(Math.floor(200 * 0.5 + 0.5));
        });
    });

    describe("setMobile method", () => {
        test("updates mobile flag and hides menus when true", () => {
            const spyHideMenus = jest.spyOn(palettes, "_hideMenus");
            const result = palettes.setMobile(true);

            expect(palettes.mobile).toBe(true);
            expect(spyHideMenus).toHaveBeenCalled();
            expect(result).toBe(palettes);
        });

        test("updates mobile flag but does not hide menus when false", () => {
            const spyHideMenus = jest.spyOn(palettes, "_hideMenus");
            palettes.setMobile(false);

            expect(palettes.mobile).toBe(false);
            expect(spyHideMenus).not.toHaveBeenCalled();
        });
    });

    describe("setSearch method", () => {
        test("sets showSearchWidget and hideSearchWidget on activity", () => {
            const showFn = jest.fn();
            const hideFn = jest.fn();

            const result = palettes.setSearch(showFn, hideFn);

            expect(mockActivity.showSearchWidget).toBe(showFn);
            expect(mockActivity.hideSearchWidget).toBe(hideFn);
            expect(result).toBe(palettes);
        });
    });

    describe("getSearchPos method", () => {
        test("returns macro expansion coordinates as object", () => {
            const pos = palettes.getSearchPos();
            expect(pos).toHaveProperty("x");
            expect(pos).toHaveProperty("y");
            expect(typeof pos.x).toBe("number");
            expect(typeof pos.y).toBe("number");
        });

        test("includes toolbar height in search position", () => {
            mockActivity.toolbarHeight = 53;

            const pos = palettes.getSearchPos();

            expect(pos.y).toBe(
                (palettes.top + palettes.cellSize * 0.95 + mockActivity.toolbarHeight) *
                    mockActivity.getStageScale()
            );
        });
    });

    describe("getPluginMacroExpansion method", () => {
        test("returns macro expansion and updates coordinates", () => {
            palettes.pluginMacros = {
                testMacro: [[0, "block", 0, 0, [null]]]
            };

            const result = palettes.getPluginMacroExpansion("testMacro", 100, 200);

            expect(result[0][2]).toBe(100);
            expect(result[0][3]).toBe(200);
        });

        test("returns null for non-existent macro", () => {
            palettes.pluginMacros = {};

            const result = palettes.getPluginMacroExpansion("nonExistent", 0, 0);

            expect(result).toBeNull();
        });

        test("returns null for invalid macro data such as 0", () => {
            palettes.pluginMacros = { zero: 0, empty: [] };

            expect(palettes.getPluginMacroExpansion("zero", 0, 0)).toBeNull();
            expect(palettes.getPluginMacroExpansion("empty", 0, 0)).toBeNull();
        });

        test("returns null when the first block has no connections array", () => {
            palettes.pluginMacros = { noBlock: [[]], noConns: [[0]] };

            expect(palettes.getPluginMacroExpansion("noBlock", 0, 0)).toBeNull();
            expect(palettes.getPluginMacroExpansion("noConns", 0, 0)).toBeNull();
        });

        test("returns null when any later row is invalid, without moving the first block", () => {
            const valid = [0, "block", 5, 6, [null]];
            palettes.pluginMacros = {
                nullRow: [valid, null],
                noConnsRow: [valid, [1, "block", 0, 0]],
                badConnsRow: [valid, [1, "block", 0, 0, "x"]],
                numRow: [valid, 7]
            };

            for (const name of Object.keys(palettes.pluginMacros)) {
                expect(palettes.getPluginMacroExpansion(name, 100, 200)).toBeNull();
            }
            expect(valid[2]).toBe(5);
            expect(valid[3]).toBe(6);
        });

        test("accepts a multi-row macro when every row has connections", () => {
            palettes.pluginMacros = {
                ok: [
                    [0, "a", 0, 0, [null, 1]],
                    [1, "b", 0, 0, [0, null]]
                ]
            };

            expect(palettes.getPluginMacroExpansion("ok", 10, 20)).toHaveLength(2);
        });

        test("accepts trailing legacy metadata rows the loader strips", () => {
            const first = [0, "a", 0, 0, [null]];
            const meta = [1, ["_saved_font_scale", 1], 0, 0, 0];
            palettes.pluginMacros = { ok: [first, meta] };

            expect(palettes.getPluginMacroExpansion("ok", 10, 20)).toEqual([
                [0, "a", 10, 20, [null]],
                meta
            ]);
        });

        test("accepts trailing playback-queue rows the loader strips", () => {
            const first = [0, "a", 0, 0, [null]];
            const playback = [94, 2, [0, "penup"]];
            const meta = [1, ["_saved_font_scale", 1], 0, 0, 0];
            palettes.pluginMacros = {
                tail: [first, playback],
                mixedTail: [[0, "a", 0, 0, [null]], playback, meta]
            };

            expect(palettes.getPluginMacroExpansion("tail", 10, 20)).toEqual([
                [0, "a", 10, 20, [null]],
                playback
            ]);
            expect(palettes.getPluginMacroExpansion("mixedTail", 10, 20)).toHaveLength(3);
        });

        test("rejects playback-only macros and playback rows before a block", () => {
            const playback = [94, 2, [0, "penup"]];
            palettes.pluginMacros = {
                playbackOnly: [playback],
                playbackFirst: [playback, [0, "a", 0, 0, [null]]]
            };

            expect(palettes.getPluginMacroExpansion("playbackOnly", 0, 0)).toBeNull();
            expect(palettes.getPluginMacroExpansion("playbackFirst", 0, 0)).toBeNull();
        });

        test("rejects metadata-only macros and metadata rows before a block", () => {
            const meta = [1, ["_saved_font_scale", 1], 0, 0, 0];
            palettes.pluginMacros = {
                metaOnly: [meta],
                metaFirst: [meta, [0, "a", 0, 0, [null]]]
            };

            expect(palettes.getPluginMacroExpansion("metaOnly", 0, 0)).toBeNull();
            expect(palettes.getPluginMacroExpansion("metaFirst", 0, 0)).toBeNull();
        });
    });

    describe("countProtoBlocks method", () => {
        test("counts blocks in a palette", () => {
            mockActivity.blocks.protoBlockDict = {
                block1: { palette: { name: "rhythm" } },
                block2: { palette: { name: "rhythm" } },
                block3: { palette: { name: "pitch" } },
                block4: { palette: null }
            };

            const count = palettes.countProtoBlocks("rhythm");

            expect(count).toBe(2);
        });

        test("returns 0 for empty palette", () => {
            mockActivity.blocks.protoBlockDict = {};

            const count = palettes.countProtoBlocks("rhythm");

            expect(count).toBe(0);
        });

        test("returns 0 for non-existent palette", () => {
            mockActivity.blocks.protoBlockDict = {
                block1: { palette: { name: "rhythm" } }
            };

            const count = palettes.countProtoBlocks("nonExistent");

            expect(count).toBe(0);
        });
    });

    describe("getProtoNameAndPalette method", () => {
        test("returns correct values for existing block by name", () => {
            mockActivity.blocks.protoBlockDict = {
                testBlock: { name: "testBlock", palette: { name: "testPalette" }, hidden: false }
            };

            const result = palettes.getProtoNameAndPalette("testBlock");

            expect(result).toEqual(["testBlock", "testPalette", "testBlock"]);
        });

        test("returns correct values for existing block by key", () => {
            mockActivity.blocks.protoBlockDict = {
                blockKey: { name: "differentName", palette: { name: "testPalette" }, hidden: false }
            };

            const result = palettes.getProtoNameAndPalette("blockKey");

            expect(result).toEqual(["blockKey", "testPalette", "differentName"]);
        });

        test("returns nulls for non-existent block", () => {
            mockActivity.blocks.protoBlockDict = {};

            const result = palettes.getProtoNameAndPalette("nonExistent");

            expect(result).toEqual([null, null, null]);
        });

        test("skips hidden blocks", () => {
            mockActivity.blocks.protoBlockDict = {
                hiddenBlock: { name: "hiddenBlock", palette: { name: "test" }, hidden: true }
            };

            const result = palettes.getProtoNameAndPalette("hiddenBlock");

            expect(result).toEqual([null, null, null]);
        });
    });

    describe("hide and show methods", () => {
        test("hide sets visibility to hidden", () => {
            palettes.hide();
            expect(docById("palette").style.visibility).toBe("hidden");
        });

        test("show sets visibility to visible", () => {
            palettes.show();
            expect(docById("palette").style.visibility).toBe("visible");
        });
    });

    describe("showPalette method", () => {
        test("returns early when mobile is true", () => {
            palettes.mobile = true;
            palettes.dict = {
                testPalette: { showMenu: jest.fn() }
            };

            palettes.showPalette("testPalette");

            expect(palettes.dict.testPalette.showMenu).not.toHaveBeenCalled();
        });

        test("shows palette and sets activePalette when not mobile", () => {
            palettes.mobile = false;
            palettes.dict = {
                testPalette: { showMenu: jest.fn() }
            };

            palettes.showPalette("testPalette");

            expect(palettes.dict.testPalette.showMenu).toHaveBeenCalledWith(true);
            expect(palettes.activePalette).toBe("testPalette");
        });
    });

    describe("PaletteModel makeBlockInfo", () => {
        test("update rebuilds blocks list", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const block = { name: "box" };
            palette.protoList = [block];
            palette.model.makeBlockInfo = jest.fn(() => ({ blk: 0 }));

            palette.model.update();

            expect(palette.model.blocks).toHaveLength(1);
            expect(palette.model.makeBlockInfo).toHaveBeenCalledWith("0", block, "box", "box");
        });

        test("builds artwork and label for storein", () => {
            global.window = { btoa: jest.fn(str => str) };
            const protoBlock = {
                name: "storein",
                palette: { name: "test" },
                staticLabels: [""],
                args: 0,
                generator: jest.fn(() => [
                    "fill_color stroke_color block_label arg_label_0",
                    [],
                    null,
                    12
                ]),
                scale: 1,
                image: false,
                disabled: false
            };
            mockActivity.blocks.protoBlockDict = { storein: protoBlock };
            palettes.add("test");
            const palette = palettes.dict.test;
            const block = {
                name: "storein",
                defaults: [_("box")],
                staticLabels: [""],
                image: false,
                scale: 1,
                hidden: false
            };

            const info = palette.model.makeBlockInfo(0, block, "storein", "storein");

            expect(info.label).toBe("store in");
            expect(info.artwork).toContain("test_fill");
            expect(info.artwork64).toContain("data:image/svg+xml;base64,");
        });

        test("uses disabled colors for disabled blocks", () => {
            global.window = { btoa: jest.fn(str => str) };
            const protoBlock = {
                name: "box",
                palette: { name: "test" },
                staticLabels: [""],
                args: 0,
                generator: jest.fn(() => [
                    "fill_color stroke_color block_label arg_label_0",
                    [],
                    null,
                    12
                ]),
                scale: 1,
                image: false,
                disabled: true
            };
            mockActivity.blocks.protoBlockDict = { box: protoBlock };
            palettes.add("test");
            const palette = palettes.dict.test;
            const block = {
                name: "box",
                defaults: ["box1"],
                staticLabels: [""],
                image: false,
                scale: 1,
                hidden: false
            };

            const info = palette.model.makeBlockInfo(0, block, "box", "box");

            expect(info.artwork).toContain("disabled_fill");
            expect(info.artwork).toContain("disabled_stroke");
        });

        test("truncates long labels for nameddo", () => {
            const originalGetTextWidth = global.getTextWidth;
            global.getTextWidth = jest.fn(() => TEXTWIDTH + 1);
            global.window = { btoa: jest.fn(str => str) };

            const protoBlock = {
                name: "nameddo",
                palette: { name: "test" },
                staticLabels: [""],
                args: 0,
                generator: jest.fn(() => [
                    "fill_color stroke_color block_label arg_label_0",
                    [],
                    null,
                    12
                ]),
                scale: 1,
                image: false,
                disabled: false
            };
            mockActivity.blocks.protoBlockDict = { nameddo: protoBlock };
            palettes.add("test");
            const palette = palettes.dict.test;
            const block = {
                name: "nameddo",
                defaults: ["averylongactionname"],
                staticLabels: [""],
                image: false,
                scale: 1,
                hidden: false
            };

            const info = palette.model.makeBlockInfo(0, block, "nameddo", "nameddo");

            expect(info.label.endsWith("...")).toBe(true);
            global.getTextWidth = originalGetTextWidth;
        });

        test("clears label for image blocks", () => {
            global.window = { btoa: jest.fn(str => str) };
            const protoBlock = {
                name: "box",
                palette: { name: "test" },
                staticLabels: [""],
                args: 0,
                generator: jest.fn(() => [
                    "fill_color stroke_color block_label arg_label_0",
                    [],
                    null,
                    12
                ]),
                scale: 1,
                image: true,
                disabled: false
            };
            mockActivity.blocks.protoBlockDict = { box: protoBlock };
            palettes.add("test");
            const palette = palettes.dict.test;
            const block = {
                name: "box",
                defaults: ["box1"],
                staticLabels: [""],
                image: true,
                scale: 1,
                hidden: false
            };

            const info = palette.model.makeBlockInfo(0, block, "box", "box");

            expect(info.label).toBe("");
        });

        test("handles storein2 and namedarg defaults", () => {
            global.window = { btoa: jest.fn(str => str) };
            const protoBlock = {
                name: "storein2",
                palette: { name: "test" },
                staticLabels: ["mybox"],
                args: 0,
                generator: jest.fn(() => [
                    "fill_color stroke_color block_label arg_label_0",
                    [],
                    null,
                    12
                ]),
                scale: 1,
                image: false,
                disabled: false
            };
            const protoNamedArg = {
                name: "namedarg",
                palette: { name: "test" },
                staticLabels: [""],
                args: 0,
                generator: jest.fn(() => [
                    "fill_color stroke_color block_label arg_label_0",
                    [],
                    null,
                    12
                ]),
                scale: 1,
                image: false,
                disabled: false
            };
            mockActivity.blocks.protoBlockDict = {
                storein2: protoBlock,
                namedarg: protoNamedArg
            };
            palettes.add("test");
            const palette = palettes.dict.test;

            const storeBlock = {
                name: "storein2",
                defaults: ["boxA"],
                staticLabels: ["store in box"],
                image: false,
                scale: 1,
                hidden: false
            };
            const namedArgBlock = {
                name: "namedarg",
                defaults: [undefined],
                staticLabels: [""],
                image: false,
                scale: 1,
                hidden: false
            };

            const storeInfo = palette.model.makeBlockInfo(0, storeBlock, "storein2", "storein2");
            const argInfo = palette.model.makeBlockInfo(1, namedArgBlock, "namedarg", "namedarg");

            expect(storeInfo.label).toBe("store in box");
            expect(argInfo.label).toBe("arg 1");
        });

        test("handles nameddoArg and namedcalc defaults", () => {
            global.window = { btoa: jest.fn(str => str) };
            const buildProto = name => ({
                name,
                palette: { name: "test" },
                staticLabels: [""],
                args: 0,
                generator: jest.fn(() => [
                    "fill_color stroke_color block_label arg_label_0",
                    [],
                    null,
                    12
                ]),
                scale: 1,
                image: false,
                disabled: false
            });

            const protoNamedDoArg = buildProto("nameddoArg");
            const protoNamedCalc = buildProto("namedcalc");
            const protoNamedCalcArg = buildProto("namedcalcArg");

            mockActivity.blocks.protoBlockDict = {
                nameddoArg: protoNamedDoArg,
                namedcalc: protoNamedCalc,
                namedcalcArg: protoNamedCalcArg
            };
            palettes.add("test");
            const palette = palettes.dict.test;

            const namedDoArg = {
                name: "nameddoArg",
                defaults: [undefined],
                staticLabels: [""],
                image: false,
                scale: 1,
                hidden: false
            };
            const namedCalc = {
                name: "namedcalc",
                defaults: [undefined],
                staticLabels: [""],
                image: false,
                scale: 1,
                hidden: false
            };
            const namedCalcArg = {
                name: "namedcalcArg",
                defaults: [undefined],
                staticLabels: [""],
                image: false,
                scale: 1,
                hidden: false
            };

            const doArgInfo = palette.model.makeBlockInfo(
                0,
                namedDoArg,
                "nameddoArg",
                "nameddoArg"
            );
            const calcInfo = palette.model.makeBlockInfo(1, namedCalc, "namedcalc", "namedcalc");
            const calcArgInfo = palette.model.makeBlockInfo(
                2,
                namedCalcArg,
                "namedcalcArg",
                "namedcalcArg"
            );

            expect(doArgInfo.label).toBe("nameddoArg");
            expect(calcInfo.label).toBe("namedcalc");
            expect(calcArgInfo.label).toBe("namedcalcArg");
        });

        test("uses outputtools label", () => {
            global.window = { btoa: jest.fn(str => str) };
            const protoBlock = {
                name: "outputtools",
                palette: { name: "test" },
                staticLabels: [""],
                args: 0,
                generator: jest.fn(() => [
                    "fill_color stroke_color block_label arg_label_0",
                    [],
                    null,
                    12
                ]),
                scale: 1,
                image: false,
                disabled: false
            };
            mockActivity.blocks.protoBlockDict = { outputtools: protoBlock };
            palettes.add("test");
            const palette = palettes.dict.test;
            const block = {
                name: "outputtools",
                defaults: [""],
                staticLabels: [""],
                image: false,
                scale: 1,
                hidden: false
            };

            const info = palette.model.makeBlockInfo(0, block, "outputtools", "outputtools");

            expect(info.label).toBe("pitch converter");
        });

        test("uses staticLabels for comparison blocks", () => {
            global.window = { btoa: jest.fn(str => str) };
            const protoBlock = {
                name: "less",
                palette: { name: "test" },
                staticLabels: ["<"],
                args: 0,
                generator: jest.fn(() => [
                    "fill_color stroke_color block_label arg_label_0",
                    [],
                    null,
                    12
                ]),
                scale: 1,
                image: false,
                disabled: false
            };
            mockActivity.blocks.protoBlockDict = { less: protoBlock };
            palettes.add("test");
            const palette = palettes.dict.test;
            const block = {
                name: "less",
                defaults: [""],
                staticLabels: ["<"],
                image: false,
                scale: 1,
                hidden: false
            };

            const info = palette.model.makeBlockInfo(0, block, "less", "less");

            expect(info.label).toBe("<");
        });

        test("maps labels for common block names", () => {
            global.window = { btoa: jest.fn(str => str) };
            const labelCases = [
                ["grid", "grid"],
                ["text", "text"],
                ["drumname", "drum"],
                ["effectsname", "effect"],
                ["solfege", "sol"],
                ["eastindiansolfege", "sargam"],
                ["scaledegree2", "scale degree"],
                ["modename", "mode name"],
                ["invertmode", "invert mode"],
                ["voicename", "voice name"],
                ["customNote", "custom pitch"],
                ["temperamentname", "temperament"],
                ["accidentalname", "accidental"],
                ["notename", "G"],
                ["intervalname", "interval name"],
                ["boolean", "true"],
                ["number", "1"],
                ["outputtools", "pitch converter"]
            ];

            palettes.add("test");
            const palette = palettes.dict.test;

            labelCases.forEach(([name, expected]) => {
                const protoBlock = {
                    name,
                    palette: { name: "test" },
                    staticLabels: [""],
                    args: 0,
                    generator: jest.fn(() => [
                        "fill_color stroke_color block_label arg_label_0",
                        [],
                        null,
                        12
                    ]),
                    scale: 1,
                    image: false,
                    disabled: false
                };
                mockActivity.blocks.protoBlockDict = { [name]: protoBlock };
                const block = {
                    name,
                    defaults: [""],
                    staticLabels: [""],
                    image: false,
                    scale: 1,
                    hidden: false
                };

                const info = palette.model.makeBlockInfo(0, block, name, name);
                expect(info.label).toBe(expected);
            });
        });

        test("handles loadFile default label and custom modname", () => {
            global.window = { btoa: jest.fn(str => str) };
            const protoLoad = {
                name: "loadFile",
                palette: { name: "test" },
                staticLabels: [""],
                args: 0,
                generator: jest.fn(() => [
                    "fill_color stroke_color block_label arg_label_0",
                    [],
                    null,
                    12
                ]),
                scale: 1,
                image: false,
                disabled: false
            };
            const protoCustom = {
                name: "box",
                palette: { name: "test" },
                staticLabels: [""],
                args: 0,
                generator: jest.fn(() => [
                    "fill_color stroke_color block_label arg_label_0",
                    [],
                    null,
                    12
                ]),
                scale: 1,
                image: false,
                disabled: false
            };
            mockActivity.blocks.protoBlockDict = { loadFile: protoLoad, box: protoCustom };
            palettes.add("test");
            const palette = palettes.dict.test;

            const loadBlock = {
                name: "loadFile",
                defaults: [""],
                staticLabels: [""],
                image: false,
                scale: 1,
                hidden: false
            };
            const customBlock = {
                name: "box",
                defaults: ["custom"],
                staticLabels: [""],
                image: false,
                scale: 1,
                hidden: false
            };

            const loadInfo = palette.model.makeBlockInfo(0, loadBlock, "loadFile", "loadFile");
            const customInfo = palette.model.makeBlockInfo(1, customBlock, "box", "custom");

            expect(loadInfo.label).toBe("open file");
            expect(customInfo.label).toBe("custom");
        });

        test("storein2 uses alternate label when not store in box", () => {
            global.window = { btoa: jest.fn(str => str) };
            const protoBlock = {
                name: "storein2",
                palette: { name: "test" },
                staticLabels: ["boxB"],
                args: 0,
                generator: jest.fn(() => [
                    "fill_color stroke_color block_label arg_label_0",
                    [],
                    null,
                    12
                ]),
                scale: 1,
                image: false,
                disabled: false
            };
            mockActivity.blocks.protoBlockDict = { storein2: protoBlock };
            palettes.add("test");
            const palette = palettes.dict.test;
            const block = {
                name: "storein2",
                defaults: ["boxB"],
                staticLabels: ["boxB"],
                image: false,
                scale: 1,
                hidden: false
            };

            const info = palette.model.makeBlockInfo(0, block, "storein2", "storein2");

            expect(info.label).toBe("store in boxB");
        });

        test("falls back to blkname when label is empty", () => {
            global.window = { btoa: jest.fn(str => str) };
            const protoBlock = {
                name: "custom",
                palette: { name: "test" },
                staticLabels: [""],
                args: 0,
                generator: jest.fn(() => [
                    "fill_color stroke_color block_label arg_label_0",
                    [],
                    null,
                    12
                ]),
                scale: 1,
                image: false,
                disabled: false
            };
            mockActivity.blocks.protoBlockDict = { custom: protoBlock };
            palettes.add("test");
            const palette = palettes.dict.test;
            const block = {
                name: "custom",
                defaults: [""],
                staticLabels: [""],
                image: false,
                scale: 1,
                hidden: false
            };

            const info = palette.model.makeBlockInfo(0, block, "custom", "custom");

            expect(info.label).toBe("custom");
        });

        test("replaces argument labels for multiple args", () => {
            global.window = { btoa: jest.fn(str => str) };
            const protoBlock = {
                name: "box",
                palette: { name: "test" },
                staticLabels: ["a0", "a1"],
                args: 1,
                generator: jest.fn(() => ["arg_label_0 arg_label_1", [], null, 12]),
                scale: 1,
                image: false,
                disabled: false
            };
            mockActivity.blocks.protoBlockDict = { box: protoBlock };
            palettes.add("test");
            const palette = palettes.dict.test;
            const block = {
                name: "box",
                defaults: ["box1"],
                staticLabels: ["a0", "a1"],
                image: false,
                scale: 1,
                hidden: false
            };

            const info = palette.model.makeBlockInfo(0, block, "box", "box");

            expect(info.artwork).toContain("a1");
        });

        test("handles namedbox with undefined default", () => {
            global.window = { btoa: jest.fn(str => str) };
            const protoBlock = {
                name: "namedbox",
                palette: { name: "test" },
                staticLabels: [""],
                args: 0,
                generator: jest.fn(() => [
                    "fill_color stroke_color block_label arg_label_0",
                    [],
                    null,
                    12
                ]),
                scale: 1,
                image: false,
                disabled: false
            };
            mockActivity.blocks.protoBlockDict = { namedbox: protoBlock };
            palettes.add("test");
            const palette = palettes.dict.test;
            const block = {
                name: "namedbox",
                defaults: [undefined],
                staticLabels: [""],
                image: false,
                scale: 1,
                hidden: false
            };

            const info = palette.model.makeBlockInfo(0, block, "namedbox", "namedbox");

            expect(info.label).toBe("namedbox");
        });
    });

    describe("Palette methods", () => {
        test("places a newly created block at its selected dock and reports stale targets", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const destination = { docks: [[10, 20, "out"]], container: { x: 100, y: 200 } };
            const source = { docks: [[2, 3, "in"]], container: { x: 5, y: 6 } };
            const target = { targetBlock: 0, connectionIndex: 0 };
            const candidates = [target];
            mockActivity.blocks.blockList = [destination, source];
            mockActivity.blocks.blockDragController = { getEmptyDockTargets: () => candidates };
            mockActivity.blocks.moveStackRelative = jest.fn();
            mockActivity.blocks.blockMoved = jest.fn();
            mockActivity.blocks.checkBounds = jest.fn();
            mockActivity.textMsg = jest.fn();

            palette._placeAtDock(1, target);
            expect(mockActivity.blocks.moveStackRelative).toHaveBeenCalledWith(1, 103, 211);
            expect(mockActivity.blocks.blockMoved).toHaveBeenCalledWith(1, false, {
                ...target,
                requireEmpty: true
            });

            candidates.pop();
            palette._placeAtDock(1, target);
            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "The selected connection is no longer available."
            );
            expect(mockActivity.blocks.blockMoved).toHaveBeenCalledTimes(1);
        });

        test("tap placement labels and connects a visible empty dock", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const target = {
                docks: [[0, 0, "out"]],
                container: { localToGlobal: () => ({ x: 120, y: 80 }), x: 120, y: 80 },
                protoblock: {},
                name: "start"
            };
            const candidates = [{ targetBlock: 0, connectionIndex: 0 }];
            mockActivity.blocks.blockList = [target];
            mockActivity.blocks.blockScale = 1;
            mockActivity.blocks.isLoading = () => false;
            mockActivity.blocks.blockDragController = {
                getEmptyDockTargets: () => candidates
            };
            mockActivity.canvas = {
                width: 300,
                height: 200,
                getBoundingClientRect: () => ({
                    left: 0,
                    top: 0,
                    right: 300,
                    bottom: 200,
                    width: 300,
                    height: 200
                })
            };
            const image = document.createElement("img");
            const row = document.createElement("tr");
            row.tabIndex = -1;
            row.appendChild(image);
            document.body.appendChild(row);
            row.focus();
            const buttonRect = { left: 120, top: 80, right: 184, bottom: 128 };
            const originalRect = HTMLElement.prototype.getBoundingClientRect;
            HTMLElement.prototype.getBoundingClientRect = function () {
                return this.dataset.tapPlacement
                    ? buttonRect
                    : { left: 0, top: 0, right: 0, bottom: 0 };
            };
            HTMLButtonElement.prototype.getBoundingClientRect = () => buttonRect;
            palette._makeBlockFromProtoblock = jest.fn();
            palette.hideMenu = jest.fn();
            try {
                const select = () =>
                    palette._selectForPlacement(
                        { dockTypes: ["in"] },
                        { staticLabels: ["note"], docks: [[0, 0]], modname: "note" },
                        image
                    );
                expect(select()).toBe(true);
                const button = document.querySelector("[data-tap-placement] button");
                expect(button.getAttribute("aria-label")).toBe("Place note — start");
                expect(document.activeElement).toBe(button);
                const escape = new KeyboardEvent("keydown", {
                    key: "Escape",
                    bubbles: true,
                    cancelable: true
                });
                button.dispatchEvent(escape);
                expect(escape.defaultPrevented).toBe(true);
                expect(button.isConnected).toBe(false);
                expect(document.activeElement).toBe(row);

                expect(select()).toBe(true);
                document.activeElement.click();
                expect(palette._makeBlockFromProtoblock).toHaveBeenCalled();
            } finally {
                HTMLElement.prototype.getBoundingClientRect = originalRect;
                delete HTMLButtonElement.prototype.getBoundingClientRect;
                palettes._cancelPlacement?.();
                row.remove();
            }
        });

        test("tap placement shows the eight nearest visible docks", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const points = [
                [500, 500],
                [400, 500],
                [600, 500],
                [500, 400],
                [500, 600],
                [300, 500],
                [700, 500],
                [500, 300],
                [500, 700],
                [100, 100]
            ];
            mockActivity.stage = new EventTarget();
            mockActivity.blocksContainer = { x: 0, y: 0 };
            mockActivity.stageX = 500;
            mockActivity.stageY = 500;
            mockActivity.blocks.blockList = points.map(([x, y], index) => ({
                docks: [[0, 0, "out"]],
                container: {
                    localToGlobal: () => ({ x: x + mockActivity.blocksContainer.x, y })
                },
                protoblock: {},
                name: `target-${index}`
            }));
            mockActivity.blocks.blockScale = 1;
            mockActivity.blocks.isLoading = () => false;
            mockActivity.blocks.blockDragController = {
                getEmptyDockTargets: () =>
                    points.map((_, targetBlock) => ({ targetBlock, connectionIndex: 0 }))
            };
            mockActivity.canvas = {
                width: 1000,
                height: 1000,
                getBoundingClientRect: () => ({
                    left: 0,
                    top: 0,
                    right: 1000,
                    bottom: 1000,
                    width: 1000,
                    height: 1000
                })
            };
            const image = document.createElement("img");
            const row = document.createElement("tr");
            row.appendChild(image);
            document.body.appendChild(row);
            const originalRect = HTMLButtonElement.prototype.getBoundingClientRect;
            HTMLButtonElement.prototype.getBoundingClientRect = function () {
                const left = Number.parseFloat(this.style.left);
                const top = Number.parseFloat(this.style.top);
                return { left, top, right: left + 64, bottom: top + 48 };
            };

            try {
                expect(
                    palette._selectForPlacement(
                        { dockTypes: ["in"] },
                        { staticLabels: ["note"], docks: [[0, 0]], modname: "note" },
                        image
                    )
                ).toBe(true);
                const labels = Array.from(
                    document.querySelectorAll("[data-tap-placement] button"),
                    button => button.getAttribute("aria-label")
                );
                expect(labels).toHaveLength(8);
                expect(labels).not.toContain("Place note — target-8");
                expect(labels).not.toContain("Place note — target-9");

                mockActivity.blocksContainer.x = 500;
                mockActivity.stage.dispatchEvent(new Event("drawend"));
                expect(row.getAttribute("aria-pressed")).toBe("true");
                expect(
                    document.querySelector('[aria-label="Place note — target-9"]')
                ).not.toBeNull();
                expect(document.querySelector('[aria-label="Place note — target-0"]')).toBeNull();
            } finally {
                HTMLButtonElement.prototype.getBoundingClientRect = originalRect;
                palettes._cancelPlacement?.();
                row.remove();
            }
        });

        test("hide and show toggle menu", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            palette.hideMenu = jest.fn();
            palette.showMenu = jest.fn();

            palette.hide();
            palette.show();

            expect(palette.hideMenu).toHaveBeenCalled();
            expect(palette.showMenu).toHaveBeenCalledWith(true);
        });

        test("_hideMenuItems hides search widget and removes palette body", () => {
            const paletteBody = { remove: jest.fn() };
            global.docById = jest.fn(id => {
                if (id === "PaletteBody") return paletteBody;
                return null;
            });
            palettes.add("search");
            const palette = palettes.dict.search;

            palette._hideMenuItems();

            expect(mockActivity.hideSearchWidget).toHaveBeenCalledWith(true);
            expect(paletteBody.remove).toHaveBeenCalled();
        });

        test("setupGrabScroll updates scrollTop on drag", () => {
            const paletteList = { scrollTop: 100 };
            document.body.style.cursor = "default";

            palettes.add("test");
            const palette = palettes.dict.test;
            palette.setupGrabScroll(paletteList);

            paletteList.onmousedown({ clientY: 10 });
            paletteList.onmousemove({ clientY: 5 });

            expect(paletteList.scrollTop).toBe(105);
            paletteList.onmouseup();
            expect(document.body.style.cursor).toBe("default");
        });

        test("remove deletes protoList entry and model block", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const protoBlock = { name: "nameddo" };
            palette.protoList = [protoBlock];
            palette.model.blocks = [{ blkname: "nameddo", modname: "myAction" }];

            palette.remove(protoBlock, "myAction");

            expect(palette.protoList).toEqual([]);
            expect(palette.model.blocks).toEqual([]);
        });

        test("remove deletes storein model block", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const protoBlock = { name: "storein" };
            palette.protoList = [protoBlock];
            palette.model.blocks = [{ blkname: "storein", modname: "store in box1" }];

            palette.remove(protoBlock, "box1");

            expect(palette.model.blocks).toEqual([]);
        });

        test("remove deletes custom storein2 and namedbox model blocks without removing built-in namedbox", () => {
            palettes.add("boxes");
            const palette = palettes.dict.boxes;
            const builtInNamedbox = { name: "namedbox", defaults: [] };
            const customStorein2 = {
                name: "storein2",
                defaults: ["score"],
                staticLabels: ["score"]
            };
            const customNamedbox = {
                name: "namedbox",
                defaults: ["score"],
                staticLabels: ["score"]
            };
            const customLiterallyNamedbox = {
                name: "namedbox",
                defaults: ["namedbox"],
                staticLabels: ["namedbox"]
            };

            palette.protoList = [
                builtInNamedbox,
                customStorein2,
                customNamedbox,
                customLiterallyNamedbox
            ];
            palette.model.blocks = [
                {
                    blkname: "namedbox",
                    modname: "namedbox",
                    label: "box",
                    protoblock: builtInNamedbox
                },
                {
                    blkname: "storein2",
                    modname: "store in2 score",
                    label: "store in score",
                    protoblock: customStorein2
                },
                {
                    blkname: "namedbox",
                    modname: "score",
                    label: "score",
                    protoblock: customNamedbox
                },
                {
                    blkname: "namedbox",
                    modname: "namedbox",
                    label: "box",
                    protoblock: customLiterallyNamedbox
                }
            ];

            palette.remove(customStorein2, "score");
            palette.remove(customNamedbox, "score");
            palette.remove(customLiterallyNamedbox, "namedbox");

            expect(palette.protoList).toEqual([builtInNamedbox]);
            expect(palette.model.blocks).toEqual([
                {
                    blkname: "namedbox",
                    modname: "namedbox",
                    label: "box",
                    protoblock: builtInNamedbox
                }
            ]);
        });

        test("add ignores duplicates", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const protoBlock = { name: "box" };

            palette.add(protoBlock);
            palette.add(protoBlock);

            expect(palette.protoList.length).toBe(1);
        });

        test("makeBlockFromSearch creates block and hides search", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const protoblk = { name: "box", defaults: ["box1"] };
            mockActivity.blocks.blockList = [];
            mockActivity.blocks.makeBlock = jest.fn(() => "newBlock");
            const callback = jest.fn();

            palette.makeBlockFromSearch(protoblk, "box", callback);

            expect(mockActivity.blocks.makeBlock).toHaveBeenCalledWith("box", "box1");
            expect(callback).toHaveBeenCalledWith("newBlock");
            expect(mockActivity.hideSearchWidget).toHaveBeenCalled();
        });

        test("_makeBlockFromPalette handles null protoblk", () => {
            palettes.add("test");
            const palette = palettes.dict.test;

            const result = palette._makeBlockFromPalette(null, "box", jest.fn());

            expect(result).toBeUndefined();
        });

        test("_makeBlockFromPalette uses namedbox default when undefined", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            mockActivity.blocks.blockList = [];
            mockActivity.blocks.makeBlock = jest.fn(() => "created");
            const callback = jest.fn();

            const protoblk = { name: "namedbox", defaults: [undefined] };
            const result = palette._makeBlockFromPalette(protoblk, "namedbox", callback);

            expect(mockActivity.blocks.makeBlock).toHaveBeenCalledWith("namedbox", "box");
            expect(callback).toHaveBeenCalledWith("created");
            expect(result).toBe("created");
        });

        test("_makeBlockFromPalette calls macro path", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const callback = jest.fn();
            const protoblk = { name: "box", defaults: ["box1"] };

            mockActivity.blocks.blockList = [{}, {}];
            const originalBlockIsMacro = global.blockIsMacro;
            global.blockIsMacro = jest.fn(() => true);
            palette._makeBlockFromProtoblock = jest.fn();

            palette._makeBlockFromPalette(protoblk, "box", callback);

            expect(palette._makeBlockFromProtoblock).toHaveBeenCalledWith(
                protoblk,
                true,
                "box1",
                null,
                100,
                100
            );
            expect(callback).toHaveBeenCalledWith(2);
            global.blockIsMacro = originalBlockIsMacro;
        });

        test("_makeBlockFromPalette uses plugin macro path", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const callback = jest.fn();
            const protoblk = { name: "box", defaults: ["box1"] };

            mockActivity.blocks.blockList = [{}, {}];
            const originalBlockIsMacro = global.blockIsMacro;
            global.blockIsMacro = jest.fn(() => false);
            palettes.pluginMacros = { box1: [[0, "box", 0, 0, [null]]] };
            palette._makeBlockFromProtoblock = jest.fn();

            const result = palette._makeBlockFromPalette(protoblk, "box", callback);

            expect(palette._makeBlockFromProtoblock).toHaveBeenCalled();
            expect(callback).toHaveBeenCalledWith(2);
            expect(result).toBe(2);
            global.blockIsMacro = originalBlockIsMacro;
        });

        test("_makeBlockFromPalette handles specific block types", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            mockActivity.blocks.blockList = [];
            mockActivity.blocks.makeBlock = jest.fn(() => "blk");
            const callback = jest.fn();

            palette._makeBlockFromPalette({ name: "do", defaults: ["act"] }, "do", callback);
            expect(mockActivity.blocks.makeBlock).toHaveBeenCalledWith("do", "act");

            palette._makeBlockFromPalette(
                { name: "storein2", defaults: ["box1"], staticLabels: ["Box A"] },
                "storein2",
                callback
            );
            expect(mockActivity.blocks.makeBlock).toHaveBeenCalledWith("storein2", "Box A");

            palette._makeBlockFromPalette(
                { name: "namedarg", defaults: ["argX"] },
                "namedarg",
                callback
            );
            expect(mockActivity.blocks.makeBlock).toHaveBeenCalledWith("namedarg", "argX");

            palette._makeBlockFromPalette(
                { name: "nameddo", defaults: [undefined] },
                "nameddo",
                callback
            );
            expect(mockActivity.blocks.makeBlock).toHaveBeenCalledWith("nameddo", "action");

            palette._makeBlockFromPalette(
                { name: "nameddoArg", defaults: ["doArg"] },
                "nameddoArg",
                callback
            );
            expect(mockActivity.blocks.makeBlock).toHaveBeenCalledWith("nameddoArg", "doArg");

            palette._makeBlockFromPalette(
                { name: "namedcalc", defaults: ["calcAction"] },
                "namedcalc",
                callback
            );
            expect(mockActivity.blocks.makeBlock).toHaveBeenCalledWith("namedcalc", "calcAction");

            palette._makeBlockFromPalette(
                { name: "namedcalcArg", defaults: ["calcArg"] },
                "namedcalcArg",
                callback
            );
            expect(mockActivity.blocks.makeBlock).toHaveBeenCalledWith("namedcalcArg", "calcArg");

            palette._makeBlockFromPalette(
                { name: "outputtools", defaults: [undefined] },
                "outputtools",
                callback
            );
            expect(mockActivity.blocks.makeBlock).toHaveBeenCalledWith(
                "outputtools",
                "letter class"
            );

            palette._makeBlockFromPalette(
                { name: "outputtools", defaults: ["letters"] },
                "outputtools",
                callback
            );
            expect(mockActivity.blocks.makeBlock).toHaveBeenCalledWith("outputtools", "letters");

            palette._makeBlockFromPalette({ name: "custom" }, "nameddo", callback);
            expect(mockActivity.blocks.makeBlock).toHaveBeenCalledWith("nameddo", "action");

            palette._makeBlockFromPalette({ name: "custom" }, "customblk", callback);
            expect(mockActivity.blocks.makeBlock).toHaveBeenCalledWith("customblk", "__NOARG__");
        });

        test("_makeBlockFromPalette skips single-block creation while loading and resumes once idle", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const callback = jest.fn();
            let loading = true;
            mockActivity.blocks.blockList = [];
            mockActivity.blocks.isLoading = jest.fn(() => loading);
            mockActivity.blocks.makeBlock = jest.fn(() => 0);
            global.blockIsMacro = jest.fn(() => false);
            palettes.pluginMacros = {};

            const blocked = palette._makeBlockFromPalette({ name: "forward" }, "forward", callback);
            expect(blocked).toBeNull();
            expect(mockActivity.blocks.makeBlock).not.toHaveBeenCalled();
            expect(callback).not.toHaveBeenCalled();

            loading = false;
            const created = palette._makeBlockFromPalette({ name: "forward" }, "forward", callback);
            expect(created).toBe(0);
            expect(mockActivity.blocks.makeBlock).toHaveBeenCalledWith("forward", "__NOARG__");
            expect(callback).toHaveBeenCalledWith(0);
        });

        test("_makeBlockFromProtoblock skips non-macro creation while loading and resumes once idle", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const protoblk = { name: "box" };
            const onCreated = jest.fn();
            let loading = true;

            global.getMacroExpansion = jest.fn(() => null);
            palettes.pluginMacros = {};
            palette._makeBlockFromPalette = jest.fn(() => 0);
            mockActivity.palettes = palettes;
            mockActivity.blocks = {
                blockList: [{ container: { x: 0, y: 0 } }],
                isLoading: jest.fn(() => loading),
                runAfterLoad: callback => callback(),
                moveBlock: jest.fn(),
                actionHistory: [],
                redoActionHistory: [],
                isUndoingOrRedoing: false,
                dragStartX: 10,
                dragStartY: 20
            };

            palette._makeBlockFromProtoblock(protoblk, true, "box", null, 10, 20, onCreated);
            expect(palette._makeBlockFromPalette).not.toHaveBeenCalled();
            expect(mockActivity.blocks.moveBlock).not.toHaveBeenCalled();
            expect(onCreated).not.toHaveBeenCalled();

            loading = false;
            palette._makeBlockFromProtoblock(protoblk, true, "box", null, 10, 20, onCreated);
            expect(palette._makeBlockFromPalette).toHaveBeenCalledTimes(1);
            expect(mockActivity.blocks.moveBlock).toHaveBeenCalledTimes(1);
            expect(onCreated).toHaveBeenCalledWith(0);
        });

        test("_makeBlockFromProtoblock runs drag-group callback", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const protoblk = { name: "box", defaults: ["box1"] };

            mockActivity.palettes = palettes;
            mockActivity.blocks = {
                blockList: [{ container: { x: 0, y: 0 } }],
                dragGroup: [0, 1],
                makeBlock: jest.fn(() => 0),
                findDragGroup: jest.fn(),
                moveBlockRelative: jest.fn(),
                blockMoved: jest.fn(),
                checkBounds: jest.fn(),
                findTopBlock: jest.fn(() => 0),
                moveBlock: jest.fn()
            };
            global.blockIsMacro = jest.fn(() => false);
            global.getMacroExpansion = jest.fn(() => null);
            palettes.pluginMacros = {};

            palette._makeBlockFromProtoblock(protoblk, true, "box", null, 10, 20);

            expect(mockActivity.blocks.findDragGroup).toHaveBeenCalledWith(0);
            expect(mockActivity.blocks.moveBlockRelative).toHaveBeenCalledTimes(2);
            expect(mockActivity.blocks.blockMoved).toHaveBeenCalledWith(0);
            expect(mockActivity.blocks.checkBounds).toHaveBeenCalled();
            expect(mockActivity.blocks.moveBlock).toHaveBeenCalled();
        });

        test("_makeBlockFromProtoblock is a no-op for a rejected plugin macro", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const protoblk = { name: "box", defaults: ["box1"] };

            mockActivity.palettes = palettes;
            mockActivity.blocks = {
                blockList: [],
                loadNewBlocks: jest.fn(),
                makeBlock: jest.fn(() => 0),
                findTopBlock: jest.fn(() => 0)
            };
            global.blockIsMacro = jest.fn(() => false);
            global.getMacroExpansion = jest.fn(() => null);
            const fromPalette = jest.spyOn(palette, "_makeBlockFromPalette");

            // 0 and [] are invalid macro data; each used to bounce between
            // _makeBlockFromProtoblock and _makeBlockFromPalette until the stack blew.
            for (const bad of [0, []]) {
                palettes.pluginMacros = { box1: bad };
                expect(() =>
                    palette._makeBlockFromProtoblock(protoblk, true, "box1", null, 10, 20)
                ).not.toThrow();
            }

            expect(fromPalette).not.toHaveBeenCalled();
            expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
            expect(mockActivity.blocks.makeBlock).not.toHaveBeenCalled();
        });

        test("makeBlockFromSearch skips the callback for a rejected plugin macro", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const protoblk = { name: "box", defaults: ["box1"] };

            mockActivity.palettes = palettes;
            mockActivity.blocks = {
                blockList: [],
                loadNewBlocks: jest.fn(),
                makeBlock: jest.fn(() => 0),
                findTopBlock: jest.fn(() => 0)
            };
            global.blockIsMacro = jest.fn(() => false);
            global.getMacroExpansion = jest.fn(() => null);
            const callback = jest.fn();

            for (const bad of [0, [], [[]], [[0]]]) {
                palettes.pluginMacros = { box1: bad };
                expect(() => palette.makeBlockFromSearch(protoblk, "box1", callback)).not.toThrow();
            }

            expect(callback).not.toHaveBeenCalled();
            expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        });

        test("makeBlockFromSearch skips the callback when a built-in macro name is rejected", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            // A plugin key that collides with a built-in macro name which has no
            // BUILTINMACROS entry takes the blockIsMacro branch.
            const protoblk = { name: "oneOf", defaults: [] };

            mockActivity.palettes = palettes;
            mockActivity.blocks = {
                blockList: [],
                loadNewBlocks: jest.fn(),
                makeBlock: jest.fn(() => 0),
                findTopBlock: jest.fn(() => 0)
            };
            global.blockIsMacro = jest.fn(() => true);
            global.getMacroExpansion = jest.fn(() => null);
            const callback = jest.fn();

            for (const bad of [0, []]) {
                palettes.pluginMacros = { oneOf: bad };
                expect(() =>
                    palette.makeBlockFromSearch(protoblk, "oneOf", callback)
                ).not.toThrow();
            }

            expect(callback).not.toHaveBeenCalled();
            expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        });

        test("a rejected plugin macro does not block a saved My Blocks macro", () => {
            palettes.add("myblocks");
            const palette = palettes.dict.myblocks;
            const protoblk = { name: "macro_tune", defaults: [] };

            mockActivity.palettes = palettes;
            mockActivity.macroDict = { tune: [[0, "start", 0, 0, [null]]] };
            mockActivity.blocks = {
                blockList: [
                    {
                        container: { x: 1000, y: 0 },
                        collapsed: false,
                        trash: false,
                        collapseToggle: jest.fn()
                    }
                ],
                _loadInProgress: false,
                loadNewBlocks: jest.fn(),
                makeBlock: jest.fn(() => 0),
                findTopBlock: jest.fn(() => 0)
            };
            global.blockIsMacro = jest.fn(() => false);
            global.getMacroExpansion = jest.fn(() => null);
            palettes.pluginMacros = { macro_tune: 0 };

            palette._makeBlockFromProtoblock(protoblk, true, "macro_tune", null, 10, 20);

            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalledWith([
                [0, "start", 10, 20, [null]]
            ]);
        });

        test("hideMenu removes outside click listener", () => {
            const palDiv = { childNodes: [{ style: {} }], removeChild: jest.fn() };
            global.docById = jest.fn(id => {
                if (id === "palette") return palDiv;
                return null;
            });

            palettes.add("test");
            const palette = palettes.dict.test;
            const outsideListener = jest.fn();
            palette._outsideClickListener = outsideListener;
            const removeListenerSpy = jest.spyOn(document, "removeEventListener");

            palette.hideMenu();

            expect(removeListenerSpy).toHaveBeenCalledWith("click", outsideListener);
        });

        test("showMenu creates header and menu container", () => {
            const palDiv = {
                childNodes: [{ style: {} }],
                children: [{ offsetWidth: 180 }],
                offsetLeft: 0,
                offsetTop: 0,
                style: {},
                parentNode: { appendChild: jest.fn() }
            };
            const paletteBody = {
                appendChild: jest.fn(),
                style: {},
                childNodes: [{ style: {} }, { style: {} }],
                children: [
                    {
                        insertRow: jest.fn(() => ({
                            style: {},
                            innerHTML: "",
                            textContent: "",
                            appendChild: jest.fn(),
                            children: [{ style: {}, appendChild: jest.fn() }]
                        }))
                    },
                    {}
                ]
            };
            paletteBody.childNodes[1].getBoundingClientRect = jest.fn(() => ({ top: 180 }));
            const elementFactory = tag => {
                if (tag === "table") return paletteBody;
                return {
                    style: {},
                    removeAttribute: jest.fn(),
                    setAttribute: jest.fn(),
                    appendChild: jest.fn(),
                    children: [],
                    classList: createClassListMock()
                };
            };
            global.document.createElement = jest.fn(elementFactory);
            global.docById = jest.fn(id => {
                if (id === "palette") return palDiv;
                if (id === "PaletteBody") return null;
                if (id === "PaletteBody_items") return paletteBody.childNodes[1];
                return null;
            });

            palettes.add("test");
            const palette = palettes.dict.test;
            palette._showMenuItems = jest.fn();

            palette.showMenu(true);

            expect(palDiv.parentNode.appendChild).toHaveBeenCalledWith(paletteBody);
            expect(palette.menuContainer).toBe(paletteBody);
            expect(palette._showMenuItems).toHaveBeenCalled();
        });

        test("showMenu sizes the scrollable body from its rendered top", () => {
            const paletteItems = {
                style: {},
                classList: createClassListMock(),
                getBoundingClientRect: jest.fn(() => ({ top: 180 }))
            };
            const paletteBody = {
                appendChild: jest.fn(),
                style: {},
                childNodes: [{ style: {} }, paletteItems],
                children: [
                    {
                        insertRow: jest.fn(() => ({
                            style: {},
                            appendChild: jest.fn(),
                            children: [{ style: {}, appendChild: jest.fn() }]
                        })),
                        classList: { add: jest.fn() }
                    }
                ]
            };
            const paletteParent = { appendChild: jest.fn() };
            const palDiv = {
                childNodes: [{ style: {} }],
                children: [{ offsetWidth: 180 }],
                offsetLeft: 0,
                offsetTop: 0,
                style: {},
                parentNode: paletteParent
            };

            global.document.createElement = jest.fn(tag => {
                if (tag === "table") return paletteBody;
                if (tag === "tbody") return paletteItems;
                return {
                    style: {},
                    classList: createClassListMock(),
                    children: [],
                    appendChild: jest.fn(),
                    removeAttribute: jest.fn(),
                    setAttribute: jest.fn()
                };
            });
            global.docById = jest.fn(id => {
                if (id === "palette") return palDiv;
                if (id === "PaletteBody") return null;
                if (id === "PaletteBody_items") return paletteItems;
                return null;
            });
            Object.defineProperty(window, "innerHeight", { value: 900, configurable: true });

            palettes.add("test");
            const palette = palettes.dict.test;
            palette._showMenuItems = jest.fn();

            palette.showMenu(true);

            expect(paletteItems.style.height).toBe("calc(100vh - 180px)");
            expect(paletteItems.style.maxHeight).toBe("calc(100vh - 180px)");
            expect(paletteItems.style.overflow).toBe("auto");
            expect(paletteItems.style.overflowX).toBe("hidden");
            expect(paletteItems.style.boxSizing).toBe("border-box");
            expect(paletteItems.style.padding).toBe("8px");
        });

        test("showMenu removes existing PaletteBody if present", () => {
            const mockRemove = jest.fn();
            const existingBody = { remove: mockRemove };
            const palDiv = {
                childNodes: [{ style: {} }],
                children: [{ offsetWidth: 180 }],
                offsetLeft: 0,
                offsetTop: 0,
                style: {},
                parentNode: { appendChild: jest.fn() }
            };
            const paletteBody = {
                appendChild: jest.fn(),
                style: {},
                childNodes: [{ style: {} }, { style: {} }],
                children: [
                    {
                        insertRow: jest.fn(() => ({
                            style: {},
                            appendChild: jest.fn(),
                            children: [{ style: {}, appendChild: jest.fn() }]
                        })),
                        classList: { add: jest.fn() }
                    },
                    {}
                ]
            };
            global.document.createElement = jest.fn(tag =>
                tag === "table"
                    ? paletteBody
                    : {
                          style: {},
                          classList: createClassListMock(),
                          children: [],
                          appendChild: jest.fn(),
                          removeAttribute: jest.fn(),
                          setAttribute: jest.fn()
                      }
            );
            global.docById = jest.fn(id => {
                if (id === "palette") return palDiv;
                if (id === "PaletteBody") return existingBody;
                return null;
            });

            palettes.add("testRemove");
            const palette = palettes.dict.testRemove;
            palette._showMenuItems = jest.fn();

            palette.showMenu(false);

            expect(mockRemove).toHaveBeenCalled();
        });

        test("showMenu drops the outside click listener of the menu open before it", () => {
            const palDiv = {
                childNodes: [{ style: {} }],
                children: [{ offsetWidth: 180 }],
                offsetLeft: 0,
                offsetTop: 0,
                style: {},
                parentNode: { appendChild: jest.fn() }
            };
            const paletteBody = {
                appendChild: jest.fn(),
                style: {},
                childNodes: [{ style: {} }, { style: {} }],
                children: [
                    {
                        insertRow: jest.fn(() => ({
                            style: {},
                            appendChild: jest.fn(),
                            children: [{ style: {}, appendChild: jest.fn() }]
                        })),
                        classList: { add: jest.fn() }
                    },
                    {}
                ]
            };
            global.document.createElement = jest.fn(tag =>
                tag === "table"
                    ? paletteBody
                    : {
                          style: {},
                          children: [],
                          appendChild: jest.fn(),
                          removeAttribute: jest.fn(),
                          setAttribute: jest.fn(),
                          classList: { add: jest.fn() }
                      }
            );
            global.docById = jest.fn(id => (id === "palette" ? palDiv : null));

            palettes.add("rhythm");
            palettes.add("meter");
            const rhythm = palettes.dict.rhythm;
            const meter = palettes.dict.meter;
            meter._showMenuItems = jest.fn();

            // Rhythm is open and listening for a click outside its menu.
            const hideRhythm = jest.fn();
            rhythm._outsideClickListener = () => hideRhythm();
            document.addEventListener("click", rhythm._outsideClickListener);

            // The user clicks Meter: its menu opens, then the click reaches the document.
            meter.showMenu(true);
            document.body.dispatchEvent(new MouseEvent("click", { bubbles: true }));

            // Rhythm's listener must not fire, or it would remove the Meter menu.
            expect(hideRhythm).not.toHaveBeenCalled();
            expect(rhythm._outsideClickListener).toBeNull();
            if (meter._outsideClickListener) {
                document.removeEventListener("click", meter._outsideClickListener);
            }
        });

        test("_hideMenuItems does not throw when PaletteBody is absent", () => {
            global.docById = jest.fn(() => null);
            palettes.add("testAbsent");
            const palette = palettes.dict.testAbsent;

            expect(() => palette._hideMenuItems()).not.toThrow();
        });

        test("scrollEvent scrolls the open block list and scrollDiff mirrors it", () => {
            const paletteItems = { scrollTop: 0 };
            global.docById = jest.fn(id => (id === "PaletteBody_items" ? paletteItems : null));
            palettes.add("test");
            const palette = palettes.dict.test;

            palette.scrollEvent(-20, 1); // arrow down: list moves up
            expect(paletteItems.scrollTop).toBe(20);
            expect(palette.scrollDiff).toBe(-20);

            palette.scrollEvent(-palette.scrollDiff, 1); // home: back to the top
            expect(paletteItems.scrollTop).toBe(0);
        });

        test("scrollEvent is a no-op when no palette menu is open", () => {
            global.docById = jest.fn(() => null);
            palettes.add("test");
            expect(() => palettes.dict.test.scrollEvent(-20, 1)).not.toThrow();
            expect(palettes.dict.test.scrollDiff).toBe(0);
        });

        test("_showMenuItems renders a basic block", () => {
            const paletteList = document.createElement("table");

            const realCreate = REAL_CREATE_ELEMENT;

            document.createElement = jest.fn(tag => {
                if (tag === "img") {
                    const img = realCreate.call(document, "img");
                    img.width = 50;
                    img.style = {};
                    img.style = {};
                    return img;
                }
                return realCreate.call(document, tag);
            });

            global.docById = jest.fn(id => {
                if (id === "PaletteBody_items") return paletteList;
                return null;
            });

            palettes.add("test");
            const palette = palettes.dict.test;

            palette.protoList = [{ name: "box" }];

            palette.model.update = jest.fn(() => {
                palette.model.blocks = [
                    {
                        blkname: "box",
                        modname: "box",
                        artwork: "<svg></svg>",
                        hidden: false,
                        image: false
                    }
                ];
            });

            palette._showMenuItems();
            expect(paletteList.children.length).toBeGreaterThan(0);
        });

        test("_showMenuItems handles image blocks and drag events", () => {
            const previousRaf = window.requestAnimationFrame;
            const previousCancelRaf = window.cancelAnimationFrame;
            let rafCallback = null;
            window.requestAnimationFrame = jest.fn(cb => {
                rafCallback = cb;
                return 456;
            });
            window.cancelAnimationFrame = jest.fn();

            try {
                let capturedImg;
                const paletteList = {
                    appendChild: jest.fn()
                };
                const realCreateFragment = document.createDocumentFragment;

                document.createDocumentFragment = jest.fn(() => {
                    return realCreateFragment.call(document);
                });

                global.docById = jest.fn(id => {
                    if (id === "PaletteBody_items") return paletteList;
                    return null;
                });

                const realCreate = REAL_CREATE_ELEMENT;

                document.createElement = jest.fn(tag => {
                    const el = realCreate.call(document, tag);

                    // Preserve upstream behavior for td
                    if (tag === "td") {
                        const originalAppend = el.appendChild;
                        el.appendChild = child => {
                            capturedImg = child;
                            return originalAppend.call(el, child);
                        };
                    }

                    // Preserve your img handling
                    if (tag === "img") {
                        el.width = 50;
                        el.style = {};
                    }

                    return el;
                });
                global.mediaPALETTE = "<svg></svg>";
                global.cameraPALETTE = "<svg></svg>";
                global.videoPALETTE = "<svg></svg>";
                mockActivity.pluginsImages = { customimg: "<svg></svg>" };
                jest.spyOn(document, "addEventListener").mockImplementation(() => {});
                jest.spyOn(document, "removeEventListener").mockImplementation(() => {});

                palettes.add("test");
                const palette = palettes.dict.test;
                mockActivity.blocksContainer = { x: 0, y: 0 };
                palette._makeBlockFromProtoblock = jest.fn();
                palette.protoList = [{ name: "media" }, { name: "customimg" }];
                palette.model.update = jest.fn(() => {
                    palette.model.blocks = [
                        {
                            blkname: "media",
                            modname: "media",
                            artwork: "<svg></svg>",
                            hidden: false,
                            image: true
                        },
                        {
                            blkname: "customimg",
                            modname: "customimg",
                            artwork: "<svg></svg>",
                            hidden: false,
                            image: true
                        }
                    ];
                });

                palette._showMenuItems();

                const img = capturedImg;
                expect(img).toBeDefined();
                img.offsetWidth = 10;
                img.offsetHeight = 10;
                document.body.appendChild = jest.fn();
                document.body.removeChild = jest.fn();

                img.onmouseover();
                expect(document.body.style.cursor).toBe("pointer");
                img.onmouseleave();
                expect(document.body.style.cursor).toBe("default");
                expect(img.ondragstart()).toBe(false);
                img.onmousedown({
                    pageX: 10,
                    pageY: 20,
                    preventDefault: jest.fn()
                });
                const mouseMoveHandler = document.addEventListener.mock.calls.find(
                    call => call[0] === "mousemove"
                )[1];
                mouseMoveHandler({
                    type: "mousemove",
                    pageX: 15,
                    pageY: 25,
                    preventDefault: jest.fn()
                });

                if (rafCallback) rafCallback();

                mouseMoveHandler({
                    type: "mousemove",
                    pageX: 20,
                    pageY: 30,
                    preventDefault: jest.fn()
                });

                const mouseUpHandler = document.addEventListener.mock.calls.find(
                    call => call[0] === "mouseup"
                )[1];
                mouseUpHandler({});
                expect(window.cancelAnimationFrame).toHaveBeenCalledWith(456);
            } finally {
                window.requestAnimationFrame = previousRaf;
                window.cancelAnimationFrame = previousCancelRaf;
            }
        });

        test("_showMenuItems handles touch drag", () => {
            const previousRaf = window.requestAnimationFrame;
            const previousCancelRaf = window.cancelAnimationFrame;
            let rafCallback = null;
            window.requestAnimationFrame = jest.fn(cb => {
                rafCallback = cb;
                return 789;
            });
            window.cancelAnimationFrame = jest.fn();

            try {
                let capturedImg;
                const paletteList = {
                    appendChild: jest.fn()
                };
                const realCreateFragment = document.createDocumentFragment;

                document.createDocumentFragment = jest.fn(() => {
                    return realCreateFragment.call(document);
                });

                global.docById = jest.fn(id => {
                    if (id === "PaletteBody_items") return paletteList;
                    return null;
                });

                const realCreate = REAL_CREATE_ELEMENT;

                document.createElement = jest.fn(tag => {
                    const el = realCreate.call(document, tag);

                    if (tag === "td") {
                        const originalAppend = el.appendChild;
                        el.appendChild = child => {
                            capturedImg = child;
                            return originalAppend.call(el, child);
                        };
                    }

                    if (tag === "img") {
                        el.width = 50;
                        el.style = {};
                    }

                    return el;
                });
                jest.spyOn(document, "addEventListener").mockImplementation(() => {});
                jest.spyOn(document, "removeEventListener").mockImplementation(() => {});

                palettes.add("test");
                const palette = palettes.dict.test;
                palette._makeBlockFromProtoblock = jest.fn();
                mockActivity.blocksContainer = { x: 0, y: 0 };
                palette.protoList = [{ name: "media" }];
                palette.model.update = jest.fn(() => {
                    palette.model.blocks = [
                        {
                            blkname: "media",
                            modname: "media",
                            artwork: "<svg></svg>",
                            hidden: false,
                            image: true
                        }
                    ];
                });

                palette._showMenuItems();

                const img = capturedImg;
                expect(img).toBeDefined();
                img.offsetWidth = 10;
                img.offsetHeight = 10;
                document.body.appendChild = jest.fn();
                document.body.removeChild = jest.fn();
                img.ontouchstart({
                    touches: [{ clientX: 10, clientY: 20 }],
                    preventDefault: jest.fn()
                });
                const touchMoveHandler = document.addEventListener.mock.calls.find(
                    call => call[0] === "touchmove"
                )[1];
                touchMoveHandler({
                    type: "touchmove",
                    touches: [{ clientX: 12, clientY: 22 }],
                    preventDefault: jest.fn()
                });

                if (rafCallback) rafCallback();

                touchMoveHandler({
                    type: "touchmove",
                    touches: [{ clientX: 15, clientY: 25 }],
                    preventDefault: jest.fn()
                });

                const touchEndHandler = document.addEventListener.mock.calls.find(
                    call => call[0] === "touchend"
                )[1];
                touchEndHandler({ changedTouches: [{}] });
                expect(window.cancelAnimationFrame).toHaveBeenCalledWith(789);
            } finally {
                window.requestAnimationFrame = previousRaf;
                window.cancelAnimationFrame = previousCancelRaf;
            }
        });

        test("_showMenuItems handles touchcancel cancellation without making block", () => {
            const previousRaf = window.requestAnimationFrame;
            const previousCancelRaf = window.cancelAnimationFrame;
            let rafCallback = null;
            window.requestAnimationFrame = jest.fn(cb => {
                rafCallback = cb;
                return 999;
            });
            window.cancelAnimationFrame = jest.fn();

            try {
                let capturedImg;
                const paletteList = {
                    appendChild: jest.fn()
                };
                const realCreateFragment = document.createDocumentFragment;

                document.createDocumentFragment = jest.fn(() => {
                    return realCreateFragment.call(document);
                });

                global.docById = jest.fn(id => {
                    if (id === "PaletteBody_items") return paletteList;
                    return null;
                });

                const realCreate = REAL_CREATE_ELEMENT;

                document.createElement = jest.fn(tag => {
                    const el = realCreate.call(document, tag);

                    if (tag === "td") {
                        const originalAppend = el.appendChild;
                        el.appendChild = child => {
                            capturedImg = child;
                            return originalAppend.call(el, child);
                        };
                    }

                    if (tag === "img") {
                        el.width = 50;
                        el.style = {};
                    }

                    return el;
                });
                jest.spyOn(document, "addEventListener").mockImplementation(() => {});
                jest.spyOn(document, "removeEventListener").mockImplementation(() => {});

                palettes.add("test");
                const palette = palettes.dict.test;
                palette._makeBlockFromProtoblock = jest.fn();
                mockActivity.blocksContainer = { x: 0, y: 0 };
                palette.protoList = [{ name: "media" }];
                palette.model.update = jest.fn(() => {
                    palette.model.blocks = [
                        {
                            blkname: "media",
                            modname: "media",
                            artwork: "<svg></svg>",
                            hidden: false,
                            image: true
                        }
                    ];
                });

                palette._showMenuItems();

                const img = capturedImg;
                expect(img).toBeDefined();
                img.offsetWidth = 10;
                img.offsetHeight = 10;
                document.body.appendChild = jest.fn();
                document.body.removeChild = jest.fn();
                img.ontouchstart({
                    touches: [{ clientX: 10, clientY: 20 }],
                    preventDefault: jest.fn()
                });
                const touchMoveHandler = document.addEventListener.mock.calls.find(
                    call => call[0] === "touchmove"
                )[1];
                touchMoveHandler({
                    type: "touchmove",
                    touches: [{ clientX: 12, clientY: 22 }],
                    preventDefault: jest.fn()
                });

                const touchCancelHandler = document.addEventListener.mock.calls.find(
                    call => call[0] === "touchcancel"
                )[1];
                expect(touchCancelHandler).toBeDefined();
                touchCancelHandler({ changedTouches: [{}] });

                expect(window.cancelAnimationFrame).toHaveBeenCalledWith(999);
                expect(palette._makeBlockFromProtoblock).not.toHaveBeenCalled();
                expect(document.removeEventListener).toHaveBeenCalledWith(
                    "touchcancel",
                    expect.any(Function)
                );
            } finally {
                window.requestAnimationFrame = previousRaf;
                window.cancelAnimationFrame = previousCancelRaf;
            }
        });

        test("_showMenuItems hides palette when mobile", () => {
            const paletteList = document.createElement("table");

            const palDiv = document.createElement("div");
            const child = document.createElement("div");
            child.style = {};
            palDiv.appendChild(child);

            global.docById = jest.fn(id => {
                if (id === "PaletteBody_items") return paletteList;
                if (id === "palette") return palDiv;
                return null;
            });

            const realCreate = REAL_CREATE_ELEMENT;

            document.createElement = jest.fn(tag => {
                if (tag === "img") {
                    const img = realCreate.call(document, "img");
                    img.width = 50;
                    return img;
                }
                return realCreate.call(document, tag);
            });

            palettes.add("test");
            const palette = palettes.dict.test;

            palette.palettes.mobile = true;

            const hideSpy = jest.spyOn(palette, "hide");

            palette.protoList = [{ name: "box" }];

            palette.model.update = jest.fn(() => {
                palette.model.blocks = [
                    {
                        blkname: "box",
                        modname: "box",
                        artwork: "<svg></svg>",
                        hidden: false,
                        image: false
                    }
                ];
            });

            palette._showMenuItems();

            expect(hideSpy).toHaveBeenCalled();
        });

        test("_makeBlockFromProtoblock creates status macro", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const protoblk = {
                name: "status",
                macroFunc: jest.fn(() => [
                    [0, "status", 10, 20, [null, 1, 2]],
                    [1, "hidden", 0, 0, [0, 3]],
                    [2, "hiddennoflow", 0, 0, [0, null]],
                    [3, "print", 0, 0, [1, 4, null]],
                    [4, "beatvalue", 0, 0, [3]]
                ])
            };

            global.getMacroExpansion = jest.fn(() => [
                [0, "status", 10, 20, [null, 2, 1]],
                [1, "hiddennoflow", 0, 0, [0, null]],
                [2, "print", 0, 0, [0, 3, 5]],
                [3, ["outputtools", { value: "letter class" }], 0, 0, [2, 4]],
                [4, "currentpitch", 0, 0, [3]],
                [5, "print", 0, 0, [2, 6, 7]],
                [6, "beatvalue", 0, 0, [5]],
                [7, "print", 0, 0, [5, 8, 9]],
                [8, "measurevalue", 0, 0, [7]],
                [9, "print", 0, 0, [7, 10, 11]],
                [10, "elapsednotes", 0, 0, [9]],
                [11, "print", 0, 0, [9, 12, null]],
                [12, "bpmfactor", 0, 0, [11]]
            ]);
            mockActivity.palettes = palettes;
            const collapseToggle = jest.fn();
            mockActivity.blocks = {
                blockList: [],
                dragGroup: [],
                findDragGroup: jest.fn(),
                moveBlockRelative: jest.fn(),
                blockMoved: jest.fn(),
                checkBounds: jest.fn(),
                loadNewBlocks: jest.fn(blocks => {
                    if (!blocks) {
                        mockActivity.blocks.blockList = [];
                        return;
                    }
                    mockActivity.blocks.blockList = blocks.map(block => {
                        const blockName = Array.isArray(block[1]) ? block[1][0] : block[1];
                        const value = Array.isArray(block[1]) ? block[1][1] : null;

                        return {
                            name: blockName,
                            value,
                            privateData: value && value.value ? value.value : undefined,
                            connections: block[4],
                            container: { x: 0, y: 0 },
                            collapseToggle
                        };
                    });
                }),
                findTopBlock: jest.fn(() => 0),
                moveBlock: jest.fn()
            };
            global.StatusMatrix = jest.fn(() => ({
                init: jest.fn(),
                updateAll: jest.fn()
            }));
            mockActivity.logo = {
                statusMatrix: null,
                statusFields: [],
                inStatusMatrix: false,
                parseArg: jest.fn((logo, turtle, blk) => {
                    const block = mockActivity.blocks.blockList[blk];
                    logo.statusFields.push([
                        blk,
                        block.name === "outputtools" ? "outputtools" : block.name
                    ]);
                })
            };

            palette._makeBlockFromProtoblock(protoblk, true, "status", null, 10, 20);

            expect(global.getMacroExpansion).toHaveBeenCalledWith(mockActivity, "status", 10, 20);
            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalled();
            expect(mockActivity.blocks.moveBlock).toHaveBeenCalled();
            expect(mockActivity.logo.statusMatrix.init).toHaveBeenCalledWith(mockActivity);
            expect(mockActivity.logo.statusMatrix.updateAll).toHaveBeenCalled();
            expect(mockActivity.logo.statusFields).toEqual([
                [3, "outputtools"],
                [6, "beatvalue"],
                [8, "measurevalue"],
                [10, "elapsednotes"],
                [12, "bpmfactor"]
            ]);
        });

        test("_makeBlockFromProtoblock skips duplicate status", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const protoblk = {
                name: "status",
                macroFunc: jest.fn(() => [
                    [0, "status", 10, 20, [null, 1, 2]],
                    [1, "hidden", 0, 0, [0, null]],
                    [2, "hiddennoflow", 0, 0, [0, null]]
                ])
            };

            mockActivity.blocks = {
                blockList: [{ name: "status", trash: false }]
            };
            mockActivity.logo = { statusMatrix: null, statusFields: [] };
            global.StatusMatrix = jest.fn();

            palette._makeBlockFromProtoblock(protoblk, true, "status", null, 10, 20);

            expect(global.StatusMatrix).not.toHaveBeenCalled();
            expect(global.getMacroExpansion).not.toHaveBeenCalled();
        });

        test("_makeBlockFromProtoblock loads macro expansion", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const protoblk = { name: "box" };

            global.getMacroExpansion = jest.fn(() => [[0, "box", 0, 0, [null]]]);
            mockActivity.palettes = palettes;
            const collapseToggle = jest.fn();
            mockActivity.blocks = {
                blockList: [{ container: { x: 0, y: 0 } }],
                loadNewBlocks: jest.fn(blocks => {
                    if (!blocks) {
                        mockActivity.blocks.blockList = [];
                        return;
                    }
                    mockActivity.blocks.blockList = blocks.map(() => ({
                        container: { x: 0, y: 0 },
                        collapseToggle
                    }));
                }),
                findTopBlock: jest.fn(() => 0),
                moveBlock: jest.fn(),
                runAfterLoad: jest.fn()
            };

            const onCreated = jest.fn();
            palette._makeBlockFromProtoblock(protoblk, true, "box", null, 10, 20, onCreated);

            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalled();
            expect(mockActivity.blocks.moveBlock).toHaveBeenCalled();
            expect(onCreated).not.toHaveBeenCalled();
            mockActivity.blocks.runAfterLoad.mock.calls[0][0]();
            expect(onCreated).toHaveBeenCalledWith(0);
        });

        test("_makeBlockFromProtoblock loads plugin macro expansion", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const protoblk = { name: "box" };

            global.getMacroExpansion = jest.fn(() => null);
            palettes.pluginMacros = { box: [[0, "box", 0, 0, [null]]] };
            jest.spyOn(palettes, "getPluginMacroExpansion");
            mockActivity.palettes = palettes;
            const collapseToggle = jest.fn();
            mockActivity.blocks = {
                blockList: [{ container: { x: 0, y: 0 } }],
                loadNewBlocks: jest.fn(blocks => {
                    if (!blocks) {
                        mockActivity.blocks.blockList = [];
                        return;
                    }
                    mockActivity.blocks.blockList = blocks.map(() => ({
                        container: { x: 0, y: 0 },
                        collapseToggle
                    }));
                }),
                findTopBlock: jest.fn(() => 0),
                moveBlock: jest.fn()
            };

            palette._makeBlockFromProtoblock(protoblk, true, "box", null, 10, 20);

            expect(palettes.getPluginMacroExpansion).toHaveBeenCalled();
            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalled();
        });

        test("_makeBlockFromProtoblock loads myblocks macro", () => {
            jest.useFakeTimers();

            let capturedBlocks;
            const collapseToggle = jest.fn();

            mockActivity = {
                ...mockActivity,
                blocks: {
                    protoBlockDict: {},
                    makeBlock: jest.fn(() => ({})),

                    blockList: [{ container: { x: 0, y: 0 }, collapseToggle }],

                    loadNewBlocks: jest.fn(blocks => {
                        capturedBlocks = blocks;

                        mockActivity.blocks.blockList = blocks.map(() => ({
                            container: { x: 0, y: 0 },
                            collapseToggle
                        }));
                    }),

                    findTopBlock: jest.fn(() => 0),
                    moveBlock: jest.fn()
                }
            };

            mockActivity.palettes = palettes;
            mockActivity.macroDict = {
                testmacro: [
                    [0, "raw", 0, 0, [null]],
                    [1, ["text", "hi"], 0, 0, [0]],
                    [2, ["text", 5], 0, 0, [1]],
                    [3, ["number", { value: "7" }], 0, 0, [2]],
                    [4, ["number", "3"], 0, 0, [3]],
                    [5, ["number", 8], 0, 0, [4]],
                    [6, ["text", { value: "bye" }], 0, 0, [5]]
                ]
            };

            palettes.add("myblocks");
            const palette = palettes.dict.myblocks;
            palette.name = "myblocks";

            palette.activity = mockActivity;
            palettes.activity = mockActivity;

            const protoblk = { name: "macro_block" };

            palette._makeBlockFromProtoblock(protoblk, true, "macro_testmacro", null, 10, 20);

            jest.advanceTimersByTime(500);

            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalled();

            expect(capturedBlocks).toBeDefined();
            expect(capturedBlocks[0][1]).toBe("raw");
            expect(capturedBlocks[1][1]).toEqual(["text", "hi"]);
            expect(capturedBlocks[2][1]).toEqual(["text", "5"]);
            expect(capturedBlocks[3][1]).toEqual(["number", 7]);
            expect(capturedBlocks[4][1]).toEqual(["number", 3]);
            expect(capturedBlocks[5][1]).toEqual(["number", 8]);
            expect(capturedBlocks[6][1]).toEqual(["text", { value: "bye" }]);

            expect(collapseToggle).toHaveBeenCalled();
            expect(mockActivity.blocks.blockList.length).toBeGreaterThan(0);

            jest.useRealTimers();
        });

        test("_makeBlockFromProtoblock falls back to palette block creation", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const protoblk = { name: "box" };

            global.getMacroExpansion = jest.fn(() => null);
            palettes.pluginMacros = {};
            palette._makeBlockFromPalette = jest.fn(() => 0);
            mockActivity.palettes = palettes;
            mockActivity.blocks = {
                blockList: [{ container: { x: 0, y: 0 } }],
                moveBlock: jest.fn(),
                actionHistory: [],
                redoActionHistory: [{ type: "move", blockId: 0 }],
                isUndoingOrRedoing: false,
                dragStartX: 10,
                dragStartY: 20
            };

            palette._makeBlockFromProtoblock(protoblk, true, "box", null, 10, 20);

            expect(palette._makeBlockFromPalette).toHaveBeenCalled();
            expect(mockActivity.blocks.moveBlock).toHaveBeenCalled();
            expect(mockActivity.blocks.actionHistory).toEqual([{ type: "restore", blockId: 0 }]);
            expect(mockActivity.blocks.redoActionHistory).toEqual([]);
            expect(mockActivity.blocks.dragStartX).toBeUndefined();
            expect(mockActivity.blocks.dragStartY).toBeUndefined();
        });

        test("outside click listener hides menu", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            palette.menuContainer = { contains: jest.fn(() => false) };
            const hideSpy = jest.spyOn(palette, "hideMenu");
            const palDiv = { childNodes: [{ style: {} }], removeChild: jest.fn() };
            global.docById = jest.fn(id => (id === "palette" ? palDiv : null));

            palette._outsideClickListener = event => {
                if (palette.menuContainer && palette.menuContainer.contains(event.target)) {
                    return;
                }
                palette.hideMenu();
                document.removeEventListener("click", palette._outsideClickListener);
                palette._outsideClickListener = null;
            };

            palette._outsideClickListener({ target: {} });

            expect(hideSpy).toHaveBeenCalled();
        });
    });

    describe("showSelection method", () => {
        test("updates selected and unselected backgrounds", () => {
            global.window = { btoa: jest.fn(str => str) };
            global.Image = class {
                constructor() {
                    this.src = "";
                }
                setAttribute() {}
                removeAttribute() {}
            };
            const tr = {
                children: MULTIPALETTES.map(() => ({
                    children: [{ src: "" }, { style: { background: "" } }],
                    setAttribute: jest.fn()
                }))
            };

            palettes.showSelection(1, tr);

            expect(tr.children[1].children[1].style.background).toBe(
                platformColor.paletteLabelSelected
            );
            expect(tr.children[0].children[1].style.background).toBe(
                platformColor.paletteLabelBackground
            );
            expect(tr.children[1].setAttribute).toHaveBeenCalledWith("aria-selected", "true");
            expect(tr.children[0].setAttribute).toHaveBeenCalledWith("aria-selected", "false");
        });
    });

    describe("makePalettes method", () => {
        test("skips beginner palettes and empty myblocks", () => {
            const originalMultiPalettes = global.MULTIPALETTES;
            const originalSkipPalettes = global.SKIPPALETTES;

            global.MULTIPALETTES = [["heap", "myblocks", "rhythm"]];
            global.SKIPPALETTES = ["heap"];

            const listBody = { parentNode: { removeChild: jest.fn() } };
            const palette = {
                children: [
                    {
                        children: [
                            {},
                            {
                                children: [{}, listBody],
                                appendChild: jest.fn(() => ({}))
                            }
                        ]
                    }
                ]
            };
            global.docById = jest.fn(() => palette);
            global.document.createElement = jest.fn(() => ({}));

            mockActivity.beginnerMode = true;
            jest.spyOn(palettes, "makeSearchButton").mockImplementation(() => {});
            const makeButtonSpy = jest.spyOn(palettes, "makeButton").mockImplementation(() => {});
            jest.spyOn(palettes, "countProtoBlocks").mockReturnValue(0);

            palettes.makePalettes(0);

            expect(makeButtonSpy).toHaveBeenCalledTimes(1);
            expect(makeButtonSpy).toHaveBeenCalledWith(
                "rhythm",
                expect.any(Object),
                expect.any(Object)
            );

            global.MULTIPALETTES = originalMultiPalettes;
            global.SKIPPALETTES = originalSkipPalettes;
        });

        test("includes myblocks when it has blocks", () => {
            const originalMultiPalettes = global.MULTIPALETTES;
            global.MULTIPALETTES = [["myblocks"]];

            const listBody = { parentNode: { removeChild: jest.fn() } };
            const palette = {
                children: [
                    {
                        children: [
                            {},
                            {
                                children: [{}, listBody],
                                appendChild: jest.fn(() => ({}))
                            }
                        ]
                    }
                ]
            };
            global.docById = jest.fn(() => palette);
            global.document.createElement = jest.fn(() => ({}));

            jest.spyOn(palettes, "makeSearchButton").mockImplementation(() => {});
            const makeButtonSpy = jest.spyOn(palettes, "makeButton").mockImplementation(() => {});
            jest.spyOn(palettes, "countProtoBlocks").mockReturnValue(2);

            palettes.makePalettes(0);

            expect(makeButtonSpy).toHaveBeenCalledWith(
                "myblocks",
                expect.any(Object),
                expect.any(Object)
            );

            global.MULTIPALETTES = originalMultiPalettes;
        });
    });

    describe("_loadPaletteButtonHandler method", () => {
        test("search button opens search widget", () => {
            const row = {};
            const hideSpy = jest.spyOn(palettes, "_hideMenus");
            const showSpy = jest.spyOn(mockActivity, "showSearchWidget");

            palettes._loadPaletteButtonHandler("search", row);
            row.onmouseover();
            row.onclick();

            expect(document.body.style.cursor).toBe("text");
            expect(hideSpy).toHaveBeenCalled();
            expect(showSpy).toHaveBeenCalled();
        });

        test("palette button schedules showPalette on hover", () => {
            jest.useFakeTimers();
            const row = {};
            const showSpy = jest.spyOn(palettes, "showPalette").mockImplementation(() => {});

            palettes._loadPaletteButtonHandler("rhythm", row);
            row.onmouseover();
            jest.advanceTimersByTime(400);

            expect(document.body.style.cursor).toBe("pointer");
            expect(showSpy).toHaveBeenCalledWith("rhythm");

            jest.useRealTimers();
        });

        test("palette button cancels timeout on mouseout", () => {
            jest.useFakeTimers();
            const row = {};
            const showSpy = jest.spyOn(palettes, "showPalette").mockImplementation(() => {});

            palettes._loadPaletteButtonHandler("rhythm", row);
            row.onmouseover();
            row.onmouseout();
            jest.advanceTimersByTime(400);

            expect(showSpy).not.toHaveBeenCalled();

            jest.useRealTimers();
        });

        test("mouseup and mouseleave reset cursor", () => {
            const row = {};

            palettes._loadPaletteButtonHandler("rhythm", row);
            document.body.style.cursor = "pointer";

            row.onmouseup();
            expect(document.body.style.cursor).toBe("default");

            document.body.style.cursor = "pointer";
            row.onmouseleave();
            expect(document.body.style.cursor).toBe("default");
        });
    });

    describe("resetKeyboardNavigation method", () => {
        test("remembers the active palette without replacing it on a later reset", () => {
            palettes.activePalette = "rhythm";
            palettes.lastActivePalette = "pitch";

            palettes.resetKeyboardNavigation();
            expect(palettes.activePalette).toBeNull();
            expect(palettes.lastActivePalette).toBe("rhythm");

            palettes.resetKeyboardNavigation();
            expect(palettes.lastActivePalette).toBe("rhythm");
        });

        test("closes menus, clears keyboard focus, and cancels pending submenu opens", () => {
            jest.useFakeTimers();

            const row = {};
            const focused = {
                style: { backgroundColor: platformColor.hoverColor },
                dataset: { keyboardFocus: "true" }
            };
            const paletteElement = { blur: jest.fn() };
            const hideMenu = jest.fn();

            global.document.querySelectorAll = jest.fn(() => [focused]);
            global.docById = jest.fn(id => {
                if (id === "palette") {
                    return paletteElement;
                }
                return null;
            });

            palettes.dict = { rhythm: { hideMenu } };
            palettes._keyboardNavActive = true;
            palettes._navSection = "palette";
            palettes._navTypeIndex = 2;
            palettes._navBlockIndex = 3;
            palettes._navPaletteBlockIndex = 4;
            palettes.activePalette = "rhythm";

            const showSpy = jest.spyOn(palettes, "showPalette").mockImplementation(() => {});
            const hideMenusSpy = jest.spyOn(palettes, "_hideMenus").mockImplementation(() => {});

            palettes._loadPaletteButtonHandler("rhythm", row);
            row.onmouseover();
            palettes.resetKeyboardNavigation({ closeMenus: true, blur: true });
            jest.advanceTimersByTime(400);

            expect(hideMenu).toHaveBeenCalled();
            expect(hideMenusSpy).toHaveBeenCalled();
            expect(showSpy).not.toHaveBeenCalled();
            expect(focused.style.backgroundColor).toBe(platformColor.paletteBackground);
            expect(focused.dataset.keyboardFocus).toBeUndefined();
            expect(palettes._keyboardNavActive).toBe(false);
            expect(palettes._navSection).toBe("type");
            expect(palettes._navTypeIndex).toBe(0);
            expect(palettes._navBlockIndex).toBe(0);
            expect(palettes._navPaletteBlockIndex).toBe(0);
            expect(palettes.activePalette).toBeNull();
            expect(paletteElement.blur).toHaveBeenCalled();

            jest.useRealTimers();
        });
    });

    describe("_hideMenus method", () => {
        test("calls hideSearchWidget", () => {
            palettes._hideMenus();

            expect(mockActivity.hideSearchWidget).toHaveBeenCalledWith(true);
        });

        test("removes PaletteBody if it exists", () => {
            const mockRemove = jest.fn();
            global.docById = jest.fn(id => {
                if (id === "PaletteBody") {
                    return { parentNode: { removeChild: mockRemove } };
                }
                return null;
            });

            palettes._hideMenus();

            expect(mockRemove).toHaveBeenCalled();
        });
    });

    describe("updatePalettes method", () => {
        test("handles null showPalette parameter", () => {
            palettes.updatePalettes(null);
            // Should not throw
        });

        test("hides and shows palette when it exists and was open", () => {
            const mockHideMenu = jest.fn();
            const mockShow = jest.fn();
            palettes.dict = {
                testPalette: { hideMenu: mockHideMenu, show: mockShow }
            };
            global.docById = jest.fn(id => {
                if (id === "PaletteBody") return {};
                return { style: {} };
            });

            palettes.updatePalettes("testPalette");

            expect(mockHideMenu).toHaveBeenCalled();
            expect(mockShow).toHaveBeenCalled();
        });

        test("hides palette when mobile is true", () => {
            const spyHide = jest.spyOn(palettes, "hide");
            palettes.mobile = true;

            palettes.updatePalettes("test");

            expect(spyHide).toHaveBeenCalled();
        });

        test("hides menu but does not show when palette body is closed", () => {
            const mockHideMenu = jest.fn();
            const mockShow = jest.fn();
            palettes.dict = {
                testPalette: { hideMenu: mockHideMenu, show: mockShow }
            };
            global.docById = jest.fn(id => {
                if (id === "PaletteBody") return null;
                return { style: {} };
            });

            palettes.updatePalettes("testPalette");

            expect(mockHideMenu).toHaveBeenCalled();
            expect(mockShow).not.toHaveBeenCalled();
        });
    });

    describe("setBlocks method", () => {
        test("sets blocks property and returns this", () => {
            const mockBlocks = { test: true };

            const result = palettes.setBlocks(mockBlocks);

            expect(palettes.blocks).toBe(mockBlocks);
            expect(result).toBe(palettes);
        });
    });

    describe("add method", () => {
        test("adds new palette to dict and returns this", () => {
            const result = palettes.add("newPalette");

            expect(palettes.dict["newPalette"]).toBeDefined();
            expect(result).toBe(palettes);
        });
    });

    describe("removeActionPrototype method", () => {
        test("does not throw when action palette has empty protoList", () => {
            palettes.dict = {
                action: {
                    protoList: []
                }
            };

            expect(() => palettes.removeActionPrototype("nonExistent")).not.toThrow();
        });

        test("does not update when no matching block found", () => {
            const mockUpdatePalettes = jest.spyOn(palettes, "updatePalettes");
            palettes.dict = {
                action: {
                    protoList: [{ name: "someOtherBlock", defaults: ["otherAction"] }]
                }
            };

            palettes.removeActionPrototype("nonExistent");

            expect(mockUpdatePalettes).not.toHaveBeenCalled();
        });

        test("removes matching action prototype and updates palettes", () => {
            const updateSpy = jest.spyOn(palettes, "updatePalettes");
            palettes.dict = {
                action: {
                    protoList: [{ name: "nameddo", defaults: ["doThis"] }],
                    remove: jest.fn(),
                    hideMenu: jest.fn(),
                    show: jest.fn()
                }
            };
            mockActivity.blocks.protoBlockDict = { myDo_doThis: {} };
            global.docById = jest.fn(id => {
                if (id === "PaletteBody") return {};
                return { style: {} };
            });

            palettes.removeActionPrototype("doThis");

            expect(palettes.dict.action.remove).toHaveBeenCalled();
            expect(updateSpy).toHaveBeenCalledWith("action");
        });

        test("removes other action prototype variants", () => {
            const updateSpy = jest.spyOn(palettes, "updatePalettes").mockImplementation(() => {});

            palettes.dict = {
                action: {
                    protoList: [{ name: "namedcalc", defaults: ["calcName"] }],
                    remove: jest.fn()
                }
            };
            mockActivity.blocks.protoBlockDict = { myCalc_calcName: {} };
            palettes.removeActionPrototype("calcName");
            expect(mockActivity.blocks.protoBlockDict["myCalc_calcName"]).toBeUndefined();

            palettes.dict.action.protoList = [{ name: "nameddoArg", defaults: ["doArgName"] }];
            mockActivity.blocks.protoBlockDict = { myDoArg_doArgName: {} };
            palettes.removeActionPrototype("doArgName");
            expect(mockActivity.blocks.protoBlockDict["myDoArg_doArgName"]).toBeUndefined();

            palettes.dict.action.protoList = [{ name: "namedcalcArg", defaults: ["calcArgName"] }];
            mockActivity.blocks.protoBlockDict = { myCalcArg_calcArgName: {} };
            palettes.removeActionPrototype("calcArgName");
            expect(mockActivity.blocks.protoBlockDict["myCalcArg_calcArgName"]).toBeUndefined();

            expect(updateSpy).toHaveBeenCalledWith("action");
        });

        test("removes an action named by a number and keeps one named by the same text", () => {
            jest.spyOn(palettes, "updatePalettes").mockImplementation(() => {});
            const byNumber = { name: "nameddoArg", defaults: [7] };
            const byText = { name: "nameddoArg", defaults: ["7"] };
            palettes.dict = { action: { protoList: [byText, byNumber], remove: jest.fn() } };
            mockActivity.blocks.protoBlockDict = { myDoArg_7: byNumber };

            palettes.removeActionPrototype(7);

            expect(palettes.dict.action.remove).toHaveBeenCalledTimes(1);
            expect(palettes.dict.action.remove).toHaveBeenCalledWith(byNumber, 7);
            expect(mockActivity.blocks.protoBlockDict["myDoArg_7"]).toBeUndefined();
        });
    });

    describe("clearCustomBoxPrototypes method", () => {
        test("does not throw when protoBlockDict or boxes palette is missing", () => {
            mockActivity.blocks = null;
            expect(() => palettes.clearCustomBoxPrototypes()).not.toThrow();

            mockActivity.blocks = { protoBlockDict: { yourStorein2_score: { name: "storein2" } } };
            palettes.dict = {};
            expect(() => palettes.clearCustomBoxPrototypes()).not.toThrow();
            expect(mockActivity.blocks.protoBlockDict.yourStorein2_score).toBeUndefined();
        });

        test("removes custom yourStorein2_ and myBox_ entries while preserving built-in boxes blocks", () => {
            const updateSpy = jest.spyOn(palettes, "updatePalettes").mockImplementation(() => {});
            palettes.add("boxes");
            const boxesPalette = palettes.dict.boxes;

            const builtInBox = { name: "namedbox", defaults: [] };
            const builtInBox1 = { name: "box1", defaults: [] };
            const builtInStorein2 = { name: "storein2", defaults: [4] };
            const customStorein2 = {
                name: "storein2",
                defaults: ["score"],
                staticLabels: ["score"]
            };
            const customNamedbox = {
                name: "namedbox",
                defaults: ["score"],
                staticLabels: ["score"]
            };
            const numericNamedbox = { name: "namedbox", defaults: [0], staticLabels: [0] };
            const emptyStorein2 = {
                name: "storein2",
                defaults: [""],
                staticLabels: [""]
            };
            const emptyNamedbox = {
                name: "namedbox",
                defaults: [""],
                staticLabels: [""]
            };

            boxesPalette.protoList = [
                builtInBox,
                builtInBox1,
                builtInStorein2,
                customStorein2,
                customNamedbox,
                numericNamedbox,
                emptyStorein2,
                emptyNamedbox
            ];
            boxesPalette.model.blocks = [
                { blkname: "namedbox", modname: "namedbox", label: "box" },
                { blkname: "box1", modname: "box1", label: "box1" },
                { blkname: "storein2", modname: "store in2 store in box", label: "store in box" },
                { blkname: "storein2", modname: "store in2 score", label: "store in score" },
                { blkname: "namedbox", modname: "score", label: "score" },
                { blkname: "namedbox", modname: 0, label: "0" },
                {
                    blkname: "storein2",
                    modname: "store in2 ",
                    label: "store in ",
                    protoblock: emptyStorein2
                },
                {
                    blkname: "namedbox",
                    modname: "",
                    label: "",
                    protoblock: emptyNamedbox
                }
            ];
            mockActivity.blocks.protoBlockDict = {
                namedbox: builtInBox,
                box1: builtInBox1,
                storein2: builtInStorein2,
                yourStorein2_score: customStorein2,
                myBox_score: customNamedbox,
                myBox_0: numericNamedbox,
                yourStorein2_: emptyStorein2,
                myBox_: emptyNamedbox
            };
            palettes.activePalette = "boxes";

            palettes.clearCustomBoxPrototypes();

            expect(boxesPalette.protoList).toEqual([builtInBox, builtInBox1, builtInStorein2]);
            expect(boxesPalette.model.blocks).toEqual([
                { blkname: "namedbox", modname: "namedbox", label: "box" },
                { blkname: "box1", modname: "box1", label: "box1" },
                { blkname: "storein2", modname: "store in2 store in box", label: "store in box" }
            ]);
            expect(Object.keys(mockActivity.blocks.protoBlockDict)).toEqual([
                "namedbox",
                "box1",
                "storein2"
            ]);
            expect(updateSpy).toHaveBeenCalledTimes(1);
            expect(updateSpy).toHaveBeenCalledWith("boxes");
        });

        test("does not call updatePalettes when no custom boxes exist or another palette is active", () => {
            const updateSpy = jest.spyOn(palettes, "updatePalettes").mockImplementation(() => {});
            palettes.add("boxes");

            mockActivity.blocks.protoBlockDict = { box1: { name: "box1" } };
            palettes.activePalette = "boxes";
            palettes.clearCustomBoxPrototypes();
            expect(updateSpy).not.toHaveBeenCalled();

            const customNamedbox = { name: "namedbox", defaults: ["tempo"] };
            palettes.dict.boxes.protoList = [customNamedbox];
            mockActivity.blocks.protoBlockDict = { myBox_tempo: customNamedbox };
            palettes.activePalette = "number";
            palettes.clearCustomBoxPrototypes();

            expect(mockActivity.blocks.protoBlockDict.myBox_tempo).toBeUndefined();
            expect(palettes.dict.boxes.protoList).toEqual([]);
            expect(updateSpy).not.toHaveBeenCalled();
        });
    });

    describe("reinitialize method", () => {
        test("hides existing menus, removes old palette element, and reinitialize palettes", () => {
            const hideMenu1 = jest.fn();
            const hideMenu2 = jest.fn();
            const paletteElement = {
                parentNode: {
                    removeChild: jest.fn()
                },
                style: {}
            };

            palettes.dict = {
                rhythm: { hideMenu: hideMenu1 },
                pitch: { hideMenu: hideMenu2 }
            };
            palettes.visible = true;
            palettes.activePalette = "rhythm";
            palettes.paletteObject = { id: "old" };
            palettes.collapsed = true;

            global.BUILTINPALETTES = [];
            global.docById = jest.fn(id => (id === "palette" ? paletteElement : null));

            const mockInitTarget = {
                add: jest.fn().mockReturnThis(),
                init_selectors: jest.fn(),
                makePalettes: jest.fn(),
                show: jest.fn()
            };

            palettes.reinitialize(mockInitTarget);

            expect(hideMenu1).toHaveBeenCalled();
            expect(hideMenu2).toHaveBeenCalled();
            expect(paletteElement.parentNode.removeChild).toHaveBeenCalledWith(paletteElement);
            expect(palettes.dict).toEqual({});
            expect(palettes.visible).toBe(false);
            expect(palettes.activePalette).toBeNull();
            expect(palettes.paletteObject).toBeNull();
            expect(palettes.collapsed).toBe(false);
        });
    });

    describe("getInfo method", () => {
        test("logs info for each palette", () => {
            const consoleSpy = jest.spyOn(console, "debug").mockImplementation();
            palettes.dict = {
                test1: { getInfo: () => "info1" },
                test2: { getInfo: () => "info2" }
            };

            palettes.getInfo();

            expect(consoleSpy).toHaveBeenCalledWith("info1");
            expect(consoleSpy).toHaveBeenCalledWith("info2");

            consoleSpy.mockRestore();
        });
    });
});

describe("initPalettes function", () => {
    let palettes;

    beforeEach(() => {
        palettes = {
            add: jest.fn().mockReturnThis(),
            init_selectors: jest.fn(),
            makePalettes: jest.fn(),
            show: jest.fn()
        };
        global.BUILTINPALETTES = ["rhythm", "pitch", "flow"];
    });

    test("adds all built-in palettes", async () => {
        await initPalettes(palettes);

        expect(palettes.add).toHaveBeenCalledWith("rhythm");
        expect(palettes.add).toHaveBeenCalledWith("pitch");
        expect(palettes.add).toHaveBeenCalledWith("flow");
    });

    test("initializes selectors", async () => {
        await initPalettes(palettes);

        expect(palettes.init_selectors).toHaveBeenCalled();
    });

    test("makes palettes with index 0", async () => {
        await initPalettes(palettes);

        expect(palettes.makePalettes).toHaveBeenCalledWith(0);
    });

    test("shows palettes after initialization", async () => {
        await initPalettes(palettes);

        expect(palettes.show).toHaveBeenCalled();
    });

    test("handles empty BUILTINPALETTES", async () => {
        global.BUILTINPALETTES = [];

        await initPalettes(palettes);

        expect(palettes.add).not.toHaveBeenCalled();
    });
});

describe("Palettes edge cases", () => {
    let mockActivity;
    let palettes;

    beforeEach(() => {
        global.docById = jest.fn(() => ({
            style: { visibility: "visible", top: "100px" }
        }));

        mockActivity = {
            cellSize: 50,
            blocks: { protoBlockDict: {} },
            hideSearchWidget: jest.fn(),
            showSearchWidget: jest.fn(),
            beginnerMode: false
        };

        palettes = new Palettes(mockActivity);
    });

    test("handles beginner mode skipping palettes", () => {
        mockActivity.beginnerMode = true;
        global.SKIPPALETTES = ["heap", "dictionary"];

        // Test that countProtoBlocks works correctly
        mockActivity.blocks.protoBlockDict = {
            block1: { palette: { name: "heap" } }
        };

        const count = palettes.countProtoBlocks("heap");
        expect(count).toBe(1); // countProtoBlocks doesn't skip, makePalettes does
    });

    test("handles null palette in protoBlockDict", () => {
        mockActivity.blocks.protoBlockDict = {
            nullPaletteBlock: { palette: null, name: "test", hidden: false }
        };

        const count = palettes.countProtoBlocks("anyPalette");
        expect(count).toBe(0);
    });

    test("setSize with zero results in zero cellSize", () => {
        palettes.setSize(0);
        expect(palettes.cellSize).toBe(0); // Math.floor(0 * 0.5 + 0.5) = Math.floor(0.5) = 0
    });

    describe("placing a block made from the palette by keyboard", () => {
        const FLOW = [
            [0, 0, "out"],
            [0, 40, "in"]
        ];

        function makeBlock(name, x, y, { docks = FLOW, connections = [null, null] } = {}) {
            return {
                name,
                trash: false,
                container: { x, y },
                docks,
                connections,
                width: 100,
                height: 40,
                getAccessibleLabel: () => name + " block"
            };
        }

        let announced;
        let blocks;

        beforeEach(() => {
            announced = [];
            global.announceToScreenReader = jest.fn(msg => announced.push(msg));
            global._ = jest.fn(msg => msg);
            mockActivity.palettes = { paletteWidth: 50 };
            blocks = {
                blockList: [],
                dragGroup: [],
                findDragGroup: jest.fn(blk => {
                    blocks.dragGroup = [blk];
                }),
                moveBlockRelative: jest.fn((id, dx, dy) => {
                    blocks.blockList[id].container.x += dx;
                    blocks.blockList[id].container.y += dy;
                }),
                blockMoved: jest.fn(async () => {})
            };
            mockActivity.blocks = blocks;
            palettes.activity = mockActivity;
        });

        afterEach(() => {
            delete global.announceToScreenReader;
        });

        test("the anchor is the last block of the stack the user was in", () => {
            blocks.blockList = [
                makeBlock("a", 100, 100, { connections: [null, 1] }),
                makeBlock("b", 100, 140, { connections: [0, 2] }),
                makeBlock("c", 100, 180, { connections: [1, null] })
            ];
            palettes._lastWorkspaceBlock = 0;
            expect(palettes._findKeyboardAnchor()).toBe(2);
        });

        test("from a value block the anchor is its flow block's stack", () => {
            blocks.blockList = [
                makeBlock("note", 100, 100, {
                    docks: [
                        [0, 0, "out"],
                        [20, 10, "numberin"],
                        [0, 40, "in"]
                    ],
                    connections: [null, 1, null]
                }),
                makeBlock("number", 120, 110, {
                    docks: [[0, 0, "numberout"]],
                    connections: [0]
                })
            ];
            palettes._lastWorkspaceBlock = 1;
            expect(palettes._findKeyboardAnchor()).toBe(0);
        });

        test("there is no anchor without a focused workspace block or for a trashed one", () => {
            blocks.blockList = [makeBlock("a", 100, 100)];
            palettes._lastWorkspaceBlock = null;
            expect(palettes._findKeyboardAnchor()).toBeNull();

            palettes._lastWorkspaceBlock = 0;
            blocks.blockList[0].trash = true;
            expect(palettes._findKeyboardAnchor()).toBeNull();
        });

        test("a new block is attached below the anchor and announced", async () => {
            blocks.blockList = [
                makeBlock("anchor", 300, 200),
                makeBlock("fresh", 10, 10, { connections: [null, null] })
            ];
            blocks.blockMoved = jest.fn(async blk => {
                // The dock rules join it once it sits on the anchor's bottom dock.
                if (blocks.blockList[blk].container.y === 240) {
                    blocks.blockList[blk].connections[0] = 0;
                }
            });
            palettes._lastWorkspaceBlock = 0;

            await palettes._placeBlockForKeyboard(1);

            expect(blocks.blockList[1].container).toEqual({ x: 300, y: 240 });
            expect(blocks.blockList[1].connections[0]).toBe(0);
            expect(announced).toEqual(["Added fresh block, after anchor block"]);
            expect(palettes._lastWorkspaceBlock).toBe(1);
        });

        test("the announcement names the visible block, not the hidden connector ending its stack", async () => {
            blocks.blockList = [
                makeBlock("note", 300, 200, { connections: [null, 1] }),
                makeBlock("hidden", 300, 240, { connections: [0, null] }),
                makeBlock("fresh", 10, 10)
            ];
            blocks.blockMoved = jest.fn(async blk => {
                if (blocks.blockList[blk].container.y === 280) {
                    blocks.blockList[blk].connections[0] = 1;
                }
            });
            palettes._lastWorkspaceBlock = 0;

            await palettes._placeBlockForKeyboard(2);

            expect(blocks.blockList[2].connections[0]).toBe(1);
            expect(announced).toEqual(["Added fresh block, after note block"]);
        });

        test("a block that does not fit goes to free space on screen, away from other blocks", async () => {
            blocks.blockList = [
                makeBlock("anchor", 300, 200),
                // Sits in the top-left corner where a new block would go first.
                makeBlock("corner", 120, 20),
                makeBlock("fresh", 10, 10, {
                    docks: [[0, 0, "numberout"]],
                    connections: [null]
                })
            ];
            blocks._getWorkspaceViewport = () => ({ left: 0, top: 0, right: 800, bottom: 600 });
            palettes._lastWorkspaceBlock = 0;

            await palettes._placeBlockForKeyboard(2);

            const fresh = blocks.blockList[2];
            expect(fresh.connections[0]).toBeNull();
            expect(fresh.container.x).toBeGreaterThanOrEqual(100);
            const corner = blocks.blockList[1].container;
            const clearOfCorner =
                fresh.container.x >= corner.x + 100 + 20 || fresh.container.y >= corner.y + 40 + 20;
            expect(clearOfCorner).toBe(true);
            expect(fresh.container.y + 40).toBeLessThanOrEqual(600);
            expect(announced).toEqual(["Added fresh block on its own"]);
        });

        test("a value block is not moved onto the anchor's bottom dock", async () => {
            blocks.blockList = [
                makeBlock("anchor", 300, 200),
                // Another block's argument sits exactly where the anchor's bottom dock is.
                makeBlock("number", 300, 240, {
                    docks: [[0, 0, "numberout"]],
                    connections: [null]
                }),
                makeBlock("fresh", 10, 10, { docks: [[0, 0, "numberout"]], connections: [null] })
            ];
            blocks._getWorkspaceViewport = () => ({ left: 0, top: 0, right: 800, bottom: 600 });
            palettes._lastWorkspaceBlock = 0;

            await palettes._placeBlockForKeyboard(2);

            // It never visits the anchor's dock at (300, 240), so blockMoved cannot pick up
            // the argument there.
            const moves = blocks.moveBlockRelative.mock.calls.map(([, dx, dy]) => [dx, dy]);
            expect(moves).toHaveLength(1);
            expect(10 + moves[0][0]).not.toBe(300);
            expect(blocks.blockMoved).toHaveBeenCalledTimes(1);
            expect(announced).toEqual(["Added fresh block on its own"]);
        });

        test("when the visible area is full the block stays on screen instead of going below it", async () => {
            blocks.blockList = [
                makeBlock("corner", 120, 20),
                makeBlock("fresh", 10, 10, {
                    docks: [[0, 0, "numberout"]],
                    connections: [null]
                })
            ];
            blocks._getWorkspaceViewport = () => ({ left: 0, top: 0, right: 800, bottom: 100 });

            await palettes._placeBlockForKeyboard(1);

            const fresh = blocks.blockList[1];
            expect(fresh.container.y + 40).toBeLessThanOrEqual(100);
        });

        test("with nothing focused the block still lands on screen", async () => {
            blocks.blockList = [makeBlock("fresh", 5, 5)];
            palettes._lastWorkspaceBlock = null;

            await palettes._placeBlockForKeyboard(0);

            expect(blocks.blockList[0].container.x).toBeGreaterThanOrEqual(100);
            expect(announced).toEqual(["Added fresh block on its own"]);
        });

        test("Enter on a palette block asks for keyboard placement until the block is made", () => {
            jest.useFakeTimers();
            try {
                const img = document.createElement("img");
                const row = document.createElement("div");
                row.appendChild(img);
                palettes._navSection = "palette";
                palettes._navPaletteBlockIndex = 0;
                palettes._getPaletteBlocks = jest.fn(() => [row]);
                let requestedAtRelease = null;
                img.addEventListener("mouseup", () => {
                    requestedAtRelease = palettes._keyboardPlaceRequested;
                });

                palettes._activateCurrentNavItem([]);
                expect(palettes._keyboardPlaceRequested).toBe(true);

                jest.advanceTimersByTime(60);
                expect(requestedAtRelease).toBe(true);
                expect(palettes._keyboardPlaceRequested).toBe(false);
            } finally {
                jest.useRealTimers();
            }
        });

        test("a palette block made after a keyboard request is placed by the keyboard rules", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const protoblk = { name: "box", defaults: ["box1"] };
            blocks.blockList = [makeBlock("fresh", 10, 20)];
            blocks.dragGroup = [0];
            blocks.makeBlock = jest.fn(() => 0);
            blocks.checkBounds = jest.fn();
            blocks.findTopBlock = jest.fn(() => 0);
            blocks.moveBlock = jest.fn();
            global.blockIsMacro = jest.fn(() => false);
            global.getMacroExpansion = jest.fn(() => null);
            palettes.pluginMacros = {};
            palettes._placeBlockForKeyboard = jest.fn().mockResolvedValue(undefined);
            palettes._keyboardPlaceRequested = true;

            palette._makeBlockFromProtoblock(protoblk, true, "box", null, 10, 20);

            expect(palettes._placeBlockForKeyboard).toHaveBeenCalledWith(0);
            expect(blocks.blockMoved).not.toHaveBeenCalled();
            // The block is not nudged out from under the palette: placement already did that.
            expect(blocks.moveBlock).not.toHaveBeenCalled();
            expect(palettes._keyboardPlaceRequested).toBe(false);

            // A mouse drag afterwards keeps the old behaviour.
            palette._makeBlockFromProtoblock(protoblk, true, "box", null, 10, 20);
            expect(palettes._placeBlockForKeyboard).toHaveBeenCalledTimes(1);
            expect(blocks.blockMoved).toHaveBeenCalledWith(0);
        });

        test("a macro stack made after a keyboard request is placed by the keyboard rules", () => {
            palettes.add("test");
            const palette = palettes.dict.test;
            const protoblk = { name: "note", defaults: [] };
            blocks.blockList = [makeBlock("fresh", 10, 20)];
            blocks.loadNewBlocks = jest.fn();
            blocks.findTopBlock = jest.fn(() => 0);
            blocks.moveBlock = jest.fn();
            blocks.checkBounds = jest.fn();
            global.blockIsMacro = jest.fn(() => true);
            global.getMacroExpansion = jest.fn(() => [["note", 0, 10, 20, [null]]]);
            palettes.pluginMacros = {};
            palettes._placeBlockForKeyboard = jest.fn().mockResolvedValue(undefined);
            palettes._keyboardPlaceRequested = true;

            palette._makeBlockFromProtoblock(protoblk, true, "note", null, 10, 20);

            expect(blocks.loadNewBlocks).toHaveBeenCalled();
            expect(palettes._placeBlockForKeyboard).toHaveBeenCalledWith(0);
            expect(blocks.moveBlock).not.toHaveBeenCalled();
            expect(palettes._keyboardPlaceRequested).toBe(false);
        });

        test("placement waits for a macro that is still being built", async () => {
            jest.useFakeTimers();
            try {
                blocks.blockList = [makeBlock("fresh", 10, 20)];
                blocks._loadCounter = 1;
                let finished = false;
                const placing = palettes._placeBlockForKeyboard(0).then(() => {
                    finished = true;
                });

                await jest.advanceTimersByTimeAsync(120);
                expect(blocks.blockMoved).not.toHaveBeenCalled();
                expect(finished).toBe(false);

                blocks._loadCounter = 0;
                await jest.advanceTimersByTimeAsync(60);
                await placing;
                expect(blocks.blockMoved).toHaveBeenCalled();
            } finally {
                jest.useRealTimers();
            }
        });

        test("after the workspace is panned right the free spot is inside the visible area", async () => {
            blocks.blockList = [
                makeBlock("fresh", 1300, 20, {
                    docks: [[0, 0, "numberout"]],
                    connections: [null]
                })
            ];
            // The view spans x from 1200 to 2000 once the container is moved by -1200.
            blocks._getWorkspaceViewport = () => ({ left: 1200, top: 0, right: 2000, bottom: 600 });

            await palettes._placeBlockForKeyboard(0);

            const fresh = blocks.blockList[0];
            expect(fresh.container.x).toBeGreaterThanOrEqual(1200 + 100);
            expect(fresh.container.x + 100).toBeLessThanOrEqual(2000);
        });

        test("a stack undone while placement waited is left alone", async () => {
            jest.useFakeTimers();
            try {
                blocks.blockList = [makeBlock("fresh", 10, 20), makeBlock("anchor", 300, 200)];
                blocks._loadCounter = 1;
                palettes._lastWorkspaceBlock = 1;
                const placing = palettes._placeBlockForKeyboard(0);

                await jest.advanceTimersByTimeAsync(60);
                blocks.blockList[0].trash = true;
                blocks._loadCounter = 0;
                await jest.advanceTimersByTimeAsync(60);
                await placing;

                expect(blocks.blockMoved).not.toHaveBeenCalled();
                expect(blocks.moveBlockRelative).not.toHaveBeenCalled();
                expect(announced).toEqual([]);
            } finally {
                jest.useRealTimers();
            }
        });

        describe("moving focus to the new block", () => {
            let el;
            let exists;
            let origGet;
            beforeEach(() => {
                jest.useFakeTimers();
                el = { focus: jest.fn() };
                exists = false;
                origGet = document.getElementById;
                document.getElementById = id => (exists && id === "accessible-block-0" ? el : null);
                blocks.blockList = [makeBlock("fresh", 10, 20)];
            });
            afterEach(() => {
                document.getElementById = origGet;
                jest.useRealTimers();
            });

            test("waits for the accessible element to be made", async () => {
                await palettes._placeBlockForKeyboard(0);
                await jest.advanceTimersByTimeAsync(120);
                expect(el.focus).not.toHaveBeenCalled();

                exists = true;
                await jest.advanceTimersByTimeAsync(60);
                expect(el.focus).toHaveBeenCalledTimes(1);
            });

            test("is not pulled back once the user has moved on to another control", async () => {
                await palettes._placeBlockForKeyboard(0);
                // The focusin listener clears this when focus goes anywhere else.
                palettes._pendingKeyboardFocus = null;
                exists = true;
                await jest.advanceTimersByTimeAsync(200);
                expect(el.focus).not.toHaveBeenCalled();
            });

            test("gives up after a bounded wait", async () => {
                await palettes._placeBlockForKeyboard(0);
                await jest.advanceTimersByTimeAsync(3000);
                exists = true;
                await jest.advanceTimersByTimeAsync(500);
                expect(el.focus).not.toHaveBeenCalled();
            });
        });

        describe("when no visible spot is free", () => {
            // What blockMoved() does to a block dropped near a dock: a compatible one is joined
            // to, an incompatible one throws it 42 right and 60 down (flow blocks).
            function realisticBlockMoved(blk) {
                const me = blocks.blockList[blk];
                const px = me.container.x + me.docks[0][0];
                const py = me.container.y + me.docks[0][1];
                for (const other of blocks.blockList) {
                    if (other === me) continue;
                    for (let d = 1; d < other.docks.length; d++) {
                        const dx = other.container.x + other.docks[d][0] - px;
                        const dy = other.container.y + other.docks[d][1] - py;
                        if (dx * dx + dy * dy < 400) {
                            me.container.x += 42;
                            me.container.y += 60;
                            return;
                        }
                    }
                }
            }

            function crowd(extraDocks = []) {
                // One block fills the whole visible area. It has an argument input where the
                // first spot would be, which a flow block cannot join.
                blocks.blockList = [
                    makeBlock("target", 120, 20, {
                        docks: [[0, 0, "out"], [0, 0, "numberin"], ...extraDocks],
                        connections: [null, 5]
                    }),
                    makeBlock("wall", 100, 0, { connections: [null, null] }),
                    makeBlock("fresh", 10, 10, { connections: [null, null] })
                ];
                blocks.blockList[1].width = 700;
                blocks.blockList[1].height = 100;
                blocks._getWorkspaceViewport = () => ({ left: 0, top: 0, right: 800, bottom: 100 });
                blocks.blockMoved = jest.fn(async blk => realisticBlockMoved(blk));
            }

            test("the block is still fully visible after blockMoved has had its say", async () => {
                crowd();

                await palettes._placeBlockForKeyboard(2);

                const fresh = blocks.blockList[2].container;
                expect(fresh.x).toBeGreaterThanOrEqual(0);
                expect(fresh.x + 100).toBeLessThanOrEqual(800);
                expect(fresh.y).toBeGreaterThanOrEqual(0);
                expect(fresh.y + 40).toBeLessThanOrEqual(100);
                // The first spot is next to the target's input, so it was skipped.
                expect(fresh.x).toBeGreaterThanOrEqual(120 + 30);
            });

            test("only when nothing visible is safe does it go beside everything", async () => {
                // Inputs all over the visible area.
                const carpet = [];
                for (let x = 0; x <= 800; x += 20) {
                    for (let y = 0; y <= 100; y += 20) carpet.push([x - 120, y - 20, "numberin"]);
                }
                crowd(carpet);

                await palettes._placeBlockForKeyboard(2);

                expect(blocks.blockList[2].container.x).toBeGreaterThanOrEqual(800);
            });
        });

        test("an open spot is skipped when another block's dock is right there", async () => {
            // The block's box is far away, but one of its docks sits at (130, 30).
            blocks.blockList = [
                makeBlock("far", 500, 300, {
                    docks: [
                        [0, 0, "out"],
                        [-370, -270, "numberin"]
                    ],
                    connections: [null, null]
                }),
                makeBlock("fresh", 10, 10, { connections: [null, null] })
            ];
            blocks._getWorkspaceViewport = () => ({ left: 0, top: 0, right: 800, bottom: 600 });

            await palettes._placeBlockForKeyboard(1);

            const fresh = blocks.blockList[1].container;
            expect(Math.hypot(fresh.x - 130, fresh.y - 30)).toBeGreaterThanOrEqual(30);
        });

        describe("keeping clear of a dock by the real snapping distance", () => {
            let saved;
            beforeEach(() => {
                saved = [global.MINIMUMDOCKDISTANCE, global.DEFAULTBLOCKSCALE];
                global.MINIMUMDOCKDISTANCE = 400;
                global.DEFAULTBLOCKSCALE = 1.5;
            });
            afterEach(() => {
                [global.MINIMUMDOCKDISTANCE, global.DEFAULTBLOCKSCALE] = saved;
                if (saved[0] === undefined) delete global.MINIMUMDOCKDISTANCE;
                if (saved[1] === undefined) delete global.DEFAULTBLOCKSCALE;
            });

            // The first spot is at (120, 20). A numeric input of another block sits 31 away.
            async function placeWithScale(scale) {
                blocks.blockScale = scale;
                blocks.blockList = [
                    makeBlock("far", 500, 300, {
                        docks: [
                            [0, 0, "out"],
                            [151 - 500, 20 - 300, "numberin"]
                        ],
                        connections: [null, 5]
                    }),
                    makeBlock("fresh", 10, 10, {
                        docks: [[0, 0, "numberout"]],
                        connections: [null]
                    })
                ];
                blocks._getWorkspaceViewport = () => ({ left: 0, top: 0, right: 800, bottom: 600 });
                await palettes._placeBlockForKeyboard(1);
                return blocks.blockList[1].container;
            }

            test("at the largest block scale a dock 31 units away is too close", async () => {
                // blockMoved() snaps to a compatible dock up to about 32.7 units away here.
                const spot = await placeWithScale(4);
                expect(Math.hypot(spot.x - 151, spot.y - 20)).toBeGreaterThan(33);
            });

            test("at the default scale the same dock is far enough", async () => {
                const spot = await placeWithScale(1.5);
                expect(spot.x).toBe(120);
            });
        });

        test("a stack that ends in Stop is not an anchor, so nothing is added before the Stop", () => {
            const stopDocks = [
                [0, 0, "out"],
                [0, 40, "unavailable"]
            ];
            blocks.blockList = [
                makeBlock("a", 100, 100, { connections: [null, 1] }),
                makeBlock("stop", 100, 140, { docks: stopDocks, connections: [0, null] })
            ];
            palettes._lastWorkspaceBlock = 0;
            expect(palettes._findKeyboardAnchor()).toBeNull();
        });

        test("a block whose bottom is empty stays the anchor", () => {
            blocks.blockList = [makeBlock("a", 100, 100, { connections: [null, null] })];
            palettes._lastWorkspaceBlock = 0;
            expect(palettes._findKeyboardAnchor()).toBe(0);
        });

        test("the free spot clears every block of a macro, not just its root", async () => {
            blocks.blockList = [
                // Another block where a 100x40 root alone would fit first.
                makeBlock("other", 120, 80, { connections: [null, null] }),
                makeBlock("root", 10, 10, { connections: [null, 2] }),
                makeBlock("child", 10, 50, { connections: [1, null] })
            ];
            blocks._getWorkspaceViewport = () => ({ left: 0, top: 0, right: 800, bottom: 600 });
            blocks.findDragGroup = jest.fn(() => {
                blocks.dragGroup = [1, 2];
            });
            // A lone root fits at the top, and its child would then sit on "other".
            await palettes._placeBlockForKeyboard(1);

            const root = blocks.blockList[1];
            const child = blocks.blockList[2];
            const overlaps = (a, b) =>
                a.container.x < b.container.x + 100 &&
                a.container.x + 100 > b.container.x &&
                a.container.y < b.container.y + 40 &&
                a.container.y + 40 > b.container.y;
            expect(overlaps(root, blocks.blockList[0])).toBe(false);
            expect(overlaps(child, blocks.blockList[0])).toBe(false);
            expect(child.container.y - root.container.y).toBe(40);
        });

        test("the free spot allows for a block of a macro that is wider than its root", async () => {
            const wide = makeBlock("wide", 10, 50, { connections: [1, null] });
            wide.width = 300;
            blocks.blockList = [
                // Clear of a 100-wide root at the first spot, but not of a 300-wide group.
                makeBlock("other", 380, 70, { connections: [null, null] }),
                makeBlock("root", 10, 10, { connections: [null, 2] }),
                wide
            ];
            blocks._getWorkspaceViewport = () => ({ left: 0, top: 0, right: 800, bottom: 600 });
            blocks.findDragGroup = jest.fn(() => {
                blocks.dragGroup = [1, 2];
            });

            await palettes._placeBlockForKeyboard(1);

            const { x, y } = blocks.blockList[2].container;
            const other = blocks.blockList[0].container;
            const apart =
                x + 300 <= other.x || x >= other.x + 100 || y + 40 <= other.y || y >= other.y + 40;
            expect(apart).toBe(true);
        });

        test("keyboard navigation to another control cancels the pending focus", () => {
            const origDocById = global.docById;
            global.docById = () => ({ setAttribute: jest.fn(), addEventListener: jest.fn() });
            const addSpy = jest.spyOn(document, "addEventListener");
            try {
                palettes._setupPaletteKeyboardNav();
                const onFocusIn = addSpy.mock.calls.find(([type]) => type === "focusin")[1];

                palettes._pendingKeyboardFocus = 3;
                onFocusIn({ target: { id: "search" } });
                expect(palettes._pendingKeyboardFocus).toBeNull();

                palettes._pendingKeyboardFocus = 3;
                onFocusIn({ target: { id: "accessible-block-4" } });
                expect(palettes._pendingKeyboardFocus).toBeNull();

                palettes._pendingKeyboardFocus = 3;
                onFocusIn({ target: { id: "accessible-block-3" } });
                expect(palettes._pendingKeyboardFocus).toBe(3);
            } finally {
                addSpy.mockRestore();
                global.docById = origDocById;
            }
        });

        describe("a macro asked for while another load is running", () => {
            let handlers;
            beforeEach(() => {
                handlers = {};
                global.pubsub = {
                    on: jest.fn((name, fn) => {
                        handlers[name] = fn;
                    }),
                    off: jest.fn()
                };
            });
            afterEach(() => {
                delete global.pubsub;
            });

            function setup(loadInProgress) {
                palettes.add("test");
                const palette = palettes.dict.test;
                blocks.blockList = [makeBlock("old", 10, 20)];
                blocks._loadInProgress = loadInProgress;
                blocks.loadNewBlocks = jest.fn(() => 7);
                blocks.findTopBlock = jest.fn(i => i);
                blocks.moveBlock = jest.fn();
                blocks.checkBounds = jest.fn();
                global.blockIsMacro = jest.fn(() => true);
                global.getMacroExpansion = jest.fn(() => [["note", 0, 10, 20, [null]]]);
                palettes.pluginMacros = {};
                palettes._placeBlockForKeyboard = jest.fn().mockResolvedValue(undefined);
                palettes._keyboardPlaceRequested = true;
                palette._makeBlockFromProtoblock(
                    { name: "note", defaults: [] },
                    true,
                    "note",
                    null,
                    10,
                    20
                );
            }

            test("is placed from its own root once its load finishes, not the stack found at once", () => {
                setup(true);
                // Nothing is placed yet: the stack that exists now belongs to something else.
                expect(palettes._placeBlockForKeyboard).not.toHaveBeenCalled();

                // Another load finishing does not trigger it.
                handlers.finishedLoading({ token: 3 });
                expect(palettes._placeBlockForKeyboard).not.toHaveBeenCalled();

                // Its own load finishes and its blocks are the last ones in the list.
                blocks.blockList.push(makeBlock("macro-root", 10, 20));
                handlers.finishedLoading({ token: 7 });
                expect(palettes._placeBlockForKeyboard).toHaveBeenCalledWith(1);
                expect(global.pubsub.off).toHaveBeenCalledWith(
                    "finishedLoading",
                    handlers.finishedLoading
                );
            });

            describe("two macros queued behind a running load", () => {
                let listeners;
                let placed;
                let stackA;
                let palette;
                const emit = (name, data) =>
                    (listeners[name] || []).slice().forEach(fn => fn(data));
                const makeStack = () => ({
                    ...makeBlock("macro", 300, 300),
                    collapseToggle: jest.fn()
                });

                beforeEach(() => {
                    jest.useFakeTimers();
                    listeners = {};
                    global.pubsub = {
                        on: jest.fn((name, fn) => {
                            (listeners[name] = listeners[name] || []).push(fn);
                        }),
                        off: jest.fn((name, fn) => {
                            listeners[name] = (listeners[name] || []).filter(f => f !== fn);
                        })
                    };
                    stackA = { ...makeBlock("earlier", 300, 100), collapseToggle: jest.fn() };
                    blocks.blockList = [stackA];
                    blocks._loadInProgress = true;
                    let token = 6;
                    blocks.loadNewBlocks = jest.fn(() => ++token);
                    blocks.findTopBlock = jest.fn(i => i);
                    blocks.moveBlock = jest.fn();
                    blocks.checkBounds = jest.fn();
                    blocks.actionHistory = [];
                    blocks.redoActionHistory = [];
                    blocks.isUndoingOrRedoing = false;
                    mockActivity.macroDict = { m: [[0, "raw", 0, 0, [null]]] };
                    global.blockIsMacro = jest.fn(() => false);
                    global.getMacroExpansion = jest.fn(() => null);
                    palettes.pluginMacros = {};
                    placed = [];
                    palettes._placeBlockForKeyboard = jest.fn(async blk => {
                        placed.push(blk);
                    });
                    palettes.add("myblocks");
                    palette = palettes.dict.myblocks;
                    palette.name = "myblocks";
                    palette.activity = mockActivity;
                    palettes.activity = mockActivity;
                });

                afterEach(() => {
                    jest.useRealTimers();
                });

                const addMacro = () => {
                    palettes._keyboardPlaceRequested = true;
                    palette._makeBlockFromProtoblock(
                        { name: "macro_m" },
                        true,
                        "macro_m",
                        null,
                        10,
                        20
                    );
                };

                test("each one is placed, collapsed and undone as its own stack", () => {
                    addMacro();
                    addMacro();
                    // Neither has any blocks yet, and nothing may act on the earlier stack.
                    expect(placed).toEqual([]);
                    expect(blocks.actionHistory).toEqual([]);

                    blocks.blockList.push(makeStack());
                    emit("finishedLoading", { token: 7, firstBlock: 1 });
                    blocks.blockList.push(makeStack());
                    // The user adds an unrelated block before the second macro's load completes,
                    // so the last block in the workspace is not the macro's.
                    blocks.blockList.push(makeStack());
                    emit("finishedLoading", { token: 8, firstBlock: 2 });

                    expect(placed).toEqual([1, 2]);
                    expect(blocks.actionHistory).toEqual([
                        { type: "restore", blockId: 1 },
                        { type: "restore", blockId: 2 }
                    ]);
                    jest.advanceTimersByTime(500);
                    expect(blocks.blockList[1].collapseToggle).toHaveBeenCalledTimes(1);
                    expect(blocks.blockList[2].collapseToggle).toHaveBeenCalledTimes(1);
                    expect(stackA.collapseToggle).not.toHaveBeenCalled();
                    expect(blocks.blockList[3].collapseToggle).not.toHaveBeenCalled();

                    // One Undo takes back the last thing added to the history: the second macro.
                    const undone = blocks.actionHistory[blocks.actionHistory.length - 1];
                    blocks.blockList[undone.blockId].trash = true;
                    expect(blocks.blockList.map(b => b.trash)).toEqual([false, false, true, false]);
                    expect(listeners.finishedLoading).toEqual([]);
                    expect(listeners.loadFailed).toEqual([]);
                });

                test("a collapse the user made before the timer fires is left alone", () => {
                    addMacro();
                    blocks.blockList.push(makeStack());
                    emit("finishedLoading", { token: 7, firstBlock: 1 });

                    // The user collapses the new stack with the keyboard before 500 ms.
                    blocks.blockList[1].collapsed = true;
                    jest.advanceTimersByTime(500);

                    expect(blocks.blockList[1].collapseToggle).not.toHaveBeenCalled();
                });

                test("a stack undone before the collapse timer fires is not toggled", () => {
                    addMacro();
                    blocks.blockList.push(makeStack());
                    emit("finishedLoading", { token: 7, firstBlock: 1 });

                    blocks.blockList[1].trash = true;
                    jest.advanceTimersByTime(500);

                    expect(blocks.blockList[1].collapseToggle).not.toHaveBeenCalled();
                });

                test("a load that fails leaves nothing behind", () => {
                    addMacro();
                    emit("loadFailed", { token: 7 });
                    emit("finishedLoading", { token: 7, firstBlock: 1 });

                    expect(placed).toEqual([]);
                    expect(blocks.actionHistory).toEqual([]);
                    expect(listeners.finishedLoading).toEqual([]);
                    expect(listeners.loadFailed).toEqual([]);
                });
            });

            test("is placed at once when nothing else is loading", () => {
                setup(false);
                expect(global.pubsub.on).not.toHaveBeenCalled();
                expect(palettes._placeBlockForKeyboard).toHaveBeenCalledWith(0);
            });
        });

        test("placing a block leaves the start of a drag in progress alone", async () => {
            blocks.blockList = [makeBlock("anchor", 300, 200), makeBlock("fresh", 10, 10)];
            blocks.dragStartX = 55;
            blocks.dragStartY = 66;
            const seen = [];
            blocks.blockMoved = jest.fn(async () => {
                seen.push([blocks.dragStartX, blocks.dragStartY]);
                // The real blockMoved() clears them as it records an undo step.
                blocks.dragStartX = undefined;
                blocks.dragStartY = undefined;
            });
            palettes._lastWorkspaceBlock = 0;

            await palettes._placeBlockForKeyboard(1);

            // blockMoved() was not handed the other gesture's start, and the drag keeps it.
            expect(seen.length).toBeGreaterThan(0);
            expect(seen.every(([x, y]) => x === undefined && y === undefined)).toBe(true);
            expect(blocks.dragStartX).toBe(55);
            expect(blocks.dragStartY).toBe(66);
        });

        test("focusing a workspace block is remembered as the place to add the next one", () => {
            const origDocById = global.docById;
            global.docById = () => ({ setAttribute: jest.fn(), addEventListener: jest.fn() });
            const addSpy = jest.spyOn(document, "addEventListener");
            try {
                palettes._setupPaletteKeyboardNav();
                const call = addSpy.mock.calls.find(([type]) => type === "focusin");
                expect(call).toBeDefined();
                const onFocusIn = call[1];

                onFocusIn({ target: { id: "somewhere-else" } });
                expect(palettes._lastWorkspaceBlock).toBeNull();
                onFocusIn({ target: { id: "accessible-block-7" } });
                expect(palettes._lastWorkspaceBlock).toBe(7);
                onFocusIn({ target: { id: "somewhere-else" } });
                expect(palettes._lastWorkspaceBlock).toBe(7);
            } finally {
                addSpy.mockRestore();
                global.docById = origDocById;
            }
        });
    });
});
