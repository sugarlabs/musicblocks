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
if (typeof global.docByClass !== "function") {
    global.docByClass = () => [];
}
if (typeof global.STANDARDBLOCKHEIGHT === "undefined") {
    global.STANDARDBLOCKHEIGHT = 40;
}

const { setupSearchController, SearchController } = require("../search-controller.js");
const { SearchUI } = require("../../search-ui.js");

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeProtoBlock(name, label, deprecated = false, extraSearchTerms = undefined) {
    const block = {
        name,
        staticLabels: label ? [label] : [],
        deprecated,
        extraSearchTerms,
        palette: {
            name: "test-palette",
            model: {
                makeBlockInfo: jest.fn(() => ({ artwork64: `img-${name}` }))
            }
        }
    };
    return block;
}

function makeActivity(protoBlocks = {}) {
    const bar = document.createElement("div");
    const searchWidget = document.createElement("input");
    searchWidget.style.visibility = "hidden";
    searchWidget.idInput_custom = "";
    searchWidget.focus = jest.fn();
    bar.appendChild(searchWidget);
    document.body.appendChild(bar);
    const helpfulSearchWidget = {
        style: { visibility: "hidden", zIndex: "" },
        value: null,
        idInput_custom: "",
        protoblk: null,
        focus: jest.fn(),
        placeholder: ""
    };
    const activity = {
        searchWidget,
        helpfulSearchWidget,
        blocks: {
            protoBlockDict: protoBlocks,
            moveBlock: jest.fn()
        },
        palettes: {
            getSearchPos: jest.fn(() => ({ x: 10, y: 20 })),
            dict: {
                "test-palette": {
                    makeBlockFromSearch: jest.fn((proto, name, cb) => cb(42))
                }
            }
        },
        blocksContainer: { x: 0, y: 0 },
        getStageScale: jest.fn(() => 1),
        addEventListener: jest.fn((target, event, handler, options) => {
            if (target === document && event === "mousedown") {
                // Store so tests can trigger it.
                target._mousedownHandler = handler;
            }

            if (target === document && event === "keydown") {
                // Register the keydown listener so cleanup can be verified.
                target._keydownHandler = handler;
                target.addEventListener(event, handler, options);
            }
        }),
        removeEventListener: jest.fn((target, event, handler, options) => {
            if (target === document && event === "keydown") {
                target.removeEventListener(event, handler, options);
            }
        }),
        errorMsg: jest.fn(),
        __tick: jest.fn(),
        closeHelpfulWheel: jest.fn(() => {
            const helpfulWheelDiv = document.getElementById("helpfulWheelDiv");
            const wasOpen = Boolean(helpfulWheelDiv && helpfulWheelDiv.style.display !== "none");
            if (wasOpen) helpfulWheelDiv.style.display = "none";
            return wasOpen;
        }),
        update: false
    };
    activity.searchUI = new SearchUI(activity);
    return activity;
}

// ---------------------------------------------------------------------------
// drag handle
// ---------------------------------------------------------------------------

/** jsdom has no Pointer Capture API, so stand one in on the handle element. */
function stubPointerCapture(handle) {
    const captured = new Set();
    handle.setPointerCapture = jest.fn(id => captured.add(id));
    handle.releasePointerCapture = jest.fn(id => captured.delete(id));
    handle.hasPointerCapture = jest.fn(id => captured.has(id));
    return captured;
}

function pointerEvent(type, props) {
    const event = new Event(type, { bubbles: true });
    Object.assign(event, props);
    return event;
}

describe("SearchController drag handle", () => {
    let activity, sc;

    beforeEach(() => {
        document.body.innerHTML = "";
        activity = makeActivity();
        activity.searchWidget.getBoundingClientRect = jest.fn(() => ({
            left: 200,
            right: 500,
            top: 120,
            height: 50
        }));
        setupSearchController(activity);
        sc = activity.searchController;
    });

    test("creates the handle once and reuses it on a second call", () => {
        sc._addSearchDragHandle();
        const first = document.getElementById("searchDragHandle");
        expect(first).not.toBeNull();
        expect(first.style.display).toBe("flex");

        sc._addSearchDragHandle();
        expect(document.querySelectorAll("#searchDragHandle")).toHaveLength(1);
        expect(document.getElementById("searchDragHandle")).toBe(first);
    });

    test("dragging moves the shared search container", () => {
        const bar = activity.searchWidget.parentElement;
        bar.getBoundingClientRect = () => ({ left: 200, top: 120 });
        sc._addSearchDragHandle();
        sc._addSearchCloseButton();
        const handle = document.getElementById("searchDragHandle");
        handle.setPointerCapture = jest.fn();
        handle.hasPointerCapture = () => true;
        handle.dispatchEvent(
            pointerEvent("pointerdown", { clientX: 210, clientY: 130, pointerId: 1 })
        );
        handle.dispatchEvent(
            pointerEvent("pointermove", { clientX: 240, clientY: 105, pointerId: 1 })
        );
        expect(bar.style.left).toBe("230px");
        expect(bar.style.top).toBe("95px");
        expect(document.getElementById("searchCloseButton").parentElement).toBe(bar);
    });

    test("_hideSearchDragHandle hides it, and is safe when absent", () => {
        sc._addSearchDragHandle();
        sc._hideSearchDragHandle();
        expect(document.getElementById("searchDragHandle").style.display).toBe("none");

        document.body.innerHTML = "";
        expect(() => sc._hideSearchDragHandle()).not.toThrow();
    });

    test("creates and positions the close button", () => {
        sc._addSearchCloseButton();

        const closeButton = document.getElementById("searchCloseButton");

        expect(closeButton).not.toBeNull();
        expect(closeButton.textContent).toBe("×");
        expect(closeButton.getAttribute("aria-label")).toBe("Close search");
        expect(closeButton.style.display).toBe("flex");
        expect(closeButton.parentElement).toBe(activity.searchWidget.parentElement);
    });

    test("creates only one close button when called repeatedly", () => {
        sc._addSearchCloseButton();
        const firstButton = document.getElementById("searchCloseButton");

        sc._addSearchCloseButton();

        expect(document.querySelectorAll("#searchCloseButton")).toHaveLength(1);
        expect(document.getElementById("searchCloseButton")).toBe(firstButton);
    });

    test("clicking the close button hides the search widget", () => {
        sc.showSearchWidget();

        const closeButton = document.getElementById("searchCloseButton");
        closeButton.click();

        expect(activity.searchWidget.style.visibility).toBe("hidden");
        expect(closeButton.style.display).toBe("none");
    });
});

// ---------------------------------------------------------------------------
// setupSearchController
// ---------------------------------------------------------------------------

describe("setupSearchController", () => {
    test("attaches a SearchController instance to activity", () => {
        const activity = makeActivity();
        setupSearchController(activity);
        expect(activity.searchController).toBeInstanceOf(SearchController);
    });

    test("initialises state to empty defaults", () => {
        const activity = makeActivity();
        setupSearchController(activity);
        const sc = activity.searchController;
        expect(sc.searchSuggestions).toEqual([]);
        expect(sc._searchCache).toEqual({});
        expect(sc._searchCloseListener).toBeNull();
        expect(sc.isHelpfulSearchWidgetOn).toBe(false);
        expect(sc.searchBlockPosition).toEqual([100, 100]);
        expect(sc.deprecatedBlockNames).toEqual([]);
        expect(sc.helpfulSearchDiv).toBeNull();
        expect(sc.searchUI).toBe(activity.searchUI);
    });

    test.each(["constructor", "__proto__"])("handles search term %s safely", term => {
        const activity = makeActivity();
        setupSearchController(activity);
        const sc = activity.searchController;

        const initialResults = sc.filterSuggestions(term);
        expect(initialResults).toEqual([]);
        expect(sc.filterSuggestions(term)).toBe(initialResults);

        sc.prepSearchWidget();

        const resetResults = sc.filterSuggestions(term);
        expect(resetResults).toEqual([]);
        expect(resetResults).not.toBe(initialResults);
        expect(sc.filterSuggestions(term)).toBe(resetResults);
    });
});

