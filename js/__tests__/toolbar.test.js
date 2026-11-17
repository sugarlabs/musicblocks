/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Diwangshu Kakoty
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

const { platformColor } = require("../utils/platformstyle");
global.platformColor = platformColor;
global.makeKeyboardAccessible = require("../utils/dom-helpers").makeKeyboardAccessible;

jest.mock("../utils/platformstyle", () => ({
    platformColor: { stopIconColor: "#ea174c" }
}));

global.jQuery = jest.fn(() => ({
    on: jest.fn(),
    trigger: jest.fn(),
    tooltip: jest.fn(),
    dropdown: jest.fn()
}));
global.jQuery.noConflict = jest.fn(() => global.jQuery);

global.window = {
    localStorage: { languagePreference: "en" },
    navigator: { language: "en-US" },
    document: {
        getElementById: jest.fn(() => ({ style: {} }))
    },
    getComputedStyle: jest.fn(() => ({ display: "block", visibility: "visible" }))
};

global.localStorage = window.localStorage;

const Toolbar = require("../toolbar");

const createMockElement = id => ({
    id,
    style: {},
    setAttribute: jest.fn(),
    getAttribute: jest.fn(),
    innerHTML: "",
    classList: {
        add: jest.fn(),
        remove: jest.fn(),
        contains: jest.fn()
    },
    appendChild: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    querySelectorAll: jest.fn(() => []),
    querySelector: jest.fn(() => null),
    focus: jest.fn(),
    click: jest.fn(),
    getBoundingClientRect: jest.fn(() => ({ top: 0, left: 0, width: 10, height: 10 }))
});

global.document.getElementById = jest.fn(createMockElement);
global.docById = jest.fn(createMockElement);
global.setScroller = jest.fn();

global._ = jest.fn(str => str);

global.$j = jest.fn(() => ({
    tooltip: jest.fn(),
    dropdown: jest.fn()
}));

