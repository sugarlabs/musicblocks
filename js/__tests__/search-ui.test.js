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

const { SearchUI, setupSearchUI } = require("../search-ui.js");

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeActivity() {
    const searchWidget = {
        style: { visibility: "hidden", zIndex: "", border: "", left: "", top: "" },
        value: null,
        idInput_custom: "",
        protoblk: null,
        focus: jest.fn(),
        placeholder: ""
    };
    const helpfulSearchWidget = {
        style: { visibility: "hidden", zIndex: "" },
        value: null,
        idInput_custom: "",
        protoblk: null,
        focus: jest.fn(),
        placeholder: ""
    };
    return {
        searchWidget,
        helpfulSearchWidget,
        palettes: {
            getSearchPos: jest.fn(() => ({ x: 10, y: 20 }))
        },
        getStageScale: jest.fn(() => 1),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        __tick: jest.fn(),
        closeHelpfulWheel: jest.fn(() => {
            const helpfulWheelDiv = document.getElementById("helpfulWheelDiv");
            const wasOpen = Boolean(helpfulWheelDiv && helpfulWheelDiv.style.display !== "none");
            if (wasOpen) helpfulWheelDiv.style.display = "none";
            return wasOpen;
        })
    };
}

// ---------------------------------------------------------------------------
// setupSearchUI factory
// ---------------------------------------------------------------------------

describe("setupSearchUI", () => {
    test("returns a SearchUI instance", () => {
        const activity = makeActivity();
        const ui = setupSearchUI(activity);
        expect(ui).toBeInstanceOf(SearchUI);
    });

    test("does not attach ui to activity", () => {
        const activity = makeActivity();
        setupSearchUI(activity);
        expect(activity.searchUI).toBeUndefined();
    });
});

// ---------------------------------------------------------------------------
// Constructor
// ---------------------------------------------------------------------------

describe("SearchUI constructor", () => {
    test("initialises with null helpfulSearchDiv", () => {
        const ui = new SearchUI(makeActivity());
        expect(ui.helpfulSearchDiv).toBeNull();
    });
});

// ---------------------------------------------------------------------------
// createSearchUI
// ---------------------------------------------------------------------------

describe("SearchUI.createSearchUI", () => {
    beforeEach(() => {
        document.createElement = jest.fn(tag => ({
            tagName: tag,
            style: {},
            setAttribute: jest.fn(),
            classList: { add: jest.fn() },
            placeholder: ""
        }));
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("creates a helpfulSearchWidget and attaches it to activity", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.createSearchUI();
        expect(activity.helpfulSearchWidget).toBeDefined();
        expect(document.createElement).toHaveBeenCalledWith("input");
    });

    test("sets id, visibility, placeholder, and class on the created input", () => {
        const mockInput = {
            style: {},
            setAttribute: jest.fn(),
            classList: { add: jest.fn() },
            placeholder: ""
        };
        document.createElement = jest.fn(() => mockInput);

        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.createSearchUI();

        expect(mockInput.setAttribute).toHaveBeenCalledWith("id", "helpfulSearch");
        expect(mockInput.style.visibility).toBe("hidden");
        expect(mockInput.placeholder).toBe("Search for blocks");
        expect(mockInput.classList.add).toHaveBeenCalledWith("ui-autocomplete");
    });
});

// ---------------------------------------------------------------------------
// show
// ---------------------------------------------------------------------------

describe("SearchUI.show", () => {
    test("makes the search widget visible", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        activity.searchWidget.style.visibility = "hidden";

        ui.show();

        expect(activity.searchWidget.style.visibility).toBe("visible");
    });

    test("positions the widget from palettes.getSearchPos", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);

        ui.show();

        expect(activity.searchWidget.style.left).toBe("10px");
        expect(activity.searchWidget.style.top).toBe("20px");
    });

    test("sets zIndex and border on the widget", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.show();
        expect(activity.searchWidget.style.zIndex).toBe(1001);
        expect(activity.searchWidget.style.border).toBe("2px solid lightblue");
    });

    test("makes an existing ui-menu element visible", () => {
        const mockMenu = { style: { visibility: "hidden" } };
        global.docByClass = () => [mockMenu];

        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.show();

        expect(mockMenu.style.visibility).toBe("visible");
        global.docByClass = () => [];
    });
});

// ---------------------------------------------------------------------------
// hide
// ---------------------------------------------------------------------------

describe("SearchUI.hide", () => {
    test("sets visibility to hidden and clears idInput_custom", () => {
        const activity = makeActivity();
        activity.searchWidget.style.visibility = "visible";
        activity.searchWidget.idInput_custom = "drum";

        const ui = new SearchUI(activity);
        ui.hide();

        expect(activity.searchWidget.style.visibility).toBe("hidden");
        expect(activity.searchWidget.idInput_custom).toBe("");
    });

    test("hides an existing ui-menu element", () => {
        const mockMenu = { style: { visibility: "visible" } };
        global.docByClass = () => [mockMenu];

        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.hide();

        expect(mockMenu.style.visibility).toBe("hidden");
        global.docByClass = () => [];
    });
});

// ---------------------------------------------------------------------------
// focusInput
// ---------------------------------------------------------------------------

describe("SearchUI.focusInput", () => {
    test("calls focus on the search widget", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.focusInput();
        expect(activity.searchWidget.focus).toHaveBeenCalled();
    });

    test("does not throw when searchWidget is null", () => {
        const activity = makeActivity();
        activity.searchWidget = null;
        const ui = new SearchUI(activity);
        expect(() => ui.focusInput()).not.toThrow();
    });
});

// ---------------------------------------------------------------------------
// updateQuery
// ---------------------------------------------------------------------------

describe("SearchUI.updateQuery", () => {
    test("sets the value on the search widget", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.updateQuery("drum");
        expect(activity.searchWidget.value).toBe("drum");
    });

    test("does not throw when searchWidget is null", () => {
        const activity = makeActivity();
        activity.searchWidget = null;
        const ui = new SearchUI(activity);
        expect(() => ui.updateQuery("drum")).not.toThrow();
    });
});

// ---------------------------------------------------------------------------
// Stubs: highlightMatches, clearHighlights, updateResultCounter
// ---------------------------------------------------------------------------

describe("SearchUI stubs", () => {
    test("highlightMatches is a no-op", () => {
        const ui = new SearchUI(makeActivity());
        expect(() => ui.highlightMatches()).not.toThrow();
    });

    test("clearHighlights is a no-op", () => {
        const ui = new SearchUI(makeActivity());
        expect(() => ui.clearHighlights()).not.toThrow();
    });

    test("updateResultCounter is a no-op", () => {
        const ui = new SearchUI(makeActivity());
        expect(() => ui.updateResultCounter(5)).not.toThrow();
    });
});