// ---------------------------------------------------------------------------
// prepSearchWidget
// ---------------------------------------------------------------------------

describe("SearchController.prepSearchWidget", () => {
    test("skips gracefully when blocks not initialised", () => {
        const activity = makeActivity();
        activity.blocks = null;
        setupSearchController(activity);
        expect(() => activity.searchController.prepSearchWidget()).not.toThrow();
        expect(activity.searchController.searchSuggestions).toEqual([]);
    });

    test("builds searchSuggestions from protoBlockDict", () => {
        const activity = makeActivity({
            drum: makeProtoBlock("drum", "drum"),
            pitch: makeProtoBlock("pitch", "pitch")
        });
        setupSearchController(activity);
        activity.searchController.prepSearchWidget();

        const labels = activity.searchController.searchSuggestions.map(s => s.label);
        expect(labels).toContain("drum");
        expect(labels).toContain("pitch");
    });

    test("excludes deprecated blocks from suggestions", () => {
        const activity = makeActivity({
            old: makeProtoBlock("old", "old block", true),
            current: makeProtoBlock("current", "current block", false)
        });
        setupSearchController(activity);
        activity.searchController.prepSearchWidget();

        const labels = activity.searchController.searchSuggestions.map(s => s.label);
        expect(labels).not.toContain("old block");
        expect(labels).toContain("current block");
        expect(activity.searchController.deprecatedBlockNames).toContain("old block");
    });

    test("adds extraSearchTerms to the searchTerms array", () => {
        const block = makeProtoBlock("note", "note value", false, ["pitch", "tone"]);
        const activity = makeActivity({ note: block });
        setupSearchController(activity);
        activity.searchController.prepSearchWidget();

        const suggestion = activity.searchController.searchSuggestions.find(
            s => s.value === "note"
        );
        expect(suggestion.searchTerms).toContain("pitch");
        expect(suggestion.searchTerms).toContain("tone");
    });

    test("resets cache and position on each call", () => {
        const activity = makeActivity({ drum: makeProtoBlock("drum", "drum") });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc._searchCache = { x: [1] };
        sc.searchBlockPosition = [200, 200];

        sc.prepSearchWidget();

        expect(sc._searchCache).toEqual({});
        expect(sc.searchBlockPosition).toEqual([100, 100]);
    });

    test("uses fallback label for known no-label blocks (scaledegree2)", () => {
        // extraSearchTerms must be defined (even empty) so the block passes the
        // `if (blockLabel || block.extraSearchTerms !== undefined)` guard.
        const block = makeProtoBlock("scaledegree2", "", false, []);
        const activity = makeActivity({ scaledegree2: block });
        setupSearchController(activity);
        activity.searchController.prepSearchWidget();

        const suggestion = activity.searchController.searchSuggestions.find(
            s => s.value === "scaledegree2"
        );
        expect(suggestion.label).toBe("scale degree");
    });

    test("labels a block by its name and keeps argument names apart", () => {
        const block = makeProtoBlock("neighbor2", "neighbor (+/–)");
        block.staticLabels = ["neighbor (+/–)", "scalar interval", "note value", ""];
        const activity = makeActivity({ neighbor2: block });
        setupSearchController(activity);
        activity.searchController.prepSearchWidget();

        const suggestion = activity.searchController.searchSuggestions[0];
        expect(suggestion.label).toBe("neighbor (+/–)");
        expect(suggestion.argLabels).toBe("scalar interval, note value");
        expect(suggestion.searchTerms).toContain("scalar interval, note value");
    });

    test("gives a block without argument names an empty argLabels", () => {
        const activity = makeActivity({ drum: makeProtoBlock("drum", "drum") });
        setupSearchController(activity);
        activity.searchController.prepSearchWidget();

        expect(activity.searchController.searchSuggestions[0].argLabels).toBe("");
    });

    test("lists boxes named with a number and the blocks after them", () => {
        // A Store in block with a number block in its name slot makes box
        // blocks whose label is the number itself.
        const box5 = makeProtoBlock("namedbox", "", false, []);
        box5.staticLabels = [5];
        const box0 = makeProtoBlock("namedbox", "", false, []);
        box0.staticLabels = [0];
        const activity = makeActivity({
            myBox_5: box5,
            myBox_0: box0,
            drum: makeProtoBlock("drum", "drum")
        });
        setupSearchController(activity);

        expect(() => activity.searchController.prepSearchWidget()).not.toThrow();
        const labels = activity.searchController.searchSuggestions.map(s => s.label);
        expect(labels).toEqual(expect.arrayContaining(["5", "0", "drum"]));
    });

    test("turns number argument names into strings and drops empty ones", () => {
        const block = makeProtoBlock("myblock", "myBox");
        block.staticLabels = ["myBox", 5, null];
        const activity = makeActivity({ myblock: block });
        setupSearchController(activity);

        expect(() => activity.searchController.prepSearchWidget()).not.toThrow();
        expect(activity.searchController.searchSuggestions[0].argLabels).toBe("5");
    });
});

// ---------------------------------------------------------------------------
// filterSuggestions
// ---------------------------------------------------------------------------

describe("SearchController.filterSuggestions", () => {
    let sc;

    beforeEach(() => {
        const activity = makeActivity({
            drum: makeProtoBlock("drum", "drum beat", false, ["percussion"]),
            pitch: makeProtoBlock("pitch", "pitch value")
        });
        setupSearchController(activity);
        sc = activity.searchController;
        sc.prepSearchWidget();
    });

    test("returns all suggestions for an empty term", () => {
        const results = sc.filterSuggestions("");
        expect(results.length).toBe(sc.searchSuggestions.length);
    });

    test("matches on the primary label", () => {
        const results = sc.filterSuggestions("drum");
        expect(results.some(r => r.value === "drum")).toBe(true);
        expect(results.every(r => r.value !== "pitch")).toBe(true);
    });

    test("matches on extraSearchTerms", () => {
        const results = sc.filterSuggestions("percussion");
        expect(results.some(r => r.value === "drum")).toBe(true);
    });

    test("returns an empty array for a term that matches nothing", () => {
        const results = sc.filterSuggestions("zzznomatch");
        expect(results).toEqual([]);
    });

    test("caches results on first call and returns cache on second", () => {
        sc.filterSuggestions("drum");
        expect(sc._searchCache["drum"]).toBeDefined();

        // Mutate suggestions to prove cache is used
        sc.searchSuggestions = [];
        const cached = sc.filterSuggestions("drum");
        expect(cached).toBe(sc._searchCache["drum"]);
    });
});

