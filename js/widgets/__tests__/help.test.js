/**
 * MusicBlocks
 *
 * @author kh-ub-ayb
 *
 * @copyright 2026 kh-ub-ayb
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

// Set up globals required by help.js
global._ = str => str;
global.announceToScreenReader = jest.fn();
global.docById = jest.fn(id => document.getElementById(id));
global.getMacroExpansion = jest.fn(() => []);

// HELPCONTENT: array of help pages, each is [title, description, imgPath, optional link, optional linkLabel]
global.HELPCONTENT = [
    ["Welcome to Music Blocks", "Welcome description", "images/welcome.svg"],
    ["Meet Mr. Mouse!", "Mouse description", "images/mouse.svg"],
    ["Guide", "Guide description", "images/guide.svg"],
    [
        "Using Blocks",
        "Block instructions",
        "images/blocks.svg",
        "https://example.com",
        "Learn more"
    ],
    ["About", "About MB", "images/about.svg"],
    ["Congratulations.", "You did it!", "images/congrats.svg"]
];

/**
 * Creates a mock widgetWindow object.
 * @returns {Object} Mock widget window.
 */
function createMockWidgetWindow() {
    const widgetBody = document.createElement("div");
    widgetBody.id = "mockWidgetBody";
    // Append to document.body so document.getElementById can find child elements
    document.body.appendChild(widgetBody);
    const widgetFrame = document.createElement("div");
    return {
        clear: jest.fn(),
        show: jest.fn(),
        onclose: null,
        onmaximize: null,
        addButton: jest.fn(() => {
            const btn = document.createElement("div");
            const img = document.createElement("img");
            btn.appendChild(img);
            return btn;
        }),
        sendToCenter: jest.fn(),
        getWidgetBody: jest.fn(() => widgetBody),
        getWidgetFrame: jest.fn(() => widgetFrame),
        isMaximized: jest.fn(() => false),
        destroy: jest.fn(),
        updateTitle: jest.fn(),
        takeFocus: jest.fn(function () {
            if (window.widgetWindows) {
                window.widgetWindows.focused = this;
            }
        }),
        _widgetBody: widgetBody
    };
}

// Load HelpWidget via require for proper coverage instrumentation
const HelpWidget = require("../help");

let mockWidgetWindow;

// Initial setup for module load
mockWidgetWindow = createMockWidgetWindow();
window.widgetWindows = {
    openWindows: {},
    _posCache: {},
    windowFor: jest.fn(() => mockWidgetWindow)
};

Object.defineProperty(window, "localStorage", {
    writable: true,
    value: { languagePreference: "en" }
});

beforeEach(() => {
    // Reset DOM
    document.body.innerHTML = "";
    document.body.className = "";

    mockWidgetWindow = createMockWidgetWindow();
    window.widgetWindows = {
        openWindows: {},
        _posCache: {},
        windowFor: jest.fn(() => mockWidgetWindow)
    };

    window.localStorage = { languagePreference: "en" };

    jest.clearAllMocks();
    jest.useFakeTimers();
});

afterEach(() => {
    jest.useRealTimers();
});

/**
 * Creates a mock activity object for HelpWidget.
 * @param {Object} options - Override options.
 * @returns {Object} A mock activity.
 */
function createMockActivity(options = {}) {
    return {
        __keyPressed: jest.fn(),
        textMsg: jest.fn(),
        storage: options.storage,
        firstTimeUser: options.firstTimeUser || false,
        blocks: {
            activeBlock: options.activeBlock || null,
            blockList: options.blockList || {},
            protoBlockDict: options.protoBlockDict || {},
            palettes: {
                getProtoNameAndPalette: jest.fn(() => ["proto", "palette", "name"]),
                showPalette: jest.fn(),
                dict: {}
            },
            moveBlock: jest.fn(),
            loadNewBlocks: jest.fn()
        },
        logo: {}
    };
}

