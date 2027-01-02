global.localStorage = {
    beginnerMode: "false"
};
global._ = x => x;
global.announceToScreenReader = jest.fn();
global.TextEncoder = require("util").TextEncoder;
global.TextDecoder = require("util").TextDecoder;
global.last = arr => arr[arr.length - 1];
global.PITCHES2 = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
global.SOLFEGENAMES = ["do", "re", "mi", "fa", "sol", "la", "ti"];

const musicutils = require("../../utils/musicutils.js");
Object.assign(global, musicutils);
global.debugLog = jest.fn();

const ManagedTimer = require("../../utils/ManagedTimer");
// The editing and drawing methods live in their own modules and are installed
// by the constructor, so they must be global before a keyboard is made.
global.MusicKeyboardEditing = require("../MusicKeyboardEditing.js");
global.MusicKeyboardRendering = require("../MusicKeyboardRendering.js");
global.MusicKeyboardPlayback = require("../MusicKeyboardPlayback.js");
global.MusicKeyboardInput = require("../MusicKeyboardInput.js");
global.MusicKeyboardLayout = require("../MusicKeyboardLayout.js");
global.MusicKeyboardSave = require("../MusicKeyboardSave.js");
const MusicKeyboard = require("../musickeyboard.js");

// Shared across instances. reset between tests.
afterEach(() => {
    while (MusicKeyboard._keyHandlerStack.length > 0) {
        MusicKeyboard._keyHandlerStack.at(-1)._releaseDocumentKeyHandlers();
    }
    MusicKeyboardEditing._wheelMenuOwner = null;
});

describe("MusicKeyboard document key handler ownership", () => {
    let originalOnKeyDown;
    let originalOnKeyUp;

    beforeEach(() => {
        originalOnKeyDown = document.onkeydown;
        originalOnKeyUp = document.onkeyup;
        document.onkeydown = null;
        document.onkeyup = null;
        MusicKeyboard._keyHandlerStack.length = 0;
    });

    afterEach(() => {
        document.onkeydown = originalOnKeyDown;
        document.onkeyup = originalOnKeyUp;
    });

    test("an open keyboard owns the document key handlers", () => {
        const keyboard = new MusicKeyboard({});
        keyboard.addKeyboardShortcuts();

        expect(document.onkeydown).toBe(keyboard._boundKeyDown);
        expect(document.onkeyup).toBe(keyboard._boundKeyUp);
    });

    test("a newer keyboard takes over and hands input back when it closes", () => {
        const first = new MusicKeyboard({});
        const second = new MusicKeyboard({});
        first.addKeyboardShortcuts();
        const firstDown = first._boundKeyDown;
        const firstUp = first._boundKeyUp;

        second.addKeyboardShortcuts();
        expect(document.onkeydown).toBe(second._boundKeyDown);
        expect(document.onkeyup).toBe(second._boundKeyUp);

        second._releaseDocumentKeyHandlers();
        expect(document.onkeydown).toBe(firstDown);
        expect(document.onkeyup).toBe(firstUp);

        first._releaseDocumentKeyHandlers();
        expect(document.onkeydown).toBeNull();
        expect(document.onkeyup).toBeNull();
    });

    test("closing the elder keyboard leaves the newer one in control", () => {
        const first = new MusicKeyboard({});
        const second = new MusicKeyboard({});
        first.addKeyboardShortcuts();
        second.addKeyboardShortcuts();

        first._releaseDocumentKeyHandlers();

        expect(document.onkeydown).toBe(second._boundKeyDown);
        expect(document.onkeyup).toBe(second._boundKeyUp);
    });

    test("restores the handler that was active before any keyboard opened", () => {
        const preexisting = jest.fn();
        document.onkeydown = preexisting;

        const keyboard = new MusicKeyboard({});
        keyboard.addKeyboardShortcuts();
        expect(document.onkeydown).not.toBe(preexisting);

        keyboard._releaseDocumentKeyHandlers();
        expect(document.onkeydown).toBe(preexisting);
    });

    test("re-registering an open keyboard keeps the original handler as the base", () => {
        const preexisting = jest.fn();
        document.onkeydown = preexisting;

        const keyboard = new MusicKeyboard({});
        keyboard.addKeyboardShortcuts();
        // A re-render must not set its own handler as the base.
        keyboard.addKeyboardShortcuts();
        expect(keyboard._boundKeyDown).not.toBe(preexisting);

        keyboard._releaseDocumentKeyHandlers();
        expect(document.onkeydown).toBe(preexisting);
    });

    test("re-rendering an older keyboard does not steal input from the newer one", () => {
        const first = new MusicKeyboard({});
        const second = new MusicKeyboard({});
        first.addKeyboardShortcuts();
        second.addKeyboardShortcuts();
        const secondDown = second._boundKeyDown;

        first.addKeyboardShortcuts();

        expect(document.onkeydown).toBe(secondDown);
    });

    test("focusing a keyboard gives it the document handlers", () => {
        const first = new MusicKeyboard({});
        const second = new MusicKeyboard({});
        first.addKeyboardShortcuts();
        second.addKeyboardShortcuts();
        expect(document.onkeydown).toBe(second._boundKeyDown);

        first._focusKeyboardInput();

        expect(document.onkeydown).toBe(first._boundKeyDown);
        expect(MusicKeyboard._keyHandlerStack[MusicKeyboard._keyHandlerStack.length - 1]).toBe(
            first
        );
    });

    test("focusing a keyboard that is not open does nothing", () => {
        const orphan = new MusicKeyboard({});
        orphan._focusKeyboardInput();
        expect(document.onkeydown).toBeNull();
    });

    test("blurring a keyboard returns document handlers to the base", () => {
        const first = new MusicKeyboard({});
        first.addKeyboardShortcuts();

        first._blurKeyboardInput();

        expect(document.onkeydown).toBeNull();
        expect(document.onkeyup).toBeNull();
    });

    test("closing a blurred keyboard does not restore its handler", () => {
        const first = new MusicKeyboard({});
        const second = new MusicKeyboard({});
        first.addKeyboardShortcuts();
        second.addKeyboardShortcuts();

        second._blurKeyboardInput();
        second._releaseDocumentKeyHandlers();

        expect(document.onkeydown).toBeNull();
        expect(document.onkeyup).toBeNull();
    });

    test("pressing a piano key focuses that keyboard so input follows it", () => {
        const first = new MusicKeyboard({});
        const second = new MusicKeyboard({});
        first.addKeyboardShortcuts();
        second.addKeyboardShortcuts();
        // The newer keyboard owns the document handlers until another is focused.
        expect(document.onkeydown).toBe(second._boundKeyDown);

        const body = document.createElement("div");
        first.widgetWindow = {
            takeFocus: () => first._focusKeyboardInput(),
            getWidgetBody: () => body
        };
        first._createKeyboard = jest.fn();
        first._createTable = jest.fn();
        first._createKeyboardContainers();

        first.keyboardDiv.dispatchEvent(new Event("pointerdown"));

        expect(document.onkeydown).toBe(first._boundKeyDown);
        expect(MusicKeyboard._keyHandlerStack[MusicKeyboard._keyHandlerStack.length - 1]).toBe(
            first
        );
    });

    test.each([
        ["focus moves to another keyboard", second => second._focusKeyboardInput()],
        ["the browser loses focus", () => window.dispatchEvent(new Event("blur"))]
    ])("the keyboard finishes a held note when %s", (_, loseFocus) => {
        const originalPlatformColor = global.platformColor;
        global.platformColor = { orange: "orange" };
        try {
            const makeKeyboard = () => {
                const synth = { trigger: jest.fn(), stopSound: jest.fn() };
                const keyboard = new MusicKeyboard({ logo: { synth } });
                keyboard.bpm = 90;
                keyboard.meterArgs = [4, 0.25];
                keyboard.instrumentMapper = { whiteRow0: "electronic synth" };
                keyboard.blockNumberMapper = { whiteRow0: 1 };
                keyboard._createTable = jest.fn();
                keyboard._updateWidgetWindowSize = jest.fn();
                keyboard._mkbEl = () => ({ style: {}, getAttribute: () => "do__4" });
                keyboard.addKeyboardShortcuts();
                return keyboard;
            };

            const first = makeKeyboard();
            const second = makeKeyboard();
            first._focusKeyboardInput();
            expect(document.onkeydown).toBe(first._boundKeyDown);

            document.onkeydown({
                key: "a",
                keyCode: 65,
                shiftKey: false,
                preventDefault: jest.fn()
            });

            loseFocus(second);

            expect(first.activity.logo.synth.stopSound).toHaveBeenCalledTimes(1);
            expect(first._notesPlayed).toHaveLength(1);
            expect(Number.isFinite(first._notesPlayed[0].duration)).toBe(true);

            document.onkeyup({ key: "a", keyCode: 65 });
            expect(first._notesPlayed).toHaveLength(1);
            expect(second._notesPlayed).toHaveLength(0);
        } finally {
            global.platformColor = originalPlatformColor;
        }
    });
});