describe("SearchController.filterSuggestions ranking", () => {
    let sc;

    const withArgs = (name, labels) => {
        const block = makeProtoBlock(name, labels[0]);
        block.staticLabels = labels;
        return block;
    };

    beforeEach(() => {
        // Insertion order is reversed by prepSearchWidget, so the blocks
        // most likely to be listed first without ranking come last here.
        const activity = makeActivity({
            newnote: withArgs("newnote", ["note", "value", ""]),
            notecounter: withArgs("notecounter", ["sum note values", ""]),
            notename: makeProtoBlock("notename", "note name"),
            keynote: makeProtoBlock("keynote", "keynote"),
            meter: withArgs("meter", ["meter", "number of beats", "note value"]),
            tone: makeProtoBlock("tone", "tone", false, ["note frequency"]),
            notetofrequency: withArgs("notetofrequency", ["note to frequency", "name", "octave"])
        });
        setupSearchController(activity);
        sc = activity.searchController;
        sc.prepSearchWidget();
    });

    test("orders exact, prefix, word-prefix, substring, then other matches", () => {
        const values = sc.filterSuggestions("note").map(r => r.value);
        expect(values).toEqual([
            "newnote",
            "notetofrequency",
            "notename",
            "notecounter",
            "keynote",
            "tone",
            "meter"
        ]);
    });

    test("keeps palette order between equally good matches", () => {
        const values = sc.filterSuggestions("note").map(r => r.value);
        expect(values.indexOf("notetofrequency")).toBeLessThan(values.indexOf("notename"));
    });

    test("still finds a block by an argument name alone", () => {
        const values = sc.filterSuggestions("octave").map(r => r.value);
        expect(values).toEqual(["notetofrequency"]);
    });
});

// ---------------------------------------------------------------------------
// hideSearchWidget
// ---------------------------------------------------------------------------

describe("SearchController.hideSearchWidget", () => {
    test("hides the search input and clears idInput_custom", () => {
        const activity = makeActivity();
        setupSearchController(activity);
        activity.searchWidget.style.visibility = "visible";
        activity.searchWidget.idInput_custom = "drum";

        activity.searchController.hideSearchWidget();

        expect(activity.searchWidget.style.visibility).toBe("hidden");
        expect(activity.searchWidget.idInput_custom).toBe("");
    });

    test("removes the stored mousedown close listener", () => {
        const activity = makeActivity();
        setupSearchController(activity);
        const sc = activity.searchController;
        const listener = jest.fn();
        sc._searchCloseListener = listener;

        sc.hideSearchWidget();

        expect(activity.removeEventListener).toHaveBeenCalledWith(document, "mousedown", listener);
        expect(sc._searchCloseListener).toBeNull();
    });
});

// ---------------------------------------------------------------------------
// showSearchWidget
// ---------------------------------------------------------------------------

describe("SearchController.showSearchWidget", () => {
    const originalJQuery = window.jQuery;
    let search;

    beforeEach(() => {
        search = makeJQueryElem();
        window.jQuery = jest.fn(() => search);
    });

    afterEach(() => {
        window.jQuery = originalJQuery;
    });

    test("focuses the input and initializes suggestions before the first keystroke", () => {
        const activity = makeActivity({ note: makeProtoBlock("note", "note") });
        const input = activity.searchWidget;
        input.id = "search";
        input.focus = HTMLElement.prototype.focus;
        setupSearchController(activity);

        try {
            activity.searchController.showSearchWidget();
            expect(document.activeElement).toBe(input);
            expect(search.autocomplete).toHaveBeenCalledWith(
                expect.objectContaining({ source: expect.any(Function) })
            );
        } finally {
            activity.searchController.hideSearchWidget();
            input.parentElement.remove();
        }
    });

    test("closing immediately does not refocus the hidden input later", () => {
        jest.useFakeTimers();
        const activity = makeActivity();
        setupSearchController(activity);
        try {
            activity.searchController.showSearchWidget();
            activity.searchController.hideSearchWidget();
            activity.searchWidget.focus.mockClear();
            jest.runOnlyPendingTimers();
            expect(activity.searchWidget.focus).not.toHaveBeenCalled();
        } finally {
            jest.useRealTimers();
        }
    });

    test("hides widget when it is already visible (toggle off)", () => {
        const activity = makeActivity();
        setupSearchController(activity);
        activity.searchWidget.style.visibility = "visible";

        const hideSpy = jest.spyOn(activity.searchController, "hideSearchWidget");
        activity.searchController.showSearchWidget();

        expect(hideSpy).toHaveBeenCalled();
    });

    test("makes widget visible and positions it from palettes.getSearchPos", () => {
        jest.useFakeTimers();
        const activity = makeActivity({ drum: makeProtoBlock("drum", "drum") });
        setupSearchController(activity);
        activity.searchWidget.style.visibility = "hidden";

        activity.searchController.showSearchWidget();

        expect(activity.searchWidget.style.visibility).toBe("visible");
        expect(activity.searchWidget.parentElement.style.left).toBe("12px");
        expect(activity.searchWidget.focus).toHaveBeenCalled();
        expect(activity.searchWidget.parentElement.style.top).toBe("20px");
        activity.searchController.hideSearchWidget();
        jest.useRealTimers();
    });

    test("registers a mousedown close listener on document", () => {
        jest.useFakeTimers();
        const activity = makeActivity();
        setupSearchController(activity);

        activity.searchController.showSearchWidget();

        expect(activity.addEventListener).toHaveBeenCalledWith(
            document,
            "mousedown",
            expect.any(Function)
        );
        activity.searchController.hideSearchWidget();
        jest.useRealTimers();
    });

    test("treats a replacement Search row as the search toggle", () => {
        document.body.replaceChildren();
        const activity = makeActivity();
        setupSearchController(activity);
        const controller = activity.searchController;
        const palette = document.createElement("div");
        const row = document.createElement("button");
        palette.id = "palette";
        row.dataset.paletteName = "search";
        palette.appendChild(row);
        document.body.appendChild(palette);

        try {
            controller.showSearchWidget();
            const replacement = row.cloneNode();
            row.replaceWith(replacement);
            controller._searchCloseListener({ target: replacement, preventDefault: jest.fn() });
            expect(activity.searchWidget.style.visibility).toBe("visible");

            controller.showSearchWidget();
            expect(activity.searchWidget.parentElement.hidden).toBe(true);
        } finally {
            controller.hideSearchWidget();
            document.body.replaceChildren();
        }
    });

    test("closes search only when keyboard focus leaves the bar", () => {
        document.body.replaceChildren();
        const activity = makeActivity();
        setupSearchController(activity);
        const controller = activity.searchController;
        const input = activity.searchWidget;
        const outside = document.createElement("button");
        document.body.appendChild(outside);
        input.focus = HTMLElement.prototype.focus;

        try {
            controller.showSearchWidget();
            expect(document.activeElement).toBe(input);
            document.getElementById("searchCloseButton").focus();
            expect(input.parentElement.hidden).toBe(false);

            outside.focus();
            expect(document.activeElement).toBe(outside);
            expect(input.parentElement.hidden).toBe(true);
            expect(input.style.visibility).toBe("hidden");
            expect(controller._searchFocusOutListener).toBeNull();
        } finally {
            controller.hideSearchWidget();
            document.body.replaceChildren();
        }
    });

    test("returns focus to the palette toggle when the drawer opener is removed", () => {
        document.body.replaceChildren();
        const activity = makeActivity();
        setupSearchController(activity);
        const controller = activity.searchController;
        const toggle = document.createElement("button");
        const drawer = document.createElement("div");
        const opener = document.createElement("button");
        const palette = document.createElement("div");
        palette.id = "palette";
        toggle.id = "paletteToggle";
        drawer.id = "PaletteBody";
        drawer.appendChild(opener);
        palette.appendChild(toggle);
        document.body.append(palette, drawer);
        activity.palettes.expandForKeyboardFocus = jest.fn();

        try {
            opener.focus();
            activity.searchWidget.focus.mockImplementationOnce(() => drawer.remove());
            controller.showSearchWidget();

            document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));

            expect(document.activeElement).toBe(toggle);
            expect(activity.palettes.expandForKeyboardFocus).not.toHaveBeenCalled();
        } finally {
            controller.hideSearchWidget();
            document.body.replaceChildren();
        }
    });

    test("closes on Escape and removes its listener", () => {
        jest.useFakeTimers();

        const activity = makeActivity();
        setupSearchController(activity);

        activity.searchController.showSearchWidget();

        expect(activity.searchWidget.style.visibility).toBe("visible");

        const escapeListener = activity.searchController._searchEscapeListener;
        const removeEventListenerSpy = jest.spyOn(document, "removeEventListener");
        const escapeEvent = new KeyboardEvent("keydown", {
            key: "Escape",
            bubbles: true,
            cancelable: true
        });

        document.dispatchEvent(escapeEvent);

        expect(activity.searchWidget.style.visibility).toBe("hidden");
        expect(activity.searchController._searchEscapeListener).toBeNull();
        expect(removeEventListenerSpy).toHaveBeenCalledWith("keydown", escapeListener, true);

        const secondEscapeEvent = new KeyboardEvent("keydown", {
            key: "Escape",
            bubbles: true,
            cancelable: true
        });
        document.dispatchEvent(secondEscapeEvent);
        expect(secondEscapeEvent.defaultPrevented).toBe(false);

        removeEventListenerSpy.mockRestore();
        jest.useRealTimers();
    });

    test.each(["Escape", "close button"])(
        "reveals the palette before returning focus through %s",
        dismissal => {
            document.body.replaceChildren();
            const activity = makeActivity();
            setupSearchController(activity);
            const palette = document.createElement("div");
            const opener = document.createElement("button");
            palette.id = "palette";
            opener.dataset.paletteName = "search";
            palette.appendChild(opener);
            document.body.appendChild(palette);
            activity.palettes.expandForKeyboardFocus = jest.fn(() => {
                palette.style.transform = "translateX(0)";
            });

            try {
                opener.focus();
                activity.searchController.showSearchWidget();
                palette.style.transform = "translateX(-100%)";
                const target = dismissal === "Escape" ? opener : opener.cloneNode();
                if (target !== opener) opener.replaceWith(target);
                const focus = jest.spyOn(target, "focus").mockImplementation(() => {
                    expect(palette.style.transform).toBe("translateX(0)");
                });

                if (dismissal === "Escape") {
                    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
                } else {
                    document.getElementById("searchCloseButton").click();
                }

                expect(activity.palettes.expandForKeyboardFocus).toHaveBeenCalledTimes(1);
                expect(focus).toHaveBeenCalledWith({ preventScroll: true });
                expect(activity.searchWidget.style.visibility).toBe("hidden");
            } finally {
                activity.searchController.hideSearchWidget();
                document.body.replaceChildren();
            }
        }
    );

    test("cleans up listeners when focusing the input synchronously closes search", () => {
        const activity = makeActivity();
        setupSearchController(activity);
        const controller = activity.searchController;
        const removeWindowListener = jest.spyOn(window, "removeEventListener");

        try {
            activity.searchWidget.focus.mockImplementationOnce(() => controller.hideSearchWidget());
            controller.showSearchWidget();

            const [, , closeListener] = activity.addEventListener.mock.calls.find(
                ([, type]) => type === "mousedown"
            );
            const [, , escapeListener] = activity.addEventListener.mock.calls.find(
                ([, type]) => type === "keydown"
            );
            expect(activity.removeEventListener).toHaveBeenCalledWith(
                document,
                "mousedown",
                closeListener
            );
            expect(activity.removeEventListener).toHaveBeenCalledWith(
                document,
                "keydown",
                escapeListener,
                true
            );
            expect(removeWindowListener).toHaveBeenCalledWith("resize", expect.any(Function));
            expect(controller._searchResizeListener).toBeNull();

            controller.showSearchWidget();
            controller.hideSearchWidget();

            const escape = new KeyboardEvent("keydown", { key: "Escape", cancelable: true });
            document.dispatchEvent(escape);
            expect(escape.defaultPrevented).toBe(false);
        } finally {
            removeWindowListener.mockRestore();
        }
    });

    test("keeps the widget open and does not prevent non-Escape keys", () => {
        jest.useFakeTimers();

        const activity = makeActivity();
        setupSearchController(activity);

        activity.searchController.showSearchWidget();

        const keyEvent = new KeyboardEvent("keydown", {
            key: "a",
            bubbles: true,
            cancelable: true
        });

        document.dispatchEvent(keyEvent);

        expect(activity.searchWidget.style.visibility).toBe("visible");
        expect(keyEvent.defaultPrevented).toBe(false);

        activity.searchController.hideSearchWidget();
        jest.useRealTimers();
    });
});

