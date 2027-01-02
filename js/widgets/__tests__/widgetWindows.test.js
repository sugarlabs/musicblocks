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

const fs = require("fs");
const path = require("path");

// Set up globals required by widgetWindows.js before importing
global._ = str => str;
global.makeKeyboardAccessible = require("../../utils/dom-helpers").makeKeyboardAccessible;
global.docById = jest.fn(id => document.getElementById(id));
global.requestAnimationFrame = jest.fn(cb => cb());

// Set up the DOM before loading the module
const floatingWindows = document.createElement("div");
floatingWindows.id = "floatingWindows";
document.body.appendChild(floatingWindows);

const nav = document.createElement("nav");
document.body.appendChild(nav);

const canvas = document.createElement("canvas");
canvas.id = "myCanvas";
document.body.appendChild(canvas);

Object.defineProperty(window, "localStorage", {
    writable: true,
    value: (() => {
        const store = { languagePreference: "en" };
        return {
            get languagePreference() {
                return store.languagePreference;
            },
            set languagePreference(v) {
                store.languagePreference = v;
            },
            getItem(key) {
                return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
            },
            setItem(key, value) {
                store[key] = String(value);
            },
            removeItem(key) {
                delete store[key];
            },
            clear() {
                for (const k of Object.keys(store)) delete store[k];
            }
        };
    })()
});

// Load the module — this sets up window.widgetWindows and WidgetWindow class
require("../widgetWindows.js");

// Keep a reference to the factory functions set up by the module
const { windowFor, isOpen, hideAllWindows, showWindows, clear: clearWindow } = window.widgetWindows;

// Counter for unique keys
let keyCounter = 0;

/**
 * Creates a new WidgetWindow instance for testing using windowFor.
 * Each call uses a unique key to get a fresh window.
 * @param {string} title - Window title.
 * @param {boolean} fullscreen - Enable fullscreen.
 * @returns {Object} The WidgetWindow instance.
 */
function createTestWindow(title = "Test Title", fullscreen = true) {
    keyCounter++;
    const widget = { blockNo: keyCounter };
    // We need to clear any previously opened window with this key
    window.widgetWindows.openWindows[keyCounter] = undefined;
    const win = windowFor(widget, title, undefined, fullscreen);
    return win;
}

function createToolbarLayout(auxDisplay = "none") {
    const toolbars = document.createElement("div");
    toolbars.id = "toolbars";

    const mainToolbar = document.createElement("div");
    mainToolbar.className = "main-nav-container";
    mainToolbar.getBoundingClientRect = () => ({
        top: 0,
        bottom: 64,
        height: 64
    });

    const auxToolbar = document.createElement("div");
    auxToolbar.id = "aux-toolbar";
    auxToolbar.style.display = auxDisplay;
    auxToolbar.getBoundingClientRect = () => ({
        top: 64,
        bottom: 128,
        height: 64
    });

    toolbars.append(mainToolbar, auxToolbar);
    document.body.appendChild(toolbars);

    return { toolbars, auxToolbar };
}

beforeEach(() => {
    if (window.widgetWindows._boundHandleGlobalKeyDown) {
        document.removeEventListener(
            "keydown",
            window.widgetWindows._boundHandleGlobalKeyDown,
            true
        );
        document.removeEventListener(
            "mouseup",
            window.widgetWindows._boundHandleGlobalMouseUp,
            true
        );
        document.removeEventListener(
            "mousemove",
            window.widgetWindows._boundHandleGlobalMouseMove,
            true
        );
        document.removeEventListener(
            "mousedown",
            window.widgetWindows._boundHandleGlobalMouseDown,
            true
        );
        window.removeEventListener("resize", window.widgetWindows._boundHandleResize);
    }
    // Clear the floatingWindows container but keep it in DOM
    floatingWindows.innerHTML = "";
    // Reset open windows tracking but preserve functions
    const savedFunctions = {
        windowFor: window.widgetWindows.windowFor,
        isOpen: window.widgetWindows.isOpen,
        hideAllWindows: window.widgetWindows.hideAllWindows,
        showWindows: window.widgetWindows.showWindows,
        clear: window.widgetWindows.clear,
        hideWindow: window.widgetWindows.hideWindow
    };
    window.widgetWindows.openWindows = {};
    window.widgetWindows._posCache = {};
    window.widgetWindows._maximizedCache = {};
    window.widgetWindows._globalListenersInitialized = false;
    window.widgetWindows.draggingWindow = null;
    // Restore functions
    Object.assign(window.widgetWindows, savedFunctions);
});