describe("HelpWidget", () => {
    describe("constructor", () => {
        test("sets activity reference", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);

            expect(hw.activity).toBe(activity);
        });

        test("initializes beginnerBlocks as empty array", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);

            expect(hw.beginnerBlocks).toEqual([]);
        });

        test("initializes advancedBlocks as empty array", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);

            expect(hw.advancedBlocks).toEqual([]);
        });

        test("initializes appendedBlockList as empty array", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);

            expect(hw.appendedBlockList).toEqual([]);
        });

        test("initializes index to 0", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);

            expect(hw.index).toBe(0);
        });

        test("initializes isOpen to true", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);

            expect(hw.isOpen).toBe(true);
        });

        test("calls widgetWindow clear and show", () => {
            const activity = createMockActivity();
            new HelpWidget(activity, false);

            expect(mockWidgetWindow.clear).toHaveBeenCalled();
            expect(mockWidgetWindow.show).toHaveBeenCalled();
        });

        test("announces Help opened", () => {
            const activity = createMockActivity();
            new HelpWidget(activity, false);

            expect(announceToScreenReader).toHaveBeenCalledWith("Help opened", {
                source: "help-tour"
            });
        });

        test("sets widgetWindow reference", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);

            expect(hw.widgetWindow).toBe(mockWidgetWindow);
        });

        test("creates _helpDiv as a div element", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);

            expect(hw._helpDiv).toBeDefined();
            expect(hw._helpDiv.tagName).toBe("DIV");
        });

        test("sets up onclose handler that sets isOpen to false", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);

            expect(mockWidgetWindow.onclose).toBeDefined();
            mockWidgetWindow.onclose();
            expect(hw.isOpen).toBe(false);
        });

        test("announces Help closed on onclose", () => {
            const activity = createMockActivity();
            new HelpWidget(activity, false);
            announceToScreenReader.mockClear();

            mockWidgetWindow.onclose();

            expect(announceToScreenReader).toHaveBeenCalledWith("Help closed", {
                interrupt: true,
                source: "help-tour"
            });
        });

        test("onclose calls widgetWindow.destroy", () => {
            const activity = createMockActivity();
            new HelpWidget(activity, false);

            mockWidgetWindow.onclose();

            expect(mockWidgetWindow.destroy).toHaveBeenCalled();
        });

        test("onclose removes the keydown listener added by Help", () => {
            const activity = createMockActivity();
            const removeSpy = jest.spyOn(document, "removeEventListener");

            const hw = new HelpWidget(activity, false);
            // Trigger _blockHelp so _keydownHandler is set
            jest.runAllTimers();

            mockWidgetWindow.onclose();

            expect(removeSpy).toHaveBeenCalledWith("keydown", expect.any(Function));
            expect(hw._keydownHandler).toBeNull();
            removeSpy.mockRestore();
        });

        test("calls windowFor with correct arguments", () => {
            const activity = createMockActivity();
            new HelpWidget(activity, false);

            expect(window.widgetWindows.windowFor).toHaveBeenCalledWith(
                expect.anything(),
                "help",
                "help",
                false
            );
        });

        test("sets widget body max height", () => {
            const activity = createMockActivity();
            new HelpWidget(activity, false);

            expect(mockWidgetWindow.getWidgetBody).toHaveBeenCalled();
            expect(mockWidgetWindow.getWidgetBody().style.maxHeight).toBe("70vh");
        });
    });

    describe("_prepareBlockList categorization", () => {
        test("categorizes beginner blocks with helpString", () => {
            const activity = createMockActivity({
                protoBlockDict: {
                    noteBlock: {
                        beginnerModeBlock: true,
                        helpString: ["Note block help"]
                    },
                    advBlock: {
                        beginnerModeBlock: false,
                        helpString: ["Adv block help"]
                    }
                }
            });
            const hw = new HelpWidget(activity, false);

            // Manually call _prepareBlockList instead of waiting for timeout
            // We need to mock _blockHelp since it requires DOM elements
            hw._blockHelp = jest.fn();
            hw._prepareBlockList();

            expect(hw.beginnerBlocks).toContain("noteBlock");
            expect(hw.beginnerBlocks).not.toContain("advBlock");
        });

        test("categorizes advanced blocks with helpString", () => {
            const activity = createMockActivity({
                protoBlockDict: {
                    noteBlock: {
                        beginnerModeBlock: true,
                        helpString: ["Note help"]
                    },
                    advBlock: {
                        beginnerModeBlock: false,
                        helpString: ["Adv help"]
                    }
                }
            });
            const hw = new HelpWidget(activity, false);
            hw._blockHelp = jest.fn();
            hw._prepareBlockList();

            expect(hw.advancedBlocks).toContain("advBlock");
            expect(hw.advancedBlocks).not.toContain("noteBlock");
        });

        test("skips blocks without helpString", () => {
            const activity = createMockActivity({
                protoBlockDict: {
                    noHelp: {
                        beginnerModeBlock: true,
                        helpString: undefined
                    },
                    emptyHelp: {
                        beginnerModeBlock: true,
                        helpString: []
                    }
                }
            });
            const hw = new HelpWidget(activity, false);
            hw._blockHelp = jest.fn();
            hw._prepareBlockList();

            expect(hw.beginnerBlocks).not.toContain("noHelp");
            expect(hw.beginnerBlocks).not.toContain("emptyHelp");
        });

        test("appendedBlockList has beginner blocks first", () => {
            const activity = createMockActivity({
                protoBlockDict: {
                    advBlock: {
                        beginnerModeBlock: false,
                        helpString: ["Adv"]
                    },
                    begBlock: {
                        beginnerModeBlock: true,
                        helpString: ["Beg"]
                    }
                }
            });
            const hw = new HelpWidget(activity, false);
            hw._blockHelp = jest.fn();
            hw._prepareBlockList();

            expect(hw.appendedBlockList[0]).toBe("begBlock");
            expect(hw.appendedBlockList.indexOf("begBlock")).toBeLessThan(
                hw.appendedBlockList.indexOf("advBlock")
            );
        });

        test("calls _blockHelp with first block after categorization", () => {
            const activity = createMockActivity({
                protoBlockDict: {
                    firstBlock: {
                        beginnerModeBlock: true,
                        helpString: ["First"]
                    }
                }
            });
            const hw = new HelpWidget(activity, false);
            hw._blockHelp = jest.fn();
            hw._prepareBlockList();

            expect(hw._blockHelp).toHaveBeenCalledWith(
                activity.blocks.protoBlockDict["firstBlock"]
            );
        });

        test("handles empty protoBlockDict", () => {
            const activity = createMockActivity({
                protoBlockDict: {}
            });
            const hw = new HelpWidget(activity, false);
            hw._blockHelp = jest.fn();

            // Should not throw even when no blocks
            // _blockHelp will be called with undefined but that's expected
            hw._prepareBlockList();

            expect(hw.beginnerBlocks).toEqual([]);
            expect(hw.advancedBlocks).toEqual([]);
        });

        test("handles mixed beginner blocks with and without helpString", () => {
            const activity = createMockActivity({
                protoBlockDict: {
                    withHelp: {
                        beginnerModeBlock: true,
                        helpString: ["Has help"]
                    },
                    noHelp: {
                        beginnerModeBlock: true,
                        helpString: undefined
                    },
                    emptyHelp: {
                        beginnerModeBlock: true,
                        helpString: []
                    },
                    alsoHelp: {
                        beginnerModeBlock: true,
                        helpString: ["Also has help"]
                    }
                }
            });
            const hw = new HelpWidget(activity, false);
            hw._blockHelp = jest.fn();
            hw._prepareBlockList();

            expect(hw.beginnerBlocks).toContain("withHelp");
            expect(hw.beginnerBlocks).toContain("alsoHelp");
            expect(hw.beginnerBlocks).toHaveLength(2);
        });
    });

    describe("showPageByName (deprecated path)", () => {
        test("calls _showPage when page name is found", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);

            // Run the setup timeout so DOM elements are created
            jest.runAllTimers();

            const showPageSpy = jest.spyOn(hw, "_showPage");
            hw.showPageByName("Using Blocks");

            expect(showPageSpy).toHaveBeenCalledWith(3);
            showPageSpy.mockRestore();
        });

        test("does not call _showPage when page name is not found", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            const showPageSpy = jest.spyOn(hw, "_showPage");
            hw.showPageByName("Nonexistent Page");

            expect(showPageSpy).not.toHaveBeenCalled();
            showPageSpy.mockRestore();
        });

        test("finds page at index 0", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            const showPageSpy = jest.spyOn(hw, "_showPage");
            hw.showPageByName("Welcome to Music Blocks");

            expect(showPageSpy).toHaveBeenCalledWith(0);
            showPageSpy.mockRestore();
        });

        test("finds last page", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            const showPageSpy = jest.spyOn(hw, "_showPage");
            hw.showPageByName("Congratulations.");

            expect(showPageSpy).toHaveBeenCalledWith(5);
            showPageSpy.mockRestore();
        });

        test("searches by content in any position of HELPCONTENT entry", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            const showPageSpy = jest.spyOn(hw, "_showPage");
            // "Learn more" is the link label at index 4 of page 3
            hw.showPageByName("Learn more");

            expect(showPageSpy).toHaveBeenCalledWith(3);
            showPageSpy.mockRestore();
        });
    });

    describe("page navigation logic", () => {
        test("_showPage renders page content in helpBodyDiv", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            hw._showPage(0);

            const helpBody = document.getElementById("helpBodyDiv");
            expect(helpBody).not.toBeNull();
            expect(helpBody.innerHTML).toContain("Welcome to Music Blocks");
        });

        test("_showPage resolves a callable image source", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            // An entry whose icon depends on state that is unknown when the help
            // content is built supplies a function instead of a fixed path.
            const resolve = jest.fn(() => "images/resolved.svg");
            const saved = HELPCONTENT[0][2];
            HELPCONTENT[0][2] = resolve;
            try {
                hw._showPage(0);
                expect(resolve).toHaveBeenCalled();
                expect(document.getElementById("helpBodyDiv").innerHTML).toContain(
                    "images/resolved.svg"
                );
            } finally {
                HELPCONTENT[0][2] = saved;
            }
        });

        test("_showPage still accepts a plain image path", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            hw._showPage(1);

            expect(document.getElementById("helpBodyDiv").innerHTML).toContain("images/mouse.svg");
        });

        test("_showPage displays page count", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            hw._showPage(2);

            const helpBody = document.getElementById("helpBodyDiv");
            expect(helpBody.innerHTML).toContain("3/" + HELPCONTENT.length);
        });

        test("_showPage renders image for known pages without dimensions", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            // Page 0 is "Welcome to Music Blocks" - a known page without dimensions
            hw._showPage(0);

            const helpBody = document.getElementById("helpBodyDiv");
            const img = helpBody.querySelector("img");
            expect(img).not.toBeNull();
            // For known pages, the img should NOT have width/height attributes
            expect(img.getAttribute("width")).toBeNull();
            expect(img.classList.contains("help-tour-image")).toBe(true);
            expect(img.classList.contains("help-tour-large-image")).toBe(true);
            expect(img.classList.contains("help-tour-icon")).toBe(false);
        });

        test("_showPage treats Music Blocks congratulations page as a large image", () => {
            HELPCONTENT.push(["Congratulations!", "You did it!", "images/congrats-mb.svg"]);

            try {
                const activity = createMockActivity();
                const hw = new HelpWidget(activity, false);
                jest.runAllTimers();

                hw._showPage(HELPCONTENT.length - 1);

                const helpBody = document.getElementById("helpBodyDiv");
                const img = helpBody.querySelector("img");
                expect(img).not.toBeNull();
                expect(img.getAttribute("width")).toBeNull();
                expect(img.classList.contains("help-tour-image")).toBe(true);
                expect(img.classList.contains("help-tour-icon")).toBe(false);
            } finally {
                HELPCONTENT.pop();
            }
        });

        test("_showPage preserves detailed tour icons in high contrast mode", () => {
            const svg =
                '<svg xmlns="http://www.w3.org/2000/svg"><rect fill="#f0f0f0"/><text fill="#333333">Tab</text></svg>';
            const src = "data:image/svg+xml;base64," + window.btoa(svg);
            HELPCONTENT.push(["Tab Navigation", "Use tab", src]);
            document.body.classList.add("highcontrast");

            try {
                const activity = createMockActivity();
                const hw = new HelpWidget(activity, false);
                jest.runAllTimers();

                hw._showPage(HELPCONTENT.length - 1);

                const helpBody = document.getElementById("helpBodyDiv");
                const img = helpBody.querySelector("img");
                expect(img).not.toBeNull();
                expect(img.getAttribute("src")).toBe(src);
                expect(img.classList.contains("help-tour-detailed-icon")).toBe(true);
                expect(img.classList.contains("help-tour-icon")).toBe(false);
            } finally {
                HELPCONTENT.pop();
            }
        });

        test("_showPage makes regular semi-transparent SVG icons full strength in high contrast mode", () => {
            const svg =
                '<svg xmlns="http://www.w3.org/2000/svg"><path style="fill:#292929;fill-opacity:0.4;stroke:#292929;stroke-opacity:0.4;opacity:0.4"/><rect style="fill:#ffffff;opacity:0"/></svg>';
            const src = "data:image/svg+xml;base64," + window.btoa(svg);
            HELPCONTENT.push(["High Contrast Icon", "Icon description", src]);
            document.body.classList.add("highcontrast");

            try {
                const activity = createMockActivity();
                const hw = new HelpWidget(activity, false);
                jest.runAllTimers();

                hw._showPage(HELPCONTENT.length - 1);

                const helpBody = document.getElementById("helpBodyDiv");
                const img = helpBody.querySelector("img");
                const highContrastSvg = window.atob(
                    img.getAttribute("src").replace("data:image/svg+xml;base64,", "")
                );

                expect(img.classList.contains("help-tour-icon")).toBe(true);
                expect(img.classList.contains("help-tour-white-icon")).toBe(true);
                expect(highContrastSvg).toContain("fill-opacity:1");
                expect(highContrastSvg).toContain("stroke-opacity:1");
                expect(highContrastSvg).toContain("opacity:1");
                expect(highContrastSvg).toContain("opacity:0");
            } finally {
                HELPCONTENT.pop();
            }
        });

        test("_showPage makes regular semi-transparent SVG icons full strength in light mode without white filter", () => {
            const svg =
                '<svg xmlns="http://www.w3.org/2000/svg"><path style="fill:#292929;fill-opacity:0.4;stroke:#292929;stroke-opacity:0.4;opacity:0.4"/><rect style="fill:#ffffff;opacity:0"/></svg>';
            const src = "data:image/svg+xml;base64," + window.btoa(svg);
            HELPCONTENT.push(["Light Mode Icon", "Icon description", src]);

            try {
                const activity = createMockActivity();
                const hw = new HelpWidget(activity, false);
                jest.runAllTimers();

                hw._showPage(HELPCONTENT.length - 1);

                const helpBody = document.getElementById("helpBodyDiv");
                const img = helpBody.querySelector("img");
                const normalizedSvg = window.atob(
                    img.getAttribute("src").replace("data:image/svg+xml;base64,", "")
                );

                expect(img.classList.contains("help-tour-icon")).toBe(true);
                expect(img.classList.contains("help-tour-white-icon")).toBe(false);
                expect(normalizedSvg).toContain("fill-opacity:1");
                expect(normalizedSvg).toContain("stroke-opacity:1");
                expect(normalizedSvg).toContain("opacity:1");
                expect(normalizedSvg).toContain("opacity:0");
            } finally {
                HELPCONTENT.pop();
            }
        });

        test("_showPage makes regular semi-transparent SVG icons full strength and applies white filter in dark mode", () => {
            const svg =
                '<svg xmlns="http://www.w3.org/2000/svg"><path style="fill:#292929;fill-opacity:0.4;stroke:#292929;stroke-opacity:0.4;opacity:0.4"/><rect style="fill:#ffffff;opacity:0"/></svg>';
            const src = "data:image/svg+xml;base64," + window.btoa(svg);
            HELPCONTENT.push(["Dark Mode Icon", "Icon description", src]);
            document.body.classList.add("dark");

            try {
                const activity = createMockActivity();
                const hw = new HelpWidget(activity, false);
                jest.runAllTimers();

                hw._showPage(HELPCONTENT.length - 1);

                const helpBody = document.getElementById("helpBodyDiv");
                const img = helpBody.querySelector("img");
                const normalizedSvg = window.atob(
                    img.getAttribute("src").replace("data:image/svg+xml;base64,", "")
                );

                expect(img.classList.contains("help-tour-icon")).toBe(true);
                expect(img.classList.contains("help-tour-white-icon")).toBe(true);
                expect(normalizedSvg).toContain("fill-opacity:1");
                expect(normalizedSvg).toContain("stroke-opacity:1");
                expect(normalizedSvg).toContain("opacity:1");
                expect(normalizedSvg).toContain("opacity:0");
            } finally {
                HELPCONTENT.pop();
            }
        });

        test("_showPage preserves regular black-and-white SVG icon details in dark mode", () => {
            const svg =
                '<svg xmlns="http://www.w3.org/2000/svg"><rect style="fill:#292929;opacity:0.4"/><path style="fill:#ffffff"/></svg>';
            const src = "data:image/svg+xml;base64," + window.btoa(svg);
            HELPCONTENT.push(["Dark Black White Icon", "Icon description", src]);
            document.body.classList.add("dark");

            try {
                const activity = createMockActivity();
                const hw = new HelpWidget(activity, false);
                jest.runAllTimers();

                hw._showPage(HELPCONTENT.length - 1);

                const helpBody = document.getElementById("helpBodyDiv");
                const img = helpBody.querySelector("img");
                const normalizedSvg = window.atob(
                    img.getAttribute("src").replace("data:image/svg+xml;base64,", "")
                );

                expect(img.classList.contains("help-tour-icon")).toBe(true);
                expect(img.classList.contains("help-tour-white-icon")).toBe(false);
                expect(normalizedSvg).toContain("opacity:1");
                expect(normalizedSvg).toContain("fill:#ffffff");
            } finally {
                HELPCONTENT.pop();
            }
        });

        test("_showPage preserves regular black-and-white SVG icon details in high contrast mode", () => {
            const svg =
                '<svg xmlns="http://www.w3.org/2000/svg"><rect style="fill:#292929;opacity:0.4"/><path style="fill:#ffffff"/></svg>';
            const src = "data:image/svg+xml;base64," + window.btoa(svg);
            HELPCONTENT.push(["Black White Icon", "Icon description", src]);
            document.body.classList.add("highcontrast");

            try {
                const activity = createMockActivity();
                const hw = new HelpWidget(activity, false);
                jest.runAllTimers();

                hw._showPage(HELPCONTENT.length - 1);

                const helpBody = document.getElementById("helpBodyDiv");
                const img = helpBody.querySelector("img");
                const highContrastSvg = window.atob(
                    img.getAttribute("src").replace("data:image/svg+xml;base64,", "")
                );

                expect(img.classList.contains("help-tour-icon")).toBe(true);
                expect(img.classList.contains("help-tour-white-icon")).toBe(false);
                expect(highContrastSvg).toContain("opacity:1");
                expect(highContrastSvg).toContain("fill:#ffffff");
            } finally {
                HELPCONTENT.pop();
            }
        });

        test("_showPage renders image with dimensions for unknown pages", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            // Page 3 is "Using Blocks" - NOT in the known list
            hw._showPage(3);

            const helpBody = document.getElementById("helpBodyDiv");
            const img = helpBody.querySelector("img");
            expect(img).not.toBeNull();
            expect(img.getAttribute("width")).toBe("64px");
            expect(img.getAttribute("height")).toBe("64px");
            expect(img.classList.contains("help-tour-icon")).toBe(true);
        });

        test("_showPage renders link when page has more than 3 entries", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            // Page 3 has link and link label
            hw._showPage(3);

            const helpBody = document.getElementById("helpBodyDiv");
            const link = helpBody.querySelector("a");
            expect(link).not.toBeNull();
            expect(link.getAttribute("href")).toBe("https://example.com");
            expect(link.textContent).toBe("Learn more");
        });

        test("_showPage does not render link for pages with 3 or fewer entries", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            // Page 0 has only 3 entries
            hw._showPage(0);

            const helpBody = document.getElementById("helpBodyDiv");
            const link = helpBody.querySelector("a");
            expect(link).toBeNull();
        });

        test("_showPage leaves helpBody color to theme CSS", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            hw._showPage(0);

            const helpBody = document.getElementById("helpBodyDiv");
            expect(helpBody.style.color).toBe("");
        });

        test("_showPage titles the card with the page heading", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            hw._showPage(0);

            const heading = document.getElementById("helpBodyDiv").querySelector("h1.heading");
            expect(heading).not.toBeNull();
            expect(heading.textContent).toBe(HELPCONTENT[0][0]);
        });

        test("_showPage calls takeFocus", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            mockWidgetWindow.takeFocus.mockClear();
            hw._showPage(1);

            expect(mockWidgetWindow.takeFocus).toHaveBeenCalled();
        });

        test("_showPage disables right arrow on last page", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            hw._showPage(HELPCONTENT.length - 1);

            const rightArrow = document.getElementById("right-arrow");
            expect(rightArrow.classList.contains("disabled")).toBe(true);
        });

        test("_showPage disables left arrow on first page", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            hw._showPage(0);

            const leftArrow = document.getElementById("left-arrow");
            expect(leftArrow.classList.contains("disabled")).toBe(true);
        });

        test("_showPage enables both arrows on middle page", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            hw._showPage(2);

            const rightArrow = document.getElementById("right-arrow");
            const leftArrow = document.getElementById("left-arrow");
            expect(rightArrow.classList.contains("disabled")).toBe(false);
            expect(leftArrow.classList.contains("disabled")).toBe(false);
        });

        test("_showPage clears previous content", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            hw._showPage(0);
            hw._showPage(1);

            const helpBody = document.getElementById("helpBodyDiv");
            // After showing page 1, should not contain page 0 title
            expect(helpBody.innerHTML).not.toContain("Welcome to Music Blocks");
            expect(helpBody.innerHTML).toContain("Meet Mr. Mouse!");
        });
    });

    describe("custom help cards", () => {
        test("showCard renders standalone card content without changing HELPCONTENT", () => {
            const activity = createMockActivity();
            const originalLength = HELPCONTENT.length;
            const hw = HelpWidget.showCard(activity, {
                title: "Change octave",
                heading: "Try a higher or lower version",
                description: "Change one pitch octave.",
                musicHeading: "What changes musically?",
                musicDescription: "The same note sounds higher or lower."
            });
            jest.runAllTimers();

            const helpBody = document.getElementById("helpBodyDiv");
            expect(hw).toBeInstanceOf(HelpWidget);
            expect(HELPCONTENT).toHaveLength(originalLength);
            expect(mockWidgetWindow.updateTitle).toHaveBeenCalledWith("Change octave");
            expect(helpBody.textContent).toContain("Try a higher or lower version");
            expect(helpBody.textContent).toContain("Change one pitch octave.");
        });

        test("custom card flip button swaps to musical meaning", () => {
            const activity = createMockActivity();
            HelpWidget.showCard(activity, {
                title: "Change octave",
                heading: "How do I do it?",
                description: "Change one pitch octave.",
                musicHeading: "What changes musically?",
                musicDescription: "The same note sounds higher or lower."
            });
            jest.runAllTimers();

            document.querySelector("#helpBodyDiv button").click();

            const helpBody = document.getElementById("helpBodyDiv");
            expect(helpBody.textContent).toContain("What changes musically?");
            expect(helpBody.textContent).toContain("The same note sounds higher or lower.");
            expect(helpBody.textContent).not.toContain("Change one pitch octave.");
        });

        test("single-page custom card does not render a flip button", () => {
            const activity = createMockActivity();
            HelpWidget.showCard(activity, {
                title: "Make it longer",
                heading: "Make the sound last longer",
                description: "Add another chunk or repeat a favorite chunk.",
                singlePage: true
            });
            jest.runAllTimers();

            const helpBody = document.getElementById("helpBodyDiv");
            expect(helpBody.textContent).toContain("Make the sound last longer");
            expect(helpBody.querySelector("button")).toBeNull();
        });

        test("showBlockHelp opens an existing proto block help entry", () => {
            const block = {
                name: "pitch",
                staticLabels: ["pitch"],
                helpString: ["Pitch help", "documentation"],
                beginnerModeBlock: true,
                palette: {
                    name: "pitch",
                    palettes: {
                        showPalette: jest.fn()
                    }
                }
            };
            const activity = createMockActivity({
                protoBlockDict: {
                    pitch: block
                }
            });
            const blockHelpSpy = jest
                .spyOn(HelpWidget.prototype, "_blockHelp")
                .mockImplementation(function (protoBlock) {
                    this.widgetWindow.updateTitle(protoBlock.staticLabels[0]);
                });

            const hw = HelpWidget.showBlockHelp(activity, "pitch");
            jest.runAllTimers();

            expect(hw).toBeInstanceOf(HelpWidget);
            expect(hw._standaloneBlockHelp).toBe(true);
            expect(hw.appendedBlockList).toEqual(["pitch"]);
            expect(blockHelpSpy).toHaveBeenCalledWith(block);
            expect(mockWidgetWindow.updateTitle).toHaveBeenCalledWith("pitch");

            blockHelpSpy.mockRestore();
        });

        test("announces Help closed before showing the tour starter hint", () => {
            const activity = createMockActivity();
            new HelpWidget(activity, false);
            announceToScreenReader.mockClear();

            mockWidgetWindow.onclose();

            // Both must fire: textMsg() itself also calls announceToScreenReader
            // in production, and the shared live region queues rather than lets
            // the hint silently overwrite "Help closed" before it's read.
            const announceOrder = announceToScreenReader.mock.invocationCallOrder[0];
            const textMsgOrder = activity.textMsg.mock.invocationCallOrder[0];
            expect(announceToScreenReader).toHaveBeenCalledWith("Help closed", {
                interrupt: true,
                source: "help-tour"
            });
            expect(activity.textMsg).toHaveBeenCalledWith(
                "Start by dragging a block from the left panel and connect it to the Start block."
            );
            expect(announceOrder).toBeLessThan(textMsgOrder);
        });

        test("closing a custom card does not show the tour starter hint", () => {
            const activity = createMockActivity();
            HelpWidget.showCard(activity, {
                title: "Change octave",
                description: "Change one pitch octave."
            });
            jest.runAllTimers();

            mockWidgetWindow.onclose();

            expect(activity.textMsg).not.toHaveBeenCalled();
        });

        test("closing the welcome tour saves welcomeTourSeen so it does not reopen", () => {
            const storage = { setItem: jest.fn() };
            const activity = createMockActivity({ storage, firstTimeUser: true });
            new HelpWidget(activity, false);

            mockWidgetWindow.onclose();

            expect(storage.setItem).toHaveBeenCalledWith("welcomeTourSeen", "true");
            expect(activity.firstTimeUser).toBe(false);
        });

        test("closing the welcome tour falls back to localStorage without activity storage", () => {
            const activity = createMockActivity({ firstTimeUser: true });
            new HelpWidget(activity, false);

            mockWidgetWindow.onclose();

            expect(window.localStorage.welcomeTourSeen).toBe("true");
            expect(activity.firstTimeUser).toBe(false);
        });

        test("closing a custom card does not save welcomeTourSeen", () => {
            const storage = { setItem: jest.fn() };
            const activity = createMockActivity({ storage, firstTimeUser: true });
            HelpWidget.showCard(activity, {
                title: "Change octave",
                description: "Change one pitch octave."
            });
            jest.runAllTimers();

            mockWidgetWindow.onclose();

            expect(storage.setItem).not.toHaveBeenCalledWith("welcomeTourSeen", "true");
            expect(activity.firstTimeUser).toBe(true);
        });

        test("closing contextual block help does not save welcomeTourSeen", () => {
            const storage = { setItem: jest.fn() };
            const activity = createMockActivity({ storage, firstTimeUser: true });
            new HelpWidget(activity, true);

            mockWidgetWindow.onclose();

            expect(storage.setItem).not.toHaveBeenCalledWith("welcomeTourSeen", "true");
            expect(activity.firstTimeUser).toBe(true);
        });

        test("closing the tour still works when storage throws", () => {
            const storage = {
                setItem: jest.fn(() => {
                    throw new Error("storage unavailable");
                })
            };
            const activity = createMockActivity({ storage, firstTimeUser: true });
            const hw = new HelpWidget(activity, false);

            expect(() => mockWidgetWindow.onclose()).not.toThrow();
            expect(hw.isOpen).toBe(false);
            expect(mockWidgetWindow.destroy).toHaveBeenCalled();
        });

        test("a card closed before its first frame is never drawn", () => {
            const activity = createMockActivity();
            const setupSpy = jest.spyOn(HelpWidget.prototype, "_setupCustomCard");
            HelpWidget.showCard(activity, {
                title: "Change octave",
                description: "Change one pitch octave."
            });

            mockWidgetWindow.onclose();
            jest.runAllTimers();

            expect(setupSpy).not.toHaveBeenCalled();
            setupSpy.mockRestore();
        });
    });

    describe("static properties", () => {
        test("ICONSIZE is 32", () => {
            expect(HelpWidget.ICONSIZE).toBe(32);
        });
    });

    describe("_blockHelp interactions", () => {
        function createBlockMock(overrides = {}) {
            return {
                name: "forward",
                staticLabels: ["Forward"],
                helpString: ["Move forward"],
                beginnerModeBlock: true,
                palette: {
                    name: "turtle",
                    palettes: { showPalette: jest.fn() }
                },
                ...overrides
            };
        }

        test("does not re-announce Help opened when paging to another block", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            announceToScreenReader.mockClear();

            hw._blockHelp(createBlockMock());

            expect(announceToScreenReader).not.toHaveBeenCalled();
        });

        test("load button loads simple block when helpString length < 4", () => {
            const activity = createMockActivity();
            activity.blocks.palettes.getProtoNameAndPalette.mockReturnValue([
                "proto",
                "turtle",
                "forward"
            ]);
            activity.blocks.protoBlockDict["forward"] = createBlockMock();
            activity.blocks.palettes.dict["turtle"] = {
                makeBlockFromSearch: jest.fn((p, n, cb) => cb("newBlock"))
            };

            const hw = new HelpWidget(activity, false);
            hw._blockHelp(createBlockMock());

            const loadButton = document.getElementById("loadButton");
            expect(loadButton).not.toBeNull();
            loadButton.onclick();

            expect(activity.blocks.palettes.dict["turtle"].makeBlockFromSearch).toHaveBeenCalled();
            expect(activity.blocks.moveBlock).toHaveBeenCalledWith("newBlock", 100, 100);
        });

        test("load button loads macro when helpString[3] is a string", () => {
            const block = createBlockMock({
                helpString: ["Move forward", "doc", "macro", "forward_macro"]
            });
            global.getMacroExpansion.mockReturnValue(["block1", "block2"]);

            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            hw._blockHelp(block);

            const loadButton = document.getElementById("loadButton");
            loadButton.onclick();

            expect(global.getMacroExpansion).toHaveBeenCalledWith(
                activity,
                "forward_macro",
                100,
                100
            );
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith(["block1", "block2"]);
        });

        test("load button loads raw blocks when helpString[3] is not a string", () => {
            const rawBlocks = [[0, "forward", 100, 100, [null, 1]]];
            const block = createBlockMock({
                helpString: ["Move forward", "doc", "macro", rawBlocks]
            });

            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            hw._blockHelp(block);

            const loadButton = document.getElementById("loadButton");
            loadButton.onclick();

            expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith(rawBlocks);
        });

        test("find icon opens the block palette", () => {
            const block = createBlockMock();
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            hw._blockHelp(block);

            const findIcon = document.getElementById("findIcon");
            expect(findIcon).not.toBeNull();
            findIcon.onclick();

            expect(block.palette.palettes.showPalette).toHaveBeenCalledWith("turtle");
        });

        test("shows advanced icon for non-beginner blocks", () => {
            const block = createBlockMock({ beginnerModeBlock: false });
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            hw._blockHelp(block);

            const advIcon = document.getElementById("advIconText");
            expect(advIcon).not.toBeNull();
        });

        test("does not show advanced icon for beginner blocks", () => {
            const block = createBlockMock({ beginnerModeBlock: true });
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            hw._blockHelp(block);

            const advIcon = document.getElementById("advIconText");
            expect(advIcon).toBeNull();
        });

        test("right arrow advances to next block", () => {
            const block1 = createBlockMock({ name: "forward", staticLabels: ["Forward"] });
            const block2 = createBlockMock({ name: "back", staticLabels: ["Back"] });
            const activity = createMockActivity({
                protoBlockDict: { forward: block1, back: block2 }
            });

            const hw = new HelpWidget(activity, false);
            hw.appendedBlockList = ["forward", "back"];
            hw.index = 0;
            hw._blockHelp(block1);

            const rightArrow = document.getElementById("right-arrow");
            rightArrow.click();

            expect(hw.index).toBe(1);
        });

        test("left arrow goes to previous block", () => {
            const block1 = createBlockMock({ name: "forward", staticLabels: ["Forward"] });
            const block2 = createBlockMock({ name: "back", staticLabels: ["Back"] });
            const activity = createMockActivity({
                protoBlockDict: { forward: block1, back: block2 }
            });

            const hw = new HelpWidget(activity, false);
            hw.appendedBlockList = ["forward", "back"];
            hw.index = 1;
            hw._blockHelp(block2);

            const leftArrow = document.getElementById("left-arrow");
            leftArrow.click();

            expect(hw.index).toBe(0);
        });

        test("keyboard arrow keys trigger navigation", () => {
            const block = createBlockMock();
            const activity = createMockActivity({
                protoBlockDict: { forward: block }
            });

            const hw = new HelpWidget(activity, false);
            hw.appendedBlockList = ["forward"];
            hw.index = 0;
            hw._blockHelp(block);

            const rightArrow = document.getElementById("right-arrow");
            const clickSpy = jest.spyOn(rightArrow, "click");

            const event = new KeyboardEvent("keydown", { key: "ArrowRight" });
            document.dispatchEvent(event);

            expect(clickSpy).toHaveBeenCalled();
        });

        test("right arrow is disabled on last block", () => {
            const block = createBlockMock();
            const activity = createMockActivity({
                protoBlockDict: { forward: block }
            });

            const hw = new HelpWidget(activity, false);
            hw.appendedBlockList = ["forward"];
            hw.index = 0;
            hw._blockHelp(block);

            const rightArrow = document.getElementById("right-arrow");
            expect(rightArrow.classList.contains("disabled")).toBe(true);
            expect(rightArrow.getAttribute("aria-disabled")).toBe("true");
        });
    });

    describe("keyboard navigation and focus guards", () => {
        function createBlockMock(overrides = {}) {
            return {
                name: "forward",
                staticLabels: ["Forward"],
                helpString: ["Move forward"],
                beginnerModeBlock: true,
                palette: {
                    name: "turtle",
                    palettes: { showPalette: jest.fn() }
                },
                ...overrides
            };
        }

        test("arrow keys navigate when widget window is focused", () => {
            const block = createBlockMock();
            const activity = createMockActivity({
                protoBlockDict: { forward: block }
            });

            const hw = new HelpWidget(activity, false);
            hw.appendedBlockList = ["forward"];
            hw.index = 0;
            hw._blockHelp(block);

            window.widgetWindows.focused = hw.widgetWindow;

            const rightArrow = document.getElementById("right-arrow");
            const leftArrow = document.getElementById("left-arrow");
            const rightClickSpy = jest.spyOn(rightArrow, "click");
            const leftClickSpy = jest.spyOn(leftArrow, "click");

            const rightEvent = new KeyboardEvent("keydown", {
                key: "ArrowRight",
                cancelable: true
            });
            document.dispatchEvent(rightEvent);
            expect(rightClickSpy).toHaveBeenCalled();
            expect(rightEvent.defaultPrevented).toBe(true);

            const leftEvent = new KeyboardEvent("keydown", {
                key: "ArrowLeft",
                cancelable: true
            });
            document.dispatchEvent(leftEvent);
            expect(leftClickSpy).toHaveBeenCalled();
            expect(leftEvent.defaultPrevented).toBe(true);
        });

        test("arrow keys are ignored when another widget window has focus", () => {
            const block = createBlockMock();
            const activity = createMockActivity({
                protoBlockDict: { forward: block }
            });

            const hw = new HelpWidget(activity, false);
            hw.appendedBlockList = ["forward"];
            hw.index = 0;
            hw._blockHelp(block);

            const otherWindow = createMockWidgetWindow();
            window.widgetWindows.focused = otherWindow;

            const rightArrow = document.getElementById("right-arrow");
            const clickSpy = jest.spyOn(rightArrow, "click");

            const event = new KeyboardEvent("keydown", { key: "ArrowRight" });
            document.dispatchEvent(event);

            expect(clickSpy).not.toHaveBeenCalled();
        });

        test("arrow keys are ignored when no widget window has focus", () => {
            const block = createBlockMock();
            const activity = createMockActivity({
                protoBlockDict: { forward: block }
            });

            const hw = new HelpWidget(activity, false);
            hw.appendedBlockList = ["forward"];
            hw.index = 0;
            hw._blockHelp(block);

            window.widgetWindows.focused = null;

            const rightArrow = document.getElementById("right-arrow");
            const leftArrow = document.getElementById("left-arrow");
            const rightClickSpy = jest.spyOn(rightArrow, "click");
            const leftClickSpy = jest.spyOn(leftArrow, "click");

            const rightEvent = new KeyboardEvent("keydown", {
                key: "ArrowRight",
                cancelable: true
            });
            document.dispatchEvent(rightEvent);

            const leftEvent = new KeyboardEvent("keydown", {
                key: "ArrowLeft",
                cancelable: true
            });
            document.dispatchEvent(leftEvent);

            expect(rightClickSpy).not.toHaveBeenCalled();
            expect(leftClickSpy).not.toHaveBeenCalled();
            expect(rightEvent.defaultPrevented).toBe(false);
            expect(leftEvent.defaultPrevented).toBe(false);
        });

        test("arrow keys are ignored when focus is inside text input or textarea", () => {
            const block = createBlockMock();
            const activity = createMockActivity({
                protoBlockDict: { forward: block }
            });

            const hw = new HelpWidget(activity, false);
            hw.appendedBlockList = ["forward"];
            hw.index = 0;
            hw._blockHelp(block);

            window.widgetWindows.focused = hw.widgetWindow;

            const input = document.createElement("input");
            document.body.appendChild(input);
            input.focus();

            const rightArrow = document.getElementById("right-arrow");
            const clickSpy = jest.spyOn(rightArrow, "click");

            const event = new KeyboardEvent("keydown", { key: "ArrowRight" });
            document.dispatchEvent(event);

            expect(clickSpy).not.toHaveBeenCalled();

            input.remove();

            const textarea = document.createElement("textarea");
            document.body.appendChild(textarea);
            textarea.focus();

            const leftArrow = document.getElementById("left-arrow");
            const leftClickSpy = jest.spyOn(leftArrow, "click");

            const leftEvent = new KeyboardEvent("keydown", { key: "ArrowLeft" });
            document.dispatchEvent(leftEvent);

            expect(leftClickSpy).not.toHaveBeenCalled();

            textarea.remove();
        });

        test("arrow keys are ignored when focus is inside a contentEditable element", () => {
            const block = createBlockMock();
            const activity = createMockActivity({
                protoBlockDict: { forward: block }
            });

            const hw = new HelpWidget(activity, false);
            hw.appendedBlockList = ["forward"];
            hw.index = 0;
            hw._blockHelp(block);

            window.widgetWindows.focused = hw.widgetWindow;

            const editableDiv = document.createElement("div");
            editableDiv.setAttribute("contenteditable", "true");
            editableDiv.tabIndex = 0;
            document.body.appendChild(editableDiv);
            editableDiv.focus();

            const rightArrow = document.getElementById("right-arrow");
            const clickSpy = jest.spyOn(rightArrow, "click");

            const event = new KeyboardEvent("keydown", { key: "ArrowRight" });
            document.dispatchEvent(event);

            expect(clickSpy).not.toHaveBeenCalled();

            editableDiv.remove();
        });

        test("arrow keys are ignored when a workspace block is active", () => {
            const block = createBlockMock();
            const activity = createMockActivity({
                protoBlockDict: { forward: block },
                activeBlock: "active_block_1"
            });

            const hw = new HelpWidget(activity, false);
            hw.appendedBlockList = ["forward"];
            hw.index = 0;
            hw._blockHelp(block);

            window.widgetWindows.focused = hw.widgetWindow;

            const rightArrow = document.getElementById("right-arrow");
            const clickSpy = jest.spyOn(rightArrow, "click");

            const event = new KeyboardEvent("keydown", { key: "ArrowRight" });
            document.dispatchEvent(event);

            expect(clickSpy).not.toHaveBeenCalled();
        });

        test("arrow keys are ignored in standalone block help mode", () => {
            const block = createBlockMock();
            const activity = createMockActivity({
                protoBlockDict: { forward: block }
            });

            const hw = new HelpWidget(activity, false);
            hw._standaloneBlockHelp = true;
            hw.appendedBlockList = ["forward"];
            hw.index = 0;
            hw._blockHelp(block);

            window.widgetWindows.focused = hw.widgetWindow;

            const rightArrow = document.getElementById("right-arrow");
            const clickSpy = jest.spyOn(rightArrow, "click");

            const event = new KeyboardEvent("keydown", { key: "ArrowRight" });
            document.dispatchEvent(event);

            expect(clickSpy).not.toHaveBeenCalled();
            expect(hw._keydownHandler).toBeNull();
        });

        test("keydown listener is removed when widget window closes", () => {
            const block = createBlockMock();
            const activity = createMockActivity({
                protoBlockDict: { forward: block }
            });

            const hw = new HelpWidget(activity, false);
            hw.appendedBlockList = ["forward"];
            hw.index = 0;
            hw._blockHelp(block);

            expect(hw._keydownHandler).not.toBeNull();

            const rightArrow = document.getElementById("right-arrow");
            const clickSpy = jest.spyOn(rightArrow, "click");

            hw.widgetWindow.onclose();

            expect(hw._keydownHandler).toBeNull();

            const event = new KeyboardEvent("keydown", { key: "ArrowRight" });
            document.dispatchEvent(event);

            expect(clickSpy).not.toHaveBeenCalled();
        });

        test("Enter and Space keys activate arrow buttons", () => {
            const block = createBlockMock();
            const activity = createMockActivity({
                protoBlockDict: { forward: block }
            });

            const hw = new HelpWidget(activity, false);
            hw.appendedBlockList = ["forward"];
            hw.index = 0;
            hw._blockHelp(block);

            const rightArrow = document.getElementById("right-arrow");
            const leftArrow = document.getElementById("left-arrow");

            const rightClickSpy = jest.spyOn(rightArrow, "click");
            const leftClickSpy = jest.spyOn(leftArrow, "click");

            const enterEvent = new KeyboardEvent("keydown", {
                key: "Enter",
                cancelable: true,
                bubbles: true
            });
            rightArrow.dispatchEvent(enterEvent);
            expect(rightClickSpy).toHaveBeenCalledTimes(1);
            expect(enterEvent.defaultPrevented).toBe(true);

            const spaceEvent = new KeyboardEvent("keydown", {
                key: " ",
                cancelable: true,
                bubbles: true
            });
            leftArrow.dispatchEvent(spaceEvent);
            expect(leftClickSpy).toHaveBeenCalledTimes(1);
            expect(spaceEvent.defaultPrevented).toBe(true);

            const otherKeyEvent = new KeyboardEvent("keydown", {
                key: "Tab",
                cancelable: true,
                bubbles: true
            });
            rightArrow.dispatchEvent(otherKeyEvent);
            expect(rightClickSpy).toHaveBeenCalledTimes(1);
            expect(otherKeyEvent.defaultPrevented).toBe(false);
        });

        test("aria-disabled reflects page boundaries during tour display", () => {
            const activity = createMockActivity();
            const hw = new HelpWidget(activity, false);
            jest.runAllTimers();

            const leftArrow = document.getElementById("left-arrow");
            const rightArrow = document.getElementById("right-arrow");

            // Page 0 (initial)
            hw._showPage(0);
            expect(leftArrow.getAttribute("aria-disabled")).toBe("true");
            expect(leftArrow.classList.contains("disabled")).toBe(true);
            expect(rightArrow.getAttribute("aria-disabled")).toBe("false");
            expect(rightArrow.classList.contains("disabled")).toBe(false);

            // Middle page
            hw._showPage(1);
            expect(leftArrow.getAttribute("aria-disabled")).toBe("false");
            expect(leftArrow.classList.contains("disabled")).toBe(false);
            expect(rightArrow.getAttribute("aria-disabled")).toBe("false");
            expect(rightArrow.classList.contains("disabled")).toBe(false);

            // Last page
            hw._showPage(HELPCONTENT.length - 1);
            expect(leftArrow.getAttribute("aria-disabled")).toBe("false");
            expect(leftArrow.classList.contains("disabled")).toBe(false);
            expect(rightArrow.getAttribute("aria-disabled")).toBe("true");
            expect(rightArrow.classList.contains("disabled")).toBe(true);
        });
    });
});