describe("Toolbar Class", () => {
    let toolbar;
    let mockActivity;

    beforeEach(() => {
        global.window.localStorage.languagePreference = "en";
        global._THIS_IS_MUSIC_BLOCKS_ = false;
        toolbar = new Toolbar();
        mockActivity = { beginnerMode: true };
    });

    afterEach(() => {
        delete global.window.widgetWindows;
        delete global.window.startPracticeMode;
        delete global.window.openExplorerJournal;
        delete global.GitTutorial;
        jest.clearAllMocks();
    });

    test("initializes with correct properties and sets activity", () => {
        const mockActivity = { someProp: "someValue" };
        toolbar.init(mockActivity);
        expect(toolbar.activity).toEqual(mockActivity);
        expect(toolbar.language).toBe("en");
        expect(toolbar.tooltipsDisabled).toBe(false);
    });

    test("sets correct strings for _THIS_IS_MUSIC_BLOCKS_ true", () => {
        global._THIS_IS_MUSIC_BLOCKS_ = true;
        toolbar.init({});
        expect(global._).toHaveBeenCalledWith("Run step by step");
        expect(global._).toHaveBeenNthCalledWith(1, "About Music Blocks");
    });

    test("sets correct strings for _THIS_IS_MUSIC_BLOCKS_ false", () => {
        global._THIS_IS_MUSIC_BLOCKS_ = false;
        toolbar.init({});
        expect(global._).toHaveBeenCalledWith("Run step by step");
        expect(global._).toHaveBeenNthCalledWith(1, "About Turtle Blocks");
    });

    test("handles language fallback when localStorage is empty", () => {
        delete global.window.localStorage.languagePreference;
        toolbar.init({});
        expect(toolbar.language).toBe("en");
    });

    test("falls back to navigator language if localStorage is empty", () => {
        delete global.window.localStorage.languagePreference;
        toolbar = new Toolbar();
        expect(toolbar.language).toBe("en-US");
    });

    test("init sets activity and updates beginner/advanced mode display", () => {
        const beginnerModeElem = {
            style: { display: "" },
            setAttribute: jest.fn(),
            classList: { add: jest.fn() }
        };
        const advancedModeElem = {
            style: { display: "" },
            setAttribute: jest.fn(),
            classList: { add: jest.fn() }
        };

        global.docById.mockImplementation(id => {
            if (id === "beginnerMode") return beginnerModeElem;
            if (id === "advancedMode") return advancedModeElem;
            return {
                setAttribute: jest.fn(),
                style: {},
                classList: { add: jest.fn() },
                addEventListener: jest.fn(),
                removeEventListener: jest.fn(),
                querySelectorAll: jest.fn(() => [])
            };
        });

        toolbar.init(mockActivity);

        expect(toolbar.activity).toBe(mockActivity);
        expect(beginnerModeElem.style.display).toBe("none");
        expect(advancedModeElem.style.display).toBe("block");

        expect(beginnerModeElem.setAttribute).toHaveBeenCalled();
        expect(advancedModeElem.setAttribute).toHaveBeenCalled();
    });

    beforeEach(() => {
        jest.useFakeTimers();
        jest.spyOn(global, "clearTimeout");

        global.saveButton = {
            disabled: false,
            className: ""
        };
        global.saveButtonAdvanced = {
            disabled: false,
            className: ""
        };
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    test("renderLogoIcon sets up logo with correct interactions", () => {
        const elements = {
            "mb-logo": {
                textContent: "",
                appendChild: jest.fn(),
                onmouseenter: null,
                onmouseleave: null,
                onclick: null,
                style: {},
                setAttribute: jest.fn(),
                addEventListener: jest.fn(),
                click: jest.fn()
            }
        };

        global.docById = jest.fn(
            id => elements[id] || { addEventListener: jest.fn(), querySelectorAll: jest.fn() }
        );
        global.document = {
            body: {
                style: {
                    cursor: ""
                }
            }
        };

        const toolbar = new Toolbar();
        toolbar.activity = {};
        toolbar.language = "en";
        const mockOnClick = jest.fn();

        //Non-Japanese language
        toolbar.renderLogoIcon(mockOnClick);
        expect(elements["mb-logo"].textContent).toBe("");
        expect(typeof elements["mb-logo"].onmouseenter).toBe("function");
        expect(typeof elements["mb-logo"].onmouseleave).toBe("function");
        expect(typeof elements["mb-logo"].onclick).toBe("function");

        elements["mb-logo"].onmouseenter();
        expect(document.body.style.cursor).toBe("pointer");

        elements["mb-logo"].onmouseleave();
        expect(document.body.style.cursor).toBe("default");

        elements["mb-logo"].onclick();
        expect(mockOnClick).toHaveBeenCalledWith(toolbar.activity);
        expect(elements["mb-logo"].setAttribute).toHaveBeenCalledWith("role", "button");
        expect(elements["mb-logo"].setAttribute).toHaveBeenCalledWith("tabindex", "0");
        expect(elements["mb-logo"].addEventListener).toHaveBeenCalledWith(
            "keydown",
            expect.any(Function)
        );

        const logoKeydownHandler = elements["mb-logo"].addEventListener.mock.calls[0][1];
        const enterEvent = { key: "Enter", preventDefault: jest.fn() };
        logoKeydownHandler(enterEvent);
        expect(enterEvent.preventDefault).toHaveBeenCalled();
        expect(elements["mb-logo"].click).toHaveBeenCalled();

        // Japanese language
        toolbar.language = "ja";
        toolbar.renderLogoIcon(mockOnClick);
        expect(elements["mb-logo"].appendChild).toHaveBeenCalled();
        elements["mb-logo"].onclick();
        expect(mockOnClick).toHaveBeenCalledTimes(2);
    });

    test("renderPlayIcon sets onclick and updates play/stop button behavior", () => {
        global.play_button_debounce_timeout = null;

        const elements = {
            play: {
                onclick: null,
                addEventListener: jest.fn(),
                setAttribute: jest.fn()
            },
            stop: {
                style: { color: "" },
                addEventListener: jest.fn(),
                removeEventListener: jest.fn(),
                setAttribute: jest.fn()
            },
            record: {
                className: "",
                classList: { add: jest.fn(), remove: jest.fn() },
                setAttribute: jest.fn()
            }
        };

        global.docById.mockImplementation(
            id => elements[id] || { addEventListener: jest.fn(), querySelectorAll: jest.fn() }
        );

        const mockActivity = {
            hideMsgs: jest.fn(),
            beginnerMode: true
        };
        toolbar.activity = mockActivity;

        const mockOnClick = jest.fn();
        toolbar.renderPlayIcon(mockOnClick);

        elements.play.onclick();

        expect(mockOnClick).toHaveBeenCalledWith(mockActivity);
        expect(elements.stop.style.color).toBe(toolbar.stopIconColorWhenPlaying);
        expect(global.saveButtonAdvanced.disabled).toBe(true);
        expect(global.saveButton.className).toBe("grey-text inactiveLink");
        expect(elements.record.classList.add).toHaveBeenCalledWith("grey-text", "inactiveLink");
        expect(elements.stop.removeEventListener).toHaveBeenCalledWith(
            "click",
            expect.any(Function)
        );
        expect(elements.stop.addEventListener).toHaveBeenCalledWith("click", expect.any(Function));

        const stopClickHandler = elements.stop.addEventListener.mock.calls[0][1];
        stopClickHandler();

        expect(mockActivity.hideMsgs).toHaveBeenCalled();

        delete global.play_button_debounce_timeout;
    });

    test("renderStopIcon sets onclick and updates stop button behavior", () => {
        const stopIcon = {
            onclick: null,
            style: { color: "" },
            setAttribute: jest.fn(),
            addEventListener: jest.fn()
        };
        const recordButton = {
            className: "recording",
            classList: { add: jest.fn(), remove: jest.fn() }
        };

        global.docById.mockImplementation(id =>
            id === "stop"
                ? stopIcon
                : id === "record"
                  ? recordButton
                  : { addEventListener: jest.fn(), querySelectorAll: jest.fn() }
        );

        const mockOnClick = jest.fn();
        toolbar.renderStopIcon(mockOnClick);

        stopIcon.onclick();

        expect(mockOnClick).toHaveBeenCalled();
        expect(stopIcon.style.color).toBe("white");
        expect(global.saveButton.disabled).toBe(false);
        expect(global.saveButtonAdvanced.disabled).toBe(false);
        expect(global.saveButton.className).toBe("");
        expect(global.saveButtonAdvanced.className).toBe("");
        expect(recordButton.classList.remove).toHaveBeenCalledWith("grey-text", "inactiveLink");
    });

    test("renderNewProjectIcon displays modal and handles confirmation", () => {
        const elements = {
            "modal-container": {
                style: { display: "" },
                setAttribute: jest.fn(),
                addEventListener: jest.fn(),
                removeEventListener: jest.fn()
            },
            "newdropdown": {
                innerHTML: "",
                appendChild: jest.fn()
            }
        };
        global.docById.mockImplementation(
            id => elements[id] || { addEventListener: jest.fn(), querySelectorAll: jest.fn() }
        );
        global.document = {
            createElement: jest.fn(tagName => ({
                tagName,
                classList: { add: jest.fn() },
                textContent: "",
                style: {},
                onclick: null,
                appendChild: jest.fn()
            }))
        };
        global._ = jest.fn(str => str);
        const toolbar = new Toolbar();
        toolbar.activity = mockActivity;

        const mockOnClick = jest.fn();
        toolbar.renderNewProjectIcon(mockOnClick);

        expect(elements["modal-container"].style.display).toBe("flex");
        expect(elements["newdropdown"].innerHTML).toBe("");

        const appendCalls = elements["newdropdown"].appendChild.mock.calls;
        const titleElement = appendCalls[0][0];
        const messageElement = appendCalls[1][0];
        const buttonListItem = appendCalls[2][0];
        const confirmButton = buttonListItem.firstChild;

        expect(titleElement.textContent).toBe("New project");
        expect(messageElement.textContent).toBe("Are you sure you want to create a new project?");
        expect(messageElement.id).toBe("confirmation-message");
        expect(confirmButton.textContent).toBe("Confirm");
        expect(confirmButton.id).toBe("new-project");
        expect(confirmButton.getAttribute("role")).toBe("button");
        expect(confirmButton.getAttribute("aria-label")).toBe("Confirm");
        expect(confirmButton.getAttribute("aria-describedby")).toBe("confirmation-message");

        const cancelButton = buttonListItem.children[1];
        expect(cancelButton.textContent).toBe("Cancel");
        expect(cancelButton.getAttribute("role")).toBe("button");
        expect(cancelButton.getAttribute("aria-label")).toBe("Cancel");
        expect(cancelButton.getAttribute("aria-describedby")).toBe("confirmation-message");

        confirmButton.onclick();

        expect(elements["modal-container"].style.display).toBe("none");
        expect(mockOnClick).toHaveBeenCalledWith(mockActivity);
    });

    test("renderLoadIcon sets onclick and updates tooltip", () => {
        const loadIcon = {
            setAttribute: jest.fn(),
            onclick: null
        };
        global.docById.mockReturnValue(loadIcon);
        const mockOnClick = jest.fn();
        toolbar.renderLoadIcon(mockOnClick);
        expect(loadIcon.onclick).toBeInstanceOf(Function);
        loadIcon.onclick();
        expect(mockOnClick).toHaveBeenCalledWith(toolbar.activity);
    });

    test("renderThemeSelectIcon hides the active theme and closes after selection", () => {
        const themeSelectIcon = {
            onclick: null,
            textContent: "",
            childNodes: [],
            appendChild: jest.fn()
        };
        const themes = ["light", "dark"];
        const options = Object.fromEntries(
            themes.map(theme => [
                theme,
                {
                    childNodes: [{ cloneNode: jest.fn(() => `${theme}-icon`) }],
                    onclick: null,
                    parentElement: { style: {} }
                }
            ])
        );
        const themeBox = {
            _theme: "light",
            light_onclick: jest.fn(),
            dark_onclick: jest.fn(() => {
                themeBox._theme = "dark";
            })
        };
        const dropdown = jest.fn();
        global.jQuery.mockReturnValue({
            dropdown,
            on: jest.fn(),
            tooltip: jest.fn(),
            trigger: jest.fn()
        });
        global.docById.mockImplementation(id => {
            if (id === "themeSelectIcon") return themeSelectIcon;
            return options[id];
        });
        global.localStorage.themePreference = "light";

        toolbar.renderThemeSelectIcon(themeBox, themes);

        expect(themeSelectIcon.onclick).toBeInstanceOf(Function);
        themeSelectIcon.onclick();
        expect(options.light.parentElement.style.display).toBe("none");
        expect(options.dark.parentElement.style.display).toBe("");

        options.dark.onclick();
        expect(themeBox.dark_onclick).toHaveBeenCalledWith(toolbar.activity);
        expect(themeSelectIcon.appendChild).toHaveBeenLastCalledWith("dark-icon");
        expect(options.light.parentElement.style.display).toBe("");
        expect(options.dark.parentElement.style.display).toBe("none");
        expect(dropdown).toHaveBeenCalledWith("close");
    });

    test("renderWrapIcon toggles WRAP and updates tooltip", () => {
        const mockActivity = {
            helpfulWheelItems: [
                { label: "Turtle Wrap Off", display: false },
                { label: "Turtle Wrap On", display: true }
            ],
            textMsg: jest.fn()
        };
        toolbar.activity = mockActivity;

        const wrapIcon = {
            setAttribute: jest.fn(),
            onclick: null
        };
        global.docById.mockReturnValue(wrapIcon);
        global.$j = jest.fn(() => ({
            tooltip: jest.fn()
        }));

        global.WRAP = false;
        toolbar.renderWrapIcon();
        expect(wrapIcon.onclick).toBeInstanceOf(Function);
        //enable WRAP
        wrapIcon.onclick();
        expect(global.WRAP).toBe(false);
        expect(wrapIcon.setAttribute).toHaveBeenCalledWith("data-tooltip", "Turtle Wrap Off");
        expect(mockActivity.helpfulWheelItems[0].display).toBe(false);
        //disable WRAP
        wrapIcon.onclick();
        expect(wrapIcon.setAttribute).toHaveBeenCalledWith("data-tooltip", "Turtle Wrap On");
        expect(mockActivity.helpfulWheelItems[0].display).toBe(true);
    });

    test("changeWrap toggles WRAP and updates tooltip", () => {
        const mockActivity = {
            helpfulWheelItems: [
                { label: "Turtle Wrap Off", display: false },
                { label: "Turtle Wrap On", display: true }
            ],
            textMsg: jest.fn(),
            closeHelpfulWheel: jest.fn(() => {
                const wasOpen = helpfulWheelDiv.style.display !== "none";
                if (wasOpen) helpfulWheelDiv.style.display = "none";
                return wasOpen;
            })
        };

        const wrapIcon = {
            setAttribute: jest.fn()
        };
        const helpfulWheelDiv = {
            style: { display: "block" }
        };

        global._ = jest.fn(str => str);
        global.$j = jest.fn(() => ({
            tooltip: jest.fn()
        }));
        global.WRAP = false;
        global.docById = jest.fn(id => {
            if (id === "wrapTurtle") return wrapIcon;
            if (id === "helpfulWheelDiv") return helpfulWheelDiv;
            return {};
        });

        expect(global.WRAP).toBe(false);
        expect(mockActivity.helpfulWheelItems[0].display).toBe(false);
        expect(mockActivity.helpfulWheelItems[1].display).toBe(true);

        toolbar.changeWrap(mockActivity);
        expect(wrapIcon.setAttribute).toHaveBeenCalledWith("data-tooltip", "Turtle Wrap On");

        helpfulWheelDiv.style.display = "none";
        toolbar.changeWrap(mockActivity);
        expect(helpfulWheelDiv.style.display).toBe("none");
    });

    test("renderSaveIcons handles all save button states correctly", () => {
        const elements = {
            "saveButton": { onclick: null, style: { display: "" } },
            "saveButtonAdvanced": { onclick: null, style: { display: "" } },
            "save-html-beg": { onclick: null },
            "save-png-beg": { onclick: null, disabled: false, className: "" },
            "save-html": { onclick: null },
            "save-svg": { onclick: null, disabled: false, className: "" },
            "save-png": { onclick: null, disabled: false, className: "" },
            "save-midi": { onclick: null },
            "save-wav": { onclick: null },
            "save-ly": { onclick: null },
            "save-abc": { onclick: null },
            "save-mxml": { onclick: null },
            "save-blockartwork-svg": { onclick: null },
            "save-blockartwork-png": { onclick: null }
        };

        global.docById = jest.fn(id => elements[id] || { onclick: null });

        const mockActivity = {
            beginnerMode: true,
            language: "en",
            canvas: { width: 100, height: 100 },
            logo: {},
            turtles: {},
            _THIS_IS_MUSIC_BLOCKS_: false
        };

        const mockCallbacks = {
            html_onclick: jest.fn(),
            doSVG_onclick: jest.fn(),
            svg_onclick: jest.fn(),
            midi_onclick: jest.fn(),
            png_onclick: jest.fn(),
            wave_onclick: jest.fn(),
            ly_onclick: jest.fn(),
            abc_onclick: jest.fn(),
            mxml_onclick: jest.fn(),
            blockartworksvg_onclick: jest.fn(),
            blockartworkpng_onclick: jest.fn()
        };

        const toolbar = new Toolbar();
        toolbar.activity = mockActivity;
        toolbar.renderSaveIcons(...Object.values(mockCallbacks));
        expect(elements.saveButton.style.display).toBe("block");
        expect(elements.saveButtonAdvanced.style.display).toBe("none");

        elements.saveButton.onclick();
        elements["save-html-beg"].onclick();
        expect(mockCallbacks.html_onclick).toHaveBeenCalledWith(mockActivity);
        mockCallbacks.doSVG_onclick.mockReturnValueOnce("");

        elements.saveButton.onclick();
        expect(elements["save-png-beg"].disabled).toBe(true);
        expect(elements["save-png-beg"].className).toBe("grey-text inactiveLink");

        mockCallbacks.doSVG_onclick.mockReturnValueOnce("<svg>data</svg>");
        elements.saveButton.onclick();
        expect(elements["save-png-beg"].disabled).toBe(false);
        expect(elements["save-png-beg"].className).toBe("");

        elements["save-png-beg"].onclick();
        expect(mockCallbacks.png_onclick).toHaveBeenCalledWith(mockActivity);

        mockActivity.language = "ja";
        toolbar.renderSaveIcons(...Object.values(mockCallbacks));
        elements.saveButton.onclick();
        expect(mockCallbacks.html_onclick).toHaveBeenCalledWith(mockActivity);

        mockActivity.beginnerMode = false;
        mockActivity._THIS_IS_MUSIC_BLOCKS_ = true;
        toolbar.renderSaveIcons(...Object.values(mockCallbacks));

        expect(elements.saveButton.style.display).toBe("none");
        expect(elements.saveButtonAdvanced.style.display).toBe("block");

        elements.saveButtonAdvanced.onclick();

        mockCallbacks.doSVG_onclick.mockReturnValueOnce("");
        elements.saveButtonAdvanced.onclick();
        expect(elements["save-svg"].disabled).toBe(true);
        expect(elements["save-png"].disabled).toBe(true);
        expect(elements["save-svg"].className).toBe("grey-text inactiveLink");
        expect(elements["save-png"].className).toBe("grey-text inactiveLink");

        elements["save-svg"].onclick();
        expect(mockCallbacks.svg_onclick).toHaveBeenCalledWith(mockActivity);

        elements["save-png"].onclick();
        expect(mockCallbacks.png_onclick).toHaveBeenCalledWith(mockActivity);

        elements["save-blockartwork-svg"].onclick();
        expect(mockCallbacks.blockartworksvg_onclick).toHaveBeenCalledWith(mockActivity);

        elements["save-blockartwork-png"].onclick();
        expect(mockCallbacks.blockartworkpng_onclick).toHaveBeenCalledWith(mockActivity);
    });

    test("updateRecordButton hides record button", () => {
        const recordButton = {
            classList: { add: jest.fn() },
            style: { display: "" }
        };
        global.docById.mockReturnValue(recordButton);
        global.fnBrowserDetect = jest.fn(() => "firefox");
        toolbar.updateRecordButton(jest.fn());
        expect(recordButton.classList.add).toHaveBeenCalledWith("hide");
        expect(recordButton.style.display).toBe("");
    });

    test("updateRecordButton configures record button state when fnBrowserDetect is undefined", () => {
        const recordButton = {
            classList: { add: jest.fn(), remove: jest.fn() },
            style: { display: "" }
        };
        const recordDropdownArrow = {
            classList: { add: jest.fn(), remove: jest.fn() },
            style: { display: "" },
            appendChild: jest.fn(),
            addEventListener: jest.fn(),
            querySelector: jest.fn(() => ({ textContent: "arrow_drop_down" }))
        };
        global.docById.mockImplementation(id => {
            if (id === "record") return recordButton;
            if (id === "recordDropdownArrow") return recordDropdownArrow;
            return null;
        });
        toolbar.activity = { beginnerMode: false };
        const originalFnBrowserDetect = global.fnBrowserDetect;
        delete global.fnBrowserDetect;

        expect(() => toolbar.updateRecordButton(jest.fn())).not.toThrow();
        expect(recordButton.style.display).toBe("block");
        expect(typeof recordButton.onclick).toBe("function");

        if (originalFnBrowserDetect) {
            global.fnBrowserDetect = originalFnBrowserDetect;
        }
    });

    test("updateRecordButton keeps only one outside-click listener and dispose removes it", () => {
        const recordButton = {
            classList: { add: jest.fn(), remove: jest.fn() },
            style: { display: "" },
            onclick: null
        };

        const recordDropdownArrow = {
            classList: { add: jest.fn(), remove: jest.fn() },
            style: { display: "" },
            innerHTML: "",
            textContent: "",
            appendChild: jest.fn(),
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            querySelector: jest.fn(() => ({ textContent: "arrow_drop_down" })),
            contains: jest.fn(() => false)
        };

        const recordDropdown = {
            style: { display: "none" },
            offsetParent: null,
            contains: jest.fn(() => false)
        };

        const recordWithMenus = { style: {}, onclick: null };
        const recordCanvasOnly = { style: {}, onclick: null };

        global.docById.mockImplementation(id => {
            if (id === "record") return recordButton;
            if (id === "recordDropdownArrow") return recordDropdownArrow;
            if (id === "recorddropdown") return recordDropdown;
            if (id === "record-with-menus") return recordWithMenus;
            if (id === "record-canvas-only") return recordCanvasOnly;
            return createMockElement(id);
        });

        global.fnBrowserDetect = jest.fn(() => "chrome");
        const addSpy = jest.spyOn(document, "addEventListener");
        const removeSpy = jest.spyOn(document, "removeEventListener");

        toolbar.activity = { beginnerMode: false };

        toolbar.updateRecordButton(jest.fn());
        toolbar.updateRecordButton(jest.fn());

        const addClickHandlers = addSpy.mock.calls.filter(([type]) => type === "click");
        const removeClickHandlers = removeSpy.mock.calls.filter(([type]) => type === "click");

        expect(addClickHandlers.length).toBe(2);
        expect(removeClickHandlers.length).toBe(1);

        toolbar.dispose();

        const removeAfterDispose = removeSpy.mock.calls.filter(([type]) => type === "click");
        expect(removeAfterDispose.length).toBe(2);

        addSpy.mockRestore();
        removeSpy.mockRestore();
    });

    test("renderPlanetIcon sets onclick and updates planet icon behavior", () => {
        const elements = {
            planetIcon: {
                onclick: null,
                style: { display: "" }
            },
            planetIconDisabled: {
                style: { display: "" }
            },
            toolbars: {
                style: { display: "" }
            },
            wheelDiv: {
                style: { display: "" }
            },
            contextWheelDiv: {
                style: { display: "" }
            }
        };

        global.docById.mockImplementation(id => elements[id] || {});

        const mockOnClick = jest.fn();
        toolbar.activity = {};
        toolbar.renderPlanetIcon(true, mockOnClick);
        expect(elements.planetIcon.onclick).toBeInstanceOf(Function);

        elements.planetIcon.onclick();

        expect(mockOnClick).toHaveBeenCalledWith(toolbar.activity);
        expect(elements.toolbars.style.display).toBe("none");
        expect(elements.wheelDiv.style.display).toBe("none");
        expect(elements.contextWheelDiv.style.display).toBe("none");

        toolbar.renderPlanetIcon(false, mockOnClick);
        expect(elements.planetIcon.style.display).toBe("none");
        expect(elements.planetIconDisabled.style.display).toBe("block");
    });

    test("renderMenuIcon toggles menu visibility", () => {
        const elements = {
            "menu": {
                onclick: null,
                innerHTML: "",
                style: {}
            },
            "aux-toolbar": {
                style: { display: "" }
            },
            "search": {
                classList: {
                    toggle: jest.fn()
                }
            },
            "toggleAuxBtn": {
                onclick: null,
                className: "tooltipped aux-toggle",
                classList: {
                    add: jest.fn(),
                    remove: jest.fn()
                }
            },
            "chooseKeyDiv": {
                style: { display: "" }
            },
            "movable": {
                style: { display: "" }
            }
        };

        global.docById.mockImplementation(id => elements[id] || {});

        const mockOnClick = jest.fn();
        toolbar.activity = {};
        const handleResize = jest.fn();

        global.window.widgetWindows = {
            _handleResize: handleResize
        };
        toolbar.renderMenuIcon(mockOnClick);

        expect(elements.toggleAuxBtn.onclick).toBeInstanceOf(Function);
        expect(elements.menu.onclick).toBeNull();

        const clickHandler = elements.toggleAuxBtn.onclick;

        elements["aux-toolbar"].style.display = "none";
        clickHandler();
        expect(handleResize).toHaveBeenCalledTimes(1);

        expect(mockOnClick).toHaveBeenCalledWith(toolbar.activity, false);
        expect(elements.menu.textContent).toBe("more_vert");
        expect(elements.toggleAuxBtn.classList.add).toHaveBeenCalledWith("blue", "darken-1");
        expect(elements.search.classList.toggle).toHaveBeenCalledWith("open");

        elements["aux-toolbar"].style.display = "block";
        clickHandler();
        expect(handleResize).toHaveBeenCalledTimes(2);

        expect(mockOnClick).toHaveBeenCalledWith(toolbar.activity, true);
        expect(elements["aux-toolbar"].style.display).toBe("none");
        expect(elements.menu.textContent).toBe("menu");
        expect(elements.toggleAuxBtn.classList.remove).toHaveBeenCalledWith("blue", "darken-1");
        expect(elements.toggleAuxBtn.className).toBe("tooltipped aux-toggle");
        expect(elements.chooseKeyDiv.style.display).toBe("none");
    });

    test("syncToolbarHeight sets --toolbar-total-height and notifies PracticeUI", () => {
        const originalGetElementById = document.getElementById;
        document.getElementById = jest.fn(id => {
            if (id === "toolbars") {
                return { offsetHeight: 120 };
            }
            return typeof originalGetElementById === "function" ? originalGetElementById(id) : null;
        });

        const mockRefresh = jest.fn();
        window.PracticeUI = { refreshOnToolbarChange: mockRefresh };

        toolbar.syncToolbarHeight();

        expect(document.documentElement.style.getPropertyValue("--toolbar-total-height")).toBe(
            "120px"
        );
        expect(mockRefresh).toHaveBeenCalled();

        delete window.PracticeUI;
        document.getElementById = originalGetElementById;
    });

    test("renderRunSlowlyIcon sets onclick and triggers slow run functionality", () => {
        const runSlowlyIcon = {
            onclick: null,
            style: { display: "" }
        };
        const stopIcon = {
            style: { color: "" }
        };

        global.docById.mockImplementation(id => {
            if (id === "runSlowlyIcon") return runSlowlyIcon;
            if (id === "stop") return stopIcon;
            return {};
        });

        toolbar.activity = {
            beginnerMode: false
        };
        toolbar.language = "en";
        toolbar.stopIconColorWhenPlaying = "#ff0000";

        const mockOnClick = jest.fn();
        toolbar.renderRunSlowlyIcon(mockOnClick);
        expect(runSlowlyIcon.onclick).toBeInstanceOf(Function);

        runSlowlyIcon.onclick();

        expect(mockOnClick).toHaveBeenCalledWith(toolbar.activity);
        expect(stopIcon.style.color).toBe("#ff0000");
        expect(runSlowlyIcon.style.display).toBe("");

        toolbar.activity.beginnerMode = true;
        toolbar.language = "ja";
        toolbar.renderRunSlowlyIcon(mockOnClick);
        expect(runSlowlyIcon.style.display).toBe("none");
    });

    test("renderHelpIcon sets onclick and updates tooltip", () => {
        const helpIcon = {
            setAttribute: jest.fn(),
            onclick: null
        };
        global.docById.mockImplementation(id => (id === "helpIcon" ? helpIcon : null));
        const mockOnClick = jest.fn();
        toolbar.renderHelpIcon(mockOnClick);
        expect(helpIcon.onclick).toBeInstanceOf(Function);
        helpIcon.onclick();
        expect(mockOnClick).toHaveBeenCalledWith(toolbar.activity);
    });

    test("renderHelpIcon leaves help icon as dropdown trigger when menu items exist", () => {
        const helpIcon = {
            setAttribute: jest.fn(),
            onclick: "existing-handler"
        };
        const helpGuideItem = { onclick: null };
        const shortcutsGuideItem = { onclick: null };
        const explorerJournalItem = { onclick: null };
        global.window.openExplorerJournal = jest.fn();

        global.docById.mockImplementation(id => {
            if (id === "helpIcon") return helpIcon;
            if (id === "helpGuideItem") return helpGuideItem;
            if (id === "shortcutsGuideItem") return shortcutsGuideItem;
            if (id === "explorerJournalItem") return explorerJournalItem;
            return null;
        });

        const mockOnClick = jest.fn();
        const mockShortcutsOnClick = jest.fn();

        toolbar.renderHelpIcon(mockOnClick, mockShortcutsOnClick);

        expect(helpIcon.onclick).toBeNull();
        expect(helpGuideItem.onclick).toBeInstanceOf(Function);
        expect(shortcutsGuideItem.onclick).toBeInstanceOf(Function);
        expect(explorerJournalItem.onclick).toBeInstanceOf(Function);

        explorerJournalItem.onclick({ preventDefault: jest.fn(), stopPropagation: jest.fn() });
        expect(global.window.openExplorerJournal).toHaveBeenCalled();
    });

    test.each([
        [
            "helpGuideItem",
            (activity, mocks) => {
                expect(mocks.mockHelpOnClick).toHaveBeenCalledWith(activity);
            }
        ],
        [
            "shortcutsGuideItem",
            (activity, mocks) => {
                expect(mocks.mockShortcutsOnClick).toHaveBeenCalledWith(activity);
            }
        ],
        [
            "practiceLessonsItem",
            () => {
                expect(global.window.startPracticeMode).toHaveBeenCalled();
            }
        ],
        [
            "explorerJournalItem",
            () => {
                expect(global.window.openExplorerJournal).toHaveBeenCalled();
            }
        ],
        [
            "gitTutorialItem",
            activity => {
                expect(global.GitTutorial.open).toHaveBeenCalledWith(activity);
            }
        ]
    ])("renderHelpIcon closes the help dropdown when %s is clicked", (itemId, verifyAction) => {
        const helpIcon = {
            setAttribute: jest.fn(),
            onclick: "existing-handler"
        };
        const dropdownMock = jest.fn();
        global.jQuery.mockReturnValue({
            dropdown: dropdownMock,
            on: jest.fn(),
            tooltip: jest.fn(),
            trigger: jest.fn()
        });

        const elements = {
            helpIcon,
            helpGuideItem: { onclick: null },
            shortcutsGuideItem: { onclick: null },
            practiceLessonsItem: { onclick: null },
            explorerJournalItem: { onclick: null },
            gitTutorialItem: { onclick: null }
        };

        global.window.startPracticeMode = jest.fn();
        global.window.openExplorerJournal = jest.fn();
        global.GitTutorial = { open: jest.fn() };

        global.docById.mockImplementation(id => elements[id] || null);

        const mockHelpOnClick = jest.fn();
        const mockShortcutsOnClick = jest.fn();

        toolbar.renderHelpIcon(mockHelpOnClick, mockShortcutsOnClick);

        const mockEvent = { preventDefault: jest.fn(), stopPropagation: jest.fn() };
        elements[itemId].onclick(mockEvent);

        expect(mockEvent.preventDefault).toHaveBeenCalled();
        expect(mockEvent.stopPropagation).toHaveBeenCalled();
        expect(dropdownMock).toHaveBeenCalledWith("close");
        verifyAction(toolbar.activity, { mockHelpOnClick, mockShortcutsOnClick });
    });

    test("renderModeSelectIcon handles mode switching and UI updates", () => {
        // Mock DOM elements
        const elements = {
            beginnerMode: { onclick: null, style: { display: "" } },
            advancedMode: { onclick: null, style: { display: "" } },
            record: { style: { display: "" }, onclick: null },
            displayStatsIcon: { style: { display: "" }, onclick: null },
            loadPluginIcon: { style: { display: "" }, onclick: null },
            delPluginIcon: { style: { display: "" }, onclick: null },
            enableHorizScrollIcon: { style: { display: "" }, onclick: null },
            disableHorizScrollIcon: { style: { display: "" }, onclick: null },
            toggleJavaScriptIcon: { style: { display: "" } },
            saveButton: { style: { display: "" } },
            saveButtonAdvanced: { style: { display: "" } }
        };

        global.docById = jest.fn(id => elements[id]);
        global.localStorage = { setItem: jest.fn() };
        global.$j = jest.fn(() => ({
            tooltip: jest.fn(),
            dropdown: jest.fn()
        }));

        const mockDoSVG = jest.fn(() => "<svg>mock</svg>");
        global.doSVG = mockDoSVG;

        const mockActivity = {
            beginnerMode: true,
            helpfulWheelItems: [{ label: "Enable horizontal scrolling", display: false }],
            palettes: { updatePalettes: jest.fn() },
            refreshCanvas: jest.fn(),
            save: {
                saveHTML: jest.fn(),
                saveSVG: jest.fn(),
                saveMIDI: jest.fn(),
                savePNG: jest.fn(),
                saveWAV: jest.fn(),
                saveLilypond: jest.fn(),
                saveAbc: jest.fn(),
                saveMxml: jest.fn(),
                saveBlockArtwork: jest.fn(),
                saveBlockArtworkPNG: jest.fn()
            },
            toolbar: {
                renderSaveIcons: jest.fn(),
                updateRecordButton: jest.fn()
            }
        };

        const toolbar = new Toolbar();
        toolbar.activity = mockActivity;
        toolbar.tooltipsDisabled = false;

        const mockCallbacks = {
            onclick: jest.fn(),
            rec_onclick: jest.fn(),
            analytics_onclick: jest.fn(),
            openPlugin_onclick: jest.fn(),
            delPlugin_onclick: jest.fn(),
            setScroller: jest.fn()
        };

        toolbar.renderModeSelectIcon(
            mockCallbacks.onclick,
            mockCallbacks.rec_onclick,
            mockCallbacks.analytics_onclick,
            mockCallbacks.openPlugin_onclick,
            mockCallbacks.delPlugin_onclick,
            mockCallbacks.setScroller
        );

        expect(elements.beginnerMode.style.display).toBe("none");
        expect(elements.advancedMode.style.display).toBe("block");
        expect(elements.record.style.display).toBe("none");

        [
            "displayStatsIcon",
            "loadPluginIcon",
            "delPluginIcon",
            "enableHorizScrollIcon",
            "toggleJavaScriptIcon"
        ].forEach(iconId => {
            expect(elements[iconId].style.display).toBe("none");
        });

        expect(mockActivity.helpfulWheelItems[0].display).toBe(false);
        const renderSaveIconsArgs = mockActivity.toolbar.renderSaveIcons.mock.calls[0];
        expect(mockActivity.toolbar.renderSaveIcons).toHaveBeenCalled();

        renderSaveIconsArgs[0]();
        expect(mockActivity.save.saveHTML).toHaveBeenCalled();

        expect(renderSaveIconsArgs[1]).toBe(mockDoSVG);

        renderSaveIconsArgs[2]();
        expect(mockActivity.save.saveSVG).toHaveBeenCalled();

        renderSaveIconsArgs[3]();
        expect(mockActivity.save.saveMIDI).toHaveBeenCalled();

        renderSaveIconsArgs[4]();
        expect(mockActivity.save.savePNG).toHaveBeenCalled();

        renderSaveIconsArgs[5]();
        expect(mockActivity.save.saveWAV).toHaveBeenCalled();

        renderSaveIconsArgs[6]();
        expect(mockActivity.save.saveLilypond).toHaveBeenCalled();

        renderSaveIconsArgs[7]();
        expect(mockActivity.save.saveAbc).toHaveBeenCalled();

        renderSaveIconsArgs[8]();
        expect(mockActivity.save.saveMxml).toHaveBeenCalled();

        renderSaveIconsArgs[9]();
        expect(mockActivity.save.saveBlockArtwork).toHaveBeenCalled();

        renderSaveIconsArgs[10]();
        expect(mockActivity.save.saveBlockArtworkPNG).toHaveBeenCalled();
    });

    test("renderRunStepIcon sets onclick and handles Japanese beginner mode", () => {
        const runStepByStepIcon = { onclick: null, style: { display: "" } };
        global.docById.mockImplementation(id =>
            id === "runStepByStepIcon" ? runStepByStepIcon : {}
        );

        const mockActivity = { beginnerMode: false };
        const toolbar = new Toolbar();
        toolbar.activity = mockActivity;
        toolbar.language = "en";

        const mockOnClick = jest.fn();
        toolbar.renderRunStepIcon(mockOnClick);

        expect(runStepByStepIcon.onclick).toBeInstanceOf(Function);
        runStepByStepIcon.onclick();
        expect(mockOnClick).toHaveBeenCalledWith(mockActivity);
        expect(runStepByStepIcon.style.display).toBe("");

        toolbar.language = "ja";
        mockActivity.beginnerMode = true;
        toolbar.renderRunStepIcon(mockOnClick);
        expect(runStepByStepIcon.style.display).toBe("none");
    });

    test("renderMergeIcon sets onclick and triggers merge functionality", () => {
        const mergeWithCurrentIcon = { onclick: null };
        global.docById.mockReturnValue(mergeWithCurrentIcon);
        const mockOnClick = jest.fn();
        toolbar.renderMergeIcon(mockOnClick);
        expect(mergeWithCurrentIcon.onclick).toBeInstanceOf(Function);
        mergeWithCurrentIcon.onclick();
        expect(mockOnClick).toHaveBeenCalledWith(toolbar.activity);
    });

    test("renderRestoreIcon sets onclick and triggers restore functionality", () => {
        const restoreIcon = { onclick: null };
        global.docById.mockReturnValue(restoreIcon);
        const mockOnClick = jest.fn();
        toolbar.renderRestoreIcon(mockOnClick);
        expect(restoreIcon.onclick).toBeInstanceOf(Function);
        restoreIcon.onclick();
        expect(mockOnClick).toHaveBeenCalledWith(toolbar.activity);
    });

    test("renderKeyboardShortcutsIcon sets onclick and triggers shortcuts guide", () => {
        const keyboardShortcutsIcon = { onclick: null };
        global.docById.mockReturnValue(keyboardShortcutsIcon);
        const mockOnClick = jest.fn();
        toolbar.renderKeyboardShortcutsIcon(mockOnClick);
        expect(keyboardShortcutsIcon.onclick).toBeInstanceOf(Function);
        keyboardShortcutsIcon.onclick();
        expect(mockOnClick).toHaveBeenCalledWith(toolbar.activity);
    });

    test("renderChooseKeyIcon sets onclick and toggles key selection visibility", () => {
        const chooseKeyIcon = { onclick: null };
        const chooseKeyDiv = { style: { display: "none" } };
        global.docById.mockImplementation(id => {
            if (id === "chooseKeyIcon") return chooseKeyIcon;
            if (id === "chooseKeyDiv") return chooseKeyDiv;
            return {};
        });

        const mockOnClick = jest.fn();
        global._THIS_IS_MUSIC_BLOCKS_ = true;
        toolbar.renderChooseKeyIcon(mockOnClick);
        expect(chooseKeyIcon.onclick).toBeInstanceOf(Function);
        chooseKeyIcon.onclick();
        expect(mockOnClick).toHaveBeenCalledWith(toolbar.activity);
        expect(chooseKeyDiv.style.display).toBe("none");
    });

    test("renderCheckProjectIcon sets onclick and triggers check project", () => {
        const checkProjectIcon = { onclick: null };
        global.docById.mockReturnValue(checkProjectIcon);
        const mockOnClick = jest.fn();
        toolbar.renderCheckProjectIcon(mockOnClick);
        expect(checkProjectIcon.onclick).toBeInstanceOf(Function);
        checkProjectIcon.onclick();
        expect(mockOnClick).toHaveBeenCalledWith(toolbar.activity);
    });

    test("renderJavaScriptIcon sets onclick and triggers JavaScript editor", () => {
        const toggleJavaScriptIcon = { onclick: null };
        global.docById.mockReturnValue(toggleJavaScriptIcon);
        const mockOnClick = jest.fn();
        toolbar.renderJavaScriptIcon(mockOnClick);
        expect(toggleJavaScriptIcon.onclick).toBeInstanceOf(Function);
        toggleJavaScriptIcon.onclick();
        expect(mockOnClick).toHaveBeenCalledWith(toolbar.activity);
    });

    test("renderCodeMapIcon sets onclick and triggers Code Map visualizer", () => {
        const codeMapIcon = { onclick: null };
        global.docById.mockReturnValue(codeMapIcon);
        const mockOnClick = jest.fn();
        toolbar.renderCodeMapIcon(mockOnClick);
        expect(codeMapIcon.onclick).toBeInstanceOf(Function);
        codeMapIcon.onclick();
        expect(mockOnClick).toHaveBeenCalledWith(toolbar.activity);
    });

    test("renderLanguageSelectIcon sets onclick and updates language selection", () => {
        const languageSelectIcon = { onclick: null };
        const languageBox = { enUS_onclick: jest.fn() };

        // Mock elements for all language IDs with classList
        const mockLangElement = {
            onclick: null,
            classList: {
                add: jest.fn(),
                remove: jest.fn()
            }
        };

        global.docById.mockImplementation(id => {
            if (id === "languageSelectIcon") return languageSelectIcon;
            // Return mock element with classList for any language ID
            return mockLangElement;
        });

        global.localStorage.languagePreference = "enUS";

        toolbar.renderLanguageSelectIcon(languageBox);
        expect(languageSelectIcon.onclick).toBeInstanceOf(Function);
        languageSelectIcon.onclick();
        expect(global.localStorage.languagePreference).toBeDefined();
    });

    test("disableTooltips removes tooltips and sets tooltipsDisabled to true", () => {
        const mockJQuery = jest.fn(() => ({
            tooltip: jest.fn()
        }));
        toolbar.disableTooltips(mockJQuery);
        expect(mockJQuery).toHaveBeenCalledWith(".tooltipped");
        expect(toolbar.tooltipsDisabled).toBe(true);
    });

    test("closeAuxToolbar hides auxiliary toolbar if visible", () => {
        const elements = {
            "aux-toolbar": { style: { display: "block" } },
            "menu": { innerHTML: "", textContent: "", appendChild: jest.fn() },
            "toggleAuxBtn": {
                className: "some-class blue darken-1",
                classList: {
                    add: jest.fn(),
                    remove: jest.fn()
                }
            }
        };

        global.docById.mockImplementation(id => elements[id] || {});
        const mockOnClick = jest.fn();
        toolbar.activity = {};
        const handleResize = jest.fn();

        global.window.widgetWindows = {
            _handleResize: handleResize
        };
        toolbar.closeAuxToolbar(mockOnClick);
        expect(handleResize).toHaveBeenCalledTimes(1);
        expect(elements["aux-toolbar"].style.display).toBe("none");
        expect(elements.menu.textContent).toBe("menu");
        expect(mockOnClick).toHaveBeenCalledWith(toolbar.activity, false);
        expect(elements.toggleAuxBtn.classList.remove).toHaveBeenCalledWith("blue", "darken-1");
    });
    test("renderLanguageSelectIcon highlights Japanese kana variant correctly", () => {
        const mockLangElement = {
            onclick: null,
            classList: { add: jest.fn(), remove: jest.fn() }
        };
        const languageSelectIcon = { onclick: null, ...mockLangElement };
        global.docById.mockImplementation(id => {
            if (id === "languageSelectIcon") return languageSelectIcon;
            return mockLangElement;
        });
        global.localStorage.languagePreference = "ja-kana";
        const languageBox = {};
        [
            "enUS",
            "enUK",
            "es",
            "pt",
            "ko",
            "ja",
            "kana",
            "zhCN",
            "th",
            "tr",
            "ayc",
            "quz",
            "gug",
            "hi",
            "ibo",
            "ar",
            "te",
            "bn",
            "he",
            "ur"
        ].forEach(l => {
            languageBox[`${l}_onclick`] = jest.fn();
        });
        toolbar.renderLanguageSelectIcon(languageBox);
        languageSelectIcon.onclick();
        expect(mockLangElement.classList.remove).toHaveBeenCalledWith("selected-language");
    });

    test("renderLanguageSelectIcon maps zh_CN to zhCN correctly", () => {
        const mockLangElement = {
            onclick: null,
            classList: { add: jest.fn(), remove: jest.fn() }
        };
        const languageSelectIcon = { onclick: null, ...mockLangElement };
        global.docById.mockImplementation(id => {
            if (id === "languageSelectIcon") return languageSelectIcon;
            return mockLangElement;
        });
        global.localStorage.languagePreference = "zh_CN";
        const languageBox = {};
        [
            "enUS",
            "enUK",
            "es",
            "pt",
            "ko",
            "ja",
            "kana",
            "zhCN",
            "th",
            "tr",
            "ayc",
            "quz",
            "gug",
            "hi",
            "ibo",
            "ar",
            "te",
            "bn",
            "he",
            "ur"
        ].forEach(l => {
            languageBox[`${l}_onclick`] = jest.fn();
        });
        toolbar.renderLanguageSelectIcon(languageBox);
        languageSelectIcon.onclick();
        expect(mockLangElement.classList.remove).toHaveBeenCalledWith("selected-language");
    });

    test("renderLanguageSelectIcon maps en-US browser code to enUS", () => {
        const mockLangElement = {
            onclick: null,
            classList: { add: jest.fn(), remove: jest.fn() }
        };
        const languageSelectIcon = { onclick: null, ...mockLangElement };
        global.docById.mockImplementation(id => {
            if (id === "languageSelectIcon") return languageSelectIcon;
            return mockLangElement;
        });
        global.localStorage.languagePreference = "en-US";
        const languageBox = {};
        [
            "enUS",
            "enUK",
            "es",
            "pt",
            "ko",
            "ja",
            "kana",
            "zhCN",
            "th",
            "tr",
            "ayc",
            "quz",
            "gug",
            "hi",
            "ibo",
            "ar",
            "te",
            "bn",
            "he",
            "ur"
        ].forEach(l => {
            languageBox[`${l}_onclick`] = jest.fn();
        });
        toolbar.renderLanguageSelectIcon(languageBox);
        languageSelectIcon.onclick();
        expect(mockLangElement.classList.remove).toHaveBeenCalledWith("selected-language");
    });

    test("renderLanguageSelectIcon falls back to enUS for unmapped en- variant", () => {
        const mockLangElement = {
            onclick: null,
            classList: { add: jest.fn(), remove: jest.fn() }
        };
        const languageSelectIcon = { onclick: null, ...mockLangElement };
        global.docById.mockImplementation(id => {
            if (id === "languageSelectIcon") return languageSelectIcon;
            return mockLangElement;
        });
        global.localStorage.languagePreference = "en-AU";
        const languageBox = {};
        [
            "enUS",
            "enUK",
            "es",
            "pt",
            "ko",
            "ja",
            "kana",
            "zhCN",
            "th",
            "tr",
            "ayc",
            "quz",
            "gug",
            "hi",
            "ibo",
            "ar",
            "te",
            "bn",
            "he",
            "ur"
        ].forEach(l => {
            languageBox[`${l}_onclick`] = jest.fn();
        });
        toolbar.renderLanguageSelectIcon(languageBox);
        languageSelectIcon.onclick();
        expect(mockLangElement.classList.remove).toHaveBeenCalledWith("selected-language");
    });

    test("renderModeSelectIcon toggles beginnerMode on click", () => {
        const activity = {
            beginnerMode: false,
            scrollBlockContainer: null,
            palettes: { updatePalettes: jest.fn() },
            refreshCanvas: jest.fn(),
            toolbar: { renderSaveIcons: jest.fn() },
            save: {
                saveHTML: jest.fn(),
                saveSVG: jest.fn(),
                savePNG: jest.fn(),
                saveMIDI: jest.fn(),
                saveWAV: jest.fn(),
                saveLilypond: jest.fn(),
                saveAbc: jest.fn(),
                saveMxml: jest.fn(),
                saveBlockArtwork: jest.fn(),
                saveThumbnail: jest.fn(),
                saveBlockArtworkSVG: jest.fn(),
                saveBlockArtworkPNG: jest.fn()
            }
        };
        global.setScroller = jest.fn();
        toolbar.activity = activity;
        toolbar.activity.scrollBlockContainer = null;
        toolbar.activity.palettes = { updatePalettes: jest.fn() };
        toolbar.activity.refreshCanvas = jest.fn();
        const begIcon = {
            onclick: null,
            classList: { add: jest.fn(), remove: jest.fn(), contains: jest.fn(() => false) },
            style: { display: "block" },
            innerHTML: ""
        };
        const genericEl = {
            onclick: null,
            classList: { add: jest.fn(), remove: jest.fn(), contains: jest.fn(() => false) },
            style: { display: "block" },
            innerHTML: "",
            textContent: "",
            appendChild: jest.fn(),
            addEventListener: jest.fn(),
            querySelector: jest.fn(() => ({ textContent: "" })),
            contains: jest.fn(() => false)
        };
        global.docById.mockImplementation(id => {
            if (id === "beginnerMode") return begIcon;
            return genericEl;
        });
        global.$j = jest.fn(() => ({ tooltip: jest.fn(), dropdown: jest.fn() }));
        toolbar.renderModeSelectIcon(
            jest.fn(),
            jest.fn(),
            jest.fn(),
            jest.fn(),
            jest.fn(),
            jest.fn()
        );
        begIcon.onclick();
        expect(toolbar.activity.beginnerMode).toBe(true);
    });
});

describe("FocusCycleManager", () => {
    test("leaving the palette uses the shared palette reset helper", () => {
        const resetKeyboardNavigation = jest.fn();
        const paletteElement = {
            classList: { remove: jest.fn() }
        };

        global.ActivityContext = {
            getActivity: jest.fn(() => ({ palettes: { resetKeyboardNavigation } }))
        };
        global.window.ActivityContext = global.ActivityContext;
        global.document = {
            getElementById: jest.fn(id => (id === "palette" ? paletteElement : null))
        };

        const manager = new Toolbar.FocusCycleManager();
        manager._leaveZone("palette");

        expect(resetKeyboardNavigation).toHaveBeenCalledWith({
            closeMenus: true,
            blur: true
        });
    });

    test("workspace click clears toolbar focus and shifts focus to workspace", () => {
        const resetKeyboardNavigation = jest.fn();
        const workspaceTarget = { id: "canvas" };
        const blocks = { activeBlock: 123 };
        const toolbarButton = {
            blur: jest.fn(),
            classList: { remove: jest.fn() }
        };
        const toolbars = {
            contains: jest.fn(node => node === toolbarButton),
            classList: { remove: jest.fn() }
        };
        const palette = {
            contains: jest.fn(() => false),
            classList: { remove: jest.fn() }
        };
        const canvasHolder = {
            contains: jest.fn(node => node === workspaceTarget),
            hasAttribute: jest.fn(() => false),
            setAttribute: jest.fn(),
            focus: jest.fn(),
            classList: { remove: jest.fn() }
        };
        const canvasContainer = {
            contains: jest.fn(() => false)
        };
        const overlayCanvas = {
            contains: jest.fn(() => false)
        };
        const canvas = {
            contains: jest.fn(() => false),
            dispatchEvent: jest.fn()
        };

        global.PointerEvent = function PointerEvent(type, init) {
            return { type, ...init };
        };
        global.ActivityContext = {
            getActivity: jest.fn(() => ({ palettes: { resetKeyboardNavigation }, blocks }))
        };
        global.window.ActivityContext = global.ActivityContext;
        global.document = {
            activeElement: toolbarButton,
            querySelectorAll: jest.fn(() => [toolbarButton]),
            getElementById: jest.fn(id => {
                if (id === "toolbars") return toolbars;
                if (id === "palette") return palette;
                if (id === "canvasHolder") return canvasHolder;
                if (id === "canvasContainer") return canvasContainer;
                if (id === "canvas") return canvas;
                if (id === "myCanvas") return overlayCanvas;
                return null;
            })
        };

        const manager = new Toolbar.FocusCycleManager();
        manager._onMouseDown({ target: workspaceTarget });

        expect(resetKeyboardNavigation).toHaveBeenCalledWith({
            closeMenus: true,
            blur: true
        });
        expect(blocks.activeBlock).toBeNull();
        expect(manager._currentZone).toBe("workspace");
    });

    test("tab keydown cycles forward workspace -> toolbar -> palette", () => {
        const manager = new Toolbar.FocusCycleManager();
        manager._keyboardMode = false;
        manager._currentZone = "workspace";

        manager._leaveZone = jest.fn();
        manager._enterZone = jest.fn();

        const event = {
            key: "Tab",
            shiftKey: false,
            preventDefault: jest.fn(),
            stopPropagation: jest.fn()
        };

        manager._onKeyDown(event);

        expect(manager._keyboardMode).toBe(true);
        expect(manager._currentZone).toBe("toolbar");
        expect(manager._leaveZone).toHaveBeenCalledWith("workspace");
        expect(manager._enterZone).toHaveBeenCalledWith("toolbar");
    });

    test("shift+tab keydown cycles backward workspace -> palette -> toolbar", () => {
        const manager = new Toolbar.FocusCycleManager();
        manager._keyboardMode = false;
        manager._currentZone = "workspace";

        manager._leaveZone = jest.fn();
        manager._enterZone = jest.fn();

        const event = {
            key: "Tab",
            shiftKey: true,
            preventDefault: jest.fn(),
            stopPropagation: jest.fn()
        };

        manager._onKeyDown(event);

        expect(manager._keyboardMode).toBe(true);
        expect(manager._currentZone).toBe("palette");
        expect(manager._leaveZone).toHaveBeenCalledWith("workspace");
        expect(manager._enterZone).toHaveBeenCalledWith("palette");
    });

    test("bypasses focus cycling when target is an input or text box", () => {
        const manager = new Toolbar.FocusCycleManager();
        const activeInput = document.createElement("input");
        activeInput.type = "text";
        document.body.appendChild(activeInput);
        activeInput.focus();

        const event = {
            key: "Tab",
            shiftKey: false,
            preventDefault: jest.fn(),
            stopPropagation: jest.fn()
        };

        manager._onKeyDown(event);

        expect(manager._keyboardMode).toBe(false);
        expect(event.preventDefault).not.toHaveBeenCalled();

        document.body.removeChild(activeInput);
    });

    test("dispose removes all document-level event listeners", () => {
        const addSpy = jest.spyOn(document, "addEventListener").mockImplementation(() => {});
        const removeSpy = jest.spyOn(document, "removeEventListener").mockImplementation(() => {});

        const manager = new Toolbar.FocusCycleManager();
        manager.init();
        manager.dispose();

        expect(removeSpy).toHaveBeenCalledWith("keydown", expect.any(Function), true);
        expect(removeSpy).toHaveBeenCalledWith("mousedown", expect.any(Function), false);
        expect(removeSpy).toHaveBeenCalledWith("focusin", expect.any(Function), true);

        addSpy.mockRestore();
        removeSpy.mockRestore();
    });

    test("entering toolbar zone focuses first visible button if no last focused button is present", () => {
        const manager = new Toolbar.FocusCycleManager();
        const toolbars = document.createElement("div");
        toolbars.id = "toolbars";
        const firstBtn = document.createElement("button");
        firstBtn.setAttribute("tabindex", "0");
        toolbars.appendChild(firstBtn);
        document.body.appendChild(toolbars);

        const getElementSpy = jest.spyOn(document, "getElementById").mockImplementation(id => {
            if (id === "toolbars") return toolbars;
            return null;
        });

        const styleSpy = jest.spyOn(window, "getComputedStyle").mockImplementation(() => ({
            display: "block",
            visibility: "visible"
        }));

        Object.defineProperty(firstBtn, "offsetWidth", { value: 100, configurable: true });
        firstBtn.focus = jest.fn();

        manager._enterZone("toolbar");

        expect(firstBtn.focus).toHaveBeenCalled();

        getElementSpy.mockRestore();
        styleSpy.mockRestore();
        document.body.removeChild(toolbars);
    });

    test("entering toolbar zone focuses last focused button if present", () => {
        const manager = new Toolbar.FocusCycleManager();
        const toolbars = document.createElement("div");
        toolbars.id = "toolbars";
        const lastBtn = document.createElement("button");
        lastBtn.setAttribute("tabindex", "0");
        toolbars.appendChild(lastBtn);
        document.body.appendChild(toolbars);

        const getElementSpy = jest.spyOn(document, "getElementById").mockImplementation(id => {
            if (id === "toolbars") return toolbars;
            return null;
        });

        const styleSpy = jest.spyOn(window, "getComputedStyle").mockImplementation(() => ({
            display: "block",
            visibility: "visible"
        }));

        Object.defineProperty(lastBtn, "offsetWidth", { value: 100, configurable: true });
        lastBtn.focus = jest.fn();

        manager._lastFocusedButton = lastBtn;
        manager._enterZone("toolbar");

        expect(lastBtn.focus).toHaveBeenCalled();

        getElementSpy.mockRestore();
        styleSpy.mockRestore();
        document.body.removeChild(toolbars);
    });
});

describe("toolbar.js compatibility shim", () => {
    test("shim re-exports the same class as toolbar-ui", () => {
        const shim = require("../toolbar");
        const direct = require("../toolbar-ui");
        expect(shim).toBe(direct);
    });

    test("shim preserves FocusCycleManager on the export", () => {
        const shim = require("../toolbar");
        expect(typeof shim.FocusCycleManager).toBe("function");
    });

    test("instances created via shim are ToolbarUI instances", () => {
        const shim = require("../toolbar");
        const instance = new shim();
        expect(instance).toBeInstanceOf(shim);
        expect(typeof instance.init).toBe("function");
        expect(typeof instance.highlightStop).toBe("function");
        expect(typeof instance.resetStop).toBe("function");
        expect(typeof instance.dimThenRestoreStop).toBe("function");
    });
});
