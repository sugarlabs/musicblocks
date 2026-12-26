/**
 * MusicBlocks v3.6.2
 *
 * @author Lakshay
 *
 * @copyright 2026 Lakshay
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

global.PitchDrumMatrixWindow = require("../PitchDrumMatrixWindow.js");
global.PitchDrumMatrixGrid = require("../PitchDrumMatrixGrid.js");
global.PitchDrumMatrixBlocks = require("../PitchDrumMatrixBlocks.js");
global.PitchDrumMatrixCells = require("../PitchDrumMatrixCells.js");
global.PitchDrumMatrixPlayback = require("../PitchDrumMatrixPlayback.js");
global.PitchDrumMatrixSave = require("../PitchDrumMatrixSave.js");
const PitchDrumMatrix = require("../pitchdrummatrix.js");
global.PitchDrumMatrix = PitchDrumMatrix;

// The real jsdom document, for the DOM suite at the end.
const jsdomDocument = global.document;

// --- Global Mocks ---
global._ = msg => msg;
global.announceToScreenReader = jest.fn();
global.platformColor = {
    labelColor: "#90c100",
    selectorBackground: "#f0f0f0",
    selectorSelected: "#d0d0d0",
    selectorBackgroundHOVER: "#e0e0e0"
};
const defaultDocByIdImpl = () => ({
    style: {},
    innerHTML: "",
    rows: [],
    insertRow: jest.fn(() => ({
        insertCell: jest.fn(() => ({
            style: {},
            innerHTML: "",
            setAttribute: jest.fn(),
            addEventListener: jest.fn(),
            appendChild: jest.fn()
        })),
        setAttribute: jest.fn(),
        style: {}
    })),
    appendChild: jest.fn(),
    setAttribute: jest.fn()
});

global.docById = jest.fn(defaultDocByIdImpl);
global.getNote = jest.fn(() => ["C", "", 4]);
global.getDrumName = jest.fn(() => null);
global.getDrumIcon = jest.fn(() => "icon.svg");
global.getDrumSynthName = jest.fn(() => "kick");
global.MATRIXSOLFEHEIGHT = 30;
global.MATRIXSOLFEWIDTH = 80;
global.SOLFEGECONVERSIONTABLE = {};
global.Singer = { RhythmActions: { getNoteValue: jest.fn(() => 0.25) } };

window.innerWidth = 1200;
window.innerHeight = 600;
window.widgetWindows = {
    windowFor: jest.fn().mockReturnValue({
        clear: jest.fn(),
        show: jest.fn(),
        addButton: jest.fn().mockReturnValue({ onclick: null, setAttribute: jest.fn() }),
        getWidgetBody: jest.fn().mockReturnValue({
            append: jest.fn(),
            appendChild: jest.fn(),
            style: {}
        }),
        sendToCenter: jest.fn(),
        onclose: null,
        onmaximize: null,
        timerManager: {
            setTimeout: (callback, delay) => setTimeout(callback, delay)
        },
        destroy: jest.fn()
    })
};

global.document = {
    createElement: jest.fn(() => ({
        style: {},
        innerHTML: "",
        appendChild: jest.fn(),
        append: jest.fn(),
        setAttribute: jest.fn(),
        addEventListener: jest.fn()
    }))
};

describe("PitchDrumMatrix Widget", () => {
    let pdm;

    beforeEach(() => {
        pdm = new PitchDrumMatrix();
    });

    afterEach(() => {
        jest.clearAllMocks();
        docById.mockImplementation(defaultDocByIdImpl);
    });

    // --- Constructor Tests ---
    describe("constructor", () => {
        test("should initialize with empty rowLabels", () => {
            expect(pdm.rowLabels).toEqual([]);
        });

        test("should initialize with empty rowArgs", () => {
            expect(pdm.rowArgs).toEqual([]);
        });

        test("should initialize with empty drums", () => {
            expect(pdm.drums).toEqual([]);
        });

        test("should initialize _rests to 0", () => {
            expect(pdm._rests).toBe(0);
        });

        test("should initialize _playing to false", () => {
            expect(pdm._playing).toBe(false);
        });

        test("should initialize empty _rowBlocks", () => {
            expect(pdm._rowBlocks).toEqual([]);
        });

        test("should initialize empty _colBlocks", () => {
            expect(pdm._colBlocks).toEqual([]);
        });

        test("should initialize empty _blockMap", () => {
            expect(pdm._blockMap).toEqual([]);
        });
    });

    // --- Static Constants Tests ---
    describe("static constants", () => {
        test("should have correct BUTTONDIVWIDTH", () => {
            expect(PitchDrumMatrix.BUTTONDIVWIDTH).toBe(295);
        });

        test("should have correct DRUMNAMEWIDTH", () => {
            expect(PitchDrumMatrix.DRUMNAMEWIDTH).toBe(50);
        });

        test("should have correct OUTERWINDOWWIDTH", () => {
            expect(PitchDrumMatrix.OUTERWINDOWWIDTH).toBe(128);
        });

        test("should have correct INNERWINDOWWIDTH", () => {
            expect(PitchDrumMatrix.INNERWINDOWWIDTH).toBe(50);
        });

        test("should have correct BUTTONSIZE", () => {
            expect(PitchDrumMatrix.BUTTONSIZE).toBe(53);
        });

        test("should have correct ICONSIZE", () => {
            expect(PitchDrumMatrix.ICONSIZE).toBe(32);
        });
    });

    // --- Data Management Tests ---
    describe("data management", () => {
        test("should store row labels", () => {
            pdm.rowLabels.push("C");
            pdm.rowLabels.push("D");
            pdm.rowLabels.push("E");
            expect(pdm.rowLabels).toEqual(["C", "D", "E"]);
        });

        test("should store row args (octaves)", () => {
            pdm.rowArgs.push(4);
            pdm.rowArgs.push(4);
            pdm.rowArgs.push(5);
            expect(pdm.rowArgs).toEqual([4, 4, 5]);
        });

        test("should store drums", () => {
            pdm.drums.push("kick drum");
            pdm.drums.push("snare drum");
            expect(pdm.drums).toHaveLength(2);
        });

        test("should count rests", () => {
            pdm._rests = 0;
            pdm._rests += 1;
            pdm._rests += 1;
            expect(pdm._rests).toBe(2);
        });

        test("should store row block numbers", () => {
            pdm._rowBlocks.push(10);
            pdm._rowBlocks.push(20);
            expect(pdm._rowBlocks).toEqual([10, 20]);
        });

        test("should store column block numbers", () => {
            pdm._colBlocks.push(30);
            pdm._colBlocks.push(40);
            expect(pdm._colBlocks).toEqual([30, 40]);
        });

        test("should store block map entries", () => {
            pdm._blockMap.push([0, 1]);
            pdm._blockMap.push([1, 0]);
            expect(pdm._blockMap).toHaveLength(2);
            expect(pdm._blockMap[0]).toEqual([0, 1]);
        });
    });

    describe("block and node methods", () => {
        test("clearBlocks resets the row and column block arrays", () => {
            pdm._rowBlocks = [10, 20];
            pdm._colBlocks = [30];

            pdm.clearBlocks();

            expect(pdm._rowBlocks).toEqual([]);
            expect(pdm._colBlocks).toEqual([]);
        });

        test("addRowBlock appends a pitch block", () => {
            pdm.addRowBlock(10);
            pdm.addRowBlock(20);

            expect(pdm._rowBlocks).toEqual([10, 20]);
        });

        test("addColBlock appends a drum block", () => {
            pdm.addColBlock(30);
            pdm.addColBlock(40);

            expect(pdm._colBlocks).toEqual([30, 40]);
        });

        test("addNode adds new intersections", () => {
            pdm.addNode(0, 1);
            pdm.addNode(1, 0);

            expect(pdm._blockMap).toEqual([
                [0, 1, 0],
                [1, 0, 0]
            ]);
        });

        test("addNode ignores a duplicate intersection", () => {
            pdm.addNode(0, 1);
            pdm.addNode(0, 1);

            expect(pdm._blockMap).toEqual([[0, 1, 0]]);
        });

        test("removeNode removes a matching intersection", () => {
            pdm.addNode(0, 1);
            pdm.addNode(1, 0);

            pdm.removeNode(0, 1);

            expect(pdm._blockMap).toEqual([[1, 0, 0]]);
        });

        test("removeNode leaves the map unchanged when nothing matches", () => {
            pdm.addNode(0, 1);

            pdm.removeNode(5, 5);

            expect(pdm._blockMap).toEqual([[0, 1, 0]]);
        });
    });

    describe("_get_save_lock", () => {
        test("returns the current save lock state", () => {
            pdm._save_lock = false;
            expect(pdm._get_save_lock()).toBe(false);

            pdm._save_lock = true;
            expect(pdm._get_save_lock()).toBe(true);
        });
    });

    // --- Playing State Tests ---
    describe("playing state", () => {
        test("should toggle playing state", () => {
            expect(pdm._playing).toBe(false);
            pdm._playing = !pdm._playing;
            expect(pdm._playing).toBe(true);
            pdm._playing = !pdm._playing;
            expect(pdm._playing).toBe(false);
        });
    });

    // --- Save Lock Tests ---
    describe("save lock", () => {
        test("should initialize _save_lock as undefined before init", () => {
            // _save_lock is set in init, not constructor
            expect(pdm._save_lock).toBeUndefined();
        });
    });

    // --- _setPlayButtonIcon Tests ---
    describe("_setPlayButtonIcon", () => {
        let mockActivity;

        beforeEach(() => {
            mockActivity = {
                logo: {
                    synth: { stop: jest.fn() },
                    turtleDelay: 0
                },
                hideMsgs: jest.fn(),
                textMsg: jest.fn()
            };
            pdm.init(mockActivity);
        });

        test("should set play icon when state is 'play'", () => {
            const appendChildSpy = jest.fn();
            pdm.playButton = {
                textContent: "",
                appendChild: appendChildSpy,
                setAttribute: jest.fn()
            };

            pdm._setPlayButtonIcon("play");

            // Should clear existing content first
            expect(pdm.playButton.textContent).toBe("\u00A0\u00A0");
            // Should append img and text node (2 calls)
            expect(appendChildSpy).toHaveBeenCalledTimes(2);
            expect(pdm.playButton.setAttribute).toHaveBeenCalledWith("aria-label", "Play");
        });

        test("should set stop icon when state is 'stop'", () => {
            const appendChildSpy = jest.fn();
            pdm.playButton = {
                textContent: "",
                appendChild: appendChildSpy,
                setAttribute: jest.fn()
            };

            pdm._setPlayButtonIcon("stop");

            expect(pdm.playButton.textContent).toBe("\u00A0\u00A0");
            expect(appendChildSpy).toHaveBeenCalledTimes(2);
            expect(pdm.playButton.setAttribute).toHaveBeenCalledWith("aria-label", "Stop");
        });

        test("should create img element with correct play attributes", () => {
            const appendedElements = [];
            pdm.playButton = {
                textContent: "",
                appendChild: el => appendedElements.push(el),
                setAttribute: jest.fn()
            };

            pdm._setPlayButtonIcon("play");

            const img = appendedElements[0];
            expect(img.src).toContain("header-icons/play-button.svg");
            expect(img.title).toBe("Play");
            expect(img.alt).toBe("Play");
            expect(img.getAttribute("height")).toBe(String(PitchDrumMatrix.ICONSIZE));
            expect(img.getAttribute("width")).toBe(String(PitchDrumMatrix.ICONSIZE));
        });

        test("should create img element with correct stop attributes", () => {
            const appendedElements = [];
            pdm.playButton = {
                textContent: "",
                appendChild: el => appendedElements.push(el),
                setAttribute: jest.fn()
            };

            pdm._setPlayButtonIcon("stop");

            const img = appendedElements[0];
            expect(img.src).toContain("header-icons/stop-button.svg");
            expect(img.title).toBe("Stop");
            expect(img.alt).toBe("Stop");
            expect(img.getAttribute("height")).toBe(String(PitchDrumMatrix.ICONSIZE));
            expect(img.getAttribute("width")).toBe(String(PitchDrumMatrix.ICONSIZE));
        });
    });

    // --- Init & Close Cleanup Tests ---
    describe("onclose cleanup", () => {
        test("should set _playing to false and stop synth when closed", () => {
            const mockStop = jest.fn();
            const mockHideMsgs = jest.fn();
            const mockActivity = {
                logo: {
                    synth: {
                        stop: mockStop
                    },
                    turtleDelay: 0
                },
                hideMsgs: mockHideMsgs,
                textMsg: jest.fn()
            };

            pdm.init(mockActivity);
            pdm._playing = true;

            expect(typeof pdm.widgetWindow.onclose).toBe("function");

            // Trigger onclose
            pdm.widgetWindow.onclose();

            expect(pdm._playing).toBe(false);
            expect(mockStop).toHaveBeenCalled();
            expect(mockHideMsgs).toHaveBeenCalled();
            expect(pdm.widgetWindow.destroy).toHaveBeenCalled();
            expect(announceToScreenReader).toHaveBeenCalledWith("Pitch Drum Matrix closed");
        });
    });

    describe("announces open", () => {
        test("announces Pitch Drum Matrix opened on init", () => {
            const mockActivity = {
                logo: {
                    synth: { stop: jest.fn() },
                    turtleDelay: 0
                },
                hideMsgs: jest.fn(),
                textMsg: jest.fn()
            };

            pdm.init(mockActivity);

            expect(announceToScreenReader).toHaveBeenCalledWith("Pitch Drum Matrix opened");
        });
    });

    // --- _playPitchDrum Tests ---
    describe("_playPitchDrum", () => {
        beforeEach(() => {
            pdm.widgetWindow = {
                timerManager: {
                    setTimeout: (callback, delay) => setTimeout(callback, delay)
                }
            };
        });

        test("should return early without accessing DOM if not playing", () => {
            pdm._playing = false;
            docById.mockClear();

            pdm._playPitchDrum(0, []);

            expect(docById).not.toHaveBeenCalled();
        });

        test("should execute logic if playing", () => {
            pdm._playing = true;

            // Mock simple cell structure
            const mockCell = { style: {} };
            const mockRow = { cells: [mockCell] };
            const mockTable = { rows: [mockRow] };

            pdm._pdmTable = mockTable;
            pdm._pdmDrumTable = mockTable;
            pdm._pdmCellTables = [mockTable];

            // We mock _setPairCell because it's called internally
            pdm._setPairCell = jest.fn();

            pdm._playPitchDrum(0, [[0, 0]], pdm._playRun);

            expect(pdm._setPairCell).toHaveBeenCalled();
        });

        test("should play the next pair after the playback timeout", () => {
            jest.useFakeTimers();
            pdm._playing = true;

            const pitchCell0 = { style: {} };
            const pitchCell1 = { style: {} };
            pdm._pdmTable = {
                rows: [{ cells: [pitchCell0] }, { cells: [pitchCell1] }]
            };
            pdm._pdmDrumTable = { rows: [{ cells: [] }] };
            pdm._pdmCellTables = [{ rows: [{ cells: [{}, {}] }] }, { rows: [{ cells: [{}, {}] }] }];
            pdm._setPairCell = jest.fn();

            pdm._playPitchDrum(
                0,
                [
                    [0, 0],
                    [1, 0]
                ],
                pdm._playRun
            );

            expect(pdm._setPairCell).toHaveBeenCalledTimes(1);
            expect(pdm._setPairCell).toHaveBeenCalledWith(
                0,
                0,
                expect.anything(),
                true,
                pdm._playRun
            );

            jest.advanceTimersByTime(1000);

            expect(pdm._setPairCell).toHaveBeenCalledTimes(2);
            expect(pdm._setPairCell).toHaveBeenCalledWith(
                1,
                0,
                expect.anything(),
                true,
                pdm._playRun
            );

            jest.useRealTimers();
        });

        test("should not attempt to modify style of rows when playing turns false during timeout", () => {
            jest.useFakeTimers();
            pdm._playing = true;

            const mockCell = { style: {} };
            const mockRow = { cells: [mockCell] };
            const mockTable = {
                rows: {
                    length: 2,
                    0: { cells: [mockCell] },
                    1: { cells: [mockCell] }
                }
            };

            const rowsAccessSpy = jest.fn();
            Object.defineProperty(mockTable, "rows", {
                get: () => {
                    rowsAccessSpy();
                    return {
                        length: 2,
                        0: { cells: [mockCell] }
                    };
                }
            });

            pdm._pdmTable = mockTable;
            pdm._pdmDrumTable = mockTable;
            pdm._pdmCellTables = [mockTable];
            pdm._setPairCell = jest.fn();

            pdm._playPitchDrum(0, [[0, 0]], pdm._playRun);

            rowsAccessSpy.mockClear();
            pdm._playing = false;

            jest.runAllTimers();

            expect(rowsAccessSpy).not.toHaveBeenCalled();
            jest.useRealTimers();
        });
    });

    // --- _playAll Timer Guard Tests ---
    describe("_playAll timer guard", () => {
        test("should not attempt to update icon when playing turns false during timeout", () => {
            jest.useFakeTimers();

            const mockActivity = {
                logo: {
                    synth: {
                        stop: jest.fn()
                    },
                    turtleDelay: 0
                },
                hideMsgs: jest.fn(),
                textMsg: jest.fn()
            };
            pdm.init(mockActivity);

            const mockCell = { style: { backgroundColor: "black" } };
            const mockRow = { cells: [mockCell] };
            const mockTable = { rows: [mockRow, mockRow] };

            pdm._pdmTable = mockTable;
            pdm._pdmDrumTable = mockTable;
            pdm._pdmCellTables = [mockTable];

            pdm._setPairCell = jest.fn();
            pdm._playing = true;

            pdm.playButton.appendChild = jest.fn();

            pdm._playAll();

            pdm.playButton.appendChild.mockClear();
            pdm._playing = false;

            jest.runAllTimers();

            expect(pdm.playButton.appendChild).not.toHaveBeenCalled();
            jest.useRealTimers();
        });

        test("should update icon and set _playing to false when playback finishes successfully", () => {
            jest.useFakeTimers();

            const mockActivity = {
                logo: {
                    synth: {
                        stop: jest.fn()
                    },
                    turtleDelay: 0
                },
                hideMsgs: jest.fn(),
                textMsg: jest.fn()
            };
            pdm.init(mockActivity);

            const mockCell = { style: { backgroundColor: "black" } };
            const mockRow = { cells: [mockCell] };
            const mockTable = { rows: [mockRow, mockRow] };

            pdm._pdmTable = mockTable;
            pdm._pdmDrumTable = mockTable;
            pdm._pdmCellTables = [mockTable];

            pdm._setPairCell = jest.fn();
            pdm._playing = true;

            pdm.playButton.appendChild = jest.fn();

            pdm._playAll();

            pdm.playButton.appendChild.mockClear();

            jest.runAllTimers();

            expect(pdm._playing).toBe(false);
            expect(pdm.playButton.appendChild).toHaveBeenCalled();
            jest.useRealTimers();
        });

        test("should display a message when playing all with an empty grid", () => {
            const mockActivity = {
                logo: {
                    synth: {
                        stop: jest.fn()
                    },
                    turtleDelay: 0
                },
                hideMsgs: jest.fn(),
                textMsg: jest.fn()
            };
            pdm.init(mockActivity);

            const mockTable = { rows: [] };
            pdm._pdmTable = mockTable;

            pdm._playing = true;
            pdm._playAll();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Click in the grid to map notes to drums.",
                3000
            );
        });
    });

    // --- makeClickable and _clear Tests ---
    describe("UI interactions (Coverage)", () => {
        test("should apply color on click via makeClickable", () => {
            pdm._playing = false;
            pdm.rowLabels = ["C", "D"];
            pdm.rowArgs = [4, 4];

            const cell00 = {
                id: "0,0",
                style: {},
                setAttribute: jest.fn(),
                addEventListener: jest.fn()
            };
            const cell01 = {
                id: "0,1",
                style: {},
                setAttribute: jest.fn(),
                addEventListener: jest.fn()
            };
            const cell10 = {
                id: "1,0",
                style: {},
                setAttribute: jest.fn(),
                addEventListener: jest.fn()
            };

            pdm._pdmCellTables = [
                { rows: [{ cells: [cell00, cell01] }] },
                { rows: [{ cells: [cell10, {}] }] }
            ];
            pdm._pdmTable = { rows: [{}, {}, {}] }; // length 3 so loop runs 2 times
            pdm._pdmDrumTable = { rows: [{ cells: [{}, {}] }, {}, {}] };

            pdm.makeClickable();

            // makeClickable assigns onclick
            expect(typeof cell00.onclick).toBe("function");

            // Trigger the click listener on cell00 manually
            const clickHandler = cell00.onclick;
            pdm._getBackgroundColor = jest.fn(() => "blue");
            pdm._setCellPitchDrum = jest.fn();

            clickHandler({ target: cell00 });

            expect(cell00.style.backgroundColor).toBe("black");
            expect(pdm._setCellPitchDrum).toHaveBeenCalledWith("0", "0", true);
        });

        test("should clear the grid and handle _clear", () => {
            const mockActivity = {
                logo: { synth: { stop: jest.fn() } },
                hideMsgs: jest.fn(),
                textMsg: jest.fn()
            };
            pdm.init(mockActivity);

            pdm._playing = true;
            pdm.playButton = { replaceChildren: jest.fn() };

            const cell00 = { style: { backgroundColor: "black" } };
            const cell01 = { style: { backgroundColor: "black" } };
            pdm._pdmCellTables = [{ rows: [{ cells: [cell00, cell01] }] }];
            pdm._pdmTable = { rows: [{}, {}] }; // length 2 so loop runs 1 time

            pdm._getBackgroundColor = jest.fn(() => "white");
            pdm._setCellPitchDrum = jest.fn();
            pdm._playAll = jest.fn();

            pdm._clear();

            // Clearing stops playback so the old mapping doesn't keep sounding.
            expect(pdm._playing).toBe(false);
            expect(pdm._playAll).toHaveBeenCalled();
            expect(cell00.style.backgroundColor).toBe(platformColor.selectorBackground);
            expect(pdm._setCellPitchDrum).toHaveBeenCalled();
        });
    });

    describe("_setPairCell delayed drum", () => {
        const setupPairCell = () => {
            global.normalizeNoteAccidentals = note => note;
            Singer.defaultBPMFactor = 1;

            const mockActivity = {
                logo: {
                    synth: {
                        trigger: jest.fn(),
                        stop: jest.fn()
                    },
                    turtleDelay: 0
                },
                hideMsgs: jest.fn(),
                textMsg: jest.fn(),
                turtles: {
                    ithTurtle: jest.fn(() => ({ singer: { keySignature: "C major" } }))
                },
                errorMsg: jest.fn()
            };

            pdm.init(mockActivity);
            pdm._pdmTable = {
                rows: [{ cells: [{ dataset: { noteArg: "sol", octave: "4" } }] }]
            };
            pdm._pdmDrumTable = {
                rows: [{ cells: [{ querySelector: () => ({ title: "kick" }) }] }]
            };
            return mockActivity;
        };

        test("should play the delayed drum while the widget is still open", () => {
            jest.useFakeTimers();
            const mockActivity = setupPairCell();

            pdm._setPairCell(0, 0, {}, true);

            expect(mockActivity.logo.synth.trigger).toHaveBeenCalledTimes(1);

            jest.runAllTimers();

            expect(mockActivity.logo.synth.trigger).toHaveBeenCalledTimes(2);
            expect(mockActivity.logo.synth.trigger).toHaveBeenLastCalledWith(
                0,
                "C2",
                0.125,
                "kick",
                null,
                null
            );

            jest.useRealTimers();
            delete Singer.defaultBPMFactor;
        });

        test("should not play the delayed drum after the widget is closed", () => {
            jest.useFakeTimers();
            const mockActivity = setupPairCell();

            const pendingTimeouts = [];
            pdm.widgetWindow.timerManager = {
                setTimeout(callback, delay) {
                    const id = setTimeout(callback, delay);
                    pendingTimeouts.push(id);
                    return id;
                },
                clearAll() {
                    pendingTimeouts.forEach(id => clearTimeout(id));
                    pendingTimeouts.length = 0;
                }
            };
            pdm.widgetWindow.destroy.mockImplementation(() => {
                pdm.widgetWindow.timerManager.clearAll();
            });

            pdm._setPairCell(0, 0, {}, true);

            expect(mockActivity.logo.synth.trigger).toHaveBeenCalledTimes(1);

            pdm.widgetWindow.onclose();
            jest.runAllTimers();

            expect(mockActivity.logo.synth.trigger).toHaveBeenCalledTimes(1);
            expect(mockActivity.logo.synth.trigger).not.toHaveBeenCalledWith(
                0,
                "C2",
                0.125,
                "kick",
                null,
                null
            );

            jest.useRealTimers();
            pdm.widgetWindow.destroy.mockReset();
            delete Singer.defaultBPMFactor;
        });
    });

    // --- Additional Coverage Tests for init, DOM callbacks, _addDrum, makeClickable, _save, _setCellPitchDrum ---
    describe("init & full DOM table setup", () => {
        let mockActivity;
        let createdElements;
        let elementsByIdMap;

        beforeEach(() => {
            createdElements = [];
            elementsByIdMap = {};

            const createMockDOMElement = tagName => {
                const el = {
                    tagName: tagName.toUpperCase(),
                    style: {},
                    dataset: {},
                    children: [],
                    rows: [],
                    cells: [],
                    textContent: "",
                    className: "",
                    setAttribute: jest.fn((key, val) => {
                        el[key] = val;
                        if (key === "id") elementsByIdMap[val] = el;
                    }),
                    getAttribute: jest.fn(key => el[key]),
                    appendChild: jest.fn(child => {
                        if (child) {
                            el.children.push(child);
                            if (child.tagName === "TR") el.rows.push(child);
                            if (child.tagName === "TD" || child.tagName === "TH")
                                el.cells.push(child);
                        }
                        return child;
                    }),
                    append: jest.fn((...args) => {
                        args.forEach(arg => {
                            if (arg && typeof arg === "object") {
                                el.children.push(arg);
                                if (arg.tagName === "TR") el.rows.push(arg);
                                if (arg.tagName === "TD" || arg.tagName === "TH")
                                    el.cells.push(arg);
                            }
                        });
                    }),
                    querySelector: jest.fn(selector => {
                        if (selector === "img") {
                            return el.children.find(c => c && c.tagName === "IMG") || null;
                        }
                        return null;
                    }),
                    getElementsByTagName: jest.fn(tag => {
                        if (tag.toLowerCase() === "svg")
                            return [{ setAttribute: jest.fn(), style: {} }];
                        return [];
                    }),
                    insertRow: jest.fn(() => {
                        const row = createMockDOMElement("tr");
                        el.rows.push(row);
                        return row;
                    }),
                    insertCell: jest.fn(() => {
                        const cell = createMockDOMElement("td");
                        el.cells.push(cell);
                        return cell;
                    })
                };
                Object.defineProperty(el, "id", {
                    get() {
                        return el._id || "";
                    },
                    set(val) {
                        el._id = val;
                        elementsByIdMap[val] = el;
                    }
                });
                return el;
            };

            global.document.createElement = jest.fn(tag => createMockDOMElement(tag));
            global.docById = jest.fn(id => elementsByIdMap[id] || createMockDOMElement("div"));

            mockActivity = {
                logo: {
                    synth: { stop: jest.fn(), trigger: jest.fn() },
                    turtleDelay: 0
                },
                blocks: {
                    palettes: {
                        dict: {
                            music: { hideMenu: jest.fn() }
                        }
                    },
                    loadNewBlocks: jest.fn()
                },
                turtles: {
                    ithTurtle: jest.fn(() => ({ singer: { keySignature: "C major" } }))
                },
                refreshCanvas: jest.fn(),
                hideMsgs: jest.fn(),
                textMsg: jest.fn(),
                errorMsg: jest.fn()
            };
        });

        test("should build tables, note rows, rests, and drum columns during init", () => {
            pdm.rowLabels = ["sol", "rest", "snare"];
            pdm.rowArgs = [4, 4, 0];

            global.getDrumName.mockImplementation(name => (name === "snare" ? "snare drum" : null));

            const buttons = {};
            const mockWidgetWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                addButton: jest.fn((icon, size, label) => {
                    const btn = {
                        onclick: null,
                        icon,
                        label,
                        appendChild: jest.fn(),
                        textContent: "",
                        setAttribute: jest.fn()
                    };
                    buttons[label] = btn;
                    return btn;
                }),
                getWidgetBody: jest.fn().mockReturnValue({
                    append: jest.fn(),
                    appendChild: jest.fn(),
                    style: {}
                }),
                sendToCenter: jest.fn(),
                onclose: null,
                onmaximize: null,
                timerManager: {
                    setTimeout: (callback, delay) => setTimeout(callback, delay)
                },
                destroy: jest.fn()
            };
            window.widgetWindows.windowFor.mockReturnValue(mockWidgetWindow);

            pdm.init(mockActivity);

            expect(pdm._rests).toBe(1);
            expect(pdm.drums).toEqual(["snare drum"]);
            expect(buttons["Play"]).toBeDefined();
            expect(buttons["Save"]).toBeDefined();
            expect(buttons["Clear"]).toBeDefined();

            // Nothing is selected, so Play shows the hint and stays stopped.
            buttons["Play"].onclick();
            expect(pdm._playing).toBe(false);

            buttons["Play"].onclick();
            expect(pdm._playing).toBe(false);

            // Test Clear button click handler
            buttons["Clear"].onclick();

            // Test Save button click handler and debounce lock
            jest.useFakeTimers();
            buttons["Save"].onclick();
            expect(pdm._save_lock).toBe(true);

            // Second click while locked is ignored
            buttons["Save"].onclick();

            jest.advanceTimersByTime(1000);
            expect(pdm._save_lock).toBe(false);
            jest.useRealTimers();

            // Test onmaximize handler when maximized is true and false
            mockWidgetWindow._maximized = true;
            mockWidgetWindow.onmaximize();
            expect(mockWidgetWindow.getWidgetBody().style.position).toBe("absolute");

            mockWidgetWindow._maximized = false;
            mockWidgetWindow.onmaximize();
            expect(mockWidgetWindow.getWidgetBody().style.position).toBe("relative");
        });

        test("should handle mouseover and mouseout events on drum cells", () => {
            pdm.rowLabels = ["sol"];
            pdm.rowArgs = [4];
            global.getDrumName.mockImplementation(name => (name === "snare" ? "snare drum" : null));
            pdm.drums = ["snare drum"];

            const mockWidgetWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                addButton: jest
                    .fn()
                    .mockReturnValue({ onclick: null, appendChild: jest.fn(), textContent: "" }),
                getWidgetBody: jest.fn().mockReturnValue({
                    append: jest.fn(),
                    style: {}
                }),
                onclose: null,
                onmaximize: null,
                timerManager: { setTimeout: jest.fn() },
                destroy: jest.fn()
            };
            window.widgetWindows.windowFor.mockReturnValue(mockWidgetWindow);

            pdm.init(mockActivity);

            const rowCells = pdm._pdmCellTables[0].rows[0].cells;
            const cell = rowCells[0];
            expect(cell).toBeDefined();
            expect(typeof cell.onmouseover).toBe("function");
            expect(typeof cell.onmouseout).toBe("function");

            cell.onmouseover({ currentTarget: cell });
            cell.onmouseout({ currentTarget: cell });
        });

        test("makeClickable sets up click listeners and restores blockMap entries", () => {
            pdm.rowLabels = ["sol", "la"];
            pdm.rowArgs = [4, 4];
            global.getDrumName.mockReturnValue(null);

            const mockWidgetWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                addButton: jest
                    .fn()
                    .mockReturnValue({ onclick: null, appendChild: jest.fn(), textContent: "" }),
                getWidgetBody: jest.fn().mockReturnValue({
                    append: jest.fn(),
                    style: {}
                }),
                onclose: null,
                onmaximize: null,
                timerManager: { setTimeout: jest.fn() },
                destroy: jest.fn()
            };
            window.widgetWindows.windowFor.mockReturnValue(mockWidgetWindow);

            pdm.init(mockActivity);

            // Manually add drum cells
            pdm.drums = ["snare drum"];
            pdm._addDrum(0);

            // Setup _rowBlocks, _colBlocks, and _blockMap
            pdm._rowBlocks = [101, 102];
            pdm._colBlocks = [201];
            pdm.selectBlockMap();
            pdm.addNode(101, 201);

            pdm.makeClickable();

            const cell = pdm._pdmCellTables[0].rows[0].cells[0];
            expect(cell.style.backgroundColor).toBe("black");

            // Click cell to toggle off (black -> selectorBackground)
            cell.onclick({ target: cell });
            expect(cell.style.backgroundColor).toBe(platformColor.selectorBackground);

            // Click cell to toggle on (selectorBackground -> black)
            cell.onclick({ target: cell });
            expect(cell.style.backgroundColor).toBe("black");
        });

        test("_setCellPitchDrum replaces old selected drum in row when playNote is true", () => {
            pdm.rowLabels = ["sol"];
            pdm.rowArgs = [4];
            pdm.drums = ["snare drum", "kick drum"];

            const mockWidgetWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                addButton: jest
                    .fn()
                    .mockReturnValue({ onclick: null, appendChild: jest.fn(), textContent: "" }),
                getWidgetBody: jest.fn().mockReturnValue({
                    append: jest.fn(),
                    style: {}
                }),
                onclose: null,
                onmaximize: null,
                timerManager: { setTimeout: jest.fn() },
                destroy: jest.fn()
            };
            window.widgetWindows.windowFor.mockReturnValue(mockWidgetWindow);

            pdm.init(mockActivity);

            pdm._rowBlocks = [10];
            pdm._colBlocks = [100, 200];

            const cell0 = pdm._pdmCellTables[0].rows[0].cells[0];
            const cell1 = pdm._pdmCellTables[0].rows[0].cells[1];
            cell0.style.backgroundColor = "black";
            cell0.id = "0,0";
            cell1.id = "0,1";

            pdm.addNode(10, 100);

            // Selecting column 1 should keep column 0 so both map to the pitch
            pdm._setCellPitchDrum(1, 0, true);

            expect(cell0.style.backgroundColor).toBe("black");
            expect(pdm._blockMap).toEqual([
                [10, 100, 0],
                [10, 200, 0]
            ]);
        });

        test("_save creates and loads action stack when grid has selections", () => {
            pdm.rowLabels = ["sol"];
            pdm.rowArgs = [4];
            pdm.drums = ["snare drum"];

            const mockWidgetWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                addButton: jest.fn().mockReturnValue({ onclick: null }),
                getWidgetBody: jest.fn().mockReturnValue({
                    append: jest.fn(),
                    style: {}
                }),
                onclose: null,
                onmaximize: null,
                timerManager: { setTimeout: jest.fn() },
                destroy: jest.fn()
            };
            window.widgetWindows.windowFor.mockReturnValue(mockWidgetWindow);

            pdm.init(mockActivity);

            const cell = pdm._pdmCellTables[0].rows[0].cells[0];
            cell.style.backgroundColor = "black";

            global.getDrumSynthName.mockReturnValue("snare");
            global.SOLFEGECONVERSIONTABLE = { C: "do", G: "sol" };

            pdm._save();

            expect(mockActivity.blocks.palettes.dict.music.hideMenu).toHaveBeenCalledWith(true);
            expect(mockActivity.refreshCanvas).toHaveBeenCalled();
            expect(mockActivity.blocks.loadNewBlocks).toHaveBeenCalled();
            const stack = mockActivity.blocks.loadNewBlocks.mock.calls[0][0];
            expect(stack[0]).toEqual([
                0,
                ["action", { collapsed: true }],
                100,
                100,
                [null, 1, 2, null]
            ]);
        });

        test("_save returns early if no cells are selected", () => {
            pdm.rowLabels = ["sol"];
            pdm.rowArgs = [4];
            pdm.drums = ["snare drum"];

            const mockWidgetWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                addButton: jest.fn().mockReturnValue({ onclick: null }),
                getWidgetBody: jest.fn().mockReturnValue({
                    append: jest.fn(),
                    style: {}
                }),
                onclose: null,
                onmaximize: null,
                timerManager: { setTimeout: jest.fn() },
                destroy: jest.fn()
            };
            window.widgetWindows.windowFor.mockReturnValue(mockWidgetWindow);

            pdm.init(mockActivity);

            pdm._save();

            expect(mockActivity.blocks.loadNewBlocks).not.toHaveBeenCalled();
        });
    });
});

// Runs the widget against the real jsdom document instead of the mocks above,
// with only audio and blocks mocked. Covers #9038.
describe("PitchDrumMatrix with a real DOM", () => {
    const labelColor = "rgb(144, 193, 0)";
    const selectorBackground = "rgb(100, 181, 246)";
    const DRUMS = ["kick drum", "snare drum"];
    const domGlobals = {
        document: jsdomDocument,
        _: s => s,
        platformColor: {
            labelColor,
            selectorBackground,
            selectorSelected: "rgb(208, 208, 208)"
        },
        docById: id => jsdomDocument.getElementById(id),
        getNote: (note, octave) => [note, octave],
        getDrumName: name => (DRUMS.includes(name) ? name : null),
        getDrumIcon: () => "icon.svg",
        getDrumSynthName: name => name,
        SOLFEGECONVERSIONTABLE: { C: "do", D: "re", E: "mi" },
        Singer: { defaultBPMFactor: 1 },
        normalizeNoteAccidentals: note => note
    };
    const saved = {};
    // Tests above patch methods like createElement straight onto the real
    // document, so set those aside and use jsdom's own.
    const documentPatches = {};

    beforeAll(() => {
        for (const name of Object.getOwnPropertyNames(jsdomDocument)) {
            if (typeof jsdomDocument[name] === "function") {
                documentPatches[name] = jsdomDocument[name];
                delete jsdomDocument[name];
            }
        }
        saved.widgetWindows = window.widgetWindows;
        for (const name of Object.keys(domGlobals)) {
            saved[name] = global[name];
            global[name] = domGlobals[name];
        }
    });

    afterAll(() => {
        Object.assign(global, saved);
        Object.assign(jsdomDocument, documentPatches);
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    let widgetWindow;

    const build = ({ labels, args, rowBlocks, drums, colBlocks, blockMap = [] }) => {
        jsdomDocument.body.innerHTML = "";
        const body = jsdomDocument.createElement("div");
        jsdomDocument.body.appendChild(body);
        widgetWindow = {
            clear() {},
            show() {},
            destroy() {},
            addButton: () => jsdomDocument.createElement("div"),
            getWidgetBody: () => body,
            timerManager: { setTimeout: (callback, delay) => setTimeout(callback, delay) }
        };
        window.widgetWindows = { windowFor: () => widgetWindow };
        const activity = {
            logo: { synth: { stop: jest.fn(), trigger: jest.fn() } },
            turtles: { ithTurtle: () => ({ singer: { keySignature: "C major" } }) },
            textMsg: jest.fn(),
            errorMsg: jest.fn(),
            hideMsgs: jest.fn(),
            refreshCanvas: jest.fn(),
            blocks: { palettes: { dict: {} }, loadNewBlocks: jest.fn() }
        };

        const pdm = new PitchDrumMatrix();
        pdm.rowLabels = labels;
        pdm.rowArgs = args;
        pdm.drums = drums;
        pdm.clearBlocks();
        rowBlocks.forEach(blk => pdm.addRowBlock(blk));
        colBlocks.forEach(blk => pdm.addColBlock(blk));
        pdm._blockMaps[pdm.blockNo] = blockMap;
        pdm.init(activity);
        pdm.makeClickable();
        return { pdm, activity };
    };

    const click = (row, col) => jsdomDocument.getElementById(row + "," + col).click();
    const labels = pdm => [...pdm._pdmTable.rows].slice(0, -1).map(row => row.cells[0]);
    const threeRows = () =>
        build({
            labels: ["C", "D", "E"],
            args: [4, 4, 4],
            rowBlocks: [20, 21, 22],
            drums: ["kick drum"],
            colBlocks: [30]
        });

    describe("rows and columns stay tied to their blocks", () => {
        test("a rest doesn't shift the row labels after it", () => {
            const { pdm } = build({
                labels: ["C", "rest", "D", "E"],
                args: [4, "", 4, 4],
                rowBlocks: [20, 21, 22],
                drums: ["kick drum"],
                colBlocks: [30]
            });

            expect(labels(pdm).map(cell => cell.dataset.noteArg)).toEqual(["C", "D", "E"]);
            expect(labels(pdm).map(cell => cell.textContent)).toEqual(["C4", "D4", "E4"]);
        });

        test("a rest written as R is skipped too", () => {
            const { pdm } = build({
                labels: ["R", "C"],
                args: ["", 4],
                rowBlocks: [20],
                drums: ["kick drum"],
                colBlocks: [30]
            });

            expect(labels(pdm).map(cell => cell.dataset.noteArg)).toEqual(["C"]);
        });

        test("a rest is skipped when its translation isn't lower case", () => {
            global._ = s => (s === "rest" ? "Zurücksetzen" : s);
            try {
                const { pdm } = build({
                    labels: ["Zurücksetzen", "C"],
                    args: ["", 4],
                    rowBlocks: [20],
                    drums: ["kick drum"],
                    colBlocks: [30]
                });

                expect(labels(pdm).map(cell => cell.dataset.noteArg)).toEqual(["C"]);
                click(0, 0);
                expect(pdm._blockMap).toEqual([[20, 30, 0]]);
            } finally {
                global._ = s => s;
            }
        });

        test("reopening skips a mapping whose pitch block is gone", () => {
            let pdm;
            expect(() => {
                ({ pdm } = build({
                    labels: ["C"],
                    args: [4],
                    rowBlocks: [21],
                    drums: ["kick drum"],
                    colBlocks: [30],
                    blockMap: [[20, 30]]
                }));
            }).not.toThrow();
            expect(jsdomDocument.getElementById("0,0").style.backgroundColor).toBe(
                selectorBackground
            );
            expect(typeof jsdomDocument.getElementById("0,0").onclick).toBe("function");
            expect(pdm._blockMap).toEqual([[20, 30]]);
        });

        test("picking another drum in a row keeps both mapped without throwing", () => {
            const { pdm } = build({
                labels: ["C"],
                args: [4],
                rowBlocks: [20],
                drums: ["kick drum", "snare drum"],
                colBlocks: [30, 31]
            });

            click(0, 1);
            expect(() => pdm._setCellPitchDrum(0, 0, true)).not.toThrow();

            expect(pdm._blockMap).toEqual([
                [20, 31, 0],
                [20, 30, 0]
            ]);
            expect(jsdomDocument.getElementById("0,1").style.backgroundColor).toBe("black");
        });
    });

    describe("playback", () => {
        test("clears the row highlights when it finishes", () => {
            jest.useFakeTimers();
            const { pdm } = threeRows();
            click(0, 0);
            click(1, 0);
            click(2, 0);

            pdm.playButton.onclick();
            jest.advanceTimersByTime(1500);
            expect(labels(pdm).map(cell => cell.style.backgroundColor)).toEqual([
                labelColor,
                selectorBackground,
                labelColor
            ]);

            jest.advanceTimersByTime(3000);
            expect(pdm._playing).toBe(false);
            labels(pdm).forEach(cell => expect(cell.style.backgroundColor).toBe(labelColor));
        });

        test("clears the row highlights and stops the sound when stopped", () => {
            jest.useFakeTimers();
            const { pdm, activity } = threeRows();
            click(0, 0);
            click(1, 0);

            pdm.playButton.onclick();
            jest.advanceTimersByTime(1500);
            activity.logo.synth.stop.mockClear();
            pdm.playButton.onclick();

            labels(pdm).forEach(cell => expect(cell.style.backgroundColor).toBe(labelColor));
            expect(activity.logo.synth.stop).toHaveBeenCalled();
        });

        test("with nothing selected, stays stopped so the next Play starts", () => {
            jest.useFakeTimers();
            const { pdm, activity } = threeRows();

            pdm.playButton.onclick();
            expect(pdm._playing).toBe(false);

            click(0, 0);
            activity.logo.synth.trigger.mockClear();
            pdm.playButton.onclick();
            expect(pdm._playing).toBe(true);
            expect(activity.logo.synth.trigger).toHaveBeenCalledWith(
                0,
                "C4",
                0.125,
                "default",
                null,
                null
            );
        });

        test("restarting doesn't overlap the earlier run or end early", () => {
            jest.useFakeTimers();
            const { pdm, activity } = threeRows();
            click(0, 0);
            click(1, 0);
            click(2, 0);

            pdm.playButton.onclick();
            jest.advanceTimersByTime(500);
            pdm.playButton.onclick();
            jest.advanceTimersByTime(100);
            activity.logo.synth.trigger.mockClear();
            pdm.playButton.onclick();

            jest.advanceTimersByTime(2900);
            expect(pdm._playing).toBe(true);
            jest.advanceTimersByTime(200);
            expect(pdm._playing).toBe(false);

            const pitches = activity.logo.synth.trigger.mock.calls
                .filter(call => call[3] === "default")
                .map(call => call[1]);
            expect(pitches).toEqual(["C4", "D4", "E4"]);
        });

        test("a stopped run doesn't play its delayed drum", () => {
            jest.useFakeTimers();
            const { pdm, activity } = threeRows();
            click(0, 0);
            // Let the click's own preview finish first.
            jest.advanceTimersByTime(500);
            activity.logo.synth.trigger.mockClear();

            pdm.playButton.onclick();
            jest.advanceTimersByTime(100);
            pdm.playButton.onclick();
            jest.advanceTimersByTime(1000);

            const drums = activity.logo.synth.trigger.mock.calls.filter(
                call => call[3] === "kick drum"
            );
            expect(drums).toEqual([]);
        });

        test("Clear stops the old mapping from playing", () => {
            jest.useFakeTimers();
            const { pdm, activity } = threeRows();
            click(0, 0);
            click(1, 0);
            click(2, 0);

            pdm.playButton.onclick();
            jest.advanceTimersByTime(500);
            pdm._clear();
            activity.logo.synth.trigger.mockClear();
            jest.advanceTimersByTime(4000);

            expect(pdm._playing).toBe(false);
            expect(activity.logo.synth.trigger).not.toHaveBeenCalled();
            labels(pdm).forEach(cell => expect(cell.style.backgroundColor).toBe(labelColor));
        });
    });

    describe("a pitch block with more than one row", () => {
        // A pitch block in a Repeat makes a row each time it runs.
        const repeated = blockMap =>
            build({
                labels: ["G", "G"],
                args: [4, 4],
                rowBlocks: [20, 20],
                drums: ["kick drum", "snare drum"],
                colBlocks: [30, 31],
                blockMap
            });
        const black = pdm =>
            pdm._pdmCellTables.map(table =>
                [...table.rows[0].cells]
                    .map(cell => (cell.style.backgroundColor === "black" ? 1 : 0))
                    .join("")
            );

        test("keeps a drum for each row", () => {
            const { pdm } = repeated();
            click(0, 0);
            click(1, 1);

            expect(pdm._blockMap).toEqual([
                [20, 30, 0],
                [20, 31, 1]
            ]);
            expect(black(pdm)).toEqual(["10", "01"]);
        });

        test("puts each drum back on its own row when the project runs again", () => {
            const { pdm } = repeated([
                [20, 30, 0],
                [20, 31, 1]
            ]);

            expect(black(pdm)).toEqual(["10", "01"]);
        });

        test("picking another drum in one row keeps both and leaves the other row alone", () => {
            const { pdm } = repeated();
            click(0, 0);
            click(1, 0);
            click(0, 1);

            expect(pdm._blockMap).toEqual([
                [20, 30, 0],
                [20, 30, 1],
                [20, 31, 0]
            ]);
            expect(black(pdm)).toEqual(["11", "10"]);
        });

        test("toggling one row off keeps the other row's drum", () => {
            const { pdm } = repeated();
            click(0, 0);
            click(1, 0);
            click(1, 0);

            expect(pdm._blockMap).toEqual([[20, 30, 0]]);
        });
    });

    describe("drums played from a URL", () => {
        const url = "https://example.com/clap.wav";
        const lookups = [
            "getDrumName",
            "getDrumSynthName",
            "getDrumIcon",
            "DRUMNAMES",
            "DEFAULTDRUM"
        ];
        const musicutils = require("../../utils/musicutils.js");
        // The real lookups, over two drums as synthutils.js lists them.
        const real = {
            ...musicutils,
            DRUMNAMES: [
                ["snare drum", "snare drum", "images/snaredrum.svg", "sn", "drum"],
                ["kick drum", "kick drum", "images/kick.svg", "bd", "drum"]
            ],
            DEFAULTDRUM: "kick drum"
        };
        const mocked = {};

        beforeEach(() => {
            for (const name of lookups) {
                mocked[name] = global[name];
                global[name] = real[name];
            }
        });

        afterEach(() => {
            Object.assign(global, mocked);
        });

        const withUrlDrum = () =>
            build({
                labels: ["C"],
                args: [4],
                rowBlocks: [20],
                drums: ["kick drum", url],
                colBlocks: [30, 31]
            });
        const drumImage = (pdm, col) => pdm._pdmDrumTable.rows[0].cells[col].querySelector("img");

        test("names the column after its URL", () => {
            const { pdm } = withUrlDrum();

            expect(drumImage(pdm, 0).title).toBe("kick drum");
            expect(drumImage(pdm, 1).title).toBe(url);
            expect(drumImage(pdm, 1).alt).toBe(url);
            expect(drumImage(pdm, 1).getAttribute("src")).toBe("images/snaredrum.svg");
        });

        test("clicking a cell plays the URL drum, not the default drum", () => {
            jest.useFakeTimers();
            const { activity } = withUrlDrum();

            click(0, 1);
            jest.runAllTimers();

            expect(activity.logo.synth.trigger).toHaveBeenLastCalledWith(
                0,
                "C2",
                0.125,
                url,
                null,
                null
            );
        });

        test("Save keeps the URL in a text block", () => {
            const { pdm, activity } = withUrlDrum();
            click(0, 1);

            pdm._save();

            const stack = activity.blocks.loadNewBlocks.mock.calls[0][0];
            const mapdrum = stack.find(block => block[1] === "mapdrum");
            const drum = stack.find(block => block[0] === mapdrum[4][1]);
            expect(drum[1]).toEqual(["text", { value: url }]);
        });

        test("Save still uses a drum name block for a built-in drum", () => {
            const { pdm, activity } = withUrlDrum();
            click(0, 0);

            pdm._save();

            const stack = activity.blocks.loadNewBlocks.mock.calls[0][0];
            const mapdrum = stack.find(block => block[1] === "mapdrum");
            const drum = stack.find(block => block[0] === mapdrum[4][1]);
            expect(drum[1]).toEqual(["drumname", { value: "kick drum" }]);
        });
    });

    describe("layout and state", () => {
        test("restoring from full screen puts the outer div back", () => {
            threeRows();
            widgetWindow._maximized = true;
            widgetWindow.onmaximize();
            widgetWindow._maximized = false;
            widgetWindow.onmaximize();

            const outer = jsdomDocument.getElementById("pdmOuterDiv");
            expect(outer.style.height).toBe("400px");
            expect(outer.style.width).toBe("500px");
        });

        test("running again while maximized keeps the full screen size", () => {
            const { pdm, activity } = threeRows();
            widgetWindow._maximized = true;
            widgetWindow.onmaximize();

            // The real WidgetWindow.clear() empties the body.
            widgetWindow.getWidgetBody().textContent = "";
            pdm.init(activity);

            const body = widgetWindow.getWidgetBody();
            expect(body.style.height).toBe("calc(-95px + 100vh)");
            expect(body.style.width).toBe("calc(-55px + 100vw)");
            const outer = jsdomDocument.getElementById("pdmOuterDiv");
            expect(outer.style.height).toBe("calc(-95px + 100vh)");
            const inner = jsdomDocument.getElementById("pdmInnerDiv");
            expect(inner.style.width).toBe("calc(-55px + 100vw)");
        });

        test("running again when not maximized keeps the normal size", () => {
            const { pdm, activity } = threeRows();

            widgetWindow.getWidgetBody().textContent = "";
            pdm.init(activity);

            expect(widgetWindow.getWidgetBody().style.height).toBe("400px");
            expect(jsdomDocument.getElementById("pdmOuterDiv").style.width).toBe("500px");
        });

        test("hovering a cell highlights that cell, not the last drum name", () => {
            const { pdm } = threeRows();
            const cell = jsdomDocument.getElementById("1,0");
            const drumName = pdm._pdmDrumTable.rows[0].cells[0];

            cell.dispatchEvent(new window.MouseEvent("mouseover"));
            expect(cell.style.backgroundColor).toBe("rgb(208, 208, 208)");
            expect(drumName.style.backgroundColor).toBe(selectorBackground);

            cell.dispatchEvent(new window.MouseEvent("mouseout"));
            expect(cell.style.backgroundColor).toBe(selectorBackground);
        });

        test("hovering a selected cell keeps it selected", () => {
            threeRows();
            click(0, 0);
            const cell = jsdomDocument.getElementById("0,0");

            cell.dispatchEvent(new window.MouseEvent("mouseover"));
            cell.dispatchEvent(new window.MouseEvent("mouseout"));

            expect(cell.style.backgroundColor).toBe("black");
        });

        test("drum columns get a width in pixels", () => {
            const { pdm } = threeRows();

            expect(jsdomDocument.getElementById("0,0").style.width).toBe("50px");
            expect(pdm._pdmDrumTable.rows[0].cells[0].style.width).toBe("50px");
        });

        test("toggling a cell off removes its mapping", () => {
            const { pdm } = threeRows();
            for (let i = 0; i < 5; i++) {
                click(0, 0);
                click(0, 0);
            }
            expect(pdm._blockMap).toEqual([]);

            click(0, 0);
            expect(pdm._blockMap).toEqual([[20, 30, 0]]);
        });
    });
});

describe("PitchDrumMatrix modules", () => {
    const MODULES = [
        "PitchDrumMatrixWindow",
        "PitchDrumMatrixGrid",
        "PitchDrumMatrixBlocks",
        "PitchDrumMatrixCells",
        "PitchDrumMatrixPlayback",
        "PitchDrumMatrixSave"
    ];

    test("lists every module, and itself last, as its lazy-loading dependencies", () => {
        expect(PitchDrumMatrix.dependencies).toEqual([
            ...MODULES.map(name => "widgets/" + name),
            "widgets/pitchdrummatrix"
        ]);
    });

    test("the Pitch Drum block falls back to the same dependencies", () => {
        const source = require("fs").readFileSync(
            require("path").join(__dirname, "..", "..", "blocks", "WidgetBlocks.js"),
            "utf8"
        );
        const site = source.slice(source.indexOf('typeof PitchDrumMatrix !== "undefined"'));
        const fallback = site.slice(site.indexOf("["), site.indexOf("]") + 1);

        expect(JSON.parse(fallback)).toEqual(PitchDrumMatrix.dependencies);
    });

    test("installModules waits until every module is loaded", () => {
        jest.isolateModules(() => {
            const saved = global.PitchDrumMatrixSave;
            delete global.PitchDrumMatrixSave;
            try {
                const Fresh = require("../pitchdrummatrix.js");
                expect(Fresh.installModules()).toBe(false);
                expect(Fresh.prototype._save).toBeUndefined();

                global.PitchDrumMatrixSave = saved;
                expect(Fresh.installModules()).toBe(true);
                expect(Fresh.prototype._save).toBe(saved.prototype._save);
            } finally {
                global.PitchDrumMatrixSave = saved;
            }
        });
    });

    test("no two modules define the same method", () => {
        const seen = new Map();
        for (const name of MODULES) {
            for (const method of Object.getOwnPropertyNames(global[name].prototype)) {
                if (method === "constructor") continue;
                expect(seen.get(method)).toBeUndefined();
                seen.set(method, name);
            }
        }
    });

    test("a widget has every module method", () => {
        const pdm = new PitchDrumMatrix();
        for (const name of MODULES) {
            for (const method of Object.getOwnPropertyNames(global[name].prototype)) {
                if (method !== "constructor") {
                    expect(typeof pdm[method]).toBe("function");
                }
            }
        }
    });
});
