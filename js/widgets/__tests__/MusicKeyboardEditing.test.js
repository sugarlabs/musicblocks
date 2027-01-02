/**
 * MusicBlocks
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

const MusicKeyboardEditing = require("../MusicKeyboardEditing.js");

global.platformColor = { exitWheelcolors: ["#808080"], pitchWheelcolors: ["#cccccc"] };
global.slicePath = () => ({
    DonutSlice: "donut",
    DonutSliceCustomization: () => ({})
});
const makeNavItem = () => ({
    navItem: { show: jest.fn(), hide: jest.fn() },
    navigateFunction: null
});
global.wheelnav = class {
    constructor(id, raphael) {
        this.id = id;
        this.raphael = raphael;
        this.navItems = [makeNavItem(), makeNavItem()];
        this.selectedNavItemIndex = null;
        this.keynavigateEnabled = false;
        this.keynavigateAtCreate = null;
    }

    createWheel(titles) {
        this.keynavigateAtCreate = this.keynavigateEnabled;
        this.navItems = titles.map(() => makeNavItem());
        return this;
    }

    navigateWheel(index) {
        this.selectedNavItemIndex = index;
        if (this.navItems[index] && this.navItems[index].navigateFunction) {
            this.navItems[index].navigateFunction();
        }
    }

    removeWheel() {}
};
global.convertFromSolfege = name => name;

const EDITING_METHODS = [
    "_createExitWheel",
    "_configureExitWheel",
    "_createpiesubmenu",
    "_updateDuration",
    "_addNotes",
    "_deleteNotes",
    "_divideNotes",
    "_createAddRowPieSubmenu",
    "_addNotesBlockBetween",
    "_sortLayout",
    "_syncLayouts",
    "_removePitchBlock",
    "_createColumnPieSubmenu"
];

const makeKeyboard = (deps = {}) => {
    const keyboard = { _createTable: jest.fn() };
    MusicKeyboardEditing.install.call(keyboard, {
        FAKEBLOCKNUMBER: 100000,
        beginnerMode: false,
        resolveSynthNoteName: jest.fn(),
        fillChromaticGaps: jest.fn(list => list),
        ...deps
    });
    return keyboard;
};

describe("MusicKeyboardEditing", () => {
    afterEach(() => {
        MusicKeyboardEditing._wheelMenuOwner = null;
        delete window.configureExitWheel;
        delete global.docById;
    });

    test("install adds the editing methods to the keyboard", () => {
        const keyboard = makeKeyboard();

        for (const name of EDITING_METHODS) {
            expect(typeof keyboard[name]).toBe("function");
        }
    });

    test("each keyboard gets its own methods", () => {
        const first = makeKeyboard();
        const second = makeKeyboard();

        expect(first._divideNotes).not.toBe(second._divideNotes);
    });

    describe("duration submenu", () => {
        test("supports keyboard selection of a duration", () => {
            const keyboard = makeKeyboard();
            keyboard._claimWheelMenu = jest.fn();
            keyboard._mkbEl = () => ({ getBoundingClientRect: () => ({ x: 10, y: 20 }) });
            keyboard.activity = {
                canvas: { width: 600, height: 400 },
                getStageScale: () => 1
            };
            keyboard._updateDuration = jest.fn();
            global.docById = id => document.getElementById(id);

            const wheelDiv = document.createElement("div");
            wheelDiv.id = "wheelDivptm";
            const title = document.createElement("div");
            title.id = "wheelnav-wheelDivptm-title-3";
            title.appendChild(document.createElement("span"));
            document.body.append(wheelDiv, title);

            keyboard._createpiesubmenu("cells-0", "250");

            expect(keyboard._durationWheel.keynavigateAtCreate).toBe(true);
            expect(keyboard._menuWheel.keynavigateAtCreate).toBe(false);
            expect(keyboard._durationWheel.navItems).toHaveLength(8);

            keyboard._durationWheel.navigateWheel(1);
            expect(keyboard._updateDuration).toHaveBeenCalledWith("250", ["1", "4"]);
        });

        test("removes the previous duration wheel before rebuilding the menu", () => {
            const keyboard = makeKeyboard();
            keyboard._mkbEl = () => ({ getBoundingClientRect: () => ({ x: 10, y: 20 }) });
            keyboard.activity = {
                canvas: { width: 600, height: 400 },
                getStageScale: () => 1
            };
            keyboard._updateDuration = jest.fn();
            global.docById = id => document.getElementById(id);

            const wheelDiv = document.createElement("div");
            wheelDiv.id = "wheelDivptm";
            const title = document.createElement("div");
            title.id = "wheelnav-wheelDivptm-title-3";
            title.appendChild(document.createElement("span"));
            document.body.append(wheelDiv, title);

            keyboard._createpiesubmenu("cells-0", "250");
            const firstDurationWheel = keyboard._durationWheel;
            const removeWheel = jest.spyOn(firstDurationWheel, "removeWheel");

            keyboard._createpiesubmenu("cells-1", "500");

            expect(removeWheel).toHaveBeenCalledTimes(1);
            expect(keyboard._durationWheel).not.toBe(firstDurationWheel);
            expect(keyboard._durationWheel.keynavigateAtCreate).toBe(true);
        });
    });

    describe("exit wheel", () => {
        test("builds a donut wheel on the given canvas", () => {
            const { _createExitWheel } = makeKeyboard();
            const raphael = {};

            // Called detached: the arrow method must not depend on its receiver.
            const wheel = _createExitWheel(raphael, 0.3);

            expect(wheel).toBeInstanceOf(wheelnav);
            expect(wheel.id).toBe("_exitWheel");
            expect(wheel.raphael).toBe(raphael);
            expect(wheel.colors).toBe(platformColor.exitWheelcolors);
            expect(wheel.slicePathFunction).toBe("donut");
            expect(wheel.slicePathCustom.minRadiusPercent).toBe(0);
            expect(wheel.slicePathCustom.maxRadiusPercent).toBe(0.3);
            expect(wheel.sliceSelectedPathCustom).toBe(wheel.slicePathCustom);
            expect(wheel.sliceInitPathCustom).toBe(wheel.slicePathCustom);
            expect(wheel.clickModeRotate).toBe(false);
            expect(wheel.selectedNavItemIndex).toBeNull();
        });

        test("hands the wheel to window.configureExitWheel when it exists", () => {
            const { _configureExitWheel } = makeKeyboard();
            const wheel = {};

            expect(() => _configureExitWheel(wheel)).not.toThrow();

            window.configureExitWheel = jest.fn();
            _configureExitWheel(wheel);
            expect(window.configureExitWheel).toHaveBeenCalledWith(wheel);
        });
    });

    describe("dependencies from the constructor", () => {
        // A quarter note split in four is a 1/16 note: allowed in advanced
        // mode, below the 1/8 floor in beginner mode.
        const quarterNote = () => [{ startTime: 0, duration: 0.25, noteOctave: 4 }];

        test("beginnerMode keeps notes from being split below an eighth", () => {
            const keyboard = makeKeyboard({ beginnerMode: true });
            keyboard._notesPlayed = quarterNote();

            keyboard._divideNotes("0", 4);

            expect(keyboard._notesPlayed).toEqual(quarterNote());
            expect(keyboard._createTable).toHaveBeenCalled();
        });

        test("advanced mode splits the note evenly", () => {
            const keyboard = makeKeyboard({ beginnerMode: false });
            keyboard._notesPlayed = quarterNote();

            keyboard._divideNotes("0", 4);

            expect(keyboard._notesPlayed.map(note => [note.startTime, note.duration])).toEqual([
                [0, 0.0625],
                [62, 0.0625],
                [124, 0.0625],
                [186, 0.0625]
            ]);
        });

        test("each keyboard keeps the beginnerMode it was made with", () => {
            const beginner = makeKeyboard({ beginnerMode: true });
            const advanced = makeKeyboard({ beginnerMode: false });
            beginner._notesPlayed = quarterNote();
            advanced._notesPlayed = quarterNote();

            beginner._divideNotes("0", 4);
            advanced._divideNotes("0", 4);

            expect(beginner._notesPlayed).toHaveLength(1);
            expect(advanced._notesPlayed).toHaveLength(4);
        });

        test("_syncLayouts rebuilds the padding from the real rows only", () => {
            const fillChromaticGaps = jest.fn(list => [
                ...list,
                { noteName: "D", noteOctave: 4, blockNumber: 51 }
            ]);
            const keyboard = makeKeyboard({ FAKEBLOCKNUMBER: 50, fillChromaticGaps });
            keyboard.layout = [
                { noteName: "C", noteOctave: 4, blockNumber: 7 },
                { noteName: "hertz", noteOctave: 440, blockNumber: 8 },
                { noteName: "E", noteOctave: 4, blockNumber: 60 }
            ];

            keyboard._syncLayouts();

            // Block 60 is at or above FAKEBLOCKNUMBER (50), so it's an old padding
            // row: it isn't fed back into the gap-fill, and hertz rows never are.
            expect(fillChromaticGaps).toHaveBeenCalledWith([
                { noteName: "C", noteOctave: 4, blockNumber: 7 }
            ]);
            expect(keyboard.layout.map(note => [note.noteName, note.blockNumber])).toEqual([
                ["C", 7],
                ["D", 51],
                ["hertz", 8]
            ]);
        });
    });

    test("keeps inserted sixteenth notes and the following column editable", () => {
        const keyboard = makeKeyboard();
        keyboard._mkbEl = () => ({ getAttribute: () => "0.0625" });
        keyboard._notesPlayed = [
            { startTime: 1000, duration: 0.0625, noteOctave: "C4" },
            { startTime: 1125, duration: 0.125, noteOctave: "D4" }
        ];

        keyboard._addNotes("cells-0", "1000", 3);

        for (const note of keyboard._notesPlayed.slice(1)) {
            keyboard._updateDuration(String(note.startTime), [1, 4]);
            expect(note.duration).toBe(0.25);
        }
        expect(keyboard._notesPlayed[0].duration).toBe(0.0625);
        expect(keyboard._notesPlayed.map(note => note.startTime)).toEqual([
            1000, 1063, 1125, 1188, 1313
        ]);
    });

    describe("dividing recorded notes", () => {
        test("keeps later columns editable after repeated division", () => {
            const keyboard = makeKeyboard();
            keyboard._notesPlayed = [
                { startTime: 1000, duration: 0.375, noteOctave: "C4" },
                { startTime: 1100, duration: 0.125, noteOctave: "D4" },
                { startTime: 2000, duration: 0.125, noteOctave: "E4" }
            ];

            keyboard._divideNotes("1000", 2);
            keyboard._divideNotes("1000", 2);

            const laterNotes = keyboard._notesPlayed.filter(note => note.startTime > 1100);
            for (const note of laterNotes) {
                keyboard._updateDuration(String(note.startTime), [1, 4]);
                expect(note.duration).toBe(0.25);
            }
            expect(laterNotes.map(note => note.startTime)).toEqual([1188, 1376, 2276]);
            expect(keyboard._notesPlayed.every(note => Number.isInteger(note.startTime))).toBe(
                true
            );
        });

        test.each([
            [true, 0.25, 0.125, [1000, 1125, 1250]],
            [false, 0.125, 0.0625, [1000, 1062, 1125]]
        ])(
            "accepts the minimum note duration in beginner mode %s",
            (beginnerMode, duration, minimumDuration, starts) => {
                const keyboard = makeKeyboard({ beginnerMode });
                keyboard._notesPlayed = [
                    { startTime: 1000, duration, noteOctave: "C4" },
                    { startTime: 1050, duration: 0.25, noteOctave: "D4" }
                ];

                keyboard._divideNotes("1000", 2);

                expect(keyboard._notesPlayed.map(note => note.startTime)).toEqual(starts);
                expect(keyboard._notesPlayed.slice(0, 2).map(note => note.duration)).toEqual([
                    minimumDuration,
                    minimumDuration
                ]);
            }
        );

        test("leaves an empty recording empty", () => {
            const keyboard = makeKeyboard();
            keyboard._notesPlayed = [];

            keyboard._divideNotes("1000", 2);

            expect(keyboard._notesPlayed).toEqual([]);
            expect(keyboard._createTable).toHaveBeenCalled();
        });

        test("divides the last column without moving its subdivisions", () => {
            const keyboard = makeKeyboard();
            keyboard._notesPlayed = [{ startTime: 1000, duration: 0.375, noteOctave: "C4" }];

            keyboard._divideNotes("1000", 2);

            expect(keyboard._notesPlayed.map(note => [note.startTime, note.duration])).toEqual([
                [1000, 0.1875],
                [1187, 0.1875]
            ]);
            expect(keyboard._notesPlayed.every(note => Number.isFinite(note.startTime))).toBe(true);
        });

        test("keeps subdivisions before the next column after a duration edit", () => {
            const keyboard = makeKeyboard();
            keyboard._notesPlayed = [
                { startTime: 1000, duration: 0.125, noteOctave: "C4" },
                { startTime: 1234, duration: 0.125, noteOctave: "D4" }
            ];

            keyboard._updateDuration("1000", [1, 1]);
            keyboard._divideNotes("1000", 2);

            expect(
                keyboard._notesPlayed
                    .sort((a, b) => a.startTime - b.startTime)
                    .map(note => [note.noteOctave, note.duration])
            ).toEqual([
                ["C4", 0.5],
                ["C4", 0.5],
                ["D4", 0.125]
            ]);
        });

        test("keeps chords together and preserves the spacing of later columns", () => {
            const keyboard = makeKeyboard();
            keyboard._notesPlayed = [
                { startTime: 1000, duration: 1, noteOctave: "C4", voice: "piano" },
                { startTime: 1000, duration: 1, noteOctave: "E4", voice: "violin" },
                { startTime: 1100, duration: 0.25, noteOctave: "D4" },
                { startTime: 1100, duration: 0.25, noteOctave: "F4" },
                { startTime: 1300, duration: 0.125, noteOctave: "R" }
            ];

            keyboard._divideNotes("1000", 2);

            const notes = keyboard._notesPlayed.sort((a, b) => a.startTime - b.startTime);
            expect(notes.map(note => note.noteOctave)).toEqual([
                "C4",
                "E4",
                "C4",
                "E4",
                "D4",
                "F4",
                "R"
            ]);
            expect(notes[0].startTime).toBe(notes[1].startTime);
            expect(notes[2].startTime).toBe(notes[3].startTime);
            expect(notes[4].startTime).toBe(notes[5].startTime);
            expect(notes[6].startTime - notes[4].startTime).toBe(200);
            expect(notes.slice(0, 4).map(note => note.voice)).toEqual([
                "piano",
                "violin",
                "piano",
                "violin"
            ]);
        });

        test.each([0.125, 0.25])(
            "does not move later notes when a %s note cannot be divided",
            duration => {
                const keyboard = makeKeyboard({ beginnerMode: true });
                const notes = [
                    { startTime: 1000, duration, noteOctave: "C4" },
                    { startTime: 1050, duration: 0.25, noteOctave: "D4" }
                ];
                keyboard._notesPlayed = notes.map(note => ({ ...note }));

                keyboard._divideNotes("1000", 4);

                expect(keyboard._notesPlayed).toEqual(notes);
            }
        );

        test("leaves later timestamps alone when the subdivisions already fit", () => {
            const keyboard = makeKeyboard();
            keyboard._notesPlayed = [
                { startTime: 1000, duration: 0.25, noteOctave: "C4" },
                { startTime: 2000, duration: 0.125, noteOctave: "D4" }
            ];

            keyboard._divideNotes("1000", 2);

            expect(keyboard._notesPlayed.find(note => note.noteOctave === "D4").startTime).toBe(
                2000
            );
        });

        test("dividing by one leaves the recording unchanged", () => {
            const keyboard = makeKeyboard();
            const notes = [
                { startTime: 1000, duration: 1, noteOctave: "C4" },
                { startTime: 1100, duration: 0.25, noteOctave: "D4" }
            ];
            keyboard._notesPlayed = notes.map(note => ({ ...note }));

            keyboard._divideNotes("1000", 1);

            expect(keyboard._notesPlayed).toEqual(notes);
        });
    });

    describe("_sortLayout and _syncLayouts SPN octave-crossing", () => {
        test("sorts and syncs B#4 above B4 and Cb4 below C4 when convertFromSolfegeWithOctave is loaded", () => {
            const origConvert = global.convertFromSolfege;
            const origConvertWithOctave = global.convertFromSolfegeWithOctave;
            const origNoteToFrequency = global.noteToFrequency;
            const mu = require("../../utils/musicutils.js");
            global.convertFromSolfege = mu.convertFromSolfege;
            global.convertFromSolfegeWithOctave = mu.convertFromSolfegeWithOctave;
            global.noteToFrequency = mu.noteToFrequency;
            try {
                const fillChromaticGaps = jest.fn(list => list.map(item => ({ ...item })));
                const keyboard = makeKeyboard({ fillChromaticGaps });
                keyboard._createKeyboard = jest.fn();
                keyboard.keyboardShown = false;
                keyboard.noteNames = [];
                keyboard.octaves = [];
                keyboard.instruments = [];
                keyboard._rowBlocks = [];
                keyboard._notesPlayed = [];
                keyboard.activity = {
                    turtles: { ithTurtle: () => ({ singer: { keySignature: "C major" } }) },
                    blocks: { blockList: {} }
                };
                keyboard.layout = [
                    { noteName: "B#", noteOctave: 4, blockNumber: 10, voice: "piano" },
                    { noteName: "B", noteOctave: 4, blockNumber: 11, voice: "piano" },
                    { noteName: "Cb", noteOctave: 4, blockNumber: 12, voice: "piano" }
                ];

                keyboard._sortLayout();

                expect(keyboard.layout.map(n => n.noteName)).toEqual(["Cb", "B", "B#"]);
                expect(keyboard.displayLayout.map(n => n.noteName + n.noteOctave)).toEqual([
                    "B3",
                    "B4",
                    "C5"
                ]);
            } finally {
                global.convertFromSolfege = origConvert;
                global.convertFromSolfegeWithOctave = origConvertWithOctave;
                global.noteToFrequency = origNoteToFrequency;
            }
        });
    });
});
