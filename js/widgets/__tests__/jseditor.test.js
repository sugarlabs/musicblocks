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

// Set up globals required by jseditor.js
global._ = str => str;
global.announceToScreenReader = jest.fn();
global.docById = jest.fn(id => document.getElementById(id));
global.makeKeyboardAccessible = require("../../utils/dom-helpers").makeKeyboardAccessible;

// Mock CodeJar
global.CodeJar = jest.fn().mockImplementation(() => ({
    updateCode: jest.fn(),
    updateOptions: jest.fn(),
    onUpdate: jest.fn()
}));

// Mock hljs
global.hljs = {
    configure: jest.fn(),
    highlightElement: jest.fn(),
    highlightBlock: jest.fn()
};

// Mock acorn
global.acorn = {
    parse: jest.fn()
};

// Mock JSGenerate
global.JSGenerate = {
    run: jest.fn(),
    code: 'console.log("hello");',
    convertedStacks: [],
    skippedStacks: [],
    stackASTs: new Map()
};

// Mock MusicBlocks
global.MusicBlocks = {
    init: jest.fn()
};

// Mock JS_API (help text)
global.JS_API =
    "// Music Blocks JavaScript API\n// Available functions:\n// playNote()\n// setTempo()";

global.AST2BlockList = {
    toBlockList: jest.fn()
};

// Mock pubsub (used by _codeToBlocks to wait for finishedLoading)
global.pubsub = {
    _listeners: {},
    on(event, fn) {
        if (!this._listeners[event]) this._listeners[event] = [];
        this._listeners[event].push(fn);
    },
    off(event, fn) {
        if (!this._listeners[event]) return;
        this._listeners[event] = this._listeners[event].filter(f => f !== fn);
    },
    emit(event, payload) {
        (this._listeners[event] || []).forEach(fn => fn(payload));
    }
};

/**
 * Creates a mock widgetWindow object with all required methods.
 * The widget body is appended to document.body so getElementById works.
 * @returns {Object} Mock widget window.
 */
function createMockWidgetWindow() {
    const widgetBody = document.createElement("div");
    widgetBody.id = "mockWidgetBody";
    document.body.appendChild(widgetBody);

    const widgetFrame = document.createElement("div");
    widgetFrame.style.position = "absolute";
    document.body.appendChild(widgetFrame);

    return {
        clear: jest.fn(),
        show: jest.fn(),
        onclose: jest.fn(),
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
        takeFocus: jest.fn(),
        setPosition: jest.fn(),
        _widgetBody: widgetBody,
        _frame: widgetFrame,
        _body: widgetBody,
        _maximized: false
    };
}

let mockWidgetWindow;

// Set up overlayCanvas needed by _setup
const overlayCanvas = document.createElement("canvas");
overlayCanvas.id = "overlayCanvas";
overlayCanvas.height = 600;
document.body.appendChild(overlayCanvas);

// Load JSEditor — it has a CommonJS export
beforeEach(() => {
    // Remove any codejar stylesheet links left from previous tests
    document.head.querySelectorAll('link[href*="codejar/styles/"]').forEach(link => link.remove());

    document.body.innerHTML = "";
    // Re-create overlayCanvas
    const canvas = document.createElement("canvas");
    canvas.id = "overlayCanvas";
    canvas.height = 600;
    document.body.appendChild(canvas);

    mockWidgetWindow = createMockWidgetWindow();
    window.widgetWindows = {
        openWindows: {},
        _posCache: {},
        windowFor: jest.fn(() => mockWidgetWindow),
        isOpen: jest.fn(() => false)
    };

    // Reset mocks
    jest.clearAllMocks();
    global.JSGenerate.code = 'console.log("hello");';
    global.JSGenerate.convertedStacks = [];
    global.JSGenerate.skippedStacks = [];
    global.JSGenerate.stackASTs = new Map();
    global.JSGenerate.run.mockReset();
    global.acorn.parse = jest.fn();
    global.AST2BlockList.toBlockList.mockReset();
    global.AST2BlockList.toBlockList.mockReturnValue(["blocks"]);
    global.ast2blocklist_config = { ready: true };
    window.ast2blocklist_config_ready = null;
    window.ast2blocklist_config_failed = false;
    global.CodeJar = jest.fn().mockImplementation(() => ({
        updateCode: jest.fn(),
        updateOptions: jest.fn(),
        onUpdate: jest.fn()
    }));
});

const { JSEditor } = require("../jseditor.js");

/**
 * Creates a mock activity object for JSEditor.
 * @returns {Object} A mock activity.
 */
function createMockActivity() {
    const stageListeners = {};
    return {
        logo: {
            statusMatrix: null,
            inStatusMatrix: false
        },
        blocks: {
            protoBlockDict: {},
            palettes: {
                getProtoNameAndPalette: jest.fn(() => ["proto", "palette", "name"]),
                showPalette: jest.fn(),
                dict: {}
            },
            moveBlock: jest.fn(),
            blockList: [],
            dragGroup: [],
            isLoading: jest.fn(() => false),
            findDragGroup: jest.fn(function (blk) {
                const below = b => [
                    b,
                    ...(this.blockList[b]?.connections.slice(1) ?? [])
                        .filter(c => c !== null)
                        .flatMap(below)
                ];
                this.dragGroup = below(blk);
            }),
            trashStacks: [],
            sendStackToTrash: jest.fn(function (block) {
                block.trash = true;
                this.trashStacks.push(block.blockIndex);
            }),
            loadNewBlocks: jest.fn(function () {
                // Simulate the real loadNewBlocks → cleanupAfterLoad chain
                // which emits "finishedLoading" once all blocks are processed.
                global.pubsub.emit("finishedLoading", {
                    token: 1,
                    firstBlock: this.blockList.length
                });
                return 1;
            })
        },
        stage: {
            removeAllEventListeners: jest.fn(event => {
                if (event) delete stageListeners[event];
            }),
            removeEventListener: jest.fn((event, fn) => {
                if (!stageListeners[event]) return;
                stageListeners[event] = stageListeners[event].filter(listener => listener !== fn);
            }),
            addEventListener: jest.fn((event, fn) => {
                if (!stageListeners[event]) stageListeners[event] = [];
                stageListeners[event].push(fn);
            }),
            getEventListeners: event => stageListeners[event] || [],
            _listeners: stageListeners
        },
        sendAllToTrash: jest.fn(function () {
            // Simulate the real sendAllToTrash which dispatches "trashsignal"
            // after a timeout. In tests we fire it synchronously.
            const listeners = (stageListeners["trashsignal"] || []).slice();
            listeners.forEach(listener => listener());
        })
    };
}

/**
 * Creates a JSEditor instance with mocked dependencies.
 * @returns {JSEditor} The editor instance.
 */
function createEditor() {
    const activity = createMockActivity();
    return new JSEditor(activity);
}