describe("block help artwork", () => {
    let hw;

    beforeEach(() => {
        hw = Object.create(HelpWidget.prototype);
    });

    afterEach(() => {
        window.localStorage.languagePreference = "en";
        delete window.localStorage.kanaPreference;
    });

    test.each([
        ["en", undefined, "documentation"],
        ["he", undefined, "documentation-he"],
        ["es", undefined, "documentation-es"],
        ["pt", undefined, "documentation-pt"],
        ["ja", undefined, "documentation-ja"],
        ["ja", "kana", "documentation-kana"]
    ])("language %s (kana: %s) uses the %s folder", (language, kana, folder) => {
        window.localStorage.languagePreference = language;
        if (kana !== undefined) window.localStorage.kanaPreference = kana;

        expect(hw._localizedHelpPath("documentation")).toBe(folder);
    });

    test.each([
        ["pt-BR", "documentation-pt"],
        ["es-ES", "documentation-es"],
        ["ja-JP", "documentation-ja"],
        ["es", "documentation-es"],
        ["en-US", "documentation"],
        ["", "documentation"]
    ])("with no saved language, browser locale %s uses the %s folder", (locale, folder) => {
        delete window.localStorage.languagePreference;
        const languageSpy = jest.spyOn(window.navigator, "language", "get").mockReturnValue(locale);

        expect(hw._localizedHelpPath("documentation")).toBe(folder);

        languageSpy.mockRestore();
    });
    test.each([
        ["pt-BR", "documentation-pt"],
        ["ja-JP", "documentation-ja"]
    ])("falls back to browser locale %s when storage is blocked", (locale, folder) => {
        const storageDescriptor = Object.getOwnPropertyDescriptor(window, "localStorage");

        const languageSpy = jest.spyOn(window.navigator, "language", "get").mockReturnValue(locale);

        try {
            Object.defineProperty(window, "localStorage", {
                configurable: true,
                get() {
                    throw new DOMException("Access denied", "SecurityError");
                }
            });

            expect(hw._localizedHelpPath("documentation")).toBe(folder);
        } finally {
            Object.defineProperty(window, "localStorage", storageDescriptor);
            languageSpy.mockRestore();
        }
    });
    test("falls back to Japanese artwork when kana preference access throws", () => {
        const storage = window.localStorage;
        storage.languagePreference = "ja";

        Object.defineProperty(storage, "kanaPreference", {
            configurable: true,
            get() {
                throw new DOMException("Access denied", "SecurityError");
            }
        });

        try {
            expect(hw._localizedHelpPath("documentation")).toBe("documentation-ja");
        } finally {
            delete storage.kanaPreference;
        }
    });
    test("loads the localized image first", () => {
        window.localStorage.languagePreference = "pt";

        const figure = hw._makeBlockImageFigure("documentation", "settimbre");
        const img = figure.querySelector("img.blockImage");

        expect(figure.classList.contains("blockImage-wrapper")).toBe(true);
        expect(img.getAttribute("src")).toBe("Docs/documentation-pt/settimbre_block.svg");
    });

    test("falls back to the default image when the localized one is missing", () => {
        window.localStorage.languagePreference = "pt";
        const parent = document.createElement("div");

        const figure = hw._makeBlockImageFigure("documentation", "settimbre");
        parent.append(figure);
        const img = figure.querySelector("img");
        img.onerror();

        expect(img.getAttribute("src")).toBe("Docs/documentation/settimbre_block.svg");
        expect(parent.contains(figure)).toBe(true);
    });

    test("removes the figure when no image exists in any folder", () => {
        window.localStorage.languagePreference = "pt";
        const parent = document.createElement("div");

        const figure = hw._makeBlockImageFigure("documentation", "noimage");
        parent.append(figure);
        const img = figure.querySelector("img");
        img.onerror();
        img.onerror();

        expect(parent.contains(figure)).toBe(false);
        expect(img.onerror).toBeNull();
    });

    test("removes the figure at once when the default image is missing", () => {
        const parent = document.createElement("div");

        const figure = hw._makeBlockImageFigure("documentation", "noimage");
        parent.append(figure);
        const img = figure.querySelector("img");

        expect(img.getAttribute("src")).toBe("Docs/documentation/noimage_block.svg");
        img.onerror();

        expect(parent.contains(figure)).toBe(false);
    });

    test("block help from the help pages uses the localized image too", () => {
        window.localStorage.languagePreference = "es";
        const block = {
            name: "pitch",
            staticLabels: ["pitch"],
            helpString: ["Pitch help", "documentation"],
            beginnerModeBlock: true,
            palette: { name: "pitch", palettes: { showPalette: jest.fn() } }
        };
        const activity = createMockActivity({ protoBlockDict: { pitch: block } });

        HelpWidget.showBlockHelp(activity, "pitch");
        jest.runAllTimers();

        const img = document.querySelector("#helpBodyDiv img.blockImage");
        expect(img.getAttribute("src")).toBe("Docs/documentation-es/pitch_block.svg");
    });
});