describe("SearchUI empty search results", () => {
    test("wrapEmptySearchResults returns matches unchanged", () => {
        const ui = new SearchUI(makeActivity());
        const results = [{ label: "drum", value: "drum" }];
        expect(ui.wrapEmptySearchResults("drum", results, "Drum")).toBe(results);
    });

    test("wrapEmptySearchResults names the query in the empty-state label", () => {
        const ui = new SearchUI(makeActivity());
        const wrapped = ui.wrapEmptySearchResults("xyz", [], "XYZ");
        expect(wrapped).toHaveLength(1);
        expect(wrapped[0].isEmptyState).toBe(true);
        expect(wrapped[0].label).toBe("No results found for XYZ");
        expect(ui.isEmptySearchResult(wrapped[0])).toBe(true);
    });

    test("wrapEmptySearchResults preserves replacement tokens in the query", () => {
        const ui = new SearchUI(makeActivity());
        for (const query of ["$&", "$$", "$`", "$'"]) {
            const wrapped = ui.wrapEmptySearchResults(query, [], query);
            expect(wrapped[0].label).toBe(`No results found for ${query}`);
        }
    });

    test("wrapEmptySearchResults leaves a blank query empty", () => {
        const ui = new SearchUI(makeActivity());
        expect(ui.wrapEmptySearchResults("", [], "")).toEqual([]);
        expect(ui.wrapEmptySearchResults("", null, "")).toEqual([]);
    });

    test("wrapEmptySearchResults uses the match term when displayTerm is omitted", () => {
        const ui = new SearchUI(makeActivity());
        expect(ui.wrapEmptySearchResults("xyz", [])[0].label).toBe("No results found for xyz");
        expect(ui.wrapEmptySearchResults("xyz", [], null)[0].label).toBe(
            "No results found for xyz"
        );
    });

    test("renderEmptySearchItem draws a disabled row without artwork", () => {
        const li = {
            0: { className: "", setAttribute: jest.fn() },
            addClass: jest.fn(),
            append: jest.fn(),
            appendTo: jest.fn(function () {
                return this;
            })
        };
        const anchor = {
            0: { setAttribute: jest.fn() },
            text: jest.fn(function () {
                return this;
            })
        };
        const $j = jest.fn(selector => {
            if (selector === "<li></li>") return li;
            if (selector === "<a>") return anchor;
            return {};
        });
        const ul = { css: jest.fn(() => ul) };
        const ui = new SearchUI(makeActivity());

        const rendered = ui.renderEmptySearchItem($j, ul, {
            label: "No results found for xyz",
            isEmptyState: true
        });

        expect(li.addClass).toHaveBeenCalledWith("ui-state-disabled search-no-results");
        expect(li[0].setAttribute).toHaveBeenCalledWith("aria-disabled", "true");
        expect(anchor.text).toHaveBeenCalledWith("No results found for xyz");
        expect(anchor[0].setAttribute).toHaveBeenCalledWith("role", "status");
        expect(anchor[0].setAttribute).toHaveBeenCalledWith("aria-live", "polite");
        expect(rendered).toBe(li);
    });

    test("decorateEmptySearchItem keeps existing classes and skips missing nodes", () => {
        const li = {
            0: { className: "ui-menu-item", setAttribute: jest.fn() },
            append: jest.fn()
        };
        const $j = jest.fn(() => ({
            text: jest.fn(function () {
                return this;
            })
        }));
        const ui = new SearchUI(makeActivity());

        ui.decorateEmptySearchItem(li, { label: "No results found for xyz" }, $j);

        expect(li[0].className).toBe("ui-menu-item ui-state-disabled search-no-results");
        expect(li[0].setAttribute).toHaveBeenCalledWith("aria-disabled", "true");
    });

    test("renderEmptySearchItem still appends when ul.css is missing", () => {
        const li = {
            0: { className: "", setAttribute: jest.fn() },
            addClass: jest.fn(),
            append: jest.fn(),
            appendTo: jest.fn(function () {
                return this;
            })
        };
        const anchor = {
            0: { setAttribute: jest.fn() },
            text: jest.fn(function () {
                return this;
            })
        };
        const $j = jest.fn(selector => {
            if (selector === "<li></li>") return li;
            if (selector === "<a>") return anchor;
            return {};
        });
        const ui = new SearchUI(makeActivity());

        expect(ui.renderEmptySearchItem($j, {}, { label: "No results found for xyz" })).toBe(li);
        expect(li.appendTo).toHaveBeenCalledWith({});
    });
});

// ---------------------------------------------------------------------------
// setupMainAutocomplete
// ---------------------------------------------------------------------------

describe("SearchUI.setupMainAutocomplete", () => {
    let $elem;

    beforeEach(() => {
        $elem = {
            _initFlag: false,
            _capturedOpts: null,
            data: jest.fn(function (key, val) {
                if (val !== undefined) this._initFlag = val;
                return key === "autocomplete-init" ? this._initFlag : undefined;
            }),
            autocomplete: jest.fn(function (arg) {
                if (typeof arg === "object") this._capturedOpts = arg;
                if (arg === "instance") return null;
            })
        };
        global.window = global.window || {};
        global.window.jQuery = jest.fn(() => $elem);
    });

    afterEach(() => {
        delete global.window.jQuery;
    });

    test("calls jQuery autocomplete with source, appendTo, select, and focus options", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.setupMainAutocomplete(() => [], jest.fn(), jest.fn());
        expect($elem.autocomplete).toHaveBeenCalledWith(
            expect.objectContaining({
                source: expect.any(Function),
                appendTo: "body",
                select: expect.any(Function),
                focus: expect.any(Function)
            })
        );
    });

    test("marks autocomplete as initialised to prevent double-init", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.setupMainAutocomplete(() => [], jest.fn(), jest.fn());
        expect($elem.data).toHaveBeenCalledWith("autocomplete-init", true);
    });

    test("skips setup when already initialised", () => {
        $elem._initFlag = true;
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.setupMainAutocomplete(() => [], jest.fn(), jest.fn());
        expect($elem.autocomplete).not.toHaveBeenCalledWith(
            expect.objectContaining({ source: expect.any(Function) })
        );
    });

    test("source callback passes term through sourceFn", () => {
        const sourceFn = jest.fn(() => [{ label: "drum" }]);
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.setupMainAutocomplete(sourceFn, jest.fn(), jest.fn());

        const response = jest.fn();
        $elem._capturedOpts.source({ term: "  DRUM  " }, response);

        expect(sourceFn).toHaveBeenCalledWith("drum");
        expect(response).toHaveBeenCalledWith([{ label: "drum" }]);
    });

    test("source callback keeps the menu open with an empty-state item when nothing matches", () => {
        const sourceFn = jest.fn(() => []);
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.setupMainAutocomplete(sourceFn, jest.fn(), jest.fn());

        const response = jest.fn();
        $elem._capturedOpts.source({ term: "zzzznonexistent" }, response);

        expect(sourceFn).toHaveBeenCalledWith("zzzznonexistent");
        expect(response).toHaveBeenCalledWith([
            expect.objectContaining({
                isEmptyState: true,
                label: "No results found for zzzznonexistent"
            })
        ]);
    });

    test("source callback does not inject an empty-state item for a blank query", () => {
        const sourceFn = jest.fn(() => []);
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.setupMainAutocomplete(sourceFn, jest.fn(), jest.fn());

        const response = jest.fn();
        $elem._capturedOpts.source({ term: "   " }, response);

        expect(response).toHaveBeenCalledWith([]);
    });

    test("select callback ignores the empty-state item", () => {
        const selectCb = jest.fn();
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.setupMainAutocomplete(() => [], selectCb, jest.fn());

        const event = { preventDefault: jest.fn(), keyCode: 13 };
        const result = $elem._capturedOpts.select(event, {
            item: { isEmptyState: true, label: "No results found for zzz" }
        });

        expect(event.preventDefault).toHaveBeenCalled();
        expect(result).toBe(false);
        expect(selectCb).not.toHaveBeenCalled();
        expect(activity.searchWidget.value).toBeNull();
    });

    test("select callback updates searchWidget fields and calls selectCb", () => {
        const selectCb = jest.fn();
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.setupMainAutocomplete(() => [], selectCb, jest.fn());

        const item = { label: "drum", value: "drum-id", specialDict: { name: "drum" } };
        const event = { preventDefault: jest.fn(), key: "" };
        $elem._capturedOpts.select(event, { item });

        expect(event.preventDefault).toHaveBeenCalled();
        expect(activity.searchWidget.value).toBe("drum");
        expect(activity.searchWidget.idInput_custom).toBe("drum-id");
        expect(activity.searchWidget.protoblk).toBe(item.specialDict);
        expect(selectCb).toHaveBeenCalledWith(item, "");
    });

    test("focus callback calls event.preventDefault", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.setupMainAutocomplete(() => [], jest.fn(), jest.fn());

        const event = { preventDefault: jest.fn() };
        $elem._capturedOpts.focus(event);
        expect(event.preventDefault).toHaveBeenCalled();
    });
});