// ---------------------------------------------------------------------------
// doSearch — result generation
// ---------------------------------------------------------------------------

describe("SearchController.doSearch - result generation", () => {
    beforeEach(() => {
        global.window = global.window || {};
        global.window.jQuery = jest.fn(() => ({
            data: jest.fn(() => false),
            autocomplete: jest.fn()
        }));
    });

    test("calls errorMsg for a deprecated block name", () => {
        // protoBlockDict must NOT contain the name so the first branch is skipped;
        // deprecatedBlockNames must contain idInput_custom for the second branch to fire.
        // searchSuggestions must be non-empty so doSearch doesn't re-call prepSearchWidget
        // (which would reset deprecatedBlockNames).
        const activity = makeActivity({});
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.searchSuggestions = [{ label: "dummy", value: "dummy", searchTerms: [] }];
        sc.deprecatedBlockNames = ["drum"];

        activity.searchWidget.idInput_custom = "drum";
        activity.searchWidget.protoblk = { palette: { name: "test-palette" }, name: "drum" };
        sc.doSearch();

        expect(activity.errorMsg).toHaveBeenCalledWith("This block is deprecated.");
    });

    test("calls errorMsg when block not found and not deprecated", () => {
        const activity = makeActivity({});
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.searchWidget.idInput_custom = "ghost";
        activity.searchWidget.protoblk = { palette: { name: "test-palette" }, name: "ghost" };
        sc.doSearch();

        expect(activity.errorMsg).toHaveBeenCalledWith("Block cannot be found.");
    });

    test("calls makeBlockFromSearch and moveBlock for a known block", () => {
        const block = makeProtoBlock("drum", "drum");
        const activity = makeActivity({ drum: block });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.searchWidget.idInput_custom = "drum";
        activity.searchWidget.protoblk = block;
        sc.doSearch();

        expect(activity.palettes.dict["test-palette"].makeBlockFromSearch).toHaveBeenCalled();
        expect(activity.blocks.moveBlock).toHaveBeenCalledWith(
            42,
            expect.any(Number),
            expect.any(Number)
        );
    });

    test("advances searchBlockPosition after placing a block", () => {
        const block = makeProtoBlock("drum", "drum");
        const activity = makeActivity({ drum: block });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();
        sc.searchBlockPosition = [100, 100];

        activity.searchWidget.idInput_custom = "drum";
        activity.searchWidget.protoblk = block;
        sc.doSearch();

        expect(sc.searchBlockPosition[0]).toBe(100 + global.STANDARDBLOCKHEIGHT);
        expect(sc.searchBlockPosition[1]).toBe(100 + global.STANDARDBLOCKHEIGHT);
    });

    test("returns early without error when searchWidget is not set", () => {
        const activity = makeActivity();
        activity.searchWidget = null;
        setupSearchController(activity);
        expect(() => activity.searchController.doSearch()).not.toThrow();
    });
});