describe("block help image alt text", () => {
    test("uses the translated block label", () => {
        const hw = Object.create(HelpWidget.prototype);
        expect(hw._blockImageAlt({ staticLabels: ["set instrument"] }, "settimbre")).toBe(
            "set instrument"
        );
    });

    test("falls back to the block name when there is no label", () => {
        const hw = Object.create(HelpWidget.prototype);
        expect(hw._blockImageAlt({ staticLabels: [""] }, "heap")).toBe("heap");
        expect(hw._blockImageAlt({ staticLabels: [] }, "heap")).toBe("heap");
        expect(hw._blockImageAlt(undefined, "heap")).toBe("heap");
    });

    test("help for a block on the canvas sets the image alt", () => {
        const activity = createMockActivity({
            blockList: [
                {
                    name: "settimbre",
                    protoblock: {
                        staticLabels: ["set instrument"],
                        helpString: ["Set instrument help", "documentation"]
                    }
                }
            ]
        });
        activity.blocks.activeBlock = 0;

        new HelpWidget(activity, true);
        jest.runAllTimers();

        const img = document.querySelector("#helpBodyDiv img.blockImage");
        expect(img.getAttribute("src")).toBe("Docs/documentation/settimbre_block.svg");
        expect(img.alt).toBe("set instrument");
    });

    test("help opened for a named block sets the image alt", () => {
        const block = {
            name: "pitch",
            staticLabels: ["pitch"],
            helpString: ["Pitch help", "documentation"],
            beginnerModeBlock: true,
            palette: { name: "pitch", palettes: { showPalette: jest.fn() } }
        };
        const activity = createMockActivity({ protoBlockDict: { pitch: block } });

        HelpWidget.showBlockHelp(activity, "pitch");
        jest.runAllTimers();

        const img = document.querySelector("#helpBodyDiv img.blockImage");
        expect(img.alt).toBe("pitch");
    });
});