describe("MusicKeyboard add-row submenu", () => {
    let originalDocById;
    let originalPlatformColor;
    let originalSlicePath;
    let originalWheelnav;
    let originalTranslate;
    let originalI18nSolfege;

    beforeEach(() => {
        document.body.innerHTML = '<div id="wheelDivptm"></div><div id="addnotes"></div>';
        document.getElementById("addnotes").getBoundingClientRect = () => ({ x: 0, y: 0 });

        originalDocById = global.docById;
        originalPlatformColor = global.platformColor;
        originalSlicePath = global.slicePath;
        originalWheelnav = global.wheelnav;
        originalTranslate = global._;
        originalI18nSolfege = global.i18nSolfege;

        global.docById = id => document.getElementById(id);
        global.platformColor = {
            paletteColors: { pitch: ["#000", "#fff"] },
            exitWheelcolors: ["#000", "#fff"],
            pitchWheelcolors: ["#000", "#fff"],
            blockLabelsWheelcolors: ["#000", "#fff"]
        };
        global.slicePath = () => ({
            DonutSlice: jest.fn(),
            DonutSliceCustomization: () => ({})
        });
        global._ = value => value;
        global.i18nSolfege = val => val;
        global.wheelnav = function () {
            this.raphael = {};
            this.navItems = [];
            this.selectedNavItemIndex = 0;
            this.createWheel = labels => {
                this.navItems = labels.map(() => ({
                    navigateFunction: null,
                    setTooltip: jest.fn(),
                    sliceSelectedAttr: {},
                    sliceHoverAttr: {},
                    titleSelectedAttr: {},
                    titleHoverAttr: {},
                    navItem: { hide: jest.fn(), show: jest.fn() }
                }));
            };
            this.removeWheel = jest.fn();
        };
    });

    afterEach(() => {
        global.docById = originalDocById;
        global.platformColor = originalPlatformColor;
        global.slicePath = originalSlicePath;
        global.wheelnav = originalWheelnav;
        global._ = originalTranslate;
        global.i18nSolfege = originalI18nSolfege;
        document.body.innerHTML = "";
    });

    test("adds a pitch without throwing when the layout only contains hertz rows", () => {
        const loadNewBlocks = jest.fn();
        const keyboard = new MusicKeyboard({
            canvas: { width: 800, height: 600 },
            getStageScale: () => 1,
            turtleBlocksScale: 1,
            blocks: {
                blockList: [],
                loadNewBlocks
            }
        });

        keyboard.layout = [
            { noteName: "hertz", noteOctave: 392, blockNumber: 100001 },
            { noteName: "hertz", noteOctave: 436, blockNumber: 100002 }
        ];

        keyboard._createAddRowPieSubmenu();
        // wheelnav selects the clicked item before calling its navigateFunction.
        keyboard._menuWheel.selectedNavItemIndex = 0;

        expect(() => keyboard._menuWheel.navItems[0].navigateFunction()).not.toThrow();
        expect(loadNewBlocks).toHaveBeenCalledWith([
            [0, ["pitch", {}], 0, 0, [null, 1, 2, null]],
            [1, ["solfege", { value: "do" }], 0, 0, [0]],
            [2, ["number", { value: 4 }], 0, 0, [0]]
        ]);
    });

    test("only the keyboard that opened the shared menu can close it", () => {
        const makeKeyboard = () =>
            new MusicKeyboard({
                canvas: { width: 800, height: 600 },
                getStageScale: () => 1,
                turtleBlocksScale: 1,
                blocks: { blockList: [], loadNewBlocks: jest.fn() }
            });
        const first = makeKeyboard();
        const second = makeKeyboard();
        first.layout = [{ noteName: "hertz", noteOctave: 392, blockNumber: 100001 }];
        second.layout = [{ noteName: "hertz", noteOctave: 436, blockNumber: 100002 }];

        first._createAddRowPieSubmenu();
        expect(MusicKeyboardEditing._wheelMenuOwner).toBe(first);
        const firstWheel = first._menuWheel;
        second._createAddRowPieSubmenu();

        // Taking over tears down the first keyboard's wheels.
        expect(firstWheel.removeWheel).toHaveBeenCalled();
        expect(MusicKeyboardEditing._wheelMenuOwner).toBe(second);

        first._closeWheelMenu();
        expect(docById("wheelDivptm").style.display).not.toBe("none");

        second._closeWheelMenu();
        expect(docById("wheelDivptm").style.display).toBe("none");
    });

    test("positions the Add Note wheel from its own toolbar button, not a sibling window", () => {
        const keyboard = new MusicKeyboard({
            canvas: { width: 800, height: 600 },
            getStageScale: () => 1,
            turtleBlocksScale: 1,
            blocks: { blockList: [], loadNewBlocks: jest.fn() }
        });
        // The toolbar button lives outside the scoped window body.
        const ownButton = document.createElement("div");
        ownButton.getBoundingClientRect = () => ({ x: 10, y: 20 });
        const otherButton = document.createElement("div");
        otherButton.id = "addnotes";
        otherButton.getBoundingClientRect = () => ({ x: 999, y: 999 });
        keyboard._widgetBody = document.createElement("div");
        keyboard._widgetBody.append(otherButton);
        document.body.append(ownButton);

        keyboard._addNoteButton = ownButton;
        keyboard.layout = [{ noteName: "hertz", noteOctave: 392, blockNumber: 100001 }];

        keyboard._createAddRowPieSubmenu();

        // 999 would clamp to the 800-wide canvas edge (600px).
        expect(docById("wheelDivptm").style.left).toBe("10px");
    });

    test("falls back to the document Add Note button when no toolbar reference is kept", () => {
        const keyboard = new MusicKeyboard({
            canvas: { width: 800, height: 600 },
            getStageScale: () => 1,
            turtleBlocksScale: 1,
            blocks: { blockList: [], loadNewBlocks: jest.fn() }
        });
        // A scoped body that does not contain the toolbar button.
        keyboard._widgetBody = document.createElement("div");
        keyboard.layout = [{ noteName: "hertz", noteOctave: 392, blockNumber: 100001 }];

        expect(() => keyboard._createAddRowPieSubmenu()).not.toThrow();
        expect(docById("wheelDivptm").style.left).toBe("0px");
    });

    test("adds next sequential pitch when layout contains existing pitch rows and inherits octave", () => {
        const loadNewBlocks = jest.fn();
        const keyboard = new MusicKeyboard({
            canvas: { width: 800, height: 600 },
            getStageScale: () => 1,
            turtleBlocksScale: 1,
            blocks: {
                blockList: [],
                loadNewBlocks
            }
        });

        // Real rows have real block numbers; only gap-fill padding rows are
        // numbered at or above FAKEBLOCKNUMBER (100000).
        keyboard.layout = [
            { noteName: "do", noteOctave: 5, blockNumber: 7 },
            { noteName: "hertz", noteOctave: 440, blockNumber: 8 }
        ];

        keyboard._createAddRowPieSubmenu();
        // wheelnav selects the clicked item before calling its navigateFunction.
        keyboard._menuWheel.selectedNavItemIndex = 0;

        expect(() => keyboard._menuWheel.navItems[0].navigateFunction()).not.toThrow();
        // After 'do', next pitch in chromatic solfege is 'do♯', and octave 5 is inherited from previous pitch
        expect(loadNewBlocks).toHaveBeenCalledWith([
            [0, ["pitch", {}], 0, 0, [null, 1, 2, null]],
            [1, ["solfege", { value: "do♯" }], 0, 0, [0]],
            [2, ["number", { value: 5 }], 0, 0, [0]]
        ]);
    });

    test("increments octave when rolling over from the last pitch label", () => {
        const loadNewBlocks = jest.fn();
        const keyboard = new MusicKeyboard({
            canvas: { width: 800, height: 600 },
            getStageScale: () => 1,
            turtleBlocksScale: 1,
            blocks: {
                blockList: [],
                loadNewBlocks
            }
        });

        // 'ti' is the 12th / last pitch label in default solfege scale
        keyboard.layout = [{ noteName: "ti", noteOctave: 4, blockNumber: 7 }];

        keyboard._createAddRowPieSubmenu();
        // wheelnav selects the clicked item before calling its navigateFunction.
        keyboard._menuWheel.selectedNavItemIndex = 0;

        expect(() => keyboard._menuWheel.navItems[0].navigateFunction()).not.toThrow();
        // When rolling over after 'ti', next is 'do' and octave increments from 4 to 5
        expect(loadNewBlocks).toHaveBeenCalledWith([
            [0, ["pitch", {}], 0, 0, [null, 1, 2, null]],
            [1, ["solfege", { value: "do" }], 0, 0, [0]],
            [2, ["number", { value: 5 }], 0, 0, [0]]
        ]);
    });

    test("keeps no item selected in the Add Note wheel, before and after a pick", () => {
        const keyboard = new MusicKeyboard({
            canvas: { width: 800, height: 600 },
            getStageScale: () => 1,
            turtleBlocksScale: 1,
            blocks: {
                blockList: [],
                loadNewBlocks: jest.fn()
            }
        });
        keyboard.layout = [{ noteName: "hertz", noteOctave: 392, blockNumber: 100001 }];

        keyboard._createAddRowPieSubmenu();

        // A selected item is redrawn on every mouseover, which moves it out from
        // under the pointer and turns a real click into an outside click.
        const wheel = keyboard._menuWheel;
        expect(wheel.selectedNavItemIndex).toBeNull();
        expect(wheel.navItems.some(item => item.selected)).toBe(false);

        wheel.raphael = { canvas: {} };
        wheel.refreshWheel = jest.fn();
        wheel.selectedNavItemIndex = 0;
        wheel.navItems[0].selected = true;
        wheel.navItems[0].navigateFunction();

        expect(wheel.selectedNavItemIndex).toBeNull();
        expect(wheel.navItems.some(item => item.selected)).toBe(false);
        expect(wheel.refreshWheel).toHaveBeenCalledWith(true);
        expect(keyboard.activity.blocks.loadNewBlocks).toHaveBeenCalledWith([
            [0, ["pitch", {}], 0, 0, [null, 1, 2, null]],
            [1, ["solfege", { value: "do" }], 0, 0, [0]],
            [2, ["number", { value: 4 }], 0, 0, [0]]
        ]);
    });

    test("logs via debugLog for unrecognized label and when no valid aboveBlock exists", () => {
        const loadNewBlocks = jest.fn();
        const keyboard = new MusicKeyboard({
            canvas: { width: 800, height: 600 },
            getStageScale: () => 1,
            turtleBlocksScale: 1,
            blocks: {
                blockList: [],
                loadNewBlocks
            },
            errorMsg: jest.fn()
        });

        keyboard.layout = [
            { noteName: "hertz", noteOctave: 392, blockNumber: 100001 },
            { noteName: "hertz", noteOctave: 436, blockNumber: 100002 }
        ];

        keyboard._createAddRowPieSubmenu();

        // Force selectedNavItemIndex out of bounds so VALUESLABEL[index] is undefined,
        // hitting the default case in the switch statement.
        keyboard._menuWheel.selectedNavItemIndex = 5;
        global.debugLog.mockClear();

        expect(() => keyboard._menuWheel.navItems[0].navigateFunction()).not.toThrow();

        // The default case logs the unrecognized label.
        expect(global.debugLog).toHaveBeenCalledWith("Nothing to do for undefined");
        // All blockNumbers >= FAKEBLOCKNUMBER so else-branch fires too.
        expect(global.debugLog).toHaveBeenCalledWith(
            "Could not find anywhere to insert new block."
        );
    });

    // With the chromatic gap-fill the layout mixes real rows (solfege names)
    // with padding rows (letter names, block numbers >= FAKEBLOCKNUMBER). Add
    // Note has to add the next semitone above the highest real row, once.
    const addPitchRow = (noteNames, octaves) => {
        jest.useFakeTimers();
        const blockList = Array.from({ length: 30 }, () => ({}));
        const keyboard = new MusicKeyboard({
            canvas: { width: 800, height: 600 },
            getStageScale: () => 1,
            turtleBlocksScale: 1,
            errorMsg: jest.fn(),
            turtles: { ithTurtle: () => ({ singer: { keySignature: "C major" } }) },
            blocks: {
                blockList,
                loadNewBlocks: jest.fn(stack => stack.forEach(() => blockList.push({})))
            }
        });
        keyboard.noteNames = noteNames;
        keyboard.octaves = octaves;
        keyboard._rowBlocks = noteNames.map((_, i) => 10 + i);
        keyboard.instruments = noteNames.map(() => "electronic synth");
        keyboard._keysLayout();
        keyboard._addNotesBlockBetween = jest.fn();
        keyboard._createKeyboard = jest.fn();
        keyboard._createTable = jest.fn();

        try {
            keyboard._createAddRowPieSubmenu();
            keyboard._menuWheel.selectedNavItemIndex = 0;
            keyboard._menuWheel.navItems[0].navigateFunction();
            jest.advanceTimersByTime(500);
        } finally {
            jest.useRealTimers();
        }

        const added = keyboard.activity.blocks.loadNewBlocks.mock.calls[0][0];
        return {
            added: [added[1][1][1].value, added[2][1][1].value],
            rows: keyboard.layout.map(note => note.noteName + note.noteOctave)
        };
    };

    test("Add Note adds the next semitone above the highest real row, in its octave", () => {
        const { added, rows } = addPitchRow(["sol", "mi", "re"], [4, 4, 4]);

        expect(added).toEqual(["sol♯", 4]);
        // The new row takes the place of the G♯4 padding row: no duplicate,
        // and no jump past the padded range.
        expect(rows).toEqual([
            "C4",
            "C♯4",
            "re4",
            "D♯4",
            "mi4",
            "F4",
            "F♯4",
            "sol4",
            "sol♯4",
            "A4",
            "A♯4",
            "B4",
            "C5"
        ]);
    });

    // Only checks which pitch block Add Note creates. The row insertion it
    // schedules for 500 ms later is cancelled so it can't run after the test.
    const addPitchToLayout = layout => {
        jest.useFakeTimers();
        const loadNewBlocks = jest.fn();
        const keyboard = new MusicKeyboard({
            canvas: { width: 800, height: 600 },
            getStageScale: () => 1,
            turtleBlocksScale: 1,
            errorMsg: jest.fn(),
            blocks: { blockList: [], loadNewBlocks }
        });
        try {
            keyboard.layout = layout;
            keyboard._createAddRowPieSubmenu();
            keyboard._menuWheel.selectedNavItemIndex = 0;
            keyboard._menuWheel.navItems[0].navigateFunction();
            keyboard._clearWidgetTimers();
            expect(jest.getTimerCount()).toBe(0);
        } finally {
            keyboard._clearWidgetTimers();
            jest.useRealTimers();
        }
        return { keyboard, loadNewBlocks };
    };

    test("Add Note wraps to the lowest free pitch when the top row is ti8", () => {
        const { loadNewBlocks } = addPitchToLayout([
            { noteName: "re", noteOctave: 4, blockNumber: 7 },
            { noteName: "ti", noteOctave: 8, blockNumber: 8 }
        ]);

        expect(loadNewBlocks.mock.calls[0][0].slice(1)).toEqual([
            [1, ["solfege", { value: "do" }], 0, 0, [0]],
            [2, ["number", { value: 1 }], 0, 0, [0]]
        ]);
    });

    test("Add Note adds nothing when every pitch from C1 to B8 is taken", () => {
        const solfege = [
            "do",
            "do♯",
            "re",
            "re♯",
            "mi",
            "fa",
            "fa♯",
            "sol",
            "sol♯",
            "la",
            "la♯",
            "ti"
        ];
        const layout = [];
        for (let octave = 1; octave <= 8; octave++) {
            solfege.forEach(name => {
                layout.push({ noteName: name, noteOctave: octave, blockNumber: layout.length });
            });
        }

        const { keyboard, loadNewBlocks } = addPitchToLayout(layout);

        expect(keyboard.activity.errorMsg).toHaveBeenCalledWith(
            "There is no free pitch left to add to the keyboard."
        );
        expect(loadNewBlocks).not.toHaveBeenCalled();
    });

    test("Add Note after ti adds do in the next octave, over the padding row", () => {
        const { added, rows } = addPitchRow(
            ["do", "re", "mi", "fa", "sol", "la", "ti"],
            [4, 4, 4, 4, 4, 4, 4]
        );

        expect(added).toEqual(["do", 5]);
        expect(rows.filter(row => row === "do5" || row === "C5")).toEqual(["do5"]);
        expect(rows).toHaveLength(13);
    });

    test("initializes noteToKeyMap and safely updates when inserting a new note block via pie menu", () => {
        jest.useFakeTimers();
        global.FIXEDSOLFEGE1 = { "do♯": "C#" };
        const blockList = [{ connections: [null, null] }];
        const loadNewBlocks = jest.fn().mockImplementation(() => {
            blockList.push({ connections: [null, null] });
            return [blockList.length - 1];
        });
        const keyboard = new MusicKeyboard({
            canvas: { width: 800, height: 600 },
            getStageScale: () => 1,
            turtleBlocksScale: 1,
            refreshCanvas: jest.fn(),
            turtles: {
                ithTurtle: () => ({ singer: { keySignature: "C" } })
            },
            blocks: {
                blockList: blockList,
                loadNewBlocks,
                adjustExpandableClampBlock: jest.fn()
            }
        });

        expect(keyboard.noteToKeyMap).toBeDefined();
        expect(typeof keyboard.noteToKeyMap).toBe("object");

        keyboard.layout = [
            { noteName: "do", noteOctave: 4, blockNumber: 0, voice: 0, objId: "cell-0" }
        ];

        keyboard._addNotesBlockBetween = jest.fn();
        keyboard._sortLayout = jest.fn();
        keyboard._createKeyboard = jest.fn();
        keyboard._createTable = jest.fn().mockImplementation(() => {
            if (keyboard.layout.length > 0) {
                keyboard.layout[keyboard.layout.length - 1].objId = "cell-new";
            }
        });
        keyboard._syncLayouts = jest.fn();

        keyboard._createAddRowPieSubmenu();
        keyboard._menuWheel.selectedNavItemIndex = 0;
        keyboard._menuWheel.navItems[0].navigateFunction();

        expect(() => jest.advanceTimersByTime(500)).not.toThrow();
        expect(keyboard.noteToKeyMap).toBeDefined();
        expect(keyboard.noteToKeyMap["do♯4"]).toBe("cell-new");
        expect(keyboard.noteToKeyMap["C#4"]).toBe("cell-new");
        jest.useRealTimers();
    });

    test("safely handles if noteToKeyMap is null or undefined when inserting a new note block", () => {
        jest.useFakeTimers();
        global.FIXEDSOLFEGE1 = { "do♯": "C#" };
        const blockList = [{ connections: [null, null] }];
        const loadNewBlocks = jest.fn().mockImplementation(() => {
            blockList.push({ connections: [null, null] });
            return [blockList.length - 1];
        });
        const keyboard = new MusicKeyboard({
            canvas: { width: 800, height: 600 },
            getStageScale: () => 1,
            turtleBlocksScale: 1,
            refreshCanvas: jest.fn(),
            turtles: {
                ithTurtle: () => ({ singer: { keySignature: "C" } })
            },
            blocks: {
                blockList: blockList,
                loadNewBlocks,
                adjustExpandableClampBlock: jest.fn()
            }
        });

        keyboard.noteToKeyMap = null;
        keyboard.layout = [
            { noteName: "do", noteOctave: 4, blockNumber: 0, voice: 0, objId: "cell-0" }
        ];

        keyboard._addNotesBlockBetween = jest.fn();
        keyboard._sortLayout = jest.fn();
        keyboard._createKeyboard = jest.fn();
        keyboard._createTable = jest.fn().mockImplementation(() => {
            if (keyboard.layout.length > 0) {
                keyboard.layout[keyboard.layout.length - 1].objId = "cell-new";
            }
        });
        keyboard._syncLayouts = jest.fn();

        keyboard._createAddRowPieSubmenu();
        keyboard._menuWheel.selectedNavItemIndex = 0;
        keyboard._menuWheel.navItems[0].navigateFunction();

        expect(() => jest.advanceTimersByTime(500)).not.toThrow();
        expect(keyboard.noteToKeyMap).toBeDefined();
        expect(keyboard.noteToKeyMap["do♯4"]).toBe("cell-new");
        expect(keyboard.noteToKeyMap["C#4"]).toBe("cell-new");
        jest.useRealTimers();
    });

    test("doMIDI populates noteToKeyMap from layout including solfege conversion", async () => {
        global.FIXEDSOLFEGE1 = { do: "C", re: "D" };
        const keyboard = new MusicKeyboard({
            canvas: { width: 800, height: 600 },
            getStageScale: () => 1,
            turtleBlocksScale: 1,
            textMsg: jest.fn(),
            errorMsg: jest.fn(),
            logo: { synth: { inTemperament: "equal" } }
        });

        keyboard.layout = [
            { noteName: "do", noteOctave: 4, objId: "cell-do4" },
            { noteName: "D", noteOctave: 4, objId: "cell-d4" }
        ];

        const originalRequestMIDIAccess = navigator.requestMIDIAccess;
        navigator.requestMIDIAccess = jest.fn().mockResolvedValue({ inputs: new Map() });

        keyboard.doMIDI();

        expect(keyboard.noteToKeyMap).toBeDefined();
        expect(keyboard.noteToKeyMap["do4"]).toBe("cell-do4");
        expect(keyboard.noteToKeyMap["C4"]).toBe("cell-do4");
        expect(keyboard.noteToKeyMap["D4"]).toBe("cell-d4");

        // allow promise to resolve cleanly
        await Promise.resolve();

        navigator.requestMIDIAccess = originalRequestMIDIAccess;
    });

    test("creates pie submenu and sets z-index, top position, and exit wheel correctly", () => {
        window.configureExitWheel = jest.fn();
        document.body.innerHTML =
            '<div id="wheelDivptm"></div><div id="_exitWheel"></div><div id="_tabsWheel"></div><div id="_durationWheel"></div><div id="cell-0"></div>';
        document.getElementById("cell-0").getBoundingClientRect = () => ({ x: 100, y: 400 });

        const keyboard = new MusicKeyboard({
            canvas: { width: 800, height: 600 },
            getStageScale: () => 1,
            turtleBlocksScale: 1
        });

        expect(() => {
            keyboard._createpiesubmenu("cell-0", "0");
        }).not.toThrow();

        expect(docById("wheelDivptm").style.zIndex).toBe("10001");
        expect(docById("wheelDivptm").style.top).toBe("350px"); // min(600 - 250, 400) = 350
        expect(keyboard._exitWheel.selectedNavItemIndex).toBeNull();
        expect(keyboard._exitWheel.navItems[1].enabled).toBe(false);
        expect(keyboard._exitWheel.navItems[0].sliceSelectedAttr.cursor).toBe("pointer");
        expect(window.configureExitWheel).toHaveBeenCalledWith(keyboard._exitWheel);
    });

    test("creates column pie submenu and sets z-index, top position, and exit wheel correctly", () => {
        window.configureExitWheel = jest.fn();
        document.body.innerHTML =
            '<div id="wheelDivptm"></div><div id="_exitWheel"></div><div id="labelcol0"></div>';
        document.getElementById("labelcol0").getBoundingClientRect = () => ({ x: 100, y: 400 });

        const keyboard = new MusicKeyboard({
            canvas: { width: 800, height: 600 },
            getStageScale: () => 1,
            turtleBlocksScale: 1,
            blocks: {
                blockList: [{ connections: [null, 1, null] }, { value: 392 }]
            }
        });
        keyboard.layout = [{ noteName: "hertz", noteOctave: 392, blockNumber: 0 }];

        expect(() => {
            keyboard._createColumnPieSubmenu(0, "synthsblocks");
        }).not.toThrow();

        expect(docById("wheelDivptm").style.zIndex).toBe("10001");
        expect(docById("wheelDivptm").style.top).toBe("300px"); // min(600 - 300, 400) = 300
        expect(keyboard._exitWheel.selectedNavItemIndex).toBeNull();
        expect(keyboard._exitWheel.navItems[1].enabled).toBe(false);
        expect(keyboard._exitWheel.navItems[0].sliceSelectedAttr.cursor).toBe("pointer");
        expect(window.configureExitWheel).toHaveBeenCalledWith(keyboard._exitWheel);
    });

    describe.each([1, 2])("pie menus clamp to the CSS canvas edge at ratio %p", ratio => {
        // An 800x600 CSS canvas whose backing store is ratio times larger,
        // with every anchor at (700, 400): past the right and bottom limits.
        const makeKeyboard = () =>
            new MusicKeyboard({
                canvas: { width: 800 * ratio, height: 600 * ratio },
                getStageScale: () => 1,
                turtleBlocksScale: ratio,
                blocks: {
                    blockList: [{ connections: [null, 1, null] }, { value: 392 }],
                    loadNewBlocks: jest.fn()
                }
            });
        const anchor = () => ({ x: 700, y: 400 });

        beforeEach(() => {
            window.configureExitWheel = jest.fn();
            document.body.innerHTML =
                '<div id="wheelDivptm"></div><div id="addnotes"></div><div id="_exitWheel"></div>' +
                '<div id="_tabsWheel"></div><div id="_durationWheel"></div>' +
                '<div id="cell-0"></div><div id="labelcol0"></div>';
            ["addnotes", "cell-0", "labelcol0"].forEach(id => {
                document.getElementById(id).getBoundingClientRect = anchor;
            });
        });

        test("note menu", () => {
            makeKeyboard()._createpiesubmenu("cell-0", "0");
            // min(800 - 200, 700) and min(600 - 250, 400)
            expect(docById("wheelDivptm").style.left).toBe("600px");
            expect(docById("wheelDivptm").style.top).toBe("350px");
        });

        test("add-row menu", () => {
            const keyboard = makeKeyboard();
            keyboard.layout = [{ noteName: "hertz", noteOctave: 392, blockNumber: 100001 }];
            keyboard._createAddRowPieSubmenu();
            // min(800 - 200, 700) and min(600 - 300, 400)
            expect(docById("wheelDivptm").style.left).toBe("600px");
            expect(docById("wheelDivptm").style.top).toBe("300px");
        });

        test("column menu", () => {
            const keyboard = makeKeyboard();
            keyboard.layout = [{ noteName: "hertz", noteOctave: 392, blockNumber: 0 }];
            keyboard._createColumnPieSubmenu(0, "synthsblocks");
            expect(docById("wheelDivptm").style.left).toBe("600px");
            expect(docById("wheelDivptm").style.top).toBe("300px");
        });
    });

    test("creates column pie submenu with pitchblocks condition and sets octavesWheel tooltips", () => {
        window.configureExitWheel = jest.fn();
        global.platformColor = {
            accidentalsWheelcolors: [],
            accidentalsWheelcolorspush: "#000",
            octavesWheelcolors: []
        };
        document.body.innerHTML =
            '<div id="wheelDivptm"></div><div id="_exitWheel"></div><div id="labelcol0"></div>';
        document.getElementById("labelcol0").getBoundingClientRect = () => ({ x: 100, y: 400 });

        const keyboard = new MusicKeyboard({
            canvas: { width: 800, height: 600 },
            getStageScale: () => 1,
            turtleBlocksScale: 1,
            blocks: {
                blockList: [{ connections: [null, 1, 2] }, { value: "C" }, { value: 4 }]
            }
        });
        keyboard.layout = [{ noteName: "C", noteOctave: 4, blockNumber: 0 }];
        global.wheelnav.prototype.navigateWheel = jest.fn();
        global.wheelnav.prototype.setTooltips = jest.fn(tooltips => {
            if (keyboard._octavesWheel) {
                keyboard._octavesWheel.navItems = tooltips.map(t => ({ tooltip: t }));
            }
        });

        expect(() => {
            keyboard._createColumnPieSubmenu(0, "pitchblocks");
        }).not.toThrow();

        expect(keyboard._octavesWheel.navItems[0].tooltip).toBe(
            "Octave 8 (Shift+↑/↓ to shift octaves)"
        );
    });
    test("creates keyboard without throwing and sets up idContainer", () => {
        global.PITCHES3 = ["C", "D", "E", "F", "G", "A", "B"];
        global.SHARP = "♯";
        global.FLAT = "♭";
        const keyboard = new MusicKeyboard({
            canvas: { width: 800, height: 600 },
            getStageScale: () => 1,
            turtleBlocksScale: 1
        });

        keyboard.keyboardDiv = document.createElement("div");
        document.body.appendChild(keyboard.keyboardDiv);

        keyboard.displayLayout = [
            { noteName: "hertz", noteOctave: 392, blockNumber: 100001 },
            { noteName: "drum", noteOctave: 436, blockNumber: 100002 },
            { noteName: "C", noteOctave: 4, blockNumber: 100003 },
            { noteName: "C#", noteOctave: 4, blockNumber: 100004 },
            { noteName: "Db", noteOctave: 4, blockNumber: 100005 }
        ];
        keyboard.layout = keyboard.displayLayout;
        keyboard.noteNames = [];
        keyboard.octaves = [];
        keyboard.loadHandler = jest.fn();
        keyboard.addKeyboardShortcuts = jest.fn();

        expect(() => keyboard._createKeyboard()).not.toThrow();
        expect(keyboard.idContainer.length).toBeGreaterThan(0);

        document.body.removeChild(keyboard.keyboardDiv);
        delete global.PITCHES3;
        delete global.SHARP;
        delete global.FLAT;
    });
});