// ---------------------------------------------------------------------------
// showHelpfulInput
// ---------------------------------------------------------------------------

describe("SearchUI.showHelpfulInput", () => {
    let helpfulWheelDivEl;

    beforeEach(() => {
        helpfulWheelDivEl = { style: { display: "block" } };
        document.getElementById = jest.fn(id => {
            if (id === "helpfulWheelDiv") return helpfulWheelDivEl;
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
        jest.restoreAllMocks();
    });

    test("makes helpfulSearchWidget visible", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.showHelpfulInput();
        expect(activity.helpfulSearchWidget.style.visibility).toBe("visible");
    });

    test("hides helpfulWheelDiv", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.showHelpfulInput();
        expect(helpfulWheelDivEl.style.display).toBe("none");
    });

    test("silently ignores autocomplete destroy errors", () => {
        global.window.jQuery = jest.fn(() => ({
            data: jest.fn(() => false),
            autocomplete: jest.fn(() => {
                throw new Error("not initialized");
            })
        }));
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        expect(() => ui.showHelpfulInput()).not.toThrow();
    });
});

// ---------------------------------------------------------------------------
// focusHelpfulInput
// ---------------------------------------------------------------------------

describe("SearchUI.focusHelpfulInput", () => {
    test("calls focus on helpfulSearchWidget", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.focusHelpfulInput();
        expect(activity.helpfulSearchWidget.focus).toHaveBeenCalled();
    });

    test("does not throw when helpfulSearchWidget is null", () => {
        const activity = makeActivity();
        activity.helpfulSearchWidget = null;
        const ui = new SearchUI(activity);
        expect(() => ui.focusHelpfulInput()).not.toThrow();
    });
});

// ---------------------------------------------------------------------------
// buildHelpfulSearchDiv
// ---------------------------------------------------------------------------

describe("SearchUI.buildHelpfulSearchDiv", () => {
    beforeEach(() => {
        document.getElementById = jest.fn(() => null);
        document.body.appendChild = jest.fn();
        document.createElement = jest.fn(tag => ({
            tagName: tag,
            style: { cssText: "" },
            setAttribute: jest.fn(),
            appendChild: jest.fn(),
            textContent: "",
            id: ""
        }));
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("creates helpfulSearchDiv and sets it on the instance", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.buildHelpfulSearchDiv();
        expect(ui.helpfulSearchDiv).not.toBeNull();
    });

    test("appends helpfulSearchDiv to document.body", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.buildHelpfulSearchDiv();
        expect(document.body.appendChild).toHaveBeenCalled();
    });

    test("returns an object with closeButton property", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        const result = ui.buildHelpfulSearchDiv();
        expect(result).toHaveProperty("closeButton");
    });
});

// ---------------------------------------------------------------------------
// removeHelpfulSearchDiv
// ---------------------------------------------------------------------------