describe("Hebrew block help artwork", () => {
    afterEach(() => {
        localStorage.languagePreference = "en";
    });

    test("help for a block on the canvas uses documentation-he", () => {
        localStorage.languagePreference = "he";
        const activity = createMockActivity({
            blockList: [
                {
                    name: "repeat",
                    protoblock: {
                        staticLabels: ["repeat"],
                        helpString: ["Repeat help", "documentation"]
                    }
                }
            ]
        });
        activity.blocks.activeBlock = 0;

        new HelpWidget(activity, true);
        jest.runAllTimers();

        const img = document.querySelector("#helpBodyDiv img.blockImage");
        expect(img.getAttribute("src")).toBe("Docs/documentation-he/repeat_block.svg");
    });
});

describe("committed block help artwork", () => {
    const fs = require("fs");
    const path = require("path");
    const docsDir = path.join(__dirname, "..", "..", "..", "Docs");
    const folders = fs.readdirSync(docsDir).filter(dir => /^documentation(-|$)/.test(dir));

    test.each(folders)("every block image in %s is a complete, non-empty SVG", folder => {
        const broken = fs
            .readdirSync(path.join(docsDir, folder))
            .filter(file => file.endsWith("_block.svg"))
            .filter(file => {
                const svg = fs.readFileSync(path.join(docsDir, folder, file), "utf8");
                // A cut-off file never closes the <svg>, and an empty one
                // is saved with a zero width or height and nothing in it.
                return (
                    !svg.trimEnd().endsWith("</svg>") ||
                    /<svg[^>]*\s(?:width|height)="0(?:\.0+)?(?:px)?"/.test(svg)
                );
            });
        expect(broken).toEqual([]);
    });
});