describe("MusicKeyboard widgetWindow.onclose & event cleanup", () => {
    let originalWidgetWindows;
    let originalPlatformColor;
    let originalTranslate;
    let originalWheelnav;
    let originalNoteToFrequency;
    let originalConvertFromSolfege;
    let originalPitches;
    let originalPitches2;
    let originalSolfegeNames;
    let mockActivity;

    beforeEach(() => {
        originalWidgetWindows = global.window.widgetWindows;
        originalPlatformColor = global.platformColor;
        originalTranslate = global._;
        originalWheelnav = global.wheelnav;
        originalNoteToFrequency = global.noteToFrequency;
        originalConvertFromSolfege = global.convertFromSolfege;
        originalPitches = global.PITCHES;
        originalPitches2 = global.PITCHES2;
        originalSolfegeNames = global.SOLFEGENAMES;
        mockActivity = {
            turtles: {
                ithTurtle: jest.fn().mockReturnValue({
                    singer: {
                        bpm: [],
                        keySignature: "C Major",
                        movable: false
                    }
                })
            },
            logo: {
                errorMsg: jest.fn(),
                synth: {
                    inTemperament: "equal",
                    stopSound: jest.fn(),
                    trigger: jest.fn(),
                    setMasterVolume: jest.fn()
                }
            },
            canvas: {
                width: 1000,
                height: 1000
            },
            getStageScale: jest.fn().mockReturnValue(1)
        };
        global.window.widgetWindows = {
            windowFor: jest.fn().mockReturnValue({
                clear: jest.fn(),
                show: jest.fn(),
                destroy: jest.fn(),
                onclose: null,
                addButton: jest.fn().mockReturnValue({
                    onclick: null,
                    setAttribute: jest.fn(),
                    style: {
                        removeProperty: jest.fn()
                    }
                }),
                getWidgetBody: jest.fn().mockReturnValue({
                    append: jest.fn(el => document.body.appendChild(el)),
                    style: {}
                }),
                takeFocus: jest.fn(),
                sendToCenter: jest.fn()
            })
        };
        global.Singer = {
            setSynthVolume: jest.fn(),
            masterBPM: 90
        };
        global.DEFAULTVOICE = "electronic synth";
        global.PREVIEWVOLUME = 0.5;
        global.normalizeNoteAccidentals = jest.fn(n => n.replace("𝄫", "bb").replace("♭", "b"));
        global.getNote = jest.fn().mockReturnValue(["F♭", 4]);
        global.FIXEDSOLFEGE1 = {};
        global.SHARP = "♯";
        global.FLAT = "♭";
        global.MATRIXSOLFEHEIGHT = 35;
        global.PITCHES3 = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
        global.platformColor = {
            orange: "#ff5722",
            pitchWheelcolors: ["#000", "#fff"],
            blockLabelsWheelcolors: ["#000", "#fff"],
            accidentalsWheelcolors: [],
            accidentalsWheelcolorspush: "#fff"
        };
        global._ = jest.fn(str => str);
        global.docById = id =>
            document.getElementById(id) || {
                style: {},
                remove: jest.fn(),
                getBoundingClientRect: jest.fn().mockReturnValue({ x: 0, y: 0 })
            };
        global.i18nSolfege = jest.fn(str => str);
        global.slicePath = () => ({
            DonutSlice: jest.fn(),
            DonutSliceCustomization: () => ({})
        });
        global.noteToFrequency = jest.fn().mockReturnValue(261.63);
        global.convertFromSolfege = jest.fn(n => {
            if (n === "do") return "C";
            if (n === "re") return "D";
            if (n === "mi") return "E";
            if (n === "fa") return "F";
            if (n === "sol") return "G";
            if (n === "la") return "A";
            if (n === "ti") return "B";
            return n;
        });
        global.PITCHES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
        global.PITCHES2 = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
        global.SOLFEGENAMES = ["do", "re", "mi", "fa", "sol", "la", "ti"];
        global.wheelnav = function () {
            this.raphael = {};
            this.navItems = [];
            this.selectedNavItemIndex = 0;
            this.colors = [];
            this.createWheel = labels => {
                this.navItems = labels.map(() => ({
                    title: "",
                    navigateFunction: null,
                    setTooltip: jest.fn(),
                    sliceSelectedAttr: {},
                    sliceHoverAttr: {},
                    titleSelectedAttr: {},
                    titleHoverAttr: {}
                }));
            };
            this.removeWheel = jest.fn();
            this.setTooltips = jest.fn();
            this.navigateWheel = jest.fn();
        };
    });

    afterEach(() => {
        global.window.widgetWindows = originalWidgetWindows;
        global.platformColor = originalPlatformColor;
        global._ = originalTranslate;
        global.wheelnav = originalWheelnav;
        global.noteToFrequency = originalNoteToFrequency;
        global.convertFromSolfege = originalConvertFromSolfege;
        global.PITCHES = originalPitches;
        global.PITCHES2 = originalPitches2;
        global.SOLFEGENAMES = originalSolfegeNames;
    });

    test("takes focus only after onfocused is wired", () => {
        const keyboard = new MusicKeyboard(mockActivity);
        keyboard._keysLayout = jest.fn().mockReturnValue([]);
        const win = window.widgetWindows.windowFor();
        win.takeFocus = jest.fn(() => {
            expect(typeof win.onfocused).toBe("function");
            win.onfocused();
        });

        keyboard.init();

        expect(win.takeFocus).toHaveBeenCalledTimes(1);
    });

    test("wheel events on keyboardDiv and keyTable stop propagation", () => {
        const keyboard = new MusicKeyboard(mockActivity);
        keyboard.init();

        const wheelEvent = new Event("wheel", { bubbles: true });
        wheelEvent.stopPropagation = jest.fn();

        keyboard.keyboardDiv.dispatchEvent(wheelEvent);
        expect(wheelEvent.stopPropagation).toHaveBeenCalled();

        const domMouseScrollEvent = new Event("DOMMouseScroll", { bubbles: true });
        domMouseScrollEvent.stopPropagation = jest.fn();

        keyboard.keyTable.dispatchEvent(domMouseScrollEvent);
        expect(domMouseScrollEvent.stopPropagation).toHaveBeenCalled();
    });

    test("onclose stops sequence playback, releases active key, and stops all voices", () => {
        const keyboard = new MusicKeyboard(mockActivity);
        keyboard._keysLayout = jest.fn().mockReturnValue([]);

        keyboard.init();
        keyboard._createTable = jest.fn();
        keyboard._updateWidgetWindowSize = jest.fn();

        // Hold a note using a pointerdown event
        keyboard.displayLayout = [{ noteName: "C", noteOctave: 4, voice: "electronic synth" }];
        const mockElement = {
            id: "whiteRow0",
            addEventListener: jest.fn(),
            style: {},
            setPointerCapture: jest.fn(),
            dispatchEvent: jest.fn()
        };
        keyboard.loadHandler(mockElement, 0, 100);

        const pointerDownListener = mockElement.addEventListener.mock.calls.find(
            call => call[0] === "pointerdown"
        )[1];
        pointerDownListener({ preventDefault: jest.fn(), pointerId: 1 });

        // Simulate close
        keyboard.widgetWindow.onclose();

        // 1. Playback flags reset
        expect(keyboard._stopOrCloseClicked).toBe(true);
        expect(keyboard.playingNow).toBe(false);

        // 2. Active key released
        expect(keyboard._notesPlayed).toHaveLength(1);
        expect(keyboard._notesPlayed[0].objId).toBe("whiteRow0");
        expect(mockElement.style.backgroundColor).toBe("white");

        // 3. Stopped all voices
        expect(mockActivity.logo.synth.stopSound).toHaveBeenCalledWith(0, "electronic synth");
    });

    test("onclose releases held computer-key notes before releasing the key handlers", () => {
        const keyboard = new MusicKeyboard(mockActivity);
        keyboard._keysLayout = jest.fn().mockReturnValue([]);

        keyboard.init();

        const order = [];
        keyboard._releaseActiveNotes = jest.fn(() => order.push("notes"));
        const releaseHandlers = keyboard._releaseDocumentKeyHandlers;
        keyboard._releaseDocumentKeyHandlers = jest.fn(() => {
            order.push("handlers");
            return releaseHandlers.call(keyboard);
        });

        keyboard.widgetWindow.onclose();

        expect(keyboard._releaseActiveNotes).toHaveBeenCalledTimes(1);
        expect(order).toEqual(["notes", "handlers"]);
    });

    test("closing an inactive keyboard leaves the foreground keyboard's held-note state alone", () => {
        // This covers note state and key input only. The close path's
        // voice-wide stopSound calls predate this change and are not asserted.
        const baseWindow = global.window.widgetWindows.windowFor();
        global.window.widgetWindows.windowFor.mockImplementation(() => ({
            ...baseWindow,
            onclose: null
        }));
        const openKeyboard = () => {
            const keyboard = new MusicKeyboard(mockActivity);
            keyboard._keysLayout = jest.fn().mockReturnValue([]);
            keyboard.init();
            keyboard.instrumentMapper = { whiteRow0: "electronic synth" };
            keyboard.blockNumberMapper = { whiteRow0: 1 };
            keyboard._createTable = jest.fn();
            keyboard._updateWidgetWindowSize = jest.fn();
            keyboard._mkbEl = id =>
                id === "whiteRow0" ? { style: {}, getAttribute: () => "do__4" } : null;
            return keyboard;
        };

        const background = openKeyboard();
        const foreground = openKeyboard();
        foreground._focusKeyboardInput();

        // Hold a key on the foreground keyboard.
        document.onkeydown({ key: "a", keyCode: 65, shiftKey: false, preventDefault: jest.fn() });

        background.widgetWindow.onclose();

        // The held note is untouched and the foreground keyboard keeps input.
        expect(foreground._notesPlayed).toHaveLength(0);
        expect(background._notesPlayed).toHaveLength(0);
        expect(document.onkeyup).toBe(foreground._boundKeyUp);

        // Releasing the key still finishes the note once, on the right keyboard.
        document.onkeyup({ key: "a", keyCode: 65 });
        expect(foreground._notesPlayed).toHaveLength(1);
        expect(background._notesPlayed).toHaveLength(0);

        foreground.widgetWindow.onclose();
    });

    test("closing the keyboard that holds a key records that note once", () => {
        const keyboard = new MusicKeyboard(mockActivity);
        keyboard._keysLayout = jest.fn().mockReturnValue([]);
        keyboard.init();
        keyboard.instrumentMapper = { whiteRow0: "electronic synth" };
        keyboard.blockNumberMapper = { whiteRow0: 1 };
        keyboard._createTable = jest.fn();
        keyboard._updateWidgetWindowSize = jest.fn();
        // The key element disappears once onclose clears the key rows, so a
        // release that ran after the teardown would find no key to finish.
        let keyRowsCleared = false;
        const keyRow = {
            replaceChildren: () => {
                keyRowsCleared = true;
            }
        };
        keyboard._mkbEl = id => {
            if (id === "myrow" || id === "myrow2") return keyRow;
            if (id === "whiteRow0" && !keyRowsCleared) {
                return { style: {}, getAttribute: () => "do__4" };
            }
            return null;
        };

        document.onkeydown({ key: "a", keyCode: 65, shiftKey: false, preventDefault: jest.fn() });
        const keyUp = document.onkeyup;

        keyboard.widgetWindow.onclose();

        expect(keyboard._notesPlayed).toHaveLength(1);
        expect(keyboard._notesPlayed[0].objId).toBe("whiteRow0");
        expect(mockActivity.logo.synth.stopSound).toHaveBeenCalledWith(
            0,
            "electronic synth",
            "do4"
        );

        // A keyup that arrives after the close does not record it again.
        keyUp({ key: "a", keyCode: 65 });
        expect(keyboard._notesPlayed).toHaveLength(1);
    });

    test("pointerup finishes the original note when released on a different key", () => {
        const keyboard = new MusicKeyboard(mockActivity);
        keyboard._createTable = jest.fn();
        keyboard._updateWidgetWindowSize = jest.fn();
        keyboard.displayLayout = [
            { noteName: "C", noteOctave: 4, voice: "electronic synth" },
            { noteName: "D", noteOctave: 4, voice: "electronic synth" }
        ];

        const mockElement1 = {
            id: "whiteRow0",
            addEventListener: jest.fn(),
            style: {},
            setPointerCapture: jest.fn(),
            dispatchEvent: jest.fn()
        };
        const mockElement2 = {
            id: "whiteRow1",
            addEventListener: jest.fn(),
            style: {},
            setPointerCapture: jest.fn(),
            dispatchEvent: jest.fn()
        };

        keyboard.loadHandler(mockElement1, 0, 100);
        keyboard.loadHandler(mockElement2, 1, 101);

        const pointerDown1 = mockElement1.addEventListener.mock.calls.find(
            call => call[0] === "pointerdown"
        )[1];
        const pointerUp2 = mockElement2.addEventListener.mock.calls.find(
            call => call[0] === "pointerup"
        )[1];

        // Press down on Key 1
        pointerDown1({ preventDefault: jest.fn(), pointerId: 1 });

        // Release on Key 2
        pointerUp2({ pointerId: 1 });

        expect(keyboard._notesPlayed).toHaveLength(1);
        expect(keyboard._notesPlayed[0].objId).toBe("whiteRow0");
        expect(mockElement1.style.backgroundColor).toBe("white");
    });

    test("pointercancel finishes the original note when canceled on a different key", () => {
        const keyboard = new MusicKeyboard(mockActivity);
        keyboard._createTable = jest.fn();
        keyboard._updateWidgetWindowSize = jest.fn();
        keyboard.displayLayout = [
            { noteName: "C", noteOctave: 4, voice: "electronic synth" },
            { noteName: "D", noteOctave: 4, voice: "electronic synth" }
        ];

        const mockElement1 = {
            id: "whiteRow0",
            addEventListener: jest.fn(),
            style: {},
            setPointerCapture: jest.fn(),
            dispatchEvent: jest.fn()
        };
        const mockElement2 = {
            id: "whiteRow1",
            addEventListener: jest.fn(),
            style: {},
            setPointerCapture: jest.fn(),
            dispatchEvent: jest.fn()
        };

        keyboard.loadHandler(mockElement1, 0, 100);
        keyboard.loadHandler(mockElement2, 1, 101);

        const pointerDown1 = mockElement1.addEventListener.mock.calls.find(
            call => call[0] === "pointerdown"
        )[1];
        const pointerCancel2 = mockElement2.addEventListener.mock.calls.find(
            call => call[0] === "pointercancel"
        )[1];

        // Press down on Key 1
        pointerDown1({ preventDefault: jest.fn(), pointerId: 1 });

        // Cancel on Key 2
        pointerCancel2({ pointerId: 1 });

        expect(keyboard._notesPlayed).toHaveLength(1);
        expect(keyboard._notesPlayed[0].objId).toBe("whiteRow0");
        expect(mockElement1.style.backgroundColor).toBe("white");
    });

    describe("independent pointer inputs", () => {
        const setupPointers = () => {
            const keyboard = new MusicKeyboard(mockActivity);
            keyboard._keysLayout = jest.fn().mockReturnValue([]);
            keyboard.init();
            keyboard._createTable = jest.fn();
            keyboard._updateWidgetWindowSize = jest.fn();

            keyboard.displayLayout = ["C", "D", "E"].map(noteName => ({
                noteName,
                noteOctave: 4,
                voice: "electronic synth"
            }));

            const keys = keyboard.displayLayout.map((_, i) => {
                const element = {
                    id: `whiteRow${i}`,
                    style: {},
                    addEventListener: jest.fn(),
                    setPointerCapture: jest.fn()
                };
                keyboard.loadHandler(element, i, 100 + i);
                return element;
            });

            const fire = (index, type, pointerId) => {
                const handler = keys[index].addEventListener.mock.calls.find(
                    call => call[0] === type
                )[1];
                handler({ pointerId, preventDefault: jest.fn() });
            };

            return { keyboard, keys, fire };
        };

        test.each([
            [0, 1],
            [1, 0]
        ])("records both notes when released in order %i, %i", (first, second) => {
            const { keyboard, keys, fire } = setupPointers();

            fire(0, "pointerdown", 1);
            fire(1, "pointerdown", 2);

            const synth = mockActivity.logo.synth;
            synth.stopSound.mockClear();

            fire(first, "pointerup", first + 1);

            expect(synth.stopSound).toHaveBeenCalledTimes(1);
            expect(synth.stopSound).toHaveBeenCalledWith(
                0,
                "electronic synth",
                keyboard.noteMapper[keys[first].id]
            );
            expect(keyboard._notesPlayed).toHaveLength(1);
            expect(keyboard._notesPlayed[0].objId).toBe(keys[first].id);
            expect(keys[first].style.backgroundColor).toBe("white");
            expect(keys[second].style.backgroundColor).toBe(platformColor.orange);

            fire(second, "pointerup", second + 1);

            expect(keyboard._notesPlayed).toHaveLength(2);
            expect(keyboard._notesPlayed[1].objId).toBe(keys[second].id);
            expect(keys[second].style.backgroundColor).toBe("white");
        });

        test("records three independently held notes", () => {
            const { keyboard, fire } = setupPointers();

            fire(0, "pointerdown", 1);
            fire(1, "pointerdown", 2);
            fire(2, "pointerdown", 3);

            fire(1, "pointerup", 2);
            fire(2, "pointerup", 3);
            fire(0, "pointerup", 1);

            expect(keyboard._notesPlayed.map(note => note.objId)).toEqual([
                "whiteRow1",
                "whiteRow2",
                "whiteRow0"
            ]);
        });

        test("keeps a key held until its last pointer is released", () => {
            const { keyboard, keys, fire } = setupPointers();

            fire(0, "pointerdown", 1);
            fire(0, "pointerdown", 2);

            fire(0, "pointerup", 1);

            expect(keyboard._notesPlayed).toHaveLength(0);
            expect(keys[0].style.backgroundColor).toBe(platformColor.orange);

            fire(0, "pointerup", 2);

            expect(keyboard._notesPlayed).toHaveLength(1);
            expect(keys[0].style.backgroundColor).toBe("white");
        });

        test.each(["pointercancel", "lostpointercapture"])(
            "%s releases only its own note",
            event => {
                const { keyboard, keys, fire } = setupPointers();

                fire(0, "pointerdown", 1);
                fire(1, "pointerdown", 2);

                fire(0, event, 1);

                expect(keyboard._notesPlayed).toHaveLength(1);
                expect(keyboard._notesPlayed[0].objId).toBe("whiteRow0");
                expect(keys[1].style.backgroundColor).toBe(platformColor.orange);

                fire(1, "pointerup", 2);
                expect(keyboard._notesPlayed).toHaveLength(2);
            }
        );

        test("ignores unknown and repeated pointer releases", () => {
            const { keyboard, fire } = setupPointers();

            fire(0, "pointerdown", 1);
            fire(1, "pointerup", 99);

            expect(keyboard._notesPlayed).toHaveLength(0);

            fire(0, "pointerup", 1);
            fire(0, "pointerup", 1);

            expect(keyboard._notesPlayed).toHaveLength(1);
        });

        test("closing the widget records all held pointer notes once", () => {
            const { keyboard, keys, fire } = setupPointers();

            fire(0, "pointerdown", 1);
            fire(1, "pointerdown", 2);

            keyboard.widgetWindow.onclose();

            expect(keyboard._notesPlayed).toHaveLength(2);
            expect(keys[0].style.backgroundColor).toBe("white");
            expect(keys[1].style.backgroundColor).toBe("white");

            fire(0, "pointerup", 1);
            fire(1, "pointerup", 2);

            expect(keyboard._notesPlayed).toHaveLength(2);
        });
    });

    test("__pitchPreview triggers synth with normalized note", () => {
        document.body.innerHTML = '<div id="wheelDivptm"></div>';
        const keyboard = new MusicKeyboard(mockActivity);
        mockActivity.blocks = {
            blockList: {
                100004: {
                    connections: [null, "dummyChildBlockId", "dummyOctaveBlockId"]
                },
                dummyChildBlockId: {
                    value: "C4",
                    text: { text: "" },
                    container: { children: [], setChildIndex: jest.fn() },
                    updateCache: jest.fn(),
                    blocks: { setPitchOctave: jest.fn() },
                    connections: ["dummyConnection0"]
                },
                dummyOctaveBlockId: {
                    value: 4
                }
            }
        };

        keyboard.init();
        keyboard.layout = [{ noteName: "C", noteOctave: 4, blockNumber: 100004 }];
        keyboard.displayLayout = [{ noteName: "C", noteOctave: 4, blockNumber: 100004 }];
        keyboard._createColumnPieSubmenu(0, "pitchblocks");

        // Set titles of mock wheel items
        keyboard._pitchWheel.navItems[0].title = "do";
        keyboard._accidentalsWheel.navItems[0].title = "♭";
        keyboard._octavesWheel.navItems[0].title = "4";

        keyboard._pitchWheel.selectedNavItemIndex = 0;
        keyboard._accidentalsWheel.selectedNavItemIndex = 0;
        keyboard._octavesWheel.selectedNavItemIndex = 0;

        // Call the navigate function
        keyboard._pitchWheel.navItems[0].navigateFunction();

        // Verify normalization and trigger
        expect(global.normalizeNoteAccidentals).toHaveBeenCalledWith("F♭4");
        expect(mockActivity.logo.synth.trigger).toHaveBeenCalled();
    });

    test("synchronizes layout and displayLayout correctly, preserving real block numbers", () => {
        const keyboard = new MusicKeyboard(mockActivity);
        keyboard.noteNames = ["do", "sol"];
        keyboard.octaves = [5, 4];
        keyboard._rowBlocks = [44, 47];
        keyboard.instruments = ["guitar", "guitar"];

        mockActivity.blocks = {
            blockList: {
                44: { name: "pitch", connections: [null, 45, 46, null] },
                45: { value: "do" },
                46: { value: 5 },
                47: { name: "pitch", connections: [null, 48, 49, null] },
                48: { value: "sol" },
                49: { value: 4 }
            },
            adjustDocks: jest.fn(),
            clampBlocksToCheck: [],
            adjustExpandableClampBlock: jest.fn(),
            sendStackToTrash: jest.fn()
        };

        keyboard.init();

        // Check if layout was synchronized correctly
        expect(keyboard.displayLayout.length).toBeGreaterThan(2);

        // Find C5 (do 5) in displayLayout
        const c5Item = keyboard.displayLayout.find(
            item => item.noteName === "C" && item.noteOctave === 5
        );
        expect(c5Item).toBeDefined();
        expect(c5Item.blockNumber).toBe(44); // Real blockNumber should be preserved

        const layoutC5Item = keyboard.layout.find(
            item => item.noteName === "do" && item.noteOctave === 5
        );
        expect(layoutC5Item).toBeDefined();
        expect(layoutC5Item.blockNumber).toBe(44);
    });

    test("handles sorting tie-breakers based on blockNumber", () => {
        const keyboard = new MusicKeyboard(mockActivity);
        // Add two notes with identical frequency (e.g. C4)
        keyboard.noteNames = ["do", "do"];
        keyboard.octaves = [4, 4];
        keyboard._rowBlocks = [99, 44]; // 44 is smaller, so it should sort first
        keyboard.instruments = ["guitar", "guitar"];

        mockActivity.blocks = {
            blockList: {
                44: { name: "pitch", connections: [null, 45, 46, null] },
                45: { value: "do" },
                46: { value: 4 },
                99: { name: "pitch", connections: [null, 100, 101, null] },
                100: { value: "do" },
                101: { value: 4 }
            },
            adjustDocks: jest.fn(),
            clampBlocksToCheck: [],
            adjustExpandableClampBlock: jest.fn(),
            sendStackToTrash: jest.fn()
        };

        keyboard.init();

        const c4Item = keyboard.displayLayout.find(
            item => item.noteName === "C" && item.noteOctave === 4
        );
        expect(c4Item).toBeDefined();
        expect(c4Item.blockNumber).toBe(44); // 44 should be kept as the blockNumber because it was sorted first
    });

    test("handles multi-octave gaps correctly in layout synchronization", () => {
        const keyboard = new MusicKeyboard(mockActivity);
        // E4 (mi 4) and C6 (do 6)
        keyboard.noteNames = ["mi", "do"];
        keyboard.octaves = [4, 6];
        keyboard._rowBlocks = [44, 47];
        keyboard.instruments = ["guitar", "guitar"];

        mockActivity.blocks = {
            blockList: {
                44: { name: "pitch", connections: [null, 45, 46, null] },
                45: { value: "mi" },
                46: { value: 4 },
                47: { name: "pitch", connections: [null, 48, 49, null] },
                48: { value: "do" },
                49: { value: 6 }
            },
            adjustDocks: jest.fn(),
            clampBlocksToCheck: [],
            adjustExpandableClampBlock: jest.fn(),
            sendStackToTrash: jest.fn()
        };

        keyboard.init();

        // Find E4 (mi 4) and C6 (do 6) in displayLayout
        const e4Item = keyboard.displayLayout.find(
            item => item.noteName === "E" && item.noteOctave === 4
        );
        const c6Item = keyboard.displayLayout.find(
            item => item.noteName === "C" && item.noteOctave === 6
        );
        expect(e4Item).toBeDefined();
        expect(c6Item).toBeDefined();

        // Verify that middle octave (e.g. C5) is filled in the displayLayout
        const c5Item = keyboard.displayLayout.find(
            item => item.noteName === "C" && item.noteOctave === 5
        );
        expect(c5Item).toBeDefined();

        // Verify that octave 4 notes (e.g. G4) are filled with octave 4
        const g4Item = keyboard.displayLayout.find(
            item => item.noteName === "G" && item.noteOctave === 4
        );
        expect(g4Item).toBeDefined();
    });

    test("gives every padded key a voice when the keyboard holds a single note", () => {
        const keyboard = new MusicKeyboard(mockActivity);
        // A keyboard built from exactly one pitch block: G4 (sol 4).
        keyboard.noteNames = ["sol"];
        keyboard.octaves = [4];
        keyboard._rowBlocks = [44];
        keyboard.instruments = ["guitar"];

        mockActivity.blocks = {
            blockList: {
                44: { name: "pitch", connections: [null, 45, 46, null] },
                45: { value: "sol" },
                46: { value: 4 }
            },
            adjustDocks: jest.fn(),
            clampBlocksToCheck: [],
            adjustExpandableClampBlock: jest.fn(),
            sendStackToTrash: jest.fn()
        };

        keyboard.init();

        // The keys generated above the single note used to be created without a
        // voice, which made them silent and threw when they were pressed. Every
        // key in the padded octave should carry the source note's voice.
        expect(keyboard.displayLayout).toHaveLength(13);
        expect(keyboard.displayLayout.every(item => item.voice === "guitar")).toBe(true);

        // The padded keys should carry the voice of the note they were built from.
        const c5Item = keyboard.displayLayout.find(
            item => item.noteName === "C" && item.noteOctave === 5
        );
        expect(c5Item).toBeDefined();
        expect(c5Item.voice).toBe("guitar");
    });

    describe("accidentals with the real pitch tables", () => {
        const constants = require("../../utils/musicutils-constants.js");
        const { FIXEDSOLFEGE1 } = require("../../utils/musicutils-i18n.js");

        const initKeyboard = (noteNames, keySignature = "C major") => {
            document.body.innerHTML = "";
            global.MATRIXSOLFEWIDTH = constants.MATRIXSOLFEWIDTH;
            global.EIGHTHNOTEWIDTH = constants.EIGHTHNOTEWIDTH;
            mockActivity.turtles.ithTurtle(0).singer.keySignature = keySignature;
            global.PITCHES = constants.PITCHES;
            global.PITCHES2 = constants.PITCHES2;
            global.FIXEDSOLFEGE1 = FIXEDSOLFEGE1;
            global.convertFromSolfege = musicutils.convertFromSolfege;
            global.noteToFrequency = musicutils.noteToFrequency;

            const keyboard = new MusicKeyboard(mockActivity);
            keyboard.noteNames = noteNames;
            keyboard.octaves = noteNames.map(() => 4);
            keyboard._rowBlocks = noteNames.map((_, i) => 44 + i * 3);
            keyboard.instruments = noteNames.map(() => "guitar");

            const blockList = {};
            noteNames.forEach((name, i) => {
                const b = 44 + i * 3;
                blockList[b] = { name: "pitch", connections: [null, b + 1, b + 2, null] };
                blockList[b + 1] = {
                    value: name,
                    text: { text: name },
                    container: { children: [], setChildIndex: jest.fn() },
                    updateCache: jest.fn(),
                    connections: [b],
                    blocks: {
                        setPitchOctave: (block, octave) => {
                            blockList[blockList[block].connections[2]].value = octave;
                        }
                    }
                };
                blockList[b + 2] = { value: 4 };
            });
            mockActivity.blocks = {
                blockList,
                adjustDocks: jest.fn(),
                clampBlocksToCheck: [],
                adjustExpandableClampBlock: jest.fn(),
                sendStackToTrash: jest.fn()
            };

            keyboard.init();
            return keyboard;
        };

        describe("Shift + Arrow octave shift", () => {
            const keyOf = (keyboard, noteName) =>
                keyboard.displayLayout.find(key => key.noteName === noteName);

            test("moves every key, white and black, to the new octave", () => {
                const keyboard = initKeyboard(["do", "sol"]);
                const before = keyboard.displayLayout.map(key => key.noteOctave);

                keyboard.shiftOctave(1);

                expect(keyboard.displayLayout.map(key => key.noteOctave)).toEqual(
                    before.map(octave => octave + 1)
                );
                for (const key of keyboard.displayLayout) {
                    const element = document.getElementById(key.objId);
                    const [noteName, octave] = element.getAttribute("alt").split("__");
                    expect([noteName, Number(octave)]).toEqual([key.noteName, key.noteOctave]);
                    expect(keyboard.noteMapper[key.objId]).toMatch(
                        new RegExp(key.noteOctave + "$")
                    );
                }
                expect(document.getElementById(keyOf(keyboard, "C").objId).textContent).toContain(
                    "5"
                );
            });

            test("the computer keyboard plays the shifted notes", () => {
                const keyboard = initKeyboard(["do", "sol"]);
                const { trigger } = mockActivity.logo.synth;

                keyboard.shiftOctave(1);
                // A is the first white key (C), W the second black key (D sharp).
                document.onkeydown({ keyCode: 65 });
                document.onkeydown({ keyCode: 87 });

                expect(trigger.mock.calls.map(call => call[1])).toEqual(["C5", "D#5"]);
            });

            test("shifting down moves the keys down an octave", () => {
                const keyboard = initKeyboard(["do", "sol"]);
                const { trigger } = mockActivity.logo.synth;

                keyboard.shiftOctave(-1);
                document.onkeydown({ keyCode: 65 });

                expect(keyboard.noteMapper[keyOf(keyboard, "G").objId]).toBe("G3");
                expect(trigger).toHaveBeenLastCalledWith(0, "C3", 1, "guitar", null, null);
            });

            test("ends a key that is held while the octave changes", () => {
                const keyboard = initKeyboard(["do", "sol"]);
                const { stopSound } = mockActivity.logo.synth;
                keyboard._notesPlayed = [];

                document.onkeydown({ keyCode: 65 });
                keyboard.shiftOctave(1);

                expect(stopSound).toHaveBeenCalledWith(0, "guitar", "C4");
                expect(keyboard._notesPlayed.map(note => note.noteOctave)).toEqual(["C4"]);

                // The release no longer belongs to any held note.
                document.onkeyup({ keyCode: 65 });
                expect(keyboard._notesPlayed).toHaveLength(1);
            });
        });

        const keyLabelFor = blockNumber => {
            const cell = [...document.querySelectorAll("td")].find(td =>
                td.getAttribute("alt")?.endsWith("__" + blockNumber)
            );
            return cell ? cell.textContent : undefined;
        };

        const recordedNote = (keyboard, blockNumber, noteOctave, startTime = 0) => {
            const row = keyboard.displayLayout.find(item => item.blockNumber === blockNumber);
            return {
                startTime,
                noteOctave,
                objId: row.objId,
                duration: 0.25,
                voice: row.voice,
                blockNumber
            };
        };

        const editPitch = (keyboard, blockNumber, pitch, accidental, octave) => {
            const index = keyboard.displayLayout.findIndex(k => k.blockNumber === blockNumber);
            keyboard._createColumnPieSubmenu(
                keyboard.displayLayout.length - index - 1,
                "pitchblocks"
            );
            keyboard._pitchWheel.navItems[0].title = pitch;
            keyboard._accidentalsWheel.navItems[0].title = accidental;
            keyboard._octavesWheel.navItems[0].title = String(octave);
            keyboard._pitchWheel.selectedNavItemIndex = 0;
            keyboard._accidentalsWheel.selectedNavItemIndex = 0;
            keyboard._octavesWheel.selectedNavItemIndex = 0;
            keyboard._pitchWheel.navItems[0].navigateFunction();
            keyboard._exitWheel.navItems[0].navigateFunction();
        };

        test.each([
            ["ti", "♮", "B5", "B5", 83],
            ["re", "♭", "Db5", "C♯5", 73]
        ])(
            "MIDI plays and records an edit to %s%s without reactivation",
            async (pitch, accidental, note, midiName, midiNumber) => {
                const keyboard = initKeyboard(["sol"]);
                const input = new EventTarget();
                const originalRequestMIDIAccess = navigator.requestMIDIAccess;
                navigator.requestMIDIAccess = jest.fn().mockResolvedValue({
                    inputs: new Map([["keyboard", input]])
                });
                mockActivity.textMsg = jest.fn();
                try {
                    keyboard.doMIDI();
                    await Promise.resolve();
                    expect(keyboard.noteToKeyMap.C4).toBeDefined();

                    editPitch(keyboard, 44, pitch, accidental, 5);

                    expect(keyboard.noteToKeyMap.C4).toBeUndefined();
                    const row = keyboard.displayLayout.find(item => item.blockNumber === 44);
                    expect(keyboard.noteToKeyMap[midiName]).toBe(row.objId);
                    mockActivity.logo.synth.trigger.mockClear();
                    input.dispatchEvent(
                        new MessageEvent("midimessage", { data: [144, midiNumber, 100] })
                    );
                    expect(mockActivity.logo.synth.trigger).toHaveBeenCalledWith(
                        0,
                        note,
                        1,
                        "guitar",
                        null,
                        null
                    );
                    input.dispatchEvent(
                        new MessageEvent("midimessage", { data: [128, midiNumber, 0] })
                    );
                    expect(keyboard._notesPlayed[0]).toMatchObject({
                        noteOctave: note,
                        objId: row.objId,
                        blockNumber: 44
                    });
                    expect(navigator.requestMIDIAccess).toHaveBeenCalledTimes(1);
                } finally {
                    navigator.requestMIDIAccess = originalRequestMIDIAccess;
                }
            }
        );

        test.each([
            ["equal", true],
            ["equal19", false],
            ["meantone", false]
        ])("maps flat MIDI aliases only in 12-EDO: %s", (temperament, mapsAlias) => {
            const keyboard = initKeyboard(["sol"]);
            keyboard.layout = [{ noteName: "re♭", noteOctave: 5, objId: "blackRow0" }];
            mockActivity.logo.synth.inTemperament = temperament;
            keyboard._refreshNoteToKeyMap();
            expect(keyboard.noteToKeyMap["D♭5"]).toBe("blackRow0");
            expect(keyboard.noteToKeyMap["C♯5"]).toBe(mapsAlias ? "blackRow0" : undefined);
        });

        test.each(["la", "hertz"])(
            "keeps an added %s row when another row is edited",
            addedName => {
                const keyboard = initKeyboard(["do", "sol", addedName]);
                keyboard.noteNames.pop();
                keyboard.octaves.pop();
                keyboard.instruments.pop();
                keyboard._syncLayouts();

                editPitch(keyboard, 44, "re", "♮", 4);

                const row = keyboard.displayLayout.find(item => item.blockNumber === 50);
                expect(row).toMatchObject({ noteOctave: 4, voice: "guitar" });
                const sourceIndex = keyboard._rowBlocks.indexOf(50);
                expect(keyboard.noteNames[sourceIndex]).toBe(addedName);
                expect(keyboard.octaves[sourceIndex]).toBe(4);
                expect(keyboard.instruments[sourceIndex]).toBe("guitar");
                expect(keyLabelFor(50)).toBeDefined();
                if (addedName === "la") {
                    editPitch(keyboard, 50, "ti", "♮", 5);
                    expect(
                        keyboard.noteMapper[
                            keyboard.displayLayout.find(item => item.blockNumber === 50).objId
                        ]
                    ).toBe("B5");
                }
            }
        );

        test.each([
            ["la", "♯", 4, "la♯", "A#4"],
            ["re", "♭", 5, "re♭", "Db5"],
            ["do", "♮", 5, "do", "C5"]
        ])(
            "persists a row edit to %s%s%s in recorded notes and piano keys",
            (pitch, accidental, octave, value, note) => {
                const keyboard = initKeyboard(["do", "sol"]);
                keyboard._notesPlayed = [
                    recordedNote(keyboard, 47, "G4"),
                    recordedNote(keyboard, 44, "C4", 1000)
                ];

                editPitch(keyboard, 47, pitch, accidental, octave);

                expect(mockActivity.blocks.blockList[48].value).toBe(value);
                expect(mockActivity.blocks.blockList[49].value).toBe(octave);
                expect(keyboard.noteNames).toEqual(["do", value]);
                expect(keyboard.octaves).toEqual([4, octave]);
                const row = keyboard.displayLayout.find(k => k.blockNumber === 47);
                expect(keyboard.noteMapper[row.objId]).toBe(note);
                expect(keyboard._notesPlayed[0]).toMatchObject({
                    noteOctave: note,
                    objId: row.objId,
                    blockNumber: 47,
                    duration: 0.25
                });
                expect(keyboard._notesPlayed[1].noteOctave).toBe("C4");
                expect(keyLabelFor(47)).toContain(String(octave));
                expect(
                    [...document.querySelectorAll("[id^=labelcol]")].map(cell => cell.textContent)
                ).toContain(musicutils.convertFromSolfege(value) + octave);
            }
        );

        test("keeps recorded padding notes attached to their pitches after a row edit", () => {
            const keyboard = initKeyboard(["do", "sol"]);
            const padding = keyboard.displayLayout.find(k => k.noteName === "D");
            keyboard._notesPlayed = [recordedNote(keyboard, padding.blockNumber, "D4")];

            editPitch(keyboard, 47, "la", "♯", 4);

            const row = keyboard.displayLayout.find(k => k.noteName === "D");
            expect(keyboard._notesPlayed[0]).toMatchObject({
                noteOctave: "D4",
                objId: row.objId,
                blockNumber: row.blockNumber
            });
        });

        test.each(["guitar", "piano"])(
            "keeps guitar recordings when merging into a %s row",
            voice => {
                const keyboard = initKeyboard(["do", "sol"]);
                keyboard.instruments[0] = voice;
                keyboard.displayLayout = keyboard._keysLayout();
                keyboard._createKeyboard();
                const pending = [];
                jest.spyOn(keyboard, "_setWidgetTimeout").mockImplementation(callback => {
                    pending.push(callback);
                });
                keyboard._notesPlayed = [recordedNote(keyboard, 47, "G4")];

                editPitch(keyboard, 47, "do", "♮", 4);

                expect(
                    keyboard.displayLayout.filter(k => k.noteName === "C" && k.noteOctave === 4)
                ).toHaveLength(1);
                expect(keyboard._notesPlayed[0]).toMatchObject({
                    noteOctave: "C4",
                    objId: "whiteRow0",
                    blockNumber: 44
                });
                expect(keyboard._rowBlocks).toEqual([44]);
                editPitch(keyboard, 44, "re", "♮", 4);
                expect(keyboard.displayLayout.some(k => k.blockNumber === 47)).toBe(false);
                expect(keyboard._notesPlayed[0].noteOctave).toBe("D4");
                expect(keyboard._notesPlayed[0].voice).toBe("guitar");
                pending.forEach(callback => callback());
                expect(mockActivity.blocks.sendStackToTrash).toHaveBeenCalledWith(
                    mockActivity.blocks.blockList[47]
                );
            }
        );

        test("updates recorded frequencies and Hertz keys", () => {
            const keyboard = initKeyboard(["hertz"]);
            keyboard._notesPlayed = [recordedNote(keyboard, 44, 4)];
            keyboard._createColumnPieSubmenu(0, "synthsblocks");
            keyboard._pitchWheel.navItems[0].title = "392";
            keyboard._pitchWheel.selectedNavItemIndex = 0;
            keyboard._pitchWheel.navItems[0].navigateFunction();
            keyboard._exitWheel.navItems[0].navigateFunction();

            expect(mockActivity.blocks.blockList[45].value).toBe(392);
            expect(keyboard.octaves).toEqual([392]);
            expect(keyboard._notesPlayed[0].noteOctave).toBe(392);
            expect(keyboard.noteMapper.hertzRow0).toBe(392);
            expect(keyLabelFor(44)).toContain("392");
        });

        test("keeps a flat lowest note (E♭4 in C minor) on its key", () => {
            const keyboard = initKeyboard(["mi♭", "sol"]);

            const eFlat = keyboard.layout.find(k => k.blockNumber === 44);
            expect(eFlat).toMatchObject({ noteName: "mi♭", noteOctave: 4 });
            expect(keyLabelFor(44)).toContain("E♭4");
        });

        test("labels sharp keys with their note name", () => {
            initKeyboard(["re♯", "sol"]);

            expect(keyLabelFor(44)).toContain("D♯4");
        });

        test("orders fixed-Do accidentals by pitch in a minor key", () => {
            const keyboard = initKeyboard(["la♭", "sol"], "C minor");
            const keyNames = () => keyboard.displayLayout.map(k => k.noteName + k.noteOctave);
            const expected = [
                "C4",
                "C♯4",
                "D4",
                "D♯4",
                "E4",
                "F4",
                "F♯4",
                "G4",
                "A♭4",
                "A4",
                "A♯4",
                "B4",
                "C5"
            ];

            expect(keyNames()).toEqual(expected);

            keyboard._sortLayout();

            expect(keyNames()).toEqual(expected);
        });
    });
});