// ---------------------------------------------------------------------------
// doSearch — autocomplete initialization branches
// ---------------------------------------------------------------------------

function makeJQueryElem(alreadyInit = false, instance = null) {
    let capturedOpts = null;
    const initFlag = { value: alreadyInit };
    const elem = {
        data: jest.fn(function (key, val) {
            if (val !== undefined) initFlag.value = val;
            return key === "autocomplete-init" ? initFlag.value : undefined;
        }),
        autocomplete: jest.fn(function (arg) {
            if (typeof arg === "object") capturedOpts = arg;
            if (arg === "instance") return instance;
        }),
        getOpts: () => capturedOpts
    };
    return elem;
}

describe("SearchController.doSearch - autocomplete initialization", () => {
    let $elem;

    beforeEach(() => {
        $elem = makeJQueryElem();
        global.window = global.window || {};
        global.window.jQuery = jest.fn(() => $elem);
    });

    afterEach(() => {
        delete global.window.jQuery;
    });

    test("skips autocomplete setup when already initialised", () => {
        $elem = makeJQueryElem(true);
        global.window.jQuery = jest.fn(() => $elem);

        const activity = makeActivity({ drum: makeProtoBlock("drum", "drum") });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.searchWidget.idInput_custom = "drum";
        activity.searchWidget.protoblk = makeProtoBlock("drum", "drum");
        sc.doSearch();

        expect($elem.autocomplete).not.toHaveBeenCalledWith(
            expect.objectContaining({ source: expect.any(Function) })
        );
    });

    test("source callback filters suggestions by term", () => {
        const activity = makeActivity({ drum: makeProtoBlock("drum", "drum beat") });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.searchWidget.idInput_custom = "";
        activity.searchWidget.value = "";
        sc.doSearch();

        const response = jest.fn();
        $elem.getOpts().source({ term: "drum" }, response);
        expect(response).toHaveBeenCalled();
        expect(response.mock.calls[0][0].some(r => r.value === "drum")).toBe(true);
    });

    test("source callback normalises term to lowercase and trims whitespace", () => {
        const activity = makeActivity({ drum: makeProtoBlock("drum", "drum beat") });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.searchWidget.idInput_custom = "";
        sc.doSearch();

        const response = jest.fn();
        $elem.getOpts().source({ term: "  DRUM  " }, response);
        expect(response.mock.calls[0][0].some(r => r.value === "drum")).toBe(true);
    });

    test("source callback keeps an empty-state row when no blocks match", () => {
        const activity = makeActivity({ drum: makeProtoBlock("drum", "drum beat") });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.searchWidget.idInput_custom = "";
        activity.searchWidget.value = "";
        sc.doSearch();

        const response = jest.fn();
        $elem.getOpts().source({ term: "zzzznonexistent" }, response);
        const items = response.mock.calls[0][0];
        expect(items).toHaveLength(1);
        expect(items[0].isEmptyState).toBe(true);
        expect(items[0].label).toBe("No results found for zzzznonexistent");
    });

    test("renders the empty-state row through SearchUI", () => {
        const instance = { _renderItem: null };
        $elem = makeJQueryElem(false, instance);
        global.window.jQuery = jest.fn(() => $elem);

        const activity = makeActivity({ drum: makeProtoBlock("drum", "drum beat") });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();
        const renderSpy = jest
            .spyOn(activity.searchUI, "renderEmptySearchItem")
            .mockReturnValue("empty-row");

        activity.searchWidget.idInput_custom = "";
        activity.searchWidget.value = "";
        sc.doSearch();

        const ul = { css: jest.fn() };
        const item = { isEmptyState: true, label: "No results found for zzz" };
        expect(instance._renderItem(ul, item)).toBe("empty-row");
        expect(renderSpy).toHaveBeenCalledWith(global.window.jQuery, ul, item);
    });

    test("renders normal item and handles drag and drop with requestAnimationFrame correctly", () => {
        const previousRaf = window.requestAnimationFrame;
        const previousCancelRaf = window.cancelAnimationFrame;

        let rafCallback = null;
        window.requestAnimationFrame = jest.fn(cb => {
            rafCallback = cb;
            return 456;
        });
        window.cancelAnimationFrame = jest.fn();

        try {
            const instance = { _renderItem: null };
            $elem = makeJQueryElem(false, instance);
            global.window.jQuery = jest.fn(() => $elem);

            const protoBlock = makeProtoBlock("drum", "drum beat");
            const activity = makeActivity({ drum: protoBlock });
            setupSearchController(activity);
            const sc = activity.searchController;
            sc.prepSearchWidget();

            activity.searchWidget.idInput_custom = "";
            activity.searchWidget.value = "";
            sc.doSearch();

            const ul = { css: jest.fn(), append: jest.fn() };
            const liEl = {
                addEventListener: jest.fn(),
                append: jest.fn(() => liEl),
                0: {
                    addEventListener: jest.fn(),
                    style: {},
                    querySelector: jest.fn(() => null)
                }
            };
            liEl.appendTo = jest.fn(() => liEl);
            const mockA = { text: jest.fn(() => mockA) };
            const mockSearch = { autocomplete: jest.fn() };
            global.window.jQuery.mockImplementation(selector => {
                if (selector === "<a>") return mockA;
                if (selector === "#search") return mockSearch;
                return liEl;
            });

            let image;
            const originalCreateElement = document.createElement.bind(document);
            document.createElement = jest.fn(tag => {
                if (tag === "img") {
                    const mockImg = originalCreateElement("img");
                    image = mockImg;
                    jest.spyOn(image, "addEventListener");
                    Object.defineProperty(mockImg, "offsetWidth", { value: 20 });
                    Object.defineProperty(mockImg, "offsetHeight", { value: 20 });
                    return mockImg;
                }
                return originalCreateElement(tag);
            });

            const item = {
                isEmptyState: false,
                label: "drum",
                value: "drum",
                specialDict: protoBlock
            };

            jest.spyOn(document, "addEventListener");
            jest.spyOn(document, "removeEventListener");

            instance._renderItem(ul, item);

            image.style.zIndex = "5";

            // Mousedown
            const downHandler = image.addEventListener.mock.calls.find(
                c => c[0] === "mousedown"
            )[1];
            downHandler({
                stopPropagation: jest.fn(),
                stopImmediatePropagation: jest.fn(),
                preventDefault: jest.fn(),
                pageX: 100,
                pageY: 200,
                type: "mousedown"
            });

            expect(image.parentNode).toBe(document.body);
            expect(image.style.zIndex).toBe("35001");

            // Mousemove
            const moveHandler = document.addEventListener.mock.calls.find(
                c => c[0] === "mousemove"
            )[1];
            moveHandler({
                preventDefault: jest.fn(),
                pageX: 150,
                pageY: 260,
                type: "mousemove"
            });

            expect(window.requestAnimationFrame).toHaveBeenCalled();
            expect(rafCallback).not.toBeNull();

            // Mouseup before RAF fires
            const upHandler = document.addEventListener.mock.calls.find(c => c[0] === "mouseup")[1];
            upHandler();

            expect(image.style.zIndex).toBe("5");
            expect(image.parentNode).toBeNull();
            expect(window.cancelAnimationFrame).toHaveBeenCalledWith(456);

            expect(activity.palettes.dict["test-palette"].makeBlockFromSearch).toHaveBeenCalled();

            const makeBlockCb =
                activity.palettes.dict["test-palette"].makeBlockFromSearch.mock.calls[0][2];
            const newBlock = {};
            makeBlockCb(newBlock);
            expect(activity.blocks.moveBlock).toHaveBeenCalledWith(newBlock, 140, 250);
        } finally {
            window.requestAnimationFrame = previousRaf;
            window.cancelAnimationFrame = previousCancelRaf;
        }
    });

    test.each([{ key: "Tab" }, { key: "Tab", shiftKey: true }, { which: 9 }])(
        "leaves Tab navigation alone when a result is active (%j)",
        keys => {
            const block = makeProtoBlock("drum", "drum beat");
            const activity = makeActivity({ drum: block });
            setupSearchController(activity);
            activity.searchController.doSearch();
            const event = { ...keys, preventDefault: jest.fn() };
            const item = { label: "drum beat", value: "drum", specialDict: block };

            expect($elem.getOpts().select(event, { item })).toBe(false);
            expect(event.preventDefault).not.toHaveBeenCalled();
            expect(
                activity.palettes.dict["test-palette"].makeBlockFromSearch
            ).not.toHaveBeenCalled();
        }
    );

    test("select callback does not place a block for the empty-state row", () => {
        const activity = makeActivity({ drum: makeProtoBlock("drum", "drum beat") });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.searchWidget.idInput_custom = "";
        activity.searchWidget.value = "";
        sc.doSearch();

        const event = { preventDefault: jest.fn(), keyCode: 13 };
        const result = $elem.getOpts().select(event, {
            item: { isEmptyState: true, label: "No results found for zzz", specialDict: null }
        });

        expect(result).toBe(false);
        expect(activity.palettes.dict["test-palette"].makeBlockFromSearch).not.toHaveBeenCalled();
        expect(activity.searchWidget.value).toBe("");
    });

    test("select callback sets widget fields and re-runs doSearch", () => {
        const block = makeProtoBlock("drum", "drum beat");
        const activity = makeActivity({ drum: block });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.searchWidget.idInput_custom = "";
        activity.searchWidget.value = "";
        sc.doSearch();

        const event = { preventDefault: jest.fn(), key: "" };
        const ui = { item: { label: "drum beat", value: "drum", specialDict: block } };
        $elem.getOpts().select(event, ui);

        expect(event.preventDefault).toHaveBeenCalled();
        expect(activity.searchWidget.idInput_custom).toBe("");
        sc.doSearch();
        expect(activity.searchWidget.protoblk).toBe(block);
        expect(activity.palettes.dict["test-palette"].makeBlockFromSearch).toHaveBeenCalledTimes(1);
    });

    test.each([
        ["Enter", true],
        ["pointer", false]
    ])("selects a block with %s using the palette dismissal policy", (method, keepsSearchOpen) => {
        document.body.replaceChildren();
        const { Palettes } = require("../../palette");
        const block = makeProtoBlock("drum", "drum beat");
        const activity = makeActivity({ drum: block });
        setupSearchController(activity);
        const sc = activity.searchController;
        activity.hideSearchWidget = jest.fn(() => sc.hideSearchWidget());
        const paletteName = block.palette.name;
        Palettes.prototype.add.call({ activity, dict: activity.palettes.dict }, paletteName);
        const palette = activity.palettes.dict[paletteName];
        palette._makeBlockFromPalette = jest.fn((proto, name, callback) => callback(42));

        try {
            sc.showSearchWidget();
            const escapeListener = sc._searchEscapeListener;
            const event = { preventDefault: jest.fn(), key: method === "Enter" ? "Enter" : "" };
            const ui = { item: { label: "drum beat", value: "drum", specialDict: block } };
            $elem.getOpts().select(event, ui);

            expect(palette._makeBlockFromPalette).toHaveBeenCalledTimes(1);
            expect(activity.blocks.moveBlock).toHaveBeenCalledTimes(1);
            expect(activity.searchWidget.value).toBe("");
            expect(activity.searchWidget.parentElement.hidden).toBe(!keepsSearchOpen);
            expect(activity.searchWidget.style.visibility).toBe(
                keepsSearchOpen ? "visible" : "hidden"
            );
            expect(activity.hideSearchWidget).toHaveBeenCalledTimes(keepsSearchOpen ? 0 : 1);

            if (keepsSearchOpen) {
                expect(sc._searchEscapeListener).toBe(escapeListener);
                activity.searchWidget.value = "next query";
                sc.doSearch();
                expect($elem.autocomplete).toHaveBeenCalledWith("search", "next query");
                expect(palette._makeBlockFromPalette).toHaveBeenCalledTimes(1);
            }
        } finally {
            sc.hideSearchWidget();
            document.body.replaceChildren();
        }
    });

    test("focus callback calls preventDefault", () => {
        const activity = makeActivity({ drum: makeProtoBlock("drum", "drum") });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.searchWidget.idInput_custom = "";
        sc.doSearch();

        const event = { preventDefault: jest.fn() };
        $elem.getOpts().focus(event);
        expect(event.preventDefault).toHaveBeenCalled();
    });

    test("triggers autocomplete search when idInput_custom is empty but value is set", () => {
        const activity = makeActivity();
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.searchWidget.idInput_custom = "";
        activity.searchWidget.value = "drum";
        sc.doSearch();

        expect($elem.autocomplete).toHaveBeenCalledWith("search", "drum");
    });

    test("returns without triggering autocomplete search when both inputs are empty", () => {
        const activity = makeActivity();
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.searchWidget.idInput_custom = "";
        activity.searchWidget.value = "";
        sc.doSearch();

        expect($elem.autocomplete).not.toHaveBeenCalledWith("search", expect.anything());
    });
});