describe("Take a tour element highlighting", () => {
    let originalHelpContent;

    beforeEach(() => {
        originalHelpContent = global.HELPCONTENT;
        global.HELPCONTENT = [
            ["Welcome to Music Blocks", "Welcome description", "images/welcome.svg"],
            ["Play", "Play project", "images/play.svg"],
            ["Save project", "Save project", "images/save.svg"],
            ["Run slowly", "Run slowly", "images/slow.svg"],
            ["Change theme", "Switch theme", "images/theme.svg"],
            ["Grid", "Toggle grid", "images/grid.svg"],
            ["Home", "Center blocks", "images/home.svg"],
            ["About", "About MB", "images/about.svg"]
        ];
    });

    afterEach(() => {
        global.HELPCONTENT = originalHelpContent;
    });

    function setupTourDOM() {
        const play = document.createElement("a");
        play.id = "play";
        const saveBeg = document.createElement("a");
        saveBeg.id = "saveButton";
        saveBeg.style.display = "none";
        const saveAdv = document.createElement("a");
        saveAdv.id = "saveButtonAdvanced";
        const toggleAuxBtn = document.createElement("a");
        toggleAuxBtn.id = "toggleAuxBtn";
        const auxToolbar = document.createElement("div");
        auxToolbar.id = "aux-toolbar";
        auxToolbar.style.display = "none";
        const runSlowly = document.createElement("a");
        runSlowly.id = "runSlowlyIcon";
        const themeSelect = document.createElement("a");
        themeSelect.id = "themeSelectIcon";
        auxToolbar.append(runSlowly, themeSelect);
        toggleAuxBtn.onclick = () => {
            auxToolbar.style.display = auxToolbar.style.display === "block" ? "none" : "block";
        };
        document.body.append(play, saveBeg, saveAdv, toggleAuxBtn, auxToolbar);
        return { play, saveBeg, saveAdv, toggleAuxBtn, auxToolbar, runSlowly, themeSelect };
    }

    test("highlights main toolbar control and clears on non-target slide and close", () => {
        const { play } = setupTourDOM();
        const activity = createMockActivity();
        const help = new HelpWidget(activity, false);
        jest.runAllTimers();

        help._showPage(1); // Play
        expect(play.classList.contains("help-tour-highlighted")).toBe(true);

        help._showPage(7); // About
        expect(play.classList.contains("help-tour-highlighted")).toBe(false);

        help._showPage(1);
        expect(play.classList.contains("help-tour-highlighted")).toBe(true);
        mockWidgetWindow.onclose();
        expect(play.classList.contains("help-tour-highlighted")).toBe(false);
    });

    test("picks the visible save button and resolves turtle/canvas controls", () => {
        const { saveBeg, saveAdv } = setupTourDOM();
        const gridBtn = document.createElement("div");
        const homeBtn = document.createElement("div");
        document.body.append(gridBtn, homeBtn);

        const activity = createMockActivity();
        activity.turtles = { gridButton: gridBtn };
        activity.homeButtonContainer = homeBtn;

        const help = new HelpWidget(activity, false);
        jest.runAllTimers();

        help._showPage(2); // Save project
        expect(saveBeg.classList.contains("help-tour-highlighted")).toBe(false);
        expect(saveAdv.classList.contains("help-tour-highlighted")).toBe(true);

        help._showPage(5); // Grid
        expect(saveAdv.classList.contains("help-tour-highlighted")).toBe(false);
        expect(gridBtn.classList.contains("help-tour-highlighted")).toBe(true);

        help._showPage(6); // Home
        expect(gridBtn.classList.contains("help-tour-highlighted")).toBe(false);
        expect(homeBtn.classList.contains("help-tour-highlighted")).toBe(true);
    });

    test("auto-expands collapsed aux-toolbar for aux slides and restores it on close", () => {
        const { toggleAuxBtn, auxToolbar, runSlowly, themeSelect } = setupTourDOM();
        const originalOnClick = toggleAuxBtn.onclick;
        toggleAuxBtn.onclick = () => {
            originalOnClick();
            toggleAuxBtn.classList.add("toolbar-btn-focused");
        };
        const activity = createMockActivity();
        const help = new HelpWidget(activity, false);
        jest.runAllTimers();

        const rightArrow = document.getElementById("right-arrow");
        rightArrow.focus();

        help._showPage(3); // Run slowly (inside aux-toolbar)
        expect(auxToolbar.style.display).toBe("block");
        expect(runSlowly.classList.contains("help-tour-highlighted")).toBe(true);
        expect(toggleAuxBtn.classList.contains("toolbar-btn-focused")).toBe(false);
        expect(document.activeElement).toBe(rightArrow);

        help._showPage(4); // Change theme (adjacent aux-toolbar slide)
        expect(auxToolbar.style.display).toBe("block");
        expect(runSlowly.classList.contains("help-tour-highlighted")).toBe(false);
        expect(themeSelect.classList.contains("help-tour-highlighted")).toBe(true);

        help._showPage(1); // Play (outside aux-toolbar)
        expect(auxToolbar.style.display).toBe("none");
        expect(themeSelect.classList.contains("help-tour-highlighted")).toBe(false);
        expect(toggleAuxBtn.classList.contains("toolbar-btn-focused")).toBe(false);

        help._showPage(3);
        expect(auxToolbar.style.display).toBe("block");
        mockWidgetWindow.onclose();
        expect(auxToolbar.style.display).toBe("none");
        expect(runSlowly.classList.contains("help-tour-highlighted")).toBe(false);
    });

    test("preserves aux-toolbar if user opened it before starting the tour", () => {
        const { auxToolbar, runSlowly } = setupTourDOM();
        auxToolbar.style.display = "block";
        const activity = createMockActivity();
        const help = new HelpWidget(activity, false);
        jest.runAllTimers();

        help._showPage(3);
        expect(runSlowly.classList.contains("help-tour-highlighted")).toBe(true);

        mockWidgetWindow.onclose();
        expect(auxToolbar.style.display).toBe("block");
        expect(runSlowly.classList.contains("help-tour-highlighted")).toBe(false);
    });

    test("clears tour highlight when transitioning to block list", () => {
        const { play } = setupTourDOM();
        const activity = createMockActivity();
        const help = new HelpWidget(activity, false);
        jest.runAllTimers();

        help._showPage(1);
        expect(play.classList.contains("help-tour-highlighted")).toBe(true);

        help._prepareBlockList();
        expect(play.classList.contains("help-tour-highlighted")).toBe(false);
    });

    test("handles missing Save candidates and missing toggleAuxBtn safely", () => {
        const { play, saveBeg, saveAdv, toggleAuxBtn, auxToolbar } = setupTourDOM();
        saveBeg.remove();
        saveAdv.remove();
        toggleAuxBtn.remove();

        const activity = createMockActivity();
        const help = new HelpWidget(activity, false);
        jest.runAllTimers();

        help._showPage(1); // Play highlighted
        expect(play.classList.contains("help-tour-highlighted")).toBe(true);

        help._showPage(2); // Save missing -> previous highlight cleared
        expect(play.classList.contains("help-tour-highlighted")).toBe(false);

        help._showPage(3); // Aux slide with no toggleAuxBtn -> auxToolbar stays hidden
        expect(auxToolbar.style.display).toBe("none");
    });

    test("relinquishes aux-toolbar ownership on manual toggle or open pitch preview", () => {
        const { toggleAuxBtn, auxToolbar } = setupTourDOM();
        const chooseKeyDiv = document.createElement("div");
        chooseKeyDiv.id = "chooseKeyDiv";
        chooseKeyDiv.style.display = "none";
        document.body.appendChild(chooseKeyDiv);

        const activity = createMockActivity();
        const help = new HelpWidget(activity, false);
        jest.runAllTimers();

        // Manual close and reopen transfers ownership back to user
        help._showPage(3); // opens auxToolbar
        expect(auxToolbar.style.display).toBe("block");
        toggleAuxBtn.click(); // user closes
        toggleAuxBtn.click(); // user reopens
        mockWidgetWindow.onclose();
        expect(auxToolbar.style.display).toBe("block");

        // Re-test Set Pitch Preview open: closing Help keeps auxToolbar and panel intact
        auxToolbar.style.display = "none";
        const help2 = new HelpWidget(activity, false);
        jest.runAllTimers();
        help2._showPage(3);
        expect(auxToolbar.style.display).toBe("block");
        chooseKeyDiv.style.display = "block";
        mockWidgetWindow.onclose();
        expect(auxToolbar.style.display).toBe("block");
    });

    test("disambiguates Save from Record when translations collide", () => {
        const originalTranslate = global._;
        global._ = str => (str === "Record" || str === "Save" ? "Enregistrer" : str);
        try {
            const { saveAdv } = setupTourDOM();
            const recordBtn = document.createElement("a");
            recordBtn.id = "record";
            document.body.appendChild(recordBtn);

            global.HELPCONTENT = [
                ["Welcome to Music Blocks", "Welcome", "images/welcome.svg"],
                ["Enregistrer", "Record your project as video.", "images/rec.svg"],
                ["Enregistrer", "Save project: Save your project to a file.", "images/save.svg"]
            ];

            const activity = createMockActivity();
            const help = new HelpWidget(activity, false);
            jest.runAllTimers();

            help._showPage(1);
            expect(recordBtn.classList.contains("help-tour-highlighted")).toBe(true);
            expect(saveAdv.classList.contains("help-tour-highlighted")).toBe(false);

            help._showPage(2);
            expect(recordBtn.classList.contains("help-tour-highlighted")).toBe(false);
            expect(saveAdv.classList.contains("help-tour-highlighted")).toBe(true);
        } finally {
            global._ = originalTranslate;
        }
    });

    test("clears previous owner highlight and aux state when shared help window is reused", () => {
        const { auxToolbar, runSlowly } = setupTourDOM();
        const activity = createMockActivity();

        const firstHelp = new HelpWidget(activity, false);
        jest.runAllTimers();
        firstHelp._showPage(3); // Run slowly -> highlights #runSlowlyIcon and opens auxToolbar
        expect(runSlowly.classList.contains("help-tour-highlighted")).toBe(true);
        expect(auxToolbar.style.display).toBe("block");

        // Reusing the shared "help" window via a new HelpWidget should release firstHelp's highlight,
        // aux state, and document keydown listener
        HelpWidget.showCard(activity, { title: "Card", description: "Details", singlePage: true });
        jest.runAllTimers();

        expect(firstHelp.isOpen).toBe(false);
        expect(runSlowly.classList.contains("help-tour-highlighted")).toBe(false);
        expect(auxToolbar.style.display).toBe("none");

        document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
        expect(document.querySelector(".help-tour-highlighted")).toBeNull();
        expect(auxToolbar.style.display).toBe("none");

        mockWidgetWindow.onclose();
        expect(document.querySelector(".help-tour-highlighted")).toBeNull();
        expect(auxToolbar.style.display).toBe("none");
    });

    test("skips stylesheet-hidden candidates and returns null when all are hidden", () => {
        const { saveBeg, saveAdv } = setupTourDOM();
        saveBeg.style.display = "";
        saveAdv.style.display = "";

        const computedSpy = jest.spyOn(window, "getComputedStyle").mockImplementation(el => {
            if (el === saveBeg) return { display: "none", visibility: "visible" };
            if (el === saveAdv) return { display: "block", visibility: "hidden" };
            return { display: "block", visibility: "visible" };
        });

        try {
            const activity = createMockActivity();
            const help = new HelpWidget(activity, false);
            jest.runAllTimers();

            help._showPage(2); // Save project -> both hidden by computed style
            expect(saveBeg.classList.contains("help-tour-highlighted")).toBe(false);
            expect(saveAdv.classList.contains("help-tour-highlighted")).toBe(false);
            expect(help._pickVisibleElement(saveBeg, saveAdv)).toBeNull();
        } finally {
            computedSpy.mockRestore();
        }
    });

    test("announces slide count, title, and highlight state to screen readers", () => {
        setupTourDOM();
        const activity = createMockActivity();
        const help = new HelpWidget(activity, false);
        jest.runAllTimers();
        global.announceToScreenReader.mockClear();

        help._showPage(1); // Play (2/8)
        expect(global.announceToScreenReader).toHaveBeenCalledWith("2/8: Play, highlighted", {
            interrupt: true,
            source: "help-tour"
        });

        global.announceToScreenReader.mockClear();
        help._showPage(7); // About (8/8, no target)
        expect(global.announceToScreenReader).toHaveBeenCalledWith("8/8: About", {
            interrupt: true,
            source: "help-tour"
        });
    });

    test("renders a slide quick-jump selector that navigates and updates highlight", () => {
        const { play, auxToolbar, runSlowly } = setupTourDOM();
        const activity = createMockActivity();
        const help = new HelpWidget(activity, false);
        jest.runAllTimers();

        help._showPage(1); // Play
        const select = document.getElementById("helpTourJump");
        expect(select).not.toBeNull();
        expect(select.getAttribute("aria-label")).toBe("Jump to tour slide");
        expect(select.options).toHaveLength(global.HELPCONTENT.length);
        expect(select.value).toBe("1");
        expect(play.classList.contains("help-tour-highlighted")).toBe(true);

        // Jump straight to "Run slowly" (index 3) while keeping keyboard focus on the selector
        select.focus();
        select.value = "3";
        select.dispatchEvent(new Event("change"));

        const updatedSelect = document.getElementById("helpTourJump");
        expect(play.classList.contains("help-tour-highlighted")).toBe(false);
        expect(auxToolbar.style.display).toBe("block");
        expect(runSlowly.classList.contains("help-tour-highlighted")).toBe(true);
        expect(updatedSelect.value).toBe("3");
        expect(document.activeElement).toBe(updatedSelect);
        expect(mockWidgetWindow.updateTitle).toHaveBeenLastCalledWith("Run slowly");
    });

    test("rebinds Previous arrow when jumping to terminal Congratulations slide", () => {
        setupTourDOM();
        global.HELPCONTENT = [
            ["Welcome to Music Blocks", "Welcome", "images/welcome.svg"],
            ["Play", "Play project", "images/play.svg"],
            ["About", "About MB", "images/about.svg"],
            ["Congratulations.", "Done!", "images/congrats.svg"]
        ];
        const activity = createMockActivity();
        const help = new HelpWidget(activity, false);
        jest.runAllTimers();

        help._showPage(0); // Welcome
        const select = document.getElementById("helpTourJump");
        select.value = "3"; // Jump to Congratulations.
        select.dispatchEvent(new Event("change"));

        document.getElementById("left-arrow").click();
        expect(document.getElementById("helpTourJump").value).toBe("2");
        expect(mockWidgetWindow.updateTitle).toHaveBeenLastCalledWith("About");
    });

    test("rejects a candidate inside a hidden ancestor container", () => {
        const wrapper = document.createElement("div");
        wrapper.style.display = "none";
        const hiddenSave = document.createElement("a");
        hiddenSave.id = "saveButton";
        wrapper.appendChild(hiddenSave);
        document.body.appendChild(wrapper);

        const activity = createMockActivity();
        const help = new HelpWidget(activity, false);
        jest.runAllTimers();

        expect(help._isElementVisible(hiddenSave)).toBe(false);
        expect(help._pickVisibleElement(hiddenSave)).toBeNull();
    });

    test("skips hidden direct-ID targets without highlighting or expanding aux-toolbar", () => {
        const { play, auxToolbar, runSlowly } = setupTourDOM();
        play.style.display = "none";
        runSlowly.style.display = "none";

        const activity = createMockActivity();
        const help = new HelpWidget(activity, false);
        jest.runAllTimers();
        global.announceToScreenReader.mockClear();

        help._showPage(1); // Play (hidden)
        expect(play.classList.contains("help-tour-highlighted")).toBe(false);
        expect(global.announceToScreenReader).toHaveBeenCalledWith("2/8: Play", {
            interrupt: true,
            source: "help-tour"
        });

        help._showPage(3); // Run slowly (hidden inside collapsed aux-toolbar)
        expect(runSlowly.classList.contains("help-tour-highlighted")).toBe(false);
        expect(auxToolbar.style.display).toBe("none");
    });
});