describe("MusicKeyboard core logic", () => {
    let savedNoteToFrequency;
    let savedLast;
    let savedEighthNoteWidth;
    let savedDocById;
    let savedBeginnerMode;

    beforeEach(() => {
        savedNoteToFrequency = global.noteToFrequency;
        savedLast = global.last;
        savedEighthNoteWidth = global.EIGHTHNOTEWIDTH;
        savedDocById = global.docById;
        savedBeginnerMode = global.beginnerMode;

        global.noteToFrequency = jest.fn(name => ({ do4: 261, sol4: 392 })[name] ?? 0);
        global.last = array => array[array.length - 1];
        global.EIGHTHNOTEWIDTH = 24;
        global.docById = jest.fn(() => ({ getAttribute: () => "0.5", remove: jest.fn() }));
        global.beginnerMode = "false";
    });

    afterEach(() => {
        global.noteToFrequency = savedNoteToFrequency;
        global.last = savedLast;
        global.EIGHTHNOTEWIDTH = savedEighthNoteWidth;
        global.docById = savedDocById;
        global.beginnerMode = savedBeginnerMode;
    });

    describe("addRowBlock", () => {
        test("appends a row block", () => {
            const keyboard = new MusicKeyboard({});
            keyboard._rowBlocks = [];

            keyboard.addRowBlock(5);

            expect(keyboard._rowBlocks).toEqual([5]);
        });

        test("offsets duplicate row blocks to keep them unique", () => {
            const keyboard = new MusicKeyboard({});
            keyboard._rowBlocks = [5];

            keyboard.addRowBlock(5);

            expect(keyboard._rowBlocks).toEqual([5, 1000005]);
        });
    });

    describe("_noteWidth", () => {
        test("scales the width by the note value and cell scale", () => {
            const keyboard = new MusicKeyboard({});
            keyboard._cellScale = 1;

            expect(keyboard._noteWidth(0.25)).toBe(48);
        });

        test("never returns less than the minimum width", () => {
            const keyboard = new MusicKeyboard({});
            keyboard._cellScale = 1;

            expect(keyboard._noteWidth(0.001)).toBe(15);
        });
    });

    describe("clearBlocks", () => {
        test("resets the note names and octaves", () => {
            const keyboard = new MusicKeyboard({});
            keyboard.noteNames = ["do", "re"];
            keyboard.octaves = [4, 4];

            keyboard.clearBlocks();

            expect(keyboard.noteNames).toEqual([]);
            expect(keyboard.octaves).toEqual([]);
        });
    });

    describe("_sortLayout", () => {
        test("orders pitches by frequency and pushes hertz rows to the end", () => {
            const keyboard = new MusicKeyboard({});
            keyboard.activity = {
                turtles: { ithTurtle: () => ({ singer: { keySignature: "C major" } }) }
            };
            keyboard.keyboardShown = true;
            keyboard._createKeyboard = jest.fn();
            keyboard._removePitchBlock = jest.fn();
            keyboard._syncLayouts = jest.fn();
            keyboard.layout = [
                { noteName: "sol", noteOctave: 4, blockNumber: 3 },
                { noteName: "hertz", noteOctave: 440, blockNumber: 5 },
                { noteName: "do", noteOctave: 4, blockNumber: 1 }
            ];

            keyboard._sortLayout();

            expect(keyboard.layout.map(item => item.noteName)).toEqual(["do", "sol", "hertz"]);
            expect(keyboard._createKeyboard).toHaveBeenCalled();
            expect(keyboard._removePitchBlock).not.toHaveBeenCalled();
        });

        test("removes a duplicate pitch and rebuilds the table when hidden", () => {
            const keyboard = new MusicKeyboard({});
            keyboard.activity = {
                turtles: { ithTurtle: () => ({ singer: { keySignature: "C major" } }) }
            };
            keyboard.keyboardShown = false;
            keyboard._createTable = jest.fn();
            keyboard._removePitchBlock = jest.fn();
            keyboard.layout = [
                { noteName: "do", noteOctave: 4, blockNumber: 1 },
                { noteName: "do", noteOctave: 4, blockNumber: 2 }
            ];

            keyboard._sortLayout();

            expect(keyboard.layout).toHaveLength(1);
            expect(keyboard._removePitchBlock).toHaveBeenCalledWith(2);
            expect(keyboard._createTable).toHaveBeenCalled();
        });
    });

    describe("_updateDuration", () => {
        test("rounds the matching note duration to the nearest eighth", () => {
            const keyboard = new MusicKeyboard({});
            keyboard._createTable = jest.fn();
            keyboard._notesPlayed = [
                { startTime: 0, duration: 1 },
                { startTime: 100, duration: 1 }
            ];

            keyboard._updateDuration(0, [1, 4]);

            expect(keyboard._notesPlayed[0].duration).toBe(0.25);
            expect(keyboard._notesPlayed[1].duration).toBe(1);
            expect(keyboard._createTable).toHaveBeenCalled();
        });
    });

    describe("_addNotes", () => {
        test("appends divided copies and shifts later notes forward", () => {
            const keyboard = new MusicKeyboard({});
            keyboard._createTable = jest.fn();
            keyboard._notesPlayed = [
                { startTime: 0, duration: 1, noteOctave: "do4" },
                { startTime: 100, duration: 1, noteOctave: "re4" }
            ];

            keyboard._addNotes("cell0", 0, 2);

            expect(keyboard._notesPlayed).toHaveLength(4);
            expect(keyboard._notesPlayed.map(note => note.startTime)).toEqual([
                0, 1000, 2000, 1100
            ]);
            expect(keyboard._createTable).toHaveBeenCalled();
        });
    });

    describe("_deleteNotes", () => {
        test("removes every note sharing the given start time", () => {
            const keyboard = new MusicKeyboard({});
            keyboard._createTable = jest.fn();
            keyboard._notesPlayed = [
                { startTime: 0, duration: 1 },
                { startTime: 100, duration: 1 }
            ];

            keyboard._deleteNotes(0);

            expect(keyboard._notesPlayed).toHaveLength(1);
            expect(keyboard._notesPlayed[0].startTime).toBe(100);
            expect(keyboard._createTable).toHaveBeenCalled();
        });
    });

    describe("_divideNotes", () => {
        test("splits a note into equal shorter notes", () => {
            const keyboard = new MusicKeyboard({});
            keyboard._createTable = jest.fn();
            keyboard._notesPlayed = [{ startTime: 0, duration: 1, noteOctave: "do4" }];

            keyboard._divideNotes(0, 2);

            expect(keyboard._notesPlayed).toHaveLength(2);
            expect(keyboard._notesPlayed.map(note => note.duration)).toEqual([0.5, 0.5]);
            expect(keyboard._notesPlayed.map(note => note.startTime)).toEqual([0, 500]);
        });

        test("leaves the note untouched when the division is too short", () => {
            const keyboard = new MusicKeyboard({});
            keyboard._createTable = jest.fn();
            keyboard._notesPlayed = [{ startTime: 0, duration: 1, noteOctave: "do4" }];

            keyboard._divideNotes(0, 100);

            expect(keyboard._notesPlayed).toHaveLength(1);
            expect(keyboard._notesPlayed[0].duration).toBe(1);
        });
    });

    describe("_removePitchBlock", () => {
        test("splices the block out of its connection chain and trashes it", () => {
            const keyboard = new MusicKeyboard({});
            const blockList = {
                10: { connections: [2, 99, 20] },
                2: { name: "musickeyboard", connections: [0, 10] },
                20: { connections: [10, null] }
            };
            const sendStackToTrash = jest.fn();
            const adjustDocks = jest.fn();
            const refreshCanvas = jest.fn();
            keyboard.blockNo = 2;
            keyboard.activity = {
                blocks: {
                    blockList,
                    sendStackToTrash,
                    adjustDocks,
                    clampBlocksToCheck: []
                },
                refreshCanvas
            };

            keyboard._removePitchBlock(10);

            expect(blockList[2].connections[1]).toBe(20);
            expect(blockList[20].connections[0]).toBe(2);
            expect(blockList[10].connections[2]).toBeNull();
            expect(sendStackToTrash).toHaveBeenCalledWith(blockList[10]);
            expect(adjustDocks).toHaveBeenCalledWith(2, true);
            expect(keyboard.activity.blocks.clampBlocksToCheck).toEqual([[2, 0]]);
            expect(refreshCanvas).toHaveBeenCalled();
        });

        test("safely ignores undefined, null, or missing block without throwing", () => {
            const keyboard = new MusicKeyboard({});
            const sendStackToTrash = jest.fn();
            keyboard.activity = {
                blocks: {
                    blockList: {},
                    sendStackToTrash,
                    adjustDocks: jest.fn(),
                    clampBlocksToCheck: []
                },
                refreshCanvas: jest.fn()
            };

            expect(() => keyboard._removePitchBlock(undefined)).not.toThrow();
            expect(() => keyboard._removePitchBlock(null)).not.toThrow();
            expect(() => keyboard._removePitchBlock(1000005)).not.toThrow();
            expect(sendStackToTrash).not.toHaveBeenCalled();
        });

        test("safely ignores block with invalid, empty, or single connection", () => {
            const keyboard = new MusicKeyboard({});
            const sendStackToTrash = jest.fn();
            keyboard.activity = {
                blocks: {
                    blockList: {
                        5: { connections: [] },
                        6: { connections: null },
                        7: { connections: [2] }
                    },
                    sendStackToTrash,
                    adjustDocks: jest.fn(),
                    clampBlocksToCheck: []
                },
                refreshCanvas: jest.fn()
            };

            expect(() => keyboard._removePitchBlock(5)).not.toThrow();
            expect(() => keyboard._removePitchBlock(6)).not.toThrow();
            expect(() => keyboard._removePitchBlock(7)).not.toThrow();
            expect(sendStackToTrash).not.toHaveBeenCalled();
        });

        test("safely detaches surviving parent when child is missing", () => {
            const keyboard = new MusicKeyboard({});
            const sendStackToTrash = jest.fn();
            const blockList = {
                10: { connections: [2, 999] },
                2: { name: "musickeyboard", connections: [0, 10] }
            };
            keyboard.activity = {
                blocks: {
                    blockList,
                    sendStackToTrash,
                    adjustDocks: jest.fn(),
                    clampBlocksToCheck: []
                },
                refreshCanvas: jest.fn()
            };

            keyboard._removePitchBlock(10);

            expect(blockList[2].connections[1]).toBeNull();
            expect(sendStackToTrash).toHaveBeenCalledWith(blockList[10]);
        });

        test("safely detaches surviving child when parent is missing", () => {
            const keyboard = new MusicKeyboard({});
            const sendStackToTrash = jest.fn();
            const blockList = {
                10: { connections: [999, 20] },
                20: { connections: [10, null] }
            };
            keyboard.activity = {
                blocks: {
                    blockList,
                    sendStackToTrash,
                    adjustDocks: jest.fn(),
                    clampBlocksToCheck: []
                },
                refreshCanvas: jest.fn()
            };

            keyboard._removePitchBlock(10);

            expect(blockList[20].connections[0]).toBeNull();
            expect(sendStackToTrash).toHaveBeenCalledWith(blockList[10]);
        });

        test("safely handles musickeyboard parent with null or insufficient connections", () => {
            const keyboard = new MusicKeyboard({});
            const sendStackToTrash = jest.fn();
            const blockList = {
                10: { connections: [2, 20] },
                2: { name: "musickeyboard", connections: null },
                20: { connections: [10, null] }
            };
            keyboard.activity = {
                blocks: {
                    blockList,
                    sendStackToTrash,
                    adjustDocks: jest.fn(),
                    clampBlocksToCheck: []
                },
                refreshCanvas: jest.fn()
            };

            expect(() => keyboard._removePitchBlock(10)).not.toThrow();
            expect(blockList[20].connections[0]).toBe(2);
            expect(sendStackToTrash).toHaveBeenCalledWith(blockList[10]);
        });
    });

    describe("_roundNoteDuration", () => {
        test("rounds to the nearest sixteenth in normal mode", () => {
            const keyboard = new MusicKeyboard({});

            expect(keyboard._roundNoteDuration(0.3)).toBeCloseTo(0.3125);
        });

        test("rounds to the nearest eighth in beginner mode", () => {
            const keyboard = new MusicKeyboard({ beginnerMode: true });

            expect(keyboard._roundNoteDuration(0.2)).toBeCloseTo(0.25);
        });

        test("clamps a rounded-to-zero duration to the minimum positive value", () => {
            const keyboard = new MusicKeyboard({});

            expect(keyboard._roundNoteDuration(0.01)).toBe(0.125);
        });

        test("returns a positive duration for a negative input", () => {
            const keyboard = new MusicKeyboard({});

            expect(keyboard._roundNoteDuration(-0.3)).toBeCloseTo(0.3125);
        });
    });

    describe("_updatePlayButtonIcon", () => {
        test("shows a stop icon while playing", () => {
            const keyboard = new MusicKeyboard({});
            const cell = document.createElement("td");

            keyboard._updatePlayButtonIcon(cell, true);

            const img = cell.querySelector("img");
            expect(img.src).toContain("header-icons/stop-button.svg");
            expect(img.title).toBe("Stop");
            expect(img.alt).toBe("Stop");
        });

        test("shows a play icon when stopped", () => {
            const keyboard = new MusicKeyboard({});
            const cell = document.createElement("td");

            keyboard._updatePlayButtonIcon(cell, false);

            const img = cell.querySelector("img");
            expect(img.src).toContain("header-icons/play-button.svg");
            expect(img.title).toBe("Play");
            expect(img.alt).toBe("Play");
        });
    });

    describe("the tempo it plays and saves at (#9337)", () => {
        let origWidgetWindows, origSinger, turtles, mockActivity;

        beforeEach(() => {
            const mockWidgetWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                destroy: jest.fn(),
                addButton: jest.fn().mockReturnValue({ onclick: null, setAttribute: jest.fn() }),
                addInputButton: jest.fn().mockReturnValue({
                    addEventListener: jest.fn(),
                    classList: { add: jest.fn() }
                }),
                getWidgetBody: jest.fn().mockReturnValue({ append: jest.fn(), style: {} })
            };
            origWidgetWindows = global.window.widgetWindows;
            global.window.widgetWindows = { windowFor: jest.fn(() => mockWidgetWindow) };
            origSinger = global.Singer;
            global.Singer = { masterBPM: 90 };
            // After a project is loaded, turtle 0 is a trashed turtle of the old project and
            // the project runs on turtle 1, which set 120 BPM.
            turtles = [{ singer: { bpm: [] } }, { singer: { bpm: [120] } }];
            mockActivity = {
                turtles: { ithTurtle: jest.fn(i => turtles[i]) },
                logo: { synth: { stopSound: jest.fn() } }
            };
        });

        afterEach(() => {
            global.window.widgetWindows = origWidgetWindows;
            global.Singer = origSinger;
        });

        test("uses the tempo of the turtle that ran the block, not turtle 0", () => {
            const keyboard = new MusicKeyboard(mockActivity);
            keyboard.turtle = turtles[1];

            keyboard._createWidgetWindow();

            expect(keyboard.bpm).toBe(120);
            expect(mockActivity.turtles.ithTurtle).not.toHaveBeenCalled();
        });

        test("uses that turtle's latest tempo", () => {
            turtles[1].singer.bpm = [120, 75];
            const keyboard = new MusicKeyboard(mockActivity);
            keyboard.turtle = turtles[1];

            keyboard._createWidgetWindow();

            expect(keyboard.bpm).toBe(75);
        });

        test("uses the master tempo when that turtle hasn't set one", () => {
            const keyboard = new MusicKeyboard(mockActivity);
            keyboard.turtle = turtles[0];

            keyboard._createWidgetWindow();

            expect(keyboard.bpm).toBe(90);
        });

        test("uses turtle 0 when it doesn't know the turtle", () => {
            turtles[0].singer.bpm = [100];
            const keyboard = new MusicKeyboard(mockActivity);

            keyboard._createWidgetWindow();

            expect(mockActivity.turtles.ithTurtle).toHaveBeenCalledWith(0);
            expect(keyboard.bpm).toBe(100);
        });

        test("lays out its keys in that turtle's key signature", () => {
            const origNoteToFrequency = global.noteToFrequency;
            const origConvertFromSolfege = global.convertFromSolfege;
            global.noteToFrequency = jest.fn().mockReturnValue(392);
            global.convertFromSolfege = jest.fn(name => name);
            turtles[0].singer.keySignature = "C major";
            turtles[1].singer.keySignature = "D minor";

            try {
                const keyboard = new MusicKeyboard(mockActivity);
                keyboard.turtle = turtles[1];
                keyboard.noteNames = ["sol"];
                keyboard.octaves = [4];
                keyboard._rowBlocks = [44];
                keyboard.instruments = ["guitar"];

                keyboard._keysLayout();

                expect(global.noteToFrequency).toHaveBeenCalledWith("sol4", "D minor");
                expect(mockActivity.turtles.ithTurtle).not.toHaveBeenCalled();
            } finally {
                global.noteToFrequency = origNoteToFrequency;
                global.convertFromSolfege = origConvertFromSolfege;
            }
        });

        test("lets go of the turtle when it is closed", () => {
            const keyboard = new MusicKeyboard(mockActivity);
            keyboard.turtle = turtles[1];
            keyboard._createWidgetWindow();

            window.widgetWindows.windowFor().onclose();

            expect(keyboard.turtle).toBeNull();
        });
    });

    describe("saving notes in bounded action groups", () => {
        test("keeps instrument transitions connected after an unequal chord", () => {
            global.DEFAULTVOICE = "electronic synth";
            const loadNewBlocks = jest.fn();
            const keyboard = new MusicKeyboard({
                blocks: { blockList: [], loadNewBlocks },
                textMsg: jest.fn()
            });
            keyboard._notesPlayed = [
                {
                    startTime: 1000,
                    noteOctave: 440,
                    duration: 0.25,
                    voice: "piano",
                    blockNumber: 0
                },
                { startTime: 1000, noteOctave: 660, duration: 0.5, voice: "piano", blockNumber: 1 },
                {
                    startTime: 2000,
                    noteOctave: 880,
                    duration: 0.25,
                    voice: "guitar",
                    blockNumber: 2
                }
            ];
            keyboard._save();
            const stack = loadNewBlocks.mock.calls[0][0];
            expect(stack.filter(block => block[1] === "settimbre")).toHaveLength(2);
            for (const block of stack) {
                for (const connection of block[4]) {
                    if (connection !== null) expect(stack[connection][4]).toContain(block[0]);
                }
            }
            expect(stack.filter(block => block[1] === "newnote")).toHaveLength(3);
        });

        test.each([
            [
                ["C4", 0.5],
                ["E4", 0.25],
                ["G4", 0.125]
            ],
            [
                ["C4", 0.5],
                [440, 0.25],
                ["G4", 0.25]
            ]
        ])("preserves pitches and durations in a mixed chord", (...tones) => {
            global.DEFAULTVOICE = "electronic synth";
            const originalSolfege = global.SOLFEGECONVERSIONTABLE;
            global.SOLFEGECONVERSIONTABLE = { C: "do", E: "mi", G: "sol" };
            const loadNewBlocks = jest.fn();
            const keyboard = new MusicKeyboard({
                blocks: { blockList: [], loadNewBlocks },
                textMsg: jest.fn()
            });
            keyboard._notesPlayed = tones.map(([noteOctave, duration], index) => ({
                startTime: 1000,
                noteOctave,
                duration,
                objId: null,
                voice: "piano",
                blockNumber: index
            }));
            keyboard._save();
            const stack = loadNewBlocks.mock.calls[0][0];
            const actual = stack
                .filter(block => ["pitch", "hertz"].includes(block[1]))
                .map(block => {
                    const value = stack[block[4][1]][1][1].value;
                    const pitch =
                        block[1] === "pitch" ? `${value}${stack[block[4][2]][1][1].value}` : value;
                    let child = block;
                    let parent = stack[child[4][0]];
                    while (parent && (parent[1] !== "newnote" || parent[4][3] === child[0])) {
                        child = parent;
                        parent = stack[parent[4][0]];
                    }
                    const fraction = stack[parent[4][1]];
                    return [
                        pitch,
                        stack[fraction[4][1]][1][1].value / stack[fraction[4][2]][1][1].value
                    ];
                });
            const names = { C4: "do4", E4: "mi4", G4: "sol4" };
            expect(actual).toEqual(
                tones.map(([pitch, duration]) => [names[pitch] ?? pitch, duration])
            );
            global.SOLFEGECONVERSIONTABLE = originalSolfege;
        });

        test.each([
            [0.25, 0.5],
            [0.125, 0.25, 0.5]
        ])("saves unequal chord durations %p as nested voices", (...durations) => {
            global.DEFAULTVOICE = "electronic synth";
            const loadNewBlocks = jest.fn();
            const activity = { blocks: { blockList: [], loadNewBlocks }, textMsg: jest.fn() };
            const keyboard = new MusicKeyboard(activity);
            keyboard._notesPlayed = durations.map((duration, index) => ({
                startTime: 1000,
                noteOctave: 440 + index,
                objId: null,
                duration,
                voice: "piano",
                blockNumber: index
            }));
            keyboard._save();
            const stack = loadNewBlocks.mock.calls[0][0];
            const notes = stack.filter(block => block[1] === "newnote");
            expect(notes).toHaveLength(durations.length);
            const values = notes.map(note => {
                const divide = stack[note[4][1]];
                return stack[divide[4][1]][1][1].value / stack[divide[4][2]][1][1].value;
            });
            expect(values).toEqual([...durations].sort((a, b) => b - a));
            const pitchDurations = stack
                .filter(block => block[1] === "hertz")
                .map(block => {
                    const pitch = stack[block[4][1]][1][1].value;
                    let child = block;
                    let parent = stack[child[4][0]];
                    while (parent && (parent[1] !== "newnote" || parent[4][3] === child[0])) {
                        child = parent;
                        parent = stack[parent[4][0]];
                    }
                    const divide = stack[parent[4][1]];
                    const duration =
                        stack[divide[4][1]][1][1].value / stack[divide[4][2]][1][1].value;
                    return [pitch, duration];
                });
            expect(pitchDurations).toEqual(
                durations.map((duration, index) => [440 + index, duration])
            );
            for (const block of stack) {
                expect(block[0]).toBe(stack.indexOf(block));
                if (block[4][0] !== null) {
                    expect(stack[block[4][0]][4]).toContain(block[0]);
                }
                for (const connection of block[4]) {
                    if (connection !== null) expect(stack[connection]).toBeDefined();
                }
            }
        });

        const saveNotes = count => {
            const loadNewBlocks = jest.fn();
            const activity = {
                blocks: { blockList: [], loadNewBlocks },
                textMsg: jest.fn()
            };
            const keyboard = new MusicKeyboard(activity);

            keyboard._notesPlayed = Array.from({ length: count }, (_, index) => ({
                startTime: index,
                noteOctave: index === 50 ? "drumnull" : 440 + index,
                objId: null,
                duration: 1,
                voice: index === 50 ? "kick drum" : index < 50 ? "piano" : "guitar",
                blockNumber: index
            }));
            keyboard._save();

            return { activity, loadNewBlocks };
        };

        const getSavedNotes = loadNewBlocks =>
            loadNewBlocks.mock.calls.flatMap(([stack]) =>
                stack.reduce(
                    (notes, block) => {
                        if (Array.isArray(block[1]) && block[1][0] === "voicename") {
                            notes.voice = block[1][1].value;
                        } else if (block[1] === "playdrum") {
                            const drumName = stack.find(entry => entry[0] === block[4][1]);
                            notes.push({
                                type: "drum",
                                value: drumName[1][1].value,
                                voice: notes.voice
                            });
                        } else if (block[1] === "hertz") {
                            const value = stack.find(entry => entry[0] === block[4][1]);
                            notes.push({
                                type: "hertz",
                                value: value[1][1].value,
                                voice: notes.voice
                            });
                        }
                        return notes;
                    },
                    Object.assign([], { voice: null })
                )
            );

        test.each([0, 49, 50, 51, 99, 100])(
            "saves %i notes without an empty trailing action",
            count => {
                const { activity, loadNewBlocks } = saveNotes(count);
                const expectedActions = Math.ceil(count / 50);
                const expectedNotes = Array.from({ length: count }, (_, index) =>
                    index === 50
                        ? { type: "drum", value: "kick drum", voice: "electronic synth" }
                        : {
                              type: "hertz",
                              value: 440 + index,
                              voice: index < 50 ? "piano" : "guitar"
                          }
                );

                expect(loadNewBlocks).toHaveBeenCalledTimes(expectedActions);
                expect(getSavedNotes(loadNewBlocks)).toEqual(expectedNotes);
                expect(
                    count === 0 ||
                        loadNewBlocks.mock.calls.every(([stack]) =>
                            stack.some(block => block[1] === "newnote")
                        )
                ).toBe(true);
                expect(activity.textMsg).toHaveBeenCalled();
            }
        );
    });

    describe("Web MIDI cleanup on widget close", () => {
        test("removes MIDI listeners this keyboard added when widgetWindow.onclose is called", async () => {
            const mockInput1 = { addEventListener: jest.fn(), removeEventListener: jest.fn() };
            const mockInput2 = { addEventListener: jest.fn(), removeEventListener: jest.fn() };
            const stateListeners = new Set();
            const mockMidiAccess = {
                inputs: new Map([
                    ["1", mockInput1],
                    ["2", mockInput2]
                ]),
                addEventListener: (type, fn) => {
                    if (type === "statechange") stateListeners.add(fn);
                },
                removeEventListener: (type, fn) => {
                    if (type === "statechange") stateListeners.delete(fn);
                }
            };
            const origRequestMIDIAccess = global.navigator.requestMIDIAccess;
            global.navigator.requestMIDIAccess = jest.fn().mockResolvedValue(mockMidiAccess);

            const mockWidgetWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                destroy: jest.fn(),
                addButton: jest.fn().mockReturnValue({ onclick: null, setAttribute: jest.fn() }),
                addInputButton: jest.fn().mockReturnValue({
                    addEventListener: jest.fn(),
                    classList: { add: jest.fn() }
                }),
                getWidgetBody: jest.fn().mockReturnValue({
                    append: jest.fn(),
                    style: {}
                })
            };

            const origWidgetWindows = global.window.widgetWindows;
            global.window.widgetWindows = {
                windowFor: jest.fn().mockReturnValue(mockWidgetWindow)
            };

            try {
                const mockActivity = {
                    turtles: {
                        ithTurtle: jest.fn().mockReturnValue({
                            singer: { bpm: [90] }
                        })
                    },
                    logo: { synth: { stopSound: jest.fn() } },
                    textMsg: jest.fn()
                };

                const keyboard = new MusicKeyboard(mockActivity);
                keyboard._createWidgetWindow();
                keyboard.midiButton = { style: {} };

                keyboard.doMIDI();
                await Promise.resolve();
                await Promise.resolve();

                expect(mockInput1.addEventListener).toHaveBeenCalledWith(
                    "midimessage",
                    expect.any(Function)
                );
                const handler = mockInput1.addEventListener.mock.calls[0][1];

                // Trigger actual onclose handler registered on widgetWindow
                mockWidgetWindow.onclose();

                expect(mockInput1.removeEventListener).toHaveBeenCalledWith("midimessage", handler);
                expect(mockInput2.removeEventListener).toHaveBeenCalledWith("midimessage", handler);
                expect(stateListeners.size).toBe(0);
                expect(keyboard._midiStateChangeHandler).toBeNull();
                expect(keyboard.midiON).toBe(false);
                expect(mockWidgetWindow.destroy).toHaveBeenCalled();
            } finally {
                global.window.widgetWindows = origWidgetWindows;
                global.navigator.requestMIDIAccess = origRequestMIDIAccess;
            }
        });

        test("removes the installed handler on close after repeated MIDI init with no inputs", async () => {
            const hotpluggedInput = {
                addEventListener: jest.fn(),
                removeEventListener: jest.fn()
            };
            const stateListeners = new Set();
            const midiAccess = {
                inputs: new Map(),
                addEventListener: (type, fn) => {
                    if (type === "statechange") stateListeners.add(fn);
                },
                removeEventListener: (type, fn) => {
                    if (type === "statechange") stateListeners.delete(fn);
                }
            };
            const origRequestMIDIAccess = global.navigator.requestMIDIAccess;
            global.navigator.requestMIDIAccess = jest.fn().mockResolvedValue(midiAccess);
            const origWidgetWindows = global.window.widgetWindows;
            global.window.widgetWindows = {
                windowFor: jest.fn().mockReturnValue({
                    clear: jest.fn(),
                    show: jest.fn(),
                    destroy: jest.fn(),
                    addButton: jest
                        .fn()
                        .mockReturnValue({ onclick: null, setAttribute: jest.fn() }),
                    addInputButton: jest.fn().mockReturnValue({
                        addEventListener: jest.fn(),
                        classList: { add: jest.fn() }
                    }),
                    getWidgetBody: jest.fn().mockReturnValue({ append: jest.fn(), style: {} })
                })
            };

            try {
                const keyboard = new MusicKeyboard({
                    turtles: { ithTurtle: jest.fn().mockReturnValue({ singer: { bpm: [90] } }) },
                    logo: { synth: { stopSound: jest.fn() } },
                    textMsg: jest.fn()
                });
                keyboard._createWidgetWindow();
                keyboard.midiButton = { style: {} };

                keyboard.doMIDI();
                await Promise.resolve();
                await Promise.resolve();
                keyboard.doMIDI();
                await Promise.resolve();
                await Promise.resolve();

                midiAccess.inputs.set("hot", hotpluggedInput);
                stateListeners.forEach(fn => fn());

                const handler = hotpluggedInput.addEventListener.mock.calls[0][1];
                keyboard.widgetWindow.onclose();

                expect(hotpluggedInput.removeEventListener).toHaveBeenCalledWith(
                    "midimessage",
                    handler
                );
                expect(keyboard._midiActiveNotes).toBeNull();
                expect(keyboard._midiInputHandlers).toBeNull();
            } finally {
                global.window.widgetWindows = origWidgetWindows;
                global.navigator.requestMIDIAccess = origRequestMIDIAccess;
            }
        });

        test("closing one keyboard leaves another keyboard's MIDI listener attached", async () => {
            const handlers = new Set();
            const input = {
                handlers,
                addEventListener: (type, handler) => {
                    if (type === "midimessage") handlers.add(handler);
                },
                removeEventListener: (type, handler) => {
                    if (type === "midimessage") handlers.delete(handler);
                }
            };
            const stateListeners = new Set();
            const midiAccess = {
                inputs: new Map([["1", input]]),
                addEventListener: (type, fn) => {
                    if (type === "statechange") stateListeners.add(fn);
                },
                removeEventListener: (type, fn) => {
                    if (type === "statechange") stateListeners.delete(fn);
                }
            };
            const origRequestMIDIAccess = global.navigator.requestMIDIAccess;
            global.navigator.requestMIDIAccess = jest.fn().mockResolvedValue(midiAccess);

            const makeWidgetWindow = () => ({
                clear: jest.fn(),
                show: jest.fn(),
                destroy: jest.fn(),
                takeFocus: jest.fn(),
                addButton: jest.fn().mockReturnValue({ onclick: null, setAttribute: jest.fn() }),
                addInputButton: jest.fn().mockReturnValue({
                    addEventListener: jest.fn(),
                    classList: { add: jest.fn() }
                }),
                getWidgetBody: jest.fn().mockReturnValue({ append: jest.fn(), style: {} })
            });

            const origWidgetWindows = global.window.widgetWindows;
            global.window.widgetWindows = {
                windowFor: jest.fn(() => makeWidgetWindow())
            };

            try {
                const mockActivity = {
                    turtles: {
                        ithTurtle: jest.fn().mockReturnValue({ singer: { bpm: [] } })
                    },
                    logo: { synth: { stopSound: jest.fn() } },
                    textMsg: jest.fn()
                };
                const first = new MusicKeyboard(mockActivity);
                const second = new MusicKeyboard(mockActivity);
                first._createWidgetWindow();
                second._createWidgetWindow();
                first.midiButton = { style: {} };
                second.midiButton = { style: {} };

                first.doMIDI();
                second.doMIDI();
                await Promise.resolve();
                await Promise.resolve();

                expect(handlers.size).toBe(2);
                expect(stateListeners.size).toBe(2);

                first.widgetWindow.onclose();

                expect(handlers.size).toBe(1);
                expect(handlers.has(second._midiHandler)).toBe(true);
                expect(stateListeners.size).toBe(1);
                expect(stateListeners.has(second._midiStateChangeHandler)).toBe(true);
            } finally {
                global.window.widgetWindows = origWidgetWindows;
                global.navigator.requestMIDIAccess = origRequestMIDIAccess;
            }
        });

        const makeLifecycleWidgetWindow = () => ({
            clear: jest.fn(),
            show: jest.fn(),
            destroy: jest.fn(),
            takeFocus: jest.fn(),
            addButton: jest.fn().mockReturnValue({ onclick: null, setAttribute: jest.fn() }),
            addInputButton: jest.fn().mockReturnValue({
                addEventListener: jest.fn(),
                classList: { add: jest.fn() }
            }),
            getWidgetBody: jest.fn().mockReturnValue({ append: jest.fn(), style: {} })
        });

        const makeLifecycleActivity = () => ({
            turtles: { ithTurtle: jest.fn().mockReturnValue({ singer: { bpm: [90] } }) },
            logo: { synth: { trigger: jest.fn(), stopSound: jest.fn(), inTemperament: "equal" } },
            textMsg: jest.fn(),
            errorMsg: jest.fn()
        });

        const deferred = () => {
            let resolve;
            let reject;
            const promise = new Promise((res, rej) => {
                resolve = res;
                reject = rej;
            });
            return { promise, resolve, reject };
        };

        test("ignores a MIDI request that resolves after close and reopen", async () => {
            const oldRequest = deferred();
            const firstAccess = {
                inputs: new Map(),
                addEventListener: jest.fn(),
                removeEventListener: jest.fn()
            };
            const newAccess = {
                inputs: new Map(),
                addEventListener: jest.fn(),
                removeEventListener: jest.fn()
            };
            const origRequestMIDIAccess = global.navigator.requestMIDIAccess;
            navigator.requestMIDIAccess = jest
                .fn()
                .mockReturnValueOnce(oldRequest.promise)
                .mockReturnValueOnce(Promise.resolve(newAccess));
            const origWidgetWindows = global.window.widgetWindows;
            global.window.widgetWindows = {
                windowFor: jest.fn(() => makeLifecycleWidgetWindow())
            };

            try {
                const activity = makeLifecycleActivity();
                const keyboard = new MusicKeyboard(activity);
                keyboard._createWidgetWindow();
                keyboard.midiButton = { style: {} };
                keyboard.doMIDI();

                keyboard.widgetWindow.onclose();
                keyboard._createWidgetWindow();
                keyboard.midiButton = { style: {} };

                // Old request resolves with no inputs in the reopened window.
                oldRequest.resolve(firstAccess);
                await Promise.resolve();
                await Promise.resolve();

                expect(keyboard.midiAccess).not.toBe(firstAccess);
                expect(firstAccess.addEventListener).not.toHaveBeenCalled();
                expect(keyboard._midiStateChangeHandler).toBeNull();

                // Pressing MIDI in the new window still initializes normally.
                keyboard.doMIDI();
                await Promise.resolve();
                await Promise.resolve();
                expect(keyboard.midiAccess).toBe(newAccess);
                expect(keyboard._midiStateChangeHandler).toBeInstanceOf(Function);
                expect(newAccess.addEventListener).toHaveBeenCalledWith(
                    "statechange",
                    keyboard._midiStateChangeHandler
                );
            } finally {
                global.window.widgetWindows = origWidgetWindows;
                global.navigator.requestMIDIAccess = origRequestMIDIAccess;
            }
        });

        test("ignores a MIDI request that rejects after close and reopen", async () => {
            const oldRequest = deferred();
            const origRequestMIDIAccess = global.navigator.requestMIDIAccess;
            navigator.requestMIDIAccess = jest.fn().mockReturnValueOnce(oldRequest.promise);
            const origWidgetWindows = global.window.widgetWindows;
            global.window.widgetWindows = {
                windowFor: jest.fn(() => makeLifecycleWidgetWindow())
            };

            try {
                const activity = makeLifecycleActivity();
                const keyboard = new MusicKeyboard(activity);
                keyboard._createWidgetWindow();
                keyboard.midiButton = { style: {} };
                keyboard.doMIDI();

                keyboard.widgetWindow.onclose();
                keyboard._createWidgetWindow();

                oldRequest.reject(new Error("denied"));
                await Promise.resolve();
                await Promise.resolve();

                expect(activity.errorMsg).not.toHaveBeenCalled();
            } finally {
                global.window.widgetWindows = origWidgetWindows;
                global.navigator.requestMIDIAccess = origRequestMIDIAccess;
            }
        });

        test("widget close releases held MIDI notes and sound without recording them", async () => {
            const input = { addEventListener: jest.fn(), removeEventListener: jest.fn() };
            const midiAccess = {
                inputs: new Map([["1", input]]),
                addEventListener: jest.fn(),
                removeEventListener: jest.fn()
            };
            const origRequestMIDIAccess = global.navigator.requestMIDIAccess;
            const origPlatformColor = global.platformColor;
            global.platformColor = { orange: "orange" };
            global.navigator.requestMIDIAccess = jest.fn().mockResolvedValue(midiAccess);
            const origWidgetWindows = global.window.widgetWindows;
            const mockWidgetWindow = makeLifecycleWidgetWindow();
            global.window.widgetWindows = {
                windowFor: jest.fn().mockReturnValue(mockWidgetWindow)
            };

            try {
                const activity = makeLifecycleActivity();
                const keyboard = new MusicKeyboard(activity);
                keyboard._createWidgetWindow();
                keyboard.midiButton = { style: {} };
                const keyEl = { id: "whiteRow0", style: {} };
                keyboard.noteToKeyMap = { C4: "whiteRow0" };
                keyboard._refreshNoteToKeyMap = jest.fn();
                keyboard.noteMapper = { whiteRow0: "C4" };
                keyboard.instrumentMapper = { whiteRow0: "piano" };
                keyboard.blockNumberMapper = { whiteRow0: 1 };
                keyboard._mkbEl = id => (id === "whiteRow0" ? keyEl : null);

                keyboard.doMIDI();
                await Promise.resolve();
                await Promise.resolve();

                const handler = input.addEventListener.mock.calls[0][1];
                handler({ data: [144, 60, 100], currentTarget: input });
                expect(activity.logo.synth.trigger).toHaveBeenCalledWith(
                    0,
                    "C4",
                    1,
                    "piano",
                    null,
                    null
                );
                expect(keyEl.style.backgroundColor).not.toBe("white");

                // Simulate the user clearing the recording before closing.
                keyboard._notesPlayed = [];
                mockWidgetWindow.onclose();

                expect(activity.logo.synth.stopSound).toHaveBeenCalledWith(0, "piano", "C4");
                expect(keyEl.style.backgroundColor).toBe("white");
                expect(keyboard._notesPlayed).toEqual([]);
                expect(keyboard._midiSession).toBeNull();
            } finally {
                global.window.widgetWindows = origWidgetWindows;
                global.navigator.requestMIDIAccess = origRequestMIDIAccess;
                global.platformColor = origPlatformColor;
            }
        });

        test("keeps MIDI disconnect cleanup working after re-running init on an open widget", async () => {
            const handlers = new Set();
            const input = {
                state: "connected",
                addEventListener: jest.fn((type, fn) => {
                    if (type === "midimessage") handlers.add(fn);
                }),
                removeEventListener: jest.fn((type, fn) => {
                    if (type === "midimessage") handlers.delete(fn);
                })
            };
            const stateListeners = new Set();
            const midiAccess = {
                inputs: new Map([["1", input]]),
                addEventListener: (type, fn) => {
                    if (type === "statechange") stateListeners.add(fn);
                },
                removeEventListener: (type, fn) => {
                    if (type === "statechange") stateListeners.delete(fn);
                }
            };
            const origRequestMIDIAccess = global.navigator.requestMIDIAccess;
            const origPlatformColor = global.platformColor;
            global.platformColor = { orange: "orange" };
            global.navigator.requestMIDIAccess = jest.fn().mockResolvedValue(midiAccess);
            const origWidgetWindows = global.window.widgetWindows;
            const mockWidgetWindow = Object.assign(makeLifecycleWidgetWindow(), {
                sendToCenter: jest.fn()
            });
            global.window.widgetWindows = {
                windowFor: jest.fn().mockReturnValue(mockWidgetWindow)
            };

            try {
                const activity = makeLifecycleActivity();
                const keyboard = new MusicKeyboard(activity);
                keyboard._keysLayout = jest.fn().mockReturnValue([]);
                keyboard._createTable = jest.fn();
                keyboard._updateWidgetWindowSize = jest.fn();
                keyboard._createToolbarButtons = jest.fn(() => {
                    keyboard.midiButton = { style: {} };
                });
                keyboard._createKeyboardContainers = jest.fn();
                const keyEl = { id: "whiteRow0", style: {} };
                keyboard._mkbEl = id => (id === "whiteRow0" ? keyEl : null);
                keyboard.noteToKeyMap = { C4: "whiteRow0" };
                keyboard._refreshNoteToKeyMap = jest.fn();
                keyboard.noteMapper = { whiteRow0: "C4" };
                keyboard.instrumentMapper = { whiteRow0: "piano" };
                keyboard.blockNumberMapper = { whiteRow0: 1 };

                keyboard.init();
                keyboard.doMIDI();
                await Promise.resolve();
                await Promise.resolve();

                const tokenAfterFirstInit = keyboard._midiWindowToken;
                handlers.forEach(fn => fn({ data: [144, 60, 100], currentTarget: input }));
                expect(keyEl.style.backgroundColor).toBe("orange");
                expect(keyboard._notesPlayed).toEqual([]);

                // Running the Music Keyboard block again calls init() on the
                // cached keyboard without closing the window.
                keyboard.init();
                expect(keyboard._midiWindowToken).toBe(tokenAfterFirstInit);
                expect(keyboard._midiClosed).toBe(false);

                input.state = "disconnected";
                midiAccess.inputs.delete("1");
                stateListeners.forEach(fn => fn());

                expect(handlers.size).toBe(0);
                expect(activity.logo.synth.stopSound).toHaveBeenCalledWith(0, "piano", "C4");
                expect(keyEl.style.backgroundColor).toBe("white");
            } finally {
                global.window.widgetWindows = origWidgetWindows;
                global.navigator.requestMIDIAccess = origRequestMIDIAccess;
                global.platformColor = origPlatformColor;
            }
        });

        test("doMIDI stores midiAccess reference when requestMIDIAccess succeeds", async () => {
            const mockInput = { addEventListener: jest.fn(), removeEventListener: jest.fn() };
            const mockMidiAccess = {
                inputs: new Map([["1", mockInput]])
            };

            const origRequestMIDIAccess = global.navigator.requestMIDIAccess;
            global.navigator.requestMIDIAccess = jest.fn().mockResolvedValue(mockMidiAccess);

            try {
                const keyboard = new MusicKeyboard({
                    textMsg: jest.fn(),
                    logo: { synth: { inTemperament: "equal" } }
                });
                keyboard.midiButton = { style: {} };

                keyboard.doMIDI();

                await Promise.resolve();

                expect(keyboard.midiAccess).toBe(mockMidiAccess);
                expect(mockInput.addEventListener).toHaveBeenCalledWith(
                    "midimessage",
                    expect.any(Function)
                );
            } finally {
                global.navigator.requestMIDIAccess = origRequestMIDIAccess;
            }
        });
    });
});

