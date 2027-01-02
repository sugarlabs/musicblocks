/**
 * MusicBlocks v3.6.2
 *
 * @author Music Blocks Contributors
 *
 * @copyright 2026 Music Blocks Contributors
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

const Arpeggio = require("../arpeggio.js");
const ManagedTimer = require("../../utils/ManagedTimer");
const { parseNoteString } = require("../../utils/musicutils-pitch");

global.ManagedTimer = ManagedTimer;
global.parseNoteString = parseNoteString;

global._ = msg => msg;
global.announceToScreenReader = jest.fn();
global.platformColor = {
    labelColor: "#90c100",
    selectorBackground: "#f0f0f0",
    selectorBackgroundHOVER: "#e0e0e0",
    selectorSelected: "#ff0000"
};
global.docById = id => document.getElementById(id);
global.getNote = jest.fn((letter, octave, transp) => [letter, transp, octave]);
global.setCustomChord = jest.fn();
global.keySignatureToMode = jest.fn(() => ["C", "major"]);
global.getModeNumbers = jest.fn(() => "0 2 4 5 7 9 11");
global.getTemperament = jest.fn(() => ({ pitchNumber: 12 }));
global.normalizeNoteAccidentals = jest.fn(note => note);
global.DEFAULTVOICE = "electronic synth";

describe("Arpeggio Widget", () => {
    let arpeggio;
    let activityMock;
    let mockWidgetWindow;
    let mockWidgetBody;

    beforeEach(() => {
        jest.clearAllMocks();

        // Setup DOM
        document.body.innerHTML = "";

        mockWidgetBody = document.createElement("div");
        mockWidgetBody.style.height = "100px";
        mockWidgetBody.style.width = "100px";
        document.body.appendChild(mockWidgetBody);

        const mockButtons = [];

        mockWidgetWindow = {
            clear: jest.fn(),
            show: jest.fn(),
            addButton: jest.fn().mockImplementation((icon, size, title) => {
                const btn = document.createElement("div");
                btn.title = title;
                mockButtons.push(btn);
                return btn;
            }),
            getWidgetBody: jest.fn(() => mockWidgetBody),
            onclose: null,
            onmaximize: null,
            destroy: jest.fn(),
            _maximized: false,
            getWidgetFrame: jest.fn(() => ({ offsetHeight: 600 })),
            getDragElement: jest.fn(() => ({ offsetHeight: 50 }))
        };

        if (!global.window) global.window = {};
        global.window.widgetWindows = {
            windowFor: jest.fn().mockReturnValue(mockWidgetWindow)
        };
        global.window.innerWidth = 1200;
        global.window.innerHeight = 800;

        activityMock = {
            logo: {
                synth: {
                    whichTemperament: jest.fn(() => "12-TET"),
                    stop: jest.fn(),
                    trigger: jest.fn(),
                    setMasterVolume: jest.fn()
                },
                turtleDelay: 100
            },
            turtles: {
                ithTurtle: jest.fn(() => ({
                    singer: { keySignature: 0 }
                }))
            },
            hideMsgs: jest.fn(),
            textMsg: jest.fn(),
            errorMsg: jest.fn(),
            blocks: {
                loadNewBlocks: jest.fn()
            }
        };

        arpeggio = new Arpeggio();
    });

    afterEach(() => {
        if (arpeggio && arpeggio.widgetWindow && arpeggio.widgetWindow.onclose) {
            arpeggio.widgetWindow.onclose();
        }
    });

    // --- Constructor Tests ---
    describe("constructor", () => {
        test("should initialize with empty notesToPlay", () => {
            expect(arpeggio.notesToPlay).toEqual([]);
        });

        test("should initialize with empty _blockMap", () => {
            expect(arpeggio._blockMap).toEqual([]);
        });

        test("should initialize defaultCols to DEFAULTCOLS", () => {
            expect(arpeggio.defaultCols).toBe(Arpeggio.DEFAULTCOLS);
        });
    });

    // --- Static Constants Tests ---
    describe("static constants", () => {
        test("should have correct BUTTONDIVWIDTH", () => {
            expect(Arpeggio.BUTTONDIVWIDTH).toBe(295);
        });

        test("should have correct CELLSIZE", () => {
            expect(Arpeggio.CELLSIZE).toBe(28);
        });

        test("should have correct BUTTONSIZE", () => {
            expect(Arpeggio.BUTTONSIZE).toBe(53);
        });

        test("should have correct ICONSIZE", () => {
            expect(Arpeggio.ICONSIZE).toBe(32);
        });

        test("should have correct DEFAULTCOLS", () => {
            expect(Arpeggio.DEFAULTCOLS).toBe(4);
        });
    });

    // --- Data Management Tests ---
    describe("data management", () => {
        test("should store notes to play", () => {
            arpeggio.notesToPlay.push(["C", 4]);
            arpeggio.notesToPlay.push(["E", 4]);
            expect(arpeggio.notesToPlay).toHaveLength(2);
        });

        test("should allow updating defaultCols", () => {
            arpeggio.defaultCols = 8;
            expect(arpeggio.defaultCols).toBe(8);
        });

        test("clearBlocks should clear arrays", () => {
            arpeggio._rowBlocks = [1, 2, 3];
            arpeggio._colBlocks = [1, 2, 3];
            arpeggio.clearBlocks();
            expect(arpeggio._rowBlocks).toEqual([]);
            expect(arpeggio._colBlocks).toEqual([]);
        });
    });

    // --- Init Tests ---
    describe("init", () => {
        test("announces Arpeggio opened", () => {
            arpeggio.init(activityMock);

            expect(announceToScreenReader).toHaveBeenCalledWith("Arpeggio opened");
        });

        test("should set up DOM table properly", () => {
            arpeggio.init(activityMock);

            // Check that the main table was created
            const arpeggioTable = document.getElementById("arpeggioTable");
            expect(arpeggioTable).not.toBeNull();

            // 12 pitches + 1 extra for time steps = 14 rows total (0-12 + 1)
            expect(arpeggioTable.rows.length).toBe(14);
            expect(arpeggioTable.rows[0].cells[0].classList.contains("mb-bg-label")).toBe(true);
            expect(arpeggioTable.rows[0].cells[0].classList.contains("headcol")).toBe(true);
            expect(arpeggioTable.rows[13].cells[0].classList.contains("mb-bg-label")).toBe(true);
            expect(arpeggioTable.rows[13].cells[0].classList.contains("headcol")).toBe(true);

            // Check the mode extraction
            expect(arpeggio._modeNumbers).toEqual(["0", "2", "4", "5", "7", "9", "11"]);

            // Check buttons
            expect(mockWidgetWindow.addButton).toHaveBeenCalledWith(
                "play-button.svg",
                Arpeggio.ICONSIZE,
                "Play"
            );
            expect(mockWidgetWindow.addButton).toHaveBeenCalledWith(
                "export-chunk.svg",
                Arpeggio.ICONSIZE,
                "Save"
            );
            expect(mockWidgetWindow.addButton).toHaveBeenCalledWith(
                "erase-button.svg",
                Arpeggio.ICONSIZE,
                "Clear"
            );

            expect(activityMock.textMsg).toHaveBeenCalledWith(
                "Click in the grid to add steps to the arpeggio.",
                3000
            );
        });

        test("should handle window maximize and restore logic", () => {
            arpeggio.init(activityMock);
            const outerDiv = document.getElementById("arpeggioOuterDiv");
            const innerDiv = document.getElementById("arpeggioInnerDiv");

            // Simulate maximize
            mockWidgetWindow._maximized = true;
            mockWidgetWindow.onmaximize();

            expect(mockWidgetBody.style.position).toBe("absolute");
            expect(mockWidgetBody.style.height).toBe("calc(100vh - 80px)");
            expect(mockWidgetBody.style.width).toBe("200vh");
            expect(outerDiv.style.height).toBe("calc(100vh - 80px)");
            expect(outerDiv.style.width).toBe("calc(200vh - 64px)");
            expect(innerDiv.style.height).toBe("calc(100vh - 80px)");
            expect(innerDiv.style.width).toBe("calc(200vh - 64px)");

            // Simulate restore
            mockWidgetWindow._maximized = false;
            mockWidgetWindow.onmaximize();

            expect(mockWidgetBody.style.position).toBe("relative");
            expect(mockWidgetBody.style.height).toBe("400px");
            expect(mockWidgetBody.style.width).toBe("400px");
            expect(outerDiv.style.height).toBe("400px");
            expect(outerDiv.style.width).toBe("400px");
            expect(innerDiv.style.height).toBe("400px");
            expect(innerDiv.style.width).toBe("400px");
        });
    });

    // --- Interaction Tests ---
    describe("matrix interactions", () => {
        beforeEach(() => {
            arpeggio.notesToPlay = [["C4", 1]];
            arpeggio.init(activityMock);
        });

        test.each([
            [0, "var(--color-brand-primary-hover)", "var(--color-selector-selected)"],
            [2, "var(--color-selector-selected)", "var(--color-selector-bg)"]
        ])(
            "hovering row %i is temporary and preserves its scale color",
            (row, hoverColor, background) => {
                const cell = document.getElementById(`${row},0`);
                const selectedNodes = arpeggio._blockMap.map(node => [...node]);

                cell.dispatchEvent(new MouseEvent("mouseover"));
                expect(cell.style.backgroundColor).toBe(hoverColor);
                expect(arpeggio._blockMap).toEqual(selectedNodes);

                cell.dispatchEvent(new MouseEvent("mouseout"));
                expect(cell.style.backgroundColor).toBe(background);
                expect(arpeggio._blockMap).toEqual(selectedNodes);

                cell.dispatchEvent(new MouseEvent("mouseover"));
                cell.dispatchEvent(new MouseEvent("mouseout"));
                expect(cell.style.backgroundColor).toBe(background);
                expect(arpeggio._blockMap).toEqual(selectedNodes);
            }
        );

        test("keeps selected cells black when hovered", () => {
            const cell = document.getElementById("2,0");
            cell.click();

            cell.dispatchEvent(new MouseEvent("mouseover"));
            expect(cell.style.backgroundColor).toBe("black");

            cell.dispatchEvent(new MouseEvent("mouseout"));
            expect(cell.style.backgroundColor).toBe("black");
        });

        test("should highlight cell and add node on click", () => {
            const cell = document.getElementById("2,1"); // Row 2, Col 1
            expect(cell).not.toBeNull();

            // Initial background color should be the selector background or selected based on mode
            const initialColor = cell.style.backgroundColor;

            // Click cell
            cell.onclick({ target: cell });

            expect(cell.style.backgroundColor).toBe("black");

            // Should add a node
            expect(arpeggio._blockMap).toContainEqual([
                arpeggio._rowBlocks[2],
                arpeggio._colBlocks[1]
            ]);

            // Since it's clicked, it should trigger sound
            expect(activityMock.logo.synth.trigger).toHaveBeenCalled();
        });

        test("should unhighlight cell and remove node on second click", () => {
            const cell = document.getElementById("2,1");

            // Click once
            cell.onclick({ target: cell });
            expect(cell.style.backgroundColor).toBe("black");

            // Click twice
            cell.onclick({ target: cell });
            expect(cell.style.backgroundColor).not.toBe("black");

            // Node should be removed (marked as [-1, -1])
            expect(arpeggio._blockMap).toContainEqual([-1, -1]);
        });

        test("should clear column when a new cell in the same column is clicked", () => {
            const cell1 = document.getElementById("2,1");
            const cell2 = document.getElementById("3,1");

            // Click cell1
            cell1.onclick({ target: cell1 });
            expect(cell1.style.backgroundColor).toBe("black");

            // Click cell2
            cell2.onclick({ target: cell2 });
            expect(cell2.style.backgroundColor).toBe("black");
            expect(cell1.style.backgroundColor).not.toBe("black");
        });

        test("should not highlight the column label when hovering a grid cell", () => {
            const cell = document.getElementById("2,1");
            const headerCell = document.getElementById("1");

            expect(cell).not.toBeNull();
            expect(headerCell).not.toBeNull();

            cell.onmouseover();
            expect(cell.style.backgroundColor).toBe("var(--color-selector-selected)");
            expect(headerCell.style.backgroundColor).toBe("var(--color-selector-bg)");

            cell.onmouseout();
            expect(cell.style.backgroundColor).toBe("var(--color-selector-bg)");
            expect(headerCell.style.backgroundColor).toBe("var(--color-selector-bg)");
        });
    });

    // --- Action Button Tests ---
    describe("button actions", () => {
        beforeEach(() => {
            arpeggio.init(activityMock);
            arpeggio.notesToPlay = [["C4", 1]];
        });

        test("play button toggles play state and builds playlist", () => {
            // Select a cell so it has something to play
            const cell = document.getElementById("2,1");
            cell.onclick({ target: cell });

            // Click play button
            arpeggio.playButton.onclick();
            expect(arpeggio._playing).toBe(true);
            expect(activityMock.logo.synth.stop).toHaveBeenCalled();
            expect(activityMock.logo.synth.trigger).toHaveBeenCalled(); // Triggered due to __playNote
            expect(arpeggio.playButton.getAttribute("aria-label")).toBe("Stop");

            // Click again to stop
            arpeggio.playButton.onclick();
            expect(arpeggio._playing).toBe(false);
            expect(arpeggio.playButton.getAttribute("aria-label")).toBe("Play");
        });

        test.each([
            ["C-1", "C", -1],
            ["C10", "C", 10],
            ["Db-1", "Db", -1]
        ])("playback parses %s with its full octave", (note, letter, octave) => {
            const cell = document.getElementById("2,0");
            cell.onclick({ target: cell });
            arpeggio.notesToPlay = [[note, 1 / 16]];
            global.getNote.mockClear();

            arpeggio.playButton.onclick();

            expect(global.getNote).toHaveBeenCalledWith(
                letter,
                octave,
                expect.any(Number),
                expect.anything(),
                false,
                null,
                expect.anything()
            );
        });

        test("play button uses a C4 sixteenth-note fallback when notesToPlay is empty", () => {
            const cell = document.getElementById("2,0");
            arpeggio.notesToPlay = [];
            cell.onclick({ target: cell });
            activityMock.logo.synth.trigger.mockClear();
            global.getNote.mockClear();

            arpeggio.playButton.onclick();

            expect(arpeggio._playing).toBe(true);
            expect(global.getNote).toHaveBeenCalledWith(
                "C",
                4,
                expect.any(Number),
                expect.anything(),
                false,
                null,
                expect.anything()
            );
            expect(activityMock.logo.synth.trigger).toHaveBeenCalledWith(
                0,
                expect.anything(),
                1 / 16,
                DEFAULTVOICE,
                null,
                null,
                null
            );
            arpeggio.playButton.onclick();
            expect(arpeggio._playing).toBe(false);
        });

        test("clear button unclicks all cells", () => {
            const cell = document.getElementById("2,1");
            cell.onclick({ target: cell });
            expect(cell.style.backgroundColor).toBe("black");

            // Find clear button from mocked calls and call it
            // It's the erase-button
            arpeggio._clear();

            expect(cell.style.backgroundColor).not.toBe("black");
            // Node removed
            expect(arpeggio._blockMap).toContainEqual([-1, -1]);
        });

        test("save button logic calls setCustomChord", () => {
            // Select a cell
            const cell = document.getElementById("2,1");
            cell.onclick({ target: cell });

            arpeggio._save();
            expect(global.setCustomChord).toHaveBeenCalled();
            expect(activityMock.blocks.loadNewBlocks).toHaveBeenCalled();
        });

        test("save locks button temporarily", () => {
            jest.useFakeTimers();

            expect(arpeggio._get_save_lock()).toBe(false);

            const saveBtn = arpeggio.widgetWindow.addButton.mock.results.find(
                res => res.value.title === "Save"
            ).value;
            saveBtn.onclick();

            expect(arpeggio._get_save_lock()).toBe(true);

            jest.advanceTimersByTime(1100);

            expect(arpeggio._get_save_lock()).toBe(false);

            jest.useRealTimers();
        });

        test("erase button onclick clears all black cells", () => {
            const cell = document.getElementById("2,1");
            cell.onclick({ target: cell });
            expect(cell.style.backgroundColor).toBe("black");

            const eraseBtn = arpeggio.widgetWindow.addButton.mock.results.find(
                res => res.value.title === "Clear"
            ).value;
            eraseBtn.onclick();

            expect(cell.style.backgroundColor).not.toBe("black");
        });
    });

    // --- _inMode / _getBackgroundColor Tests ---
    describe("_inMode and _getBackgroundColor", () => {
        beforeEach(() => {
            arpeggio.init(activityMock);
        });

        test("_inMode returns true for an index present in modeNumbers", () => {
            // modeNumbers is "0 2 4 5 7 9 11" -> ["0","2","4","5","7","9","11"]
            expect(arpeggio._inMode(0)).toBe(true);
            expect(arpeggio._inMode(4)).toBe(true);
            expect(arpeggio._inMode(11)).toBe(true);
        });

        test("_inMode returns false for an index not in modeNumbers", () => {
            expect(arpeggio._inMode(1)).toBe(false);
            expect(arpeggio._inMode(3)).toBe(false);
            expect(arpeggio._inMode(99)).toBe(false);
        });

        test("_getBackgroundColor returns selectorSelected for a mode row", () => {
            // row 0 maps to ii = (13 - 0 - 1) % 12 = 0, which is in mode
            const color = arpeggio._getBackgroundColor(0);
            expect(color).toBe("var(--color-selector-selected)");
        });

        test("_getBackgroundColor returns selectorBackground for a non-mode row", () => {
            // row 1 maps to ii = (13 - 1 - 1) % 12 = 11, which is in mode
            // row 2 maps to ii = (13 - 2 - 1) % 12 = 10, which is NOT in mode
            const color = arpeggio._getBackgroundColor(2);
            expect(color).toBe("var(--color-selector-bg)");
        });

        test("_getHoverColor returns brandPrimaryHover for a mode row", () => {
            const color = arpeggio._getHoverColor(0);
            expect(color).toBe("var(--color-brand-primary-hover)");
        });

        test("_getHoverColor returns selectorSelected for a non-mode row", () => {
            const color = arpeggio._getHoverColor(2);
            expect(color).toBe("var(--color-selector-selected)");
        });
    });

    // --- makeClickable blockMap restore Tests ---
    describe("makeClickable blockMap restore", () => {
        test("pre-populated blockMap entry restores cell to black on init", () => {
            // _rowBlocks[0] = 0, _colBlocks[0] = 1 after init
            // Pre-set blockMap before init so makeClickable restores it
            arpeggio._blockMap = [[0, 1]];
            arpeggio.init(activityMock);

            const table = document.getElementById("arpeggioCellTable0");
            const cell = table.rows[0].cells[0];
            expect(cell.style.backgroundColor).toBe("black");
        });

        test("blockMap entry [-1,-1] is skipped without errors during restore", () => {
            arpeggio._blockMap = [[-1, -1]];
            expect(() => arpeggio.init(activityMock)).not.toThrow();
        });

        test("blockMap entry with timeStep not in _colBlocks is skipped", () => {
            // 9999 will never match any colBlock
            arpeggio._blockMap = [[0, 9999]];
            expect(() => arpeggio.init(activityMock)).not.toThrow();
        });
    });

    // --- __makePairsList Tests ---
    describe("__makePairsList", () => {
        beforeEach(() => {
            arpeggio.notesToPlay = [["C4", 1]];
            arpeggio.init(activityMock);
        });

        test("returns all [-1, j] pairs when no cells are selected", () => {
            const pairs = arpeggio.__makePairsList();
            expect(pairs).toHaveLength(arpeggio.defaultCols);
            pairs.forEach((pair, j) => {
                expect(pair).toEqual([-1, j]);
            });
        });

        test("returns correct [row, col] for a column with a selected cell", () => {
            const cell = document.getElementById("3,2");
            cell.onclick({ target: cell });

            const pairs = arpeggio.__makePairsList();
            expect(pairs[2]).toEqual([3, 2]);
        });
    });

    // --- _save chordValues format Tests ---
    describe("_save chordValues format", () => {
        beforeEach(() => {
            arpeggio.notesToPlay = [["C4", 1]];
            arpeggio.init(activityMock);
        });

        test("mode row cell produces [scalar, 0] in chordValues", () => {
            // row 12 maps to ii = (13 - 12 - 1) % 12 = 0, which IS in modeNumbers
            const cell = document.getElementById("12,0");
            cell.onclick({ target: cell });

            arpeggio._save();

            const chordValues = global.setCustomChord.mock.calls[0][0];
            expect(chordValues[0][1]).toBe(0);
            expect(typeof chordValues[0][0]).toBe("number");
        });

        test("non-mode row cell produces [scalar, semitoneOffset] in chordValues", () => {
            // row 3 maps to ii = (13 - 3 - 1) % 12 = 9, which IS in mode
            // row 4 maps to ii = (13 - 4 - 1) % 12 = 8, which is NOT in modeNumbers
            // Force __makePairsList to return a non-mode pair directly
            arpeggio.__makePairsList = () => [
                [4, 0],
                [-1, 1],
                [-1, 2],
                [-1, 3]
            ];

            arpeggio._save();

            const chordValues = global.setCustomChord.mock.calls[0][0];
            expect(chordValues[0][1]).toBeGreaterThan(0);
        });

        test("top row cell (row 0) produces [modeNumbers.length, 0] for octave", () => {
            // pairs[i][0] === 0 triggers the octave edge case in _save
            arpeggio.__makePairsList = () => [
                [0, 0],
                [-1, 1],
                [-1, 2],
                [-1, 3]
            ];

            arpeggio._save();

            const chordValues = global.setCustomChord.mock.calls[0][0];
            expect(chordValues[0]).toEqual([arpeggio._modeNumbers.length, 0]);
        });

        test("empty column produces rest ['-','-'] in chordValues", () => {
            arpeggio._save();

            const chordValues = global.setCustomChord.mock.calls[0][0];
            chordValues.forEach(val => {
                expect(val).toEqual(["-", "-"]);
            });
        });
    });

    // --- Key signature Tests ---
    describe("the key it highlights, plays and saves in", () => {
        let turtles;

        beforeEach(() => {
            global.keySignatureToMode.mockImplementation(key => key.split(" "));
            global.getModeNumbers.mockImplementation(mode =>
                mode === "minor" ? "0 2 3 5 7 8 10" : "0 2 4 5 7 9 11"
            );
            // After a new project is started, turtle 0 is a trashed turtle of the
            // old project and the project runs on turtle 1, which set A minor.
            turtles = [
                { singer: { keySignature: "C major" } },
                { singer: { keySignature: "A minor" } }
            ];
            activityMock.turtles.ithTurtle = jest.fn(i => turtles[i]);
            arpeggio.notesToPlay = [["A4", 1 / 16]];
        });

        afterEach(() => {
            global.keySignatureToMode.mockImplementation(() => ["C", "major"]);
            global.getModeNumbers.mockImplementation(() => "0 2 4 5 7 9 11");
        });

        test("highlights the mode of the turtle that ran the block, not turtle 0", () => {
            arpeggio.turtle = turtles[1];
            arpeggio.init(activityMock);

            expect(arpeggio._modeNumbers).toEqual(["0", "2", "3", "5", "7", "8", "10"]);
        });

        test("saves a major third in a minor key as it was clicked", () => {
            arpeggio.turtle = turtles[1];
            arpeggio.init(activityMock);
            // Four half steps up, which is not in the minor mode.
            const cell = document.getElementById("8,0");
            cell.onclick({ target: cell });

            arpeggio._save();

            expect(global.setCustomChord.mock.calls[0][0][0]).toEqual([2, 1]);
        });

        test("plays in the key of that turtle", () => {
            arpeggio.turtle = turtles[1];
            arpeggio.init(activityMock);
            const cell = document.getElementById("8,0");
            cell.onclick({ target: cell });
            arpeggio._playing = true;
            arpeggio._playAll();

            const keys = global.getNote.mock.calls.map(call => call[3]);
            expect(keys.length).toBeGreaterThan(0);
            expect(new Set(keys)).toEqual(new Set(["A minor"]));
        });

        test("uses turtle 0 when it doesn't know the turtle", () => {
            arpeggio.init(activityMock);

            expect(arpeggio._modeNumbers).toEqual(["0", "2", "4", "5", "7", "9", "11"]);
        });
    });

    // --- __playNote edge case Tests ---
    describe("__playNote edge cases", () => {
        beforeEach(() => {
            arpeggio.init(activityMock);
        });

        test("rest entry (empty pitch string) does not trigger synth", () => {
            jest.useFakeTimers();

            arpeggio._playing = true;
            arpeggio._playList = [["", 0.25]];
            arpeggio.__playNote(0);

            expect(activityMock.logo.synth.trigger).not.toHaveBeenCalled();

            jest.useRealTimers();
        });

        test("index past end of playList resets _playing to false", () => {
            arpeggio._playing = true;
            arpeggio._playList = [];
            arpeggio.__playNote(0);

            expect(arpeggio._playing).toBe(false);
            expect(arpeggio.playButton.getAttribute("aria-label")).toBe("Play");
        });

        test("returns immediately if not playing", () => {
            arpeggio._playing = false;
            const triggerSpy = jest.spyOn(activityMock.logo.synth, "trigger");
            arpeggio.__playNote(0);
            expect(triggerSpy).not.toHaveBeenCalled();
            triggerSpy.mockRestore();
        });
    });

    // --- __playCell fallback Tests ---
    describe("__playCell with empty notesToPlay", () => {
        beforeEach(() => {
            arpeggio.notesToPlay = [["C4", 1]];
            arpeggio.init(activityMock);
        });

        test("uses letter and octave from notesToPlay[0] when populated", () => {
            // notesToPlay[0] = ["C4", 1] -> letter = "C", octave = 4
            const cell = document.createElement("td");
            arpeggio.__playCell(3, 0, cell, true);

            expect(global.getNote).toHaveBeenCalledWith(
                "C",
                4,
                expect.any(Number),
                expect.anything(),
                false,
                null,
                expect.anything()
            );
            expect(activityMock.logo.synth.trigger).toHaveBeenCalled();
        });

        test.each([
            ["C-1", "C", -1],
            ["C10", "C", 10],
            ["Db-1", "Db", -1]
        ])("parses %s with its full octave", (note, letter, octave) => {
            arpeggio.notesToPlay = [[note, 1 / 16]];
            arpeggio.__playCell(3, 0, document.createElement("td"), true);

            expect(global.getNote).toHaveBeenCalledWith(
                letter,
                octave,
                expect.any(Number),
                expect.anything(),
                false,
                null,
                expect.anything()
            );
        });

        test("defaults to C4 when notesToPlay is empty", () => {
            // The notesToPlay.length === 0 guard should provide a complete fallback note.
            arpeggio.notesToPlay = [];
            const cell = document.createElement("td");

            expect(() => {
                arpeggio.__playCell(3, 0, cell, true);
            }).not.toThrow();

            expect(global.getNote).toHaveBeenCalledWith(
                "C",
                4,
                expect.any(Number),
                expect.anything(),
                false,
                null,
                expect.anything()
            );
            expect(activityMock.logo.synth.trigger).toHaveBeenCalledWith(
                0,
                expect.anything(),
                1 / 16,
                DEFAULTVOICE,
                null,
                null,
                null
            );
        });
    });

    // --- _clearColumn skip-self Tests ---
    describe("_clearColumn skip-self guard", () => {
        beforeEach(() => {
            arpeggio.notesToPlay = [["C4", 1]];
            arpeggio.init(activityMock);
        });

        test("cell at the target row is not cleared when _clearColumn is called", () => {
            const cell = document.getElementById("3,1");
            cell.onclick({ target: cell });
            expect(cell.style.backgroundColor).toBe("black");

            // Call _clearColumn for col 1, skipping row 3
            arpeggio._clearColumn(1, 3);

            expect(cell.style.backgroundColor).toBe("black");
        });

        test("cells in other rows of the same column are cleared", () => {
            const cell1 = document.getElementById("3,1");
            const cell2 = document.getElementById("4,1");
            cell1.onclick({ target: cell1 });
            cell2.onclick({ target: cell2 });

            // cell1 gets cleared when cell2 is clicked (clearColumn is called internally)
            expect(cell1.style.backgroundColor).not.toBe("black");
            expect(cell2.style.backgroundColor).toBe("black");
        });
    });

    // --- Playback Teardown Tests ---
    describe("playback teardown and stop behavior", () => {
        beforeEach(() => {
            jest.useFakeTimers();
            arpeggio.notesToPlay = [["C4", 1]];
            arpeggio.init(activityMock);
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        test("announces Arpeggio closed on onclose", () => {
            announceToScreenReader.mockClear();

            arpeggio.widgetWindow.onclose();

            expect(announceToScreenReader).toHaveBeenCalledWith("Arpeggio closed");
        });

        test("widgetWindow.onclose stops playback and clears timeout", () => {
            // Start playing
            const cell = document.getElementById("2,1");
            cell.onclick({ target: cell });
            arpeggio.playButton.onclick();
            expect(arpeggio._playing).toBe(true);
            expect(arpeggio._playTimeout).not.toBeNull();
            expect(arpeggio._timerManager.activeTimeoutCount).toBe(1);

            const timeoutSpy = jest.spyOn(global, "clearTimeout");

            // Close window
            arpeggio.widgetWindow.onclose();

            expect(arpeggio._playing).toBe(false);
            expect(arpeggio._playTimeout).toBeNull();
            expect(arpeggio._timerManager.activeTimeoutCount).toBe(0);
            expect(timeoutSpy).toHaveBeenCalled();
            expect(activityMock.logo.synth.stop).toHaveBeenCalled();
            expect(mockWidgetWindow.destroy).toHaveBeenCalled();

            timeoutSpy.mockRestore();
        });

        test("clicking play button when playing stops playback and clears timeout", () => {
            const cell = document.getElementById("2,1");
            cell.onclick({ target: cell });
            arpeggio.playButton.onclick();
            expect(arpeggio._playing).toBe(true);
            expect(arpeggio._playTimeout).not.toBeNull();
            expect(arpeggio._timerManager.activeTimeoutCount).toBe(1);

            const timeoutSpy = jest.spyOn(global, "clearTimeout");

            // Click to stop
            arpeggio.playButton.onclick();

            expect(arpeggio._playing).toBe(false);
            expect(arpeggio._playTimeout).toBeNull();
            expect(arpeggio._timerManager.activeTimeoutCount).toBe(0);
            expect(timeoutSpy).toHaveBeenCalled();
            expect(activityMock.logo.synth.stop).toHaveBeenCalled();

            timeoutSpy.mockRestore();
        });

        test("_clear stops playback, clears timeout, and resets play button state", () => {
            const cell = document.getElementById("2,1");
            cell.onclick({ target: cell });
            arpeggio.playButton.onclick();
            expect(arpeggio._playing).toBe(true);
            expect(arpeggio._timerManager.activeTimeoutCount).toBe(1);

            // Clear widget
            arpeggio._clear();

            expect(arpeggio._playing).toBe(false);
            expect(arpeggio._playTimeout).toBeNull();
            expect(arpeggio._timerManager.activeTimeoutCount).toBe(0);
            expect(activityMock.logo.synth.stop).toHaveBeenCalled();
        });

        test("handles Move up and Move down toolbar buttons to shift octave", () => {
            arpeggio.addNode(1, 1);
            expect(arpeggio._blockMap).toContainEqual([1, 1]);

            const buttons = mockWidgetWindow.addButton.mock.results.map(r => r.value);
            const moveUpBtn = buttons.find(b => b && b.title === "Move up");
            const moveDownBtn = buttons.find(b => b && b.title === "Move down");

            expect(moveUpBtn).toBeDefined();
            expect(moveDownBtn).toBeDefined();

            if (moveUpBtn && moveUpBtn.onclick) {
                moveUpBtn.onclick();
                expect(arpeggio._blockMap).toContainEqual([0, 1]);
            }

            if (moveDownBtn && moveDownBtn.onclick) {
                moveDownBtn.onclick();
                expect(arpeggio._blockMap).toContainEqual([1, 1]);
            }
        });

        test("ignores stale blockMap entries when shifting octave", () => {
            arpeggio._blockMap = [
                [999, 1],
                [1, 999]
            ];

            arpeggio._shiftOctave(1);

            expect(arpeggio._blockMap).toEqual([]);
        });

        test("widgetWindow.onclose restores Singer.masterVolume if present", () => {
            global.Singer = { masterVolume: [0.8] };
            activityMock.logo.synth.setMasterVolume = jest.fn();

            mockWidgetWindow.onclose();

            expect(activityMock.logo.synth.stop).toHaveBeenCalled();
            expect(activityMock.logo.synth.setMasterVolume).toHaveBeenCalledWith(0.8);
            expect(arpeggio._playing).toBe(false);
            expect(mockWidgetWindow.destroy).toHaveBeenCalled();
        });

        describe("Keyboard navigation", () => {
            beforeEach(() => {
                global.window.widgetWindows.focused = mockWidgetWindow;
            });

            test("Space key toggles playback via playButton.onclick", () => {
                arpeggio.playButton.onclick = jest.fn();
                const spaceEvent = new KeyboardEvent("keydown", {
                    key: " ",
                    bubbles: true,
                    cancelable: true
                });
                document.dispatchEvent(spaceEvent);

                expect(arpeggio.playButton.onclick).toHaveBeenCalledTimes(1);
            });

            test("Space key code fallback triggers playback when playButton.onclick is absent", () => {
                arpeggio.playButton = null;
                arpeggio._playAll = jest.fn();
                const spaceEvent = new KeyboardEvent("keydown", {
                    code: "Space",
                    bubbles: true,
                    cancelable: true
                });
                document.dispatchEvent(spaceEvent);

                expect(arpeggio._playing).toBe(true);
                expect(arpeggio._playAll).toHaveBeenCalledTimes(1);
            });

            test("Space key ignores repeat events", () => {
                arpeggio.playButton.onclick = jest.fn();
                const repeatSpace = new KeyboardEvent("keydown", {
                    key: " ",
                    repeat: true,
                    bubbles: true,
                    cancelable: true
                });
                document.dispatchEvent(repeatSpace);
                expect(arpeggio.playButton.onclick).not.toHaveBeenCalled();
            });

            test("Shift+ArrowUp shifts octave up and plain ArrowUp is ignored", () => {
                arpeggio.addNode(1, 1);
                expect(arpeggio._blockMap).toContainEqual([1, 1]);

                // Plain ArrowUp should NOT shift octave (kept free for cell navigation)
                const arrowUpEvent = new KeyboardEvent("keydown", {
                    key: "ArrowUp",
                    bubbles: true,
                    cancelable: true
                });
                document.dispatchEvent(arrowUpEvent);
                expect(arpeggio._blockMap).toContainEqual([1, 1]);

                // Shift+ArrowUp shifts octave up
                const shiftArrowUpEvent = new KeyboardEvent("keydown", {
                    key: "ArrowUp",
                    shiftKey: true,
                    bubbles: true,
                    cancelable: true
                });
                document.dispatchEvent(shiftArrowUpEvent);
                expect(arpeggio._blockMap).toContainEqual([0, 1]);
            });

            test("Shift+ArrowDown shifts octave down and plain ArrowDown is ignored", () => {
                arpeggio.addNode(0, 1);
                expect(arpeggio._blockMap).toContainEqual([0, 1]);

                // Plain ArrowDown should NOT shift octave
                const arrowDownEvent = new KeyboardEvent("keydown", {
                    key: "ArrowDown",
                    bubbles: true,
                    cancelable: true
                });
                document.dispatchEvent(arrowDownEvent);
                expect(arpeggio._blockMap).toContainEqual([0, 1]);

                // Shift+ArrowDown shifts octave down
                const shiftArrowDownEvent = new KeyboardEvent("keydown", {
                    key: "ArrowDown",
                    shiftKey: true,
                    bubbles: true,
                    cancelable: true
                });
                document.dispatchEvent(shiftArrowDownEvent);
                expect(arpeggio._blockMap).toContainEqual([1, 1]);
            });

            test("keyCode fallbacks trigger octave shift and play toggle", () => {
                arpeggio.addNode(1, 1);
                arpeggio.playButton.onclick = jest.fn();

                // keyCode 38 (Up) with shiftKey
                const upEvent = {
                    keyCode: 38,
                    shiftKey: true,
                    preventDefault: jest.fn(),
                    stopPropagation: jest.fn()
                };
                arpeggio._keyHandler(upEvent);
                expect(arpeggio._blockMap).toContainEqual([0, 1]);
                expect(upEvent.preventDefault).toHaveBeenCalled();

                // keyCode 40 (Down) with shiftKey
                const downEvent = {
                    keyCode: 40,
                    shiftKey: true,
                    preventDefault: jest.fn(),
                    stopPropagation: jest.fn()
                };
                arpeggio._keyHandler(downEvent);
                expect(arpeggio._blockMap).toContainEqual([1, 1]);
                expect(downEvent.preventDefault).toHaveBeenCalled();

                // keyCode 32 (Space)
                const spaceEvent = {
                    keyCode: 32,
                    preventDefault: jest.fn(),
                    stopPropagation: jest.fn()
                };
                arpeggio._keyHandler(spaceEvent);
                expect(arpeggio.playButton.onclick).toHaveBeenCalled();
                expect(spaceEvent.preventDefault).toHaveBeenCalled();
            });

            test("keyboard shortcuts are ignored when widget is not focused", () => {
                global.window.widgetWindows.focused = {}; // different widget
                arpeggio.playButton.onclick = jest.fn();

                const spaceEvent = new KeyboardEvent("keydown", {
                    key: " ",
                    bubbles: true,
                    cancelable: true
                });
                document.dispatchEvent(spaceEvent);

                expect(arpeggio.playButton.onclick).not.toHaveBeenCalled();
            });

            test("keyboard shortcuts are ignored when an active block is present", () => {
                activityMock.blocks = { activeBlock: "block1" };
                arpeggio.playButton.onclick = jest.fn();

                const spaceEvent = new KeyboardEvent("keydown", {
                    key: " ",
                    bubbles: true,
                    cancelable: true
                });
                document.dispatchEvent(spaceEvent);

                expect(arpeggio.playButton.onclick).not.toHaveBeenCalled();
            });

            test("keyboard shortcuts are ignored when typing in input, textarea, button, or select", () => {
                arpeggio.playButton.onclick = jest.fn();

                const elements = [
                    document.createElement("input"),
                    document.createElement("textarea"),
                    document.createElement("button"),
                    document.createElement("select")
                ];

                for (const el of elements) {
                    document.body.appendChild(el);
                    el.focus();

                    const spaceEvent = new KeyboardEvent("keydown", {
                        key: " ",
                        bubbles: true,
                        cancelable: true
                    });
                    document.dispatchEvent(spaceEvent);

                    expect(arpeggio.playButton.onclick).not.toHaveBeenCalled();
                    document.body.removeChild(el);
                }
            });

            test("spacebar fallback runs without throwing when playButton is null", () => {
                arpeggio.playButton = null;
                const spaceEvent = new KeyboardEvent("keydown", {
                    key: " ",
                    bubbles: true,
                    cancelable: true
                });

                expect(() => {
                    document.dispatchEvent(spaceEvent);
                }).not.toThrow();

                expect(arpeggio._playing).toBe(true);

                // _clear() should also gracefully handle null playButton while playing
                expect(() => {
                    arpeggio._clear();
                }).not.toThrow();
                expect(arpeggio._playing).toBe(false);

                // Space again to toggle on then off
                document.dispatchEvent(spaceEvent);
                expect(arpeggio._playing).toBe(true);
                document.dispatchEvent(spaceEvent);
                expect(arpeggio._playing).toBe(false);
            });

            test("widgetWindow.onclose removes the keydown listener", () => {
                const registeredHandler = arpeggio._keyHandler;
                expect(typeof registeredHandler).toBe("function");

                const removeSpy = jest.spyOn(document, "removeEventListener");
                arpeggio.playButton.onclick = jest.fn();

                mockWidgetWindow.onclose();

                expect(removeSpy).toHaveBeenCalledWith("keydown", registeredHandler, true);
                expect(arpeggio._keyHandler).toBeNull();

                const spaceEvent = new KeyboardEvent("keydown", {
                    key: " ",
                    bubbles: true,
                    cancelable: true
                });
                document.dispatchEvent(spaceEvent);
                expect(arpeggio.playButton.onclick).not.toHaveBeenCalled();

                removeSpy.mockRestore();
            });
        });
    });
});