// ---------------------------------------------------------------------------
// doHelpfulSearch — result generation
// ---------------------------------------------------------------------------

describe("SearchController.doHelpfulSearch - result generation", () => {
    let helpfulSearchDivEl;

    beforeEach(() => {
        helpfulSearchDivEl = { style: { display: "" } };
        document.getElementById = jest.fn(id => {
            if (id === "helpfulSearchDiv") return helpfulSearchDivEl;
            return null;
        });
        global.window = global.window || {};
        global.window.jQuery = jest.fn(() => ({
            data: jest.fn(() => false),
            autocomplete: jest.fn()
        }));
    });

    afterEach(() => {
        delete global.window.jQuery;
    });

    test("calls makeBlockFromSearch and moveBlock for a known block", () => {
        const block = makeProtoBlock("drum", "drum");
        const activity = makeActivity({ drum: block });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.helpfulSearchWidget.idInput_custom = "drum";
        activity.helpfulSearchWidget.protoblk = block;
        sc.doHelpfulSearch();

        expect(activity.palettes.dict["test-palette"].makeBlockFromSearch).toHaveBeenCalled();
        expect(activity.blocks.moveBlock).toHaveBeenCalledWith(
            42,
            expect.any(Number),
            expect.any(Number)
        );
    });

    test("advances searchBlockPosition after placing a block in helpful search", () => {
        const block = makeProtoBlock("drum", "drum");
        const activity = makeActivity({ drum: block });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();
        sc.searchBlockPosition = [100, 100];

        activity.helpfulSearchWidget.idInput_custom = "drum";
        activity.helpfulSearchWidget.protoblk = block;
        sc.doHelpfulSearch();

        expect(sc.searchBlockPosition[0]).toBe(100 + global.STANDARDBLOCKHEIGHT);
        expect(sc.searchBlockPosition[1]).toBe(100 + global.STANDARDBLOCKHEIGHT);
    });

    test("calls errorMsg for a deprecated block in helpful search", () => {
        const activity = makeActivity({});
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.searchSuggestions = [{ label: "dummy", value: "dummy", searchTerms: [] }];
        sc.deprecatedBlockNames = ["drum"];

        activity.helpfulSearchWidget.idInput_custom = "drum";
        activity.helpfulSearchWidget.protoblk = { palette: { name: "test-palette" }, name: "drum" };
        sc.doHelpfulSearch();

        expect(activity.errorMsg).toHaveBeenCalledWith("This block is deprecated.");
    });

    test("calls errorMsg when helpful-search block is not found and not deprecated", () => {
        const activity = makeActivity({});
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.helpfulSearchWidget.idInput_custom = "ghost";
        activity.helpfulSearchWidget.protoblk = {
            palette: { name: "test-palette" },
            name: "ghost"
        };
        sc.doHelpfulSearch();

        expect(activity.errorMsg).toHaveBeenCalledWith("Block cannot be found.");
    });
});