describe("MusicKeyboard widget timer lifecycle", () => {
    let originalManagedTimer;
    let originalDocById;

    beforeEach(() => {
        jest.useFakeTimers();
        originalManagedTimer = global.ManagedTimer;
        originalDocById = global.docById;
        global.ManagedTimer = ManagedTimer;
        global.docById = jest.fn(() => null);
    });

    afterEach(() => {
        if (originalManagedTimer === undefined) {
            delete global.ManagedTimer;
        } else {
            global.ManagedTimer = originalManagedTimer;
        }

        if (originalDocById === undefined) {
            delete global.docById;
        } else {
            global.docById = originalDocById;
        }

        jest.useRealTimers();
    });

    test("tracks widget intervals through ManagedTimer", () => {
        const keyboard = new MusicKeyboard({});
        const callback = jest.fn();

        const id = keyboard._setWidgetInterval(callback, 1000);

        expect(keyboard._timerManager).toBeInstanceOf(ManagedTimer);
        expect(keyboard._timerManager.activeIntervalCount).toBe(1);

        jest.advanceTimersByTime(1000);
        expect(callback).toHaveBeenCalledTimes(1);

        expect(keyboard._clearWidgetInterval(id)).toBe(true);
        expect(keyboard._timerManager.activeIntervalCount).toBe(0);
    });

    test("stopMetronome clears the managed interval and audio loop", () => {
        const countdownContainer = { remove: jest.fn() };
        global.docById.mockImplementation(id =>
            id === "countdownContainer" ? countdownContainer : null
        );

        const keyboard = new MusicKeyboard({});
        const intervalCallback = jest.fn();
        keyboard.tickButton = { style: { removeProperty: jest.fn() } };
        keyboard.tick = true;
        keyboard.firstNote = true;
        keyboard.metronomeON = true;
        keyboard.loopTick = { stop: jest.fn() };
        keyboard.metronomeInterval = keyboard._setWidgetInterval(intervalCallback, 1000);

        keyboard.stopMetronome();
        jest.advanceTimersByTime(1000);

        expect(keyboard.tickButton.style.removeProperty).toHaveBeenCalledWith("background");
        expect(keyboard.loopTick.stop).toHaveBeenCalledTimes(1);
        expect(countdownContainer.remove).toHaveBeenCalledTimes(1);
        expect(intervalCallback).not.toHaveBeenCalled();
        expect(keyboard.tick).toBe(false);
        expect(keyboard.firstNote).toBe(false);
        expect(keyboard.metronomeON).toBe(false);
        expect(keyboard.metronomeInterval).toBeNull();
        expect(keyboard._timerManager.activeIntervalCount).toBe(0);
    });

    test("clearWidgetTimers cancels outstanding managed timers", () => {
        const keyboard = new MusicKeyboard({});
        const firstCallback = jest.fn();
        const secondCallback = jest.fn();

        keyboard._setWidgetInterval(firstCallback, 1000);
        keyboard._setWidgetInterval(secondCallback, 1000);

        expect(keyboard._timerManager.activeIntervalCount).toBe(2);
        expect(keyboard._clearWidgetTimers()).toBe(2);

        jest.advanceTimersByTime(1000);
        expect(firstCallback).not.toHaveBeenCalled();
        expect(secondCallback).not.toHaveBeenCalled();
        expect(keyboard._timerManager.activeIntervalCount).toBe(0);
    });

    describe("metronome start while the cow bell loads", () => {
        let originalPlatformColor, buttons, synth, loads;

        beforeEach(() => {
            originalPlatformColor = global.platformColor;
            global.platformColor = { orange: "orange" };
            buttons = {};
            loads = [];
            synth = {
                start: jest.fn(),
                loadSynth: jest.fn(
                    () =>
                        new Promise(resolve => {
                            loads.push(resolve);
                        })
                ),
                loop: jest.fn(() => ({ stop: jest.fn() }))
            };
        });

        afterEach(() => {
            global.platformColor = originalPlatformColor;
        });

        const makeKeyboard = () => {
            const keyboard = new MusicKeyboard({ logo: { synth } });
            keyboard.widgetWindow = {
                addButton: jest.fn((icon, size, label) => {
                    buttons[label] = {
                        style: { removeProperty: jest.fn() },
                        setAttribute: jest.fn()
                    };
                    return buttons[label];
                }),
                getWidgetBody: () => document.createElement("div")
            };
            keyboard._createToolbarButtons();
            return keyboard;
        };

        test("does not start a loop for a start that was stopped while the cow bell loaded", async () => {
            makeKeyboard();
            buttons.Metronome.onclick();
            jest.advanceTimersByTime(3000);
            buttons.Metronome.onclick();
            buttons.Metronome.onclick();
            jest.advanceTimersByTime(3000);

            loads[0]();
            await Promise.resolve();
            expect(synth.loop).not.toHaveBeenCalled();

            loads[1]();
            await Promise.resolve();
            expect(synth.loop).toHaveBeenCalledTimes(1);
        });

        test("cancels a pending metronome start when project Stop runs while the cow bell loads", async () => {
            const keyboard = makeKeyboard();
            synth._stopEpoch = 0;
            buttons.Metronome.onclick();
            jest.advanceTimersByTime(3000);

            synth._stopEpoch += 1;
            loads[0]();
            await Promise.resolve();

            expect(synth.loop).not.toHaveBeenCalled();
            expect(keyboard.metronomeON).toBe(false);
        });

        test("keeps a pending metronome start when only a widget closes while the cow bell loads", async () => {
            const keyboard = makeKeyboard();
            synth._stopEpoch = 0;
            synth._instrumentEpoch = 0;
            buttons.Metronome.onclick();
            jest.advanceTimersByTime(3000);

            synth._instrumentEpoch += 1;
            loads[0]();
            await Promise.resolve();

            expect(synth.loop).toHaveBeenCalledTimes(1);
            expect(keyboard.metronomeON).toBe(true);
        });

        test("turns the metronome off when the cow bell loop cannot be made", async () => {
            const keyboard = makeKeyboard();
            synth.loop.mockReturnValue(null);
            buttons.Metronome.onclick();
            jest.advanceTimersByTime(3000);

            loads[0]();
            await Promise.resolve();

            expect(keyboard.metronomeON).toBe(false);
            expect(buttons.Metronome.style.removeProperty).toHaveBeenCalledWith("background");
        });
    });
});