describe("JSEditor", () => {
    describe("constructor and widget setup", () => {
        test("sets activity reference", () => {
            const editor = createEditor();

            expect(editor.activity).toBeDefined();
        });

        test("initializes isOpen to true", () => {
            const editor = createEditor();

            expect(editor.isOpen).toBe(true);
        });

        test("initializes _showingHelp to false", () => {
            const editor = createEditor();

            expect(editor._showingHelp).toBe(false);
        });

        test("sets widgetWindow reference", () => {
            const editor = createEditor();

            expect(editor.widgetWindow).toBe(mockWidgetWindow);
        });

        test("calls widgetWindow.clear", () => {
            createEditor();

            expect(mockWidgetWindow.clear).toHaveBeenCalled();
        });

        test("calls widgetWindow.show", () => {
            createEditor();

            expect(mockWidgetWindow.show).toHaveBeenCalled();
        });

        test("calls widgetWindow.setPosition", () => {
            createEditor();

            expect(mockWidgetWindow.setPosition).toHaveBeenCalledWith(160, 132);
        });

        test("creates _editor div element", () => {
            const editor = createEditor();

            expect(editor._editor).toBeDefined();
            expect(editor._editor.tagName).toBe("DIV");
        });

        test("initializes _jar to a CodeJar instance", () => {
            const editor = createEditor();

            expect(editor._jar).toBeDefined();
        });

        test("initializes _code from JSGenerate", () => {
            const editor = createEditor();

            expect(editor._code).toBe('console.log("hello");');
        });

        test("initializes _codeBck to null", () => {
            const editor = createEditor();

            expect(editor._codeBck).toBeNull();
        });

        test("initializes _currentStyle to 0", () => {
            const editor = createEditor();

            expect(editor._currentStyle).toBe(0);
        });

        test("creates 4 editor styles", () => {
            const editor = createEditor();

            expect(editor._styles).toHaveLength(4);
        });

        test("calls windowFor with correct arguments", () => {
            createEditor();

            expect(window.widgetWindows.windowFor).toHaveBeenCalledWith(
                expect.anything(),
                "JavaScript Editor",
                "JavaScript Editor"
            );
        });

        test("announces JavaScript Editor opened", () => {
            createEditor();

            expect(announceToScreenReader).toHaveBeenCalledWith("JavaScript Editor opened");
        });

        test("calls takeFocus after setup", () => {
            createEditor();

            expect(mockWidgetWindow.takeFocus).toHaveBeenCalled();
        });

        test("sets window.jsEditor to self", () => {
            const editor = createEditor();

            expect(window.jsEditor).toBe(editor);
        });

        test("calls JSGenerate.run during setup", () => {
            createEditor();

            expect(JSGenerate.run).toHaveBeenCalledWith(true);
        });

        test("adds accessible toolbar, textbox, live console, and focus tooltip attributes", () => {
            jest.useFakeTimers();
            try {
                createEditor();

                const toolbar = document.querySelector('[role="toolbar"]');
                expect(toolbar).not.toBeNull();
                expect(toolbar.getAttribute("aria-label")).toBe("JavaScript Editor");

                const expectedButtons = [
                    "Help",
                    "Reset Code",
                    "Play",
                    "Convert JavaScript to Blocks",
                    "Change theme",
                    "Toggle Console"
                ];
                expectedButtons.forEach(label => {
                    const btn = toolbar
                        .closest("#mockWidgetBody")
                        .querySelector(`[aria-label="${label}"]`);
                    expect(btn).not.toBeNull();
                    expect(btn.getAttribute("role")).toBe("button");
                    expect(btn.getAttribute("tabindex")).toBe("0");
                });

                const helpBtn = document.getElementById("js_editor_help_btn");
                expect(helpBtn.getAttribute("aria-pressed")).toBe("false");

                const arrowBtn = document.getElementById("editor_console_btn");
                expect(arrowBtn.getAttribute("aria-expanded")).toBe("true");

                const codebox = document.querySelector(".editor");
                expect(codebox.getAttribute("role")).toBe("textbox");
                expect(codebox.getAttribute("aria-multiline")).toBe("true");
                expect(codebox.getAttribute("aria-label")).toBe("JavaScript Editor");

                const consoleEl = document.getElementById("editorConsole");
                expect(consoleEl.getAttribute("role")).toBe("log");
                expect(consoleEl.getAttribute("aria-live")).toBe("polite");
                expect(consoleEl.getAttribute("aria-label")).toBe("CONSOLE");

                // Pointer focus (:focus-visible = false) does not keep tooltip open
                const origMatches = helpBtn.matches.bind(helpBtn);
                const matchesSpy = jest
                    .spyOn(helpBtn, "matches")
                    .mockImplementation(sel =>
                        sel === ":focus-visible" ? false : origMatches(sel)
                    );

                helpBtn.dispatchEvent(new FocusEvent("focus"));
                const visibleAfterMouseFocus = Array.from(
                    document.body.querySelectorAll("div")
                ).filter(el => el.textContent === "Help" && el.style.visibility === "visible");
                expect(visibleAfterMouseFocus.length).toBe(0);

                // Keyboard focus (:focus-visible = true) shows tooltip and blur hides it
                matchesSpy.mockImplementation(sel =>
                    sel === ":focus-visible" ? true : origMatches(sel)
                );
                helpBtn.dispatchEvent(new FocusEvent("focus"));
                const tooltips = Array.from(document.body.querySelectorAll("div")).filter(
                    el => el.textContent === "Help" && el.style.visibility === "visible"
                );
                expect(tooltips.length).toBeGreaterThan(0);

                helpBtn.dispatchEvent(new FocusEvent("blur"));
                jest.advanceTimersByTime(250);
                expect(tooltips[0].style.visibility).toBe("hidden");

                // Overlapping mouseout + blur followed by hover keeps tooltip visible
                helpBtn.dispatchEvent(new MouseEvent("mouseout"));
                jest.advanceTimersByTime(100);
                helpBtn.dispatchEvent(new FocusEvent("blur"));
                jest.advanceTimersByTime(50);
                helpBtn.dispatchEvent(new MouseEvent("mouseover"));
                jest.advanceTimersByTime(250);
                expect(tooltips[0].style.visibility).toBe("visible");

                // Mixed hover + focus keeps tooltip visible while either remains active
                helpBtn.dispatchEvent(new FocusEvent("focus"));
                helpBtn.dispatchEvent(new MouseEvent("mouseout"));
                jest.advanceTimersByTime(250);
                expect(tooltips[0].style.visibility).toBe("visible");

                helpBtn.dispatchEvent(new MouseEvent("mouseover"));
                helpBtn.dispatchEvent(new FocusEvent("blur"));
                jest.advanceTimersByTime(250);
                expect(tooltips[0].style.visibility).toBe("visible");

                helpBtn.dispatchEvent(new MouseEvent("mouseout"));
                jest.advanceTimersByTime(250);
                expect(tooltips[0].style.visibility).toBe("hidden");
                matchesSpy.mockRestore();
            } finally {
                jest.useRealTimers();
            }
        });

        test("Escape inside codebox moves focus to the console toggle button", () => {
            const editor = createEditor();
            const codebox = editor._editor.querySelector(".editor");
            const arrowBtn = document.getElementById("editor_console_btn");
            codebox.tabIndex = 0;
            codebox.focus();

            const escEvent = new KeyboardEvent("keydown", {
                key: "Escape",
                bubbles: true,
                cancelable: true
            });
            codebox.dispatchEvent(escEvent);

            expect(escEvent.defaultPrevented).toBe(true);
            expect(document.activeElement).toBe(arrowBtn);
        });

        test("activates toolbar and console buttons with Enter and Space keys", () => {
            const editor = createEditor();
            const helpBtn = document.getElementById("js_editor_help_btn");
            const arrowBtn = document.getElementById("editor_console_btn");

            helpBtn.dispatchEvent(
                new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })
            );
            expect(editor._showingHelp).toBe(true);
            expect(helpBtn.getAttribute("aria-pressed")).toBe("true");

            arrowBtn.dispatchEvent(
                new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true })
            );
            expect(editor.isOpen).toBe(false);
            expect(arrowBtn.getAttribute("aria-expanded")).toBe("false");
        });

        test("focusin inside editor claims widget focus when another widget owns it", () => {
            const editor = createEditor();
            mockWidgetWindow.takeFocus.mockClear();
            window.widgetWindows.focused = {};

            const helpBtn = document.getElementById("js_editor_help_btn");
            helpBtn.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
            expect(mockWidgetWindow.takeFocus).toHaveBeenCalledTimes(1);

            window.widgetWindows.focused = mockWidgetWindow;
            helpBtn.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
            expect(mockWidgetWindow.takeFocus).toHaveBeenCalledTimes(1);
        });

        test("appends editor to widget body", () => {
            const editor = createEditor();

            expect(mockWidgetWindow.getWidgetBody().contains(editor._editor)).toBe(true);
        });

        test("calls onclose and updates editor state", () => {
            const editor = createEditor();

            editor._resizeHandlers = {
                doResize: jest.fn(),
                stopResize: jest.fn()
            };

            const removeEventListener = jest.spyOn(document, "removeEventListener");
            const onclose = jest.spyOn(mockWidgetWindow, "onclose");
            editor.widgetWindow.onclose();
            expect(removeEventListener).toHaveBeenCalledWith("mousemove", expect.any(Function));
            expect(removeEventListener).toHaveBeenCalledWith("mouseup", expect.any(Function));
            expect(editor._resizeHandlers).toBeNull();
            expect(editor.isOpen).toBe(false);
            expect(onclose).toHaveBeenCalled();

            removeEventListener.mockRestore();
        });

        test("announces JavaScript Editor closed on onclose", () => {
            const editor = createEditor();
            announceToScreenReader.mockClear();

            editor.widgetWindow.onclose();

            expect(announceToScreenReader).toHaveBeenCalledWith("JavaScript Editor closed");
        });

        test("onclose removes the editor's stylesheet links from document.head", () => {
            const editor = createEditor();
            const links = editor._styles;

            expect(links.every(link => document.head.contains(link))).toBe(true);

            editor.widgetWindow.onclose();

            expect(links.every(link => document.head.contains(link))).toBe(false);
            expect(editor._styles).toBeNull();
        });

        test("repeated open/close cycles do not leak stylesheet links into document.head (#8325)", () => {
            const countLinks = () =>
                document.head.querySelectorAll('link[href*="codejar/styles/"]').length;
            const baseline = countLinks();

            for (let i = 0; i < 5; i++) {
                const editor = createEditor();
                expect(countLinks()).toBe(baseline + 4);
                editor.widgetWindow.onclose();
                expect(countLinks()).toBe(baseline);
            }
        });

        test("onclose removes tooltip elements from document.body", () => {
            const beforeCount = document.body.children.length;
            const editor = createEditor();

            // 6 tooltips were added to document.body
            expect(document.body.children.length).toBe(beforeCount + 6);

            editor.widgetWindow.onclose();

            // After close, all 6 tooltips should be removed from document.body
            expect(document.body.children.length).toBe(beforeCount);
        });

        test("repeated open/close cycles do not leak tooltip containers into document.body", () => {
            const baseline = document.body.children.length;

            for (let i = 0; i < 5; i++) {
                const editor = createEditor();
                expect(document.body.children.length).toBe(baseline + 6);
                editor.widgetWindow.onclose();
                expect(document.body.children.length).toBe(baseline);
            }
        });
    });

    describe("code editing functions", () => {
        test("_generateCode calls JSGenerate.run", () => {
            const editor = createEditor();
            JSGenerate.run.mockClear();

            editor._generateCode();

            expect(JSGenerate.run).toHaveBeenCalledWith(true);
        });

        test("refused export preserves editor and help text without publishing output", () => {
            const editor = createEditor();
            editor._code = "my existing JavaScript";
            editor._codeBck = "my original code";
            editor._showingHelp = true;
            editor._jar.updateCode.mockClear();
            JSGenerate.run.mockReturnValue(false);
            JSGenerate.code = "";
            editor._generateCode();
            expect(editor._code).toBe("my existing JavaScript");
            expect(editor._codeBck).toBe("my original code");
            expect(editor._showingHelp).toBe(true);
            expect(editor._jar.updateCode).not.toHaveBeenCalled();
        });

        test("opening with unsupported blocks still creates an editable empty editor", () => {
            JSGenerate.run.mockReturnValue(false);
            JSGenerate.code = "";
            const editor = createEditor();
            expect(editor._code).toBe("");
            expect(editor._jar.updateCode).toHaveBeenCalledWith("");
        });

        test("_generateCode updates _code from JSGenerate", () => {
            const editor = createEditor();
            JSGenerate.code = "const x = 42;";

            editor._generateCode();

            expect(editor._code).toBe("const x = 42;");
        });

        test("_generateCode updates jar with new code", () => {
            const editor = createEditor();
            JSGenerate.code = "const y = 99;";

            editor._generateCode();

            expect(editor._jar.updateCode).toHaveBeenCalledWith("const y = 99;");
        });

        test("_generateCode sets _showingHelp to false", () => {
            const editor = createEditor();
            editor._showingHelp = true;

            editor._generateCode();

            expect(editor._showingHelp).toBe(false);
        });

        test("_setLinesCount generates correct line numbers", () => {
            const editor = createEditor();

            editor._setLinesCount("line1\nline2\nline3\n");

            const linesEl = document.getElementById("editorLines");
            expect(linesEl).not.toBeNull();
            expect(linesEl.innerText).toContain("1");
            expect(linesEl.innerText).toContain("2");
            expect(linesEl.innerText).toContain("3");
        });

        test("_setLinesCount does nothing when editorLines missing", () => {
            const editor = createEditor();

            // Should not throw
            expect(() => editor._setLinesCount("some code")).not.toThrow();
        });

        test("_toggleHelp toggles _showingHelp flag", () => {
            const editor = createEditor();
            const helpBtn = document.createElement("span");
            helpBtn.id = "js_editor_help_btn";
            document.body.appendChild(helpBtn);

            expect(editor._showingHelp).toBe(false);

            editor._toggleHelp();
            expect(editor._showingHelp).toBe(true);

            editor._toggleHelp();
            expect(editor._showingHelp).toBe(false);
        });

        test("_toggleHelp saves code backup when showing help", () => {
            const editor = createEditor();
            const helpBtn = document.createElement("span");
            helpBtn.id = "js_editor_help_btn";
            document.body.appendChild(helpBtn);

            editor._code = "my code";
            editor._toggleHelp();

            expect(editor._codeBck).toBe("my code");
        });

        test("_toggleHelp shows JS_API when toggling on", () => {
            const editor = createEditor();
            const helpBtn = document.createElement("span");
            helpBtn.id = "js_editor_help_btn";
            document.body.appendChild(helpBtn);

            editor._toggleHelp();

            expect(editor._jar.updateCode).toHaveBeenCalledWith(JS_API);
        });

        test("_toggleHelp restores code backup when toggling off", () => {
            const editor = createEditor();
            const helpBtn = document.createElement("span");
            helpBtn.id = "js_editor_help_btn";
            document.body.appendChild(helpBtn);

            editor._code = "original code";
            editor._toggleHelp(); // on
            editor._toggleHelp(); // off

            expect(editor._code).toBe("original code");
        });

        test("_toggleHelp changes help button color to gold when on", () => {
            const editor = createEditor();

            // _setup() already created js_editor_help_btn
            const helpBtn = document.getElementById("js_editor_help_btn");
            expect(helpBtn).not.toBeNull();

            editor._toggleHelp();

            expect(helpBtn.style.color).toBe("gold");
        });

        test("_toggleHelp changes help button color to white when off", () => {
            const editor = createEditor();

            const helpBtn = document.getElementById("js_editor_help_btn");
            expect(helpBtn).not.toBeNull();

            editor._toggleHelp();
            editor._toggleHelp();

            expect(helpBtn.style.color).toBe("white");
        });

        test("_toggleConsole hides console and changes arrow", () => {
            const editor = createEditor();

            // _setup() already created editorConsole and editor_console_btn
            const consoleEl = document.getElementById("editorConsole");
            const arrowBtn = document.getElementById("editor_console_btn");
            expect(consoleEl).not.toBeNull();
            expect(arrowBtn).not.toBeNull();

            editor._toggleConsole();

            expect(editor.isOpen).toBe(false);
            expect(consoleEl.style.display).toBe("none");
            expect(arrowBtn.innerHTML).toBe("keyboard_arrow_up");
            expect(arrowBtn.getAttribute("aria-expanded")).toBe("false");
        });

        test("_toggleConsole shows console and changes arrow back", () => {
            const editor = createEditor();

            const consoleEl = document.getElementById("editorConsole");
            const arrowBtn = document.getElementById("editor_console_btn");

            editor._toggleConsole(); // hide
            editor._toggleConsole(); // show

            expect(editor.isOpen).toBe(true);
            expect(consoleEl.style.display).toBe("block");
            expect(arrowBtn.innerHTML).toBe("keyboard_arrow_down");
            expect(arrowBtn.getAttribute("aria-expanded")).toBe("true");
        });

        test("_markErrorSpan inserts error span into editor", () => {
            const editor = createEditor();
            const editorEl = document.createElement("div");
            editorEl.textContent = "const x = ;";

            editor._markErrorSpan(editorEl, 10, 11, "Unexpected token");

            expect(editorEl.innerHTML).toContain('class="error"');
            expect(editorEl.innerHTML).toContain('title="Unexpected token"');
        });

        test("_markErrorSpan preserves text before and after error", () => {
            const editor = createEditor();
            const editorEl = document.createElement("div");
            editorEl.textContent = "abcdefghij";

            editor._markErrorSpan(editorEl, 3, 7, "Error");

            expect(editorEl.innerHTML).toContain("abc");
            expect(editorEl.innerHTML).toContain("hij");
            expect(editorEl.innerHTML).toContain("defg");
        });

        test("_addDebuggerToLine inserts debugger statement after specified 0-based line", () => {
            const editor = createEditor();
            editor._code = "const x = 1;\nconst y = 2;\nconst z = 3;";

            editor._addDebuggerToLine(0);

            const lines = editor._code.split("\n");
            expect(lines[0]).toBe("const x = 1;");
            expect(lines[1].trim()).toBe("debugger;");
            expect(lines[2]).toBe("const y = 2;");
        });

        test("_addDebuggerToLine inserts debugger after line ending with brace and indents", () => {
            const editor = createEditor();
            editor._code = "function test() {\n    return 1;\n}";

            editor._addDebuggerToLine(0);

            const lines = editor._code.split("\n");
            expect(lines[0]).toBe("function test() {");
            expect(lines[1]).toBe("\tdebugger;");
        });

        test("_addDebuggerToLine does not crash when lineNumber is out of bounds", () => {
            const editor = createEditor();
            editor._code = "const x = 1;";

            expect(() => editor._addDebuggerToLine(-1)).not.toThrow();
            expect(() => editor._addDebuggerToLine(999)).not.toThrow();
            expect(editor._code).toBe("const x = 1;");
        });

        test("_addDebuggerToLine rejects line not ending with semicolon or brace", () => {
            const editor = createEditor();
            editor._code = "const x = 1\nconst y = 2;";

            const logSpy = jest.spyOn(JSEditor, "logConsole");
            editor._addDebuggerToLine(0);

            expect(editor._code).toBe("const x = 1\nconst y = 2;");
            expect(logSpy).toHaveBeenCalledWith(
                expect.stringContaining(
                    "Breakpoints can only be added after lines ending with '{' or ';'"
                ),
                "red"
            );
            logSpy.mockRestore();
        });

        test("_addDebuggerToLine prevents adjacent breakpoints", () => {
            const editor = createEditor();
            const initialCode = "const x = 1;\ndebugger;\nconst y = 2;";
            editor._code = initialCode;

            const logSpy = jest.spyOn(JSEditor, "logConsole");
            editor._addDebuggerToLine(0);

            expect(editor._code).toBe(initialCode);
            expect(logSpy).toHaveBeenCalledWith(
                expect.stringContaining("already a breakpoint on an adjacent line"),
                "red"
            );
            logSpy.mockRestore();
        });

        test("_removeDebuggerFromLine removes debugger statement", () => {
            const editor = createEditor();

            editor._code = "const x = 1;\ndebugger;\nconst y = 2;";

            editor._removeDebuggerFromLine(1);

            expect(editor._code).not.toContain("debugger;");
        });

        test("_removeDebuggerFromLine does not crash on out of bounds line", () => {
            const editor = createEditor();
            editor._code = "const x = 1;";
            const logSpy = jest.spyOn(JSEditor, "logConsole");

            expect(() => editor._removeDebuggerFromLine(-1)).not.toThrow();
            expect(editor._code).toBe("const x = 1;");
            expect(logSpy).not.toHaveBeenCalled();

            expect(() => editor._removeDebuggerFromLine(999)).not.toThrow();
            expect(editor._code).toBe("const x = 1;");
            expect(logSpy).not.toHaveBeenCalled();

            logSpy.mockRestore();
        });

        test("_removeDebuggerFromLine ignores line that is not a debugger statement", () => {
            const editor = createEditor();
            editor._code = "const x = 1;\nconst y = 2;";
            const logSpy = jest.spyOn(JSEditor, "logConsole");

            editor._removeDebuggerFromLine(0);

            expect(editor._code).toBe("const x = 1;\nconst y = 2;");
            expect(logSpy).not.toHaveBeenCalled();

            logSpy.mockRestore();
        });
    });

    describe("export/run functionality", () => {
        const ast = { type: "Program", body: [] };

        test("_codeToBlocks waits for pending AST config", async () => {
            const editor = createEditor();
            let resolveConfig;

            global.ast2blocklist_config = undefined;
            window.ast2blocklist_config_ready = new Promise(resolve => {
                resolveConfig = resolve;
            }).then(data => {
                global.ast2blocklist_config = data;
                return data;
            });
            acorn.parse.mockReturnValue(ast);

            const conversionPromise = editor._codeToBlocks();
            expect(AST2BlockList.toBlockList).not.toHaveBeenCalled();

            resolveConfig({ loaded: true });
            await conversionPromise;

            expect(AST2BlockList.toBlockList).toHaveBeenCalledWith(ast, { loaded: true });
        });

        test("_codeToBlocks keeps other trashsignal listeners registered", async () => {
            const editor = createEditor();
            const foreign = jest.fn();
            editor.activity.stage.addEventListener("trashsignal", foreign, false);
            global.ast2blocklist_config = { loaded: true };
            window.ast2blocklist_config_ready = Promise.resolve(global.ast2blocklist_config);
            acorn.parse.mockReturnValue(ast);
            AST2BlockList.toBlockList.mockReturnValue([[0, "start", 0, 0, [null, null, null]]]);

            await editor._codeToBlocks();

            expect(editor.activity.stage.getEventListeners("trashsignal")).toContain(foreign);
            expect(editor.activity.stage.removeAllEventListeners).not.toHaveBeenCalled();
        });

        test("_codeToBlocks logs a clear error when AST config fails", async () => {
            const editor = createEditor();
            const consoleEl = document.getElementById("editorConsole");

            global.ast2blocklist_config = undefined;
            window.ast2blocklist_config_ready = Promise.reject(new Error("network failed"));

            await expect(editor._codeToBlocks()).rejects.toThrow();

            expect(consoleEl.textContent).toContain(
                "JavaScript block conversion is unavailable because its configuration file failed to load."
            );
            expect(AST2BlockList.toBlockList).not.toHaveBeenCalled();
            expect(editor.activity.sendAllToTrash).not.toHaveBeenCalled();
        });

        test("_codeToBlocks falls back to require when config is not yet on window", async () => {
            const editor = createEditor();
            window.ast2blocklist_config = undefined;
            global.ast2blocklist_config = undefined;
            window.ast2blocklist_config_ready = undefined;
            acorn.parse.mockReturnValue(ast);
            AST2BlockList.toBlockList.mockReturnValue([[0, "start", 0, 0, [null, null, null]]]);

            window.require = jest.fn((deps, callback) => {
                window.ast2blocklist_config = { fromRequire: true };
                callback();
            });

            await editor._codeToBlocks();

            expect(window.require).toHaveBeenCalledWith(
                ["activity/js-export/ast2blocks.config"],
                expect.any(Function),
                expect.any(Function)
            );
            expect(AST2BlockList.toBlockList).toHaveBeenCalledWith(ast, { fromRequire: true });
            delete window.require;
        });

        test("_codeToBlocks handles require failure gracefully and sets config_failed", async () => {
            const editor = createEditor();
            window.ast2blocklist_config = undefined;
            global.ast2blocklist_config = undefined;
            window.ast2blocklist_config_ready = undefined;
            window.ast2blocklist_config_failed = false;

            window.require = jest.fn((deps, callback, errback) => {
                errback(new Error("require failed"));
            });

            await expect(editor._codeToBlocks()).rejects.toThrow(
                "JavaScript block conversion is unavailable because its configuration file failed to load."
            );

            expect(window.ast2blocklist_config_failed).toBe(true);
            expect(AST2BlockList.toBlockList).not.toHaveBeenCalled();
            expect(editor.activity.sendAllToTrash).not.toHaveBeenCalled();
            delete window.require;
        });

        test("_codeToBlocks throws error when no valid blocks are generated", async () => {
            const editor = createEditor();
            global.ast2blocklist_config = { loaded: true };
            window.ast2blocklist_config_ready = Promise.resolve(global.ast2blocklist_config);
            acorn.parse.mockReturnValue(ast);
            AST2BlockList.toBlockList.mockReturnValue([]);

            await expect(editor._codeToBlocks()).rejects.toThrow(
                "No valid blocks could be generated from the code."
            );
            expect(editor.activity.sendAllToTrash).not.toHaveBeenCalled();
        });

        describe("replacing the stacks the code stands for", () => {
            const stack = (name, connections) => ({
                name,
                trash: false,
                connections,
                show: jest.fn()
            });
            const place = (blocks, ...list) => {
                for (const block of list) {
                    block.blockIndex = blocks.blockList.length;
                    blocks.blockList.push(block);
                }
            };
            // Lets the conversion get past waiting for loads and trashing to its own load.
            const settled = async () => {
                await new Promise(resolve => setTimeout(resolve, 0));
                await new Promise(resolve => setTimeout(resolve, 0));
            };
            // Stands in for what a stack exports as, which changes with its blocks and values.
            const exportOf = (blocks, blk) => {
                const block = blocks.blockList[blk];
                if (!block) return undefined;
                const inner = block.connections.slice(1).filter(c => c !== null);
                return `${block.name}:${block.value}(${inner.map(c => exportOf(blocks, c))})`;
            };
            const exported = (blocks, ...stacks) =>
                new Map(stacks.map(blk => [blk, exportOf(blocks, blk)]));
            const keys = map => [...map.keys()];

            afterEach(() => {
                JSGenerate.run.mockReset();
            });

            const prepareConversion = (
                editor,
                blockList = [[0, "start", 200, 200, [null, null]]]
            ) => {
                JSGenerate.run.mockImplementation(() => {
                    const { blocks } = editor.activity;
                    JSGenerate.stackASTs = exported(
                        blocks,
                        ...blocks.blockList
                            .filter(block => ["start", "action"].includes(block.name))
                            .map(block => block.blockIndex)
                            .filter(blk => editor._isLiveRoot(blk))
                    );
                });
                global.ast2blocklist_config = { loaded: true };
                window.ast2blocklist_config_ready = Promise.resolve(global.ast2blocklist_config);
                acorn.parse.mockReturnValue(ast);
                AST2BlockList.toBlockList.mockReturnValue(blockList);
                editor.activity.blocks.loadNewBlocks.mockImplementation(function () {
                    const firstBlock = this.blockList.length;
                    place(this, stack("start", [null, null]));
                    global.pubsub.emit("finishedLoading", { token: 7, firstBlock });
                    return 7;
                });
            };
            const convert = (editor, blockList) => {
                prepareConversion(editor, blockList);
                return editor._codeToBlocks();
            };

            test("_generateCode remembers the stacks in the code", () => {
                const editor = createEditor();
                JSGenerate.stackASTs = new Map([
                    [0, "start"],
                    [4, "action"]
                ]);

                editor._generateCode();

                expect(editor._codeStacks).toBe(JSGenerate.stackASTs);
            });

            test("_generateCode lists the stacks it kept as blocks", () => {
                const editor = createEditor();
                JSGenerate.skippedStacks = [
                    { blk: 0, name: null, error: 'CANNOT PROCESS "duplicatenotes" BLOCK' },
                    { blk: 3, name: "chorus", error: 'CANNOT PROCESS "show" BLOCK' }
                ];

                editor._generateCode();

                const text = document.getElementById("editorConsole").textContent;
                expect(text).toContain('start (CANNOT PROCESS "duplicatenotes" BLOCK)');
                expect(text).toContain('chorus (CANNOT PROCESS "show" BLOCK)');
            });

            test("_codeToBlocks trashes only the stacks the code was made from", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                place(
                    blocks,
                    stack("start", [null, null]),
                    stack("matrix", [null, null, null]),
                    stack("start", [null, null]),
                    stack("newnote", [null, null, null, null])
                );
                editor._codeStacks = exported(blocks, 0);

                await convert(editor);

                expect(editor.activity.sendAllToTrash).not.toHaveBeenCalled();
                expect(blocks.sendStackToTrash).toHaveBeenCalledTimes(1);
                expect(blocks.sendStackToTrash).toHaveBeenCalledWith(blocks.blockList[0], false);
                expect(blocks.blockList.slice(1, 4).map(block => block.trash)).toEqual([
                    false,
                    false,
                    false
                ]);
            });

            test("_codeToBlocks skips code stacks that are gone or no longer on top", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                place(
                    blocks,
                    { ...stack("start", [null, null]), trash: true },
                    stack("start", [5, null])
                );
                editor._codeStacks = exported(blocks, 0, 1, 9);

                await convert(editor);

                expect(blocks.sendStackToTrash).not.toHaveBeenCalled();
                expect(blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
            });

            test("_codeToBlocks replaces its own blocks when run again", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                place(blocks, stack("start", [null, null]));
                editor._codeStacks = exported(blocks, 0);

                await convert(editor);
                expect(keys(editor._codeStacks)).toEqual([1]);

                await convert(editor);
                expect(blocks.sendStackToTrash).toHaveBeenLastCalledWith(
                    blocks.blockList[1],
                    false
                );
                expect(blocks.blockList.filter(block => !block.trash)).toHaveLength(1);
                expect(keys(editor._codeStacks)).toEqual([2]);
            });

            test("_codeToBlocks loads after trashed actions leave the palette", async () => {
                jest.useFakeTimers();
                const editor = createEditor();
                const { blocks } = editor.activity;
                place(
                    blocks,
                    stack("action", [null, null, null, null]),
                    stack("action", [null, null, null, null]),
                    stack("start", [null, null])
                );
                editor._codeStacks = exported(blocks, 0, 1, 2);

                try {
                    const converting = convert(editor);
                    await jest.advanceTimersByTimeAsync(199);
                    expect(blocks.loadNewBlocks).not.toHaveBeenCalled();
                    await jest.advanceTimersByTimeAsync(1);
                    await converting;

                    expect(blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
                } finally {
                    jest.useRealTimers();
                }
            });

            test("_codeToBlocks gives actions and calls back their names", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                const blockList = [
                    [0, "action", 0, 0, [null, 1, 2, null]],
                    [1, ["text", { value: "chorus_2" }], 0, 0, [0]],
                    [2, ["nameddo", { value: "verse_1" }], 0, 0, [0, null]],
                    [3, ["nameddo", { value: "mine" }], 0, 0, [null, null]]
                ];
                editor._actionNames = new Map([
                    ["chorus_2", "chorus 2"],
                    ["verse_1", "verse 1"]
                ]);
                global.ast2blocklist_config = { loaded: true };
                acorn.parse.mockReturnValue(ast);
                AST2BlockList.toBlockList.mockReturnValue(blockList);

                await editor._codeToBlocks();

                expect(blocks.loadNewBlocks).toHaveBeenCalledWith(blockList);
                expect(blockList.map(([, block]) => block[1]?.value)).toEqual([
                    undefined,
                    "chorus 2",
                    "verse 1",
                    "mine"
                ]);
            });

            test("_generateCode keeps the action names of the code", () => {
                const editor = createEditor();
                JSGenerate.actionIdentifiers = new Map([["chorus_2", "chorus 2"]]);

                editor._generateCode();

                expect(editor._actionNames.get("chorus_2")).toBe("chorus 2");
                delete JSGenerate.actionIdentifiers;
            });

            test("_codeToBlocks keeps loose calls to an action it replaces", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                place(
                    blocks,
                    stack("action", [null, null, null, null]),
                    stack("do", [null, 2, null]),
                    stack("text", [1])
                );
                blocks.sendStackToTrash.mockImplementation(block => {
                    block.trash = true;
                    blocks.blockList[1].trash = true;
                    blocks.blockList[2].trash = true;
                });
                editor._codeStacks = exported(blocks, 0);

                await convert(editor);

                expect(blocks.blockList.slice(0, 3).map(block => block.trash)).toEqual([
                    true,
                    false,
                    false
                ]);
                expect(blocks.blockList[2].show).toHaveBeenCalled();
            });

            test("_codeToBlocks runs one conversion at a time", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                place(blocks, stack("start", [null, null]));
                editor._codeStacks = exported(blocks, 0);

                const first = convert(editor);
                expect(editor._codeToBlocks()).toBe(first);
                await first;

                expect(blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
                expect(blocks.sendStackToTrash).toHaveBeenCalledTimes(1);
                expect(editor._conversion).toBeNull();
            });

            test("_codeToBlocks waits for its own load to finish", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                global.ast2blocklist_config = { loaded: true };
                acorn.parse.mockReturnValue(ast);
                AST2BlockList.toBlockList.mockReturnValue([[0, "start", 0, 0, [null, null]]]);
                blocks.loadNewBlocks.mockReturnValue(7);
                let done = false;

                const converting = editor._codeToBlocks().then(() => {
                    done = true;
                });
                await settled();
                place(blocks, stack("start", [null, null]), stack("start", [null, null]));
                global.pubsub.emit("finishedLoading", { token: 6, firstBlock: 0 });
                await settled();
                expect(done).toBe(false);

                global.pubsub.emit("finishedLoading", { token: 7, firstBlock: 1 });
                await converting;

                expect(keys(editor._codeStacks)).toEqual([1]);
                expect(global.pubsub._listeners.finishedLoading).toEqual([]);
                expect(global.pubsub._listeners.loadFailed).toEqual([]);
            });

            test("_codeToBlocks stops waiting when its load fails", async () => {
                const editor = createEditor();
                global.ast2blocklist_config = { loaded: true };
                acorn.parse.mockReturnValue(ast);
                AST2BlockList.toBlockList.mockReturnValue([[0, "start", 0, 0, [null, null]]]);
                editor.activity.blocks.loadNewBlocks.mockReturnValue(7);

                const converting = editor._codeToBlocks();
                await settled();
                global.pubsub.emit("loadFailed", { token: 7, error: new Error("load broke") });

                await expect(converting).rejects.toThrow("load broke");
                expect(document.getElementById("editorConsole").textContent).toContain(
                    "load broke"
                );
            });

            test("_codeToBlocks puts the stacks back when its load fails", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                editor.activity._restoreTrashById = jest.fn(blk => {
                    blocks.blockList[blk].trash = false;
                });
                place(blocks, stack("start", [null, null]));
                editor._codeStacks = exported(blocks, 0);
                const converting = convert(editor);
                blocks.loadNewBlocks.mockImplementation(function () {
                    const firstBlock = this.blockList.length;
                    place(this, stack("start", [null, null]));
                    global.pubsub.emit("loadFailed", {
                        token: 7,
                        firstBlock,
                        error: new Error("load broke")
                    });
                    return 7;
                });

                await expect(converting).rejects.toThrow("load broke");

                expect(blocks.blockList.map(block => block.trash)).toEqual([false, true]);
                expect(keys(editor._codeStacks)).toEqual([0]);
            });

            test("_codeToBlocks puts the stacks back when its load throws", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                editor.activity._restoreTrashById = jest.fn(blk => {
                    blocks.blockList[blk].trash = false;
                });
                place(blocks, stack("start", [null, null]));
                editor._codeStacks = exported(blocks, 0);
                const converting = convert(editor);
                blocks.loadNewBlocks.mockImplementation(() => {
                    throw new Error("first chunk broke");
                });

                await expect(converting).rejects.toThrow("first chunk broke");

                expect(blocks.blockList[0].trash).toBe(false);
                expect(global.pubsub._listeners.finishedLoading).toEqual([]);
                expect(global.pubsub._listeners.loadFailed).toEqual([]);
            });

            test.each(["before", "after"])(
                "refused multisample export %s loading prevents Play",
                async phase => {
                    const editor = createEditor();
                    const { blocks } = editor.activity;
                    place(blocks, stack("start", [null, null]));
                    editor._codeStacks = exported(blocks, 0);
                    JSGenerate.stackASTs = editor._codeStacks;
                    const play = document.createElement("button");
                    play.id = "play";
                    play.onclick = jest.fn();
                    document.body.appendChild(play);
                    prepareConversion(editor);
                    if (phase === "after") JSGenerate.run.mockReturnValueOnce(true);
                    JSGenerate.run.mockReturnValueOnce(false);
                    await editor._runCode();
                    expect(play.onclick).not.toHaveBeenCalled();
                    expect(document.getElementById("editorConsole").textContent).not.toContain(
                        "Code executed successfully!"
                    );
                    play.remove();
                    if (phase === "before") {
                        expect(blocks.sendStackToTrash).not.toHaveBeenCalled();
                        expect(blocks.loadNewBlocks).not.toHaveBeenCalled();
                    } else {
                        expect(blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
                        expect([...editor._codeStacks.values()]).toEqual([null]);
                    }
                }
            );

            test("_codeToBlocks keeps stacks changed after the code was made", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                place(
                    blocks,
                    stack("start", [null, null]),
                    stack("newnote", [null, null, null, null])
                );
                editor._codeStacks = exported(blocks, 0);
                blocks.blockList[0].connections = [null, 1];

                await expect(convert(editor)).rejects.toThrow("The blocks changed");

                expect(blocks.sendStackToTrash).not.toHaveBeenCalled();
                expect(blocks.loadNewBlocks).not.toHaveBeenCalled();
            });

            test("_codeToBlocks keeps stacks with a value changed after the code was made", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                place(blocks, stack("start", [null, 1]), {
                    ...stack("number", [0]),
                    value: 4
                });
                editor._codeStacks = exported(blocks, 0);
                blocks.blockList[1].value = 5;

                await expect(convert(editor)).rejects.toThrow("The blocks changed");

                expect(blocks.sendStackToTrash).not.toHaveBeenCalled();
                expect(blocks.loadNewBlocks).not.toHaveBeenCalled();
            });

            test("_codeToBlocks replaces the loose blocks it made when run again", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                blocks.loadNewBlocks.mockImplementation(function () {
                    const firstBlock = this.blockList.length;
                    place(this, stack("start", [null, null]), stack("print", [null, null, null]));
                    global.pubsub.emit("finishedLoading", { token: 7, firstBlock });
                    return 7;
                });
                const blockList = [
                    [0, "start", 0, 0, [null, null]],
                    [1, "print", 0, 0, [null, null, null]]
                ];
                const twice = async () => {
                    const loadNewBlocks = blocks.loadNewBlocks.getMockImplementation();
                    const converting = convert(editor, blockList);
                    blocks.loadNewBlocks.mockImplementation(loadNewBlocks);
                    await converting;
                };

                await twice();
                expect(keys(editor._codeStacks)).toEqual([0, 1]);
                await twice();

                expect(keys(editor._codeStacks)).toEqual([2, 3]);
                expect(blocks.blockList.filter(block => !block.trash)).toHaveLength(2);
            });

            test("_codeToBlocks waits for queued loads before reading the blocks", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                let loading = true;
                blocks.isLoading.mockImplementation(() => loading);
                JSGenerate.run.mockClear();

                const converting = convert(editor);
                await settled();
                expect(JSGenerate.run).not.toHaveBeenCalled();

                loading = false;
                global.pubsub.emit("finishedLoading", { token: 3 });
                await converting;

                expect(JSGenerate.run).toHaveBeenCalledTimes(2);
            });

            test("_codeToBlocks still lists the stacks kept as blocks", async () => {
                const editor = createEditor();
                JSGenerate.skippedStacks = [
                    { blk: 0, name: null, error: 'CANNOT PROCESS "duplicatenotes" BLOCK' }
                ];
                editor._generateCode();
                global.ast2blocklist_config = { loaded: true };
                acorn.parse.mockReturnValue(ast);
                AST2BlockList.toBlockList.mockReturnValue([]);

                await expect(editor._codeToBlocks()).rejects.toThrow("No valid blocks");

                const text = document.getElementById("editorConsole").textContent;
                expect(text).toContain('start (CANNOT PROCESS "duplicatenotes" BLOCK)');
                expect(text).toContain("No valid blocks could be generated from the code.");
            });

            test("_resetCode waits for a conversion in flight", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                place(blocks, stack("start", [null, null]));
                editor._codeStacks = exported(blocks, 0);
                const order = [];
                const converting = convert(editor);
                converting.then(() => order.push("converted"));
                jest.spyOn(editor, "_generateCode").mockImplementation(() => order.push("reset"));

                await editor._resetCode();

                expect(order).toEqual(["converted", "reset"]);
            });

            test("_codeToBlocks keeps the stacks it replaces out of a full user trash", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                const evicted = [];
                blocks.sendStackToTrash.mockImplementation(function (block) {
                    block.trash = true;
                    this.trashStacks.push(block.blockIndex);
                    if (this.trashStacks.length > 2) evicted.push(this.trashStacks.shift());
                });
                place(blocks, stack("start", [null, null]), stack("start", [null, null]));
                blocks.trashStacks.push(50, 51);
                editor._codeStacks = exported(blocks, 0, 1);

                await convert(editor);

                expect(evicted).toEqual([]);
                expect(blocks.trashStacks).toEqual([50, 51, 0, 1]);
            });

            test("_codeToBlocks keeps a loose stack with a value changed after it was made", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                const blockList = [
                    [0, "storein2", 0, 0, [null, 1, null]],
                    [1, "number", 0, 0, [0]]
                ];
                const converting = convert(editor, blockList);
                blocks.loadNewBlocks.mockImplementation(function () {
                    place(this, stack("storein2", [null, 1, null]), {
                        ...stack("number", [0]),
                        value: 1
                    });
                    global.pubsub.emit("finishedLoading", { token: 7, firstBlock: 0 });
                    return 7;
                });
                await converting;
                expect(keys(editor._codeStacks)).toEqual([0]);
                blocks.blockList[1].value = 2;

                await expect(convert(editor, blockList)).rejects.toThrow("The blocks changed");

                expect(blocks.sendStackToTrash).not.toHaveBeenCalled();
            });

            test("_codeToBlocks keeps a stack edited while a queued load finishes", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                let loading = false;
                blocks.isLoading.mockImplementation(() => loading);
                const converting = convert(editor);
                blocks.loadNewBlocks.mockImplementation(function () {
                    place(this, stack("start", [null, 1]), { ...stack("number", [0]), value: 1 });
                    global.pubsub.emit("finishedLoading", { token: 7, firstBlock: 0 });
                    loading = true;
                    return 7;
                });
                await settled();
                blocks.blockList[1].value = 2;
                loading = false;
                global.pubsub.emit("finishedLoading", { token: 9 });
                await converting;

                await expect(convert(editor)).rejects.toThrow("The blocks changed");

                expect(blocks.sendStackToTrash).not.toHaveBeenCalled();
            });

            test("_codeToBlocks rolls back a block its failed load left half made", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                editor.activity._restoreTrashById = jest.fn();
                const converting = convert(editor);
                blocks.loadNewBlocks.mockImplementation(function () {
                    place(this, stack("start", []));
                    global.pubsub.emit("loadFailed", {
                        token: 7,
                        firstBlock: 0,
                        endBlock: 1,
                        error: new Error("image broke")
                    });
                    return 7;
                });

                await expect(converting).rejects.toThrow("image broke");

                expect(blocks.blockList[0].trash).toBe(true);
            });

            test("_codeToBlocks rolls back only the blocks its failed load made", async () => {
                const editor = createEditor();
                const { blocks } = editor.activity;
                editor.activity._restoreTrashById = jest.fn();
                const converting = convert(editor, [
                    [0, "start", 0, 0, [null, null]],
                    [1, "start", 0, 0, [null, null]]
                ]);
                blocks.loadNewBlocks.mockImplementation(function () {
                    place(this, stack("start", [null, null]), stack("start", [null, null]));
                    global.pubsub.emit("loadFailed", {
                        token: 7,
                        firstBlock: 0,
                        endBlock: 1,
                        error: new Error("load broke")
                    });
                    return 7;
                });

                await expect(converting).rejects.toThrow("load broke");

                expect(blocks.blockList.map(block => block.trash)).toEqual([true, false]);
            });
        });

        test("_codeToBlocks does nothing when _showingHelp is true", async () => {
            const editor = createEditor();
            const consoleEl = document.getElementById("editorConsole");
            consoleEl.textContent = "keep me";
            editor._toggleHelp();
            expect(editor._convertBtn.getAttribute("aria-disabled")).toBe("true");
            expect(editor._runBtn.getAttribute("aria-disabled")).toBe("true");

            await editor._codeToBlocks();

            expect(consoleEl.textContent).toBe("keep me");
            expect(acorn.parse).not.toHaveBeenCalled();
            expect(editor.activity.sendAllToTrash).not.toHaveBeenCalled();

            editor._toggleHelp();
            expect(editor._convertBtn.getAttribute("aria-disabled")).toBe("false");
        });

        test("_runCode does nothing when _showingHelp is true", async () => {
            const editor = createEditor();
            editor._showingHelp = true;
            jest.spyOn(editor, "_codeToBlocks");

            await editor._runCode();

            expect(editor._codeToBlocks).not.toHaveBeenCalled();
        });

        test("_runCode clears old console output and logs new output", async () => {
            const editor = createEditor();

            // The constructor's _setup() already created editorConsole
            const consoleEl = document.getElementById("editorConsole");
            expect(consoleEl).not.toBeNull();
            consoleEl.textContent = "previous output";

            editor._code = "const a = 1;";

            await editor._runCode();

            // Old content should be gone (clearConsole was called)
            expect(consoleEl.textContent).not.toContain("previous output");
        });

        test("_runCode calls _codeToBlocks securely on valid code and clicks playNativeBtn if present", async () => {
            const editor = createEditor();

            const consoleEl = document.getElementById("editorConsole");
            expect(consoleEl).not.toBeNull();

            const playNativeBtn = document.createElement("button");
            playNativeBtn.id = "play";
            document.body.appendChild(playNativeBtn);
            const playSpy = jest.spyOn(playNativeBtn, "click");

            editor._code = "const a = 1;";
            acorn.parse.mockImplementation(() => ({}));

            // Mock _codeToBlocks
            jest.spyOn(editor, "_codeToBlocks").mockResolvedValue(true);

            await editor._runCode();

            expect(editor._codeToBlocks).toHaveBeenCalled();
            expect(playSpy).toHaveBeenCalled();
            expect(consoleEl.textContent).toContain("Code executed successfully!");

            playSpy.mockRestore();
            playNativeBtn.remove();
        });

        test("_runCode logs sandbox error on _codeToBlocks failure", async () => {
            const editor = createEditor();

            const consoleEl = document.getElementById("editorConsole");
            expect(consoleEl).not.toBeNull();

            editor._code = "const a = 1;";
            acorn.parse.mockImplementation(() => ({}));

            // Mock _codeToBlocks to throw
            const error = new Error("Mock sandbox error");
            error.stack = "Mock stack trace";
            jest.spyOn(editor, "_codeToBlocks").mockRejectedValue(error);

            await editor._runCode();

            expect(consoleEl.textContent).toContain("Sandbox Error:");
            expect(consoleEl.textContent).toContain("Mock sandbox error");
            expect(consoleEl.textContent).toContain("Stack trace:");
            expect(consoleEl.textContent).toContain("Mock stack trace");
        });

        test("_runCode logs syntax error on parse failure", async () => {
            const editor = createEditor();

            const consoleEl = document.getElementById("editorConsole");
            expect(consoleEl).not.toBeNull();

            editor._code = "const = ;";
            acorn.parse.mockImplementation(() => {
                throw new SyntaxError("Unexpected token");
            });

            await editor._runCode();

            expect(consoleEl.textContent).toContain("Syntax Error");
        });

        test("_runCode does not call _codeToBlocks on syntax error", async () => {
            const editor = createEditor();
            const consoleEl = document.createElement("div");
            consoleEl.id = "editorConsole";
            document.body.appendChild(consoleEl);

            editor._code = "invalid!!!";
            acorn.parse.mockImplementation(() => {
                throw new SyntaxError("Bad");
            });

            jest.spyOn(editor, "_codeToBlocks");

            await editor._runCode();

            expect(editor._codeToBlocks).not.toHaveBeenCalled();
        });

        test("logConsole appends message to console element", () => {
            const consoleEl = document.createElement("div");
            consoleEl.id = "editorConsole";
            document.body.appendChild(consoleEl);

            JSEditor.logConsole("Test message");

            expect(consoleEl.textContent).toContain("Test message");
        });

        test("logConsole uses default midnightblue color", () => {
            const consoleEl = document.createElement("div");
            consoleEl.id = "editorConsole";
            document.body.appendChild(consoleEl);

            JSEditor.logConsole("Msg");

            const span = consoleEl.querySelector("span");
            expect(span.style.color).toBe("midnightblue");
        });

        test("logConsole uses specified color", () => {
            const consoleEl = document.createElement("div");
            consoleEl.id = "editorConsole";
            document.body.appendChild(consoleEl);

            JSEditor.logConsole("Error msg", "red");

            const span = consoleEl.querySelector("span");
            expect(span.style.color).toBe("red");
        });

        test("logConsole adds line break between messages", () => {
            const consoleEl = document.createElement("div");
            consoleEl.id = "editorConsole";
            document.body.appendChild(consoleEl);

            JSEditor.logConsole("First");
            JSEditor.logConsole("Second");

            const brs = consoleEl.querySelectorAll("br");
            expect(brs.length).toBeGreaterThanOrEqual(1);
        });

        test("logConsole does nothing when console element missing", () => {
            // No console element in DOM
            expect(() => JSEditor.logConsole("msg")).not.toThrow();
        });

        test("clearConsole clears console content", () => {
            const consoleEl = document.createElement("div");
            consoleEl.id = "editorConsole";
            consoleEl.textContent = "some output";
            document.body.appendChild(consoleEl);

            JSEditor.clearConsole();

            expect(consoleEl.textContent).toBe("");
        });

        test("clearConsole does nothing when console element missing", () => {
            expect(() => JSEditor.clearConsole()).not.toThrow();
        });

        test("_changeStyle cycles through styles", () => {
            const editor = createEditor();
            const event = { preventDefault: jest.fn() };
            const initial = editor._currentStyle;

            editor._changeStyle(event);

            expect(editor._currentStyle).toBe((initial + 1) % editor._styles.length);
        });

        test("_changeStyle calls event.preventDefault", () => {
            const editor = createEditor();
            const event = { preventDefault: jest.fn() };

            editor._changeStyle(event);

            expect(event.preventDefault).toHaveBeenCalled();
        });

        test("_changeStyle wraps around to 0 at end", () => {
            const editor = createEditor();
            const event = { preventDefault: jest.fn() };

            // Cycle through all styles
            for (let i = 0; i < editor._styles.length; i++) {
                editor._changeStyle(event);
            }

            expect(editor._currentStyle).toBe(0);
        });
    });
    // -----------------------------------------------------------------------
    // Syntax error highlighting
    //
    // _highlightErrors runs the buffer through acorn and, when it throws,
    // widens the reported character position out to the whole token so the
    // marker covers something the user can see rather than one character.
    // -----------------------------------------------------------------------

    describe("syntax error highlighting", () => {
        /** An editor element whose textContent is `code`. */
        const editorWith = code => {
            const el = document.createElement("div");
            el.textContent = code;
            document.body.appendChild(el);
            return el;
        };

        /** Run _markErrorAtPosition and report the span it asked for. */
        const spanFor = (editor, code, position) => {
            const el = editorWith(code);
            const spy = jest.spyOn(editor, "_markErrorSpan").mockImplementation(() => {});
            editor._markErrorAtPosition(el, position, "boom");
            const call = spy.mock.calls[0];
            spy.mockRestore();
            return { start: call[1], end: call[2], text: code.slice(call[1], call[2]) };
        };

        beforeEach(() => {
            // The outer beforeEach rebuilds document.body (including the
            // overlayCanvas the constructor reads), so only the injected
            // stylesheet needs clearing here.
            const existing = document.getElementById("js-error-styles");
            if (existing) existing.remove();
        });

        describe("_addErrorStyles", () => {
            test("injects the stylesheet once", () => {
                const editor = createEditor();

                editor._addErrorStyles();
                const first = document.getElementById("js-error-styles");
                expect(first).not.toBeNull();
                expect(first.tagName).toBe("STYLE");

                editor._addErrorStyles();
                expect(document.querySelectorAll("#js-error-styles")).toHaveLength(1);
                expect(document.getElementById("js-error-styles")).toBe(first);
            });

            test("defines the .error rule the markers rely on", () => {
                const editor = createEditor();
                editor._addErrorStyles();

                expect(document.getElementById("js-error-styles").textContent).toContain(".error");
            });
        });

        describe("_markErrorAtPosition widens to the whole token", () => {
            test("expands both ways from inside a word", () => {
                const editor = createEditor();
                // position 8 is the "r" of "varx"; the marker should cover the word.
                expect(spanFor(editor, "let a = varx;", 10).text).toBe("varx");
            });

            test("stops at the start of the string", () => {
                const editor = createEditor();
                const span = spanFor(editor, "banana", 3);
                expect(span.start).toBe(0);
                expect(span.end).toBe(6);
            });

            test.each([
                [" ", "space"],
                ["\n", "newline"],
                ["\t", "tab"],
                [";", "semicolon"],
                ["{", "open brace"],
                ["}", "close brace"],
                ["(", "open paren"],
                [")", "close paren"],
                [",", "comma"]
            ])("treats %s as a token boundary (%s)", delimiter => {
                const editor = createEditor();
                const code = `aa${delimiter}target${delimiter}bb`;
                // Start inside "target" and check the delimiters bound it.
                expect(spanFor(editor, code, 5).text).toBe("target");
            });

            test("falls back to a single character when the position is on a delimiter", () => {
                const editor = createEditor();
                // Delimiters on both sides: the left scan sees ";" before the
                // position and the right scan sees ";" at it, so both stop
                // immediately and the span would be zero width. It is widened
                // to one character instead.
                const span = spanFor(editor, "a;;b", 2);
                expect(span.start).toBe(2);
                expect(span.end).toBe(3);
            });

            test("does not run past the end of the buffer", () => {
                const editor = createEditor();
                // The delimiter is the last character, so the one-character
                // fallback has nothing to widen into.
                const span = spanFor(editor, "ab;", 3);
                expect(span.end).toBeLessThanOrEqual(3);
            });
        });

        describe("_highlightErrors", () => {
            test("clears markers from a previous run before re-parsing", () => {
                const editor = createEditor();
                const el = editorWith("");
                el.innerHTML = 'ok <span class="error">bad</span> tail';
                acorn.parse.mockImplementation(() => {});

                editor._highlightErrors(el);

                expect(el.querySelectorAll(".error")).toHaveLength(0);
                // The text survives; only the wrapper goes.
                expect(el.textContent).toContain("bad");
            });

            test("marks the token when acorn reports a position", () => {
                const editor = createEditor();
                const el = editorWith("let a = ;");
                const spy = jest.spyOn(editor, "_markErrorAtPosition").mockImplementation(() => {});
                acorn.parse.mockImplementation(() => {
                    const e = new Error("Unexpected token");
                    e.pos = 8;
                    throw e;
                });

                editor._highlightErrors(el);

                expect(spy).toHaveBeenCalledWith(el, 8, "Unexpected token");
                spy.mockRestore();
            });

            test("marks nothing when the error carries no position", () => {
                const editor = createEditor();
                const el = editorWith("let a = ;");
                const spy = jest.spyOn(editor, "_markErrorAtPosition").mockImplementation(() => {});
                acorn.parse.mockImplementation(() => {
                    throw new Error("no position on this one");
                });

                expect(() => editor._highlightErrors(el)).not.toThrow();
                expect(spy).not.toHaveBeenCalled();
                spy.mockRestore();
            });

            test("leaves a clean buffer alone", () => {
                const editor = createEditor();
                const el = editorWith("let a = 1;");
                const spy = jest.spyOn(editor, "_markErrorAtPosition").mockImplementation(() => {});
                acorn.parse.mockImplementation(() => {});

                editor._highlightErrors(el);

                expect(spy).not.toHaveBeenCalled();
                spy.mockRestore();
            });
        });

        // -----------------------------------------------------------------------
        // BUG-2 fix: _markErrorSpan must preserve hljs syntax highlighting
        //
        // The old implementation did `editor.textContent = ""` which nuked all
        // hljs <span> elements. The TreeWalker-based fix wraps only the error
        // range inside the existing DOM tree.
        // -----------------------------------------------------------------------

        describe("_markErrorSpan preserves hljs highlighting (BUG-2 fix)", () => {
            test("preserves existing hljs spans when marking an error", () => {
                const editor = createEditor();
                const el = document.createElement("div");

                // Simulate hljs-highlighted DOM:
                // <span class="hljs-keyword">const</span> x = <span class="hljs-number">42</span>
                // textContent = "const x = 42"
                const kwSpan = document.createElement("span");
                kwSpan.className = "hljs-keyword";
                kwSpan.textContent = "const";
                el.appendChild(kwSpan);
                el.appendChild(document.createTextNode(" x = "));
                const numSpan = document.createElement("span");
                numSpan.className = "hljs-number";
                numSpan.textContent = "42";
                el.appendChild(numSpan);

                // Mark error at "x" (position 6, length 1)
                editor._markErrorSpan(el, 6, 7, "Unexpected token");

                // hljs-keyword span should still exist
                expect(el.querySelector(".hljs-keyword")).not.toBeNull();
                expect(el.querySelector(".hljs-keyword").textContent).toBe("const");

                // hljs-number span should still exist
                expect(el.querySelector(".hljs-number")).not.toBeNull();
                expect(el.querySelector(".hljs-number").textContent).toBe("42");

                // Error span should be inserted
                const errorSpan = el.querySelector(".error");
                expect(errorSpan).not.toBeNull();
                expect(errorSpan.textContent).toBe("x");
                expect(errorSpan.title).toBe("Unexpected token");
            });

            test("handles error that spans across multiple text nodes", () => {
                const editor = createEditor();
                const el = document.createElement("div");

                // DOM: "ab" + <span class="hljs-keyword">"cd"</span> + "ef"
                // textContent = "abcdef"
                el.appendChild(document.createTextNode("ab"));
                const kwSpan = document.createElement("span");
                kwSpan.className = "hljs-keyword";
                kwSpan.textContent = "cd";
                el.appendChild(kwSpan);
                el.appendChild(document.createTextNode("ef"));

                // Mark error spanning positions 1-5 ("bcde")
                editor._markErrorSpan(el, 1, 5, "Error");

                // Error spans should exist
                const errors = el.querySelectorAll(".error");
                expect(errors.length).toBeGreaterThanOrEqual(1);

                // Collect all error text
                let errorText = "";
                errors.forEach(e => {
                    errorText += e.textContent;
                });
                expect(errorText).toBe("bcde");
                expect(el.querySelector(".hljs-keyword .error").textContent).toBe("cd");
            });

            test("still works correctly on plain text (no hljs spans)", () => {
                const editor = createEditor();
                const el = document.createElement("div");
                el.textContent = "const x = ;";

                editor._markErrorSpan(el, 10, 11, "Unexpected token");

                expect(el.querySelector(".error")).not.toBeNull();
                expect(el.querySelector(".error").textContent).toBe(";");
                expect(el.textContent).toBe("const x = ;");
            });

            test("handles error at the very start of the content", () => {
                const editor = createEditor();
                const el = document.createElement("div");

                const kwSpan = document.createElement("span");
                kwSpan.className = "hljs-keyword";
                kwSpan.textContent = "var";
                el.appendChild(kwSpan);
                el.appendChild(document.createTextNode(" = 1;"));

                // Mark error at "var" (position 0-3)
                editor._markErrorSpan(el, 0, 3, "Use const instead");

                const errorSpan = el.querySelector(".error");
                expect(errorSpan).not.toBeNull();
                expect(errorSpan.textContent).toBe("var");
                expect(errorSpan.title).toBe("Use const instead");

                // Full text content should be preserved
                expect(el.textContent).toBe("var = 1;");
                expect(el.querySelector(".hljs-keyword .error")).toBe(errorSpan);
            });
        });
        describe("debugger and status window coverage", () => {
            let editor;
            beforeEach(() => {
                editor = createEditor();
                JSEditor.logConsole = jest.fn();
            });

            test("_triggerStatusWindow opens status window", () => {
                global.window.widgetWindows = {
                    isOpen: jest.fn().mockReturnValue(false),
                    show: jest.fn()
                };
                global.StatusMatrix = jest.fn().mockImplementation(() => ({
                    init: jest.fn()
                }));
                editor._triggerStatusWindow();
                expect(JSEditor.logConsole).toHaveBeenCalledWith(
                    expect.stringContaining("Status window opened"),
                    "green"
                );

                global.window.widgetWindows.isOpen.mockReturnValue(true);
                editor._triggerStatusWindow();
                expect(JSEditor.logConsole).toHaveBeenCalledWith(
                    expect.stringContaining("Status window is already open"),
                    "blue"
                );
            });

            test("_addDebuggerToLine handles edge cases", () => {
                editor._code = "let x = 1;\nlet y = 2;";
                JSEditor.logConsole.mockClear();

                editor._addDebuggerToLine(-1); // out of bounds
                expect(editor._code).toBe("let x = 1;\nlet y = 2;");
                expect(JSEditor.logConsole).not.toHaveBeenCalled();

                editor._addDebuggerToLine(2); // out of bounds
                expect(editor._code).toBe("let x = 1;\nlet y = 2;");
                expect(JSEditor.logConsole).not.toHaveBeenCalled();

                // valid line but no semicolon
                editor._code = "let x = 1\nlet y = 2";
                editor._addDebuggerToLine(0);
                expect(JSEditor.logConsole).toHaveBeenCalledWith(
                    expect.stringContaining("Cannot add breakpoint"),
                    "red"
                );
                expect(editor._code).toBe("let x = 1\nlet y = 2");

                // adjacent breakpoint
                JSEditor.logConsole.mockClear();
                editor._code = "let x = 1;\ndebugger;\nlet y = 2;";
                editor._addDebuggerToLine(0);
                expect(JSEditor.logConsole).toHaveBeenCalledWith(
                    expect.stringContaining("already a breakpoint on an adjacent line"),
                    "red"
                );
                expect(editor._code).toBe("let x = 1;\ndebugger;\nlet y = 2;");

                // blocked while Help is open
                JSEditor.logConsole.mockClear();
                editor._code = "let x = 1;\nlet y = 2;";
                editor._showingHelp = true;
                editor._addDebuggerToLine(0);
                expect(editor._code).toBe("let x = 1;\nlet y = 2;");
                expect(JSEditor.logConsole).not.toHaveBeenCalled();
                editor._showingHelp = false;

                // success
                JSEditor.logConsole.mockClear();
                editor._code = "let x = 1;\nlet y = 2;";
                editor._addDebuggerToLine(0);
                expect(JSEditor.logConsole).toHaveBeenCalledWith(
                    expect.stringContaining("Debugger added to line"),
                    "green"
                );
            });

            test("_removeDebuggerFromLine handles edge cases", () => {
                editor._code = "let x = 1;\ndebugger;\nlet y = 2;";
                JSEditor.logConsole.mockClear();

                editor._removeDebuggerFromLine(-1);
                expect(editor._code).toBe("let x = 1;\ndebugger;\nlet y = 2;");
                expect(JSEditor.logConsole).not.toHaveBeenCalled();

                editor._removeDebuggerFromLine(3);
                expect(editor._code).toBe("let x = 1;\ndebugger;\nlet y = 2;");
                expect(JSEditor.logConsole).not.toHaveBeenCalled();

                editor._removeDebuggerFromLine(1);
                expect(editor._code).toBe("let x = 1;\nlet y = 2;");
                expect(JSEditor.logConsole).toHaveBeenCalledWith(
                    expect.stringContaining("Debugger removed from line"),
                    "orange"
                );

                // Blocked while Help is open
                JSEditor.logConsole.mockClear();
                editor._code = "let x = 1;\ndebugger;\nlet y = 2;";
                editor._showingHelp = true;
                editor._removeDebuggerFromLine(1);
                expect(editor._code).toBe("let x = 1;\ndebugger;\nlet y = 2;");
                expect(JSEditor.logConsole).not.toHaveBeenCalled();
                editor._showingHelp = false;

                // Not a debugger line
                JSEditor.logConsole.mockClear();
                editor._code = "let x = 1;\nlet y = 2;";
                editor._removeDebuggerFromLine(0);
                expect(editor._code).toBe("let x = 1;\nlet y = 2;");
                expect(JSEditor.logConsole).not.toHaveBeenCalled();
            });

            test("_updateDebugButtons renders keyboard-accessible breakpoint toggles", () => {
                editor._code = "let x = 1;\n";
                editor._updateDebugButtons(editor._code);

                const debugContainer = document.getElementById("debugButtons");
                const addBtn = debugContainer.children[0];
                expect(addBtn.getAttribute("role")).toBe("button");
                expect(addBtn.getAttribute("tabindex")).toBe("0");
                expect(addBtn.getAttribute("aria-label")).toBe("Add breakpoint to line 1");
                expect(addBtn.getAttribute("aria-pressed")).toBe("false");
                expect(addBtn.style.opacity).toBe("0");

                // Visible on keyboard focus, hidden on blur
                addBtn.dispatchEvent(new FocusEvent("focus"));
                expect(addBtn.style.opacity).toBe("1");
                addBtn.dispatchEvent(new FocusEvent("blur"));
                expect(addBtn.style.opacity).toBe("0");

                // Activating via Enter inserts debugger statement and updates button state
                addBtn.dispatchEvent(
                    new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })
                );
                expect(editor._code).toContain("debugger;");

                const removeBtn = debugContainer.children[1];
                expect(removeBtn.getAttribute("role")).toBe("button");
                expect(removeBtn.getAttribute("tabindex")).toBe("0");
                expect(removeBtn.getAttribute("aria-label")).toBe("Remove debugger from line 2");
                expect(removeBtn.getAttribute("aria-pressed")).toBe("true");

                // Activating via Space removes debugger statement
                removeBtn.dispatchEvent(
                    new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true })
                );
                expect(editor._code).not.toContain("debugger;");
            });

            test("_updateDebugButtons restores focus to nearby breakpoint control or editor when focused line is removed", () => {
                // Case 1: Code ends in blank line after debugger removal -> fallback to line 0 control
                editor._code = "let x = 1;\ndebugger;\n";
                editor._updateDebugButtons(editor._code);

                const debugContainer = document.getElementById("debugButtons");
                const removeBtn = debugContainer.children[1];
                removeBtn.focus();
                expect(document.activeElement).toBe(removeBtn);

                removeBtn.dispatchEvent(
                    new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true })
                );
                expect(editor._code).toBe("let x = 1;\n");
                expect(document.activeElement).toBe(debugContainer.children[0]);

                // Case 2: No breakpoint controls remain after removal -> fallback to editor
                editor._code = "debugger;\n";
                editor._updateDebugButtons(editor._code);
                const codebox = editor._editor.querySelector(".editor");
                codebox.tabIndex = 0;

                const soleRemoveBtn = debugContainer.children[0];
                soleRemoveBtn.focus();
                expect(document.activeElement).toBe(soleRemoveBtn);

                soleRemoveBtn.dispatchEvent(
                    new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true })
                );
                expect(document.activeElement).toBe(codebox);
            });

            test("_updateDebugButtons keeps focused breakpoint control visible on mouseleave and syncs code scroll", () => {
                editor._code = Array.from({ length: 12 }, (_, i) => `let line${i} = ${i};`).join(
                    "\n"
                );
                editor._updateDebugButtons(editor._code);

                const debugContainer = document.getElementById("debugButtons");
                const codebox = editor._editor.querySelector(".editor");
                const codeLines = document.getElementById("editorLines");
                Object.defineProperty(codebox, "clientHeight", {
                    value: 60,
                    configurable: true
                });

                const btnLine0 = debugContainer.children[0];
                btnLine0.focus();
                expect(btnLine0.style.opacity).toBe("1");
                btnLine0.dispatchEvent(new MouseEvent("mouseleave"));
                expect(btnLine0.style.opacity).toBe("1");
                btnLine0.dispatchEvent(new FocusEvent("blur"));
                expect(btnLine0.style.opacity).toBe("0");

                // Focusing offscreen line 10 scrolls codebox, debugButtons, and editorLines together
                const btnLine10 = debugContainer.children[10];
                btnLine10.focus();
                expect(codebox.scrollTop).toBe(160);
                expect(debugContainer.scrollTop).toBe(160);
                expect(codeLines.scrollTop).toBe(160);

                // Bidirectional scroll from gutter updates codebox and line numbers
                debugContainer.scrollTop = 40;
                debugContainer.dispatchEvent(new Event("scroll"));
                expect(codebox.scrollTop).toBe(40);
                expect(codeLines.scrollTop).toBe(40);

                // Clamped gutter scroll does not pull codebox back when wrapped source extends further
                Object.defineProperty(debugContainer, "scrollHeight", {
                    value: 100,
                    configurable: true
                });
                Object.defineProperty(debugContainer, "clientHeight", {
                    value: 60,
                    configurable: true
                });
                codebox.scrollTop = 90;
                codeLines.scrollTop = 90;
                debugContainer.scrollTop = 40;
                debugContainer.dispatchEvent(new Event("scroll"));
                expect(codebox.scrollTop).toBe(90);
                expect(codeLines.scrollTop).toBe(90);
            });

            test("_updateDebugButtons uses rendered line positions when lines wrap", () => {
                editor._code = "let wrappedLine0 = true;\nlet targetLine1 = true;";
                editor._updateDebugButtons(editor._code);

                const debugContainer = document.getElementById("debugButtons");
                const codebox = editor._editor.querySelector(".editor");
                const codeLines = document.getElementById("editorLines");
                codebox.textContent = editor._code;
                codebox.scrollTop = 0;
                Object.defineProperty(codebox, "clientHeight", {
                    value: 60,
                    configurable: true
                });

                const origCreateRange = document.createRange.bind(document);
                const origGetBoundingClientRect = codebox.getBoundingClientRect.bind(codebox);
                codebox.getBoundingClientRect = () => ({
                    top: 100,
                    bottom: 160,
                    height: 60
                });
                const rangeSpy = jest.spyOn(document, "createRange").mockImplementation(() => {
                    const r = origCreateRange();
                    r.getBoundingClientRect = () => ({
                        top: 220,
                        bottom: 240,
                        height: 20
                    });
                    return r;
                });

                try {
                    debugContainer.children[1].focus();
                    expect(codebox.scrollTop).toBe(80);
                    expect(debugContainer.scrollTop).toBe(80);
                    expect(codeLines.scrollTop).toBe(80);
                } finally {
                    rangeSpy.mockRestore();
                    codebox.getBoundingClientRect = origGetBoundingClientRect;
                }
            });
        });

        describe("refreshHighlight", () => {
            let editor;

            beforeEach(() => {
                editor = Object.create(JSEditor.prototype);
                editor._editorClosed = false;
                editor.isOpen = true;
            });

            afterEach(() => {
                delete window.hljs;
            });

            test("no-ops when closed or when hljs is not loaded", () => {
                const highlight = jest.fn();
                editor._highlight = highlight;
                editor._codebox = document.createElement("div");

                window.hljs = undefined;
                editor._editorClosed = false;
                editor.refreshHighlight();
                expect(highlight).not.toHaveBeenCalled();

                window.hljs = { highlightElement: jest.fn() };
                editor._editorClosed = true;
                editor.refreshHighlight();
                expect(highlight).not.toHaveBeenCalled();
            });

            test("still refreshes when console is collapsed (isOpen === false)", () => {
                const highlight = jest.fn();
                const codebox = document.createElement("div");
                codebox.textContent = "const x = 1;";

                window.hljs = { highlightElement: jest.fn() };
                editor._editorClosed = false;
                editor.isOpen = false;
                editor._codebox = codebox;
                editor._highlight = highlight;

                editor.refreshHighlight();

                expect(highlight).toHaveBeenCalledWith(codebox);
            });

            test("re-highlights live codebox and preserves caret selection offsets", () => {
                const codebox = document.createElement("div");
                codebox.textContent = "const x = 1;";
                document.body.appendChild(codebox);

                const initialRange = document.createRange();
                initialRange.setStart(codebox.firstChild, 6);
                initialRange.setEnd(codebox.firstChild, 7);
                const selection = window.getSelection();
                selection.removeAllRanges();
                selection.addRange(initialRange);

                const highlight = jest.fn(el => {
                    el.innerHTML = "<span>const </span><span>x</span><span> = 1;</span>";
                });

                window.hljs = { highlightElement: jest.fn() };
                editor._editorClosed = false;
                editor._codebox = codebox;
                editor._highlight = highlight;

                editor.refreshHighlight();

                expect(highlight).toHaveBeenCalledWith(codebox);
                expect(selection.rangeCount).toBe(1);
                expect(selection.toString()).toBe("x");

                selection.removeAllRanges();
                codebox.remove();
            });

            test("preserves backward selection direction (anchor after focus)", () => {
                const codebox = document.createElement("div");
                codebox.textContent = "const x = 1;";
                document.body.appendChild(codebox);

                const selection = window.getSelection();
                selection.setBaseAndExtent(codebox.firstChild, 7, codebox.firstChild, 6);

                const highlight = jest.fn(el => {
                    el.innerHTML = "<span>const </span><span>x</span><span> = 1;</span>";
                });

                window.hljs = { highlightElement: jest.fn() };
                editor._editorClosed = false;
                editor._codebox = codebox;
                editor._highlight = highlight;

                editor.refreshHighlight();

                expect(highlight).toHaveBeenCalledWith(codebox);
                expect(selection.toString()).toBe("x");
                // Anchor should remain at the end of "x" and focus at the start.
                const preAnchor = document.createRange();
                preAnchor.selectNodeContents(codebox);
                preAnchor.setEnd(selection.anchorNode, selection.anchorOffset);
                const preFocus = document.createRange();
                preFocus.selectNodeContents(codebox);
                preFocus.setEnd(selection.focusNode, selection.focusOffset);
                expect(preAnchor.toString().length).toBe(7);
                expect(preFocus.toString().length).toBe(6);

                selection.removeAllRanges();
                codebox.remove();
            });

            test("preserves selection crossing outside to inside the codebox", () => {
                const wrapper = document.createElement("div");
                const outside = document.createElement("span");
                outside.textContent = "label ";
                const codebox = document.createElement("div");
                codebox.textContent = "const x = 1;";
                wrapper.appendChild(outside);
                wrapper.appendChild(codebox);
                document.body.appendChild(wrapper);

                const selection = window.getSelection();
                selection.setBaseAndExtent(outside.firstChild, 2, codebox.firstChild, 5);

                const highlight = jest.fn(el => {
                    el.innerHTML = "<span>const</span><span> x = 1;</span>";
                });

                window.hljs = { highlightElement: jest.fn() };
                editor._editorClosed = false;
                editor._codebox = codebox;
                editor._highlight = highlight;

                editor.refreshHighlight();

                expect(highlight).toHaveBeenCalledWith(codebox);
                expect(selection.anchorNode).toBe(outside.firstChild);
                expect(selection.anchorOffset).toBe(2);
                const preFocus = document.createRange();
                preFocus.selectNodeContents(codebox);
                preFocus.setEnd(selection.focusNode, selection.focusOffset);
                expect(preFocus.toString().length).toBe(5);

                selection.removeAllRanges();
                wrapper.remove();
            });

            test("handles empty codebox and collapsed caret at start and end", () => {
                const codebox = document.createElement("div");
                document.body.appendChild(codebox);
                const selection = window.getSelection();
                const highlight = jest.fn(el => {
                    el.innerHTML = el.textContent ? `<span>${el.textContent}</span>` : "";
                });

                window.hljs = { highlightElement: jest.fn() };
                editor._editorClosed = false;
                editor._codebox = codebox;
                editor._highlight = highlight;

                // Empty codebox
                selection.removeAllRanges();
                editor.refreshHighlight();
                expect(highlight).toHaveBeenCalledTimes(1);
                expect(codebox.textContent).toBe("");

                // Collapsed caret at start
                codebox.textContent = "let a = 1;";
                selection.setBaseAndExtent(codebox.firstChild, 0, codebox.firstChild, 0);
                editor.refreshHighlight();
                expect(codebox.textContent).toBe("let a = 1;");
                const preStart = document.createRange();
                preStart.selectNodeContents(codebox);
                preStart.setEnd(selection.anchorNode, selection.anchorOffset);
                expect(preStart.toString().length).toBe(0);

                // Collapsed caret at end
                codebox.textContent = "let a = 1;";
                selection.setBaseAndExtent(codebox.firstChild, 10, codebox.firstChild, 10);
                editor.refreshHighlight();
                expect(codebox.textContent).toBe("let a = 1;");
                const preEnd = document.createRange();
                preEnd.selectNodeContents(codebox);
                preEnd.setEnd(selection.anchorNode, selection.anchorOffset);
                expect(preEnd.toString().length).toBe(10);

                selection.removeAllRanges();
                codebox.remove();
            });
        });
    });
});