// ---------------------------------------------------------------------------
// doHelpfulSearch — autocomplete initialization branches
// ---------------------------------------------------------------------------

describe("SearchController.doHelpfulSearch - autocomplete initialization", () => {
    let $elem;
    let helpfulSearchDivEl;

    beforeEach(() => {
        helpfulSearchDivEl = { style: { display: "" } };
        document.getElementById = jest.fn(id => {
            if (id === "helpfulSearchDiv") return helpfulSearchDivEl;
            return null;
        });
        $elem = makeJQueryElem();
        global.window = global.window || {};
        global.window.jQuery = jest.fn(() => $elem);
    });

    afterEach(() => {
        delete global.window.jQuery;
    });

    test("skips autocomplete setup when already initialised", () => {
        $elem = makeJQueryElem(true);
        global.window.jQuery = jest.fn(() => $elem);

        const activity = makeActivity({ drum: makeProtoBlock("drum", "drum") });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.helpfulSearchWidget.idInput_custom = "drum";
        activity.helpfulSearchWidget.protoblk = makeProtoBlock("drum", "drum");
        sc.doHelpfulSearch();

        expect($elem.autocomplete).not.toHaveBeenCalledWith(
            expect.objectContaining({ source: expect.any(Function) })
        );
    });

    test("source callback filters suggestions by term", () => {
        const activity = makeActivity({ drum: makeProtoBlock("drum", "drum beat") });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.helpfulSearchWidget.idInput_custom = "";
        activity.helpfulSearchWidget.value = "";
        sc.doHelpfulSearch();

        const response = jest.fn();
        $elem.getOpts().source({ term: "drum" }, response);
        expect(response.mock.calls[0][0].some(r => r.value === "drum")).toBe(true);
    });

    test("source callback keeps an empty-state row when no blocks match", () => {
        const activity = makeActivity({ drum: makeProtoBlock("drum", "drum beat") });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.helpfulSearchWidget.idInput_custom = "";
        activity.helpfulSearchWidget.value = "";
        sc.doHelpfulSearch();

        const response = jest.fn();
        $elem.getOpts().source({ term: "zzzznonexistent" }, response);
        const items = response.mock.calls[0][0];
        expect(items).toHaveLength(1);
        expect(items[0].isEmptyState).toBe(true);
        expect(items[0].label).toBe("No results found for zzzznonexistent");
    });

    test("select callback does not place a block for the empty-state row", () => {
        const activity = makeActivity({ drum: makeProtoBlock("drum", "drum beat") });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.helpfulSearchWidget.idInput_custom = "";
        activity.helpfulSearchWidget.value = "";
        sc.doHelpfulSearch();

        const event = { preventDefault: jest.fn() };
        const result = $elem.getOpts().select(event, {
            item: { isEmptyState: true, label: "No results found for zzz", specialDict: null }
        });

        expect(result).toBe(false);
        expect(activity.palettes.dict["test-palette"].makeBlockFromSearch).not.toHaveBeenCalled();
        expect(activity.helpfulSearchWidget.value).toBe("");
    });

    test("renders the empty-state row through SearchUI", () => {
        const instance = { _renderItem: null };
        $elem = makeJQueryElem(false, instance);
        global.window.jQuery = jest.fn(() => $elem);

        const activity = makeActivity({ drum: makeProtoBlock("drum", "drum beat") });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();
        const renderSpy = jest
            .spyOn(activity.searchUI, "renderEmptySearchItem")
            .mockReturnValue("empty-row");

        activity.helpfulSearchWidget.idInput_custom = "";
        activity.helpfulSearchWidget.value = "";
        sc.doHelpfulSearch();

        const ul = { css: jest.fn() };
        const item = { isEmptyState: true, label: "No results found for zzz" };
        expect(instance._renderItem(ul, item)).toBe("empty-row");
        expect(renderSpy).toHaveBeenCalledWith(global.window.jQuery, ul, item);
    });

    test("select callback sets helpfulSearchWidget fields and re-runs doHelpfulSearch", () => {
        const block = makeProtoBlock("drum", "drum beat");
        const activity = makeActivity({ drum: block });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.helpfulSearchWidget.idInput_custom = "";
        activity.helpfulSearchWidget.value = "";
        sc.doHelpfulSearch();

        const event = { preventDefault: jest.fn() };
        const ui = { item: { label: "drum beat", value: "drum", specialDict: block } };
        $elem.getOpts().select(event, ui);

        expect(event.preventDefault).toHaveBeenCalled();
        // The nested doHelpfulSearch() that select triggers places the block and
        // then clears value; idInput_custom is not cleared.
        expect(activity.helpfulSearchWidget.idInput_custom).toBe("drum");
        expect(activity.helpfulSearchWidget.protoblk).toBe(block);
        expect(activity.palettes.dict["test-palette"].makeBlockFromSearch).toHaveBeenCalled();
    });

    test("focus callback calls preventDefault", () => {
        const activity = makeActivity({ drum: makeProtoBlock("drum", "drum") });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.helpfulSearchWidget.idInput_custom = "";
        sc.doHelpfulSearch();

        const event = { preventDefault: jest.fn() };
        $elem.getOpts().focus(event);
        expect(event.preventDefault).toHaveBeenCalled();
    });

    test("triggers autocomplete search when idInput_custom is empty but value is set", () => {
        const activity = makeActivity();
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.helpfulSearchWidget.idInput_custom = "";
        activity.helpfulSearchWidget.value = "drum";
        sc.doHelpfulSearch();

        expect($elem.autocomplete).toHaveBeenCalledWith("search", "drum");
    });

    test("returns without autocomplete search when both helpfulSearch inputs are empty", () => {
        const activity = makeActivity();
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.prepSearchWidget();

        activity.helpfulSearchWidget.idInput_custom = "";
        activity.helpfulSearchWidget.value = "";
        sc.doHelpfulSearch();

        expect($elem.autocomplete).not.toHaveBeenCalledWith("search", expect.anything());
    });
});

// ---------------------------------------------------------------------------
// showHelpfulSearchWidget
// ---------------------------------------------------------------------------