describe("tour card and arrow stylesheet layout (#5083)", () => {
    const fs = require("fs");
    const path = require("path");
    const cssPath = path.join(__dirname, "..", "..", "..", "css", "activities.css");
    const rawCss = fs.readFileSync(cssPath, "utf8");
    const css = rawCss.replace(/\/\*[\s\S]*?\*\//g, "");

    const getMatches = (pattern, source = css) => [...source.matchAll(pattern)];

    const getMediaBlocks = (mediaHeaderPattern, source = css) => {
        const blocks = [];
        let match;
        const re = new RegExp(mediaHeaderPattern.source, "g");
        while ((match = re.exec(source)) !== null) {
            const openIdx = source.indexOf("{", match.index);
            if (openIdx === -1) break;
            let depth = 1;
            let i = openIdx + 1;
            while (i < source.length && depth > 0) {
                if (source[i] === "{") depth++;
                else if (source[i] === "}") depth--;
                i++;
            }
            blocks.push(source.slice(openIdx + 1, i - 1));
            re.lastIndex = i;
        }
        return blocks;
    };

    const stripMediaBlocks = (source = css) => {
        let out = "";
        let cursor = 0;
        let match;
        const re = /@media\b[^{]*\{/g;
        while ((match = re.exec(source)) !== null) {
            out += source.slice(cursor, match.index);
            const openIdx = source.indexOf("{", match.index);
            let depth = 1;
            let i = openIdx + 1;
            while (i < source.length && depth > 0) {
                if (source[i] === "{") depth++;
                else if (source[i] === "}") depth--;
                i++;
            }
            cursor = i;
            re.lastIndex = i;
        }
        return out + source.slice(cursor);
    };

    const getCssProperty = (declBlock, propName) => {
        let value = null;
        for (const rawDecl of declBlock.split(";")) {
            const trimmed = rawDecl.trim();
            if (!trimmed) continue;
            const colonIdx = trimmed.indexOf(":");
            if (colonIdx === -1) continue;
            const name = trimmed.slice(0, colonIdx).trim().toLowerCase();
            if (name === propName) {
                value = trimmed
                    .slice(colonIdx + 1)
                    .replace(/\s+/g, " ")
                    .trim();
            }
        }
        return value;
    };

    const getArrowOffset = (source, arrowId, prop) => {
        const decls = getMatches(
            new RegExp(`(?:^|[}\\s])#${arrowId}\\s*\\{([^}]*)\\}`, "gm"),
            source
        ).map(m => m[1]);
        let value = null;
        for (const decl of decls) {
            const propValue = getCssProperty(decl, prop);
            if (propValue !== null) {
                value = propValue;
            }
        }
        return value;
    };

    const getSelectorDecls = (selectorPattern, source) =>
        getMatches(selectorPattern, source)
            .map(m => m[1])
            .join(";\n");

    const baseCss = stripMediaBlocks(css);
    const media600Css = getMediaBlocks(/@media[^{]*max-width\s*:\s*600px[^{]*\{/).join("\n");
    const media320Css = getMediaBlocks(/@media[^{]*max-width\s*:\s*320px[^{]*\{/).join("\n");

    test("keeps #left-arrow and #right-arrow horizontally symmetric across desktop and mobile", () => {
        // Check each breakpoint separately so an asymmetric desktop or 600px rule cannot hide behind 320px
        const scopes = [
            { name: "base", source: baseCss },
            { name: "max-width: 600px", source: media600Css },
            { name: "max-width: 320px", source: media320Css }
        ];
        for (const scope of scopes) {
            const leftOffset = getArrowOffset(scope.source, "left-arrow", "left");
            const rightOffset = getArrowOffset(scope.source, "right-arrow", "right");
            expect({ scope: scope.name, leftOffset }).not.toEqual({
                scope: scope.name,
                leftOffset: null
            });
            expect({ scope: scope.name, rightOffset }).not.toEqual({
                scope: scope.name,
                rightOffset: null
            });
            expect({ scope: scope.name, offset: leftOffset }).toEqual({
                scope: scope.name,
                offset: rightOffset
            });
        }

        // Any other @media blocks defining either offset must stay symmetric as well
        for (const block of getMediaBlocks(/@media\b[^{]*\{/)) {
            const leftOffset = getArrowOffset(block, "left-arrow", "left");
            const rightOffset = getArrowOffset(block, "right-arrow", "right");
            if (leftOffset !== null || rightOffset !== null) {
                expect(leftOffset).toBe(rightOffset);
            }
        }

        // No asymmetric right: 25px override colliding with card borders on narrow tablets
        const allRightDecls = getMatches(/(?:^|[}\s])#right-arrow\s*\{([^}]*)\}/gm).map(m => m[1]);
        expect(allRightDecls.length).toBeGreaterThan(0);
        for (const decl of allRightDecls) {
            expect(decl).not.toMatch(/\bright\s*:\s*25px/);
        }
    });

    test("does not leave dead @media (max-width: 390px) rule that un-centers navigation arrows", () => {
        const media390Blocks = getMediaBlocks(/@media[^{]*max-width\s*:\s*390px[^{]*\{/);
        for (const block of media390Blocks) {
            expect(block).not.toMatch(/#(?:left|right)-arrow\b/);
        }
    });

    test("stabilizes #helpScrollWrapper scrollbar gutters on both edges so cards stay centered", () => {
        const scrollWrapperRules = getMatches(/#helpScrollWrapper\s*\{([^}]*)\}/g, baseCss).map(
            m => m[1]
        );
        expect(scrollWrapperRules.length).toBeGreaterThan(0);
        expect(
            scrollWrapperRules.some(r => /scrollbar-gutter\s*:\s*stable\s+both-edges/.test(r))
        ).toBe(true);
    });

    test("removes broken mobile #helpDiv override and preserves vertical #helpBodyDiv padding", () => {
        // #helpDiv was replaced by .help-widget-frame / .help-widget-panel and padding: 0 10px
        // stripped top/bottom card padding on <=600px viewports.
        const media600Blocks = getMediaBlocks(/@media[^{]*max-width\s*:\s*600px[^{]*\{/);
        expect(media600Blocks.length).toBeGreaterThan(0);

        let mobileHelpBodyDecl = null;
        for (const block of media600Blocks) {
            expect(block).not.toMatch(/#helpDiv\b/);
            const match = block.match(/#helpBodyDiv\s*\{([^}]*)\}/);
            if (match) {
                mobileHelpBodyDecl = match[1];
            }
        }

        expect(css).not.toMatch(/#helpBodyDiv\s*\{[^}]*\bpadding\s*:\s*0\s+10px\b/);
        expect(mobileHelpBodyDecl).not.toBeNull();
        expect(mobileHelpBodyDecl).toMatch(/\bpadding\s*:\s*1\.\d+rem\s+1\.\d+rem/);
    });

    test("fills fullscreen mobile modal height without clipping tall tour cards", () => {
        const baseHelpBodyDecls = getSelectorDecls(
            /(?:^|[}\s])#helpBodyDiv\s*\{([^}]*)\}/gm,
            baseCss
        );
        expect(getCssProperty(baseHelpBodyDecls, "flex-shrink")).toBe("0");

        // 600px breakpoint must enforce definite frame bounds, remove 70vh cap with viewport fallback, and center #helpBodyDiv
        const frame600Decls = getSelectorDecls(
            /(?:^|[}\s])#floatingWindows\s*>\s*\.windowFrame\.help-widget-frame\s*\{([^}]*)\}/gm,
            media600Css
        );
        expect(getCssProperty(frame600Decls, "min-width")).toMatch(/^0\s*!important$/);
        expect(getCssProperty(frame600Decls, "min-height")).toMatch(/^0\s*!important$/);
        expect(getCssProperty(frame600Decls, "max-width")).toMatch(/^100vw\s*!important$/);

        const playOnlyTopDecls = getSelectorDecls(
            /body\.play-only\s+#floatingWindows\s*>\s*\.windowFrame\.help-widget-frame\s*\{([^}]*)\}/g,
            media600Css
        );
        expect(getCssProperty(playOnlyTopDecls, "top")).toMatch(
            /^max\(0px,\s*calc\(var\(--help-toolbar-bottom,\s*64px\)\s*-\s*64px\)\)\s*!important$/
        );

        const playOnlyFallbackMatch = media600Css.match(
            /body\.play-only\s+#floatingWindows\s*>\s*\.windowFrame\.help-widget-frame:where\(([\s\S]*?)\)\s*\{([^}]*)\}/
        );
        expect(playOnlyFallbackMatch).not.toBeNull();
        expect(playOnlyFallbackMatch[1]).toMatch(/\.wfWinBody\[style\*="display:\s*none"\]/);
        expect(getCssProperty(playOnlyFallbackMatch[2], "height")).toMatch(
            /^calc\(100vh\s*-\s*var\(--help-toolbar-bottom,\s*64px\)\)\s*!important$/
        );
        expect(getCssProperty(playOnlyFallbackMatch[2], "max-height")).toMatch(
            /^calc\(100vh\s*-\s*var\(--help-toolbar-bottom,\s*64px\)\)\s*!important$/
        );

        const frameFallbackMatch = media600Css.match(
            /\.windowFrame\.help-widget-frame:where\(([\s\S]*?)\)\s*\{([^}]*)\}/
        );
        expect(frameFallbackMatch).not.toBeNull();
        expect(frameFallbackMatch[1]).toMatch(/\.wfWinBody\[style\*="display:\s*none"\]/);
        expect(getCssProperty(frameFallbackMatch[2], "width")).toMatch(/^100vw\s*!important$/);
        expect(getCssProperty(frameFallbackMatch[2], "height")).toMatch(
            /^calc\(100vh\s*-\s*var\(--help-toolbar-bottom,\s*64px\)\)\s*!important$/
        );
        expect(getCssProperty(frameFallbackMatch[2], "max-height")).toMatch(
            /^calc\(100vh\s*-\s*var\(--help-toolbar-bottom,\s*64px\)\)\s*!important$/
        );

        const body600Decls = getSelectorDecls(
            /#floatingWindows\s*>\s*\.windowFrame\.help-widget-frame\s*>\s*\.wfWinBody\s*\{([^}]*)\}/g,
            media600Css
        );
        expect(getCssProperty(body600Decls, "height")).toMatch(/^calc\(100%\s*-\s*56px\)$/);
        expect(getCssProperty(body600Decls, "max-height")).toMatch(
            /^calc\(100vh\s*-\s*var\(--help-toolbar-bottom,\s*64px\)\s*-\s*56px\)$/
        );
        expect(getCssProperty(body600Decls, "min-height")).toBe("0");

        const widget600Decls = getSelectorDecls(
            /\.wfbWidget\.help-widget-body\s*\{([^}]*)\}/g,
            media600Css
        );
        expect(getCssProperty(widget600Decls, "max-height")).toMatch(
            /^calc\(100vh\s*-\s*var\(--help-toolbar-bottom,\s*64px\)\s*-\s*56px\)\s*!important$/
        );
        expect(getCssProperty(widget600Decls, "display")).toBe("flex");
        expect(getCssProperty(widget600Decls, "flex-direction")).toBe("column");
        expect(getCssProperty(widget600Decls, "min-height")).toBe("0");

        const scroll600Decls = getSelectorDecls(
            /(?:^|[}\s])#helpScrollWrapper\s*\{([^}]*)\}/gm,
            media600Css
        );
        expect(getCssProperty(scroll600Decls, "max-height")).toMatch(
            /^calc\(100vh\s*-\s*var\(--help-toolbar-bottom,\s*64px\)\s*-\s*56px\)$/
        );
        expect(getCssProperty(scroll600Decls, "flex")).toMatch(/^1\s+1\s+auto$/);
        expect(getCssProperty(scroll600Decls, "min-height")).toBe("0");

        const helpBody600Decls = getSelectorDecls(
            /(?:^|[}\s])#helpBodyDiv\s*\{([^}]*)\}/gm,
            media600Css
        );
        expect(getCssProperty(helpBody600Decls, "margin")).toBe("auto");

        // 320px breakpoint has a 48px title bar, so body/widget/scroll heights update in that scope
        const body320Decls = getSelectorDecls(
            /#floatingWindows\s*>\s*\.windowFrame\.help-widget-frame\s*>\s*\.wfWinBody\s*\{([^}]*)\}/g,
            media320Css
        );
        expect(getCssProperty(body320Decls, "height")).toMatch(/^calc\(100%\s*-\s*48px\)$/);
        expect(getCssProperty(body320Decls, "max-height")).toMatch(
            /^calc\(100vh\s*-\s*var\(--help-toolbar-bottom,\s*64px\)\s*-\s*48px\)$/
        );

        const widget320Decls = getSelectorDecls(
            /\.wfbWidget\.help-widget-body\s*\{([^}]*)\}/g,
            media320Css
        );
        expect(getCssProperty(widget320Decls, "max-height")).toMatch(
            /^calc\(100vh\s*-\s*var\(--help-toolbar-bottom,\s*64px\)\s*-\s*48px\)\s*!important$/
        );

        const scroll320Decls = getSelectorDecls(
            /(?:^|[}\s])#helpScrollWrapper\s*\{([^}]*)\}/gm,
            media320Css
        );
        expect(getCssProperty(scroll320Decls, "max-height")).toMatch(
            /^calc\(100vh\s*-\s*var\(--help-toolbar-bottom,\s*64px\)\s*-\s*48px\)$/
        );
    });
});

describe("mobile help frame toolbar bounds synchronization (#5083)", () => {
    let originalInnerWidth;

    beforeEach(() => {
        originalInnerWidth = window.innerWidth;
    });

    afterEach(() => {
        window.innerWidth = originalInnerWidth;
    });

    test("aligns frame top and --help-toolbar-bottom with _getToolbarBottom on mobile", () => {
        window.innerWidth = 375;
        let toolbarBottom = 64;
        window.widgetWindows._getToolbarBottom = jest.fn(() => toolbarBottom);

        const activity = createMockActivity();
        const hw = new HelpWidget(activity, false);
        const frame = mockWidgetWindow.getWidgetFrame();

        expect(frame.style.getPropertyValue("--help-toolbar-bottom")).toBe("64px");
        expect(frame.style.top).toBe("64px");

        // Simulates delayed sendToCenter() overwriting inline top from desktop cache or fallback
        mockWidgetWindow.sendToCenter.mockImplementation(() => {
            frame.style.top = "140px";
        });
        jest.runAllTimers();
        expect(frame.style.top).toBe("64px");

        // Opening the auxiliary toolbar changes toolbar bottom and triggers widgetWindow.onresize
        toolbarBottom = 112;
        mockWidgetWindow.onresize();
        expect(frame.style.getPropertyValue("--help-toolbar-bottom")).toBe("112px");
        expect(frame.style.top).toBe("112px");

        // Resizing above 600px clears the mobile custom property and restores desktop minWidth/centering once
        frame.style.minWidth = "0px";
        mockWidgetWindow.sendToCenter.mockClear();
        window.innerWidth = 1024;
        mockWidgetWindow.onresize();
        expect(frame.style.getPropertyValue("--help-toolbar-bottom")).toBe("");
        expect(frame.style.minWidth).toBe("470px");
        expect(mockWidgetWindow.sendToCenter).toHaveBeenCalledTimes(1);

        // Subsequent desktop-to-desktop resizes do not forcibly re-center user-positioned dialogs
        mockWidgetWindow.sendToCenter.mockClear();
        window.innerWidth = 1280;
        mockWidgetWindow.onresize();
        expect(mockWidgetWindow.sendToCenter).not.toHaveBeenCalled();
    });

    test("centers with viewport bounds via setPosition when returning from mobile to desktop with measured layout", () => {
        const originalInnerHeight = window.innerHeight;
        window.innerWidth = 375;
        window.innerHeight = 667;

        const activity = createMockActivity();
        new HelpWidget(activity, false);
        const frame = mockWidgetWindow.getWidgetFrame();
        frame.style.minWidth = "0px";
        frame.getBoundingClientRect = jest.fn(() => ({ width: 470, height: 500 }));
        mockWidgetWindow.setPosition = jest.fn();

        window.innerWidth = 1280;
        window.innerHeight = 800;
        mockWidgetWindow.onresize();

        expect(frame.style.minWidth).toBe("470px");
        expect(mockWidgetWindow.setPosition).toHaveBeenCalledWith(405, 182);
        expect(mockWidgetWindow.sendToCenter).not.toHaveBeenCalled();

        window.innerHeight = originalInnerHeight;
    });

    test("falls back to 64px when _getToolbarBottom is missing or invalid and guards closed/missing frames", () => {
        window.innerWidth = 390;
        const activity = createMockActivity();
        const hw = new HelpWidget(activity, false);
        const frame = mockWidgetWindow.getWidgetFrame();

        expect(frame.style.getPropertyValue("--help-toolbar-bottom")).toBe("64px");
        expect(frame.style.top).toBe("64px");

        window.widgetWindows._getToolbarBottom = () => -10;
        mockWidgetWindow.onresize();
        expect(frame.style.getPropertyValue("--help-toolbar-bottom")).toBe("64px");

        // Closing detaches onresize and stops subsequent sync mutations
        mockWidgetWindow.onclose();
        expect(mockWidgetWindow.onresize).toBeNull();
        frame.style.top = "200px";
        hw._syncMobileFrameBounds();
        expect(frame.style.top).toBe("200px");

        hw.isOpen = true;
        mockWidgetWindow.getWidgetFrame.mockReturnValueOnce(null);
        expect(() => hw._syncMobileFrameBounds()).not.toThrow();
    });

    test("reattaches mobile resize sync when opening block help and returning to tour", () => {
        window.innerWidth = 360;
        window.widgetWindows._getToolbarBottom = jest.fn(() => 96);

        const block = {
            name: "pitch",
            staticLabels: ["pitch"],
            helpString: ["Pitch help"],
            beginnerModeBlock: true,
            palette: { name: "pitch", palettes: { showPalette: jest.fn() } }
        };
        const activity = createMockActivity({ protoBlockDict: { pitch: block } });
        const hw = new HelpWidget(activity, false);
        const frame = mockWidgetWindow.getWidgetFrame();

        hw.appendedBlockList = ["pitch"];
        hw.index = 0;
        mockWidgetWindow.onresize = null;
        hw._blockHelp(block);

        expect(typeof mockWidgetWindow.onresize).toBe("function");
        expect(frame.style.getPropertyValue("--help-toolbar-bottom")).toBe("96px");
        expect(frame.style.top).toBe("96px");

        mockWidgetWindow.onresize = null;
        document.getElementById("left-arrow").onclick();
        expect(typeof mockWidgetWindow.onresize).toBe("function");
        expect(frame.style.getPropertyValue("--help-toolbar-bottom")).toBe("96px");
    });
});