describe("MusicKeyboard note duration rounding and key handlers", () => {
    let origBeginnerMode;

    beforeEach(() => {
        origBeginnerMode = localStorage.beginnerMode;
    });

    afterEach(() => {
        if (origBeginnerMode === undefined) {
            delete localStorage.beginnerMode;
        } else {
            localStorage.beginnerMode = origBeginnerMode;
        }
    });

    test("rounds raw note durations to 1/16th grid in normal mode", () => {
        delete localStorage.beginnerMode;
        const keyboard = new MusicKeyboard({});

        // 0.26s -> 0.25s (nearest 1/16th)
        expect(keyboard._roundNoteDuration(0.26)).toBe(0.25);
        // 0.51s -> 0.5s
        expect(keyboard._roundNoteDuration(0.51)).toBe(0.5);
        // 0s falls back to 0.125s minimum
        expect(keyboard._roundNoteDuration(0)).toBe(0.125);
        // negative durations convert to positive
        expect(keyboard._roundNoteDuration(-0.5)).toBe(0.5);
    });

    test("rounds raw note durations to 1/8th grid in beginner mode", () => {
        const keyboard = new MusicKeyboard({ beginnerMode: true });

        // 0.26s -> 0.25s (nearest 1/8th)
        expect(keyboard._roundNoteDuration(0.26)).toBe(0.25);
        // 0.19s -> 0.25s (rounded to 2/8)
        expect(keyboard._roundNoteDuration(0.19)).toBe(0.25);
        // 0s falls back to 0.125s minimum
        expect(keyboard._roundNoteDuration(0)).toBe(0.125);
    });

    test("uses the activity's mode, not the stored value, which is unset for a new user", () => {
        delete localStorage.beginnerMode;
        const newUser = new MusicKeyboard({ beginnerMode: true });
        expect(newUser._roundNoteDuration(0.19)).toBe(0.25);

        // The activity decides, even when the stored value says otherwise.
        localStorage.beginnerMode = "true";
        const advanced = new MusicKeyboard({ beginnerMode: false });
        expect(advanced._roundNoteDuration(0.19)).toBe(0.1875);
    });

    test("tracks keyboard ownership of the document key handlers", () => {
        const keyboard = new MusicKeyboard({});
        const original = MusicKeyboard._keyHandlerStack.length;

        keyboard.addKeyboardShortcuts();
        expect(MusicKeyboard._keyHandlerStack[MusicKeyboard._keyHandlerStack.length - 1]).toBe(
            keyboard
        );

        keyboard._releaseDocumentKeyHandlers();
        expect(MusicKeyboard._keyHandlerStack.length).toBe(original);
        expect(keyboard._releaseDocumentKeyHandlers()).toBeUndefined();
    });

    test("handles timer calls safely when ManagedTimer is null with native fallbacks", () => {
        const keyboard = new MusicKeyboard({});
        keyboard._timerManager = null;

        const callback = jest.fn();
        const intervalId = keyboard._setWidgetInterval(callback, 500);
        expect(typeof intervalId).toBe("number");
        expect(keyboard._clearWidgetInterval(intervalId)).toBe(true);

        const timeoutId = keyboard._setWidgetTimeout(callback, 500);
        expect(typeof timeoutId).toBe("number");
        expect(keyboard._clearWidgetTimeout(timeoutId)).toBe(true);
    });

    test("tracks widget timeouts and chords through ManagedTimer", () => {
        jest.useFakeTimers();
        try {
            const keyboard = new MusicKeyboard({});
            const callback = jest.fn();

            keyboard._setWidgetTimeout(callback, 500);
            expect(keyboard._timerManager).toBeInstanceOf(ManagedTimer);
            expect(keyboard._timerManager.activeTimeoutCount).toBe(1);

            jest.advanceTimersByTime(500);
            expect(callback).toHaveBeenCalledTimes(1);
            expect(keyboard._timerManager.activeTimeoutCount).toBe(0);

            const cancelId = keyboard._setWidgetTimeout(() => {}, 1000);
            expect(keyboard._clearWidgetTimeout(cancelId)).toBe(true);
            expect(keyboard._timerManager.activeTimeoutCount).toBe(0);
        } finally {
            jest.useRealTimers();
        }
    });

    test("_playChord schedules voices through ManagedTimer", () => {
        const keyboard = new MusicKeyboard({});
        keyboard.activity = {
            logo: {
                synth: {
                    trigger: jest.fn()
                }
            }
        };

        keyboard._playChord(["C", "E", "G", "B"], [1], ["piano", "piano", "piano", "piano"]);
        expect(keyboard._timerManager.activeTimeoutCount).toBe(4);

        keyboard._clearWidgetTimers();
        expect(keyboard._timerManager.activeTimeoutCount).toBe(0);
    });

    test("_playChord schedules and triggers every note of a chord larger than four", () => {
        jest.useFakeTimers();
        try {
            const trigger = jest.fn();
            const keyboard = new MusicKeyboard({});
            keyboard.activity = { logo: { synth: { trigger } } };

            const notes = ["C", "E", "G", "B", "D", "F"];
            const instruments = notes.map(() => "piano");
            keyboard._playChord(notes, [1], instruments);

            // One scheduled timeout per note, not capped at four.
            expect(keyboard._timerManager.activeTimeoutCount).toBe(notes.length);

            jest.advanceTimersByTime(1);

            expect(trigger).toHaveBeenCalledTimes(notes.length);
            expect(trigger).toHaveBeenCalledWith(0, "D", 1, "piano", null, null);
            expect(trigger).toHaveBeenCalledWith(0, "F", 1, "piano", null, null);
        } finally {
            jest.useRealTimers();
        }
    });

    test("_clearPlaybackTimers clears playback timeouts while preserving other widget timers", () => {
        const keyboard = new MusicKeyboard({});
        keyboard.activity = {
            logo: {
                synth: {
                    trigger: jest.fn()
                }
            }
        };

        keyboard._setWidgetTimeout(() => {}, 1000);
        keyboard._playChord(["C", "E"], [1], ["piano", "piano"]);
        keyboard._playOneTimeout = keyboard._setWidgetTimeout(() => {}, 2000);

        expect(keyboard._timerManager.activeTimeoutCount).toBe(4);

        keyboard._clearPlaybackTimers();

        expect(keyboard._timerManager.activeTimeoutCount).toBe(1);
        expect(keyboard._playOneTimeout).toBeNull();
        expect(keyboard._chordTimeouts).toEqual([]);

        keyboard._clearWidgetTimers();
        expect(keyboard._timerManager.activeTimeoutCount).toBe(0);
    });

    test("Stop cancels the pending highlight resets of an unequal chord", () => {
        jest.useFakeTimers();
        const originalPlatformColor = global.platformColor;
        global.platformColor = {};
        try {
            const keyboard = new MusicKeyboard({ logo: { synth: { trigger: jest.fn() } } });
            const keys = {
                whiteRow0: document.createElement("td"),
                whiteRow1: document.createElement("td")
            };
            keyboard._mkbEl = id => keys[id] ?? null;
            keyboard._createKeyboard = jest.fn();
            keyboard.playButton = document.createElement("div");
            keyboard.keyboardShown = true;
            keyboard.bpm = 120;
            keyboard._notesPlayed = [
                { noteOctave: "C4", objId: "whiteRow0", duration: 1 / 4 },
                { noteOctave: "E4", objId: "whiteRow1", duration: 1 / 2 }
            ].map(note => ({ ...note, startTime: 0, voice: "piano", blockNumber: 1 }));
            keyboard.processSelected();

            keyboard.playAll();
            // Two tones, one early highlight reset, and the playOne timer.
            expect(keyboard._timerManager.activeTimeoutCount).toBe(4);

            keyboard.playAll();
            expect(keyboard._timerManager.activeTimeoutCount).toBe(0);

            // A key pressed after Stop must not be recolored by the old playback.
            keys.whiteRow0.style.backgroundColor = "orange";
            jest.advanceTimersByTime(2000);
            expect(keys.whiteRow0.style.backgroundColor).toBe("orange");
        } finally {
            global.platformColor = originalPlatformColor;
            jest.useRealTimers();
        }
    });

    test("shiftOctave shifts octaves up and down within bounds", () => {
        const keyboard = new MusicKeyboard({});
        keyboard.octaves = [4, 4, 4, 5];
        keyboard.displayLayout = [
            { noteName: "C", noteOctave: 4 },
            { noteName: "D", noteOctave: 5 }
        ];
        keyboard._createTable = jest.fn();

        keyboard.shiftOctave(1);
        expect(keyboard.octaves).toEqual([5, 5, 5, 6]);
        expect(keyboard._createTable).toHaveBeenCalledTimes(1);

        keyboard.shiftOctave(-1);
        expect(keyboard.octaves).toEqual([4, 4, 4, 5]);

        keyboard.octaves = [8, 8, 8, 8];
        keyboard.shiftOctave(1);
        expect(keyboard.octaves).toEqual([8, 8, 8, 8]);
    });

    test("shiftOctave ignores hertz frequency rows and updates noteMapper", () => {
        const keyboard = new MusicKeyboard({});
        keyboard.noteNames = ["C", "hertz"];
        keyboard.octaves = [4, 392];
        keyboard.displayLayout = [
            { noteName: "C", noteOctave: 4 },
            { noteName: "hertz", noteOctave: 392 }
        ];
        keyboard._createTable = jest.fn();

        keyboard.shiftOctave(1);
        expect(keyboard.octaves).toEqual([5, 392]);
        expect(keyboard.displayLayout[0].noteOctave).toBe(5);
        expect(keyboard.displayLayout[1].noteOctave).toBe(392);
    });

    test("triggers shiftOctave on Shift+ArrowUp and Shift+ArrowDown keydown events", () => {
        const keyboard = new MusicKeyboard({});
        keyboard.shiftOctave = jest.fn();
        keyboard.addKeyboardShortcuts();

        const eventUp = {
            shiftKey: true,
            key: "ArrowUp",
            preventDefault: jest.fn()
        };
        document.onkeydown(eventUp);
        expect(keyboard.shiftOctave).toHaveBeenCalledWith(1);
        expect(eventUp.preventDefault).toHaveBeenCalled();

        const eventDown = {
            shiftKey: true,
            key: "ArrowDown",
            preventDefault: jest.fn()
        };
        document.onkeydown(eventDown);
        expect(keyboard.shiftOctave).toHaveBeenCalledWith(-1);
        expect(eventDown.preventDefault).toHaveBeenCalled();
    });

    test("does not intercept keyboard input while editing text", () => {
        const keyboard = new MusicKeyboard({});
        keyboard.shiftOctave = jest.fn();
        keyboard.addKeyboardShortcuts();

        const input = document.createElement("input");
        document.body.appendChild(input);
        input.focus();
        const event = {
            shiftKey: true,
            key: "ArrowUp",
            keyCode: 38,
            preventDefault: jest.fn()
        };

        document.onkeydown(event);
        document.onkeyup(event);

        expect(keyboard.shiftOctave).not.toHaveBeenCalled();
        expect(event.preventDefault).not.toHaveBeenCalled();

        const noteEvent = { key: "s", keyCode: 83 };
        document.onkeydown(noteEvent);
        document.onkeyup(noteEvent);

        expect(keyboard._notesPlayed).toEqual([]);
    });
});