describe("SearchController.showHelpfulSearchWidget", () => {
    let $elem;
    let helpfulWheelDivEl;

    beforeEach(() => {
        helpfulWheelDivEl = { style: { display: "block" } };
        document.getElementById = jest.fn(id => {
            if (id === "helpfulWheelDiv") return helpfulWheelDivEl;
            return null;
        });
        $elem = makeJQueryElem();
        global.window = global.window || {};
        global.window.jQuery = jest.fn(() => $elem);
    });

    afterEach(() => {
        delete global.window.jQuery;
    });

    test("does not activate widget when helpfulSearchDiv is not in display:block", () => {
        const activity = makeActivity();
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.helpfulSearchDiv = { style: { display: "none" } };

        sc.showHelpfulSearchWidget();

        expect(activity.helpfulSearchWidget.style.visibility).toBe("hidden");
    });

    test("silently catches when autocomplete destroy throws", () => {
        $elem.autocomplete = jest.fn(() => {
            throw new Error("not initialized");
        });
        global.window.jQuery = jest.fn(() => $elem);

        const activity = makeActivity();
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.helpfulSearchDiv = { style: { display: "none" } };

        expect(() => sc.showHelpfulSearchWidget()).not.toThrow();
    });

    test("makes helpfulSearchWidget visible and schedules doHelpfulSearch when div is block", () => {
        jest.useFakeTimers();

        const activity = makeActivity({ drum: makeProtoBlock("drum", "drum") });
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.helpfulSearchDiv = { style: { display: "block" } };

        const doHelpfulSearchSpy = jest.spyOn(sc, "doHelpfulSearch").mockImplementation(() => {});

        sc.showHelpfulSearchWidget();

        expect(activity.helpfulSearchWidget.style.visibility).toBe("visible");
        expect(helpfulWheelDivEl.style.display).toBe("none");

        jest.runAllTimers();
        expect(activity.helpfulSearchWidget.focus).toHaveBeenCalled();
        expect(doHelpfulSearchSpy).toHaveBeenCalled();

        jest.useRealTimers();
    });
});

// ---------------------------------------------------------------------------
// _hideHelpfulSearchWidget
// ---------------------------------------------------------------------------

describe("SearchController._hideHelpfulSearchWidget", () => {
    let helpfulWheelDivEl;

    beforeEach(() => {
        helpfulWheelDivEl = { style: { display: "block" } };
        document.getElementById = jest.fn(id => {
            if (id === "helpfulWheelDiv") return helpfulWheelDivEl;
            return null;
        });
    });

    test("sets helpfulWheelDiv display to none when it is visible", () => {
        const activity = makeActivity();
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.helpfulSearchDiv = null;
        helpfulWheelDivEl.style.display = "block";

        sc._hideHelpfulSearchWidget();

        expect(helpfulWheelDivEl.style.display).toBe("none");
        expect(activity.__tick).toHaveBeenCalled();
    });

    test("does not reassign helpfulWheelDiv display when already none", () => {
        const activity = makeActivity();
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.helpfulSearchDiv = null;
        helpfulWheelDivEl.style.display = "none";

        sc._hideHelpfulSearchWidget();

        expect(helpfulWheelDivEl.style.display).toBe("none");
    });

    test("skips removeChild when helpfulSearchDiv has no parentNode", () => {
        const activity = makeActivity();
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.helpfulSearchDiv = { parentNode: null };

        expect(() => sc._hideHelpfulSearchWidget()).not.toThrow();
    });

    test("calls removeChild when helpfulSearchDiv has a parentNode", () => {
        const removeChild = jest.fn();
        const activity = makeActivity();
        setupSearchController(activity);
        const sc = activity.searchController;
        sc.helpfulSearchDiv = { parentNode: { removeChild } };

        sc._hideHelpfulSearchWidget();

        expect(removeChild).toHaveBeenCalledWith(sc.helpfulSearchDiv);
    });
});

describe("SearchController touch result placement", () => {
    let activity, placeBlock;

    let row, listeners, originalAutocomplete, originalJQuery;
    const $ = jest.requireActual("jquery");

    beforeEach(() => {
        // Earlier suites assign DOM mocks directly. Use real DOM methods for gestures.
        delete document.getElementById;
        delete document.createElement;
        delete document.addEventListener;
        delete document.removeEventListener;
        delete document.body.appendChild;
        delete document.body.removeChild;
        document.body.innerHTML = '<input id="search"><ul id="touch-search-results"></ul>';
        originalAutocomplete = $.fn.autocomplete;
        originalJQuery = window.jQuery;
        const instance = {};
        $.fn.autocomplete = jest.fn(function (arg) {
            return arg === "instance" ? instance : this;
        });
        window.jQuery = $;
        listeners = jest.spyOn(document, "addEventListener");

        const block = makeProtoBlock("forward", "forward");
        activity = makeActivity({ forward: block });
        activity.searchWidget = document.getElementById("search");
        placeBlock = activity.palettes.dict["test-palette"].makeBlockFromSearch;
        setupSearchController(activity);
        activity.searchController.doSearch();
        const item = { label: "forward", value: "forward", specialDict: block };
        row = instance._renderItem($("#touch-search-results"), item)[0].querySelector("img");
    });

    afterEach(() => {
        for (const [type, listener, options] of listeners.mock.calls) {
            document.removeEventListener(type, listener, options);
        }
        listeners.mockRestore();
        $.fn.autocomplete = originalAutocomplete;
        window.jQuery = originalJQuery;
        document.body.innerHTML = "";
    });

    function touch(type, x, y, scrollX = 0, scrollY = 0) {
        const event = new Event(type, { bubbles: true, cancelable: true });
        Object.defineProperty(event, "touches", {
            value:
                type === "touchend"
                    ? []
                    : [{ clientX: x, clientY: y, pageX: x + scrollX, pageY: y + scrollY }]
        });
        return event;
    }

    test("places a block after a touch tap without movement", () => {
        row.dispatchEvent(touch("touchstart", 150, 180));
        document.dispatchEvent(touch("touchend", 150, 180));

        expect(placeBlock).toHaveBeenCalledTimes(1);
        expect(activity.blocks.moveBlock).toHaveBeenCalledWith(42, 150, 180);
    });

    test("places a dragged block at the last touch position", () => {
        row.dispatchEvent(touch("touchstart", 150, 180));
        document.dispatchEvent(touch("touchmove", 300, 350));
        document.dispatchEvent(touch("touchend", 300, 350));

        expect(placeBlock).toHaveBeenCalledTimes(1);
        expect(activity.blocks.moveBlock).toHaveBeenCalledWith(42, 300, 350);
    });

    test("still places a block after a mouse click", () => {
        row.dispatchEvent(
            new MouseEvent("mousedown", { bubbles: true, clientX: 150, clientY: 180 })
        );
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));

        expect(placeBlock).toHaveBeenCalledTimes(1);
        expect(activity.blocks.moveBlock).toHaveBeenCalledWith(42, 150, 180);
    });

    test("uses page coordinates for a stationary tap on a scrolled page", () => {
        row.dispatchEvent(touch("touchstart", 150, 180, 40, 90));
        document.dispatchEvent(touch("touchend", 150, 180, 40, 90));

        expect(placeBlock).toHaveBeenCalledTimes(1);
        expect(activity.blocks.moveBlock).toHaveBeenCalledWith(42, 190, 270);
    });

    test("does not repeat a completed touch placement on the next mouse gesture", () => {
        row.dispatchEvent(touch("touchstart", 150, 180));
        document.dispatchEvent(touch("touchend", 150, 180));
        row.dispatchEvent(
            new MouseEvent("mousedown", { bubbles: true, clientX: 250, clientY: 280 })
        );
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));

        expect(placeBlock).toHaveBeenCalledTimes(2);
        expect(activity.blocks.moveBlock).toHaveBeenLastCalledWith(42, 250, 280);
    });

    test("does not repeat a completed mouse placement on a later touch release", () => {
        row.dispatchEvent(
            new MouseEvent("mousedown", { bubbles: true, clientX: 150, clientY: 180 })
        );
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
        document.dispatchEvent(touch("touchend", 250, 280));

        expect(placeBlock).toHaveBeenCalledTimes(1);
    });
});