describe("SearchUI.removeHelpfulSearchDiv", () => {
    let helpfulWheelDivEl;

    beforeEach(() => {
        helpfulWheelDivEl = { style: { display: "block" } };
        document.getElementById = jest.fn(id => {
            if (id === "helpfulWheelDiv") return helpfulWheelDivEl;
            return null;
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("sets helpfulWheelDiv display to none", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.helpfulSearchDiv = null;
        ui.removeHelpfulSearchDiv();
        expect(helpfulWheelDivEl.style.display).toBe("none");
    });

    test("removes helpfulSearchDiv from the DOM and nulls the reference", () => {
        const removeChild = jest.fn();
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        const helpfulDiv = { parentNode: { removeChild } };
        ui.helpfulSearchDiv = helpfulDiv;

        ui.removeHelpfulSearchDiv();

        expect(removeChild).toHaveBeenCalledWith(helpfulDiv);
        expect(ui.helpfulSearchDiv).toBeNull();
    });

    test("does not throw when helpfulSearchDiv has no parentNode", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.helpfulSearchDiv = { parentNode: null };
        expect(() => ui.removeHelpfulSearchDiv()).not.toThrow();
    });

    test("does not change display when helpfulWheelDiv is already none", () => {
        helpfulWheelDivEl.style.display = "none";
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.removeHelpfulSearchDiv();
        expect(helpfulWheelDivEl.style.display).toBe("none");
    });
});

// ---------------------------------------------------------------------------
// destroy
// ---------------------------------------------------------------------------

describe("SearchUI.destroy", () => {
    let helpfulWheelDivEl;

    beforeEach(() => {
        helpfulWheelDivEl = { style: { display: "block" } };
        document.getElementById = jest.fn(id => {
            if (id === "helpfulWheelDiv") return helpfulWheelDivEl;
            return null;
        });
        global.docByClass = () => [];
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("hides the main search widget", () => {
        const activity = makeActivity();
        activity.searchWidget.style.visibility = "visible";
        const ui = new SearchUI(activity);

        ui.destroy();

        expect(activity.searchWidget.style.visibility).toBe("hidden");
    });

    test("calls removeHelpfulSearchDiv", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        const spy = jest.spyOn(ui, "removeHelpfulSearchDiv");

        ui.destroy();

        expect(spy).toHaveBeenCalled();
    });

    test("does not throw when searchWidget is null", () => {
        const activity = makeActivity();
        activity.searchWidget = null;
        const ui = new SearchUI(activity);
        expect(() => ui.destroy()).not.toThrow();
    });
});

// ---------------------------------------------------------------------------
// State queries
// ---------------------------------------------------------------------------

describe("SearchUI.isVisible", () => {
    test("returns true when searchWidget visibility is 'visible'", () => {
        const activity = makeActivity();
        activity.searchWidget.style.visibility = "visible";
        const ui = new SearchUI(activity);
        expect(ui.isVisible()).toBe(true);
    });

    test("returns false when searchWidget visibility is 'hidden'", () => {
        const activity = makeActivity();
        activity.searchWidget.style.visibility = "hidden";
        const ui = new SearchUI(activity);
        expect(ui.isVisible()).toBe(false);
    });

    test("returns false when searchWidget is null", () => {
        const activity = makeActivity();
        activity.searchWidget = null;
        const ui = new SearchUI(activity);
        expect(ui.isVisible()).toBe(false);
    });
});

describe("SearchUI.isHelpfulSearchVisible", () => {
    test("returns true when helpfulSearchDiv is set and display is block", () => {
        const ui = new SearchUI(makeActivity());
        ui.helpfulSearchDiv = { style: { display: "block" } };
        expect(ui.isHelpfulSearchVisible()).toBe(true);
    });

    test("returns false when helpfulSearchDiv is null", () => {
        const ui = new SearchUI(makeActivity());
        ui.helpfulSearchDiv = null;
        expect(ui.isHelpfulSearchVisible()).toBe(false);
    });

    test("returns false when helpfulSearchDiv display is not block", () => {
        const ui = new SearchUI(makeActivity());
        ui.helpfulSearchDiv = { style: { display: "none" } };
        expect(ui.isHelpfulSearchVisible()).toBe(false);
    });
});

describe("SearchUI.isHelpfulSearchWidgetOn", () => {
    test("returns the same value as isHelpfulSearchVisible()", () => {
        const ui = new SearchUI(makeActivity());
        ui.helpfulSearchDiv = { style: { display: "block" } };
        expect(ui.isHelpfulSearchWidgetOn).toBe(ui.isHelpfulSearchVisible());
    });
});

describe("SearchUI.isHelpfulSearchDivMounted", () => {
    test("returns true when #helpfulSearchDiv exists in the DOM", () => {
        document.getElementById = jest.fn(id =>
            id === "helpfulSearchDiv" ? { id: "helpfulSearchDiv" } : null
        );
        const ui = new SearchUI(makeActivity());
        expect(ui.isHelpfulSearchDivMounted()).toBe(true);
        jest.restoreAllMocks();
    });

    test("returns false when #helpfulSearchDiv is absent", () => {
        document.getElementById = jest.fn(() => null);
        const ui = new SearchUI(makeActivity());
        expect(ui.isHelpfulSearchDivMounted()).toBe(false);
        jest.restoreAllMocks();
    });
});

describe("SearchUI.containsMainSearchTarget", () => {
    let searchEl, menuEl;

    beforeEach(() => {
        searchEl = {
            style: { visibility: "visible" },
            contains: jest.fn(() => false)
        };
        menuEl = {
            style: { display: "block" },
            contains: jest.fn(() => false)
        };
        document.getElementById = jest.fn(id => {
            if (id === "search") return searchEl;
            if (id === "ui-id-1") return menuEl;
            return null;
        });
        document.querySelector = jest.fn(() => null);
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("returns true when target is the search input itself", () => {
        const ui = new SearchUI(makeActivity());
        expect(ui.containsMainSearchTarget(searchEl)).toBe(true);
    });

    test("returns true when target is inside the autocomplete menu", () => {
        const target = {};
        menuEl.contains = jest.fn(t => t === target);
        const ui = new SearchUI(makeActivity());
        expect(ui.containsMainSearchTarget(target)).toBe(true);
    });

    test("returns true when target is inside the palette search row", () => {
        const target = {};
        const paletteRow = { contains: jest.fn(t => t === target) };
        document.querySelector = jest.fn(() => paletteRow);
        searchEl.style.visibility = "hidden";
        menuEl.style.display = "none";
        const ui = new SearchUI(makeActivity());
        expect(ui.containsMainSearchTarget(target)).toBe(true);
    });

    test("returns false for an unrelated target", () => {
        searchEl.style.visibility = "hidden";
        menuEl.style.display = "none";
        const ui = new SearchUI(makeActivity());
        expect(ui.containsMainSearchTarget({})).toBe(false);
    });
});

// ---------------------------------------------------------------------------
// setupMainAutocomplete — _renderItem assignment (instance branch)
// ---------------------------------------------------------------------------

describe("SearchUI.setupMainAutocomplete — instance renderItem", () => {
    test("assigns _renderItem on the autocomplete instance when it exists", () => {
        const instance = { _renderItem: null };
        const $elem = {
            _initFlag: false,
            data: jest.fn(function (key, val) {
                if (val !== undefined) this._initFlag = val;
                return key === "autocomplete-init" ? this._initFlag : undefined;
            }),
            autocomplete: jest.fn(function (arg) {
                if (arg === "instance") return instance;
            })
        };
        global.window.jQuery = jest.fn(() => $elem);

        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.setupMainAutocomplete(() => [], jest.fn(), jest.fn());

        expect(typeof instance._renderItem).toBe("function");
        delete global.window.jQuery;
    });

    test("attaches menu event handlers to instance.menu.element that call stopPropagation, preventDefault, and re-focus search input", () => {
        const focusFn = jest.fn();
        const onFn = jest.fn((evt, cb) => {
            if (evt === "mousedown mouseup click dblclick pointerdown") {
                const mockEvt = {
                    type: "mousedown",
                    preventDefault: jest.fn(),
                    stopPropagation: jest.fn()
                };
                cb(mockEvt);
                expect(mockEvt.stopPropagation).toHaveBeenCalled();
                expect(mockEvt.preventDefault).toHaveBeenCalled();
                expect(focusFn).toHaveBeenCalled();
            }
        });
        const instance = { _renderItem: null, menu: { element: { on: onFn } } };
        const $elem = {
            _initFlag: false,
            focus: focusFn,
            data: jest.fn(function (key, val) {
                if (val !== undefined) this._initFlag = val;
                return key === "autocomplete-init" ? this._initFlag : undefined;
            }),
            autocomplete: jest.fn(function (arg) {
                if (arg === "instance") return instance;
            })
        };
        global.window.jQuery = jest.fn(() => $elem);

        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.setupMainAutocomplete(() => [], jest.fn(), jest.fn());

        expect(onFn).toHaveBeenCalledWith(
            "mousedown mouseup click dblclick pointerdown",
            expect.any(Function)
        );
        delete global.window.jQuery;
    });

    test("overrides instance.close to ignore close events targeted at #ui-id-1", () => {
        const origClose = jest.fn();
        const instance = { _renderItem: null, close: origClose };
        const $elem = {
            _initFlag: false,
            is: jest.fn(() => false),
            closest: jest.fn(() => ({ length: 0 })),
            data: jest.fn(function (key, val) {
                if (val !== undefined) this._initFlag = val;
                return key === "autocomplete-init" ? this._initFlag : undefined;
            }),
            autocomplete: jest.fn(function (arg) {
                if (arg === "instance") return instance;
            })
        };

        const menuTarget = { id: "ui-id-1" };
        const $targetObj = {
            is: jest.fn(sel => sel === "#ui-id-1"),
            closest: jest.fn(() => ({ length: 0 }))
        };
        const jQueryMock = jest.fn(selector => {
            if (selector === menuTarget) return $targetObj;
            return $elem;
        });
        global.window.jQuery = jQueryMock;

        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.setupMainAutocomplete(() => [], jest.fn(), jest.fn());

        // Call instance.close with an event targeted at #ui-id-1
        instance.close({ target: menuTarget });
        expect(origClose).not.toHaveBeenCalled();

        // Call instance.close with an outside event target
        instance.close({ target: {} });
        expect(origClose).toHaveBeenCalled();

        delete global.window.jQuery;
    });
});

// ---------------------------------------------------------------------------
// triggerMainSearch
// ---------------------------------------------------------------------------

describe("SearchUI.triggerMainSearch", () => {
    test("calls jQuery autocomplete search with the given value", () => {
        const autocomplete = jest.fn();
        global.window.jQuery = jest.fn(() => ({ autocomplete }));
        const ui = new SearchUI(makeActivity());
        ui.triggerMainSearch("drum");
        expect(autocomplete).toHaveBeenCalledWith("search", "drum");
        delete global.window.jQuery;
    });
});

// ---------------------------------------------------------------------------
// setupHelpfulAutocomplete
// ---------------------------------------------------------------------------

describe("SearchUI.setupHelpfulAutocomplete", () => {
    let $elem;

    beforeEach(() => {
        $elem = {
            _initFlag: false,
            _capturedOpts: null,
            data: jest.fn(function (key, val) {
                if (val !== undefined) this._initFlag = val;
                return key === "autocomplete-init" ? this._initFlag : undefined;
            }),
            autocomplete: jest.fn(function (arg) {
                if (typeof arg === "object") this._capturedOpts = arg;
                if (arg === "instance") return null;
            })
        };
        global.window.jQuery = jest.fn(() => $elem);
    });

    afterEach(() => {
        delete global.window.jQuery;
    });

    test("calls jQuery autocomplete with source, appendTo, select, and focus", () => {
        const ui = new SearchUI(makeActivity());
        ui.setupHelpfulAutocomplete(() => [], jest.fn());
        expect($elem.autocomplete).toHaveBeenCalledWith(
            expect.objectContaining({
                source: expect.any(Function),
                appendTo: "body",
                select: expect.any(Function),
                focus: expect.any(Function)
            })
        );
    });

    test("marks autocomplete as initialised", () => {
        const ui = new SearchUI(makeActivity());
        ui.setupHelpfulAutocomplete(() => [], jest.fn());
        expect($elem.data).toHaveBeenCalledWith("autocomplete-init", true);
    });

    test("skips setup when already initialised", () => {
        $elem._initFlag = true;
        const ui = new SearchUI(makeActivity());
        ui.setupHelpfulAutocomplete(() => [], jest.fn());
        expect($elem.autocomplete).not.toHaveBeenCalledWith(
            expect.objectContaining({ source: expect.any(Function) })
        );
    });

    test("source callback normalises and passes term through sourceFn", () => {
        const sourceFn = jest.fn(() => [{ label: "drum" }]);
        const ui = new SearchUI(makeActivity());
        ui.setupHelpfulAutocomplete(sourceFn, jest.fn());

        const response = jest.fn();
        $elem._capturedOpts.source({ term: "  DRUM  " }, response);

        expect(sourceFn).toHaveBeenCalledWith("drum");
        expect(response).toHaveBeenCalledWith([{ label: "drum" }]);
    });

    test("source callback injects an empty-state item when helpful search matches nothing", () => {
        const sourceFn = jest.fn(() => []);
        const ui = new SearchUI(makeActivity());
        ui.setupHelpfulAutocomplete(sourceFn, jest.fn());

        const response = jest.fn();
        $elem._capturedOpts.source({ term: "xyz" }, response);

        expect(response.mock.calls[0][0][0].isEmptyState).toBe(true);
        expect(response.mock.calls[0][0][0].label).toBe("No results found for xyz");
    });

    test("select callback updates helpfulSearchWidget fields and calls selectCb", () => {
        const selectCb = jest.fn();
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.setupHelpfulAutocomplete(() => [], selectCb);

        const item = { label: "drum", value: "drum-id", specialDict: { name: "drum" } };
        const event = { preventDefault: jest.fn() };
        $elem._capturedOpts.select(event, { item });

        expect(event.preventDefault).toHaveBeenCalled();
        expect(activity.helpfulSearchWidget.value).toBe("drum");
        expect(activity.helpfulSearchWidget.idInput_custom).toBe("drum-id");
        expect(activity.helpfulSearchWidget.protoblk).toBe(item.specialDict);
        expect(selectCb).toHaveBeenCalledWith(item);
    });

    test("select callback ignores the empty-state row", () => {
        const selectCb = jest.fn();
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.setupHelpfulAutocomplete(() => [], selectCb);

        const event = { preventDefault: jest.fn() };
        const result = $elem._capturedOpts.select(event, {
            item: { isEmptyState: true, label: "No results found for zzz" }
        });

        expect(result).toBe(false);
        expect(selectCb).not.toHaveBeenCalled();
        expect(activity.helpfulSearchWidget.value).toBe(null);
    });

    test("focus callback calls event.preventDefault", () => {
        const ui = new SearchUI(makeActivity());
        ui.setupHelpfulAutocomplete(() => [], jest.fn());
        const event = { preventDefault: jest.fn() };
        $elem._capturedOpts.focus(event);
        expect(event.preventDefault).toHaveBeenCalled();
    });

    test("assigns _renderItem on the instance when it exists", () => {
        const instance = { _renderItem: null };
        $elem.autocomplete = jest.fn(function (arg) {
            if (typeof arg === "object") this._capturedOpts = arg;
            if (arg === "instance") return instance;
        });
        const li = {
            append: jest.fn(),
            appendTo: jest.fn(function () {
                return this;
            })
        };
        global.window.jQuery = jest.fn(selector => {
            if (selector === "<li></li>") return li;
            if (selector === "<a>")
                return {
                    text: jest.fn(function () {
                        return this;
                    })
                };
            return $elem;
        });

        const ui = new SearchUI(makeActivity());
        ui.setupHelpfulAutocomplete(() => [], jest.fn());

        expect(typeof instance._renderItem).toBe("function");

        const ul = { css: jest.fn(() => ul) };
        const item = { label: "drum", artwork: "" };
        instance._renderItem(ul, item);
        expect(li.append).toHaveBeenCalled();
    });

    test("renders the empty-state row from the helpful-search instance", () => {
        const instance = { _renderItem: null };
        const li = {
            0: { className: "", setAttribute: jest.fn() },
            addClass: jest.fn(),
            append: jest.fn(),
            appendTo: jest.fn(function () {
                return this;
            })
        };
        const anchor = {
            0: { setAttribute: jest.fn() },
            text: jest.fn(function () {
                return this;
            })
        };
        $elem.autocomplete = jest.fn(function (arg) {
            if (typeof arg === "object") this._capturedOpts = arg;
            if (arg === "instance") return instance;
        });
        global.window.jQuery = jest.fn(selector => {
            if (selector === "<li></li>") return li;
            if (selector === "<a>") return anchor;
            return $elem;
        });

        const ui = new SearchUI(makeActivity());
        ui.setupHelpfulAutocomplete(() => [], jest.fn());

        const ul = { css: jest.fn(() => ul) };
        instance._renderItem(ul, { isEmptyState: true, label: "No results found for xyz" });

        expect(li.addClass).toHaveBeenCalledWith("ui-state-disabled search-no-results");
        expect(anchor.text).toHaveBeenCalledWith("No results found for xyz");
    });
});

// ---------------------------------------------------------------------------
// triggerHelpfulSearch
// ---------------------------------------------------------------------------

describe("SearchUI.triggerHelpfulSearch", () => {
    test("calls jQuery autocomplete search with the given value", () => {
        const autocomplete = jest.fn();
        global.window.jQuery = jest.fn(() => ({ autocomplete }));
        const ui = new SearchUI(makeActivity());
        ui.triggerHelpfulSearch("pitch");
        expect(autocomplete).toHaveBeenCalledWith("search", "pitch");
        delete global.window.jQuery;
    });
});

// ---------------------------------------------------------------------------
// buildHelpfulSearchDiv — existing-div removal branch
// ---------------------------------------------------------------------------

describe("SearchUI.buildHelpfulSearchDiv — existing div removal", () => {
    test("removes a pre-existing #helpfulSearchDiv before creating a new one", () => {
        const removeChild = jest.fn();
        const existingDiv = { parentNode: { removeChild } };

        const mockEl = {
            style: { cssText: "" },
            setAttribute: jest.fn(),
            appendChild: jest.fn(),
            textContent: "",
            id: ""
        };
        document.createElement = jest.fn(() => mockEl);
        document.getElementById = jest.fn(id => (id === "helpfulSearchDiv" ? existingDiv : null));
        document.body.appendChild = jest.fn();

        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.buildHelpfulSearchDiv();

        expect(removeChild).toHaveBeenCalledWith(existingDiv);
        jest.restoreAllMocks();
    });
});

// ---------------------------------------------------------------------------
// positionHelpfulSearchDiv
// ---------------------------------------------------------------------------

describe("SearchUI.positionHelpfulSearchDiv", () => {
    let helpfulWheelDiv, helpfulSearchDiv;

    beforeEach(() => {
        helpfulWheelDiv = { offsetLeft: 100, offsetTop: 200 };
        helpfulSearchDiv = {
            style: { left: "", top: "", display: "" },
            offsetWidth: 80,
            offsetHeight: 40,
            offsetLeft: 180,
            offsetTop: 310
        };
        document.getElementById = jest.fn(id =>
            id === "helpfulWheelDiv" ? helpfulWheelDiv : null
        );
        global.window.innerWidth = 1280;
        global.window.innerHeight = 800;
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("sets left and top from helpfulWheelDiv offsets and stage scale", () => {
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.helpfulSearchDiv = helpfulSearchDiv;
        ui.positionHelpfulSearchDiv();
        // 100 + 80*1 = 180, 200 + 110*1 = 310
        expect(helpfulSearchDiv.style.left).toBe("180px");
        expect(helpfulSearchDiv.style.top).toBe("310px");
        expect(helpfulSearchDiv.style.display).toBe("block");
    });

    test("clamps left when div would overflow viewport right edge", () => {
        helpfulSearchDiv.offsetLeft = 1250;
        helpfulSearchDiv.offsetWidth = 80;
        global.window.innerWidth = 1280;
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.helpfulSearchDiv = helpfulSearchDiv;
        ui.positionHelpfulSearchDiv();
        // 1250 + 80 > 1280, so clamp: 1280 - 80 = 1200
        expect(helpfulSearchDiv.style.left).toBe("1200px");
    });

    test("clamps top when div would overflow viewport bottom edge", () => {
        helpfulSearchDiv.offsetTop = 790;
        helpfulSearchDiv.offsetHeight = 40;
        global.window.innerHeight = 800;
        const activity = makeActivity();
        const ui = new SearchUI(activity);
        ui.helpfulSearchDiv = helpfulSearchDiv;
        ui.positionHelpfulSearchDiv();
        // 790 + 40 > 800, so clamp: 800 - 40 = 760
        expect(helpfulSearchDiv.style.top).toBe("760px");
    });
});

// ---------------------------------------------------------------------------
// _renderMainItem
// ---------------------------------------------------------------------------

describe("SearchUI._renderMainItem", () => {
    const originalRaf = window.requestAnimationFrame;
    beforeAll(() => {
        window.requestAnimationFrame = jest.fn(cb => {
            cb();
            return 1;
        });
    });
    afterAll(() => {
        window.requestAnimationFrame = originalRaf;
    });

    let $j, ul, liEl, liProxy;

    beforeEach(() => {
        liEl = {
            style: {},
            querySelector: jest.fn(() => null),
            addEventListener: jest.fn()
        };
        liProxy = {
            0: liEl,
            append: jest.fn(),
            appendTo: jest.fn(function () {
                return this;
            })
        };
        ul = { css: jest.fn(() => ul) };

        const mockAnchor = {
            text: jest.fn(function () {
                return this;
            })
        };
        $j = jest.fn(selector => {
            if (selector === "<li></li>") return liProxy;
            if (selector === "<a>") return mockAnchor;
            if (selector === "#search") return { autocomplete: jest.fn() };
            return {};
        });

        document.body.appendChild = jest.fn();
        document.body.removeChild = jest.fn();
        document.addEventListener = jest.fn();
        document.removeEventListener = jest.fn();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("renders the empty-state row without drag handlers", () => {
        liProxy.addClass = jest.fn();
        liEl.setAttribute = jest.fn();
        const ui = new SearchUI(makeActivity());
        ui._renderMainItem(
            $j,
            ul,
            { isEmptyState: true, label: "No results found for xyz" },
            jest.fn()
        );

        expect(liProxy.addClass).toHaveBeenCalledWith("ui-state-disabled search-no-results");
        expect(liEl.addEventListener).not.toHaveBeenCalled();
    });

    test("creates an img element and appends it to the li", () => {
        const mockImg = {
            style: { cursor: "", position: "", zIndex: "", left: "", top: "" },
            src: "",
            height: 0,
            offsetWidth: 20,
            offsetHeight: 20,
            parentNode: null,
            ondragstart: null
        };
        document.createElement = jest.fn(() => mockImg);

        const ui = new SearchUI(makeActivity());
        const item = { label: "drum", artwork: "drum.png", specialDict: {} };
        ui._renderMainItem($j, ul, item, jest.fn());

        expect(document.createElement).toHaveBeenCalledWith("img");
        expect(mockImg.src).toBe("drum.png");
        expect(mockImg.height).toBe(20);
        expect(mockImg.style.cursor).toBe("grab");
    });

    test("attaches mousedown and touchstart listeners to the li element", () => {
        const mockImg = {
            style: { cursor: "", position: "", zIndex: "", left: "", top: "" },
            src: "",
            height: 0,
            offsetWidth: 20,
            offsetHeight: 20,
            parentNode: null,
            ondragstart: null
        };
        document.createElement = jest.fn(() => mockImg);

        const ui = new SearchUI(makeActivity());
        const item = { label: "drum", artwork: "", specialDict: {} };
        ui._renderMainItem($j, ul, item, jest.fn());

        const events = liEl.addEventListener.mock.calls.map(c => c[0]);
        expect(events).toContain("mousedown");
        expect(events).toContain("touchstart");
    });

    test("mousedown handler appends img to body and registers move/up listeners", () => {
        const mockImg = {
            style: { cursor: "grab", position: "", zIndex: "", left: "", top: "" },
            src: "",
            height: 0,
            offsetWidth: 20,
            offsetHeight: 20,
            parentNode: null,
            ondragstart: null
        };
        document.createElement = jest.fn(() => mockImg);

        const ui = new SearchUI(makeActivity());
        const dropCb = jest.fn();
        const item = { label: "drum", artwork: "", specialDict: { name: "drum" } };
        ui._renderMainItem($j, ul, item, dropCb);

        const downHandler = liEl.addEventListener.mock.calls.find(c => c[0] === "mousedown")[1];
        downHandler({
            stopPropagation: jest.fn(),
            stopImmediatePropagation: jest.fn(),
            preventDefault: jest.fn(),
            pageX: 100,
            pageY: 200,
            type: "mousedown"
        });

        expect(document.body.appendChild).toHaveBeenCalledWith(mockImg);
        const docEvents = document.addEventListener.mock.calls.map(c => c[0]);
        expect(docEvents).toContain("mousemove");
        expect(docEvents).toContain("mouseup");
    });

    test("mouseup handler calls dropCb and removes img from body", () => {
        const mockImg = {
            style: { cursor: "grab", position: "", zIndex: "", left: "90px", top: "190px" },
            src: "",
            height: 0,
            offsetWidth: 20,
            offsetHeight: 20,
            parentNode: document.body,
            ondragstart: null
        };
        document.createElement = jest.fn(() => mockImg);
        document.body.removeChild = jest.fn();

        const ui = new SearchUI(makeActivity());
        const dropCb = jest.fn();
        const specialDict = { name: "drum" };
        const item = { label: "drum", artwork: "", specialDict };
        ui._renderMainItem($j, ul, item, dropCb);

        // Trigger mousedown
        const downHandler = liEl.addEventListener.mock.calls.find(c => c[0] === "mousedown")[1];
        downHandler({
            stopPropagation: jest.fn(),
            stopImmediatePropagation: jest.fn(),
            preventDefault: jest.fn(),
            pageX: 100,
            pageY: 200,
            type: "mousedown"
        });

        // Trigger mouseup
        const upCall = document.addEventListener.mock.calls.find(c => c[0] === "mouseup");
        upCall[1]();

        expect(dropCb).toHaveBeenCalledWith(specialDict, 90, 190);
        expect(document.body.removeChild).toHaveBeenCalledWith(mockImg);
    });

    test("mouseup skips dropCb when coordinates are NaN (pageX/pageY were NaN)", () => {
        const mockImg = {
            style: { cursor: "grab", position: "", zIndex: "", left: "", top: "" },
            src: "",
            height: 0,
            offsetWidth: 20,
            offsetHeight: 20,
            parentNode: null,
            ondragstart: null
        };
        document.createElement = jest.fn(() => mockImg);

        const ui = new SearchUI(makeActivity());
        const dropCb = jest.fn();
        const item = { label: "drum", artwork: "", specialDict: {} };
        ui._renderMainItem($j, ul, item, dropCb);

        const downHandler = liEl.addEventListener.mock.calls.find(c => c[0] === "mousedown")[1];
        // NaN pageX/pageY → moveAt sets img.style.left = "NaNpx"
        // parseInt("NaNpx") = NaN, so dropCb should be skipped
        downHandler({
            stopPropagation: jest.fn(),
            stopImmediatePropagation: jest.fn(),
            preventDefault: jest.fn(),
            pageX: NaN,
            pageY: NaN,
            type: "mousedown"
        });

        const upCall = document.addEventListener.mock.calls.find(c => c[0] === "mouseup");
        upCall[1]();

        expect(dropCb).not.toHaveBeenCalled();
    });

    test("onMouseMove with touchmove uses touch coordinates", () => {
        const mockImg = {
            style: { cursor: "grab", position: "", zIndex: "", left: "", top: "" },
            src: "",
            height: 0,
            offsetWidth: 20,
            offsetHeight: 20,
            parentNode: null,
            ondragstart: null
        };
        document.createElement = jest.fn(() => mockImg);

        const ui = new SearchUI(makeActivity());
        const item = { label: "drum", artwork: "", specialDict: {} };
        ui._renderMainItem($j, ul, item, jest.fn());

        const downHandler = liEl.addEventListener.mock.calls.find(c => c[0] === "mousedown")[1];
        downHandler({
            stopPropagation: jest.fn(),
            stopImmediatePropagation: jest.fn(),
            preventDefault: jest.fn(),
            pageX: 0,
            pageY: 0,
            type: "mousedown"
        });

        const moveCall = document.addEventListener.mock.calls.find(c => c[0] === "touchmove");
        expect(moveCall).toBeDefined();
        moveCall[1]({
            preventDefault: jest.fn(),
            type: "touchmove",
            touches: [{ clientX: 15, clientY: 26, pageX: 55, pageY: 66 }]
        });
        // 55 - 10 = 45
        expect(mockImg.style.left).toBe("45px");
        expect(mockImg.style.top).toBe("56px");
    });

    test("mouseup before RAF executes uses latest coordinates and cancels RAF", () => {
        const previousRaf = window.requestAnimationFrame;
        const previousCancelRaf = window.cancelAnimationFrame;

        let rafCallback = null;
        window.requestAnimationFrame = jest.fn(cb => {
            rafCallback = cb;
            return 123;
        });
        window.cancelAnimationFrame = jest.fn();

        try {
            const mockImg = {
                style: { cursor: "grab", position: "", zIndex: "", left: "", top: "" },
                src: "",
                height: 0,
                offsetWidth: 20,
                offsetHeight: 20,
                parentNode: document.body,
                ondragstart: null
            };
            document.createElement = jest.fn(() => mockImg);

            const ui = new SearchUI(makeActivity());
            const dropCb = jest.fn();
            const specialDict = { foo: "bar" };
            const item = { label: "pitch", artwork: "", specialDict };

            ui._renderMainItem($j, ul, item, dropCb);

            const downHandler = liEl.addEventListener.mock.calls.find(c => c[0] === "mousedown")[1];
            downHandler({
                stopPropagation: jest.fn(),
                stopImmediatePropagation: jest.fn(),
                preventDefault: jest.fn(),
                pageX: 100,
                pageY: 200,
                type: "mousedown"
            });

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

            const upHandler = document.addEventListener.mock.calls.find(c => c[0] === "mouseup")[1];
            upHandler();

            expect(dropCb).toHaveBeenCalledWith(specialDict, 140, 250);
            expect(window.cancelAnimationFrame).toHaveBeenCalledWith(123);
        } finally {
            window.requestAnimationFrame = previousRaf;
            window.cancelAnimationFrame = previousCancelRaf;
        }
    });
});

// ---------------------------------------------------------------------------
// appendSuggestionLabel
// ---------------------------------------------------------------------------

describe("SearchUI.appendSuggestionLabel", () => {
    beforeEach(() => {
        // Earlier suites assign mocks to document.createElement; drop the
        // own property so the real jsdom implementation is used again.
        delete document.createElement;
    });

    const makeRow = () => {
        const row = document.createElement("li");
        row.appendChild(document.createElement("img"));
        return { 0: row, append: node => row.appendChild(node) };
    };

    test("shows the block name with its argument names in dimmed text", () => {
        const li = makeRow();
        const ui = new SearchUI(makeActivity());
        ui.appendSuggestionLabel(li, {
            label: "neighbor (+/–)",
            argLabels: "scalar interval, note value"
        });

        const link = li[0].querySelector("a");
        const args = link.querySelector(".search-item-args");
        expect(link.firstChild.textContent).toBe("neighbor (+/–)");
        expect(args.textContent).toBe("scalar interval, note value");
        expect(args.style.opacity).toBe("0.7");
    });

    test("leaves out the argument span when there are no argument names", () => {
        const li = makeRow();
        const ui = new SearchUI(makeActivity());
        ui.appendSuggestionLabel(li, { label: "drum", argLabels: "" });

        const link = li[0].querySelector("a");
        expect(link.textContent).toBe("drum");
        expect(link.querySelector(".search-item-args")).toBeNull();
    });

    test("lays the row out so text wraps beside the icon", () => {
        const li = makeRow();
        const ui = new SearchUI(makeActivity());
        ui.appendSuggestionLabel(li, { label: "drum" });

        expect(li[0].style.display).toBe("flex");
        expect(li[0].querySelector("img").style.flexShrink).toBe("0");
        expect(li[0].querySelector("a").style.minWidth).toBe("0");
    });

    test("sets aria-label with the readable block name and arguments", () => {
        const li = makeRow();
        const ui = new SearchUI(makeActivity());
        ui.appendSuggestionLabel(li, {
            label: "new note",
            argLabels: "beats, pitch"
        });

        expect(li[0].getAttribute("aria-label")).toBe("new note beats, pitch");
    });

    test("sets aria-label without trailing space when arguments are missing", () => {
        const li = makeRow();
        const ui = new SearchUI(makeActivity());
        ui.appendSuggestionLabel(li, { label: "new note", argLabels: "" });

        expect(li[0].getAttribute("aria-label")).toBe("new note");
    });

    test("omits aria-label when label and arguments are blank", () => {
        const li = makeRow();
        const ui = new SearchUI(makeActivity());
        ui.appendSuggestionLabel(li, { label: "   ", argLabels: "" });

        expect(li[0].hasAttribute("aria-label")).toBe(false);
    });
});

describe("SearchUI touch result placement", () => {
    let dropCb, block;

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

        block = { name: "forward" };
        dropCb = jest.fn();
        const ui = new SearchUI(makeActivity());
        const item = { label: "forward", value: "forward", specialDict: block };
        row = ui._renderMainItem($, $("#touch-search-results"), item, dropCb)[0];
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

        expect(dropCb).toHaveBeenCalledTimes(1);
        expect(dropCb).toHaveBeenCalledWith(block, 150, 180);
    });

    test("places a dragged block at the last touch position", () => {
        row.dispatchEvent(touch("touchstart", 150, 180));
        document.dispatchEvent(touch("touchmove", 300, 350));
        document.dispatchEvent(touch("touchend", 300, 350));

        expect(dropCb).toHaveBeenCalledTimes(1);
        expect(dropCb).toHaveBeenCalledWith(block, 300, 350);
    });

    test("still places a block after a mouse click", () => {
        row.dispatchEvent(
            new MouseEvent("mousedown", { bubbles: true, clientX: 150, clientY: 180 })
        );
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));

        expect(dropCb).toHaveBeenCalledTimes(1);
        expect(dropCb).toHaveBeenCalledWith(block, 150, 180);
    });

    test("uses page coordinates for a stationary tap on a scrolled page", () => {
        row.dispatchEvent(touch("touchstart", 150, 180, 40, 90));
        document.dispatchEvent(touch("touchend", 150, 180, 40, 90));

        expect(dropCb).toHaveBeenCalledTimes(1);
        expect(dropCb).toHaveBeenCalledWith(block, 190, 270);
    });

    test("does not repeat a completed touch placement on the next mouse gesture", () => {
        row.dispatchEvent(touch("touchstart", 150, 180));
        document.dispatchEvent(touch("touchend", 150, 180));
        row.dispatchEvent(
            new MouseEvent("mousedown", { bubbles: true, clientX: 250, clientY: 280 })
        );
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));

        expect(dropCb).toHaveBeenCalledTimes(2);
        expect(dropCb).toHaveBeenLastCalledWith(block, 250, 280);
    });

    test("does not repeat a completed mouse placement on a later touch release", () => {
        row.dispatchEvent(
            new MouseEvent("mousedown", { bubbles: true, clientX: 150, clientY: 180 })
        );
        document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
        document.dispatchEvent(touch("touchend", 250, 280));

        expect(dropCb).toHaveBeenCalledTimes(1);
    });
});