describe("MusicKeyboard sequencer matrix, note tracking, and chord grouping", () => {
    let activity;
    let keyboard;

    beforeEach(() => {
        activity = {
            turtles: {
                ithTurtle: jest.fn().mockReturnValue({
                    singer: {
                        bpm: [],
                        keySignature: "C Major",
                        movable: false
                    }
                })
            },
            logo: {
                errorMsg: jest.fn(),
                synth: {
                    inTemperament: "equal",
                    stopSound: jest.fn(),
                    trigger: jest.fn(),
                    setMasterVolume: jest.fn()
                }
            },
            canvas: {
                width: 1000,
                height: 1000
            },
            getStageScale: jest.fn().mockReturnValue(1)
        };

        global.docById = jest.fn();
        global.resolveSynthNoteName = jest.fn((name, oct) => `${name}${oct}`);
        global.platformColor = {
            orange: "#ff5722",
            selectorBackground: "#eeeeee"
        };
        global.FIXEDSOLFEGE1 = {};
        global.SHARP = "♯";
        global.FLAT = "♭";

        keyboard = new MusicKeyboard(activity);
        keyboard.layout = [
            { noteName: "c", noteOctave: "4", blockNumber: 1 },
            { noteName: "e", noteOctave: "4", blockNumber: 2 },
            { noteName: "g", noteOctave: "4", blockNumber: 3 }
        ];
        keyboard.displayLayout = [
            { objId: "obj1", voice: "electronic synth" },
            { objId: "obj2", voice: "electronic synth" },
            { objId: "obj3", voice: "electronic synth" }
        ];
        keyboard.instruments = ["electronic synth"];
    });

    describe("editable project recordings", () => {
        const open = (instance, blockNo, rows) => {
            instance.blockNo = blockNo;
            const body = document.createElement("div");
            instance.widgetWindow = { getWidgetBody: () => body };
            instance._createKeyboard = () => {
                instance.displayLayout = rows;
                for (const row of rows) {
                    instance.noteMapper[row.objId] = row.pitch;
                    instance.instrumentMapper[row.objId] = row.voice;
                    instance.blockNumberMapper[row.objId] = row.blockNumber;
                }
            };
            instance._createTable = () => instance.processSelected();
            instance._createKeyboardContainers();
        };

        test("round trips a chord, rest, frequency and drum with fresh row and key ids", () => {
            const original = {};
            activity.blocks = { blockList: [original] };
            open(keyboard, 0, []);
            keyboard._notesPlayed = [
                { startTime: 1400, noteOctave: "R", duration: 0.125, objId: null },
                {
                    startTime: 1000,
                    noteOctave: "C4",
                    duration: 0.25,
                    voice: "piano",
                    objId: "old",
                    blockNumber: 87
                },
                { startTime: 1000, noteOctave: "E4", duration: 0.125, voice: "piano" },
                { startTime: 1700, noteOctave: 440, duration: 0.25, voice: "flute" },
                { startTime: 2000, noteOctave: "drumnull", duration: 0.5, voice: "snare drum" }
            ];
            const keyboardNotes = JSON.parse(JSON.stringify(keyboard.getRecording(original)));
            expect(keyboardNotes).toContainEqual([0, "C4", 0.25, "piano"]);
            const restored = new MusicKeyboard(activity);
            activity.blocks.blockList.push({ keyboardNotes });
            open(restored, 1, [
                { pitch: "C4", voice: "piano", objId: "whiteRow1", blockNumber: 5 },
                { pitch: "E4", voice: "piano", objId: "whiteRow2", blockNumber: 6 },
                { pitch: 440, voice: "flute", objId: "hertzRow0", blockNumber: 7 },
                { pitch: "drumnull", voice: "snare drum", objId: "whiteRow3", blockNumber: 8 }
            ]);
            const first = restored._notesPlayed[0].startTime;
            expect(
                restored._notesPlayed.map(note => [
                    note.startTime - first,
                    note.duration,
                    note.objId,
                    note.blockNumber
                ])
            ).toEqual([
                [0, 0.25, "whiteRow1", 5],
                [0, 0.125, "whiteRow2", 6],
                [400, 0.125, null, undefined],
                [700, 0.25, "hertzRow0", 7],
                [1000, 0.5, "whiteRow3", 8]
            ]);
            expect(restored._notesPlayed[4].startTime).toBeLessThan(Date.now());
            restored._deleteNotes(first + 400);
            expect(restored._notesPlayed).toHaveLength(4);
            expect(keyboard._notesPlayed).toHaveLength(5);
        });

        test("a missing key retains its sound and Clear survives reopening", () => {
            const block = { keyboardNotes: [[0, "D4", 0.25, "piano"]] };
            activity.blocks = { blockList: [block] };
            open(keyboard, 0, []);
            expect(keyboard._notesPlayed[0]).toMatchObject({ noteOctave: "D4", objId: null });
            expect(keyboard.getRecording({})).toBeUndefined();
            keyboard._notesPlayed = [];
            open(keyboard, 0, []);
            expect(keyboard.getRecording(block)).toEqual([]);
        });
    });

    describe("processSelected chord and polyphonic grouping engine", () => {
        test("sorts _notesPlayed chronologically by startTime and groups coincident chord notes", () => {
            keyboard._notesPlayed = [
                {
                    startTime: 200,
                    noteOctave: "g4",
                    objId: "obj3",
                    duration: 0.5,
                    voice: "synth",
                    blockNumber: 3
                },
                {
                    startTime: 0,
                    noteOctave: "c4",
                    objId: "obj1",
                    duration: 1.0,
                    voice: "synth",
                    blockNumber: 1
                },
                {
                    startTime: 0,
                    noteOctave: "e4",
                    objId: "obj2",
                    duration: 1.0,
                    voice: "synth",
                    blockNumber: 2
                },
                {
                    startTime: 100,
                    noteOctave: "d4",
                    objId: "obj1",
                    duration: 0.5,
                    voice: "synth",
                    blockNumber: 1
                }
            ];

            keyboard.processSelected();

            // Notes played must be sorted by startTime
            expect(keyboard._notesPlayed[0].startTime).toBe(0);
            expect(keyboard._notesPlayed[1].startTime).toBe(0);
            expect(keyboard._notesPlayed[2].startTime).toBe(100);
            expect(keyboard._notesPlayed[3].startTime).toBe(200);

            // Verify coincident notes at startTime 0 were grouped into a single chord for playback
            global.docById = jest.fn(() => ({ style: {} }));
            keyboard.playButton = document.createElement("div");
            keyboard._playChord = jest.fn();
            keyboard.playOne = jest.fn();
            keyboard.bpm = 90;

            keyboard.playAll();

            expect(keyboard._playChord).toHaveBeenCalledWith(["c4", "e4"], expect.any(Array), [
                "synth",
                "synth"
            ]);
            expect(keyboard.playOne).toHaveBeenCalledWith(
                1,
                expect.any(Number),
                keyboard.playButton
            );
        });

        test("safely handles empty _notesPlayed array without triggering synth playback", () => {
            keyboard._notesPlayed = [];

            keyboard.processSelected();

            expect(keyboard._notesPlayed).toEqual([]);

            // Verify downstream playback aborts cleanly when selectedNotes is empty
            keyboard.playAll();
            expect(activity.logo.synth.trigger).not.toHaveBeenCalled();
        });
    });

    describe("_setNotes column note and rest matrix scanner", () => {
        test("scans column cells and triggers _setNoteCell for each active cell", () => {
            const mockColCell = {
                getAttribute: jest.fn(attr => (attr === "start" ? "500" : "0.5"))
            };
            const cell0 = { style: { backgroundColor: "black" } };
            const cell1 = { style: { backgroundColor: "white" } };
            const cell2 = { style: { backgroundColor: "black" } };

            const mockRow0 = { cells: [cell0] };
            const mockRow1 = { cells: [cell1] };
            const mockRow2 = { cells: [cell2] };

            global.docById = jest.fn(id => {
                if (id === "cells-0") return mockColCell;
                if (id === "mkb0") return mockRow0;
                if (id === "mkb1") return mockRow1;
                if (id === "mkb2") return mockRow2;
                if (id === "0:0") return { getAttribute: () => "0.5" };
                if (id === "2:0") return { getAttribute: () => "0.5" };
                return null;
            });

            keyboard._setNoteCell = jest.fn();
            keyboard._notesPlayed = [
                { startTime: 500, noteOctave: "old" },
                { startTime: 1000, noteOctave: "keep" }
            ];

            keyboard._setNotes(0, true);

            expect(keyboard._notesPlayed).toEqual([{ startTime: 1000, noteOctave: "keep" }]);
            expect(keyboard._setNoteCell).toHaveBeenCalledTimes(2);
            expect(keyboard._setNoteCell).toHaveBeenCalledWith(0, 0, "500", true);
            expect(keyboard._setNoteCell).toHaveBeenCalledWith(2, 0, "500", true);
        });

        test("preserves an unmatched recorded note when removing a visible chord note", () => {
            const hiddenNote = {
                startTime: 500,
                noteOctave: "E4",
                objId: null,
                duration: 0.25,
                voice: "piano",
                blockNumber: undefined
            };

            keyboard._notesPlayed = [
                {
                    startTime: 500,
                    noteOctave: "C4",
                    objId: "whiteRow0",
                    duration: 0.25,
                    voice: "piano",
                    blockNumber: keyboard.layout[0].blockNumber
                },
                hiddenNote
            ];

            global.docById = jest.fn(id => {
                if (id === "cells-0") {
                    return {
                        getAttribute: attr => (attr === "start" ? "500" : "0.25")
                    };
                }
                if (/^mkb[0-9]+$/.test(id)) {
                    return { cells: [{ style: { backgroundColor: "white" } }] };
                }
                return null;
            });

            keyboard._setNotes(0, false);

            expect(keyboard._notesPlayed).toEqual([hiddenNote]);
        });

        test("inserts a rest note when no cells in column are marked (silence)", () => {
            const mockColCell = {
                getAttribute: jest.fn(attr =>
                    attr === "start" ? "300" : attr === "dur" ? "0.25" : null
                )
            };
            const cell0 = { style: { backgroundColor: "white" } };
            const cell1 = { style: { backgroundColor: "white" } };
            const cell2 = { style: { backgroundColor: "white" } };

            global.docById = jest.fn(id => {
                if (id === "cells-1") return mockColCell;
                if (id === "mkb0") return { cells: [null, cell0] };
                if (id === "mkb1") return { cells: [null, cell1] };
                if (id === "mkb2") return { cells: [null, cell2] };
                return null;
            });

            keyboard._notesPlayed = [];

            keyboard._setNotes(1, false);

            expect(keyboard._notesPlayed).toHaveLength(1);
            expect(keyboard._notesPlayed[0]).toEqual({
                startTime: 300,
                noteOctave: "R",
                objId: null,
                duration: 0.25
            });
        });
    });

    describe("_setNoteCell note formatting and synth playback", () => {
        test("resolves standard pitch and appends note to _notesPlayed and triggers synth audio", () => {
            const mockCellElem = {
                getAttribute: jest.fn(attr => (attr === "alt" ? "0.5" : null))
            };
            global.docById = jest.fn(id => (id === "0:0" ? mockCellElem : null));

            keyboard._notesPlayed = [];

            // j = 0 maps to layout[3 - 0 - 1] = layout[2] = g4
            keyboard._setNoteCell(0, 0, "100", true);

            expect(keyboard._notesPlayed).toHaveLength(1);
            expect(keyboard._notesPlayed[0]).toEqual({
                startTime: 100,
                noteOctave: "g4",
                blockNumber: 3,
                duration: 0.5,
                objId: "obj3",
                voice: "electronic synth"
            });

            expect(activity.logo.synth.trigger).toHaveBeenCalledWith(
                0,
                "g4",
                "0.5",
                "electronic synth",
                null,
                null
            );
        });

        test("handles hertz frequency note without synth trigger when playNote is false", () => {
            keyboard.layout = [{ noteName: "hertz", noteOctave: 440, blockNumber: 10 }];
            keyboard.displayLayout = [{ objId: "hertzObj", voice: "electronic synth" }];

            const mockCellElem = {
                getAttribute: jest.fn(attr => (attr === "alt" ? "1.0" : null))
            };
            global.docById = jest.fn(id => (id === "0:0" ? mockCellElem : null));
            keyboard._notesPlayed = [];

            keyboard._setNoteCell(0, 0, "200", false);

            expect(keyboard._notesPlayed).toHaveLength(1);
            expect(keyboard._notesPlayed[0].noteOctave).toBe(440);
            expect(activity.logo.synth.trigger).not.toHaveBeenCalled();
        });

        test("handles drum note name translating to c2", () => {
            keyboard.layout = [{ noteName: "drum", noteOctave: "snare", blockNumber: 20 }];
            keyboard.displayLayout = [{ objId: "drumObj", voice: "electronic synth" }];

            const mockCellElem = {
                getAttribute: jest.fn(attr => (attr === "alt" ? "0.25" : null))
            };
            global.docById = jest.fn(id => (id === "0:0" ? mockCellElem : null));
            keyboard._notesPlayed = [];

            keyboard._setNoteCell(0, 0, "400", true);

            expect(keyboard._notesPlayed).toHaveLength(1);
            expect(keyboard._notesPlayed[0].noteOctave).toBe("drumnull");
            expect(activity.logo.synth.trigger).toHaveBeenCalledWith(
                0,
                "c2",
                "0.25",
                "electronic synth",
                null,
                null
            );
        });

        test("saves a drum cell picked in the grid as a Play Drum block", () => {
            global.DEFAULTVOICE = "electronic synth";
            global.SOLFEGECONVERSIONTABLE =
                require("../../utils/musicutils-i18n.js").SOLFEGECONVERSIONTABLE;
            const loadNewBlocks = jest.fn();
            const drumKeyboard = new MusicKeyboard({
                blocks: { blockList: [], loadNewBlocks },
                logo: { synth: { trigger: jest.fn() } },
                textMsg: jest.fn()
            });
            drumKeyboard.layout = [{ noteName: "drum", noteOctave: null, blockNumber: 20 }];
            drumKeyboard.displayLayout = [{ objId: "drumObj", voice: "snare drum" }];

            const mockCellElem = {
                getAttribute: jest.fn(attr => (attr === "alt" ? "0.25" : null))
            };
            global.docById = jest.fn(id => (id === "0:0" ? mockCellElem : null));
            drumKeyboard._notesPlayed = [];

            drumKeyboard._setNoteCell(0, 0, "400", false);
            drumKeyboard._save();

            expect(loadNewBlocks).toHaveBeenCalledTimes(1);
            const stack = loadNewBlocks.mock.calls[0][0];
            const drum = stack.find(block => block[1] === "playdrum");
            expect(drum).toBeDefined();
            expect(stack[drum[4][1]][1]).toEqual(["drumname", { value: "snare drum" }]);
            expect(stack.some(block => block[1] === "pitch")).toBe(false);
        });

        test.each([
            ["drum first", ["drumnull", "G4"]],
            ["pitch first", ["G4", "drumnull"]]
        ])("saves both the drum and the pitch of a mixed column (%s)", (_label, notes) => {
            global.DEFAULTVOICE = "electronic synth";
            global.SOLFEGECONVERSIONTABLE =
                require("../../utils/musicutils-i18n.js").SOLFEGECONVERSIONTABLE;
            const loadNewBlocks = jest.fn();
            const mixedKeyboard = new MusicKeyboard({
                blocks: { blockList: [], loadNewBlocks },
                textMsg: jest.fn()
            });
            mixedKeyboard._notesPlayed = notes.map((noteOctave, index) => ({
                startTime: 400,
                noteOctave,
                objId: null,
                duration: 0.25,
                voice: noteOctave === "drumnull" ? "snare drum" : "piano",
                blockNumber: index
            }));

            mixedKeyboard._save();

            const stack = loadNewBlocks.mock.calls[0][0];
            const valueOf = (block, slot) => stack[block[4][slot]][1];
            const drums = stack.filter(block => block[1] === "playdrum");
            const pitches = stack.filter(block => block[1] === "pitch");
            expect(drums.map(block => valueOf(block, 1))).toEqual([
                ["drumname", { value: "snare drum" }]
            ]);
            expect(pitches.map(block => [valueOf(block, 1), valueOf(block, 2)])).toEqual([
                [
                    ["solfege", { value: "sol" }],
                    ["number", { value: "4" }]
                ]
            ]);
            expect(
                stack.find(block => Array.isArray(block[1]) && block[1][0] === "voicename")[1]
            ).toEqual(["voicename", { value: "piano" }]);
            for (const block of stack) {
                for (const connection of block[4]) {
                    if (connection !== null) expect(stack[connection][4]).toContain(block[0]);
                }
            }
        });
    });

    describe("makeClickable DOM grid event registration", () => {
        test("binds duration header click and grid cell mouse interactions", () => {
            const headerCell0 = {
                getAttribute: jest.fn(attr =>
                    attr === "id" ? "hdr0" : attr === "start" ? "0" : "1.0"
                ),
                onclick: null
            };
            const mockHeaderRow = { cells: [headerCell0] };

            const gridCell00 = {
                setAttribute: jest.fn(),
                getAttribute: jest.fn(attr => (attr === "cellColor" ? "#ffffff" : null)),
                style: { backgroundColor: "white" },
                id: "0:0",
                onmousedown: null,
                onmouseover: null,
                onmouseup: null
            };
            const mockMkbRow0 = { cells: [gridCell00] };

            global.docById = jest.fn(id => {
                if (id === "mkbNoteDurationRow") return mockHeaderRow;
                if (id === "mkb0") return mockMkbRow0;
                if (id === "mkb1") return { cells: [] };
                if (id === "mkb2") return { cells: [] };
                return null;
            });

            keyboard._notesPlayed = [
                {
                    startTime: 0,
                    noteOctave: "c4",
                    objId: "o1",
                    duration: 1,
                    voice: "v",
                    blockNumber: 1
                }
            ];
            keyboard.processSelected();
            keyboard._createpiesubmenu = jest.fn();
            keyboard._setNotes = jest.fn();

            keyboard.makeClickable();

            // Test header cell click invokes _createpiesubmenu
            headerCell0.onclick({ target: headerCell0 });
            expect(keyboard._createpiesubmenu).toHaveBeenCalledWith("hdr0", "0", "1.0");

            // Test cell onmousedown toggles to black and calls _setNotes
            gridCell00.onmousedown({ target: gridCell00 });
            expect(gridCell00.style.backgroundColor).toBe("black");
            expect(keyboard._setNotes).toHaveBeenCalledWith(0, true);

            // Test second onmousedown toggles cell back to cellColor and calls _setNotes
            gridCell00.onmousedown({ target: gridCell00 });
            expect(gridCell00.style.backgroundColor).toBe("#ffffff");
            expect(keyboard._setNotes).toHaveBeenCalledWith(0, false);

            // Test onmouseover while isMouseDown is true toggles to black
            gridCell00.onmouseover();
            expect(gridCell00.style.backgroundColor).toBe("black");

            // Test onmouseup clears isMouseDown so subsequent mouseover does not change color
            gridCell00.onmouseup();
            gridCell00.onmouseover();
            expect(gridCell00.style.backgroundColor).toBe("black"); // Stays unchanged
        });
    });
});