describe("widgetWindows", () => {
    describe("WidgetWindow constructor (via windowFor)", () => {
        test("creates a window with _visible set to true", () => {
            const win = createTestWindow();

            expect(win._visible).toBe(true);
        });

        test("creates a window with _maximized set to false", () => {
            const win = createTestWindow();

            expect(win._maximized).toBe(false);
        });

        test("creates a window with _rolled set to false", () => {
            const win = createTestWindow();

            expect(win._rolled).toBe(false);
        });

        test("creates a window with _buttons as empty array", () => {
            const win = createTestWindow();

            expect(win._buttons).toEqual([]);
        });

        test("creates _frame element with windowFrame class", () => {
            const win = createTestWindow();

            expect(win._frame).toBeDefined();
            expect(win._frame.className).toBe("windowFrame");
        });

        test("creates _body element with wfWinBody class", () => {
            const win = createTestWindow();

            expect(win._body).toBeDefined();
            expect(win._body.className).toBe("wfWinBody");
        });

        test("creates _toolbar element with wfbToolbar class", () => {
            const win = createTestWindow();

            expect(win._toolbar).toBeDefined();
            expect(win._toolbar.className).toBe("wfbToolbar");
        });

        test("creates _widget element with wfbWidget class", () => {
            const win = createTestWindow();

            expect(win._widget).toBeDefined();
            expect(win._widget.className).toBe("wfbWidget");
        });

        test("creates _drag element with wfTopBar class", () => {
            const win = createTestWindow();

            expect(win._drag).toBeDefined();
            expect(win._drag.className).toBe("wfTopBar");
        });

        test("sets _title from constructor argument", () => {
            const win = createTestWindow("My Custom Title");

            expect(win._title).toBe("My Custom Title");
        });

        test("registers global listeners only once regardless of window count", () => {
            const addSpy = jest.spyOn(document, "addEventListener");

            createTestWindow("Window 1");
            createTestWindow("Window 2");
            createTestWindow("Window 3");

            // mouseup, mousemove, mousedown, keydown (each once)
            const globalListeners = addSpy.mock.calls.filter(call =>
                ["mouseup", "mousemove", "mousedown", "keydown"].includes(call[0])
            );
            expect(globalListeners).toHaveLength(4);

            addSpy.mockRestore();
        });
    });

    describe("_create helper", () => {
        test("creates element with specified tag", () => {
            const win = createTestWindow();
            const el = win._create("span");

            expect(el.tagName).toBe("SPAN");
        });

        test("sets className when provided", () => {
            const win = createTestWindow();
            const el = win._create("div", "myClass");

            expect(el.className).toBe("myClass");
        });

        test("does not set className when not provided", () => {
            const win = createTestWindow();
            const el = win._create("div");

            expect(el.className).toBe("");
        });

        test("appends to parent when provided", () => {
            const win = createTestWindow();
            const parent = document.createElement("div");
            const el = win._create("span", "cls", parent);

            expect(parent.children).toHaveLength(1);
            expect(parent.children[0]).toBe(el);
        });

        test("does not append when parent is not provided", () => {
            const win = createTestWindow();
            const el = win._create("div", "cls");

            expect(el.parentElement).toBeNull();
        });
    });

    describe("_toggleClass helper", () => {
        test("adds class when not present", () => {
            const win = createTestWindow();
            const el = document.createElement("div");

            win._toggleClass(el, "active");

            expect(el.classList.contains("active")).toBe(true);
        });

        test("removes class when already present", () => {
            const win = createTestWindow();
            const el = document.createElement("div");
            el.classList.add("active");

            win._toggleClass(el, "active");

            expect(el.classList.contains("active")).toBe(false);
        });

        test("toggles back and forth", () => {
            const win = createTestWindow();
            const el = document.createElement("div");

            win._toggleClass(el, "test");
            expect(el.classList.contains("test")).toBe(true);

            win._toggleClass(el, "test");
            expect(el.classList.contains("test")).toBe(false);
        });
    });

    describe("addButton", () => {
        test("returns a div element with wfbtItem class", () => {
            const win = createTestWindow();
            const btn = win.addButton("play-button.svg", 24, "Play");

            expect(btn).toBeDefined();
            expect(btn.className).toBe("wfbtItem");
        });

        test("contains an img with the specified icon", () => {
            const win = createTestWindow();
            const btn = win.addButton("play-button.svg", 24, "Play");
            const img = btn.querySelector("img");

            expect(img).not.toBeNull();
            expect(img.getAttribute("src")).toBe("header-icons/play-button.svg");
        });

        test("sets correct dimensions on img", () => {
            const win = createTestWindow();
            const btn = win.addButton("icon.svg", 32, "Label");
            const img = btn.querySelector("img");

            expect(img.getAttribute("height")).toBe("32");
            expect(img.getAttribute("width")).toBe("32");
        });

        test("sets title and alt attributes", () => {
            const win = createTestWindow();
            const btn = win.addButton("icon.svg", 24, "My Label");
            const img = btn.querySelector("img");

            expect(img.getAttribute("title")).toBe("My Label");
            expect(img.getAttribute("alt")).toBe("My Label");
        });

        test("makes the button keyboard accessible", () => {
            const win = createTestWindow();
            const btn = win.addButton("icon.svg", 24, "My Label");

            expect(btn.getAttribute("role")).toBe("button");
            expect(btn.getAttribute("tabindex")).toBe("0");
            expect(btn.getAttribute("aria-label")).toBe("My Label");

            const clickSpy = jest.spyOn(btn, "click");
            btn.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter" }));
            expect(clickSpy).toHaveBeenCalled();
        });

        test("updates the accessible label when the button changes", () => {
            const win = createTestWindow();
            const btn = win.addButton("play.svg", 24, "Play");

            win.modifyButton(0, "stop.svg", 24, "Stop");

            expect(btn.getAttribute("aria-label")).toBe("Stop");
            expect(btn.querySelector("img").getAttribute("alt")).toBe("Stop");
        });

        test("adds button to _buttons array", () => {
            const win = createTestWindow();
            expect(win._buttons).toHaveLength(0);

            win.addButton("icon.svg", 24, "Label");
            expect(win._buttons).toHaveLength(1);
        });

        test("appends to toolbar by default", () => {
            const win = createTestWindow();
            const btn = win.addButton("icon.svg", 24, "Label");

            expect(btn.parentElement).toBe(win._toolbar);
        });

        test("appends to custom parent when provided", () => {
            const win = createTestWindow();
            const customParent = document.createElement("div");
            const btn = win.addButton("icon.svg", 24, "Label", customParent);

            expect(btn.parentElement).toBe(customParent);
        });

        test("multiple buttons increment _buttons array", () => {
            const win = createTestWindow();
            win.addButton("a.svg", 24, "A");
            win.addButton("b.svg", 24, "B");
            win.addButton("c.svg", 24, "C");

            expect(win._buttons).toHaveLength(3);
        });

        test("modifyButton still addresses the live buttons after a re-init", () => {
            // A widget that re-initialises on an already open window (see
            // Blocks.reInitWidget) calls clear() and then re-adds its buttons.
            const win = createTestWindow();
            win.clear();
            win.addButton("play-button.svg", 24, "Play");
            win.addButton("erase-button.svg", 24, "Clear");

            win.clear();
            win.addButton("play-button.svg", 24, "Play");
            win.addButton("erase-button.svg", 24, "Clear");

            expect(win._buttons).toHaveLength(2);

            const target = win.modifyButton(0, "stop-button.svg", 24, "Stop");

            expect(win._toolbar.contains(target)).toBe(true);
            expect(win._toolbar.querySelector("img").getAttribute("src")).toBe(
                "header-icons/stop-button.svg"
            );
        });
    });

    describe("addDivider", () => {
        test("returns a div element with wfbtHR class", () => {
            const win = createTestWindow();
            const divider = win.addDivider();

            expect(divider).toBeDefined();
            expect(divider.className).toBe("wfbtHR");
        });

        test("appends to toolbar", () => {
            const win = createTestWindow();
            const divider = win.addDivider();

            expect(divider.parentElement).toBe(win._toolbar);
        });
    });

    describe("addInputButton", () => {
        test("returns an input element", () => {
            const win = createTestWindow();
            const input = win.addInputButton("hello");

            expect(input).toBeDefined();
            expect(input.tagName).toBe("INPUT");
        });

        test("sets initial value", () => {
            const win = createTestWindow();
            const input = win.addInputButton("initial text");

            expect(input.value).toBe("initial text");
        });

        test("appends to toolbar by default", () => {
            const win = createTestWindow();
            const input = win.addInputButton("test");

            expect(input.closest(".wfbtItem").parentElement).toBe(win._toolbar);
        });

        test("appends to custom parent when provided", () => {
            const win = createTestWindow();
            const customParent = document.createElement("div");
            const input = win.addInputButton("test", customParent);

            expect(input.closest(".wfbtItem").parentElement).toBe(customParent);
        });
    });

    describe("close", () => {
        test("calls onclose", () => {
            const win = createTestWindow();
            const spy = jest.fn();
            win.onclose = spy;

            win.close();

            expect(spy).toHaveBeenCalled();
        });

        test("does not remove global listeners (delegation persists)", () => {
            const removeSpy = jest.spyOn(document, "removeEventListener");
            const win = createTestWindow();

            win.close();

            const globalMouseRemovals = removeSpy.mock.calls.filter(call =>
                ["mouseup", "mousemove", "mousedown"].includes(call[0])
            );
            expect(globalMouseRemovals).toHaveLength(0);
            removeSpy.mockRestore();
        });
    });

    describe("destroy", () => {
        test("removes _frame from DOM", () => {
            const win = createTestWindow();
            const parent = win._frame.parentElement;
            expect(parent.contains(win._frame)).toBe(true);

            win.destroy();

            expect(parent.contains(win._frame)).toBe(false);
        });

        test("removes _overlayframe from DOM", () => {
            const win = createTestWindow();
            const parent = win._overlayframe.parentElement;
            expect(parent.contains(win._overlayframe)).toBe(true);

            win.destroy();

            expect(parent.contains(win._overlayframe)).toBe(false);
        });

        test("clears openWindows entry for the key", () => {
            const win = createTestWindow();
            const key = win._key;
            window.widgetWindows.openWindows[key] = win;

            win.destroy();

            expect(window.widgetWindows.openWindows[key]).toBeUndefined();
        });

        test("does not remove global listeners (delegation persists)", () => {
            const removeSpy = jest.spyOn(document, "removeEventListener");
            const win = createTestWindow();

            win.destroy();

            const globalMouseRemovals = removeSpy.mock.calls.filter(call =>
                ["mouseup", "mousemove", "mousedown"].includes(call[0])
            );
            expect(globalMouseRemovals).toHaveLength(0);
            removeSpy.mockRestore();
        });

        test("removes widget-local wheel listeners", () => {
            const win = createTestWindow();
            const removeSpy = jest.spyOn(win._widget, "removeEventListener");

            win.destroy();

            expect(removeSpy).toHaveBeenCalledWith("wheel", win._widgetWheelHandler, false);
            expect(removeSpy).toHaveBeenCalledWith(
                "DOMMouseScroll",
                win._widgetWheelHandler,
                false
            );
            removeSpy.mockRestore();
        });

        test("resets activity.isInputON when destroyed with focus inside (#10570)", () => {
            const win = createTestWindow();
            const input = document.createElement("input");
            win._frame.appendChild(input);
            input.focus();

            const mockActivity = { isInputON: true };
            window.ActivityContext = {
                getActivity: jest.fn(() => mockActivity)
            };

            try {
                win.destroy();
                expect(mockActivity.isInputON).toBe(false);
            } finally {
                delete window.ActivityContext;
            }
        });

        test("keeps activity.isInputON true when focus restores to a previously focused text input (#10570)", () => {
            const prevInput = document.createElement("input");
            document.body.appendChild(prevInput);
            const win = createTestWindow();
            win._previouslyFocused = prevInput;

            const innerInput = document.createElement("input");
            win._frame.appendChild(innerInput);
            innerInput.focus();

            const mockActivity = { isInputON: true };
            window.ActivityContext = {
                getActivity: jest.fn(() => mockActivity)
            };

            try {
                win.destroy();
                expect(document.activeElement).toBe(prevInput);
                expect(mockActivity.isInputON).toBe(true);
            } finally {
                delete window.ActivityContext;
                prevInput.remove();
            }
        });

        test.each(["range", "checkbox", "button"])(
            "resets activity.isInputON when focus restores to non-text input type=%s (#10570)",
            inputType => {
                const nonTextInput = document.createElement("input");
                nonTextInput.type = inputType;
                document.body.appendChild(nonTextInput);

                const win = createTestWindow();
                win._previouslyFocused = nonTextInput;

                const innerInput = document.createElement("input");
                win._frame.appendChild(innerInput);
                innerInput.focus();

                const mockActivity = { isInputON: true };
                window.ActivityContext = {
                    getActivity: jest.fn(() => mockActivity)
                };

                try {
                    win.destroy();
                    expect(document.activeElement).toBe(nonTextInput);
                    expect(mockActivity.isInputON).toBe(false);
                } finally {
                    delete window.ActivityContext;
                    nonTextInput.remove();
                }
            }
        );

        test("leaves activity.isInputON unchanged when destroyed while focus is outside (#10570)", () => {
            const outsideInput = document.createElement("input");
            document.body.appendChild(outsideInput);
            outsideInput.focus();

            const win = createTestWindow();
            const mockActivity = { isInputON: true };
            window.ActivityContext = {
                getActivity: jest.fn(() => mockActivity)
            };

            try {
                win.destroy();
                expect(mockActivity.isInputON).toBe(true);
                expect(document.body.contains(win._frame)).toBe(false);
            } finally {
                delete window.ActivityContext;
                outsideInput.remove();
            }
        });

        test("still removes frame and registration when ActivityContext.getActivity throws (#10570)", () => {
            const win = createTestWindow();
            const key = win._key;
            window.widgetWindows.openWindows[key] = win;
            const input = document.createElement("input");
            win._frame.appendChild(input);
            input.focus();

            window.ActivityContext = {
                getActivity: jest.fn(() => {
                    throw new Error("not initialized");
                })
            };

            try {
                expect(() => win.destroy()).not.toThrow();
                expect(document.body.contains(win._frame)).toBe(false);
                expect(window.widgetWindows.openWindows[key]).toBeUndefined();
            } finally {
                delete window.ActivityContext;
            }
        });

        test("preserves isInputON when closing overlay over an input-locking window, and resets when last window closes", () => {
            const debuggerWin = windowFor({ blockNo: "Debugger" }, "AI Debugger", undefined, true);
            debuggerWin._ownsInputLock = true;
            window.widgetWindows.openWindows[debuggerWin._key] = debuggerWin;

            const statusWin = createTestWindow("Status");
            window.widgetWindows.openWindows[statusWin._key] = statusWin;
            const statusButton = document.createElement("button");
            statusWin._frame.appendChild(statusButton);
            statusButton.focus();

            const mockActivity = { isInputON: true };
            window.ActivityContext = {
                getActivity: jest.fn(() => mockActivity)
            };

            try {
                statusWin.destroy();
                expect(mockActivity.isInputON).toBe(true);
                expect(document.activeElement).toBe(debuggerWin._frame);

                debuggerWin._ownsInputLock = false;
                debuggerWin.destroy();
                expect(mockActivity.isInputON).toBe(false);
            } finally {
                delete window.ActivityContext;
            }
        });

        test("resets isInputON when closing an input window while a non-locking window remains open", () => {
            const statsWin = createTestWindow("Stats");
            window.widgetWindows.openWindows[statsWin._key] = statsWin;

            const formWin = createTestWindow("Form");
            window.widgetWindows.openWindows[formWin._key] = formWin;
            const input = document.createElement("input");
            formWin._frame.appendChild(input);
            input.focus();

            const mockActivity = { isInputON: true };
            window.ActivityContext = {
                getActivity: jest.fn(() => mockActivity)
            };

            try {
                formWin.destroy();
                expect(mockActivity.isInputON).toBe(false);
            } finally {
                statsWin.destroy();
                delete window.ActivityContext;
            }
        });

        test("canReleaseInputLock reconciles chained external editable blurs and restores shortcuts", () => {
            const bpmInput = document.createElement("input");
            bpmInput.type = "text";
            const aiTextarea = document.createElement("textarea");
            document.body.append(bpmInput, aiTextarea);

            const mockActivity = { isInputON: true };
            window.widgetWindows.openWindows = {};

            try {
                // Moving focus from widget input -> BPM input keeps lock and tracks BPM blur
                expect(
                    window.widgetWindows.canReleaseInputLock(mockActivity, null, bpmInput, null)
                ).toBe(false);
                expect(mockActivity.isInputON).toBe(true);

                // Moving from BPM input -> AI textarea chains tracking and keeps lock
                aiTextarea.focus();
                bpmInput.dispatchEvent(new FocusEvent("blur", { relatedTarget: aiTextarea }));
                expect(mockActivity.isInputON).toBe(true);

                // Leaving AI textarea for canvas/body releases isInputON cleanly
                document.body.focus();
                aiTextarea.dispatchEvent(new FocusEvent("blur", { relatedTarget: document.body }));
                expect(mockActivity.isInputON).toBe(false);
            } finally {
                bpmInput.remove();
                aiTextarea.remove();
            }
        });

        test("destroy restoring focus to external input releases isInputON when that input later blurs", () => {
            const externalInput = document.createElement("input");
            externalInput.type = "text";
            document.body.appendChild(externalInput);

            const win = createTestWindow();
            win._previouslyFocused = externalInput;
            const innerInput = document.createElement("input");
            win._frame.appendChild(innerInput);
            innerInput.focus();

            const mockActivity = { isInputON: true };
            window.ActivityContext = { getActivity: jest.fn(() => mockActivity) };

            try {
                win.destroy();
                expect(document.activeElement).toBe(externalInput);
                expect(mockActivity.isInputON).toBe(true);

                document.body.focus();
                externalInput.dispatchEvent(
                    new FocusEvent("blur", { relatedTarget: document.body })
                );
                expect(mockActivity.isInputON).toBe(false);
            } finally {
                delete window.ActivityContext;
                externalInput.remove();
            }
        });

        test("releases activity.isInputON when a tracked external editable is removed without blur", async () => {
            const container = document.createElement("div");
            const meterInput = document.createElement("input");
            meterInput.type = "number";
            container.appendChild(meterInput);
            document.body.appendChild(container);

            const mockActivity = { isInputON: true };
            window.widgetWindows.openWindows = {};

            try {
                expect(
                    window.widgetWindows.canReleaseInputLock(mockActivity, null, meterInput, null)
                ).toBe(false);
                expect(mockActivity.isInputON).toBe(true);

                // Simulate in-place toolbar clear() / node removal in Firefox (no blur dispatched)
                container.replaceChildren();
                await Promise.resolve();

                expect(mockActivity.isInputON).toBe(false);
                expect(window.widgetWindows._trackedRemovalObserver).toBeNull();
            } finally {
                container.remove();
            }
        });

        test("keeps activity.isInputON true when a removed tracked input yields to a live editable or lock owner", async () => {
            const removedInput = document.createElement("input");
            removedInput.type = "text";
            const liveInput = document.createElement("textarea");
            document.body.append(removedInput, liveInput);

            const mockActivity = { isInputON: true };
            window.widgetWindows.openWindows = {};

            try {
                // Case 1: live editable still holds focus when tracked input is removed
                window.widgetWindows.canReleaseInputLock(mockActivity, null, removedInput, null);
                liveInput.focus();
                removedInput.remove();
                await Promise.resolve();
                expect(mockActivity.isInputON).toBe(true);

                // Leaving the live editable later releases the lock cleanly
                liveInput.blur();
                liveInput.dispatchEvent(new FocusEvent("blur", { relatedTarget: document.body }));
                expect(mockActivity.isInputON).toBe(false);

                // Case 2: lock-owning window remains open when a tracked external input is removed
                const restoredInput = document.createElement("input");
                restoredInput.type = "text";
                document.body.appendChild(restoredInput);

                const lockWin = windowFor({ blockNo: "Debugger" }, "AI Debugger", undefined, true);
                lockWin._ownsInputLock = true;
                window.widgetWindows.openWindows[lockWin._key] = lockWin;
                mockActivity.isInputON = true;
                window.ActivityContext = { getActivity: jest.fn(() => mockActivity) };

                try {
                    expect(
                        window.widgetWindows.canReleaseInputLock(
                            mockActivity,
                            null,
                            restoredInput,
                            null
                        )
                    ).toBe(false);
                    restoredInput.remove();
                    await Promise.resolve();
                    expect(mockActivity.isInputON).toBe(true);
                    expect(window.widgetWindows._trackedRemovalObserver).toBeNull();

                    // Once the lock-owning window closes and no editable remains, lock clears
                    lockWin._ownsInputLock = false;
                    lockWin.destroy();
                    expect(mockActivity.isInputON).toBe(true); // focus was outside lockWin
                    window.widgetWindows.canReleaseInputLock(mockActivity, null, null, null);
                    expect(mockActivity.isInputON).toBe(false);
                } finally {
                    restoredInput.remove();
                    if (window.widgetWindows.openWindows[lockWin._key]) {
                        lockWin._ownsInputLock = false;
                        lockWin.destroy();
                    }
                }
            } finally {
                delete window.ActivityContext;
                window.widgetWindows.openWindows = {};
                removedInput.remove();
                liveInput.remove();
            }
        });
    });

    describe("widget scroll handling", () => {
        test("keeps window.onscroll untouched when scrolling inside a widget", () => {
            const win = createTestWindow();
            const existingScrollHandler = jest.fn();
            window.onscroll = existingScrollHandler;
            win._widget.scrollTop = 10;

            const event = new window.WheelEvent("wheel", {
                deltaY: 30,
                bubbles: true,
                cancelable: true
            });

            win._widget.dispatchEvent(event);

            expect(win._widget.scrollTop).toBe(40);
            expect(event.defaultPrevented).toBe(true);
            expect(window.onscroll).toBe(existingScrollHandler);
        });

        const scrollableLog = win => {
            const log = document.createElement("div");
            log.style.overflowY = "auto";
            Object.defineProperty(log, "scrollHeight", { value: 500 });
            Object.defineProperty(log, "clientHeight", { value: 100 });
            const message = document.createElement("p");
            log.appendChild(message);
            win._widget.appendChild(log);
            return { log, message };
        };

        test("scrolls an inner scroll area under the pointer, such as a chat log", () => {
            const win = createTestWindow();
            const { log, message } = scrollableLog(win);

            const event = new window.WheelEvent("wheel", {
                deltaY: 30,
                bubbles: true,
                cancelable: true
            });
            message.dispatchEvent(event);

            expect(log.scrollTop).toBe(30);
            expect(win._widget.scrollTop).toBe(0);
            expect(event.defaultPrevented).toBe(true);
        });

        test("scrolls the widget once the inner area cannot scroll further", () => {
            const win = createTestWindow();
            const { log, message } = scrollableLog(win);

            message.dispatchEvent(
                new window.WheelEvent("wheel", { deltaY: -30, bubbles: true, cancelable: true })
            );

            expect(log.scrollTop).toBe(0);
            expect(win._scrollTargetFor(message, 0, -30)).toBe(win._widget);
        });
    });

    describe("touch dragging", () => {
        // `changed` is the finger this event is about. `others` are fingers that
        // stay down and appear in `touches` but not in `changedTouches`, like a
        // real TouchEvent for a multi-finger gesture.
        function makeTouchEvent(type, x, y, id = 0, others = []) {
            const event = new Event(type, { bubbles: true, cancelable: true });
            const touch = { clientX: x, clientY: y, identifier: id };
            event.touches =
                type === "touchend" || type === "touchcancel" ? others : [touch, ...others];
            event.changedTouches = [touch];
            return event;
        }

        const dragRect = () => ({ left: 50, top: 60, right: 250, bottom: 260 });

        test("registers touch listeners alongside mouse listeners on init", () => {
            const spy = jest.spyOn(document, "addEventListener");
            window.widgetWindows._globalListenersInitialized = false;

            createTestWindow();

            const registeredTypes = spy.mock.calls.map(call => call[0]);
            expect(registeredTypes).toEqual(
                expect.arrayContaining(["touchmove", "touchend", "touchcancel"])
            );
            spy.mockRestore();
        });

        test("touchstart on the title bar starts a drag and records offsets", () => {
            const win = createTestWindow();
            win._drag.getBoundingClientRect = jest.fn(() => ({
                left: 50,
                top: 60,
                right: 250,
                bottom: 260
            }));

            win._nonclose.dispatchEvent(makeTouchEvent("touchstart", 80, 100));

            expect(window.widgetWindows.draggingWindow).toBe(win);
            expect(win._dx).toBe(30);
            expect(win._dy).toBe(40);
        });

        test("touchstart while maximized does not restore; the first touchmove does", () => {
            const win = createTestWindow();
            win._maximize();
            win._drag.getBoundingClientRect = jest.fn(dragRect);

            win._nonclose.dispatchEvent(makeTouchEvent("touchstart", 80, 100));
            expect(win._maximized).toBe(true);
            expect(window.widgetWindows.draggingWindow).toBe(win);

            document.dispatchEvent(makeTouchEvent("touchmove", 90, 110));
            expect(win._maximized).toBe(false);
        });

        test("touchmove on the document repositions the dragging window", () => {
            const win = createTestWindow();
            win._drag.getBoundingClientRect = jest.fn(() => ({
                left: 50,
                top: 60,
                right: 250,
                bottom: 260
            }));

            win._nonclose.dispatchEvent(makeTouchEvent("touchstart", 80, 100));
            document.dispatchEvent(makeTouchEvent("touchmove", 130, 150));

            expect(win._frame.style.left).toBe("100px");
            expect(win._frame.style.top).toBe("110px");
        });

        test("touchend on the document ends the drag", () => {
            const win = createTestWindow();
            win._drag.getBoundingClientRect = jest.fn(() => ({
                left: 50,
                top: 60,
                right: 250,
                bottom: 260
            }));

            win._nonclose.dispatchEvent(makeTouchEvent("touchstart", 80, 100));
            document.dispatchEvent(makeTouchEvent("touchend", 130, 150));

            expect(window.widgetWindows.draggingWindow).toBe(null);
        });

        test("touchcancel on the document ends the drag", () => {
            const win = createTestWindow();
            win._drag.getBoundingClientRect = jest.fn(() => ({
                left: 50,
                top: 60,
                right: 250,
                bottom: 260
            }));

            win._nonclose.dispatchEvent(makeTouchEvent("touchstart", 80, 100));
            document.dispatchEvent(makeTouchEvent("touchcancel", 130, 150));

            expect(window.widgetWindows.draggingWindow).toBe(null);
        });

        test("a second finger touching elsewhere does not hijack an in-progress drag", () => {
            const win = createTestWindow();
            win._drag.getBoundingClientRect = jest.fn(() => ({
                left: 50,
                top: 60,
                right: 250,
                bottom: 260
            }));

            win._nonclose.dispatchEvent(makeTouchEvent("touchstart", 80, 100, 0));
            // A different finger (identifier 1) moves elsewhere on the page —
            // must not be mistaken for the finger driving this drag.
            document.dispatchEvent(makeTouchEvent("touchmove", 500, 500, 1));

            expect(window.widgetWindows.draggingWindow).toBe(win);
            expect(win._frame.style.left).toBe("200px");
            expect(win._frame.style.top).toBe("140px");
        });

        test("an unrelated finger lifting does not end an in-progress drag", () => {
            const win = createTestWindow();
            win._drag.getBoundingClientRect = jest.fn(() => ({
                left: 50,
                top: 60,
                right: 250,
                bottom: 260
            }));

            win._nonclose.dispatchEvent(makeTouchEvent("touchstart", 80, 100, 0));
            // A different finger (identifier 1) lifts — the drag driven by
            // finger 0 must keep going.
            document.dispatchEvent(makeTouchEvent("touchend", 500, 500, 1));

            expect(window.widgetWindows.draggingWindow).toBe(win);
        });

        test("another finger's touchmove is ignored even though the drag finger is still in touches", () => {
            const win = createTestWindow();
            win._drag.getBoundingClientRect = jest.fn(dragRect);
            const rafSpy = jest.spyOn(window, "requestAnimationFrame");

            win._nonclose.dispatchEvent(makeTouchEvent("touchstart", 80, 100, 0));
            rafSpy.mockClear();
            // Finger 1 moves; finger 0 is still down so it is listed in touches.
            document.dispatchEvent(
                makeTouchEvent("touchmove", 500, 500, 1, [
                    { clientX: 80, clientY: 100, identifier: 0 }
                ])
            );

            expect(rafSpy).not.toHaveBeenCalled();
            expect(win._frame.style.left).toBe("200px");
            rafSpy.mockRestore();
        });

        test("touchcancel at the top edge ends the drag without maximizing", () => {
            const win = createTestWindow();
            win._drag.getBoundingClientRect = jest.fn(dragRect);
            win._frame.style.top = `${window.widgetWindows._getToolbarBottom()}px`;

            win._nonclose.dispatchEvent(makeTouchEvent("touchstart", 80, 100));
            document.dispatchEvent(makeTouchEvent("touchcancel", 80, 100));

            expect(window.widgetWindows.draggingWindow).toBe(null);
            expect(win._maximized).toBe(false);
        });

        test("touchend at the top edge maximizes like a mouse release", () => {
            const win = createTestWindow();
            win._drag.getBoundingClientRect = jest.fn(dragRect);
            win._frame.style.top = `${window.widgetWindows._getToolbarBottom()}px`;

            win._nonclose.dispatchEvent(makeTouchEvent("touchstart", 80, 100));
            document.dispatchEvent(makeTouchEvent("touchend", 80, 100));

            expect(window.widgetWindows.draggingWindow).toBe(null);
            expect(win._maximized).toBe(true);
        });

        test("a second finger on the title bar does not take over the drag", () => {
            const win = createTestWindow();
            win._drag.getBoundingClientRect = jest.fn(dragRect);

            win._nonclose.dispatchEvent(makeTouchEvent("touchstart", 80, 100, 0));
            win._nonclose.dispatchEvent(
                makeTouchEvent("touchstart", 200, 220, 1, [
                    { clientX: 80, clientY: 100, identifier: 0 }
                ])
            );

            expect(win._activeTouchId).toBe(0);
            expect(win._dx).toBe(30);
            expect(win._dy).toBe(40);

            // Lifting the first finger still ends the drag.
            document.dispatchEvent(
                makeTouchEvent("touchend", 80, 100, 0, [
                    { clientX: 200, clientY: 220, identifier: 1 }
                ])
            );
            expect(window.widgetWindows.draggingWindow).toBe(null);
        });

        test("touchstart on the title bar buttons does not start a drag or block the click", () => {
            const win = createTestWindow();
            win._drag.getBoundingClientRect = jest.fn(dragRect);
            const event = makeTouchEvent("touchstart", 80, 100);

            win._maxminButton.dispatchEvent(event);

            expect(window.widgetWindows.draggingWindow).toBe(null);
            expect(event.defaultPrevented).toBe(false);
        });

        test("mousedown on the maximize button does not restore or start a drag", () => {
            const win = createTestWindow();
            win._maximize();
            win._drag.getBoundingClientRect = jest.fn(dragRect);

            win._maxminButton.dispatchEvent(
                new MouseEvent("mousedown", { bubbles: true, cancelable: true })
            );

            expect(win._maximized).toBe(true);
            expect(window.widgetWindows.draggingWindow).toBe(null);
        });

        test("touch events do not move or end a mouse-initiated drag", () => {
            const win = createTestWindow();
            win._drag.getBoundingClientRect = jest.fn(dragRect);

            win._nonclose.dispatchEvent(
                new MouseEvent("mousedown", {
                    bubbles: true,
                    cancelable: true,
                    clientX: 80,
                    clientY: 100
                })
            );
            document.dispatchEvent(makeTouchEvent("touchmove", 500, 500));
            document.dispatchEvent(makeTouchEvent("touchend", 500, 500));

            expect(window.widgetWindows.draggingWindow).toBe(win);
            expect(win._frame.style.left).toBe("200px");
        });

        test("mouse events do not end a touch-initiated drag", () => {
            const win = createTestWindow();
            win._drag.getBoundingClientRect = jest.fn(dragRect);

            win._nonclose.dispatchEvent(makeTouchEvent("touchstart", 80, 100));
            document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true, cancelable: true }));

            expect(window.widgetWindows.draggingWindow).toBe(win);
        });
    });

    describe("sendToCenter", () => {
        test("returns this for chaining", () => {
            const win = createTestWindow();
            const result = win.sendToCenter();

            expect(result).toBe(win);
        });

        test("sets fallback position when canvas has zero dimensions", () => {
            const win = createTestWindow();
            // jsdom canvases have 0 width/height by default
            win.sendToCenter();

            expect(win._frame.style.left).toBe("200px");
        });
    });

    describe("viewport resize", () => {
        test("keeps open windows within the viewport without moving windows that still fit", () => {
            const offscreen = createTestWindow("Offscreen");
            offscreen.setPosition(338, 141);
            offscreen._frame.getBoundingClientRect = () => ({
                left: 338,
                top: 141,
                width: 616,
                height: 500
            });

            const fitting = createTestWindow("Fitting");
            fitting.setPosition(100, 150);
            fitting._frame.getBoundingClientRect = () => ({
                left: 100,
                top: 150,
                width: 300,
                height: 300
            });

            const originalWidth = window.innerWidth;
            const originalHeight = window.innerHeight;
            window.innerWidth = 900;
            window.innerHeight = 700;
            try {
                window.dispatchEvent(new Event("resize"));
                expect(offscreen._frame.style.left).toBe("284px");
                expect(offscreen._frame.style.top).toBe("141px");
                expect(fitting._frame.style.left).toBe("100px");
                expect(fitting._frame.style.top).toBe("150px");
            } finally {
                window.innerWidth = originalWidth;
                window.innerHeight = originalHeight;
            }
        });

        test("restores toolbar-clamped positions with subpixel layout differences", () => {
            const { toolbars, auxToolbar } = createToolbarLayout("none");
            const originalWidth = window.innerWidth;
            const originalHeight = window.innerHeight;
            window.innerWidth = 1024;
            window.innerHeight = 700;

            try {
                const win = createTestWindow("Subpixel toolbar restore");
                win.setPosition(100, 64);
                win._frame.getBoundingClientRect = () => ({
                    left: 100,
                    top: parseFloat(win._frame.style.top) + 0.5,
                    width: 300,
                    height: 300
                });

                auxToolbar.style.display = "block";
                window.widgetWindows._handleResize();
                expect(win._frame.style.top).toBe("128px");

                auxToolbar.style.display = "none";
                window.widgetWindows._handleResize();
                expect(win._frame.style.top).toBe("64.5px");
            } finally {
                window.innerWidth = originalWidth;
                window.innerHeight = originalHeight;
                toolbars.remove();
            }
        });

        test("repositions hidden windows when they are shown after a resize", () => {
            const single = createTestWindow("Single");
            const all = createTestWindow("All");
            for (const win of [single, all]) {
                win.setPosition(338, 141);
                win._frame.getBoundingClientRect = () => ({
                    left: parseFloat(win._frame.style.left),
                    top: 141,
                    width: 616,
                    height: 500
                });
            }
            window.widgetWindows.hideAllWindows();

            const originalWidth = window.innerWidth;
            window.innerWidth = 900;
            try {
                window.dispatchEvent(new Event("resize"));
                expect(single._frame.style.left).toBe("338px");
                expect(all._frame.style.left).toBe("338px");

                single.show();
                expect(single._frame.style.left).toBe("284px");
                expect(all._frame.style.left).toBe("338px");

                window.widgetWindows.showWindows();
                expect(all._frame.style.left).toBe("284px");
            } finally {
                window.innerWidth = originalWidth;
            }
        });

        test("updates maximized windows on small viewports without moving floating windows", () => {
            const { toolbars, auxToolbar } = createToolbarLayout("block");
            const originalWidth = window.innerWidth;

            window.innerWidth = 500;

            try {
                const maximized = createTestWindow("Maximized");
                maximized._maximize();

                expect(maximized._frame.style.top).toBe("128px");
                expect(maximized._frame.style.height).toBe("calc(100vh - 128px)");

                const floating = createTestWindow("Floating");
                floating.setPosition(100, 200);

                const leftBefore = floating._frame.style.left;
                const topBefore = floating._frame.style.top;

                auxToolbar.style.display = "none";
                window.widgetWindows._handleResize();

                expect(maximized._frame.style.top).toBe("64px");
                expect(maximized._frame.style.height).toBe("calc(100vh - 64px)");
                expect(floating._frame.style.left).toBe(leftBefore);
                expect(floating._frame.style.top).toBe(topBefore);
            } finally {
                window.innerWidth = originalWidth;
                toolbars.remove();
            }
        });

        test("updates a maximized window when the auxiliary toolbar opens and closes", () => {
            const { toolbars, auxToolbar } = createToolbarLayout("none");
            const originalWidth = window.innerWidth;

            window.innerWidth = 1024;

            try {
                const win = createTestWindow();

                win._maximize();

                expect(win._frame.style.top).toBe("64px");
                expect(win._frame.style.height).toBe("calc(100vh - 64px)");

                auxToolbar.style.display = "block";
                window.widgetWindows._handleResize();

                expect(win._frame.style.top).toBe("128px");
                expect(win._frame.style.height).toBe("calc(100vh - 128px)");

                auxToolbar.style.display = "none";
                window.widgetWindows._handleResize();

                expect(win._frame.style.top).toBe("64px");
                expect(win._frame.style.height).toBe("calc(100vh - 64px)");
            } finally {
                window.innerWidth = originalWidth;
                toolbars.remove();
            }
        });

        test("resizes a floating window after clamping it below the auxiliary toolbar", () => {
            const { toolbars } = createToolbarLayout("block");
            const originalWidth = window.innerWidth;
            const originalHeight = window.innerHeight;
            window.innerWidth = 1024;
            window.innerHeight = 700;

            try {
                const win = createTestWindow();
                win._frame.getBoundingClientRect = () => ({
                    left: 100,
                    top: 64,
                    width: 900,
                    height: 650
                });
                let topWhenResized;
                win.onresize = jest.fn(() => {
                    topWhenResized = win._frame.style.top;
                });

                window.widgetWindows._handleResize();

                expect(win._frame.style.top).toBe("128px");
                expect(win.onresize).toHaveBeenCalled();
                expect(topWhenResized).toBe("128px");
            } finally {
                window.innerWidth = originalWidth;
                window.innerHeight = originalHeight;
                toolbars.remove();
            }
        });

        test("restores a floating window and its content height when the auxiliary toolbar closes", () => {
            const { toolbars, auxToolbar } = createToolbarLayout("none");
            const originalWidth = window.innerWidth;
            const originalHeight = window.innerHeight;
            window.innerWidth = 1024;
            window.innerHeight = 700;

            try {
                const win = createTestWindow();
                win.setPosition(100, 64);
                win._frame.getBoundingClientRect = () => ({
                    left: 100,
                    top: parseFloat(win._frame.style.top),
                    width: 900,
                    height: 650
                });
                let bodyHeight;
                win.onresize = jest.fn(() => {
                    bodyHeight = Math.min(
                        600,
                        window.innerHeight - parseFloat(win._frame.style.top) - 33
                    );
                });

                auxToolbar.style.display = "block";
                window.widgetWindows._handleResize();

                expect(win._frame.style.top).toBe("128px");
                expect(bodyHeight).toBe(539);

                auxToolbar.style.display = "none";
                window.widgetWindows._handleResize();

                expect(win._frame.style.top).toBe("64px");
                expect(bodyHeight).toBe(600);
                expect(win.onresize).toHaveBeenCalledTimes(2);
            } finally {
                window.innerWidth = originalWidth;
                window.innerHeight = originalHeight;
                toolbars.remove();
            }
        });

        test("reflows only the requested window when individually resized", () => {
            const { toolbars, auxToolbar } = createToolbarLayout("none");
            const originalWidth = window.innerWidth;
            const originalHeight = window.innerHeight;
            window.innerWidth = 1024;
            window.innerHeight = 700;

            try {
                const target = createTestWindow("Target");
                const other = createTestWindow("Other");

                target.setPosition(100, 64);
                other.setPosition(100, 200);
                target.onresize = jest.fn();
                other.onresize = jest.fn();
                for (const win of [target, other]) {
                    win._frame.getBoundingClientRect = () => ({
                        left: 100,
                        top: parseFloat(win._frame.style.top),
                        width: 300,
                        height: 300
                    });
                }

                expect(target._frame.style.top).toBe("64px");
                auxToolbar.style.display = "block";
                window.widgetWindows._handleWindowResize(target);

                expect(target._frame.style.top).toBe("128px");
                expect(other._frame.style.top).toBe("200px");
                expect(target.onresize).toHaveBeenCalledTimes(1);
                expect(other.onresize).not.toHaveBeenCalled();
            } finally {
                window.innerWidth = originalWidth;
                window.innerHeight = originalHeight;
                toolbars.remove();
            }
        });
    });

    describe("_maximize and _restore", () => {
        test("_maximize sets _maximized to true", () => {
            const win = createTestWindow();

            win._maximize();

            expect(win._maximized).toBe(true);
            expect(window.widgetWindows._maximizedCache[win._key]).toBe(true);
        });

        test("_maximize sets frame to full viewport dimensions", () => {
            const win = createTestWindow();

            win._maximize();

            expect(win._frame.style.width).toBe("100vw");
            expect(win._frame.style.height).toBe("calc(100vh - 64px)");
        });

        test("_maximize positions frame at top-left", () => {
            const win = createTestWindow();

            win._maximize();

            expect(win._frame.style.left).toBe("0px");
            expect(win._frame.style.top).toBe("64px");
        });

        test("_maximize saves previous position", () => {
            const win = createTestWindow();
            win.setPosition(100, 200);

            win._maximize();

            expect(win._savedPos).toEqual(["100px", "200px"]);
        });

        test("_maximize changes icon to contract", () => {
            const win = createTestWindow();

            win._maximize();

            expect(win._maxminIcon.getAttribute("src")).toBe("header-icons/icon-contract.svg");
        });

        test("_restore sets _maximized to false", () => {
            const win = createTestWindow();
            win._maximize();

            win._restore();

            expect(win._maximized).toBe(false);
            expect(window.widgetWindows._maximizedCache[win._key]).toBe(false);
        });

        test("_restore changes icon to expand", () => {
            const win = createTestWindow();
            win._maximize();

            win._restore();

            expect(win._maxminIcon.getAttribute("src")).toBe("header-icons/icon-expand.svg");
        });

        test("_restore restores saved position", () => {
            const win = createTestWindow();
            win.setPosition(150, 250);
            win._maximize();

            win._restore();

            expect(win._frame.style.left).toBe("150px");
            expect(win._frame.style.top).toBe("250px");
        });

        test("_restore sets auto width and height", () => {
            const win = createTestWindow();
            win._maximize();

            win._restore();

            expect(win._frame.style.width).toBe("auto");
            expect(win._frame.style.height).toBe("auto");
        });

        test("_restore runs the resize callback after restoring frame dimensions", () => {
            const win = createTestWindow();
            win._maximize();
            win.onresize = jest.fn(() => {
                win._frame.style.minHeight = "372px";
            });

            win._restore();

            expect(win.onresize).toHaveBeenCalledTimes(1);
            expect(win._frame.style.minHeight).toBe("372px");
        });

        test("_restore clears _savedPos", () => {
            const win = createTestWindow();
            win.setPosition(100, 200);
            win._maximize();

            win._restore();

            expect(win._savedPos).toBeNull();
        });

        test("_maximize starts below the visible auxiliary toolbar", () => {
            const { toolbars } = createToolbarLayout("block");

            try {
                const win = createTestWindow();

                win._maximize();

                expect(win._frame.style.top).toBe("128px");
                expect(win._frame.style.height).toBe("calc(100vh - 128px)");
            } finally {
                toolbars.remove();
            }
        });
    });

    describe("ARIA dialog and state semantics", () => {
        test("frame is a focusable dialog labelled by its title element", () => {
            const win = createTestWindow("My Widget");

            expect(win._frame.getAttribute("tabindex")).toBe("-1");
            expect(win._frame.getAttribute("aria-labelledby")).toBe(win._key + "WidgetID");
        });

        test("title bar and widget toolbar expose distinct toolbar roles", () => {
            const win = createTestWindow();

            expect(win._drag.getAttribute("role")).toBe("toolbar");
            expect(win._toolbar.getAttribute("role")).toBe("toolbar");
            expect(win._drag.getAttribute("aria-label")).not.toBe(
                win._toolbar.getAttribute("aria-label")
            );
        });

        test("maximize/restore keep the button aria-label in sync", () => {
            const win = createTestWindow();

            win._maximize();
            expect(win._maxminButton.getAttribute("aria-label")).toBe("Restore");

            win._restore();
            expect(win._maxminButton.getAttribute("aria-label")).toBe("Maximize window");
        });

        test("rollup/unroll toggle aria-expanded and rename the roll button", () => {
            const win = createTestWindow();

            expect(win._rollButton.getAttribute("aria-expanded")).toBe("true");
            expect(win._rollButton.getAttribute("aria-label")).toBe("Roll up window");

            win._rollup();
            expect(win._rollButton.getAttribute("aria-expanded")).toBe("false");
            expect(win._rollButton.getAttribute("aria-label")).toBe("Expand window");
            expect(win._rollButton.title).toBe("Expand");

            win.unroll();
            expect(win._rollButton.getAttribute("aria-expanded")).toBe("true");
            expect(win._rollButton.getAttribute("aria-label")).toBe("Roll up window");
            expect(win._rollButton.title).toBe("Minimize");
        });
    });

    describe("updateTitle", () => {
        test("updates the title element textContent", () => {
            const win = createTestWindow("Old Title");
            const key = win._key;
            const titleEl = document.getElementById(key + "WidgetID");
            expect(titleEl).not.toBeNull();

            win.updateTitle("New Title");

            expect(titleEl.textContent).toBe("New Title");
        });

        test("keeps the frame's aria-label in sync with the new title", () => {
            const win = createTestWindow("Old Title");

            win.updateTitle("New Title");

            expect(win._frame.getAttribute("aria-label")).toBe("New Title");
        });
    });

    describe("frame accessibility", () => {
        test("gives the window frame a dialog role and an accessible name", () => {
            const win = createTestWindow("My Widget");

            expect(win._frame.getAttribute("role")).toBe("dialog");
            expect(win._frame.getAttribute("aria-label")).toBe("My Widget");
            expect(win._frame.getAttribute("aria-modal")).toBeNull();
        });
    });

    describe("takeFocus", () => {
        test("sets frame zIndex to 10000", () => {
            const win = createTestWindow();

            win.takeFocus();

            expect(win._frame.style.zIndex).toBe("10000");
        });

        test("sets frame opacity to 1", () => {
            const win = createTestWindow();

            win.takeFocus();

            expect(win._frame.style.opacity).toBe("1");
        });

        test("sets sibling windows zIndex to 0", () => {
            const win1 = createTestWindow("T1");
            const win2 = createTestWindow("T2");

            win2.takeFocus();

            expect(win1._frame.style.zIndex).toBe("0");
            expect(win2._frame.style.zIndex).toBe("10000");
        });

        test("notifies the window via onfocused", () => {
            const win = createTestWindow();
            win.onfocused = jest.fn();

            win.takeFocus();

            expect(win.onfocused).toHaveBeenCalledTimes(1);
        });
    });

    describe("isMaximized", () => {
        test("returns false initially", () => {
            const win = createTestWindow();

            expect(win.isMaximized()).toBe(false);
        });

        test("returns true after _maximize", () => {
            const win = createTestWindow();
            win._maximize();

            expect(win.isMaximized()).toBe(true);
        });

        test("returns false after _maximize then _restore", () => {
            const win = createTestWindow();
            win._maximize();
            win._restore();

            expect(win.isMaximized()).toBe(false);
        });
    });

    describe("other public methods", () => {
        test("setPosition sets frame left and top styles", () => {
            const win = createTestWindow();

            win.setPosition(50, 100);

            expect(win._frame.style.left).toBe("50px");
            expect(win._frame.style.top).toBe("100px");
        });

        test("setPosition enforces minimum top of 64", () => {
            const win = createTestWindow();

            win.setPosition(50, 10);

            expect(win._frame.style.top).toBe("64px");
        });

        test("setPosition caches position in _posCache", () => {
            const win = createTestWindow();
            const key = win._key;

            win.setPosition(75, 150);

            expect(window.widgetWindows._posCache[key]).toEqual([75, 150]);
        });

        test("setPosition returns this for chaining", () => {
            const win = createTestWindow();

            const result = win.setPosition(0, 64);

            expect(result).toBe(win);
        });

        test("isVisible returns true initially", () => {
            const win = createTestWindow();

            expect(win.isVisible()).toBe(true);
        });

        test("show sets frame display to block", () => {
            const win = createTestWindow();
            win._frame.style.display = "none";

            win.show();

            expect(win._frame.style.display).toBe("block");
        });

        test("show makes isVisible return true again", () => {
            const win = createTestWindow();
            window.widgetWindows.hideWindow(win._key);
            expect(win.isVisible()).toBe(false);

            win.show();

            expect(win.isVisible()).toBe(true);
        });

        test("clear empties widget and toolbar", () => {
            const win = createTestWindow();
            win._widget.innerHTML = "<p>Content</p>";
            win._toolbar.innerHTML = "<div>Buttons</div>";

            win.clear();

            expect(win._widget.innerHTML).toBe("");
            expect(win._toolbar.innerHTML).toBe("");
        });

        test("clear returns this for chaining", () => {
            const win = createTestWindow();

            expect(win.clear()).toBe(win);
        });

        test("clearScreen empties only widget, not toolbar", () => {
            const win = createTestWindow();
            win._widget.innerHTML = "<p>Widget</p>";
            win._toolbar.innerHTML = "<div>Toolbar</div>";

            win.clearScreen();

            expect(win._widget.innerHTML).toBe("");
            expect(win._toolbar.innerHTML).toBe("<div>Toolbar</div>");
        });

        test("getWidgetBody returns _widget", () => {
            const win = createTestWindow();

            expect(win.getWidgetBody()).toBe(win._widget);
        });

        test("getWidgetFrame returns _frame", () => {
            const win = createTestWindow();

            expect(win.getWidgetFrame()).toBe(win._frame);
        });

        test("_rollup hides body and sets _rolled true", () => {
            const win = createTestWindow();

            win._rollup();

            expect(win._rolled).toBe(true);
            expect(win._body.style.display).toBe("none");
        });

        test("unroll shows body and sets _rolled false", () => {
            const win = createTestWindow();
            win._rollup();

            win.unroll();

            expect(win._rolled).toBe(false);
            expect(win._body.style.display).toBe("flex");
        });

        test("unroll restores maximized viewport dimensions when _maximized is true", () => {
            const win = createTestWindow("testMaximizedRollup");
            const toolbarBottom = window.widgetWindows._getToolbarBottom();
            win._maximize();

            expect(win._maximized).toBe(true);
            expect(win._frame.style.width).toBe("100vw");

            win._rollup();
            expect(win._rolled).toBe(true);
            expect(win._frame.style.width).toBe("auto");
            expect(win._frame.style.height).toBe("auto");
            expect(win._frame.style.minHeight).toBe("0px");

            win.unroll();
            expect(win._rolled).toBe(false);
            expect(win._maximized).toBe(true);
            expect(win._frame.style.width).toBe("100vw");
            expect(win._frame.style.height).toBe(`calc(100vh - ${toolbarBottom}px)`);
            expect(win._frame.style.left).toBe("0px");
            expect(win._frame.style.top).toBe(`${toolbarBottom}px`);
            expect(win._maxminButton.title).toBe("Restore");
        });

        test("unroll restores minHeight and minWidth when window is floating", () => {
            const win = createTestWindow("testFloatingRollup");
            win._rollup();
            expect(win._frame.style.minHeight).toBe("0px");

            win.unroll();
            expect(win._frame.style.minHeight).toBe("420px");
            expect(win._frame.style.minWidth).toBe("470px");
        });

        test("unroll runs the resize callback after restoring frame dimensions", () => {
            const win = createTestWindow("testUnrollResizeCallback");
            win.onresize = jest.fn(() => {
                win._frame.style.minHeight = "372px";
            });
            win._rollup();

            win.unroll();

            expect(win.onresize).toHaveBeenCalledTimes(1);
            expect(win._frame.style.minHeight).toBe("372px");
        });

        test("unroll on narrow screens (<= 600px) does not force minWidth 470px", () => {
            const originalInnerWidth = window.innerWidth;
            window.innerWidth = 390;
            const win = createTestWindow("testNarrowScreenRollup");
            win._rollup();
            win.unroll();

            expect(win._frame.style.minWidth).toBe("0px");
            expect(win._frame.style.maxWidth).toBe("100vw");

            window.innerWidth = originalInnerWidth;
        });

        test("unroll clamps floating window position so it does not extend below viewport", () => {
            const originalInnerHeight = window.innerHeight;
            const originalInnerWidth = window.innerWidth;
            window.innerHeight = 500;
            window.innerWidth = 1024;

            const win = createTestWindow("testUnrollClamp");
            win.setPosition(100, 400);
            expect(win._frame.style.top).toBe("400px");

            win._rollup();
            // Window is rolled up at top: 400px. Now unroll in a 500px tall viewport.
            win.unroll();

            // 500 (innerHeight) - 420 (height) = 80px maxY.
            expect(parseFloat(win._frame.style.top)).toBeLessThanOrEqual(80);
            expect(win._frame.style.top).toBe("80px");

            window.innerHeight = originalInnerHeight;
            window.innerWidth = originalInnerWidth;
        });

        test("_handleResize does not stretch maximized window height while rolled up", () => {
            const win = createTestWindow("testResizeRolledMax");
            const toolbarBottom = window.widgetWindows._getToolbarBottom();
            win._maximize();
            win._rollup();

            window.widgetWindows._handleResize();
            expect(win._frame.style.height).toBe("auto");

            win.unroll();
            expect(win._frame.style.height).toBe(`calc(100vh - ${toolbarBottom}px)`);
        });

        test("destroy removes window elements and deletes key from openWindows", () => {
            const win = createTestWindow("testDestroyKey");
            const key = win._key;
            expect(key in window.widgetWindows.openWindows).toBe(true);

            win.destroy();

            expect(key in window.widgetWindows.openWindows).toBe(false);
            expect(window.widgetWindows.openWindows[key]).toBeUndefined();
        });

        test("sendToCenter uses the fallback height when nav is absent", () => {
            const win = createTestWindow("testCenterKey");
            const nav = document.querySelector("nav");
            const parent = nav?.parentElement;
            if (nav && parent) parent.removeChild(nav);

            const canvasRect = jest
                .spyOn(document.getElementById("myCanvas"), "getBoundingClientRect")
                .mockReturnValue({ width: 200, height: 300 });
            const frameRect = jest
                .spyOn(win._frame, "getBoundingClientRect")
                .mockReturnValue({ width: 100, height: 100 });

            try {
                win.sendToCenter();
                expect(win._frame.style.top).toBe("132px");
            } finally {
                frameRect.mockRestore();
                canvasRect.mockRestore();
                if (nav && parent) parent.appendChild(nav);
            }
        });

        test("sendToCenter preserves a zero nav height", () => {
            const win = createTestWindow("testCenterKey");
            const nav = document.querySelector("nav");
            const parent = nav?.parentElement;
            if (nav && parent) parent.removeChild(nav);

            const zeroNav = document.createElement("nav");
            Object.defineProperty(zeroNav, "offsetHeight", { value: 0 });
            document.body.appendChild(zeroNav);

            const canvasRect = jest
                .spyOn(document.getElementById("myCanvas"), "getBoundingClientRect")
                .mockReturnValue({ width: 200, height: 300 });
            const frameRect = jest
                .spyOn(win._frame, "getBoundingClientRect")
                .mockReturnValue({ width: 100, height: 100 });

            try {
                win.sendToCenter();
                expect(win._frame.style.top).toBe("100px");
            } finally {
                frameRect.mockRestore();
                canvasRect.mockRestore();
                zeroNav.remove();
                if (nav && parent) parent.appendChild(nav);
            }
        });
    });

    describe("widgetWindows global functions", () => {
        test("keeps floating windows above the toolbar in play-only mode", () => {
            const style = document.createElement("style");
            style.textContent = fs.readFileSync(
                path.resolve(__dirname, "../../../css/play-only-mode.css"),
                "utf8"
            );
            document.head.appendChild(style);
            document.documentElement.classList.add("play-only");
            nav.id = "toolbars";
            nav.style.position = "fixed";
            nav.style.zIndex = "1001";

            try {
                expect(Number(getComputedStyle(floatingWindows).zIndex)).toBeGreaterThan(
                    Number(getComputedStyle(nav).zIndex)
                );
            } finally {
                style.remove();
                document.documentElement.classList.remove("play-only");
                nav.removeAttribute("id");
                nav.style.removeProperty("position");
                nav.style.removeProperty("z-index");
            }
        });

        test("windowFor creates and returns a window", () => {
            const widget = { blockNo: 900 };
            const win = windowFor(widget, "Global Test");

            expect(win).toBeDefined();
            expect(window.widgetWindows.openWindows[900]).toBe(win);
        });

        test("windowFor returns existing window on second call", () => {
            const widget = { blockNo: 901 };
            const win1 = windowFor(widget, "Widget");
            const win2 = windowFor(widget, "Widget");

            expect(win1).toBe(win2);
        });

        test("isOpen returns truthy for open windows", () => {
            const widget = { blockNo: 902 };
            windowFor(widget, "Test");

            expect(isOpen(902)).toBeTruthy();
        });

        test("isOpen returns false for non-existent windows", () => {
            expect(isOpen("nonexistent")).toBe(false);
        });

        test("windowFor uses saveAs as key when blockNo is missing", () => {
            const widget = {};
            const win = windowFor(widget, "Title", "mySaveKey");

            expect(window.widgetWindows.openWindows["mySaveKey"]).toBe(win);
        });

        test("windowFor uses title as key when blockNo and saveAs are missing", () => {
            const widget = {};
            const win = windowFor(widget, "FallbackTitle");

            expect(window.widgetWindows.openWindows["FallbackTitle"]).toBe(win);
        });

        test("windowFor falls back to saveAs when widget.blockNo is null", () => {
            const widget = { blockNo: null };
            const win = windowFor(widget, "Title", "mySaveKey");

            expect(window.widgetWindows.openWindows["mySaveKey"]).toBe(win);
            expect(window.widgetWindows.openWindows[null]).toBeUndefined();
        });

        test("windowFor falls back to title when widget.blockNo is null and saveAs is missing", () => {
            const widget = { blockNo: null };
            const win = windowFor(widget, "FallbackTitle");

            expect(window.widgetWindows.openWindows["FallbackTitle"]).toBe(win);
            expect(window.widgetWindows.openWindows[null]).toBeUndefined();
        });

        test("windowFor prevents window collision between multiple widgets with blockNo: null", () => {
            const widgetA = { blockNo: null };
            const widgetB = { blockNo: null };
            const winA = windowFor(widgetA, "WidgetA", "saveA");
            const winB = windowFor(widgetB, "WidgetB", "saveB");

            expect(winA).not.toBe(winB);
            expect(window.widgetWindows.openWindows["saveA"]).toBe(winA);
            expect(window.widgetWindows.openWindows["saveB"]).toBe(winB);
            expect(window.widgetWindows.openWindows[null]).toBeUndefined();
        });

        test("windowFor preserves blockNo when it is 0", () => {
            const widget = { blockNo: 0 };
            const win = windowFor(widget, "ZeroBlockWidget");

            expect(window.widgetWindows.openWindows[0]).toBe(win);
        });
    });

    describe("_handleGlobalMouseDown and focus management", () => {
        test("focuses clicked window and dims other windows", () => {
            const win1 = createTestWindow("Window 1");
            const win2 = createTestWindow("Window 2");

            // win2 was created last so it took focus initially
            expect(window.widgetWindows.focused).toBe(win2);

            // Simulate mousedown inside win1
            const clickEvent = new MouseEvent("mousedown", { bubbles: true });
            win1._frame.dispatchEvent(clickEvent);

            expect(window.widgetWindows.focused).toBe(win1);
            expect(win1._frame.style.opacity).toBe("1");
            expect(win1._frame.style.zIndex).toBe("10000");
            expect(win2._frame.style.opacity).toBe("0.7");
            expect(win2._frame.style.zIndex).toBe("0");
        });

        test("switches focus back to another window when clicked", () => {
            const win1 = createTestWindow("Window 1");
            const win2 = createTestWindow("Window 2");

            win1._frame.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
            expect(window.widgetWindows.focused).toBe(win1);

            win2._widget.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
            expect(window.widgetWindows.focused).toBe(win2);
            expect(win2._frame.style.opacity).toBe("1");
            expect(win2._frame.style.zIndex).toBe("10000");
            expect(win1._frame.style.opacity).toBe("0.7");
            expect(win1._frame.style.zIndex).toBe("0");
        });

        test("notifies the clicked window via onfocused", () => {
            const win1 = createTestWindow("Window 1");
            const win2 = createTestWindow("Window 2");
            win1.onfocused = jest.fn();
            win2.onfocused = jest.fn();

            win1._frame.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));

            expect(win1.onfocused).toHaveBeenCalledTimes(1);
            expect(win2.onfocused).not.toHaveBeenCalled();
        });

        test("notifies the window that loses focus via onblurred", () => {
            const win1 = createTestWindow("Window 1");
            const win2 = createTestWindow("Window 2");
            win1.onblurred = jest.fn();
            win2.onblurred = jest.fn();

            win1._frame.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));

            expect(win2.onblurred).toHaveBeenCalledTimes(1);
            expect(win1.onblurred).not.toHaveBeenCalled();
        });

        test("notifies the focused window when clicking outside all windows", () => {
            const win1 = createTestWindow("Window 1");
            win1.onblurred = jest.fn();

            canvas.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));

            expect(win1.onblurred).toHaveBeenCalledTimes(1);
        });

        test("clears focus and dims all windows when clicking outside all windows", () => {
            const win1 = createTestWindow("Window 1");
            const win2 = createTestWindow("Window 2");

            expect(window.widgetWindows.focused).toBe(win2);

            // Simulate clicking on canvas / document body
            canvas.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));

            expect(window.widgetWindows.focused).toBeNull();
            expect(win1._frame.style.opacity).toBe("0.7");
            expect(win1._frame.style.zIndex).toBe("0");
            expect(win2._frame.style.opacity).toBe("0.7");
            expect(win2._frame.style.zIndex).toBe("0");
        });

        test("preserves focus when clicking inside toolbar", () => {
            const toolbars = document.createElement("div");
            toolbars.id = "toolbars";
            document.body.appendChild(toolbars);

            try {
                const win1 = createTestWindow("Window 1");
                const win2 = createTestWindow("Window 2");

                win1._frame.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
                expect(window.widgetWindows.focused).toBe(win1);

                toolbars.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));

                expect(window.widgetWindows.focused).toBe(win1);
                expect(win1._frame.style.opacity).toBe("1");
                expect(win1._frame.style.zIndex).toBe("10000");
            } finally {
                toolbars.remove();
            }
        });

        test("preserves focus when clicking a widget pie menu", () => {
            const pieMenu = document.createElement("div");
            pieMenu.id = "wheelDivptm";
            const slice = document.createElement("span");
            pieMenu.appendChild(slice);
            document.body.appendChild(pieMenu);

            try {
                const win1 = createTestWindow("Window 1");
                const win2 = createTestWindow("Window 2");

                win1._frame.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
                expect(window.widgetWindows.focused).toBe(win1);

                slice.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));

                expect(window.widgetWindows.focused).toBe(win1);
                expect(win1._frame.style.opacity).toBe("1");
                expect(win1._frame.style.zIndex).toBe("10000");
                expect(win2._frame.style.opacity).toBe("0.7");
            } finally {
                pieMenu.remove();
            }
        });

        test("Escape leaves the focused window open while its pie menu is showing", () => {
            const pieMenu = document.createElement("div");
            pieMenu.id = "wheelDivptm";
            document.body.appendChild(pieMenu);

            try {
                const win = createTestWindow("Window 1");
                const closeSpy = jest.spyOn(win, "onclose");

                const escape = () =>
                    document.dispatchEvent(
                        new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
                    );

                pieMenu.style.display = "";
                escape();
                expect(closeSpy).not.toHaveBeenCalled();

                pieMenu.style.display = "none";
                escape();
                expect(closeSpy).toHaveBeenCalledTimes(1);
            } finally {
                pieMenu.remove();
            }
        });

        test("Escape leaves the focused window open while the Mode widget pie menu is showing", () => {
            const wheelDiv = document.createElement("div");
            wheelDiv.id = "wheelDiv";
            document.body.appendChild(wheelDiv);

            try {
                const win = createTestWindow("Window 1");
                const closeSpy = jest.spyOn(win, "onclose");

                const escape = () =>
                    document.dispatchEvent(
                        new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
                    );

                wheelDiv.style.display = "";
                escape();
                expect(closeSpy).not.toHaveBeenCalled();

                wheelDiv.style.display = "none";
                escape();
                expect(closeSpy).toHaveBeenCalledTimes(1);
            } finally {
                wheelDiv.remove();
            }
        });

        test("Escape key closes only the currently focused window", () => {
            const win1 = createTestWindow("Window 1");
            const win2 = createTestWindow("Window 2");

            const closeSpy1 = jest.spyOn(win1, "onclose");
            const closeSpy2 = jest.spyOn(win2, "onclose");

            // Focus win1
            win1._frame.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
            expect(window.widgetWindows.focused).toBe(win1);

            const escEvent = new KeyboardEvent("keydown", { key: "Escape", bubbles: true });
            document.dispatchEvent(escEvent);

            expect(closeSpy1).toHaveBeenCalledTimes(1);
            expect(closeSpy2).not.toHaveBeenCalled();
        });

        test("Cmd/Ctrl+Shift+M maximizes only the currently focused window", () => {
            const win1 = createTestWindow("Window 1");
            const win2 = createTestWindow("Window 2");

            win1._frame.dispatchEvent(new MouseEvent("mousedown", { bubbles: true }));
            const maxEvent = new KeyboardEvent("keydown", {
                code: "KeyM",
                ctrlKey: true,
                shiftKey: true,
                bubbles: true
            });
            document.dispatchEvent(maxEvent);

            expect(win1.isMaximized()).toBe(true);
            expect(win2.isMaximized()).toBe(false);
        });

        test("ignores shortcuts when focus is inside an input, textarea, or contenteditable element", () => {
            const win = createTestWindow();
            win.onclose = jest.fn();
            window.widgetWindows.focused = win;

            const input = document.createElement("input");
            const textarea = document.createElement("textarea");
            const contentEditable = document.createElement("div");
            contentEditable.contentEditable = "true";

            document.body.append(input, textarea, contentEditable);

            [input, textarea, contentEditable].forEach(element => {
                element.focus();
                const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true });
                document.dispatchEvent(event);
            });

            expect(win.onclose).not.toHaveBeenCalled();

            input.remove();
            textarea.remove();
            contentEditable.remove();
        });

        test("ignores shortcuts when event has repeat flag", () => {
            const win = createTestWindow();
            win.onclose = jest.fn();
            window.widgetWindows.focused = win;

            const event = new KeyboardEvent("keydown", {
                key: "Escape",
                repeat: true,
                bubbles: true
            });
            document.dispatchEvent(event);

            expect(win.onclose).not.toHaveBeenCalled();
        });
    });

    describe("window dragging and mouse handlers", () => {
        test("sets and clears draggingWindow on mouse move and mouse up", () => {
            const win = createTestWindow("Drag Window");
            win._docMouseMoveHandler = jest.fn();
            win._dragTopHandler = jest.fn();
            window.widgetWindows.draggingWindow = win;

            const moveEvent = new MouseEvent("mousemove", { clientX: 100, clientY: 150 });
            document.dispatchEvent(moveEvent);
            expect(win._docMouseMoveHandler).toHaveBeenCalledWith(moveEvent);

            const upEvent = new MouseEvent("mouseup");
            document.dispatchEvent(upEvent);
            expect(win._dragTopHandler).toHaveBeenCalledWith(upEvent);
            expect(window.widgetWindows.draggingWindow).toBeNull();
        });

        test("recalculates _dx and _dy after restoring a maximized window during drag", () => {
            const win = createTestWindow("MaxDrag Window");
            win._maximize();

            // Stale offsets from the maximized state
            win._dx = 999;
            win._dy = 999;

            const moveEvent = { clientX: 200, clientY: 300, preventDefault: jest.fn() };
            win._docMouseMoveHandler(moveEvent);

            // After restore, _maximized should be false
            expect(win._maximized).toBe(false);
            // _dx and _dy should have been recalculated (no longer 999)
            expect(win._dx).not.toBe(999);
            expect(win._dy).not.toBe(999);
        });

        test("_dragTopHandler maximizes at the visible auxiliary toolbar boundary", () => {
            const { toolbars } = createToolbarLayout("block");

            try {
                const win = createTestWindow();
                const event = {
                    preventDefault: jest.fn()
                };

                win.onmaximize = jest.fn();
                win._frame.style.top = "128px";

                win._dragTopHandler(event);

                expect(win._maximized).toBe(true);
                expect(win._frame.style.top).toBe("128px");
                expect(win.onmaximize).toHaveBeenCalledTimes(1);
                expect(event.preventDefault).toHaveBeenCalledTimes(1);
            } finally {
                toolbars.remove();
            }
        });
    });

    describe("window visibility and management helpers", () => {
        test("hideAllWindows hides all frames and resets focused", () => {
            const win1 = createTestWindow("Win 1");
            const win2 = createTestWindow("Win 2");
            window.widgetWindows.focused = win1;

            win1._overlay(true);

            window.widgetWindows.hideAllWindows();

            expect(win1._frame.style.display).toBe("none");
            expect(win2._frame.style.display).toBe("none");
            expect(win1.isVisible()).toBe(false);
            expect(win2.isVisible()).toBe(false);
            expect(win1._frame.style.zIndex).toBe("10");
            expect(win1._overlayframe.style.zIndex).toBe("-1");
            expect(win1._overlayframe.style.backgroundColor).toBe("transparent");
            expect(window.widgetWindows.focused).toBeNull();
        });

        test("hideWindow hides specific window and resets focus if focused", () => {
            const win = createTestWindow("Target Win");
            window.widgetWindows.focused = win;

            window.widgetWindows.hideWindow(win._key);

            expect(win._frame.style.display).toBe("none");
            expect(win.isVisible()).toBe(false);
            expect(window.widgetWindows.focused).toBeNull();
        });

        test("closeWindow calls close on the named window", () => {
            const win = createTestWindow("Close Target");
            win.close = jest.fn();

            window.widgetWindows.closeWindow(win._key);

            expect(win.close).toHaveBeenCalledTimes(1);
        });

        test("showWindows restores display block on all open windows", () => {
            const win1 = createTestWindow("Show 1");
            const win2 = createTestWindow("Show 2");
            win1._frame.style.display = "none";
            win2._frame.style.display = "none";

            window.widgetWindows.showWindows();

            expect(win1._frame.style.display).toBe("block");
            expect(win2._frame.style.display).toBe("block");
            expect(win1.isVisible()).toBe(true);
            expect(win2.isVisible()).toBe(true);
        });

        test("clear calls onclose on the named window", () => {
            const win = createTestWindow("Clear Target");
            win.onclose = jest.fn();

            window.widgetWindows.clear(win._key);

            expect(win.onclose).toHaveBeenCalledTimes(1);
        });

        test("windowFor restores a saved position instead of centering", () => {
            const widget = { blockNo: 99 };
            const win = windowFor(widget, "Saved Position", undefined, true);
            win.setPosition(123, 200);
            win.destroy();

            const reopened = windowFor(widget, "Saved Position", undefined, true);

            expect(reopened._frame.style.left).toBe("123px");
            expect(reopened._frame.style.top).toBe("200px");
        });

        test("windowFor centers a window that has no saved position", () => {
            const widget = { blockNo: 98 };

            const win = windowFor(widget, "Fresh Window", undefined, true);

            expect(win._frame.style.left).toBe("200px");
            expect(win._frame.style.top).toBe("140px");
        });

        test("windowFor keeps a restored position when the widget centers itself", () => {
            const widget = { blockNo: 97 };
            const win = windowFor(widget, "Self Centering", undefined, true);
            win.setPosition(140, 220);
            win.destroy();

            const reopened = windowFor(widget, "Self Centering", undefined, true);
            reopened.sendToCenter();

            expect(reopened._frame.style.left).toBe("140px");
            expect(reopened._frame.style.top).toBe("220px");
        });

        test("windowFor keeps a restored position when the widget centers itself twice", () => {
            const widget = { blockNo: 93 };
            const win = windowFor(widget, "Double Centering", undefined, true);
            win.setPosition(160, 240);
            win.destroy();

            const reopened = windowFor(widget, "Double Centering", undefined, true);
            reopened.sendToCenter();
            reopened.sendToCenter();

            expect(reopened._frame.style.left).toBe("160px");
            expect(reopened._frame.style.top).toBe("240px");
        });

        test("windowFor centers a restored window after a title bar interaction", () => {
            const widget = { blockNo: 92 };
            const win = windowFor(widget, "Interactive Centering", undefined, true);
            win.setPosition(180, 260);
            win.destroy();

            const reopened = windowFor(widget, "Interactive Centering", undefined, true);
            reopened._nonclose.dispatchEvent(
                new MouseEvent("mousedown", { bubbles: true, clientX: 10, clientY: 10 })
            );
            reopened.sendToCenter();

            expect(reopened._frame.style.left).toBe("200px");
            expect(reopened._frame.style.top).toBe("140px");
        });

        test("windowFor clamps a restored position to the viewport", () => {
            const widget = { blockNo: 96 };
            window.widgetWindows._posCache[96] = [5000, 5000];

            const win = windowFor(widget, "Offscreen Window", undefined, true);

            expect(win._frame.style.left).toBe(`${window.innerWidth - 470}px`);
            expect(win._frame.style.top).toBe(`${window.innerHeight - 420}px`);
        });

        test("windowFor restores a position saved at the top edge", () => {
            const widget = { blockNo: 95 };
            window.widgetWindows._posCache[95] = [120, 64];

            const win = windowFor(widget, "Maximized Window", undefined, true);

            expect(win._frame.style.left).toBe("120px");
            expect(win._frame.style.top).toBe("64px");
        });

        test("windowFor restores and applies saved maximized state", () => {
            const widget = { blockNo: 94 };
            window.widgetWindows._posCache[94] = [120, 64];
            window.widgetWindows._maximizedCache[94] = true;

            const win = windowFor(widget, "Maximized Window", undefined, true);

            expect(win._maximized).toBe(true);
            expect(window.widgetWindows._maximizedCache[94]).toBe(true);

            // Restoring returns to the saved coordinates
            win._restore();
            expect(win._frame.style.left).toBe("120px");
            expect(win._frame.style.top).toBe("64px");
            expect(window.widgetWindows._maximizedCache[94]).toBe(false);
        });
    });

    describe("locale configuration and additional widget controls", () => {
        test("configures column layout when language is Japanese", () => {
            window.localStorage.languagePreference = "ja";
            const win = createTestWindow("Japanese Widget");

            expect(win._body.style.flexDirection).toBe("column");
            expect(win._toolbar.style.display).toBe("flex");
            window.localStorage.languagePreference = "en";
        });

        test("addRangeSlider creates configured range input element", () => {
            const win = createTestWindow();
            const slider = win.addRangeSlider(466.16, null, 220, 880, "custom-slider");

            expect(slider.type).toBe("range");
            expect(slider.step).toBe("any");
            expect(slider.min).toBe("220");
            expect(slider.max).toBe("880");
            expect(slider.value).toBe("466.16");
            expect(slider.className).toBe("custom-slider");
        });

        test("addRangeSlider honors explicit step parameter", () => {
            const win = createTestWindow();
            const slider = win.addRangeSlider(50, null, 0, 100, "stepped-slider", 5);

            expect(slider.step).toBe("5");
            expect(slider.value).toBe("50");
        });

        test("rollup button click toggles rollup and unroll state", () => {
            const win = createTestWindow();
            const clickEvent = new MouseEvent("click", { bubbles: true, cancelable: true });

            win._rollButton.dispatchEvent(clickEvent);
            expect(win._rolled).toBe(true);

            win._rollButton.dispatchEvent(clickEvent);
            expect(win._rolled).toBe(false);
        });

        test("maxminButton title updates on maximize and restore", () => {
            const win = createTestWindow("Test Window");
            expect(win._maxminButton).toBeDefined();
            expect(win._maxminButton.title).toBe("Maximize window");

            win._maximize();
            expect(win._maxminButton.title).toBe("Restore");

            win._restore();
            expect(win._maxminButton.title).toBe("Maximize window");
        });
    });

    describe("closeBlkWidgets()", () => {
        beforeEach(() => {
            window.widgetWindows.openWindows = {};
            window.widgetWindows.closeWindow = jest.fn();
            window.widgetWindows.hideAllWindows = jest.fn();
            window.widgetWindows.hideWindow = jest.fn();
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it("closes matching widget by name", () => {
            const mockElement = { textContent: "TestWidget", id: "" };

            jest.spyOn(document, "getElementsByClassName").mockReturnValue([mockElement]);

            window.widgetWindows.closeBlkWidgets("TestWidget");

            expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("TestWidget");
        });

        it("closes widget directly using key lookup from openWindows", () => {
            window.widgetWindows.openWindows = {
                "custom mode": { close: jest.fn() }
            };

            window.widgetWindows.closeBlkWidgets("custom mode");

            expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("custom mode");
        });

        it("closes widget using mapped key", () => {
            window.widgetWindows.openWindows = {
                "pitch drum": { close: jest.fn() }
            };

            window.widgetWindows.closeBlkWidgets("pitch drum");

            expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("pitch drum");
        });

        it("closes pitch slider using mapped key 'slider'", () => {
            window.widgetWindows.openWindows = {
                slider: { close: jest.fn() }
            };

            window.widgetWindows.closeBlkWidgets("pitch slider");

            expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("slider");
        });

        it("closes music keyboard, pitch staircase, and status using mapped keys", () => {
            window.widgetWindows.openWindows = {
                "music keyboard": { close: jest.fn() },
                "pitch staircase": { close: jest.fn() },
                "status": { close: jest.fn() }
            };

            window.widgetWindows.closeBlkWidgets("music keyboard");
            expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("music keyboard");

            window.widgetWindows.closeBlkWidgets("pitch staircase");
            expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("pitch staircase");

            window.widgetWindows.closeBlkWidgets("status");
            expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("status");
        });

        it("closes sampler using mapped key 'sampler'", () => {
            window.widgetWindows.openWindows = {
                sampler: { close: jest.fn() }
            };

            window.widgetWindows.closeBlkWidgets("sampler");

            expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("sampler");
        });

        it("closes LEGO Bricks widget using mapped key 'LEGO Bricks'", () => {
            window.widgetWindows.openWindows = {
                "LEGO Bricks": { close: jest.fn() }
            };

            window.widgetWindows.closeBlkWidgets("LEGO Bricks");

            expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("LEGO Bricks");
        });

        it("closes timbre and phrase maker using mapped keys", () => {
            window.widgetWindows.openWindows = {
                "timbre": { close: jest.fn() },
                "phrase maker": { close: jest.fn() }
            };

            window.widgetWindows.closeBlkWidgets("timbre");
            expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("timbre");

            window.widgetWindows.closeBlkWidgets("phrase maker");
            expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("phrase maker");
        });

        it("closes widgets when receiving localized block titles", () => {
            const originalI18n = global._;
            const translations = {
                "pitch slider": "control deslizante de tono",
                "music keyboard": "teclado musical",
                "pitch staircase": "escalera de tono",
                "status": "estado",
                "sampler": "muestreador",
                "timbre": "timbre traducido",
                "phrase maker": "creador de frases"
            };
            global._ = jest.fn(str => translations[str] || str);

            window.widgetWindows.openWindows = {
                "slider": { close: jest.fn() },
                "pitch staircase": { close: jest.fn() },
                "status": { close: jest.fn() },
                "sampler": { close: jest.fn() },
                "timbre": { close: jest.fn() },
                "phrase maker": { close: jest.fn() }
            };
            windowFor({ blockNo: 7 }, "music keyboard");

            try {
                window.widgetWindows.closeBlkWidgets("control deslizante de tono");
                expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("slider");

                window.widgetWindows.closeBlkWidgets("teclado musical");
                expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("7");

                window.widgetWindows.closeBlkWidgets("escalera de tono");
                expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("pitch staircase");

                window.widgetWindows.closeBlkWidgets("estado");
                expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("status");

                window.widgetWindows.closeBlkWidgets("muestreador");
                expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("sampler");

                window.widgetWindows.closeBlkWidgets("timbre traducido");
                expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("timbre");

                window.widgetWindows.closeBlkWidgets("creador de frases");
                expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("phrase maker");
            } finally {
                global._ = originalI18n;
            }
        });

        it("closes widget by matching element ID when display title changes", () => {
            const mockElement = {
                textContent: "C MAJOR",
                id: "custom modeWidgetID"
            };

            jest.spyOn(document, "getElementsByClassName").mockReturnValue([mockElement]);

            window.widgetWindows.closeBlkWidgets("custom mode");

            expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("custom mode");
        });

        it("does nothing if no match found", () => {
            jest.spyOn(document, "getElementsByClassName").mockReturnValue([
                { textContent: "OtherWidget", id: "" }
            ]);

            window.widgetWindows.closeBlkWidgets("TestWidget");

            expect(window.widgetWindows.closeWindow).not.toHaveBeenCalled();
        });
    });

    describe("isReinitWidgetTitle()", () => {
        it("recognizes titles used by open-widget stack reinitialization", () => {
            expect(window.widgetWindows.isReinitWidgetTitle("tempo")).toBe(true);
            expect(window.widgetWindows.isReinitWidgetTitle("LEGO Bricks")).toBe(true);
            expect(window.widgetWindows.isReinitWidgetTitle("arpeggio")).toBe(true);
            expect(window.widgetWindows.isReinitWidgetTitle("not a widget")).toBe(false);
        });

        it("keeps REINIT_WIDGET_TITLES as the single lookup source", () => {
            expect(window.widgetWindows.REINIT_WIDGET_TITLES.has("custom mode")).toBe(true);
            expect(window.widgetWindows.REINIT_WIDGET_TITLES.has("mode")).toBe(true);
            expect(window.widgetWindows.REINIT_WIDGET_TITLES.has("sampler")).toBe(false);
        });

        it("recognizes a localized title that differs from the English registry entry", () => {
            // Temporarily replace _ with a translator that maps "pitch drum"
            // to its German equivalent, simulating a non-English locale.
            const originalTranslate = global._;

            try {
                global._ = str => (str === "pitch drum" ? "Tonhöhen-Schlagzeug" : str);

                // The localized form should be recognized…
                expect(window.widgetWindows.isReinitWidgetTitle("Tonhöhen-Schlagzeug")).toBe(true);
                // …while the raw English string is no longer a match under this locale.
                expect(window.widgetWindows.isReinitWidgetTitle("pitch drum")).toBe(false);
            } finally {
                global._ = originalTranslate;
            }
        });
    });

    describe("Global Keydown Listeners & Shortcuts", () => {
        beforeEach(() => {
            if (window.widgetWindows._handleGlobalKeyDown) {
                document.removeEventListener(
                    "keydown",
                    window.widgetWindows._handleGlobalKeyDown,
                    true
                );
            }
            window.widgetWindows._globalListenersInitialized = false;
        });

        test("registers keydown event listener in _initGlobalListeners", () => {
            const addSpy = jest.spyOn(document, "addEventListener");
            window.widgetWindows._globalListenersInitialized = false;
            window.widgetWindows._initGlobalListeners();

            expect(addSpy).toHaveBeenCalledWith("keydown", expect.any(Function), true);
            addSpy.mockRestore();
        });

        test("pressing Escape closes the focused window", () => {
            window.widgetWindows._initGlobalListeners();
            const win = createTestWindow();
            win.onclose = jest.fn();
            window.widgetWindows.focused = win;

            const escapeEvent = new KeyboardEvent("keydown", { key: "Escape", bubbles: true });
            document.dispatchEvent(escapeEvent);

            expect(win.onclose).toHaveBeenCalledTimes(1);
        });

        test("pressing Cmd/Ctrl+Shift+M toggles maximize on focused window", () => {
            window.widgetWindows._initGlobalListeners();
            const win = createTestWindow();
            win._fullscreenEnabled = true;
            win._maximize = jest.fn();
            win.onmaximize = jest.fn();
            win.takeFocus = jest.fn();
            window.widgetWindows.focused = win;

            const maxEvent = new KeyboardEvent("keydown", {
                code: "KeyM",
                ctrlKey: true,
                shiftKey: true,
                bubbles: true
            });
            document.dispatchEvent(maxEvent);

            expect(win._maximize).toHaveBeenCalledTimes(1);
            expect(win.onmaximize).toHaveBeenCalledTimes(1);
        });

        test("ignores shortcut when e.repeat is true", () => {
            window.widgetWindows._initGlobalListeners();
            const win = createTestWindow();
            win.onclose = jest.fn();
            window.widgetWindows.focused = win;

            const repeatEvent = new KeyboardEvent("keydown", {
                key: "Escape",
                repeat: true,
                bubbles: true
            });
            document.dispatchEvent(repeatEvent);

            expect(win.onclose).not.toHaveBeenCalled();
        });

        test("ignores shortcut when focus is inside an input, textarea, or contenteditable element", () => {
            window.widgetWindows._initGlobalListeners();
            const win = createTestWindow();
            win.onclose = jest.fn();
            window.widgetWindows.focused = win;

            const inputEl = document.createElement("input");
            document.body.appendChild(inputEl);
            inputEl.focus();

            const escapeEvent = new KeyboardEvent("keydown", { key: "Escape", bubbles: true });
            document.dispatchEvent(escapeEvent);

            expect(win.onclose).not.toHaveBeenCalled();

            document.body.removeChild(inputEl);
        });

        test("does not maximize when _fullscreenEnabled is false", () => {
            window.widgetWindows._initGlobalListeners();
            const win = createTestWindow();
            win._fullscreenEnabled = false;
            win._maximize = jest.fn();
            win.onmaximize = jest.fn();
            window.widgetWindows.focused = win;

            const maxEvent = new KeyboardEvent("keydown", {
                code: "KeyM",
                ctrlKey: true,
                shiftKey: true,
                bubbles: true
            });
            document.dispatchEvent(maxEvent);

            expect(win._maximize).not.toHaveBeenCalled();
            expect(win.onmaximize).not.toHaveBeenCalled();
        });

        test("restores window when Cmd/Ctrl+Shift+M is pressed on maximized window", () => {
            window.widgetWindows._initGlobalListeners();
            const win = createTestWindow();
            win._fullscreenEnabled = true;
            win._maximized = true;
            win._restore = jest.fn();
            win.sendToCenter = jest.fn();
            win.takeFocus = jest.fn();
            win.onmaximize = jest.fn();
            window.widgetWindows.focused = win;

            const maxEvent = new KeyboardEvent("keydown", {
                code: "KeyM",
                metaKey: true,
                shiftKey: true,
                bubbles: true
            });
            document.dispatchEvent(maxEvent);

            expect(win._restore).toHaveBeenCalledTimes(1);
            expect(win.sendToCenter).toHaveBeenCalledTimes(1);
            expect(win.onmaximize).toHaveBeenCalledTimes(1);
        });
    });

    describe("Window Control Button Keyboard Accessibility", () => {
        test("closes window when Enter or Space is pressed on closeButton", () => {
            const win = createTestWindow();
            win.onclose = jest.fn();

            expect(win._closeButton).toBeDefined();
            expect(win._closeButton.getAttribute("role")).toBe("button");
            expect(win._closeButton.getAttribute("tabindex")).toBe("0");

            const enterEvent = new KeyboardEvent("keydown", {
                key: "Enter",
                bubbles: true,
                cancelable: true
            });
            win._closeButton.dispatchEvent(enterEvent);
            expect(win.onclose).toHaveBeenCalledTimes(1);

            const spaceEvent = new KeyboardEvent("keydown", {
                key: " ",
                bubbles: true,
                cancelable: true
            });
            win._closeButton.dispatchEvent(spaceEvent);
            expect(win.onclose).toHaveBeenCalledTimes(2);

            const arrowEvent = new KeyboardEvent("keydown", {
                key: "ArrowDown",
                bubbles: true,
                cancelable: true
            });
            win._closeButton.dispatchEvent(arrowEvent);
            expect(win.onclose).toHaveBeenCalledTimes(2);
        });

        test("toggles rollup/unroll when Enter or Space is pressed on rollButton", () => {
            const win = createTestWindow();
            expect(win._rollButton).toBeDefined();
            expect(win._rollButton.getAttribute("role")).toBe("button");
            expect(win._rollButton.getAttribute("tabindex")).toBe("0");

            expect(win._rolled).toBe(false);

            // Press Enter to roll up
            const enterEvent = new KeyboardEvent("keydown", {
                key: "Enter",
                bubbles: true,
                cancelable: true
            });
            win._rollButton.dispatchEvent(enterEvent);

            expect(win._rolled).toBe(true);
            expect(win._body.style.display).toBe("none");

            // Press Space to unroll
            const spaceEvent = new KeyboardEvent("keydown", {
                key: " ",
                bubbles: true,
                cancelable: true
            });
            win._rollButton.dispatchEvent(spaceEvent);

            expect(win._rolled).toBe(false);
            expect(win._body.style.display).toBe("flex");
        });

        test("toggles maximize/restore when Enter or Space is pressed on maxminButton", () => {
            const win = createTestWindow("Fullscreen Window", true);
            expect(win._maxminButton).toBeDefined();
            expect(win._maxminButton.getAttribute("role")).toBe("button");
            expect(win._maxminButton.getAttribute("tabindex")).toBe("0");

            expect(win._maximized).toBe(false);

            // Press Enter to maximize
            const enterEvent = new KeyboardEvent("keydown", {
                key: "Enter",
                bubbles: true,
                cancelable: true
            });
            win._maxminButton.dispatchEvent(enterEvent);

            expect(win._maximized).toBe(true);

            // Press Space to restore
            const spaceEvent = new KeyboardEvent("keydown", {
                key: " ",
                bubbles: true,
                cancelable: true
            });
            win._maxminButton.dispatchEvent(spaceEvent);

            expect(win._maximized).toBe(false);
        });

        test("orders titlebar focus sequence as close, maximize, then minimize", () => {
            const win = createTestWindow("Fullscreen Window", true);
            const buttons = Array.from(win._drag.querySelectorAll('.wftButton[tabindex="0"]'));

            expect(buttons).toEqual([win._closeButton, win._maxminButton, win._rollButton]);
        });

        test("keeps keyboard focus on visible rollButton after minimizing via keyboard", () => {
            const win = createTestWindow("Fullscreen Window", true);
            win._rollButton.focus();
            expect(document.activeElement).toBe(win._rollButton);

            win._rollButton.dispatchEvent(
                new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })
            );

            expect(win._rolled).toBe(true);
            expect(win._body.style.display).toBe("none");
            expect(win._frame.style.display).not.toBe("none");
            expect(win._drag.style.display).not.toBe("none");
            expect(win._rollButton.style.display).not.toBe("none");
            expect(win._rollButton.style.visibility).not.toBe("hidden");
            expect(win._rollButton.style.opacity).not.toBe("0");
            const rollStyle = window.getComputedStyle(win._rollButton);
            expect(rollStyle.display).not.toBe("none");
            expect(rollStyle.visibility).not.toBe("hidden");
            expect(rollStyle.opacity).not.toBe("0");
            expect(document.activeElement).toBe(win._rollButton);
            expect(win._rollButton.getAttribute("aria-expanded")).toBe("false");
        });

        test("ignores repeated keydown events when activation key is held down", () => {
            const win = createTestWindow();
            win.onclose = jest.fn();

            const repeatEvent = new KeyboardEvent("keydown", {
                key: "Enter",
                repeat: true,
                bubbles: true,
                cancelable: true
            });
            win._closeButton.dispatchEvent(repeatEvent);

            expect(win.onclose).not.toHaveBeenCalled();
        });

        test("restores focus to previously focused element when window closes", () => {
            const externalButton = document.createElement("button");
            document.body.appendChild(externalButton);
            externalButton.focus();

            const win = createTestWindow();
            win._closeButton.focus();
            expect(document.activeElement).toBe(win._closeButton);

            win.destroy();

            expect(document.activeElement).toBe(externalButton);
            document.body.removeChild(externalButton);
        });

        test("transfers focus to remaining open window when closed with multiple open windows", () => {
            const win1 = createTestWindow("First Window");
            const win2 = createTestWindow("Second Window");

            win2._closeButton.focus();
            expect(document.activeElement).toBe(win2._closeButton);

            win2.destroy();

            expect(window.widgetWindows.focused).toBe(win1);
        });
    });

    describe("Widget position persistence across reloads (#10441)", () => {
        const STORAGE_KEY = "mb_widgetWindowLayout";

        beforeEach(() => {
            localStorage.removeItem(STORAGE_KEY);
            window.widgetWindows._posCache = {};
            window.widgetWindows._maximizedCache = {};
        });

        test("setPosition persists layout to localStorage", () => {
            const win = createTestWindow("persist-pos");
            win.setPosition(200, 300);

            const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
            expect(stored).toBeTruthy();
            expect(stored.positions[win._key]).toEqual([200, 300]);
            expect(stored.maximized[win._key]).toBe(false);
        });

        test("_loadPersistedLayout restores positions from localStorage", () => {
            const data = {
                positions: { myWidget: [150, 250] },
                maximized: { myWidget: false }
            };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));

            window.widgetWindows._posCache = {};
            window.widgetWindows._maximizedCache = {};
            window.widgetWindows._loadPersistedLayout();

            expect(window.widgetWindows._posCache).toEqual({ myWidget: [150, 250] });
            expect(window.widgetWindows._maximizedCache).toEqual({ myWidget: false });
        });

        test("_loadPersistedLayout handles malformed JSON gracefully", () => {
            localStorage.setItem(STORAGE_KEY, "not valid json{{{");

            window.widgetWindows._posCache = {};
            window.widgetWindows._loadPersistedLayout();

            // Should not throw, caches stay empty
            expect(window.widgetWindows._posCache).toEqual({});
        });

        test("_loadPersistedLayout handles missing key gracefully", () => {
            localStorage.removeItem(STORAGE_KEY);

            window.widgetWindows._posCache = {};
            window.widgetWindows._loadPersistedLayout();

            expect(window.widgetWindows._posCache).toEqual({});
        });

        test("_maximize persists maximized state to localStorage", () => {
            const win = createTestWindow("persist-max");
            win.setPosition(100, 100);
            win._maximize();

            const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
            expect(stored.maximized[win._key]).toBe(true);
        });

        test("_restore persists non-maximized state to localStorage", () => {
            const win = createTestWindow("persist-restore");
            win.setPosition(100, 100);
            win._maximize();
            win._restore();

            const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
            expect(stored.maximized[win._key]).toBe(false);
        });

        test("widget restores persisted position on construction", () => {
            const originalInnerWidth = window.innerWidth;
            const originalInnerHeight = window.innerHeight;
            window.innerWidth = 1920;
            window.innerHeight = 1080;

            try {
                const nextKey = keyCounter + 1;
                localStorage.setItem(
                    STORAGE_KEY,
                    JSON.stringify({
                        positions: { [nextKey]: [350, 400] },
                        maximized: { [nextKey]: false }
                    })
                );
                window.widgetWindows._loadPersistedLayout();

                const win = createTestWindow("Restored Widget");
                const left = parseInt(win._frame.style.left, 10);
                const top = parseInt(win._frame.style.top, 10);

                // Position should be exactly restored to saved coordinates [350, 400]
                expect(left).toBe(350);
                expect(top).toBe(400);
            } finally {
                window.innerWidth = originalInnerWidth;
                window.innerHeight = originalInnerHeight;
            }
        });

        test("rejects arrays in persisted data and preserves string keys after setPosition", () => {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ positions: [], maximized: [] }));
            window.widgetWindows._posCache = {};
            window.widgetWindows._maximizedCache = {};
            window.widgetWindows._loadPersistedLayout();

            expect(Array.isArray(window.widgetWindows._posCache)).toBe(false);
            expect(Array.isArray(window.widgetWindows._maximizedCache)).toBe(false);

            const win = createTestWindow("Array Edge Case");
            win.setPosition(120, 180);

            const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
            expect(stored.positions[win._key]).toEqual([120, 180]);
        });

        test("_persistLayout silently ignores storage errors and maintains usable layout state", () => {
            const originalSetItem = localStorage.setItem;
            try {
                const win = createTestWindow("Storage Error Window");
                localStorage.setItem = () => {
                    throw new Error("QuotaExceededError");
                };

                // Should not throw and should update in-memory cache and DOM styles
                expect(() => win.setPosition(150, 250)).not.toThrow();
                expect(window.widgetWindows._posCache[win._key]).toEqual([150, 250]);
                expect(win._frame.style.left).toBe("150px");
                expect(win._frame.style.top).toBe("250px");

                // Restoring storage allows subsequent updates to persist successfully
                localStorage.setItem = originalSetItem;
                win.setPosition(160, 260);

                const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
                expect(stored.positions[win._key]).toEqual([160, 260]);
            } finally {
                localStorage.setItem = originalSetItem;
            }
        });

        test("_loadPersistedLayout handles storage read failures and leaves default caches usable", () => {
            const originalGetItem = localStorage.getItem;
            try {
                localStorage.getItem = () => {
                    throw new Error("SecurityError: Access is denied");
                };

                window.widgetWindows._posCache = {};
                window.widgetWindows._maximizedCache = {};
                expect(() => window.widgetWindows._loadPersistedLayout()).not.toThrow();

                expect(window.widgetWindows._posCache).toEqual({});
                expect(window.widgetWindows._maximizedCache).toEqual({});

                // Cache remains usable for subsequent writes
                window.widgetWindows._posCache["testKey"] = [100, 200];
                expect(window.widgetWindows._posCache["testKey"]).toEqual([100, 200]);
            } finally {
                localStorage.getItem = originalGetItem;
            }
        });

        test("rejects malformed coordinate entries in _loadPersistedLayout while keeping valid entries usable", () => {
            localStorage.setItem(
                STORAGE_KEY,
                JSON.stringify({
                    positions: {
                        invalid1: [{ toString: null }, 200],
                        invalid2: [100, null],
                        invalid3: "not-an-array",
                        valid1: [300, 400]
                    },
                    maximized: {
                        invalidMax: "yes",
                        validMax: true
                    }
                })
            );

            window.widgetWindows._posCache = {};
            window.widgetWindows._maximizedCache = {};
            expect(() => window.widgetWindows._loadPersistedLayout()).not.toThrow();

            // Malformed entries rejected, valid entry kept
            expect(window.widgetWindows._posCache["invalid1"]).toBeUndefined();
            expect(window.widgetWindows._posCache["invalid2"]).toBeUndefined();
            expect(window.widgetWindows._posCache["invalid3"]).toBeUndefined();
            expect(window.widgetWindows._posCache["valid1"]).toEqual([300, 400]);

            expect(window.widgetWindows._maximizedCache["invalidMax"]).toBeUndefined();
            expect(window.widgetWindows._maximizedCache["validMax"]).toBe(true);

            // Opening a widget with invalid coordinates does not throw and centers safely
            const widget = { blockNo: "invalid1" };
            expect(() => windowFor(widget, "Malformed Key Window")).not.toThrow();
        });

        test("restores saved maximized state across reload and preserves normal coordinates on restore", () => {
            const originalInnerWidth = window.innerWidth;
            const originalInnerHeight = window.innerHeight;
            window.innerWidth = 1920;
            window.innerHeight = 1080;

            try {
                const nextKey = keyCounter + 1;
                localStorage.setItem(
                    STORAGE_KEY,
                    JSON.stringify({
                        positions: { [nextKey]: [350, 400] },
                        maximized: { [nextKey]: true }
                    })
                );
                window.widgetWindows._loadPersistedLayout();

                const win = createTestWindow("Maximized Reload Widget");

                // Window should be restored in maximized state
                expect(win._maximized).toBe(true);
                expect(window.widgetWindows._maximizedCache[win._key]).toBe(true);

                // Unmaximizing should restore the saved [350, 400] coordinates
                win._restore();
                expect(win._maximized).toBe(false);
                expect(parseInt(win._frame.style.left, 10)).toBe(350);
                expect(parseInt(win._frame.style.top, 10)).toBe(400);
            } finally {
                window.innerWidth = originalInnerWidth;
                window.innerHeight = originalInnerHeight;
            }
        });
    });
});