describe("MusicKeyboard rest key pointer handler", () => {
    let keyboard, element, originalPlatformColor;

    const listener = type => element.addEventListener.mock.calls.find(call => call[0] === type)[1];

    beforeEach(() => {
        jest.useFakeTimers();
        jest.setSystemTime(new Date(2026, 0, 1, 0, 0, 0));
        originalPlatformColor = global.platformColor;
        global.platformColor = { orange: "orange" };
        delete localStorage.beginnerMode;

        keyboard = new MusicKeyboard({
            logo: { synth: { trigger: jest.fn(), stopSound: jest.fn() } }
        });
        keyboard._notesPlayed = [];
        keyboard.bpm = 120;
        keyboard._createTable = jest.fn();
        keyboard._updateWidgetWindowSize = jest.fn();
        element = {
            id: "rest",
            addEventListener: jest.fn(),
            style: {},
            setPointerCapture: jest.fn(),
            dispatchEvent: jest.fn()
        };
        keyboard.loadRestHandler(element);
    });

    afterEach(() => {
        global.platformColor = originalPlatformColor;
        jest.useRealTimers();
    });

    test("records a rest lasting as long as the key was held, at the tempo", () => {
        const start = Date.now();
        listener("pointerdown")({ preventDefault: jest.fn(), pointerId: 1 });
        expect(element.style.backgroundColor).toBe("orange");

        // Half a second is one quarter note at 120 bpm.
        jest.advanceTimersByTime(500);
        listener("pointerup")({ pointerId: 1 });

        expect(keyboard._notesPlayed).toEqual([
            { startTime: start, noteOctave: "R", objId: null, duration: 0.25 }
        ]);
        expect(element.style.backgroundColor).toBe("white");
        expect(keyboard._createTable).toHaveBeenCalled();
        expect(keyboard.activity.logo.synth.trigger).not.toHaveBeenCalled();
    });

    test("records the rest when the pointer is cancelled mid-press", () => {
        listener("pointerdown")({ preventDefault: jest.fn(), pointerId: 1 });
        listener("pointercancel")({ pointerId: 1 });

        expect(keyboard._notesPlayed).toHaveLength(1);
        expect(keyboard._notesPlayed[0].noteOctave).toBe("R");
    });

    test("ignores a release that was not preceded by a press", () => {
        listener("pointerup")({ pointerId: 1 });

        expect(keyboard._notesPlayed).toEqual([]);
    });
});

describe("MusicKeyboard recorded note values follow the tempo", () => {
    let originalPlatformColor;

    beforeEach(() => {
        jest.useFakeTimers();
        jest.setSystemTime(new Date(2026, 0, 1, 0, 0, 0));
        originalPlatformColor = global.platformColor;
        global.platformColor = { orange: "orange" };
        delete localStorage.beginnerMode;
    });

    afterEach(() => {
        global.platformColor = originalPlatformColor;
        jest.useRealTimers();
    });

    test.each([60, 90, 120])("_secondsToNoteValue undoes the playback timing at %i bpm", bpm => {
        const keyboard = new MusicKeyboard({});
        keyboard.bpm = bpm;

        // playAll and playOne play a note value for value * 60 * 4 / bpm seconds.
        for (const value of [1 / 16, 1 / 8, 1 / 4, 3 / 8, 1]) {
            expect(keyboard._secondsToNoteValue((value * 60 * 4) / bpm)).toBeCloseTo(value);
        }
    });

    test("a key clicked for one beat records a quarter note", () => {
        const keyboard = new MusicKeyboard({
            logo: { synth: { trigger: jest.fn(), stopSound: jest.fn() } }
        });
        keyboard.bpm = 90;
        keyboard._notesPlayed = [];
        keyboard._createTable = jest.fn();
        keyboard._updateWidgetWindowSize = jest.fn();
        keyboard.displayLayout = [{ noteName: "C", noteOctave: 4, voice: "piano" }];
        const element = {
            id: "whiteRow0",
            addEventListener: jest.fn(),
            style: {},
            setPointerCapture: jest.fn()
        };
        const listener = type =>
            element.addEventListener.mock.calls.find(call => call[0] === type)[1];
        keyboard.loadHandler(element, 0, 44);

        listener("pointerdown")({ preventDefault: jest.fn(), pointerId: 1 });
        // One beat at 90 bpm.
        jest.advanceTimersByTime(60000 / 90);
        listener("pointerup")({ pointerId: 1 });

        expect(keyboard._notesPlayed).toHaveLength(1);
        expect(keyboard._notesPlayed[0]).toMatchObject({ noteOctave: "C4", duration: 0.25 });
    });
});

describe("MusicKeyboard computer keyboard recording persistence", () => {
    test.each([
        ["hertz__440.5", 440.5, "piano"],
        ["drum__snare drum", "drumnull", "snare drum"]
    ])("preserves the recorded identity of %s after reopening", (alt, pitch, voice) => {
        const originalPlatformColor = global.platformColor;
        const originalDown = document.onkeydown;
        const originalUp = document.onkeyup;

        jest.useFakeTimers();
        global.platformColor = { orange: "orange" };

        const block = {};
        const keyboard = new MusicKeyboard({
            blocks: { blockList: [block] },
            logo: { synth: { trigger: jest.fn(), stopSound: jest.fn() } }
        });

        try {
            keyboard.blockNo = 0;
            keyboard.bpm = 120;
            keyboard._createTable = jest.fn();
            keyboard._updateWidgetWindowSize = jest.fn();
            const isDrum = pitch === "drumnull";
            const id = isDrum ? "whiteRow0" : "hertzRow0";

            keyboard.displayLayout = [
                {
                    objId: id,
                    noteName: isDrum ? "drum" : "hertz",
                    noteOctave: isDrum ? null : pitch,
                    voice,
                    blockNumber: 44
                }
            ];

            const element = document.createElement("td");
            element.id = id;
            element.setAttribute("alt", alt);
            keyboard.loadHandler(element, 0, 44);

            keyboard._mkbEl = keyId => (keyId === id ? element : null);

            keyboard._restoreRecording();
            document.activeElement?.blur();
            keyboard.addKeyboardShortcuts();

            const event = {
                key: isDrum ? "a" : "1",
                keyCode: isDrum ? 65 : 49,
                shiftKey: false,
                preventDefault: jest.fn()
            };

            keyboard._boundKeyDown(event);
            jest.advanceTimersByTime(500);
            keyboard._boundKeyUp(event);

            expect(keyboard._notesPlayed).toHaveLength(1);
            expect(keyboard._notesPlayed[0]).toMatchObject({
                noteOctave: pitch,
                duration: 0.25,
                voice,
                blockNumber: 44
            });

            block.keyboardNotes = keyboard.getRecording(block);
            expect(block.keyboardNotes).toEqual([[0, pitch, 0.25, voice]]);

            const reopened = new MusicKeyboard(keyboard.activity);
            reopened.blockNo = 0;
            reopened.displayLayout = [{ objId: "hertzRow1" }];
            reopened.noteMapper = { hertzRow1: pitch };
            reopened.instrumentMapper = { hertzRow1: voice };
            reopened.blockNumberMapper = { hertzRow1: 99 };

            reopened._restoreRecording();

            expect(reopened._notesPlayed).toHaveLength(1);
            expect(reopened._notesPlayed[0]).toMatchObject({
                noteOctave: pitch,
                duration: 0.25,
                voice,
                objId: "hertzRow1",
                blockNumber: 99
            });
        } finally {
            keyboard._releaseDocumentKeyHandlers();
            document.onkeydown = originalDown;
            document.onkeyup = originalUp;
            global.platformColor = originalPlatformColor;
            jest.useRealTimers();
        }
    });
});
