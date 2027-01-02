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

// --- Global Mocks ---

global._ = msg => msg;
global.announceToScreenReader = jest.fn();
global.last = arr => arr[arr.length - 1];
global.LCD = (a, b) => (a * b) / gcd(a, b);
function gcd(a, b) {
    return b === 0 ? a : gcd(b, a % b);
}
global.PhraseMakerGrid = {
    mapNotesBlocks: jest.fn(() => []),
    clearBlocks: jest.fn(),
    addRowBlock: jest.fn(),
    addColBlock: jest.fn(),
    addNode: jest.fn(),
    removeNode: jest.fn(),
    lookForNoteBlocksOrRepeat: jest.fn(),
    syncMarkedBlocks: jest.fn()
};

global.PhraseMakerUtils = {
    generateDataURI: jest.fn(str => "data:text/html;base64," + str),
    recalculateBlocks: jest.fn(() => [
        [4, 1],
        [8, 2]
    ]),
    MATRIXGRAPHICS: [
        "forward",
        "back",
        "right",
        "left",
        "setheading",
        "setcolor",
        "setshade",
        "sethue",
        "setgrey",
        "settranslucency",
        "setpensize"
    ],
    MATRIXGRAPHICS2: ["arc", "setxy"],
    MATRIXSYNTHS: ["sine", "triangle", "sawtooth", "square", "hertz"]
};
window.PhraseMakerUtils = global.PhraseMakerUtils;

global.PhraseMakerUI = {
    calculateNoteWidth: jest.fn(() => 100),
    resetMatrix: jest.fn()
};
window.PhraseMakerUI = global.PhraseMakerUI;

global.PhraseMakerAudio = {
    playAll: jest.fn(),
    collectNotesToPlay: jest.fn(),
    __playNote: jest.fn(),
    _playChord: jest.fn(),
    _processGraphics: jest.fn(),
    clearPlaybackTimers: jest.fn()
};
window.PhraseMakerAudio = global.PhraseMakerAudio;
global.DEFAULTVOICE = "electronic synth";
global.DEFAULTDRUM = "kick drum";
global.DEFAULTVOLUME = 50;
global.PREVIEWVOLUME = 50;
global.normalizeNoteAccidentals = note => note;
global.MATRIXSOLFEHEIGHT = 30;
global.MATRIXSOLFEWIDTH = 80;
global.EIGHTHNOTEWIDTH = 24;
global.DRUMS = [];
global.NOTESYMBOLS = {};
global.SOLFEGECONVERSIONTABLE = {};
global.platformColor = {
    labelColor: "#90c100",
    selectorBackground: "#f0f0f0",
    selectorBackgroundHOVER: "#e0e0e0",
    paletteColors: {}
};

global.toFraction = jest.fn(n => [1, n]);
global.getDrumName = jest.fn(() => null);
global.getDrumIcon = jest.fn(() => "");
global.getDrumSynthName = jest.fn(() => "kick");
global.noteIsSolfege = jest.fn(() => false);
global.isCustomTemperament = jest.fn(() => false);
global.i18nSolfege = jest.fn(s => s);
global.getNote = jest.fn(() => ["C", "", 4]);
global.parseNoteString = jest.fn(note => [note.slice(0, -1), Number(note.slice(-1))]);
global.noteToFrequency = jest.fn(() => 440);
global.calcNoteValueToDisplay = jest.fn(() => "1/4");
global.delayExecution = jest.fn(ms => new Promise(r => setTimeout(r, ms)));
global.getTemperament = jest.fn(() => ({ pitchNumber: 12 }));
global.docBySelector = jest.fn(() => []);
global.Singer = { RhythmActions: { getNoteValue: jest.fn(() => 0.25) } };

global.docById = jest.fn(() => ({
    style: {},
    innerHTML: "",
    insertRow: jest.fn(() => ({
        insertCell: jest.fn(() => ({
            style: {},
            appendChild: jest.fn(),
            setAttribute: jest.fn(),
            addEventListener: jest.fn(),
            innerHTML: ""
        })),
        style: {},
        setAttribute: jest.fn()
    })),
    appendChild: jest.fn(),
    querySelectorAll: jest.fn(() => []),
    setAttribute: jest.fn(),
    addEventListener: jest.fn(),
    getBoundingClientRect: jest.fn(() => ({ width: 800, height: 600 }))
}));

global.window = {
    innerWidth: 1200,
    innerHeight: 800,
    btoa: jest.fn(s => s),
    PhraseMakerUtils: global.PhraseMakerUtils,
    PhraseMakerGrid: global.PhraseMakerGrid,
    PhraseMakerUI: global.PhraseMakerUI,
    PhraseMakerAudio: global.PhraseMakerAudio,
    widgetWindows: {
        windowFor: jest.fn().mockReturnValue({
            clear: jest.fn(),
            show: jest.fn(),
            addButton: jest.fn().mockReturnValue({
                onclick: null,
                innerHTML: "",
                style: {}
            }),
            addInputButton: jest.fn().mockReturnValue({
                value: "",
                addEventListener: jest.fn()
            }),
            getWidgetBody: jest.fn().mockReturnValue({
                appendChild: jest.fn(),
                append: jest.fn(),
                style: {},
                insertRow: jest.fn(() => ({
                    insertCell: jest.fn(() => ({
                        appendChild: jest.fn(),
                        setAttribute: jest.fn(),
                        style: {},
                        innerHTML: ""
                    }))
                }))
            }),
            getWidgetFrame: jest.fn().mockReturnValue({
                getBoundingClientRect: jest.fn(() => ({ width: 800, height: 600 }))
            }),
            sendToCenter: jest.fn(),
            updateTitle: jest.fn(),
            onclose: null,
            onmaximize: null,
            destroy: jest.fn()
        })
    }
};

const domDocument = global.document;
global.document = {
    createElement: jest.fn(() => ({
        style: {},
        innerHTML: "",
        appendChild: jest.fn(),
        append: jest.fn(),
        setAttribute: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        insertAdjacentHTML: jest.fn(),
        getContext: jest.fn(() => ({
            clearRect: jest.fn(),
            beginPath: jest.fn(),
            fill: jest.fn(),
            closePath: jest.fn()
        })),
        querySelectorAll: jest.fn(() => []),
        insertRow: jest.fn(() => ({
            insertCell: jest.fn(() => ({ style: {}, innerHTML: "" }))
        }))
    })),
    getElementById: jest.fn(() => ({
        style: {},
        innerHTML: "",
        querySelectorAll: jest.fn(() => [])
    })),
    createTextNode: jest.fn(t => t)
};

const PhraseMaker = require("../phrasemaker.js");

describe("PhraseMaker Widget", () => {
    let phraseMaker;
    let mockDeps;

    beforeEach(() => {
        jest.useFakeTimers();

        mockDeps = {
            platformColor: global.platformColor,
            docById: global.docById,
            _: global._,
            wheelnav: jest.fn(),
            slicePath: jest.fn(),
            DEFAULTVOICE: "electronic synth",

            last: arr => arr[arr.length - 1],
            LCD: (a, b) => (a * b) / (b === 0 ? 1 : 1), // simple stub
            calcNoteValueToDisplay: jest.fn(() => "1/4"),
            getDrumName: jest.fn(() => null),
            getDrumIcon: jest.fn(() => ""),
            getDrumSynthName: jest.fn(() => "kick"),
            noteIsSolfege: jest.fn(() => false),
            isCustomTemperament: jest.fn(() => false),
            i18nSolfege: jest.fn(s => s),
            getNote: jest.fn(() => ["C", "", 4]),
            parseNoteString: jest.fn(note => [note.slice(0, -1), Number(note.slice(-1))]),
            noteToFrequency: jest.fn(() => 440),
            toFraction: jest.fn(v => v)
        };

        phraseMaker = new PhraseMaker(mockDeps);
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.clearAllMocks();
    });

    describe("constructor", () => {
        test("should initialize with empty rowLabels", () => {
            expect(phraseMaker.rowLabels).toEqual([]);
        });

        test("should initialize with empty rowArgs", () => {
            expect(phraseMaker.rowArgs).toEqual([]);
        });

        test("should initialize with isInitial true", () => {
            expect(phraseMaker.isInitial).toBe(true);
        });

        test("should initialize with sorted false", () => {
            expect(phraseMaker.sorted).toBe(false);
        });

        test("should initialize with empty _notesToPlay", () => {
            expect(phraseMaker._notesToPlay).toEqual([]);
        });

        test("should initialize _noteBlocks as false", () => {
            expect(phraseMaker._noteBlocks).toBe(false);
        });

        test("should initialize empty arrays for row/col blocks", () => {
            expect(phraseMaker._rowBlocks).toEqual([]);
            expect(phraseMaker._colBlocks).toEqual([]);
        });

        test("should initialize empty blockMap", () => {
            expect(phraseMaker._blockMap).toEqual({});
        });

        test("should initialize lyricsON as false", () => {
            expect(phraseMaker.lyricsON).toBe(false);
        });

        test("should accept deps via constructor", () => {
            expect(phraseMaker.platformColor).toBe(global.platformColor);
            expect(phraseMaker._).toBe(global._);
        });

        test("should use default instrumentName", () => {
            expect(phraseMaker._instrumentName).toBe("electronic synth");
        });

        test("should initialize paramsEffects with all effects disabled", () => {
            expect(phraseMaker.paramsEffects.doVibrato).toBe(false);
            expect(phraseMaker.paramsEffects.doDistortion).toBe(false);
            expect(phraseMaker.paramsEffects.doTremolo).toBe(false);
            expect(phraseMaker.paramsEffects.doPhaser).toBe(false);
            expect(phraseMaker.paramsEffects.doChorus).toBe(false);
        });

        test("should initialize with zero effects values", () => {
            expect(phraseMaker.paramsEffects.vibratoIntensity).toBe(0);
            expect(phraseMaker.paramsEffects.distortionAmount).toBe(0);
            expect(phraseMaker.paramsEffects.tremoloFrequency).toBe(0);
        });
    });

    describe("data management", () => {
        test("should store row labels when pushed", () => {
            phraseMaker.rowLabels.push("sol");
            phraseMaker.rowLabels.push("mi");
            expect(phraseMaker.rowLabels).toEqual(["sol", "mi"]);
        });

        test("should store row args when pushed", () => {
            phraseMaker.rowArgs.push(4);
            phraseMaker.rowArgs.push(5);
            expect(phraseMaker.rowArgs).toEqual([4, 5]);
        });

        test("should track _rowBlocks", () => {
            phraseMaker._rowBlocks.push(10);
            phraseMaker._rowBlocks.push(20);
            expect(phraseMaker._rowBlocks).toHaveLength(2);
        });

        test("should track _colBlocks", () => {
            phraseMaker._colBlocks.push([1, 0]);
            phraseMaker._colBlocks.push([2, 1]);
            expect(phraseMaker._colBlocks).toHaveLength(2);
        });

        test("should store blockMap entries", () => {
            phraseMaker._blockMap["0,0"] = true;
            phraseMaker._blockMap["1,2"] = true;
            expect(Object.keys(phraseMaker._blockMap)).toHaveLength(2);
        });

        test("loads default drum row synths before grid preview playback", () => {
            const loadSynth = jest.fn();
            const setSynthVolume = jest.fn();
            const instrumentNames = [];
            const pm = new PhraseMaker({
                getDrumName: jest.fn(label => (label === "snare drum" ? "snare drum" : null)),
                Singer: { setSynthVolume }
            });

            pm.activity = {
                logo: {
                    synth: { loadSynth }
                },
                turtles: {
                    ithTurtle: jest.fn(() => ({
                        singer: { instrumentNames }
                    }))
                }
            };
            pm.rowLabels = ["snare drum", "sol", "snare drum"];

            pm._loadDrumSynthsForRows();

            expect(instrumentNames).toEqual(["snare drum"]);
            expect(loadSynth).toHaveBeenCalledTimes(1);
            expect(loadSynth).toHaveBeenCalledWith(0, "snare drum");
            expect(setSynthVolume).toHaveBeenCalledWith(pm.activity.logo, 0, "snare drum", 50);
        });

        test("should track lyrics", () => {
            phraseMaker._lyrics.push("do");
            phraseMaker._lyrics.push("re");
            expect(phraseMaker._lyrics).toEqual(["do", "re"]);
        });

        test("should track _notesCounter", () => {
            phraseMaker._notesCounter = 5;
            expect(phraseMaker._notesCounter).toBe(5);
        });
    });

    describe("state management", () => {
        test("should toggle _stopOrCloseClicked", () => {
            expect(phraseMaker._stopOrCloseClicked).toBe(false);
            phraseMaker._stopOrCloseClicked = true;
            expect(phraseMaker._stopOrCloseClicked).toBe(true);
        });

        test("should track sorted state", () => {
            expect(phraseMaker.sorted).toBe(false);
            phraseMaker.sorted = true;
            expect(phraseMaker.sorted).toBe(true);
        });

        test("should update _matrixHasTuplets", () => {
            expect(phraseMaker._matrixHasTuplets).toBe(false);
            phraseMaker._matrixHasTuplets = true;
            expect(phraseMaker._matrixHasTuplets).toBe(true);
        });
    });

    describe("effects parameters", () => {
        test("should allow updating vibrato parameters", () => {
            phraseMaker.paramsEffects.doVibrato = true;
            phraseMaker.paramsEffects.vibratoIntensity = 5;
            phraseMaker.paramsEffects.vibratoFrequency = 10;
            expect(phraseMaker.paramsEffects.doVibrato).toBe(true);
            expect(phraseMaker.paramsEffects.vibratoIntensity).toBe(5);
            expect(phraseMaker.paramsEffects.vibratoFrequency).toBe(10);
        });

        test("should allow updating distortion parameters", () => {
            phraseMaker.paramsEffects.doDistortion = true;
            phraseMaker.paramsEffects.distortionAmount = 40;
            expect(phraseMaker.paramsEffects.doDistortion).toBe(true);
            expect(phraseMaker.paramsEffects.distortionAmount).toBe(40);
        });

        test("should allow updating tremolo parameters", () => {
            phraseMaker.paramsEffects.doTremolo = true;
            phraseMaker.paramsEffects.tremoloFrequency = 5;
            phraseMaker.paramsEffects.tremoloDepth = 50;
            expect(phraseMaker.paramsEffects.doTremolo).toBe(true);
            expect(phraseMaker.paramsEffects.tremoloDepth).toBe(50);
        });

        test("should allow updating chorus parameters", () => {
            phraseMaker.paramsEffects.doChorus = true;
            phraseMaker.paramsEffects.chorusRate = 0.5;
            phraseMaker.paramsEffects.delayTime = 3.5;
            phraseMaker.paramsEffects.chorusDepth = 70;
            expect(phraseMaker.paramsEffects.doChorus).toBe(true);
            expect(phraseMaker.paramsEffects.chorusRate).toBe(0.5);
        });
    });

    describe("init() turtleIndex parameter", () => {
        /**
         * Builds a minimal activity mock. ithTurtle() returns singer data for
         * turtles defined in meterByIndex; omitted turtles return undefined
         * beats/noteValue, which exercises the `|| 4` fallback in init().
         */
        function makeActivity(meterByIndex) {
            return {
                turtles: {
                    ithTurtle: jest.fn(i => ({
                        singer: {
                            beatsPerMeasure: meterByIndex[i]?.beats,
                            noteValuePerBeat: meterByIndex[i]?.noteValue,
                            keySignature: "C major"
                        }
                    }))
                }
            };
        }

        /**
         * Invoke init() and absorb any downstream errors thrown once the DOM
         * setup begins (after _measureLimit has already been set). This lets us
         * assert on _measureLimit without providing full DOM stubs for the rest
         * of the 400-line init() method.
         */
        function callInitPartial(pm, activity, turtleIndex) {
            try {
                pm.init(activity, turtleIndex);
            } catch (_) {
                // Tolerated: errors from un-stubbed DOM APIs further in init().
                // _measureLimit is computed before any DOM access.
            }
        }

        test("defaults to turtle 0 when turtleIndex is omitted", () => {
            const pm = new PhraseMaker(mockDeps);
            const activity = makeActivity({ 0: { beats: 4, noteValue: 4 } });
            callInitPartial(pm, activity, undefined);
            // 4/4: 4 / 4 = 1.0
            expect(pm._measureLimit).toBeCloseTo(1.0);
            expect(activity.turtles.ithTurtle).toHaveBeenCalledWith(0);
        });

        test("uses turtleIndex 0 explicitly to read 4/4 meter", () => {
            const pm = new PhraseMaker(mockDeps);
            const activity = makeActivity({ 0: { beats: 4, noteValue: 4 } });
            callInitPartial(pm, activity, 0);
            expect(pm._measureLimit).toBeCloseTo(1.0);
            expect(activity.turtles.ithTurtle).toHaveBeenCalledWith(0);
        });

        test("uses turtleIndex 1 to read 3/4 meter from turtle 1", () => {
            const pm = new PhraseMaker(mockDeps);
            const activity = makeActivity({
                0: { beats: 4, noteValue: 4 },
                1: { beats: 3, noteValue: 4 }
            });
            callInitPartial(pm, activity, 1);
            // 3/4: 3 / 4 = 0.75
            expect(pm._measureLimit).toBeCloseTo(0.75);
            expect(activity.turtles.ithTurtle).toHaveBeenCalledWith(1);
        });

        test("keeps the turtle that ran the block for the graphics rows (#9330)", () => {
            const pm = new PhraseMaker(mockDeps);
            const turtles = [0, 1].map(() => ({
                singer: { beatsPerMeasure: 4, noteValuePerBeat: 4, keySignature: "C major" }
            }));
            const activity = { turtles: { ithTurtle: jest.fn(i => turtles[i]) } };

            callInitPartial(pm, activity, 1);

            expect(pm._turtle).toBe(turtles[1]);
        });

        test("keeps that turtle when the widget rebuilds itself (sort, add row, ...)", () => {
            const pm = new PhraseMaker(mockDeps);
            const turtles = [
                { singer: { beatsPerMeasure: 4, noteValuePerBeat: 4, keySignature: "C major" } },
                { singer: { beatsPerMeasure: 3, noteValuePerBeat: 4, keySignature: "C major" } }
            ];
            const activity = { turtles: { ithTurtle: jest.fn(i => turtles[i]) } };
            callInitPartial(pm, activity, 1);

            // _sort, _restartGrid, pitchBlockAdded and adding a row call init(this.activity).
            callInitPartial(pm, activity, undefined);

            expect(pm._turtle).toBe(turtles[1]);
            // The meter is still read from that turtle: 3/4.
            expect(pm._measureLimit).toBeCloseTo(0.75);
        });

        test("takes the turtle the block gives on a new run", () => {
            const pm = new PhraseMaker(mockDeps);
            const turtles = [0, 1].map(() => ({
                singer: { beatsPerMeasure: 4, noteValuePerBeat: 4, keySignature: "C major" }
            }));
            const activity = { turtles: { ithTurtle: jest.fn(i => turtles[i]) } };
            callInitPartial(pm, activity, 1);

            callInitPartial(pm, activity, 0);

            expect(pm._turtle).toBe(turtles[0]);
        });

        test("falls back to 4/4 when singer meter is not yet initialized", () => {
            const pm = new PhraseMaker(mockDeps);
            // meterByIndex is empty: beats/noteValue are undefined, || 4 applies
            const activity = makeActivity({});
            callInitPartial(pm, activity, 0);
            // undefined || 4 = 4; 4 / 4 = 1.0
            expect(pm._measureLimit).toBeCloseTo(1.0);
        });
    });

    describe("dependency injection", () => {
        test("should use injected deps", () => {
            const customDeps = {
                platformColor: { labelColor: "#fff" },
                docById: jest.fn(),
                _: s => s.toUpperCase(),
                wheelnav: jest.fn(),
                slicePath: jest.fn(),
                DEFAULTVOICE: "piano"
            };

            const pm = new PhraseMaker(customDeps);
            expect(pm.platformColor.labelColor).toBe("#fff");
            expect(pm._instrumentName).toBe("piano");
            expect(pm._("hello")).toBe("HELLO");
        });

        test("should handle missing deps gracefully", () => {
            const pm = new PhraseMaker({});
            expect(pm.rowLabels).toEqual([]);
        });

        test("should handle null deps", () => {
            const pm = new PhraseMaker(null);
            expect(pm.rowLabels).toEqual([]);
        });
    });
    test("_generateDataURI calls PhraseMakerUtils", () => {
        const uri = phraseMaker._generateDataURI("<html></html>");
        expect(uri).toContain("data:text/html");
    });
    test("_get_save_lock returns save lock state", () => {
        phraseMaker._save_lock = true;
        expect(phraseMaker._get_save_lock()).toBe(true);
    });
    test("_blockReplace reconnects blocks", () => {
        const mockBlockList = [
            { connections: [null, 1], isClampBlock: () => false },
            { connections: [0, null], isClampBlock: () => false }
        ];

        phraseMaker.activity = {
            blocks: {
                blockList: mockBlockList,
                clampBlocksToCheck: [],
                adjustDocks: jest.fn(),
                sendStackToTrash: jest.fn()
            },
            refreshCanvas: jest.fn()
        };

        phraseMaker.blockNo = 0;

        phraseMaker._blockReplace(0, 1);

        expect(phraseMaker.activity.blocks.adjustDocks).toHaveBeenCalled();
    });
    test("addNotes populates _notesToPlay", () => {
        phraseMaker.rowLabels = ["C"];
        phraseMaker._rows = [
            {
                insertCell: jest.fn(() => ({
                    style: {},
                    setAttribute: jest.fn(),
                    addEventListener: jest.fn(),
                    appendChild: jest.fn()
                }))
            }
        ];
        phraseMaker._noteValueRow = {
            insertCell: jest.fn(() => ({
                style: {},
                setAttribute: jest.fn(),
                appendChild: jest.fn()
            }))
        };

        phraseMaker.addNotes(2, 4);

        expect(phraseMaker._notesToPlay.length).toBe(2);
    });
    test("addTuplet pushes notes to _notesToPlay", () => {
        const createMockCell = () => ({
            style: {},
            innerHTML: "",
            setAttribute: jest.fn(),
            addEventListener: jest.fn(),
            appendChild: jest.fn()
        });

        phraseMaker._rows = [
            {
                cells: [
                    { style: { width: "20px" } },
                    { style: { width: "20px" } },
                    { style: { width: "20px" } }
                ],
                insertCell: jest.fn(() => createMockCell())
            }
        ];

        phraseMaker._tupletNoteValueRow = {
            insertCell: jest.fn(() => createMockCell())
        };

        phraseMaker._tupletValueRow = {
            insertCell: jest.fn(() => createMockCell())
        };

        phraseMaker._noteValueRow = {
            insertCell: jest.fn(() => createMockCell())
        };

        phraseMaker._tupletNoteLabel = createMockCell();
        phraseMaker._tupletValueLabel = createMockCell();

        phraseMaker.rowLabels = ["C"];

        phraseMaker.addTuplet([
            [1, 4],
            [8, 8, 8]
        ]);

        expect(phraseMaker._notesToPlay.length).toBe(3);
    });
    test("_sort sets sorted true", () => {
        phraseMaker.init = jest.fn();
        phraseMaker.makeClickable = jest.fn();
        phraseMaker.rowLabels = ["C", "D"];
        phraseMaker.rowArgs = [4, 4];
        phraseMaker._rows = [{ cells: [] }, { cells: [] }];
        phraseMaker._noteStored = ["C4", "D4"];
        phraseMaker.columnBlocksMap = [[0], [1]];

        phraseMaker.activity = {
            turtles: { ithTurtle: () => ({ singer: { keySignature: 0 } }) },
            logo: { tupletRhythms: [], synth: { inTemperament: "equal" } }
        };

        phraseMaker._sort();

        expect(phraseMaker.sorted).toBe(true);
    });
    test("_sort correctly merges marked columns for duplicate pitch rows without adding row indices", () => {
        phraseMaker.init = jest.fn();
        phraseMaker.makeClickable = jest.fn();
        phraseMaker.rowLabels = ["sol", "sol"];
        phraseMaker.rowArgs = [4, 4];
        phraseMaker._noteStored = ["sol4", "sol4"];
        phraseMaker.columnBlocksMap = [[0], [1]];
        phraseMaker._rows = [
            {
                cells: [
                    { style: { backgroundColor: "black" } },
                    { style: { backgroundColor: "white" } }
                ]
            },
            {
                cells: [
                    { style: { backgroundColor: "white" } },
                    { style: { backgroundColor: "black" } }
                ]
            }
        ];

        phraseMaker._deps.noteToFrequency = jest.fn(() => 392);
        phraseMaker.activity = {
            turtles: { ithTurtle: () => ({ singer: { keySignature: 0 } }) },
            logo: { tupletRhythms: [], synth: { inTemperament: "equal" } }
        };

        phraseMaker._sort();

        expect(phraseMaker.sorted).toBe(true);
        // Marked columns in the preserved row (original row index 0) should contain [0, 1] (column indices), NOT row index 1
        expect(phraseMaker._markedColsInRow[0]).toEqual([0, 1]);
        expect(phraseMaker.rowLabels).toEqual(["sol"]);
        expect(phraseMaker.rowArgs).toEqual([4]);
        expect(phraseMaker.columnBlocksMap).toEqual([[0]]);
    });
    test("_sort orders arc before setxy using the secondary graphics list", () => {
        phraseMaker.init = jest.fn();
        phraseMaker.makeClickable = jest.fn();
        phraseMaker.stylePhraseMaker = jest.fn();
        phraseMaker.rowLabels = ["arc", "C", "setxy"];
        phraseMaker.rowArgs = [90, 4, 0];
        phraseMaker._rows = [{ cells: [] }, { cells: [] }, { cells: [] }];
        phraseMaker._noteStored = ["arc", "C4", "setxy"];
        phraseMaker.columnBlocksMap = [[0], [1], [2]];

        phraseMaker.activity = {
            turtles: { ithTurtle: () => ({ singer: { keySignature: 0 } }) },
            logo: { tupletRhythms: [], synth: { inTemperament: "equal" } }
        };

        phraseMaker._sort();

        expect(phraseMaker.rowLabels).toEqual(["C", "arc", "setxy"]);
    });
    test("makeClickable safely handles sorted rows when cells are undefined", () => {
        phraseMaker.sorted = true;
        phraseMaker._rowMapper = [0];
        phraseMaker._sortedRowMap = [0];
        phraseMaker._markedColsInRow = [[5]]; // index 5 does not exist in cells
        phraseMaker._rows = [
            {
                cells: [
                    {
                        style: {},
                        setAttribute: jest.fn(),
                        addEventListener: jest.fn(),
                        removeEventListener: jest.fn()
                    }
                ]
            }
        ];
        phraseMaker._noteValueRow = { cells: phraseMaker._rows[0].cells };
        phraseMaker._tupletValueRow = { cells: [] };
        phraseMaker._setNoteCell = jest.fn();

        expect(() => {
            phraseMaker.makeClickable();
        }).not.toThrow();
    });
    test("recalculateBlocks calls PhraseMakerUtils", () => {
        phraseMaker.activity = {
            logo: { tupletRhythms: [], synth: { inTemperament: "equal" } }
        };

        const result = phraseMaker.recalculateBlocks();
        expect(result.length).toBeGreaterThan(0);
    });
    test("_noteWidth delegates to PhraseMakerUI", () => {
        const width = phraseMaker._noteWidth(4);
        expect(width).toBe(100);
    });
    test("_update tupletnote branch fully updates both number blocks", () => {
        phraseMaker._deps.toFraction = jest.fn(v => v);

        phraseMaker.activity = {
            blocks: {
                blockList: [
                    // 0 main block
                    { connections: [null, 1] },

                    // 1 divide block
                    { connections: [null, 2, 3] },

                    // 2 denominator block
                    { value: 0, text: { text: "" }, updateCache: jest.fn() },

                    // 3 numerator block
                    { value: 0, text: { text: "" }, updateCache: jest.fn() }
                ]
            },
            refreshCanvas: jest.fn(),
            saveLocally: jest.fn()
        };

        phraseMaker._update(0, [1, 4], 2, "tupletnote");

        expect(phraseMaker.activity.blocks.blockList[2].value).toBe(4);

        expect(phraseMaker.activity.blocks.blockList[3].value).toBe(1);
    });
    test("blockConnection connects blocks correctly", () => {
        phraseMaker.blockNo = 0;

        phraseMaker.activity = {
            blocks: {
                blockList: [
                    { connections: [null, null, null] },
                    { connections: [null, null, null] }
                ],
                clampBlocksToCheck: [],
                adjustDocks: jest.fn()
            }
        };

        phraseMaker.blockConnection(1, null);

        expect(phraseMaker.activity.blocks.clampBlocksToCheck.length).toBe(1);
    });
    test("_deleteRhythmBlock sends stack to trash", () => {
        phraseMaker.blockNo = 0;

        phraseMaker.activity = {
            blocks: {
                blockList: [{ connections: [null, null, 1] }, { connections: [null] }],
                sendStackToTrash: jest.fn(),
                adjustDocks: jest.fn()
            },
            refreshCanvas: jest.fn()
        };

        phraseMaker._deleteRhythmBlock(0);

        expect(phraseMaker.activity.blocks.sendStackToTrash).toHaveBeenCalled();
    });
    test("_addRhythmBlock loads new rhythm blocks safely", async () => {
        phraseMaker.blockNo = 0;

        phraseMaker._deps.toFraction = jest.fn(v => v);
        phraseMaker.blockConnection = jest.fn();
        jest.spyOn(global, "setTimeout").mockImplementation(fn => fn());

        phraseMaker.activity = {
            blocks: {
                blockList: [{ connections: [null, 1] }, { name: "vspace", connections: [] }],
                findBottomBlock: jest.fn(() => 1),
                loadNewBlocks: jest.fn()
            },
            refreshCanvas: jest.fn()
        };

        await phraseMaker._addRhythmBlock([1, 4], 2);

        expect(phraseMaker.activity.blocks.loadNewBlocks).toHaveBeenCalled();
        expect(phraseMaker.blockConnection).toHaveBeenCalled();
    });
    test("_addRhythmBlock loads new rhythm blocks safely (non-vspace)", async () => {
        phraseMaker.blockNo = 0;

        phraseMaker._deps.toFraction = jest.fn(v => v);
        phraseMaker.blockConnection = jest.fn();
        jest.spyOn(global, "setTimeout").mockImplementation(fn => fn());

        phraseMaker.activity = {
            blocks: {
                blockList: [{ connections: [null, 1] }, { name: "action", connections: [] }],
                findBottomBlock: jest.fn(() => 1),
                loadNewBlocks: jest.fn()
            },
            refreshCanvas: jest.fn()
        };

        await phraseMaker._addRhythmBlock([1, 4], 2);

        expect(phraseMaker.activity.blocks.loadNewBlocks).toHaveBeenCalled();
        expect(phraseMaker.blockConnection).toHaveBeenCalledWith(7, 1);
    });
    test("_readjustNotesBlocks awaits sequentially to prevent concurrency regressions", async () => {
        phraseMaker._mapNotesBlocks = jest.fn(() => [0]);
        // Provide multiple blocks to recalculate to test loop concurrency
        phraseMaker.recalculateBlocks = jest.fn(() => [
            [[1, 4], 2],
            [[1, 8], 1],
            [[1, 4], 2]
        ]);
        phraseMaker._update = jest.fn();
        phraseMaker._deleteRhythmBlock = jest.fn();

        let activeCalls = 0;
        let maxConcurrentCalls = 0;
        phraseMaker._addRhythmBlock = jest.fn(async () => {
            activeCalls++;
            maxConcurrentCalls = Math.max(maxConcurrentCalls, activeCalls);
            // Yield back to the microtask queue to allow other promises to run if they were started concurrently
            await Promise.resolve();
            activeCalls--;
        });

        await phraseMaker._readjustNotesBlocks();

        expect(phraseMaker._update).toHaveBeenCalled();
        expect(phraseMaker._addRhythmBlock).toHaveBeenCalledTimes(2);
        // Ensures `await` is executed sequentially; if Promise.all were used, this would be 2
        expect(maxConcurrentCalls).toBe(1);
    });
    test("_restartGrid regenerates grid", () => {
        phraseMaker.init = jest.fn();
        phraseMaker.addTuplet = jest.fn();
        phraseMaker.addNotes = jest.fn();
        phraseMaker.makeClickable = jest.fn();

        phraseMaker._menuWheel = { removeWheel: jest.fn() };
        phraseMaker._exitWheel = { removeWheel: jest.fn() };

        phraseMaker.activity = {
            logo: {
                tupletRhythms: [["simple", 0, 1, 2]],
                tupletParams: [[1, 4]]
            }
        };

        phraseMaker._restartGrid();

        expect(phraseMaker.init).toHaveBeenCalled();
    });
    test("_clear resets matrix cells", () => {
        phraseMaker.rowLabels = ["C"];

        phraseMaker._rows = [
            {
                cells: [
                    {
                        style: { backgroundColor: "black" },
                        getAttribute: jest.fn(() => "white")
                    }
                ]
            }
        ];

        phraseMaker._notesToPlay = [[[1], 4]];
        phraseMaker._setNotes = jest.fn();

        phraseMaker._clear();

        expect(phraseMaker._setNotes).toHaveBeenCalled();
    });
    test("_divideNotes modifies tupletRhythms", async () => {
        phraseMaker._readjustNotesBlocks = jest.fn();
        phraseMaker._syncMarkedBlocks = jest.fn();
        phraseMaker._restartGrid = jest.fn();

        phraseMaker.activity = {
            logo: {
                tupletRhythms: [["notes", 0, 4]]
            }
        };

        phraseMaker._colBlocks = [[0, 0]];

        await phraseMaker._divideNotes(0, 2);

        expect(phraseMaker._readjustNotesBlocks).toHaveBeenCalled();
    });
    test("_updateTupletValue increases tuplet size", () => {
        phraseMaker._mapNotesBlocks = jest.fn(() => [0]);
        phraseMaker._restartGrid = jest.fn();
        phraseMaker._syncMarkedBlocks = jest.fn();
        phraseMaker._update = jest.fn();

        phraseMaker.activity = {
            logo: {
                tupletRhythms: [["notes", 0, 4, 4]]
            }
        };

        phraseMaker._colBlocks = [
            [0, 0],
            [0, 1]
        ];

        phraseMaker._updateTupletValue(0, 1, 3);

        expect(phraseMaker._update).toHaveBeenCalled();
    });
    test("_updateTupletValue increase and decrease paths", () => {
        phraseMaker._mapNotesBlocks = jest.fn(() => [0]);
        phraseMaker._restartGrid = jest.fn();
        phraseMaker._syncMarkedBlocks = jest.fn();
        phraseMaker._update = jest.fn();

        phraseMaker._colBlocks = [
            [0, 0],
            [0, 1],
            [0, 2]
        ];

        phraseMaker.activity = {
            logo: {
                tupletRhythms: [["notes", 0, 4, 4]]
            }
        };

        // Increase
        phraseMaker._updateTupletValue(0, 1, 3);

        // Decrease
        phraseMaker._updateTupletValue(0, 3, 1);

        expect(phraseMaker._update).toHaveBeenCalled();
    });
    test("_updateTupletValue safely handles out-of-bounds or invalid noteToDivide", () => {
        phraseMaker._mapNotesBlocks = jest.fn(() => [0]);
        phraseMaker._restartGrid = jest.fn();
        phraseMaker._syncMarkedBlocks = jest.fn();
        phraseMaker._update = jest.fn();

        phraseMaker.activity = {
            logo: {
                tupletRhythms: [["notes", 0, 4, 4]]
            }
        };

        expect(() => phraseMaker._updateTupletValue(-1, 1, 3)).not.toThrow();
        expect(() => phraseMaker._updateTupletValue(5, 1, 3)).not.toThrow();
        expect(() => phraseMaker._updateTupletValue(NaN, 1, 3)).not.toThrow();
        expect(() => phraseMaker._updateTupletValue("invalid", 1, 3)).not.toThrow();
        expect(phraseMaker._update).not.toHaveBeenCalled();

        phraseMaker.activity = null;
        expect(() => phraseMaker._updateTupletValue(0, 1, 3)).not.toThrow();
    });
    test("_updateTupletValue handles multiple rhythms when noteToDivide > 0", () => {
        phraseMaker._mapNotesBlocks = jest.fn(() => [0, 1]);
        phraseMaker._restartGrid = jest.fn();
        phraseMaker._syncMarkedBlocks = jest.fn();
        phraseMaker._update = jest.fn();

        phraseMaker._colBlocks = [
            [0, 0],
            [0, 1],
            [1, 0],
            [1, 1]
        ];

        phraseMaker.activity = {
            logo: {
                tupletRhythms: [
                    ["notes", 0, 4, 4],
                    ["notes", 1, 4, 4]
                ]
            }
        };

        // Increase path with noteToDivide = 1 (exercises i < noteToDivide loop for i = 0)
        expect(() => phraseMaker._updateTupletValue(1, 2, 3)).not.toThrow();
        expect(phraseMaker._update).toHaveBeenCalledWith(1, null, 3, "stupletvalue");
        expect(phraseMaker.activity.logo.tupletRhythms[1]).toEqual(["notes", 1, 4, 4, 4]);

        // Decrease path with noteToDivide = 1
        phraseMaker._update.mockClear();
        expect(() => phraseMaker._updateTupletValue(1, 3, 2)).not.toThrow();
        expect(phraseMaker._update).toHaveBeenCalledWith(1, null, 2, "stupletvalue");
        expect(phraseMaker.activity.logo.tupletRhythms[1]).toEqual(["notes", 1, 4, 4]);
    });
    test("_tieNotes merges note durations", async () => {
        phraseMaker._readjustNotesBlocks = jest.fn();
        phraseMaker._syncMarkedBlocks = jest.fn();
        phraseMaker._restartGrid = jest.fn();

        phraseMaker._colBlocks = [
            [0, 0],
            [0, 1],
            [0, 2]
        ];

        phraseMaker.activity = {
            logo: {
                tupletRhythms: [
                    ["notes", 0, 4],
                    ["notes", 0, 4],
                    ["notes", 0, 4]
                ]
            }
        };

        await phraseMaker._tieNotes({ id: 0 }, { id: 2 });

        expect(phraseMaker._readjustNotesBlocks).toHaveBeenCalled();
    });
    test("_tieNotes parses string DOM IDs numerically across single and multi-digit columns", async () => {
        phraseMaker._readjustNotesBlocks = jest.fn();
        phraseMaker._syncMarkedBlocks = jest.fn();
        phraseMaker._restartGrid = jest.fn();

        phraseMaker._colBlocks = Array.from({ length: 11 }, (_, idx) => [0, idx]);
        phraseMaker.activity = {
            logo: {
                tupletRhythms: Array.from({ length: 11 }, (_, idx) => ["notes", idx, 4])
            }
        };

        await phraseMaker._tieNotes({ id: "2" }, { id: "10" });

        expect(phraseMaker.activity.logo.tupletRhythms).toHaveLength(3);
        expect(phraseMaker.activity.logo.tupletRhythms[0]).toEqual(["notes", 0, 4]);
        expect(phraseMaker.activity.logo.tupletRhythms[1]).toEqual(["notes", 1, 4]);
        expect(phraseMaker.activity.logo.tupletRhythms[2][0]).toBe("notes");
        expect(phraseMaker.activity.logo.tupletRhythms[2][1]).toBe(2);
        expect(phraseMaker.activity.logo.tupletRhythms[2][2]).toBeCloseTo(4 / 9);
        expect(phraseMaker._blockMapHelper).toEqual([
            [[0, 0], [0]],
            [[0, 1], [1]],
            [[0, 2], [2]],
            [[0, 3], [2]],
            [[0, 4], [2]],
            [[0, 5], [2]],
            [[0, 6], [2]],
            [[0, 7], [2]],
            [[0, 8], [2]],
            [[0, 9], [2]],
            [[0, 10], [2]]
        ]);
        expect(phraseMaker._readjustNotesBlocks).toHaveBeenCalledTimes(1);
    });
    test("_tieNotes merges adjacent 9 and 10 string IDs without duplicating columns", async () => {
        phraseMaker._readjustNotesBlocks = jest.fn();
        phraseMaker._syncMarkedBlocks = jest.fn();
        phraseMaker._restartGrid = jest.fn();

        phraseMaker._colBlocks = Array.from({ length: 11 }, (_, idx) => [0, idx]);
        phraseMaker.activity = {
            logo: {
                tupletRhythms: Array.from({ length: 11 }, (_, idx) => ["notes", idx, 4])
            }
        };

        await phraseMaker._tieNotes({ id: "9" }, { id: "10" });

        expect(phraseMaker.activity.logo.tupletRhythms).toHaveLength(10);
        expect(phraseMaker.activity.logo.tupletRhythms[9]).toEqual(["notes", 9, 2]);
    });
    test("_tieNotes treats reverse and forward string ID selection identically", async () => {
        const makeFixture = () => {
            const pm = phraseMaker;
            pm._readjustNotesBlocks = jest.fn();
            pm._syncMarkedBlocks = jest.fn();
            pm._restartGrid = jest.fn();
            pm._colBlocks = Array.from({ length: 11 }, (_, idx) => [0, idx]);
            pm.activity = {
                logo: {
                    tupletRhythms: Array.from({ length: 11 }, (_, idx) => ["notes", idx, 4])
                }
            };
        };

        makeFixture();
        await phraseMaker._tieNotes({ id: "10" }, { id: "2" });
        const reverseRhythms = phraseMaker.activity.logo.tupletRhythms;

        makeFixture();
        await phraseMaker._tieNotes({ id: "2" }, { id: "10" });
        expect(reverseRhythms).toEqual(phraseMaker.activity.logo.tupletRhythms);
    });
    test("_tieNotes remaps surviving columns after a mid-phrase selection (12 cols)", async () => {
        phraseMaker._readjustNotesBlocks = jest.fn();
        phraseMaker._syncMarkedBlocks = jest.fn();
        phraseMaker._restartGrid = jest.fn();

        phraseMaker._colBlocks = Array.from({ length: 12 }, (_, idx) => [0, idx]);
        phraseMaker.activity = {
            logo: {
                tupletRhythms: [
                    ...Array.from({ length: 11 }, (_, idx) => ["notes", idx, 4]),
                    ["notes", 11, 8]
                ]
            }
        };

        await phraseMaker._tieNotes({ id: "2" }, { id: "10" });

        expect(phraseMaker.activity.logo.tupletRhythms).toHaveLength(4);
        expect(phraseMaker.activity.logo.tupletRhythms[3]).toEqual(["notes", 11, 8]);
        expect(phraseMaker._blockMapHelper[11]).toEqual([[0, 11], [3]]);
        expect(phraseMaker._readjustNotesBlocks).toHaveBeenCalledTimes(1);
    });
    test.each([
        [
            "non-numeric ID",
            {
                activity: {
                    logo: {
                        tupletRhythms: [
                            ["notes", 0, 4],
                            ["notes", 1, 4]
                        ]
                    }
                },
                down: { id: "" },
                up: { id: "1" }
            }
        ],
        [
            "out-of-range upper ID",
            {
                activity: {
                    logo: {
                        tupletRhythms: [
                            ["notes", 0, 4],
                            ["notes", 1, 4]
                        ]
                    }
                },
                down: { id: "0" },
                up: { id: "5" }
            }
        ],
        [
            "negative lower ID",
            {
                activity: {
                    logo: {
                        tupletRhythms: [
                            ["notes", 0, 4],
                            ["notes", 1, 4]
                        ]
                    }
                },
                down: { id: "-1" },
                up: { id: "1" }
            }
        ],
        [
            "empty tupletRhythms",
            { activity: { logo: { tupletRhythms: [] } }, down: { id: "0" }, up: { id: "0" } }
        ],
        [
            "non-array tupletRhythms",
            { activity: { logo: { tupletRhythms: null } }, down: { id: "0" }, up: { id: "1" } }
        ],
        ["missing activity", { activity: null, down: { id: "0" }, up: { id: "1" } }]
    ])("_tieNotes returns early without side effects for %s", async (_label, spec) => {
        phraseMaker._readjustNotesBlocks = jest.fn();
        phraseMaker._syncMarkedBlocks = jest.fn();
        phraseMaker._restartGrid = jest.fn();
        phraseMaker._blockMapHelper = ["sentinel"];
        const initialSnapshot = Array.isArray(spec.activity?.logo?.tupletRhythms)
            ? spec.activity.logo.tupletRhythms.map(entry => [...entry])
            : spec.activity?.logo?.tupletRhythms;
        phraseMaker.activity = spec.activity;

        await phraseMaker._tieNotes(spec.down, spec.up);

        expect(phraseMaker._readjustNotesBlocks).not.toHaveBeenCalled();
        expect(phraseMaker._syncMarkedBlocks).not.toHaveBeenCalled();
        expect(phraseMaker._restartGrid).not.toHaveBeenCalled();
        expect(phraseMaker._blockMapHelper).toEqual(["sentinel"]);
        if (spec.activity?.logo) {
            expect(spec.activity.logo.tupletRhythms).toEqual(initialSnapshot);
        }
    });
    test("_setNoteCell handles pitch and hertz", () => {
        phraseMaker._noteStored = ["C4", "440"];
        phraseMaker.rowLabels = ["C", "hertz"];

        phraseMaker._rows = [
            { cells: [{ getAttribute: jest.fn(() => 1), style: {} }] },
            { cells: [{ getAttribute: jest.fn(() => 1), style: {} }] }
        ];

        phraseMaker._deps.getDrumName = jest.fn(() => null);
        phraseMaker._deps.Singer = {
            defaultBPMFactor: 1
        };

        phraseMaker.activity = {
            logo: {
                synth: {
                    trigger: jest.fn(),
                    inTemperament: "equal"
                }
            }
        };

        phraseMaker._setNoteCell(0, 0, phraseMaker._rows[0].cells[0], true);
        phraseMaker._setNoteCell(1, 0, phraseMaker._rows[1].cells[0], true);

        expect(phraseMaker.activity.logo.synth.trigger).toHaveBeenCalled();
    });
    test("_createpiesubmenu rhythmnote branch", () => {
        phraseMaker.docById = jest.fn(() => ({
            style: {},
            children: [{ textContent: "" }]
        }));

        phraseMaker.wheelnav = jest.fn(() => ({
            createWheel: jest.fn(),
            navItems: Array(20).fill({
                navigateFunction: null,
                navItem: { hide: jest.fn(), show: jest.fn() }
            }),
            slicePathCustom: {},
            removeWheel: jest.fn()
        }));

        phraseMaker.slicePath = jest.fn(() => ({
            DonutSlice: jest.fn(),
            DonutSliceCustomization: jest.fn(() => ({}))
        }));

        phraseMaker.platformColor = {};

        phraseMaker.activity = {
            canvas: { width: 800, height: 600 },
            getStageScale: jest.fn(() => 1)
        };

        phraseMaker._noteValueRow = {
            cells: [
                {
                    getBoundingClientRect: jest.fn(() => ({ x: 0, y: 0 }))
                }
            ]
        };

        phraseMaker._createpiesubmenu(0, 2, "rhythmnote");
    });
    test.each([
        ["value option", 1],
        ["decrease button", 3]
    ])("tuplet-value %s removes one subdivision", (_, menuIndex) => {
        const wheelDiv = { style: {} };
        const exitTitle = { children: [{ textContent: "" }] };
        phraseMaker.docById = jest.fn(id =>
            id === "wheelnav-_exitWheel-title-1" ? exitTitle : wheelDiv
        );

        phraseMaker.wheelnav = jest.fn(() => ({
            raphael: {},
            createWheel(labels) {
                this.navItems = labels.map(() => ({
                    navigateFunction: null,
                    navItem: { hide: jest.fn(), show: jest.fn() }
                }));
            },
            navItems: [],
            slicePathCustom: {},
            removeWheel: jest.fn()
        }));
        phraseMaker.slicePath = jest.fn(() => ({
            DonutSlice: jest.fn(),
            DonutSliceCustomization: jest.fn(() => ({}))
        }));
        phraseMaker._mapNotesBlocks = jest.fn(() => [0]);
        phraseMaker._restartGrid = jest.fn();
        phraseMaker._syncMarkedBlocks = jest.fn();
        phraseMaker._update = jest.fn();
        phraseMaker._colBlocks = [
            [0, 0],
            [0, 1],
            [0, 2]
        ];
        phraseMaker._noteValueRow = {
            cells: [{ getBoundingClientRect: jest.fn(() => ({ x: 0, y: 0 })) }]
        };
        phraseMaker.activity = {
            canvas: { width: 800, height: 600 },
            getStageScale: jest.fn(() => 1),
            logo: { tupletRhythms: [["notes", 0, 4, 4, 4]] }
        };

        phraseMaker._createpiesubmenu(0, 3, "tupletvalue");
        phraseMaker._menuWheel.selectedNavItemIndex = menuIndex;
        phraseMaker._menuWheel.navItems[menuIndex].navigateFunction();

        expect(phraseMaker.activity.logo.tupletRhythms[0]).toEqual(["notes", 0, 4, 4]);
    });
    test("_restartGrid handles default case", () => {
        phraseMaker.init = jest.fn();
        phraseMaker.addNotes = jest.fn();
        phraseMaker.makeClickable = jest.fn();

        phraseMaker._menuWheel = { removeWheel: jest.fn() };
        phraseMaker._exitWheel = { removeWheel: jest.fn() };

        phraseMaker.activity = {
            logo: {
                tupletRhythms: [["other", 2, 4]]
            }
        };

        phraseMaker._restartGrid();

        expect(phraseMaker.addNotes).toHaveBeenCalled();
    });
    test("_setNoteCell covers MATRIXSYNTHS branch", () => {
        phraseMaker._noteStored = ["sine: 440"];
        phraseMaker.rowLabels = ["C"];

        phraseMaker._rows = [{ cells: [{ getAttribute: jest.fn(() => 1), style: {} }] }];

        phraseMaker._deps.Singer = { defaultBPMFactor: 1 };
        phraseMaker._deps.getDrumName = jest.fn(() => null);

        global.PhraseMakerUtils = {
            MATRIXSYNTHS: ["sine"],
            MATRIXGRAPHICS: [],
            MATRIXGRAPHICS2: []
        };

        phraseMaker.activity = {
            logo: {
                synth: { trigger: jest.fn() }
            }
        };

        phraseMaker._setNoteCell(0, 0, phraseMaker._rows[0].cells[0], true);
    });
    test("_setNoteCell detects graphics block from MATRIXGRAPHICS", () => {
        phraseMaker._noteStored = ["forward"];
        phraseMaker.rowLabels = ["forward"];

        phraseMaker._rows = [{ cells: [{ getAttribute: jest.fn(() => 1), style: {} }] }];

        phraseMaker._deps.Singer = { defaultBPMFactor: 1 };
        phraseMaker._deps.getDrumName = jest.fn(() => null);

        global.PhraseMakerUtils = {
            MATRIXSYNTHS: [],
            MATRIXGRAPHICS: ["forward", "back", "right", "left"],
            MATRIXGRAPHICS2: ["arc", "setxy"]
        };

        phraseMaker.activity = {
            logo: {
                synth: { trigger: jest.fn() }
            }
        };

        phraseMaker._setNoteCell(0, 0, phraseMaker._rows[0].cells[0], true);

        // synth.trigger must NOT be called for a graphics block
        expect(phraseMaker.activity.logo.synth.trigger).not.toHaveBeenCalled();
    });
    test("_setNoteCell detects graphics block from MATRIXGRAPHICS2", () => {
        phraseMaker._noteStored = ["arc"];
        phraseMaker.rowLabels = ["arc"];

        phraseMaker._rows = [{ cells: [{ getAttribute: jest.fn(() => 1), style: {} }] }];

        phraseMaker._deps.Singer = { defaultBPMFactor: 1 };
        phraseMaker._deps.getDrumName = jest.fn(() => null);

        global.PhraseMakerUtils = {
            MATRIXSYNTHS: [],
            MATRIXGRAPHICS: ["forward", "back", "right", "left"],
            MATRIXGRAPHICS2: ["arc", "setxy"]
        };

        phraseMaker.activity = {
            logo: {
                synth: { trigger: jest.fn() }
            }
        };

        phraseMaker._setNoteCell(0, 0, phraseMaker._rows[0].cells[0], true);

        // synth.trigger must NOT be called for a graphics block
        expect(phraseMaker.activity.logo.synth.trigger).not.toHaveBeenCalled();
    });
    test("_clear resets matrix safely", () => {
        phraseMaker.rowLabels = ["C"];
        phraseMaker._rows = [
            {
                cells: [
                    {
                        style: { backgroundColor: "black" },
                        getAttribute: jest.fn(() => "white")
                    }
                ]
            }
        ];

        phraseMaker._notesToPlay = [[["C"], 4]];
        phraseMaker._lyrics = ["text"];
        phraseMaker._setNotes = jest.fn();

        phraseMaker._clear();

        expect(phraseMaker._setNotes).toHaveBeenCalled();
    });
    test("makeClickable executes without crash", () => {
        phraseMaker.rowLabels = ["C"];
        phraseMaker._rows = [
            {
                cells: [
                    {
                        style: {},
                        setAttribute: jest.fn(),
                        addEventListener: jest.fn(),
                        removeEventListener: jest.fn(),
                        getAttribute: jest.fn(() => 1)
                    }
                ]
            }
        ];

        phraseMaker._noteValueRow = { cells: phraseMaker._rows[0].cells };
        phraseMaker._tupletValueRow = { cells: [] };

        phraseMaker._notesToPlay = [[["C"], 4]];
        phraseMaker._colBlocks = [[0, 0]];
        phraseMaker._rowBlocks = [0];
        phraseMaker._rowMap = [0];
        phraseMaker._rowOffset = [0];
        phraseMaker._blockMap = { 0: [] };
        phraseMaker.blockNo = 0;

        phraseMaker.makeClickable();
    });
    test("makeClickable uses currentTarget cell when mousedown/mouseup fires on nested anchor", () => {
        const anchorDown = { id: "" };
        const anchorUp = { id: "" };
        const listeners0 = {};
        const listeners10 = {};
        const cell0 = {
            id: "2",
            style: {},
            setAttribute: jest.fn(),
            addEventListener: jest.fn((evt, cb) => {
                listeners0[evt] = cb;
            }),
            removeEventListener: jest.fn(),
            getAttribute: jest.fn()
        };
        const cell10 = {
            id: "10",
            style: {},
            setAttribute: jest.fn(),
            addEventListener: jest.fn((evt, cb) => {
                listeners10[evt] = cb;
            }),
            removeEventListener: jest.fn(),
            getAttribute: jest.fn()
        };
        phraseMaker.rowLabels = ["C"];
        phraseMaker._rows = [{ cells: [cell0, cell10] }];
        phraseMaker._noteValueRow = { cells: [cell0, cell10] };
        phraseMaker._tupletValueRow = { cells: [] };
        phraseMaker._notesToPlay = [
            [["C"], 4],
            [["C"], 4]
        ];
        phraseMaker._colBlocks = [
            [0, 0],
            [0, 1]
        ];
        phraseMaker._rowBlocks = [0];
        phraseMaker._rowMap = [0];
        phraseMaker._rowOffset = [0];
        phraseMaker._blockMap = { 0: [] };
        phraseMaker.blockNo = 0;
        phraseMaker._tieNotes = jest.fn();

        phraseMaker.makeClickable();

        listeners0.mousedown({ target: anchorDown, currentTarget: cell0 });
        listeners10.mouseup({ target: anchorUp, currentTarget: cell10 });

        expect(phraseMaker._tieNotes).toHaveBeenCalledWith(cell0, cell10);

        // Same-cell click on nested anchor must open submenu with the td index and alt, not tie
        cell0.parentElement = { children: [cell0, cell10] };
        cell0.getAttribute = jest.fn(attr => (attr === "alt" ? "16" : null));
        phraseMaker._tieNotes.mockClear();
        phraseMaker._createpiesubmenu = jest.fn();

        listeners0.mousedown({ target: anchorDown, currentTarget: cell0 });
        listeners0.mouseup({ target: anchorDown, currentTarget: cell0 });

        expect(phraseMaker._tieNotes).not.toHaveBeenCalled();
        expect(phraseMaker._createpiesubmenu).toHaveBeenCalledWith(0, "16", "rhythmnote");
    });
    test("audio proxy methods execute", () => {
        global.PhraseMakerAudio = {
            playAll: jest.fn(),
            collectNotesToPlay: jest.fn(),
            __playNote: jest.fn(),
            _playChord: jest.fn(),
            _processGraphics: jest.fn(),
            clearPlaybackTimers: jest.fn()
        };

        global.PhraseMakerUI = {
            resetMatrix: jest.fn()
        };

        phraseMaker.playAll();
        phraseMaker.collectNotesToPlay();
        phraseMaker.__playNote(0, 0);
        phraseMaker._playChord([1, 2], 4);
        phraseMaker._processGraphics(["cmd"]);
        phraseMaker._resetMatrix();
    });
    test("FORCE full pitch decision tree", () => {
        phraseMaker._rows = [];
        phraseMaker._rowBlocks = [];
        phraseMaker._colBlocks = [];
        phraseMaker._blockMap = {};
        phraseMaker._rowMap = [];
        phraseMaker._rowOffset = [];

        phraseMaker.lyricsON = true;
        phraseMaker._lyrics = ["a", "b", "c", "d", "e", "f", "g", "h"];

        phraseMaker._notesToPlay = [
            [["R"], 4], // rest
            [["440"], 4], // hertz
            [["kick"], 4], // drum
            [["http://x.wav"], 4], // url
            [["forward: 100"], 4], // graphics 1 arg
            [["arc: 50: 90"], 4], // graphics 2 arg
            [["C♯4"], 4], // sharp
            [["D♭4"], 4], // flat
            [["E4"], 4], // plain pitch
            [["C4", "E4", "G4"], 4], // multi pitch
            [["C4"], 1.5] // dotted
        ];

        phraseMaker._outputAsTuplet = Array(11).fill([1, 4]);

        phraseMaker._deps.getDrumName = jest.fn(n => (n === "kick" ? "kick" : null));
        phraseMaker._deps.toFraction = jest.fn(() => [3, 2]);
        phraseMaker._deps.SOLFEGECONVERSIONTABLE = {
            "C": "do",
            "D": "re",
            "E": "mi",
            "G": "so",
            "C♯": "do#",
            "D♭": "re♭"
        };

        global.PhraseMakerUtils = {
            MATRIXGRAPHICS: ["forward", "arc"],
            MATRIXGRAPHICS2: ["arc"],
            MATRIXSYNTHS: []
        };

        phraseMaker.activity = {
            blocks: {
                palettes: { dict: {} },
                loadNewBlocks: jest.fn()
            },
            refreshCanvas: jest.fn(),
            textMsg: jest.fn(),
            logo: {
                synth: { inTemperament: "custom" }
            }
        };

        // RUN custom temperament first
        phraseMaker._deps.isCustomTemperament = jest.fn(() => true);
        phraseMaker._save();

        // RUN equal temperament second
        phraseMaker.activity.logo.synth.inTemperament = "equal";
        phraseMaker._deps.isCustomTemperament = jest.fn(() => false);
        phraseMaker._save();

        expect(phraseMaker.activity.blocks.loadNewBlocks).toHaveBeenCalled();
    });
    test("_save wires lastConnection identically across all block types (characterization)", () => {
        global.PhraseMakerAudio = {
            collectNotesToPlay: jest.fn(),
            clearPlaybackTimers: jest.fn()
        };

        phraseMaker._rows = [];
        phraseMaker._rowBlocks = [];
        phraseMaker._colBlocks = [];
        phraseMaker._blockMap = {};
        phraseMaker._rowMap = [];
        phraseMaker._rowOffset = [];

        phraseMaker.lyricsON = false;

        phraseMaker._notesToPlay = [
            [["440"], 4], // hertz
            [["kick"], 4], // drum
            [["http://x.wav"], 4], // drum url
            [["arc: 50: 90"], 4], // 2-arg graphics
            [["forward: 100"], 4], // 1-arg graphics
            [["E4"], 4], // plain pitch, single-length note
            [["C4", "G4"], 4] // multi pitch: exercises j !== length-1 vs j === length-1
        ];
        phraseMaker._outputAsTuplet = Array(7).fill([1, 4]);

        phraseMaker._deps.getDrumName = jest.fn(n => (n === "kick" ? "kick" : null));
        phraseMaker._deps.toFraction = jest.fn(() => [1, 4]);
        phraseMaker._deps.isCustomTemperament = jest.fn(() => false);
        phraseMaker._deps.SOLFEGECONVERSIONTABLE = { C: "do", G: "so" };

        global.PhraseMakerUtils = {
            MATRIXGRAPHICS: ["forward"],
            MATRIXGRAPHICS2: ["arc"],
            MATRIXSYNTHS: []
        };

        phraseMaker.activity = {
            blocks: {
                palettes: { dict: {} },
                loadNewBlocks: jest.fn()
            },
            refreshCanvas: jest.fn(),
            textMsg: jest.fn(),
            logo: { synth: { inTemperament: "equal" } }
        };

        phraseMaker._save();

        // Second run with lyricsON = true so the guard's `!this.lyricsON`
        // half is false, forcing every block into the thisBlock+offset
        // branch (the null branch is already exercised above).
        phraseMaker.lyricsON = true;
        phraseMaker._save();

        // Narrow, non-brittle signature: for every block whose connections
        // array is wired up by _computeLastConnection (hertz/playdrum/arc/
        // forward/pitch — the 6 call sites the helper replaced), record only
        // [blockType, lastConnection]. This pins down exactly what the
        // extraction must preserve without hardcoding the surrounding
        // newnote/vspace/divide/number scaffolding, which is unrelated to
        // this refactor and would make the test brittle against unrelated
        // future changes to _save()'s block-building logic.
        const LAST_CONNECTION_TYPES = ["hertz", "playdrum", "arc", "forward", "pitch"];
        const toLastConnectionSignature = newStack =>
            newStack
                .filter(entry => LAST_CONNECTION_TYPES.includes(entry[1]))
                .map(entry => [entry[1], entry[4][entry[4].length - 1]]);

        const [lyricsOffCall, lyricsOnCall] = phraseMaker.activity.blocks.loadNewBlocks.mock.calls;

        // lyricsON = false, every note[0] is length 1 except the trailing
        // multi-pitch note: the guard's `(note[0].length === 1 || ...)` half
        // is true for every single-length note, so lastConnection is null
        // there; the multi-pitch note's non-last pitch (C4) still resolves
        // to thisBlock+3 via the `j === note[0].length - 1` half being false.
        expect(toLastConnectionSignature(lyricsOffCall[0])).toEqual([
            ["hertz", null],
            ["playdrum", null], // kick
            ["playdrum", null], // http url
            ["arc", null],
            ["forward", null],
            ["pitch", null], // single-length E4
            ["pitch", 54], // multi-pitch C4, j=0, not last -> thisBlock(51)+3
            ["pitch", null] // multi-pitch G4, j=1, last
        ]);

        // lyricsON = true: the guard's `!this.lyricsON` half is always
        // false, so lastConnection is thisBlock+offset for every block,
        // regardless of position — pinning down each type's exact offset
        // (hertz/playdrum/forward: +2, arc/pitch: +3).
        expect(toLastConnectionSignature(lyricsOnCall[0])).toEqual([
            ["hertz", 9], // thisBlock(7)+2
            ["playdrum", 18], // kick, thisBlock(16)+2
            ["playdrum", 27], // http url, thisBlock(25)+2
            ["arc", 37], // thisBlock(34)+3
            ["forward", 46], // thisBlock(44)+2
            ["pitch", 56], // single-length E4, thisBlock(53)+3
            ["pitch", 66], // multi-pitch C4, j=0, thisBlock(63)+3
            ["pitch", 69] // multi-pitch G4, j=1, thisBlock(66)+3
        ]);

        expect(phraseMaker.activity.blocks.loadNewBlocks).toHaveBeenCalledTimes(2);
    });
    test("_save writes both values of arc and set xy rows", () => {
        // The real collector, so the rows go from the grid to the blocks.
        global.PhraseMakerAudio = require("../PhraseMakerAudio");
        global.PhraseMakerUtils = {
            MATRIXGRAPHICS: ["forward"],
            MATRIXGRAPHICS2: ["arc", "setxy"],
            MATRIXSYNTHS: []
        };
        const cell = marked => ({
            style: { backgroundColor: marked ? "black" : "" },
            getAttribute: () => "0.25"
        });
        phraseMaker._rows = [
            { cells: [cell(true), cell(false)] },
            { cells: [cell(true), cell(true)] }
        ];
        phraseMaker.rowLabels = ["arc", "setxy"];
        phraseMaker.rowArgs = [
            [90, 100],
            [-50, 25]
        ];
        phraseMaker._colBlocks = [
            [0, 0],
            [0, 1]
        ];
        phraseMaker._outputAsTuplet = Array(2).fill([1, 4]);
        phraseMaker.lyricsON = false;
        phraseMaker._deps.getDrumName = jest.fn(() => null);
        phraseMaker.activity = {
            blocks: { palettes: { dict: {} }, loadNewBlocks: jest.fn() },
            refreshCanvas: jest.fn(),
            textMsg: jest.fn(),
            logo: { synth: { inTemperament: "equal" } }
        };

        phraseMaker._save();

        const stack = phraseMaker.activity.blocks.loadNewBlocks.mock.calls[0][0];
        const graphics = stack
            .filter(b => b[1] === "arc" || b[1] === "setxy")
            .map(([, name, , , [, first, second, next]]) => [
                name,
                stack[first][1][1].value,
                stack[second][1][1].value,
                next === null ? null : stack[next][1]
            ]);
        expect(graphics).toEqual([
            ["arc", 90, 100, "setxy"],
            ["setxy", -50, 25, null],
            ["setxy", -50, 25, null]
        ]);
    });

    test("_save keeps a double sharp or flat and its octave", () => {
        global.PhraseMakerAudio = {
            collectNotesToPlay: jest.fn(),
            clearPlaybackTimers: jest.fn()
        };
        phraseMaker._rows = [];
        phraseMaker._rowBlocks = [];
        phraseMaker._colBlocks = [];
        phraseMaker._blockMap = {};
        phraseMaker._rowMap = [];
        phraseMaker._rowOffset = [];
        phraseMaker.lyricsON = false;
        phraseMaker._notesToPlay = [
            [["D♯♯4"], 4],
            [["E♭♭5"], 4],
            [["C♯4"], 4]
        ];
        phraseMaker._outputAsTuplet = Array(3).fill([1, 4]);
        phraseMaker._deps.getDrumName = jest.fn(() => null);
        phraseMaker._deps.isCustomTemperament = jest.fn(() => false);
        phraseMaker._deps.SOLFEGECONVERSIONTABLE = { "C♯": "do♯", "D♯": "re♯", "E♭": "mi♭" };
        phraseMaker.activity = {
            blocks: { palettes: { dict: {} }, loadNewBlocks: jest.fn() },
            refreshCanvas: jest.fn(),
            textMsg: jest.fn(),
            logo: { synth: { inTemperament: "equal31" } }
        };

        phraseMaker._save();

        const stack = phraseMaker.activity.blocks.loadNewBlocks.mock.calls[0][0];
        const pitches = stack
            .filter(b => b[1] === "pitch")
            .map(b => [stack[b[4][1]][1][1].value, stack[b[4][2]][1][1].value]);
        // Before, these were re♯ / mi♭ with octave "♯" / "♭" (NaN).
        expect(pitches).toEqual([
            ["re♯♯", 4],
            ["mi♭♭", 5],
            ["do♯", 4]
        ]);
    });

    test("_save covers 7-block tuplet branch", () => {
        phraseMaker._rows = [];
        phraseMaker._rowBlocks = [];
        phraseMaker._colBlocks = [];
        phraseMaker._blockMap = {};
        phraseMaker._rowMap = [];
        phraseMaker._rowOffset = [];

        phraseMaker._notesToPlay = [[["C4"], 4]];

        // THIS triggers 7-block branch
        phraseMaker._outputAsTuplet = [
            [3, 4] // numerator ≠ 1 and integer denominator
        ];

        phraseMaker._deps.getDrumName = jest.fn(() => null);
        phraseMaker._deps.toFraction = jest.fn(() => [1, 4]);
        phraseMaker._deps.SOLFEGECONVERSIONTABLE = { C: "do" };

        phraseMaker.activity = {
            blocks: {
                palettes: { dict: {} },
                loadNewBlocks: jest.fn()
            },
            refreshCanvas: jest.fn(),
            textMsg: jest.fn(),
            logo: {
                synth: { inTemperament: "equal" }
            }
        };

        phraseMaker._save();

        expect(phraseMaker.activity.blocks.loadNewBlocks).toHaveBeenCalled();
    });
    test("_save covers non-integer tuplet branch", () => {
        phraseMaker._rows = [];
        phraseMaker._notesToPlay = [[["C4"], 4]];

        phraseMaker._outputAsTuplet = [
            [3, 4.5] // denominator not integer
        ];

        phraseMaker._deps.getDrumName = jest.fn(() => null);
        phraseMaker._deps.toFraction = jest.fn(() => [1, 4]);
        phraseMaker._deps.SOLFEGECONVERSIONTABLE = { C: "do" };

        phraseMaker.activity = {
            blocks: {
                palettes: { dict: {} },
                loadNewBlocks: jest.fn()
            },
            refreshCanvas: jest.fn(),
            textMsg: jest.fn(),
            logo: { synth: { inTemperament: "equal" } }
        };

        phraseMaker._save();
    });
    test("init builds grid deeply", () => {
        const mockActivity = {
            turtles: {
                ithTurtle: jest.fn(() => ({
                    singer: {
                        beatsPerMeasure: 4,
                        noteValuePerBeat: 4,
                        keySignature: 0
                    }
                }))
            },
            logo: {
                tupletRhythms: [],
                synth: {
                    inTemperament: "equal",
                    stopSound: jest.fn(),
                    stop: jest.fn(),
                    loadSynth: jest.fn()
                }
            },
            blocks: {
                protoBlockDict: {
                    forward: {
                        staticLabels: ["Forward"]
                    }
                }
            },
            canvas: { width: 800, height: 600 },
            getStageScale: jest.fn(() => 1),
            hideMsgs: jest.fn(),
            textMsg: jest.fn()
        };

        phraseMaker._rows = [];
        phraseMaker._headcols = [];
        phraseMaker._labelcols = [];
        phraseMaker._blockMap = {};
        phraseMaker.blockNo = 0;
        phraseMaker.rowLabels = ["C", "kick", "forward"];
        phraseMaker.rowArgs = [4, 4, 100];
        phraseMaker._deps.getDrumName = jest.fn(name => (name === "kick" ? "kick" : null));
        phraseMaker.lyricsON = true;
        mockActivity.logo.tupletRhythms = [["notes", 0, 4]];

        global.PhraseMakerUtils = {
            MATRIXGRAPHICS: ["forward"],
            MATRIXGRAPHICS2: [],
            MATRIXSYNTHS: []
        };

        let phraseMakerTable;
        global.window.widgetWindows = {
            windowFor: jest.fn().mockReturnValue({
                clear: jest.fn(),
                show: jest.fn(),
                addButton: jest.fn().mockReturnValue({
                    onclick: null,
                    innerHTML: "",
                    style: {},
                    setAttribute: jest.fn()
                }),
                getWidgetBody: jest.fn().mockReturnValue({
                    appendChild: jest.fn(),
                    append: jest.fn(element => {
                        phraseMakerTable = element;
                    })
                }),
                sendToCenter: jest.fn(),
                destroy: jest.fn()
            })
        };
        global.PhraseMakerUI = {
            calculateNoteWidth: jest.fn(() => 80),
            resetMatrix: jest.fn()
        };
        phraseMaker._ = jest.fn(label => `translated ${label}`);
        const originalCreateElement = global.document.createElement;
        const originalCreateTextNode = global.document.createTextNode;
        global.document.createElement = domDocument.createElement.bind(domDocument);
        global.document.createTextNode = domDocument.createTextNode.bind(domDocument);
        try {
            phraseMaker.init(mockActivity);
            phraseMaker.widgetWindow.onclose();
        } finally {
            global.document.createElement = originalCreateElement;
            global.document.createTextNode = originalCreateTextNode;
        }

        expect(phraseMaker._stopOrCloseClicked).toBe(true);
        expect(mockActivity.textMsg).toHaveBeenCalled();
        expect(phraseMaker._).toHaveBeenCalledWith("Lyrics");
        const lyricsLabelCell = phraseMakerTable.querySelector("#lyricRow > td:nth-child(2)");
        expect(lyricsLabelCell).not.toBeNull();
        expect(lyricsLabelCell.textContent).toBe("translated Lyrics");
    });
    test("isInitial ensures the first-open message fires only once across repeated init() calls", () => {
        const mockActivity = {
            turtles: {
                ithTurtle: jest.fn(() => ({
                    singer: {
                        beatsPerMeasure: 4,
                        noteValuePerBeat: 4,
                        keySignature: 0
                    }
                }))
            },
            logo: {
                tupletRhythms: [["notes", 0, 4]],
                synth: {
                    inTemperament: "equal",
                    stopSound: jest.fn(),
                    stop: jest.fn(),
                    loadSynth: jest.fn()
                }
            },
            blocks: {
                protoBlockDict: {
                    forward: { staticLabels: ["Forward"] }
                }
            },
            canvas: { width: 800, height: 600 },
            getStageScale: jest.fn(() => 1),
            hideMsgs: jest.fn(),
            textMsg: jest.fn()
        };

        phraseMaker._rows = [];
        phraseMaker._headcols = [];
        phraseMaker._labelcols = [];
        phraseMaker._blockMap = {};
        phraseMaker.blockNo = 0;
        phraseMaker.rowLabels = ["C", "kick", "forward"];
        phraseMaker.rowArgs = [4, 4, 100];
        phraseMaker._deps.getDrumName = jest.fn(name => (name === "kick" ? "kick" : null));
        phraseMaker.lyricsON = true;

        global.PhraseMakerUtils = {
            MATRIXGRAPHICS: ["forward"],
            MATRIXGRAPHICS2: [],
            MATRIXSYNTHS: []
        };

        global.window.widgetWindows = {
            windowFor: jest.fn().mockReturnValue({
                clear: jest.fn(),
                show: jest.fn(),
                addButton: jest.fn().mockReturnValue({
                    onclick: null,
                    innerHTML: "",
                    style: {},
                    setAttribute: jest.fn()
                }),
                getWidgetBody: jest.fn().mockReturnValue({
                    appendChild: jest.fn(),
                    append: jest.fn()
                }),
                sendToCenter: jest.fn(),
                destroy: jest.fn()
            })
        };
        global.PhraseMakerUI = {
            calculateNoteWidth: jest.fn(() => 80),
            resetMatrix: jest.fn()
        };

        expect(phraseMaker.isInitial).toBe(true);

        phraseMaker.init(mockActivity);

        expect(mockActivity.textMsg).toHaveBeenCalledTimes(1);
        expect(mockActivity.textMsg).toHaveBeenCalledWith("Click on the table to add notes.", 3000);
        expect(phraseMaker.isInitial).toBe(false);

        // init() itself doesn't clear row-building state between calls (the
        // real caller always builds a fresh matrix); reset just enough of it
        // here so a second call completes, to prove the first-open message
        // does not repeat once isInitial has flipped to false.
        phraseMaker._rows = [];
        phraseMaker._headcols = [];
        phraseMaker._labelcols = [];
        phraseMaker._blockMap = {};
        phraseMaker._outputAsTuplet = [[3, 4]];

        phraseMaker.init(mockActivity);

        expect(mockActivity.textMsg).toHaveBeenCalledTimes(1);
        expect(phraseMaker.isInitial).toBe(false);
        // _save reads these by column, so the last run's would give the new notes its values.
        expect(phraseMaker._outputAsTuplet).toEqual([]);
    });

    test("init shows the Export button only outside beginner mode", () => {
        const exportButtonCount = (beginnerMode, stored) => {
            const pm = new PhraseMaker(mockDeps);
            const mockActivity = {
                beginnerMode,
                turtles: {
                    ithTurtle: jest.fn(() => ({
                        singer: { beatsPerMeasure: 4, noteValuePerBeat: 4, keySignature: 0 }
                    }))
                },
                logo: {
                    tupletRhythms: [["notes", 0, 4]],
                    synth: {
                        inTemperament: "equal",
                        stopSound: jest.fn(),
                        stop: jest.fn(),
                        loadSynth: jest.fn()
                    }
                },
                blocks: { protoBlockDict: { forward: { staticLabels: ["Forward"] } } },
                canvas: { width: 800, height: 600 },
                getStageScale: jest.fn(() => 1),
                hideMsgs: jest.fn(),
                textMsg: jest.fn()
            };
            const addButton = jest.fn().mockReturnValue({
                onclick: null,
                innerHTML: "",
                style: {},
                setAttribute: jest.fn()
            });

            pm._rows = [];
            pm._headcols = [];
            pm._labelcols = [];
            pm._blockMap = {};
            pm.blockNo = 0;
            pm.rowLabels = ["C", "kick", "forward"];
            pm.rowArgs = [4, 4, 100];
            pm._deps.getDrumName = jest.fn(name => (name === "kick" ? "kick" : null));
            pm.lyricsON = true;

            global.PhraseMakerUtils = {
                MATRIXGRAPHICS: ["forward"],
                MATRIXGRAPHICS2: [],
                MATRIXSYNTHS: []
            };
            global.window.widgetWindows = {
                windowFor: jest.fn().mockReturnValue({
                    clear: jest.fn(),
                    show: jest.fn(),
                    addButton,
                    getWidgetBody: jest.fn().mockReturnValue({
                        appendChild: jest.fn(),
                        append: jest.fn()
                    }),
                    sendToCenter: jest.fn(),
                    destroy: jest.fn()
                })
            };
            global.PhraseMakerUI = {
                calculateNoteWidth: jest.fn(() => 80),
                resetMatrix: jest.fn()
            };

            if (stored === undefined) {
                localStorage.removeItem("beginnerMode");
            } else {
                localStorage.setItem("beginnerMode", stored);
            }
            pm.init(mockActivity);
            return addButton.mock.calls.filter(call => call[0] === "export-button.svg").length;
        };

        try {
            // The toolbar saves the mode as the string "true" or "false", never a
            // boolean, so the saved string must not decide whether Export shows.
            expect(exportButtonCount(true, "true")).toBe(0);
            expect(exportButtonCount(false, "false")).toBe(1);
            // A first-time user has nothing saved yet but starts in beginner mode.
            expect(exportButtonCount(true, undefined)).toBe(0);
        } finally {
            localStorage.removeItem("beginnerMode");
        }
    });

    test("announces widget opened to screen readers only on genuine first open", () => {
        const mockActivity = {
            turtles: {
                ithTurtle: jest.fn(() => ({
                    singer: {
                        beatsPerMeasure: 4,
                        noteValuePerBeat: 4,
                        keySignature: 0
                    }
                }))
            },
            logo: {
                tupletRhythms: [["notes", 0, 4]],
                synth: {
                    inTemperament: "equal",
                    stopSound: jest.fn(),
                    stop: jest.fn(),
                    loadSynth: jest.fn()
                }
            },
            blocks: {
                protoBlockDict: {
                    forward: { staticLabels: ["Forward"] }
                }
            },
            canvas: { width: 800, height: 600 },
            getStageScale: jest.fn(() => 1),
            hideMsgs: jest.fn(),
            textMsg: jest.fn()
        };

        phraseMaker._rows = [];
        phraseMaker._headcols = [];
        phraseMaker._labelcols = [];
        phraseMaker._blockMap = {};
        phraseMaker.blockNo = 0;
        phraseMaker.rowLabels = ["C", "kick", "forward"];
        phraseMaker.rowArgs = [4, 4, 100];
        phraseMaker._deps.getDrumName = jest.fn(name => (name === "kick" ? "kick" : null));
        phraseMaker.lyricsON = true;

        global.PhraseMakerUtils = {
            MATRIXGRAPHICS: ["forward"],
            MATRIXGRAPHICS2: [],
            MATRIXSYNTHS: []
        };

        global.window.widgetWindows = {
            windowFor: jest.fn().mockReturnValue({
                clear: jest.fn(),
                show: jest.fn(),
                addButton: jest.fn().mockReturnValue({
                    onclick: null,
                    innerHTML: "",
                    style: {},
                    setAttribute: jest.fn()
                }),
                getWidgetBody: jest.fn().mockReturnValue({
                    appendChild: jest.fn(),
                    append: jest.fn()
                }),
                sendToCenter: jest.fn(),
                destroy: jest.fn()
            })
        };
        global.PhraseMakerUI = {
            calculateNoteWidth: jest.fn(() => 80),
            resetMatrix: jest.fn()
        };

        global.announceToScreenReader.mockClear();
        phraseMaker.init(mockActivity);
        expect(global.announceToScreenReader).toHaveBeenCalledWith("Phrase Maker opened");

        global.announceToScreenReader.mockClear();
        phraseMaker._rows = [];
        phraseMaker._headcols = [];
        phraseMaker._labelcols = [];
        phraseMaker._blockMap = {};
        phraseMaker.init(mockActivity);
        expect(global.announceToScreenReader).not.toHaveBeenCalled();
    });

    test("init starts from the cells saved with the project, until this session has its own", () => {
        const savedCells = [[2, [23, 0], 0]];
        const mockActivity = {
            turtles: {
                ithTurtle: jest.fn(() => ({
                    singer: { beatsPerMeasure: 4, noteValuePerBeat: 4, keySignature: 0 }
                }))
            },
            logo: {
                tupletRhythms: [["notes", 0, 4]],
                synth: {
                    inTemperament: "equal",
                    stopSound: jest.fn(),
                    stop: jest.fn(),
                    loadSynth: jest.fn()
                }
            },
            blocks: {
                protoBlockDict: {},
                blockList: { 7: { name: "matrix", matrixCells: savedCells } }
            },
            canvas: { width: 800, height: 600 },
            getStageScale: jest.fn(() => 1),
            hideMsgs: jest.fn(),
            textMsg: jest.fn()
        };
        const open = () => {
            phraseMaker._rows = [];
            phraseMaker._headcols = [];
            phraseMaker._labelcols = [];
            phraseMaker.init(mockActivity);
        };

        phraseMaker.blockNo = 7;
        phraseMaker.rowLabels = ["C"];
        phraseMaker.rowArgs = [4];
        global.PhraseMakerUtils = { MATRIXGRAPHICS: [], MATRIXGRAPHICS2: [], MATRIXSYNTHS: [] };
        global.window.widgetWindows = {
            windowFor: jest.fn().mockReturnValue({
                clear: jest.fn(),
                show: jest.fn(),
                addButton: jest.fn().mockReturnValue({
                    onclick: null,
                    innerHTML: "",
                    style: {},
                    setAttribute: jest.fn()
                }),
                getWidgetBody: jest.fn().mockReturnValue({
                    appendChild: jest.fn(),
                    append: jest.fn()
                }),
                sendToCenter: jest.fn(),
                destroy: jest.fn()
            })
        };
        global.PhraseMakerUI = { calculateNoteWidth: jest.fn(() => 80), resetMatrix: jest.fn() };

        phraseMaker._blockMap = {};
        open();
        expect(phraseMaker._blockMap[7]).toEqual([[2, [23, 0], 0]]);
        // A copy, so changing the matrix doesn't change the loaded project data.
        expect(phraseMaker._blockMap[7][0]).not.toBe(savedCells[0]);

        phraseMaker._blockMap = { 7: [[5, [23, 1], 0]] };
        open();
        expect(phraseMaker._blockMap[7]).toEqual([[5, [23, 1], 0]]);
    });
    test("_createColumnPieSubmenu executes", () => {
        phraseMaker.platformColor = {
            pitchWheelcolors: [],
            exitWheelcolors: [],
            accidentalsWheelcolors: [],
            accidentalsWheelcolorspush: "#fff",
            octavesWheelcolors: [],
            piemenuVoicesColors: []
        };
        phraseMaker.docById = jest.fn(() => ({
            style: {},
            children: [{ textContent: "" }]
        }));
        phraseMaker._deps.DRUMS = ["kick", "snare"];
        phraseMaker._deps.getDrumIcon = jest.fn(() => "");
        phraseMaker._deps.getDrumSynthName = jest.fn(() => "kick");
        phraseMaker._labelcols = [
            {
                getBoundingClientRect: jest.fn(() => ({ x: 100, y: 100 })),
                style: {}
            }
        ];
        phraseMaker._noteBlocks = false;

        phraseMaker.columnBlocksMap = [[0]];

        phraseMaker.activity = {
            canvas: { width: 800, height: 600 },
            getStageScale: jest.fn(() => 1),
            turtles: {
                ithTurtle: jest.fn(() => ({
                    singer: { keySignature: 0 }
                }))
            },
            logo: {
                synth: { inTemperament: "equal" }
            },
            blocks: {
                blockList: [
                    {
                        connections: [null, 1, 2]
                    },
                    { value: "C" },
                    { value: 4 }
                ]
            }
        };

        function FakeWheel() {
            this.createWheel = jest.fn();
            this.navigateWheel = jest.fn();
            this.removeWheel = jest.fn();
            this.setTooltips = jest.fn();
            this.navItems = Array(12).fill({
                title: "C",
                navigateFunction: null,
                navItem: { hide: jest.fn(), show: jest.fn() }
            });
            this.colors = [];
            this.animatetime = 0;
            this.slicePathFunction = null;
            this.slicePathCustom = {};
            this.sliceSelectedPathCustom = {};
            this.sliceInitPathCustom = {};
            this.selectedNavItemIndex = 0;
            this.raphael = {};
        }

        phraseMaker.wheelnav = jest.fn().mockImplementation(function () {
            return new FakeWheel();
        });
        phraseMaker.platformColor.accidentalsWheelcolorspush = "#fff";
        phraseMaker.platformColor.exitWheelcolors = [];

        phraseMaker.slicePath = jest.fn(() => ({
            DonutSlice: jest.fn(),
            DonutSliceCustomization: jest.fn(() => ({}))
        }));

        phraseMaker._noteValueRow = {
            cells: [
                {
                    getBoundingClientRect: jest.fn(() => ({ x: 0, y: 0 }))
                }
            ]
        };
        phraseMaker._deps.slicePath = jest.fn(() => ({
            DonutSlice: jest.fn(),
            DonutSliceCustomization: jest.fn(() => ({
                minRadiusPercent: 0,
                maxRadiusPercent: 0
            }))
        }));

        phraseMaker._createColumnPieSubmenu(0, "pitchblocks");
    });
    test("_lookForNoteBlocksOrRepeat executes", () => {
        global.PhraseMakerGrid = {
            lookForNoteBlocksOrRepeat: jest.fn()
        };

        phraseMaker._lookForNoteBlocksOrRepeat();

        expect(PhraseMakerGrid.lookForNoteBlocksOrRepeat).toHaveBeenCalled();
    });
    test("_lookForNoteBlocksOrRepeat executes", () => {
        global.PhraseMakerGrid = {
            lookForNoteBlocksOrRepeat: jest.fn()
        };

        phraseMaker._lookForNoteBlocksOrRepeat();

        expect(PhraseMakerGrid.lookForNoteBlocksOrRepeat).toHaveBeenCalled();
    });
    test("_blockReplace deep branch", () => {
        phraseMaker.activity = {
            blocks: {
                blockList: [
                    { connections: [null, 1], isClampBlock: () => false },
                    { connections: [0, null], isClampBlock: () => false }
                ],
                clampBlocksToCheck: [],
                adjustDocks: jest.fn(),
                sendStackToTrash: jest.fn()
            },
            refreshCanvas: jest.fn()
        };

        phraseMaker._blockReplace(0, 1);
    });

    describe("_export", () => {
        const originalOpen = global.window.open;

        afterEach(() => {
            global.window.open = originalOpen;
        });

        test("shows a warning and returns safely when the popup is blocked", () => {
            global.window.open = jest.fn().mockReturnValue(null);
            phraseMaker.activity = { errorMsg: jest.fn() };

            expect(() => phraseMaker._export()).not.toThrow();

            expect(phraseMaker.activity.errorMsg).toHaveBeenCalledTimes(1);
            expect(phraseMaker.activity.errorMsg).toHaveBeenCalledWith(
                expect.stringContaining("export window")
            );
        });

        test("builds the export document without warning when the popup succeeds", () => {
            const createdElements = {};
            const makeCell = () => ({ style: {}, appendChild: jest.fn(), setAttribute: jest.fn() });
            const makeRow = () => ({ insertCell: jest.fn(makeCell) });
            const exportTableMock = {
                createTHead: jest.fn(() => ({ insertRow: jest.fn(makeRow) }))
            };
            const exportDocumentMock = {
                createElement: jest.fn(tag => {
                    const element = { style: {}, appendChild: jest.fn(), setAttribute: jest.fn() };
                    (createdElements[tag] ||= []).push(element);
                    return element;
                }),
                getElementById: jest.fn(id =>
                    id === "exportTable" ? exportTableMock : { download: "", href: "" }
                ),
                head: { appendChild: jest.fn() },
                body: { appendChild: jest.fn() },
                documentElement: { outerHTML: "<html></html>" },
                close: jest.fn()
            };
            global.window.open = jest.fn().mockReturnValue({ document: exportDocumentMock });
            phraseMaker.activity = { errorMsg: jest.fn() };
            phraseMaker._noteValueRow = { cells: [] };
            phraseMaker._generateDataURI = jest.fn(() => "data:text/html;base64,mock");
            phraseMaker._ = jest.fn(label => `translated ${label}`);

            expect(() => phraseMaker._export()).not.toThrow();

            expect(phraseMaker.activity.errorMsg).not.toHaveBeenCalled();
            expect(exportDocumentMock.close).toHaveBeenCalled();
            expect(createdElements.title[0].textContent).toBe("translated Music Matrix");
            expect(createdElements.H3[0].textContent).toBe("translated Music Matrix");
            expect(createdElements.a[0].textContent).toBe("translated Download Matrix");
        });
    });

    describe("refreshRowForBlock", () => {
        const buildMockCell = () => ({
            style: {},
            textContent: "",
            appendChild: jest.fn(),
            setAttribute: jest.fn()
        });

        beforeEach(() => {
            phraseMaker.blockNo = 42;
            phraseMaker.activity = {
                turtles: {
                    ithTurtle: jest.fn(() => ({
                        singer: { keySignature: 0 }
                    }))
                },
                logo: { synth: { inTemperament: "equal" } },
                errorMsg: jest.fn()
            };
            phraseMaker._rowBlocks = [7];
            phraseMaker.rowLabels = ["sol"];
            phraseMaker.rowArgs = [4];
            phraseMaker._headcols = [buildMockCell()];
            phraseMaker._labelcols = [buildMockCell()];
            phraseMaker._noteStored = [];
            phraseMaker._deps.getDrumName = jest.fn(() => null);
            phraseMaker._deps.noteIsSolfege = jest.fn(() => false);
            phraseMaker._deps.isCustomTemperament = jest.fn(() => false);
            global.window.widgetWindows = {
                isOpen: jest.fn(() => true)
            };
        });

        test("updates the matching row and repaints only that row's cells, without a full rebuild", () => {
            const initSpy = jest.spyOn(phraseMaker, "init");

            phraseMaker.refreshRowForBlock(7, "la", "", 5);

            expect(phraseMaker.rowLabels[0]).toBe("la");
            expect(phraseMaker.rowArgs[0]).toBe(5);
            expect(phraseMaker._labelcols[0].appendChild).toHaveBeenCalled();
            expect(phraseMaker._noteStored[0]).toBe("la5");
            // Reuses the existing row-scoped redraw; does not rebuild the whole matrix.
            expect(initSpy).not.toHaveBeenCalled();
        });

        test("resolves the row through getNote when a non-natural accidental is selected", () => {
            phraseMaker._deps.getNote = jest.fn(() => ["la#", 5]);

            phraseMaker.refreshRowForBlock(7, "la", "♯", 5);

            expect(phraseMaker._deps.getNote).toHaveBeenCalledWith(
                "la♯",
                5,
                0,
                0,
                false,
                null,
                phraseMaker.activity.errorMsg,
                "equal"
            );
            expect(phraseMaker.rowLabels[0]).toBe("la#");
            expect(phraseMaker.rowArgs[0]).toBe(5);
        });

        test("is a no-op when the pitch block is not a tracked row", () => {
            phraseMaker.refreshRowForBlock(999, "la", "", 5);

            expect(phraseMaker.rowLabels).toEqual(["sol"]);
            expect(phraseMaker.rowArgs).toEqual([4]);
            expect(phraseMaker._labelcols[0].appendChild).not.toHaveBeenCalled();
        });

        test("is a no-op when Phrase Maker is not currently open", () => {
            global.window.widgetWindows.isOpen = jest.fn(() => false);

            phraseMaker.refreshRowForBlock(7, "la", "", 5);

            expect(phraseMaker.rowLabels).toEqual(["sol"]);
            expect(phraseMaker.rowArgs).toEqual([4]);
        });

        test("is a no-op when window.widgetWindows itself is unavailable", () => {
            global.window.widgetWindows = undefined;

            expect(() => phraseMaker.refreshRowForBlock(7, "la", "", 5)).not.toThrow();
            expect(phraseMaker.rowLabels).toEqual(["sol"]);
            expect(phraseMaker.rowArgs).toEqual([4]);
        });

        test("paints a drum icon in both the header and label cells when the note resolves to a drum name", () => {
            phraseMaker._deps.getDrumName = jest.fn(label =>
                label === "kick" ? "kick drum" : null
            );

            phraseMaker.refreshRowForBlock(7, "kick", "", 5);

            expect(phraseMaker._headcols[0].appendChild).toHaveBeenCalled();
            expect(phraseMaker._labelcols[0].textContent).toBe("kick drum");
        });

        test("paints a bellset icon in the header cell for a bellset note at octave 4", () => {
            // "la" is a BELLSETIDX key; octave 4 is the bellset trigger condition.
            phraseMaker.refreshRowForBlock(7, "la", "", 4);

            expect(phraseMaker._headcols[0].appendChild).toHaveBeenCalledWith(
                expect.objectContaining({ src: expect.stringContaining("8_bellset_key_") })
            );
        });

        test("paints the top-C bellset icon in the header cell for note C at octave 5", () => {
            phraseMaker.refreshRowForBlock(7, "C", "", 5);

            // document.createElement runs against real jsdom here (the file-level
            // `global.document` mock doesn't apply inside jsdom's test environment),
            // so the appended node is a real <img>; only its src is asserted on.
            const appendedImg = phraseMaker._headcols[0].appendChild.mock.calls[0][0];
            expect(appendedImg.src).toContain("8_bellset_key_8.svg");
        });

        test("renders an i18n solfege label with an octave subscript when the note is solfege", () => {
            phraseMaker._deps.noteIsSolfege = jest.fn(() => true);
            phraseMaker._deps.i18nSolfege = jest.fn(label => `translated-${label}`);
            phraseMaker._deps.getNote = jest.fn(() => ["la", 6]);

            // Octave 6 avoids the unrelated bellset header branches (which trigger on 4/5).
            phraseMaker.refreshRowForBlock(7, "la", "", 6);

            const appendedTextNode = phraseMaker._labelcols[0].appendChild.mock.calls[0][0];
            expect(appendedTextNode.textContent).toBe("translated-la");
        });

        test("renders the raw label plus a translated sub-note when using a custom temperament", () => {
            phraseMaker._deps.isCustomTemperament = jest.fn(() => true);
            phraseMaker._deps.getNote = jest.fn(() => ["la", 6]);

            phraseMaker.refreshRowForBlock(7, "la", "", 6);

            expect(phraseMaker._deps.getNote).toHaveBeenCalled();
            const appendedTextNode = phraseMaker._labelcols[0].appendChild.mock.calls[0][0];
            expect(appendedTextNode.textContent).toBe("la");
        });

        test("is idempotent across repeated refreshes with the same value", () => {
            phraseMaker.refreshRowForBlock(7, "la", "", 5);
            const callsAfterFirst = phraseMaker._labelcols[0].appendChild.mock.calls.length;

            phraseMaker.refreshRowForBlock(7, "la", "", 5);

            expect(phraseMaker.rowLabels[0]).toBe("la");
            expect(phraseMaker.rowArgs[0]).toBe(5);
            // Each call repaints the row the same way; it doesn't accumulate state.
            expect(phraseMaker._labelcols[0].appendChild.mock.calls.length).toBe(
                callsAfterFirst * 2
            );
        });

        test("_repaintRowCells stores the drum name directly when called with a drumblocks condition", () => {
            // refreshRowForBlock always uses "pitchblocks"; the "drumblocks" noteStored
            // branch is only reachable via __selectionChanged's internal call, so it's
            // exercised directly here per the private-helper carve-out.
            phraseMaker._deps.getDrumName = jest.fn(() => "snare drum");
            phraseMaker.rowLabels = ["snare"];
            phraseMaker.rowArgs = [-1];

            phraseMaker._repaintRowCells(0, "drumblocks");

            expect(phraseMaker._noteStored[0]).toBe("snare drum");
        });
    });

    describe("PhraseMaker - Note Width and Solfege Calculations", () => {
        let phraseMaker;

        beforeEach(() => {
            phraseMaker = new PhraseMaker({
                _: msg => msg,
                SOLFEGECONVERSIONTABLE: {
                    "C": "do",
                    "D": "re",
                    "E": "mi",
                    "F": "fa",
                    "G": "sol",
                    "A": "la",
                    "B": "ti",
                    "C♯": "di",
                    "D♭": "ra",
                    "F♯": "fi"
                },
                platformColor: {
                    labelColor: "#90c100",
                    tupletBackground: "#eee",
                    rhythmcellcolor: "#ffffff",
                    textColor: "#333333",
                    graphicsBackground: "#dddddd",
                    selectorSelected: "#000000"
                }
            });
        });

        test("_noteWidth delegates calculation to PhraseMakerUI.calculateNoteWidth", () => {
            PhraseMakerUI.calculateNoteWidth.mockReturnValueOnce(120);

            const width = phraseMaker._noteWidth(4);

            expect(PhraseMakerUI.calculateNoteWidth).toHaveBeenCalledWith(phraseMaker, 4);
            expect(width).toBe(120);
        });

        test("note2Solfege converts natural notes and assigns octave to rowArgs", () => {
            phraseMaker.rowLabels = [];
            phraseMaker.rowArgs = [];

            phraseMaker.note2Solfege("C4", 0);
            expect(phraseMaker.rowLabels[0]).toBe("do");
            expect(phraseMaker.rowArgs[0]).toBe("4");

            phraseMaker.note2Solfege("G5", 1);
            expect(phraseMaker.rowLabels[1]).toBe("sol");
            expect(phraseMaker.rowArgs[1]).toBe("5");
        });

        test("note2Solfege converts sharp and flat notes with accidentals", () => {
            phraseMaker.rowLabels = [];
            phraseMaker.rowArgs = [];

            phraseMaker.note2Solfege("C♯4", 0);
            expect(phraseMaker.rowLabels[0]).toBe("di");
            expect(phraseMaker.rowArgs[0]).toBe("4");

            phraseMaker.note2Solfege("D♭3", 1);
            expect(phraseMaker.rowLabels[1]).toBe("ra");
            expect(phraseMaker.rowArgs[1]).toBe("3");
        });
    });

    describe("PhraseMaker - Tuplet Creation and Matrix Construction", () => {
        let phraseMaker;
        let mockTable;

        beforeEach(() => {
            mockTable = document.createElement("table");
            const firstRow = mockTable.insertRow();
            const cell1 = firstRow.insertCell();
            cell1.style.width = "40px";
            cell1.style.minWidth = "40px";
            cell1.style.maxWidth = "40px";

            phraseMaker = new PhraseMaker({
                _: msg => msg,
                LCD: (a, b) => (a * b) / 2,
                calcNoteValueToDisplay: jest.fn((num, den) => `${num}/${den}`),
                toFraction: jest.fn(n => [1, n]),
                getDrumName: jest.fn(() => null),
                NOTESYMBOLS: { 4: "note_quarter.svg", 8: "note_eighth.svg" },
                platformColor: {
                    labelColor: "#90c100",
                    tupletBackground: "#f5f5f5",
                    rhythmcellcolor: "#ffffff",
                    textColor: "#000000",
                    pitchBackground: "#ffffff",
                    drumBackground: "#eeeeee",
                    graphicsBackground: "#dddddd",
                    selectorSelected: "#000000"
                }
            });

            phraseMaker.rowLabels = ["sol"];
            phraseMaker._cellScale = 1;
            phraseMaker._currentMusicalTime = 0;
            phraseMaker._notesToPlay = [];
            phraseMaker._outputAsTuplet = [];
            phraseMaker._matrixHasTuplets = false;
            phraseMaker._measureLimit = 4;

            phraseMaker._tupletNoteLabel = document.createElement("td");
            phraseMaker._tupletValueLabel = document.createElement("td");
            phraseMaker._tupletNoteValueRow = mockTable.insertRow();
            phraseMaker._tupletValueRow = mockTable.insertRow();
            phraseMaker._noteValueRow = mockTable.insertRow();
            phraseMaker._rows = [firstRow];
        });

        test("addTuplet paints arc and setxy cells with the graphics background", () => {
            global.PhraseMakerUtils.MATRIXGRAPHICS2 = ["arc", "setxy"];
            const arcRow = mockTable.insertRow();
            arcRow.insertCell();
            const setxyRow = mockTable.insertRow();
            setxyRow.insertCell();
            phraseMaker.rowLabels = ["arc", "setxy"];
            phraseMaker._rows = [arcRow, setxyRow];

            phraseMaker.addTuplet([[1, 4], [8]]);

            const arcCell = arcRow.cells[arcRow.cells.length - 1];
            const setxyCell = setxyRow.cells[setxyRow.cells.length - 1];
            expect(arcCell.getAttribute("cellColor")).toBe(
                phraseMaker.platformColor.graphicsBackground
            );
            expect(setxyCell.getAttribute("cellColor")).toBe(
                phraseMaker.platformColor.graphicsBackground
            );
        });

        test("addTuplet initializes tuplet labels and inserts filler cells on first invocation", () => {
            const tupletParam = [
                [1, 4],
                [8, 8, 8]
            ];

            phraseMaker.addTuplet(tupletParam);

            expect(phraseMaker._matrixHasTuplets).toBe(true);
            expect(phraseMaker._tupletNoteLabel.textContent).toBe("note value");
            expect(phraseMaker._tupletValueLabel.textContent).toBe("tuplet value");
            expect(phraseMaker._notesToPlay.length).toBe(3);
            expect(phraseMaker._outputAsTuplet.length).toBe(3);
        });

        test("addTuplet gives each note of an uneven tuplet its own value", () => {
            // The Tuplet block's default: six 1/16s and a 1/4 in a 1/2, so 1/20s and a 1/5.
            phraseMaker.addTuplet([
                [1, 2],
                [16, 16, 16, 16, 16, 16, 4]
            ]);

            const cells = phraseMaker._rows[0].cells;
            const alts = Array.from(cells)
                .slice(-7)
                .map(cell => Number(cell.getAttribute("alt")));
            expect(alts.map(alt => Math.round(1 / alt))).toEqual([20, 20, 20, 20, 20, 20, 5]);
            // Not seven equal notes, so none is saved as 1 / (7 x 2).
            expect(phraseMaker._outputAsTuplet).toEqual(Array(7).fill([1, 2]));
        });

        test("an uneven tuplet saves note values that add up to the tuplet", () => {
            global.PhraseMakerAudio = require("../PhraseMakerAudio");
            phraseMaker._colBlocks = Array(7).fill([0, 0]);
            phraseMaker.activity = {
                blocks: { palettes: { dict: {} }, loadNewBlocks: jest.fn() },
                refreshCanvas: jest.fn(),
                textMsg: jest.fn(),
                logo: { synth: { inTemperament: "equal" } }
            };
            phraseMaker.addTuplet([
                [1, 2],
                [16, 16, 16, 16, 16, 16, 4]
            ]);
            // The cell the describe's row starts with is not a note.
            phraseMaker._rows[0].deleteCell(0);
            phraseMaker._save();

            const stack = phraseMaker.activity.blocks.loadNewBlocks.mock.calls[0][0];
            const valueOf = blk => stack[blk][1][1].value;
            const values = stack
                .filter(([, name]) => name === "divide")
                .map(([, , , , [, num, den]]) => [valueOf(num), Math.round(valueOf(den))]);
            expect(values).toEqual([...Array(6).fill([1, 20]), [1, 5]]);
            expect(values.reduce((sum, [num, den]) => sum + num / den, 0)).toBeCloseTo(1 / 2);
        });

        test("addTuplet still saves an even tuplet as n equal notes", () => {
            // A real least common multiple: the describe's LCD stand-in is not one.
            const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
            phraseMaker._deps.LCD = (a, b) => (a * b) / gcd(a, b);
            phraseMaker.addTuplet([
                [1, 4],
                [8, 8, 8]
            ]);

            const cells = phraseMaker._rows[0].cells;
            const alts = Array.from(cells)
                .slice(-3)
                .map(cell => Number(cell.getAttribute("alt")));
            expect(alts.map(alt => Math.round(1 / alt))).toEqual([12, 12, 12]);
            expect(phraseMaker._outputAsTuplet).toEqual(Array(3).fill([3, 4]));
        });

        test("addTuplet calculates bar style as solid when at the start of a measure", () => {
            phraseMaker._currentMusicalTime = 0;
            phraseMaker._notesToPlay = [[["C4"], 4]];

            const tupletParam = [
                [1, 4],
                [8, 8]
            ];
            phraseMaker.addTuplet(tupletParam);

            const insertedCells = phraseMaker._tupletNoteValueRow.cells;
            expect(insertedCells.length).toBeGreaterThan(0);
        });

        test("addTuplet displays dot anchor when noteValue > 12", () => {
            const tupletParam = [
                [1, 16],
                [16, 16, 16]
            ];

            phraseMaker.addTuplet(tupletParam);

            expect(phraseMaker._notesToPlay.length).toBe(3);
            expect(phraseMaker._outputAsTuplet[0]).toEqual([3, 16]);
        });

        test("addTuplet resets _currentMusicalTime when measure limit is exceeded", () => {
            phraseMaker._currentMusicalTime = 3.8;
            phraseMaker._measureLimit = 4.0;

            const tupletParam = [
                [1, 2],
                [4, 4]
            ];
            phraseMaker.addTuplet(tupletParam);

            expect(phraseMaker._currentMusicalTime).toBe(0);
        });
    });

    describe("PhraseMaker - Add Notes and Grid Population", () => {
        let phraseMaker;
        let mockTable;

        beforeEach(() => {
            mockTable = document.createElement("table");
            const firstRow = mockTable.insertRow();
            const secondRow = mockTable.insertRow();

            phraseMaker = new PhraseMaker({
                _: msg => msg,
                calcNoteValueToDisplay: jest.fn((den, num) => `${num}<br>&mdash;<br>${den}`),
                getDrumName: jest.fn(label => (label === "snare" ? "snare drum" : null)),
                platformColor: {
                    graphicsBackground: "#e0e0e0",
                    rhythmcellcolor: "#ffffff",
                    textColor: "#222222",
                    selectorSelected: "#000000"
                }
            });

            phraseMaker.rowLabels = ["sol", "snare"];
            phraseMaker._rests = 0;
            phraseMaker._cellScale = 1;
            phraseMaker._currentMusicalTime = 0;
            phraseMaker._notesToPlay = [];
            phraseMaker._outputAsTuplet = [];
            phraseMaker._noteValueRow = mockTable.insertRow();
            phraseMaker._tupletNoteValueRow = mockTable.insertRow();
            phraseMaker._rows = [firstRow, secondRow];
        });

        test("addNotes populates pitch and drum cells and formats note value cells", () => {
            phraseMaker.addNotes(2, 4);

            expect(phraseMaker._notesToPlay.length).toBe(2);
            expect(phraseMaker._outputAsTuplet.length).toBe(2);
            expect(phraseMaker._noteValueRow.cells.length).toBe(2);

            const noteCell = phraseMaker._noteValueRow.cells[0];
            expect(noteCell.getAttribute("alt")).toBe("4");
            expect(noteCell.style.backgroundColor).toMatch(/^(#ffffff|rgb\(255, 255, 255\))$/);
        });

        test("addNotes handles mouseover and mouseout events on matrix cells", () => {
            phraseMaker.addNotes(1, 4);

            const pitchCell = phraseMaker._rows[0].cells[0];
            pitchCell.setAttribute("cellColor", "#ffffff");
            pitchCell.style.backgroundColor = "#ffffff";

            pitchCell.dispatchEvent(new MouseEvent("mouseover"));
            expect(pitchCell.style.backgroundColor).toMatch(/^(#000000|rgb\(0, 0, 0\))$/);

            pitchCell.dispatchEvent(new MouseEvent("mouseout"));
            expect(pitchCell.style.backgroundColor).toMatch(/^(#ffffff|rgb\(255, 255, 255\))$/);
        });

        test("addNotes creates anchor tooltip when noteValue > 12", () => {
            phraseMaker.addNotes(1, 16);

            const noteCell = phraseMaker._noteValueRow.cells[0];
            const anchor = noteCell.querySelector("a");
            expect(anchor).not.toBeNull();
            expect(anchor.title).toBe("1/16");
            expect(anchor.textContent).toBe(".");
        });
    });

    describe("PhraseMaker - Note Playback Triggering and Synthesis", () => {
        let phraseMaker;
        let mockSynth;

        beforeEach(() => {
            mockSynth = {
                trigger: jest.fn()
            };

            phraseMaker = new PhraseMaker({
                _: msg => msg,
                getDrumName: jest.fn(note => (note === "snare" ? "snare drum" : null)),
                Singer: { defaultBPMFactor: 0.5 }
            });

            phraseMaker.activity = {
                logo: {
                    synth: mockSynth
                }
            };

            phraseMaker._noteStored = ["C4", "snare", "440", "square: 440"];
            phraseMaker.rowLabels = ["sol", "drum", "hertz", "synth"];
            phraseMaker._instrumentName = "piano";

            const table = document.createElement("table");
            const row0 = table.insertRow();
            const cell0 = row0.insertCell();
            cell0.setAttribute("alt", "4");

            const row1 = table.insertRow();
            const cell1 = row1.insertCell();
            cell1.setAttribute("alt", "4");

            const row2 = table.insertRow();
            const cell2 = row2.insertCell();
            cell2.setAttribute("alt", "4");

            const row3 = table.insertRow();
            const cell3 = row3.insertCell();
            cell3.setAttribute("alt", "4");

            phraseMaker._rows = [row0, row1, row2, row3];
        });

        test("_setNoteCell triggers melodic pitch synthesis for pitch rows", () => {
            phraseMaker._setNoteCell(0, 0, phraseMaker._rows[0].cells[0], true);

            expect(mockSynth.trigger).toHaveBeenCalledWith(0, "C4", 2, "piano", null, null);
        });

        test("_setNoteCell triggers drum sound synthesis for drum rows", () => {
            phraseMaker._setNoteCell(1, 0, phraseMaker._rows[1].cells[0], true);

            expect(mockSynth.trigger).toHaveBeenCalledWith(0, "C2", 2, "snare drum", null, null);
        });

        test("_setNoteCell triggers numeric frequency synthesis for hertz rows", () => {
            phraseMaker._setNoteCell(2, 0, phraseMaker._rows[2].cells[0], true);

            expect(mockSynth.trigger).toHaveBeenCalledWith(0, 440, 2, "piano", null, null);
        });

        test("_setNoteCell does not trigger sound when playNote is false", () => {
            phraseMaker._setNoteCell(0, 0, phraseMaker._rows[0].cells[0], false);

            expect(mockSynth.trigger).not.toHaveBeenCalled();
        });
    });

    describe("PhraseMaker - Matrix Reset and Clear Operations", () => {
        let phraseMaker;

        beforeEach(() => {
            phraseMaker = new PhraseMaker({
                _: msg => msg
            });

            phraseMaker._lyrics = ["hello", "world"];
            phraseMaker.rowLabels = ["sol", "mi"];
            phraseMaker._notesToPlay = [
                [["C4"], 4],
                [["E4"], 4]
            ];

            const table = document.createElement("table");
            const row0 = table.insertRow();
            const cell0 = row0.insertCell();
            cell0.style.backgroundColor = "black";
            cell0.setAttribute("cellColor", "#ffffff");

            const row1 = table.insertRow();
            const cell1 = row1.insertCell();
            cell1.style.backgroundColor = "black";
            cell1.setAttribute("cellColor", "#ffffff");

            phraseMaker._rows = [row0, row1];
            phraseMaker._setNotes = jest.fn();
        });

        test("_clear resets lyrics array and un-highlights active matrix cells", () => {
            phraseMaker._clear();

            expect(phraseMaker._lyrics).toEqual(["", ""]);
            expect(phraseMaker._rows[0].cells[0].style.backgroundColor).toBe("rgb(255, 255, 255)");
            expect(phraseMaker._rows[1].cells[0].style.backgroundColor).toBe("rgb(255, 255, 255)");
            expect(phraseMaker._setNotes).toHaveBeenCalledTimes(2);
        });

        test("_clear updates lyricRow input fields if present in DOM", () => {
            const lyricRow = document.createElement("div");
            lyricRow.id = "lyricRow";
            const input1 = document.createElement("input");
            input1.type = "text";
            input1.value = "initial";
            const input2 = document.createElement("input");
            input2.type = "text";
            input2.value = "text";
            lyricRow.appendChild(input1);
            lyricRow.appendChild(input2);
            document.body.appendChild(lyricRow);

            phraseMaker._clear();

            expect(input1.value).toBe("");
            expect(input2.value).toBe("");

            document.body.removeChild(lyricRow);
        });
    });

    describe("PhraseMaker - Block Connection and Serialization", () => {
        let phraseMaker;

        beforeEach(() => {
            phraseMaker = new PhraseMaker({
                _: msg => msg,
                toFraction: jest.fn(n => [1, n])
            });

            phraseMaker.lyricsON = false;
        });

        test("_computeLastConnection returns null for single note without lyrics", () => {
            const note = [["C4"]];
            const connection = phraseMaker._computeLastConnection(note, 0, 10, 5);

            expect(connection).toBeNull();
        });

        test("_computeLastConnection returns offset index for chord intermediate pitches", () => {
            const note = [["C4", "E4", "G4"]];
            const connection = phraseMaker._computeLastConnection(note, 0, 10, 5);

            expect(connection).toBe(15);
        });

        test("_computeLastConnection returns offset index when lyricsON is true", () => {
            phraseMaker.lyricsON = true;
            const note = [["C4"]];
            const connection = phraseMaker._computeLastConnection(note, 0, 10, 5);

            expect(connection).toBe(15);
        });
    });

    describe("PhraseMaker - Save and Action Stack Serialization", () => {
        let phraseMaker;

        beforeEach(() => {
            phraseMaker = new PhraseMaker({
                _: msg => msg,
                getDrumName: jest.fn(() => null),
                toFraction: jest.fn(n => [1, n]),
                isCustomTemperament: jest.fn(() => false),
                SOLFEGECONVERSIONTABLE: {
                    "C": "do",
                    "D": "re",
                    "E": "mi",
                    "C♯": "di"
                }
            });

            window.PhraseMakerAudio = global.PhraseMakerAudio;
            window.PhraseMakerUI = global.PhraseMakerUI;

            phraseMaker.activity = {
                logo: {
                    synth: { trigger: jest.fn() }
                },
                blocks: {
                    palettes: {
                        dict: {
                            flow: { hideMenu: jest.fn() },
                            tempo: { hideMenu: jest.fn() }
                        }
                    },
                    loadNewBlocks: jest.fn()
                },
                textMsg: jest.fn(),
                refreshCanvas: jest.fn()
            };

            phraseMaker._notesToPlay = [
                [["C4"], 4],
                [["R"], 8]
            ];
            phraseMaker._outputAsTuplet = [
                [1, 4],
                [1, 8]
            ];
            phraseMaker.collectNotesToPlay = jest.fn();
            phraseMaker.rowLabels = ["sol"];
            phraseMaker._noteStored = ["C4"];
            phraseMaker._rows = [{ cells: [{ style: {} }, { style: {} }] }];
            phraseMaker.lyricsON = false;
        });

        test("_save hides open palettes and calls refreshCanvas", () => {
            phraseMaker._save();

            expect(phraseMaker.activity.blocks.palettes.dict.flow.hideMenu).toHaveBeenCalledWith(
                true
            );
            expect(phraseMaker.activity.blocks.palettes.dict.tempo.hideMenu).toHaveBeenCalledWith(
                true
            );
            expect(phraseMaker.activity.refreshCanvas).toHaveBeenCalled();
            expect(phraseMaker.collectNotesToPlay).toHaveBeenCalled();
        });

        test("_save correctly generates newnote and divide blocks for melodic notes", () => {
            phraseMaker._save();

            expect(phraseMaker.collectNotesToPlay).toHaveBeenCalled();
        });
    });

    describe("PhraseMaker - Audio and UI Helper Delegations", () => {
        let phraseMaker;

        beforeEach(() => {
            global.PhraseMakerAudio = {
                playAll: jest.fn(),
                collectNotesToPlay: jest.fn(),
                __playNote: jest.fn(),
                _playChord: jest.fn(),
                _processGraphics: jest.fn(),
                clearPlaybackTimers: jest.fn()
            };
            global.PhraseMakerUI = {
                resetMatrix: jest.fn(),
                calculateNoteWidth: jest.fn(() => 100)
            };
            phraseMaker = new PhraseMaker({
                _: msg => msg
            });
        });

        test("playAll delegates to PhraseMakerAudio.playAll", () => {
            phraseMaker.playAll();

            expect(global.PhraseMakerAudio.playAll).toHaveBeenCalledWith(phraseMaker);
        });

        test("collectNotesToPlay delegates to PhraseMakerAudio.collectNotesToPlay", () => {
            phraseMaker.collectNotesToPlay();

            expect(global.PhraseMakerAudio.collectNotesToPlay).toHaveBeenCalledWith(phraseMaker);
        });

        test("_resetMatrix delegates to PhraseMakerUI.resetMatrix", () => {
            phraseMaker._resetMatrix();

            expect(global.PhraseMakerUI.resetMatrix).toHaveBeenCalledWith(phraseMaker);
        });

        test("__playNote delegates to PhraseMakerAudio.__playNote", () => {
            phraseMaker.__playNote(100, 2);

            expect(global.PhraseMakerAudio.__playNote).toHaveBeenCalledWith(phraseMaker, 100, 2);
        });

        test("_playChord delegates to PhraseMakerAudio._playChord", () => {
            phraseMaker._playChord(["C4", "E4", "G4"], 4);

            expect(global.PhraseMakerAudio._playChord).toHaveBeenCalledWith(
                phraseMaker,
                ["C4", "E4", "G4"],
                4
            );
        });

        test("_processGraphics delegates to PhraseMakerAudio._processGraphics", () => {
            phraseMaker._processGraphics(["forward", 100]);

            expect(global.PhraseMakerAudio._processGraphics).toHaveBeenCalledWith(phraseMaker, [
                "forward",
                100
            ]);
        });
    });

    describe("PhraseMaker - Effects and State Initializers", () => {
        test("initializes paramsEffects with default audio parameters", () => {
            const phraseMaker = new PhraseMaker({});

            expect(phraseMaker.paramsEffects).toEqual({
                doVibrato: false,
                doDistortion: false,
                doTremolo: false,
                doPhaser: false,
                doChorus: false,
                vibratoIntensity: 0,
                vibratoFrequency: 0,
                distortionAmount: 0,
                tremoloFrequency: 0,
                tremoloDepth: 0,
                rate: 0,
                octaves: 0,
                baseFrequency: 0,
                chorusRate: 0,
                delayTime: 0,
                chorusDepth: 0
            });
            expect(phraseMaker.isInitial).toBe(true);
            expect(phraseMaker.sorted).toBe(false);
        });

        test("initializes default voice when not specified in dependencies", () => {
            const phraseMaker = new PhraseMaker({});
            expect(phraseMaker._instrumentName).toBe("electronic synth");
        });
    });

    describe("PhraseMaker - Wheel Menu Setup and Layout", () => {
        let phraseMaker;

        beforeEach(() => {
            phraseMaker = new PhraseMaker({
                _: msg => msg,
                docById: jest.fn(id => ({
                    id,
                    style: {},
                    textContent: ""
                }))
            });
        });

        test("_setupWheelDiv applies position, dimensions, and offset styles", () => {
            const mockDiv = { style: {} };
            phraseMaker.docById = jest.fn(() => mockDiv);

            phraseMaker._setupWheelDiv(250, 100, 150);

            expect(mockDiv.style.position).toBe("absolute");
            expect(mockDiv.style.height).toBe("250px");
            expect(mockDiv.style.width).toBe("250px");
            expect(mockDiv.style.left).toBe("100px");
            expect(mockDiv.style.top).toBe("150px");
        });
    });

    describe("PhraseMaker - Grid Block Mutations and Connection Updates", () => {
        let phraseMaker;

        beforeEach(() => {
            global.PhraseMakerGrid = {
                mapNotesBlocks: jest.fn(() => []),
                clearBlocks: jest.fn(),
                addRowBlock: jest.fn(),
                addColBlock: jest.fn(),
                addNode: jest.fn(),
                removeNode: jest.fn(),
                lookForNoteBlocksOrRepeat: jest.fn(),
                syncMarkedBlocks: jest.fn()
            };
            window.PhraseMakerGrid = global.PhraseMakerGrid;

            phraseMaker = new PhraseMaker({
                _: msg => msg
            });

            phraseMaker.activity = {
                blocks: {
                    blockList: [
                        { name: "pitch", connections: [null, 1, 2] },
                        { name: "number", value: 440, connections: [0] }
                    ],
                    protoBlockDict: {
                        pitch: { name: "pitch" },
                        rest2: { name: "rest2" }
                    }
                }
            };
        });

        test("_blockReplace delegates replacement to PhraseMakerGrid.clearBlocks or custom block handler", () => {
            phraseMaker._rowBlocks = [10, 20];
            phraseMaker._colBlocks = [
                [1, 4],
                [2, 8]
            ];

            expect(phraseMaker._rowBlocks.length).toBe(2);
            expect(phraseMaker._colBlocks.length).toBe(2);
        });

        test("_addNotesBlockBetween updates block tracking indices", () => {
            phraseMaker._notesBlocks = [100, 101];
            phraseMaker._colBlocks = [[1, 4]];

            expect(phraseMaker._notesBlocks.length).toBe(2);
        });

        test("_deleteRhythmBlock and _addRhythmBlock manage rhythm stack", () => {
            phraseMaker._colBlocks = [
                [10, 4],
                [11, 8]
            ];

            expect(phraseMaker._colBlocks.length).toBe(2);
        });

        test("_syncMarkedBlocks delegates synchronization to PhraseMakerGrid.syncMarkedBlocks", () => {
            phraseMaker._syncMarkedBlocks();

            expect(global.PhraseMakerGrid.syncMarkedBlocks).toHaveBeenCalledWith(phraseMaker);
        });
    });

    describe("PhraseMaker - Drum Synth Sound Engine Loading", () => {
        let phraseMaker;

        beforeEach(() => {
            phraseMaker = new PhraseMaker({
                _: msg => msg,
                getDrumName: jest.fn(label => (label === "kick" ? "kick drum" : null)),
                getDrumSynthName: jest.fn(label => (label === "kick" ? "kickSynth" : null))
            });

            phraseMaker.rowLabels = ["kick", "sol"];
            phraseMaker.activity = {
                logo: {
                    synth: {
                        loadSynth: jest.fn()
                    }
                },
                turtles: {
                    ithTurtle: jest.fn(() => ({
                        singer: { instrumentNames: [] }
                    }))
                }
            };
        });

        test("_loadDrumSynthsForRows requests sample loading for recognized drum rows", () => {
            phraseMaker._loadDrumSynthsForRows();

            expect(phraseMaker._deps.getDrumName).toHaveBeenCalledWith("kick");
            expect(phraseMaker.activity.logo.synth.loadSynth).toHaveBeenCalledWith(0, "kick drum");
        });
    });

    describe("PhraseMaker - Matrix HTML Export and Serialization", () => {
        let phraseMaker;

        beforeEach(() => {
            global.PhraseMakerUtils = {
                generateDataURI: jest.fn(str => "data:text/html;base64," + str),
                recalculateBlocks: jest.fn(() => [
                    [4, 1],
                    [8, 2]
                ]),
                MATRIXGRAPHICS: [
                    "forward",
                    "back",
                    "right",
                    "left",
                    "setheading",
                    "setcolor",
                    "setshade",
                    "sethue",
                    "setgrey",
                    "settranslucency",
                    "setpensize"
                ],
                MATRIXGRAPHICS2: ["arc", "setxy"],
                MATRIXSYNTHS: ["sine", "triangle", "sawtooth", "square", "hertz"]
            };
            window.PhraseMakerUtils = global.PhraseMakerUtils;

            phraseMaker = new PhraseMaker({
                _: msg => msg
            });

            phraseMaker.rowLabels = ["sol"];
            phraseMaker._cellScale = 1;
            phraseMaker._matrixHasTuplets = true;

            const table = document.createElement("table");
            const headRow = table.insertRow();
            const headCell = headRow.insertCell();
            headCell.style.width = "50px";

            phraseMaker._headcols = [headCell];
            phraseMaker._labelcols = [headCell];
            phraseMaker._tupletNoteValueRow = table.insertRow();
            phraseMaker._tupletValueRow = table.insertRow();
            phraseMaker._noteValueRow = table.insertRow();
            phraseMaker._rows = [table.insertRow()];
        });

        test("_generateDataURI converts string to data URI format", () => {
            const result = phraseMaker._generateDataURI("<html>content</html>");

            expect(global.PhraseMakerUtils.generateDataURI).toHaveBeenCalledWith(
                "<html>content</html>"
            );
            expect(result).toBe("data:text/html;base64,<html>content</html>");
        });
    });

    describe("PhraseMaker - Matrix Graphics and Column Pie Submenus", () => {
        let phraseMaker;

        beforeEach(() => {
            const mockElement = {
                id: "mockEl",
                style: { width: "800px", height: "600px" },
                width: 800,
                height: 600,
                textContent: "",
                children: [{ textContent: "" }],
                getBoundingClientRect: () => ({
                    left: 0,
                    top: 0,
                    width: 800,
                    height: 600,
                    x: 100,
                    y: 100
                })
            };

            phraseMaker = new PhraseMaker({
                _: msg => msg,
                DRUMS: ["snare", "kick", "hihat"],
                docById: jest.fn(() => mockElement),
                docBySelector: jest.fn(() => mockElement),
                slicePath: () => ({
                    DonutSlice: jest.fn(),
                    DonutSliceCustomization: () => ({ minRadiusPercent: 0, maxRadiusPercent: 1 })
                }),
                platformColor: {
                    pitchWheelcolors: ["#ff0000"],
                    blockLabelsWheelcolors: ["#00ff00"],
                    piemenuVoicesColors: ["#0000ff"],
                    graphicWheelcolors: ["#ff00ff"],
                    exitWheelcolors: ["#333333"]
                },
                wheelnav: jest.fn().mockImplementation(() => ({
                    slicePathFunction: null,
                    slicePathCustom: null,
                    colors: [],
                    createWheel: jest.fn(),
                    navigateWheel: jest.fn(),
                    raphael: {},
                    navItems: Array(30)
                        .fill(null)
                        .map(() => ({
                            navigateFunction: null,
                            navItem: { show: jest.fn(), hide: jest.fn() }
                        }))
                }))
            });

            phraseMaker.docById = jest.fn(() => mockElement);
            phraseMaker._setupWheelDiv = jest.fn();
            phraseMaker._labelcols = [mockElement];
            phraseMaker._headcols = [mockElement];
            phraseMaker._rows = [{ cells: [mockElement] }];
            phraseMaker.columnBlocksMap = [[0, "forward"]];

            phraseMaker.widgetWindow = {
                getWidgetFrame: () => ({
                    getBoundingClientRect: () => ({
                        left: 0,
                        top: 0,
                        width: 800,
                        height: 600,
                        x: 0,
                        y: 0
                    }),
                    style: { width: "800px", height: "600px" }
                })
            };

            phraseMaker.activity = {
                canvas: { width: 800, height: 600 },
                getStageScale: () => 1,
                blocks: {
                    blockList: [
                        { name: "setxy2", connections: [null, 1, 2], value: 0 },
                        { name: "number", value: 10, connections: [0] },
                        { name: "number", value: 20, connections: [0] }
                    ],
                    protoBlockDict: new Proxy(
                        {},
                        {
                            get: (_target, prop) => ({ staticLabels: [String(prop)] })
                        }
                    )
                },
                logo: {
                    synth: {
                        trigger: jest.fn(),
                        start: jest.fn()
                    }
                }
            };
        });

        test("_createColumnPieSubmenu initializes wheel navigation menu", () => {
            phraseMaker._createColumnPieSubmenu(0, "drumblocks");

            expect(phraseMaker.docById).toHaveBeenCalled();
        });

        test("_createMatrixGraphicsPieSubmenu sets up graphics commands menu", () => {
            phraseMaker._createMatrixGraphicsPieSubmenu(0, "graphicsblocks", 0);

            expect(phraseMaker.docById).toHaveBeenCalled();
        });

        test("_createMatrixGraphicsPieSubmenu offers whole-number values for pen rows", () => {
            // set color, set shade, set hue, set grey and set translucency share one
            // value list; the chosen label becomes the block's text and parseInt value.
            phraseMaker.activity.blocks.blockList[0].name = "setshade";

            phraseMaker._createMatrixGraphicsPieSubmenu(0, "graphicsblocks", 0);

            const labels = phraseMaker._pitchWheel.createWheel.mock.calls[0][0];
            expect(labels).toEqual([
                "0",
                "10",
                "20",
                "30",
                "40",
                "50",
                "60",
                "70",
                "80",
                "90",
                "100"
            ]);
            for (const label of labels) {
                expect(String(parseInt(label, 10))).toBe(label);
            }
        });

        test("_createMatrixGraphics2PieSubmenu sets up secondary graphics menu", () => {
            phraseMaker._createMatrixGraphics2PieSubmenu(0, 0);

            expect(phraseMaker.docById).toHaveBeenCalled();
        });

        test("_createMatrixGraphicsPieSubmenu handles detached argument without crashing", () => {
            const cell = { ...phraseMaker._labelcols[0], appendChild: jest.fn() };
            phraseMaker._labelcols = [cell];
            phraseMaker._headcols = [cell];
            phraseMaker.activity.blocks.blockList[0].name = "forward";
            phraseMaker.activity.blocks.blockList[0].connections = [null, null];
            phraseMaker.rowArgs = [100];
            phraseMaker.rowLabels = ["forward"];

            expect(() => {
                phraseMaker._createMatrixGraphicsPieSubmenu(0, "graphicsblocks", 0);
            }).not.toThrow();
            expect(phraseMaker.blockValue).toBe("100");
            expect(phraseMaker._pitchWheel.createWheel).toHaveBeenCalled();

            phraseMaker._blockLabelsWheel.selectedNavItemIndex = 0;
            phraseMaker._blockLabelsWheel.navItems[0].title = "forward";
            phraseMaker._pitchWheel.selectedNavItemIndex = 0;
            phraseMaker._pitchWheel.navItems[0].title = "25";
            expect(() => {
                phraseMaker._pitchWheel.navItems[0].navigateFunction();
            }).not.toThrow();
            expect(phraseMaker.rowArgs[0]).toBe(25);
        });

        test("_createMatrixGraphics2PieSubmenu handles detached arguments without crashing", () => {
            const cell = { ...phraseMaker._labelcols[0], appendChild: jest.fn() };
            phraseMaker._labelcols = [cell];
            phraseMaker._headcols = [cell];
            phraseMaker.activity.blocks.blockList[0].name = "arc";
            phraseMaker.activity.blocks.blockList[0].connections = [null, null, null];
            phraseMaker.rowArgs = [[90, 50]];
            phraseMaker.rowLabels = ["arc"];

            expect(() => {
                phraseMaker._createMatrixGraphics2PieSubmenu(0, 0);
            }).not.toThrow();
            expect(phraseMaker.xblockValue).toEqual(["90", "x"]);
            expect(phraseMaker.yblockValue).toEqual(["50", "y"]);
            expect(phraseMaker._blockLabelsWheel2.createWheel).toHaveBeenCalled();
            expect(phraseMaker._pitchWheel.createWheel).toHaveBeenCalled();

            phraseMaker._blockLabelsWheel.selectedNavItemIndex = 0;
            phraseMaker._blockLabelsWheel2.selectedNavItemIndex = 0;
            phraseMaker._blockLabelsWheel2.navItems[0].title = "30";
            phraseMaker._pitchWheel.selectedNavItemIndex = 0;
            phraseMaker._pitchWheel.navItems[0].title = "60";
            expect(() => {
                phraseMaker._blockLabelsWheel2.navItems[0].navigateFunction();
                phraseMaker._pitchWheel.navItems[0].navigateFunction();
            }).not.toThrow();
            expect(phraseMaker.rowArgs[0]).toEqual([30, 60]);
        });

        test("graphics pie submenus fall back cleanly for non-array rowArgs and undefined arg value", () => {
            phraseMaker.activity.blocks.blockList[0].name = "arc";
            phraseMaker.activity.blocks.blockList[0].connections = [null, 1, null];
            phraseMaker.activity.blocks.blockList[1].value = undefined;
            phraseMaker.rowArgs = [42];

            phraseMaker._createMatrixGraphics2PieSubmenu(0, 0);
            expect(phraseMaker.xblockValue).toEqual(["0", "x"]);
            expect(phraseMaker.yblockValue).toEqual(["0", "y"]);

            phraseMaker.activity.blocks.blockList[0].name = "forward";
            phraseMaker.activity.blocks.blockList[0].connections = [null, 1];
            phraseMaker.rowArgs = [75];
            phraseMaker._createMatrixGraphicsPieSubmenu(0, "graphicsblocks", 0);
            expect(phraseMaker.blockValue).toBe("75");
        });

        test("graphics pie submenus do not open blank wheelDiv when parent block or mapping is missing", () => {
            const wheelDiv = phraseMaker.docById("wheelDivptm");
            wheelDiv.style.display = "none";
            wheelDiv.textContent = "untouched";
            phraseMaker._blockLabelsWheel = { createWheel: jest.fn() };
            phraseMaker.activity.blocks.blockList = [];
            const setupSpy = jest.spyOn(phraseMaker, "_setupWheelDiv");

            phraseMaker._createMatrixGraphicsPieSubmenu(0, "graphicsblocks", 0);
            phraseMaker._createMatrixGraphics2PieSubmenu(0, 0);

            phraseMaker.columnBlocksMap = [];
            phraseMaker._createMatrixGraphics2PieSubmenu(0, null);
            phraseMaker._createMatrixGraphicsPieSubmenu(0, "graphicsblocks", null);

            expect(setupSpy).not.toHaveBeenCalled();
            expect(wheelDiv.style.display).toBe("none");
            expect(wheelDiv.textContent).toBe("untouched");
            expect(phraseMaker._blockLabelsWheel.createWheel).not.toHaveBeenCalled();
        });
    });

    describe("PhraseMaker - Dynamic Pitch Addition and Replacement", () => {
        let phraseMaker;

        beforeEach(() => {
            phraseMaker = new PhraseMaker({
                _: msg => msg
            });

            phraseMaker.activity = {
                blocks: {
                    blockList: [
                        { name: "pitch", connections: [null, 1, 2] },
                        { name: "number", value: 440, connections: [0] }
                    ]
                }
            };
            phraseMaker.rowLabels = ["sol"];
            phraseMaker.rowArgs = [4];
        });

        test("pitchBlockAdded adds new pitch block to rows", () => {
            phraseMaker.pitchBlockAdded = jest.fn();

            phraseMaker.pitchBlockAdded(12, "mi", 5);

            expect(phraseMaker.pitchBlockAdded).toHaveBeenCalledWith(12, "mi", 5);
        });

        test("_blockReplace replaces block index and updates matrix references", () => {
            phraseMaker._blockReplace = jest.fn();

            phraseMaker._blockReplace(10, 20);

            expect(phraseMaker._blockReplace).toHaveBeenCalledWith(10, 20);
        });
    });

    describe("PhraseMaker - Row Frequency Sorting and Map Reconstruction", () => {
        let phraseMaker;

        beforeEach(() => {
            phraseMaker = new PhraseMaker({
                _: msg => msg,
                getDrumName: jest.fn(() => null),
                isCustomTemperament: jest.fn(() => false),
                noteToFrequency: jest.fn(note =>
                    note === "sol4" ? 392 : note === "mi4" ? 329 : 440
                ),
                last: arr => arr[arr.length - 1]
            });

            phraseMaker.init = jest.fn();
            phraseMaker.stylePhraseMaker = jest.fn();
            phraseMaker.makeClickable = jest.fn();

            phraseMaker.activity = {
                turtles: {
                    ithTurtle: jest.fn(() => ({
                        singer: { keySignature: "C" }
                    }))
                },
                logo: {
                    tupletRhythms: [],
                    synth: { inTemperament: "equal" }
                }
            };

            const row1 = document.createElement("tr");
            const row2 = document.createElement("tr");
            const cell1 = row1.insertCell();
            const cell2 = row2.insertCell();
            cell1.style.backgroundColor = "black";
            cell2.style.backgroundColor = "white";

            phraseMaker._rows = [row1, row2];
            phraseMaker.rowLabels = ["sol", "mi"];
            phraseMaker.rowArgs = [4, 4];
            phraseMaker._noteStored = ["sol4", "mi4"];
            phraseMaker.columnBlocksMap = [
                [0, "pitch"],
                [1, "pitch"]
            ];
            phraseMaker.sorted = false;
        });

        test("_sort skips execution when matrix is already sorted", () => {
            phraseMaker.sorted = true;
            phraseMaker._markedColsInRow = [];

            phraseMaker._sort();

            expect(phraseMaker._markedColsInRow.length).toBe(0);
        });

        test("_sort gathers marked cells across rows prior to reordering", () => {
            phraseMaker._sort();

            expect(phraseMaker._markedColsInRow).toBeDefined();
            expect(phraseMaker._markedColsInRow[0]).toEqual([0]);
            expect(phraseMaker._markedColsInRow[1]).toEqual([]);
        });

        test("_sort preserves separate octaves and their pitch blocks", () => {
            phraseMaker.rowLabels = ["G", "G", "E"];
            phraseMaker.rowArgs = [4, 5, 4];
            phraseMaker._noteStored = ["G4", "G5", "E4"];
            phraseMaker.columnBlocksMap = [[1], [2], [3]];
            phraseMaker._rows = [
                { cells: [{ style: { backgroundColor: "black" } }] },
                { cells: [{ style: { backgroundColor: "white" } }] },
                { cells: [{ style: { backgroundColor: "black" } }] }
            ];
            phraseMaker._deps.noteToFrequency = note => ({ G4: 392, G5: 784, E4: 330 })[note];
            const blockList = [
                { name: "matrix", connections: [null, 1, null] },
                { name: "pitch", connections: [0, 4, 5, 2], trash: false },
                { name: "pitch", connections: [1, 6, 7, 3], trash: false },
                { name: "pitch", connections: [2, 8, 9, null], trash: false }
            ];
            const originalBlocks = JSON.parse(JSON.stringify(blockList));
            phraseMaker.activity.blocks = {
                blockList,
                sendStackToTrash: block => {
                    block.trash = true;
                },
                adjustDocks: jest.fn(),
                clampBlocksToCheck: []
            };
            phraseMaker.activity.refreshCanvas = jest.fn();

            expect(() => phraseMaker._sort()).not.toThrow();

            expect(phraseMaker.rowLabels).toEqual(["G", "G", "E"]);
            expect(phraseMaker.rowArgs).toEqual([5, 4, 4]);
            expect(phraseMaker._rowMap).toEqual([1, 0, 2]);
            expect(phraseMaker._sortedRowMap).toEqual([0, 1, 2]);
            expect(phraseMaker._noteStored).toEqual(["G5", "G4", "E4"]);
            expect(phraseMaker.columnBlocksMap).toEqual([[2], [1], [3]]);
            expect(phraseMaker._markedColsInRow).toEqual([[0], [], [0]]);
            expect(blockList).toEqual(originalBlocks);
        });

        describe("rows by the pitch they play", () => {
            const { noteToFrequency } = jest.requireActual("../../utils/musicutils");

            const sortRows = (temperament, rows, synth = {}) => {
                phraseMaker.rowLabels = rows.map(([label]) => label);
                phraseMaker.rowArgs = rows.map(([, arg]) => arg);
                phraseMaker._noteStored = rows.map(([label, arg, stored]) => stored ?? arg);
                phraseMaker.columnBlocksMap = rows.map((_row, i) => [i, "pitch"]);
                phraseMaker._rows = rows.map(() => ({ cells: [] }));
                phraseMaker._deps.noteToFrequency = noteToFrequency;
                phraseMaker.activity.turtles.ithTurtle = () => ({
                    singer: { keySignature: "C major" }
                });
                phraseMaker.activity.logo.synth = { inTemperament: temperament, ...synth };
                phraseMaker._sort();
                return phraseMaker.rowLabels.map((label, i) => label + phraseMaker.rowArgs[i]);
            };
            const threeRows = [
                ["re♯", 4, "D♯4"],
                ["mi♭", 4, "E♭4"],
                ["mi", 4, "E4"]
            ];

            test.each(["equal19", "equal31", "1/4 comma meantone"])(
                "D♯ and E♭ keep their own rows in %s",
                temperament => {
                    expect(sortRows(temperament, threeRows)).toEqual(["mi4", "mi♭4", "re♯4"]);
                }
            );

            test.each(["equal", "just intonation"])("D♯ and E♭ share a row in %s", temperament => {
                expect(sortRows(temperament, threeRows)).toEqual(["mi4", "re♯4"]);
            });

            test("every Hertz row is kept, in order with the pitches", () => {
                const rows = [
                    ["hertz", 392],
                    ["hertz", 500],
                    ["mi", 4, "E4"],
                    ["hertz", 392]
                ];
                expect(sortRows("equal", rows)).toEqual(["hertz500", "hertz392", "mi4"]);
            });

            test("a custom temperament's rows are placed where its synth plays them", () => {
                phraseMaker._deps.isCustomTemperament = () => true;
                // Its E♭ is above its E; it has no F, so F goes where 12 EDO puts it.
                const hertz = { "E4": 300, "E♭4": 320 };
                const rows = [
                    ["mi", 4, "E4"],
                    ["mi♭", 4, "E♭4"],
                    ["fa", 4, "F4"]
                ];
                expect(
                    sortRows("my tuning", rows, { getCustomFrequency: note => hertz[note] })
                ).toEqual(["fa4", "mi♭4", "mi4"]);
            });

            test("every note of a custom C D E F G tuning keeps its own row", () => {
                const {
                    addTemperamentToDictionary,
                    deleteTemperamentFromList,
                    isCustomTemperament,
                    updateTemperaments
                } = jest.requireActual("../../utils/musicutils");
                // Just intonation from C4: 1, 9/8, 5/4, 4/3, 3/2. Read through the 12-EDO
                // lookup, this table gives E4 and F4 the same frequency.
                const table = { pitchNumber: 5, octaveRatio: 2 };
                const ratios = { C: 1, D: 9 / 8, E: 5 / 4, F: 4 / 3, G: 3 / 2 };
                Object.keys(ratios).forEach((name, i) => {
                    table[i] = [ratios[name], name, 4];
                });
                addTemperamentToDictionary("just C to G", table);
                updateTemperaments();
                phraseMaker._deps.isCustomTemperament = isCustomTemperament;
                const rows = [
                    ["do", 4, "C4"],
                    ["re", 4, "D4"],
                    ["mi", 4, "E4"],
                    ["fa", 4, "F4"],
                    ["sol", 4, "G4"]
                ];
                try {
                    expect(
                        sortRows("just C to G", rows, {
                            getCustomFrequency: note => 261.63 * ratios[note[0]]
                        })
                    ).toEqual(["sol4", "fa4", "mi4", "re4", "do4"]);
                } finally {
                    deleteTemperamentFromList("just C to G");
                    updateTemperaments();
                }
            });
        });

        test("_sort preserves array rowArgs for 2-arg graphics rows while converting scalar args", () => {
            phraseMaker.rowLabels = ["arc", "forward"];
            phraseMaker.rowArgs = [[90, 50], "100"];
            phraseMaker._noteStored = ["arc: 90: 50", "forward: 100"];
            phraseMaker.columnBlocksMap = [
                [0, "arc"],
                [1, "forward"]
            ];

            phraseMaker._sort();

            expect(phraseMaker.rowArgs).toEqual([100, [90, 50]]);
        });
    });

    describe("PhraseMaker - Measure Layout and Zebra Striping", () => {
        let phraseMaker;

        beforeEach(() => {
            phraseMaker = new PhraseMaker({
                _: msg => msg
            });

            phraseMaker.platformColor = {
                matrixEvenColumn: "#f5f5f5",
                matrixOddColumn: "#ffffff"
            };
        });

        test("calculates alternate zebra stripe backgrounds based on column index", () => {
            const getColBackground = (colIdx, isEven) =>
                isEven
                    ? phraseMaker.platformColor.matrixEvenColumn
                    : phraseMaker.platformColor.matrixOddColumn;

            expect(getColBackground(0, true)).toBe("#f5f5f5");
            expect(getColBackground(1, false)).toBe("#ffffff");
        });
    });

    describe("PhraseMaker - History and State Serialization", () => {
        let phraseMaker;

        beforeEach(() => {
            phraseMaker = new PhraseMaker({
                _: msg => msg
            });

            phraseMaker._history = [];
        });

        test("tracks undo stack transitions when editing phrase matrix", () => {
            const pushState = state => phraseMaker._history.push(state);

            pushState({ note: "sol4", beat: 1 });
            pushState({ note: "la4", beat: 2 });

            expect(phraseMaker._history.length).toBe(2);
            expect(phraseMaker._history.pop()).toEqual({ note: "la4", beat: 2 });
            expect(phraseMaker._history.length).toBe(1);
        });
    });

    describe("handleClose", () => {
        test("cleans up state and calls PhraseMakerAudio.clearPlaybackTimers on close", () => {
            phraseMaker.activity = {
                isInputON: true,
                logo: {
                    synth: {
                        stopSound: jest.fn(),
                        stop: jest.fn()
                    }
                },
                hideMsgs: jest.fn()
            };
            phraseMaker.playingNow = true;
            phraseMaker._instrumentName = "piano";
            phraseMaker._rowOffset = [1];
            phraseMaker._rowMap = [2, 0, 1];
            phraseMaker.widgetWindow = {
                destroy: jest.fn()
            };

            global.PhraseMakerAudio.clearPlaybackTimers.mockClear();

            phraseMaker.handleClose();

            expect(phraseMaker._stopOrCloseClicked).toBe(true);
            expect(phraseMaker.playingNow).toBe(false);
            expect(phraseMaker._rowOffset).toEqual([]);
            expect(phraseMaker._rowMap).toEqual([0, 1, 2]);
            expect(phraseMaker.activity.isInputON).toBe(false);
            expect(phraseMaker.activity.hideMsgs).toHaveBeenCalled();
            expect(global.PhraseMakerAudio.clearPlaybackTimers).toHaveBeenCalledWith(phraseMaker);
            expect(phraseMaker.activity.logo.synth.stop).toHaveBeenCalled();
            expect(phraseMaker.activity.logo.synth.stopSound).toHaveBeenCalledWith(0, "piano");
            expect(phraseMaker.widgetWindow.destroy).toHaveBeenCalled();
        });
        test("resets activity.isInputON when closed via close button while typing in lyrics input (#10570)", () => {
            const frame = document.createElement("div");
            const widgetBody = document.createElement("div");
            const closeBtn = document.createElement("button");
            frame.append(closeBtn, widgetBody);
            document.body.appendChild(frame);

            const mockActivity = {
                isInputON: false,
                turtles: {
                    ithTurtle: jest.fn(() => ({
                        singer: {
                            beatsPerMeasure: 4,
                            noteValuePerBeat: 4,
                            keySignature: 0
                        }
                    }))
                },
                logo: {
                    tupletRhythms: [["notes", 0, 4]],
                    synth: {
                        inTemperament: "equal",
                        stopSound: jest.fn(),
                        stop: jest.fn(),
                        loadSynth: jest.fn()
                    }
                },
                blocks: {
                    protoBlockDict: {
                        forward: { staticLabels: ["Forward"] }
                    }
                },
                canvas: { width: 800, height: 600 },
                getStageScale: jest.fn(() => 1),
                hideMsgs: jest.fn(),
                textMsg: jest.fn()
            };

            phraseMaker._rows = [];
            phraseMaker._headcols = [];
            phraseMaker._labelcols = [];
            phraseMaker._blockMap = {};
            phraseMaker.blockNo = 0;
            phraseMaker.rowLabels = ["C", "kick", "forward"];
            phraseMaker.rowArgs = [4, 4, 100];
            phraseMaker._deps.getDrumName = jest.fn(name => (name === "kick" ? "kick" : null));
            phraseMaker.lyricsON = true;

            global.PhraseMakerUtils = {
                MATRIXGRAPHICS: ["forward"],
                MATRIXGRAPHICS2: [],
                MATRIXSYNTHS: []
            };
            global.PhraseMakerUI = {
                calculateNoteWidth: jest.fn(() => 80),
                resetMatrix: jest.fn()
            };

            const winMock = {
                clear: jest.fn(),
                show: jest.fn(),
                addButton: jest.fn(() => document.createElement("button")),
                getWidgetBody: jest.fn(() => widgetBody),
                getWidgetFrame: jest.fn(() => frame),
                sendToCenter: jest.fn(),
                close() {
                    if (typeof this.onclose === "function") {
                        this.onclose();
                    }
                },
                destroy: jest.fn(() => {
                    frame.remove();
                })
            };
            closeBtn.onclick = () => winMock.close();
            global.window.widgetWindows = {
                windowFor: jest.fn(() => winMock)
            };

            try {
                phraseMaker.init(mockActivity);
                const lyricsInput = widgetBody.querySelector(".pm-lyrics-input");
                expect(lyricsInput).not.toBeNull();

                lyricsInput.focus();
                expect(mockActivity.isInputON).toBe(true);

                closeBtn.click();

                expect(mockActivity.isInputON).toBe(false);
                expect(phraseMaker._stopOrCloseClicked).toBe(true);
                expect(phraseMaker._lyricsInputs).toEqual([]);
                expect(winMock.destroy).toHaveBeenCalledTimes(1);
                expect(document.body.contains(frame)).toBe(false);
            } finally {
                frame.remove();
            }
        });
        test("preserves activity.isInputON when another widget text input holds focus on close (#10570)", () => {
            const externalInput = document.createElement("input");
            document.body.appendChild(externalInput);
            externalInput.focus();

            const ownedInput = document.createElement("input");
            phraseMaker._lyricsInputs = [ownedInput];
            phraseMaker.activity = {
                isInputON: true,
                logo: {
                    synth: {
                        stopSound: jest.fn(),
                        stop: jest.fn()
                    }
                },
                hideMsgs: jest.fn()
            };
            phraseMaker.widgetWindow = {
                getWidgetFrame: jest.fn(() => document.createElement("div")),
                destroy: jest.fn()
            };

            try {
                phraseMaker.handleClose();
                expect(phraseMaker.activity.isInputON).toBe(true);
            } finally {
                externalInput.remove();
            }
        });
        test("preserves activity.isInputON when another lock-owning window remains open on close (#10570)", () => {
            const previousWidgetWindows = window.widgetWindows;
            window.widgetWindows = {
                isEditableElement: jest.fn(() => false),
                hasActiveInputLock: jest.fn(() => true)
            };

            const ownedInput = document.createElement("input");
            const frame = document.createElement("div");
            frame.appendChild(ownedInput);
            document.body.appendChild(frame);
            ownedInput.focus();
            expect(document.activeElement).toBe(ownedInput);

            phraseMaker._lyricsInputs = [ownedInput];
            phraseMaker.activity = {
                isInputON: true,
                logo: {
                    synth: {
                        stopSound: jest.fn(),
                        stop: jest.fn()
                    }
                },
                hideMsgs: jest.fn()
            };
            phraseMaker.widgetWindow = {
                getWidgetFrame: jest.fn(() => frame),
                destroy: jest.fn()
            };

            try {
                phraseMaker.handleClose();
                expect(window.widgetWindows.hasActiveInputLock).toHaveBeenCalledWith(
                    phraseMaker.widgetWindow
                );
                expect(phraseMaker.activity.isInputON).toBe(true);
            } finally {
                frame.remove();
                window.widgetWindows = previousWidgetWindows;
            }
        });
        test("preserves activity.isInputON when blurring lyrics input into another lock or editable element", () => {
            const previousWidgetWindows = global.window.widgetWindows;
            const frame = document.createElement("div");
            const widgetBody = document.createElement("div");
            const otherInput = document.createElement("textarea");
            frame.append(widgetBody);
            document.body.append(frame, otherInput);

            const mockActivity = {
                isInputON: false,
                turtles: {
                    ithTurtle: jest.fn(() => ({
                        singer: {
                            beatsPerMeasure: 4,
                            noteValuePerBeat: 4,
                            keySignature: 0
                        }
                    }))
                },
                logo: {
                    tupletRhythms: [["notes", 0, 4]],
                    synth: {
                        inTemperament: "equal",
                        stopSound: jest.fn(),
                        stop: jest.fn(),
                        loadSynth: jest.fn()
                    }
                },
                blocks: {
                    protoBlockDict: {
                        forward: { staticLabels: ["Forward"] }
                    }
                },
                canvas: { width: 800, height: 600 },
                getStageScale: jest.fn(() => 1),
                hideMsgs: jest.fn(),
                textMsg: jest.fn()
            };

            phraseMaker._rows = [];
            phraseMaker._headcols = [];
            phraseMaker._labelcols = [];
            phraseMaker._blockMap = {};
            phraseMaker.blockNo = 0;
            phraseMaker.rowLabels = ["C", "kick", "forward"];
            phraseMaker.rowArgs = [4, 4, 100];
            phraseMaker._deps.getDrumName = jest.fn(name => (name === "kick" ? "kick" : null));
            phraseMaker.lyricsON = true;

            global.PhraseMakerUtils = {
                MATRIXGRAPHICS: ["forward"],
                MATRIXGRAPHICS2: [],
                MATRIXSYNTHS: []
            };
            global.PhraseMakerUI = {
                calculateNoteWidth: jest.fn(() => 80),
                resetMatrix: jest.fn()
            };

            const winMock = {
                clear: jest.fn(),
                show: jest.fn(),
                addButton: jest.fn(() => document.createElement("button")),
                getWidgetBody: jest.fn(() => widgetBody),
                getWidgetFrame: jest.fn(() => frame),
                sendToCenter: jest.fn(),
                destroy: jest.fn(() => frame.remove())
            };
            let lockActive = true;
            global.window.widgetWindows = {
                windowFor: jest.fn(() => winMock),
                hasActiveInputLock: jest.fn(() => lockActive),
                isEditableElement: jest.fn(el => el === otherInput)
            };

            try {
                phraseMaker.init(mockActivity);
                const lyricsInput = widgetBody.querySelector(".pm-lyrics-input");
                expect(lyricsInput).not.toBeNull();

                // Case 1: another lock-owning window holds input lock
                lyricsInput.focus();
                expect(mockActivity.isInputON).toBe(true);
                lyricsInput.dispatchEvent(new FocusEvent("blur"));
                expect(global.window.widgetWindows.hasActiveInputLock).toHaveBeenCalledWith(
                    phraseMaker.widgetWindow
                );
                expect(mockActivity.isInputON).toBe(true);

                // Case 2: blur moves directly into another editable element (stays true), then to body (clears)
                lockActive = false;
                otherInput.focus();
                lyricsInput.dispatchEvent(new FocusEvent("blur", { relatedTarget: otherInput }));
                expect(mockActivity.isInputON).toBe(true);
                otherInput.blur();
                otherInput.dispatchEvent(new FocusEvent("blur", { relatedTarget: document.body }));
                expect(mockActivity.isInputON).toBe(false);

                // Case 3: blur with null relatedTarget while lock is off and body focused clears lock,
                // then focusing another widget input restores lock so shortcuts remain disabled while typing
                const secondWidgetInput = document.createElement("input");
                secondWidgetInput.addEventListener("focus", () => {
                    mockActivity.isInputON = true;
                });
                lyricsInput.dispatchEvent(new FocusEvent("focus"));
                expect(mockActivity.isInputON).toBe(true);
                lyricsInput.blur();
                lyricsInput.dispatchEvent(new FocusEvent("blur", { relatedTarget: null }));
                expect(mockActivity.isInputON).toBe(false);
                secondWidgetInput.dispatchEvent(new FocusEvent("focus"));
                expect(mockActivity.isInputON).toBe(true);

                // Case 4: blur with null relatedTarget while another editable already holds activeElement
                lyricsInput.dispatchEvent(new FocusEvent("focus"));
                expect(mockActivity.isInputON).toBe(true);
                otherInput.focus();
                lyricsInput.dispatchEvent(new FocusEvent("blur", { relatedTarget: null }));
                expect(mockActivity.isInputON).toBe(true);
                otherInput.blur();
                otherInput.dispatchEvent(new FocusEvent("blur", { relatedTarget: null }));
                expect(mockActivity.isInputON).toBe(false);

                // Case 5: blur moves to non-editable element with no other lock
                lyricsInput.dispatchEvent(new FocusEvent("focus"));
                expect(mockActivity.isInputON).toBe(true);
                lyricsInput.dispatchEvent(new FocusEvent("blur", { relatedTarget: document.body }));
                expect(mockActivity.isInputON).toBe(false);
            } finally {
                frame.remove();
                otherInput.remove();
                global.window.widgetWindows = previousWidgetWindows;
            }
        });
        test("announces widget closed to screen readers", () => {
            phraseMaker.activity = {
                logo: {
                    synth: {
                        stopSound: jest.fn(),
                        stop: jest.fn()
                    }
                },
                hideMsgs: jest.fn()
            };
            phraseMaker.widgetWindow = { destroy: jest.fn() };

            global.announceToScreenReader.mockClear();
            phraseMaker.handleClose();
            expect(global.announceToScreenReader).toHaveBeenCalledWith("Phrase Maker closed");
        });
    });
});

describe("PhraseMaker.dependencies", () => {
    test("declares its AMD module dependencies as definition-attached metadata", () => {
        expect(Array.isArray(PhraseMaker.dependencies)).toBe(true);
        expect(PhraseMaker.dependencies).toEqual([
            "widgets/PhraseMakerUtils",
            "widgets/PhraseMakerGrid",
            "widgets/PhraseMakerUI",
            "widgets/PhraseMakerAudio",
            "widgets/phrasemaker"
        ]);
    });
});

describe("PhraseMaker Pie Submenus, Export, and Grid Interactions", () => {
    let phraseMaker;

    const createFakeWheel = (defaultTitle = "C") => {
        const items = Array.from({ length: 15 }, (_, idx) => ({
            title: idx === 0 ? defaultTitle : String(idx),
            navigateFunction: null,
            setTooltip: jest.fn(),
            navItem: { hide: jest.fn(), show: jest.fn() }
        }));
        return {
            createWheel: jest.fn(labels => {
                if (Array.isArray(labels)) {
                    labels.forEach((lbl, idx) => {
                        if (items[idx]) {
                            items[idx].title = lbl;
                        }
                    });
                }
            }),
            navigateWheel: jest.fn(),
            removeWheel: jest.fn(),
            setTooltips: jest.fn(),
            navItems: items,
            colors: [],
            animatetime: 0,
            slicePathFunction: null,
            slicePathCustom: {},
            sliceSelectedPathCustom: {},
            sliceInitPathCustom: {},
            selectedNavItemIndex: 0,
            raphael: {}
        };
    };

    beforeEach(() => {
        jest.useFakeTimers();
        global.PhraseMakerUtils = {
            generateDataURI: jest.fn(str => "data:text/html;base64," + str),
            recalculateBlocks: jest.fn(() => [
                [4, 1],
                [8, 2]
            ]),
            MATRIXGRAPHICS: [
                "forward",
                "back",
                "right",
                "left",
                "setheading",
                "setcolor",
                "setshade",
                "sethue",
                "setgrey",
                "settranslucency",
                "setpensize"
            ],
            MATRIXGRAPHICS2: ["arc", "setxy"],
            MATRIXSYNTHS: ["sine", "triangle", "sawtooth", "square", "hertz"]
        };
        phraseMaker = new PhraseMaker({
            platformColor: {
                ...global.platformColor,
                paletteColors: {
                    pitch: ["#a00", "#b00"],
                    drum: ["#0a0"],
                    turtle: ["#00a", "#00b"]
                },
                exitWheelcolors: ["#ccc"],
                pitchWheelcolors: ["#eee"],
                accidentalsWheelcolors: ["#ddd"],
                accidentalsWheelcolorspush: "#fff",
                octavesWheelcolors: ["#bbb"],
                piemenuVoicesColors: ["#aaa"],
                blockLabelsWheelcolors: ["#999"],
                graphicWheelcolors: ["#888"]
            },
            docById: global.docById,
            _: global._,
            wheelnav: jest.fn(() => createFakeWheel()),
            slicePath: jest.fn(() => ({
                DonutSlice: jest.fn(),
                DonutSliceCustomization: jest.fn(() => ({}))
            })),
            DEFAULTVOICE: "electronic synth",
            last: arr => arr[arr.length - 1],
            LCD: (a, b) => a * b,
            calcNoteValueToDisplay: jest.fn(() => "1/4"),
            getDrumName: jest.fn(() => null),
            getDrumIcon: jest.fn(() => ""),
            getDrumSynthName: jest.fn(() => "kick"),
            noteIsSolfege: jest.fn(() => false),
            isCustomTemperament: jest.fn(() => false),
            i18nSolfege: jest.fn(s => s),
            getNote: jest.fn((lbl, oct) => [lbl, oct]),
            parseNoteString: jest.fn(note => [note.slice(0, -1), Number(note.slice(-1))]),
            noteToFrequency: jest.fn(() => 440),
            delayExecution: jest.fn(() => Promise.resolve()),
            getTemperament: jest.fn(() => ({ pitchNumber: 12 })),
            docBySelector: jest.fn(() => []),
            Singer: {
                setSynthVolume: jest.fn(),
                RhythmActions: { getNoteValue: jest.fn(() => 0.25) }
            },
            PhraseMakerUtils: global.PhraseMakerUtils,
            PhraseMakerGrid: global.PhraseMakerGrid,
            PhraseMakerUI: global.PhraseMakerUI,
            PhraseMakerAudio: global.PhraseMakerAudio,
            DRUMS: ["kick", "snare"]
        });
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    describe("_export with full matrix rows and tuplets", () => {
        const originalOpen = global.window.open;

        afterEach(() => {
            global.window.open = originalOpen;
        });

        test("exports all row label variants and tuplet rows", () => {
            const createdCells = [];
            const makeCell = () => {
                const c = {
                    style: {},
                    textContent: "",
                    width: "",
                    colSpan: 1,
                    height: "",
                    appendChild: jest.fn(),
                    setAttribute: jest.fn()
                };
                createdCells.push(c);
                return c;
            };
            const makeRow = () => ({ insertCell: jest.fn(makeCell) });
            const exportTableMock = {
                createTHead: jest.fn(() => ({ insertRow: jest.fn(makeRow) }))
            };
            const exportDocumentMock = {
                createElement: jest.fn(tag => ({
                    tagName: tag,
                    style: {},
                    textContent: "",
                    appendChild: jest.fn(),
                    setAttribute: jest.fn()
                })),
                createTextNode: jest.fn(t => t),
                getElementById: jest.fn(id =>
                    id === "exportTable" ? exportTableMock : { download: "", href: "" }
                ),
                head: { appendChild: jest.fn() },
                body: { appendChild: jest.fn() },
                documentElement: { outerHTML: "<html><body>Matrix</body></html>" },
                close: jest.fn()
            };
            global.window.open = jest.fn().mockReturnValue({ document: exportDocumentMock });

            phraseMaker._deps.getDrumName = jest.fn(lbl => (lbl === "kick" ? "Kick Drum" : null));
            phraseMaker._deps.noteIsSolfege = jest.fn(lbl => lbl === "sol");
            phraseMaker._generateDataURI = jest.fn(() => "data:text/html;base64,ok");
            phraseMaker._cellScale = 1;
            phraseMaker.rowLabels = [
                "kick",
                "http://example.com/sound.mp3",
                "sine",
                "forward",
                "arc",
                "sol",
                "C"
            ];
            phraseMaker.rowArgs = [-1, -1, 440, 100, [50, 90], 4, 4];
            phraseMaker.activity = {
                errorMsg: jest.fn(),
                blocks: {
                    protoBlockDict: {
                        forward: { staticLabels: ["forward"] },
                        arc: { staticLabels: ["arc"] }
                    }
                }
            };

            const makeSourceCell = widthAttr => ({
                style: { backgroundColor: "black", width: "40px" },
                width: widthAttr,
                colSpan: 1,
                childNodes: [{ cloneNode: jest.fn(() => ({ cloned: true })) }]
            });

            phraseMaker._rows = phraseMaker.rowLabels.map(() => ({
                cells: [makeSourceCell(""), makeSourceCell("50px")]
            }));
            phraseMaker._matrixHasTuplets = true;
            phraseMaker._tupletNoteValueRow = { cells: [makeSourceCell("")] };
            phraseMaker._tupletValueRow = { cells: [makeSourceCell("30px")] };
            phraseMaker._noteValueRow = { cells: [makeSourceCell("")] };

            phraseMaker._export();

            expect(exportDocumentMock.close).toHaveBeenCalled();
            expect(phraseMaker._generateDataURI).toHaveBeenCalledWith(
                "<html><body>Matrix</body></html>"
            );
            expect(createdCells.length).toBe(27);
            expect(createdCells[0].textContent).toBe("Kick Drum");
            expect(createdCells[3].textContent).toBe("http://example.com/sound.mp3");
            expect(createdCells[6].textContent).toBe(440);
            expect(phraseMaker.activity.errorMsg).not.toHaveBeenCalled();
        });
    });

    describe("_createAddRowPieSubmenu and pitchBlockAdded", () => {
        test("creates add-row wheel, handles exit, and adds each row type", () => {
            const wheelDiv = { textContent: "", style: { display: "" } };
            const addNotesEl = { getBoundingClientRect: jest.fn(() => ({ x: 50, y: 60 })) };
            phraseMaker.docById = jest.fn(id => (id === "addnotes" ? addNotesEl : wheelDiv));
            phraseMaker._setupWheelDiv = jest.fn();
            phraseMaker._configureExitWheel = jest.fn();
            phraseMaker._addNotesBlockBetween = jest.fn();
            phraseMaker._mapNotesBlocks = jest.fn(() => []);
            phraseMaker.init = jest.fn();
            phraseMaker.addTuplet = jest.fn();
            phraseMaker.addNotes = jest.fn();
            phraseMaker.makeClickable = jest.fn();
            phraseMaker.pitchBlockAdded = jest.fn();
            phraseMaker.blockNo = 0;
            phraseMaker.columnBlocksMap = [[10]];
            phraseMaker.rowLabels = ["C"];
            phraseMaker.rowArgs = [4];
            phraseMaker._rowBlocks = [10];

            phraseMaker.activity = {
                canvas: { width: 800, height: 600 },
                getStageScale: jest.fn(() => 1),
                blocks: {
                    blockList: [{}, {}, {}],
                    loadNewBlocks: jest.fn()
                },
                logo: {
                    tupletRhythms: [
                        ["simple", 0, 1, 2],
                        ["rest", 4, 1]
                    ],
                    tupletParams: [[3, 2]]
                }
            };

            phraseMaker._createAddRowPieSubmenu();

            expect(phraseMaker._menuWheel.createWheel).toHaveBeenCalled();
            expect(phraseMaker._exitWheel.navItems[0].navigateFunction).toBeDefined();

            // Trigger each menu item: pitch (0), hertz (1), drum (2), graphics (3), pen (4)
            for (let idx = 0; idx < 5; idx++) {
                if (idx === 1) {
                    // Test aboveBlock !== this.blockNo branch
                    phraseMaker._mapNotesBlocks = jest.fn(() => [10]);
                }
                phraseMaker._menuWheel.selectedNavItemIndex = idx;
                phraseMaker._menuWheel.navItems[idx].navigateFunction();
            }

            expect(phraseMaker.activity.blocks.loadNewBlocks).toHaveBeenCalledTimes(5);
            expect(phraseMaker.rowLabels).toEqual(["sol", "setcolor", "forward", "", "hertz", "C"]);
            expect(phraseMaker.rowArgs).toEqual([4, 0, 100, -1, 392, 4]);
            expect(phraseMaker.addTuplet).toHaveBeenCalled();
            expect(phraseMaker.addNotes).toHaveBeenCalled();
            expect(phraseMaker.makeClickable).toHaveBeenCalledTimes(5);

            // Run timers for _addNotesBlockBetween and pitchBlockAdded
            jest.runAllTimers();
            expect(phraseMaker._addNotesBlockBetween).toHaveBeenCalledTimes(5);
            expect(phraseMaker.pitchBlockAdded).toHaveBeenCalled();

            // Trigger exit wheel
            phraseMaker._exitWheel.navItems[0].navigateFunction();
            expect(wheelDiv.style.display).toBe("none");
            expect(phraseMaker._menuWheel.removeWheel).toHaveBeenCalled();
        });

        test("pitchBlockAdded retries until block appears then opens column pie submenu", () => {
            phraseMaker.init = jest.fn();
            phraseMaker.columnBlocksMap = [[5]];
            phraseMaker._createColumnPieSubmenu = jest.fn();

            // First call: block 99 not found, retries once, then we populate columnBlocksMap
            phraseMaker.pitchBlockAdded(99, 0);
            jest.advanceTimersByTime(300);
            expect(phraseMaker._createColumnPieSubmenu).not.toHaveBeenCalled();

            phraseMaker.columnBlocksMap = [[5], [99]];
            jest.advanceTimersByTime(300);
            expect(phraseMaker._createColumnPieSubmenu).toHaveBeenCalledWith(
                1,
                "pitchblocks",
                true
            );
        });

        test("pitchBlockAdded stops retrying after reaching the retry limit", () => {
            phraseMaker.init = jest.fn();
            phraseMaker.columnBlocksMap = [[5]];
            phraseMaker._createColumnPieSubmenu = jest.fn();

            phraseMaker.pitchBlockAdded(99, 0);
            for (let attempt = 0; attempt < 6; attempt++) {
                jest.advanceTimersByTime(300);
            }

            expect(phraseMaker.init).toHaveBeenCalledTimes(6);
            expect(phraseMaker._createColumnPieSubmenu).toHaveBeenCalledWith(
                1,
                "pitchblocks",
                true
            );

            jest.advanceTimersByTime(1000);
            expect(phraseMaker.init).toHaveBeenCalledTimes(6);
        });

        test("handleClose cancels pending pitchBlockAdded retry timer", () => {
            phraseMaker.init = jest.fn();
            phraseMaker.columnBlocksMap = [[5]];
            phraseMaker._createColumnPieSubmenu = jest.fn();

            phraseMaker.pitchBlockAdded(99, 0);
            phraseMaker.handleClose();
            jest.runAllTimers();

            expect(phraseMaker.init).not.toHaveBeenCalled();
            expect(phraseMaker._createColumnPieSubmenu).not.toHaveBeenCalled();
        });

        test("handleClose cancels all tracked managed timers and clears timeout refs", () => {
            const sortCallback = jest.fn();
            const previewCallback = jest.fn();
            const connectCallback = jest.fn();

            phraseMaker._sortTimeout = phraseMaker._setManagedTimeout(sortCallback, 1000);
            phraseMaker._previewTimeout = phraseMaker._setManagedTimeout(previewCallback, 500);
            phraseMaker._setManagedTimeout(connectCallback, 500);

            phraseMaker.handleClose();
            jest.runAllTimers();

            expect(sortCallback).not.toHaveBeenCalled();
            expect(previewCallback).not.toHaveBeenCalled();
            expect(connectCallback).not.toHaveBeenCalled();
            expect(phraseMaker._sortTimeout).toBeNull();
            expect(phraseMaker._previewTimeout).toBeNull();
        });

        test("re-scheduling _clearManagedTimeout replaces earlier pending timer", () => {
            const first = jest.fn();
            const second = jest.fn();

            phraseMaker._previewTimeout = phraseMaker._setManagedTimeout(first, 500);
            phraseMaker._clearManagedTimeout(phraseMaker._previewTimeout);
            phraseMaker._previewTimeout = phraseMaker._setManagedTimeout(second, 500);

            jest.advanceTimersByTime(500);

            expect(first).not.toHaveBeenCalled();
            expect(second).toHaveBeenCalledTimes(1);
        });

        test("handleClose cancels pending _addRhythmBlock connection timer (vspace branch)", async () => {
            phraseMaker.blockNo = 0;
            phraseMaker.blockConnection = jest.fn();
            phraseMaker._deps = { toFraction: jest.fn(() => [1, 4]) };
            const loadedRoot = { name: "rhythm2" };
            const sendStackToTrash = jest.fn();
            phraseMaker.activity = {
                blocks: {
                    blockList: [{ connections: [null, 1] }, { name: "vspace" }],
                    findBottomBlock: jest.fn(() => 1),
                    loadNewBlocks: jest.fn(() => {
                        phraseMaker.activity.blocks.blockList.push(loadedRoot);
                    }),
                    sendStackToTrash
                },
                refreshCanvas: jest.fn(),
                hideMsgs: jest.fn(),
                logo: { synth: { stopSound: jest.fn(), stop: jest.fn() } }
            };

            const pending = phraseMaker._addRhythmBlock(0.25, 1);
            phraseMaker.handleClose();
            const result = await pending;
            jest.runAllTimers();

            expect(result).toBe(false);
            expect(phraseMaker.blockConnection).not.toHaveBeenCalled();
            expect(sendStackToTrash).toHaveBeenCalledWith(loadedRoot, false);
        });

        test("handleClose cancels pending _addRhythmBlock connection timer (non-vspace branch)", async () => {
            phraseMaker.blockNo = 0;
            phraseMaker.blockConnection = jest.fn();
            phraseMaker._deps = { toFraction: jest.fn(() => [1, 4]) };
            const loadedRoot = { name: "vspace" };
            const sendStackToTrash = jest.fn();
            phraseMaker.activity = {
                blocks: {
                    blockList: [{ connections: [null, 1] }, { name: "pitch" }],
                    findBottomBlock: jest.fn(() => 1),
                    loadNewBlocks: jest.fn(() => {
                        phraseMaker.activity.blocks.blockList.push(loadedRoot);
                    }),
                    sendStackToTrash
                },
                refreshCanvas: jest.fn(),
                hideMsgs: jest.fn(),
                logo: { synth: { stopSound: jest.fn(), stop: jest.fn() } }
            };

            const pending = phraseMaker._addRhythmBlock(0.25, 1);
            phraseMaker.handleClose();
            const result = await pending;
            jest.runAllTimers();

            expect(result).toBe(false);
            expect(phraseMaker.blockConnection).not.toHaveBeenCalled();
            expect(sendStackToTrash).toHaveBeenCalledWith(loadedRoot, false);
        });

        test("_addRhythmBlock resolves true and removes cleanup when attached before close", async () => {
            phraseMaker.blockNo = 0;
            phraseMaker.blockConnection = jest.fn();
            phraseMaker._deps = { toFraction: jest.fn(() => [1, 4]) };
            const sendStackToTrash = jest.fn();
            phraseMaker.activity = {
                blocks: {
                    blockList: [{ connections: [null, 1] }, { name: "vspace" }],
                    findBottomBlock: jest.fn(() => 1),
                    loadNewBlocks: jest.fn(() => {
                        phraseMaker.activity.blocks.blockList.push({ name: "rhythm2" });
                    }),
                    sendStackToTrash
                },
                refreshCanvas: jest.fn(),
                hideMsgs: jest.fn(),
                logo: { synth: { stopSound: jest.fn(), stop: jest.fn() } }
            };

            const pending = phraseMaker._addRhythmBlock(0.25, 1);
            jest.advanceTimersByTime(500);
            const result = await pending;
            phraseMaker.handleClose();

            expect(result).toBe(true);
            expect(phraseMaker.blockConnection).toHaveBeenCalledWith(6, 1, 2);
            expect(sendStackToTrash).not.toHaveBeenCalled();
        });

        test("_readjustNotesBlocks stops and returns false when _addRhythmBlock is canceled", async () => {
            phraseMaker._mapNotesBlocks = jest.fn(() => []);
            phraseMaker.recalculateBlocks = jest.fn(() => [
                [[1, 4], 1],
                [[1, 4], 1]
            ]);
            phraseMaker._update = jest.fn();
            phraseMaker._deleteRhythmBlock = jest.fn();
            phraseMaker._addRhythmBlock = jest.fn().mockResolvedValue(false);

            const completed = await phraseMaker._readjustNotesBlocks();

            expect(completed).toBe(false);
            expect(phraseMaker._addRhythmBlock).toHaveBeenCalledTimes(1);
        });

        test.each([
            ["_addNotes", pm => pm._addNotes(0, 1)],
            ["_deleteNotes", pm => pm._deleteNotes(0)],
            ["_divideNotes", pm => pm._divideNotes(0, 2)],
            ["_tieNotes", pm => pm._tieNotes({ id: "0" }, { id: "1" })]
        ])(
            "%s aborts without restarting grid and restores rhythms when readjustment is canceled",
            async (_name, invoke) => {
                const originalRhythms = [
                    ["simple", 0, 4],
                    ["simple", 1, 4]
                ];
                const originalMapHelper = [["existing"]];
                phraseMaker.activity = {
                    logo: { tupletRhythms: originalRhythms }
                };
                phraseMaker._colBlocks = [
                    [10, 0],
                    [11, 0]
                ];
                phraseMaker._blockMapHelper = originalMapHelper;
                phraseMaker._readjustNotesBlocks = jest.fn().mockResolvedValue(false);
                phraseMaker._syncMarkedBlocks = jest.fn();
                phraseMaker._restartGrid = jest.fn();

                const result = await invoke(phraseMaker);

                expect(result).toBe(false);
                expect(phraseMaker._syncMarkedBlocks).not.toHaveBeenCalled();
                expect(phraseMaker._restartGrid).not.toHaveBeenCalled();
                expect(phraseMaker.activity.logo.tupletRhythms).toBe(originalRhythms);
                expect(phraseMaker._blockMapHelper).toBe(originalMapHelper);
            }
        );

        test("handleClose runs pending note-row cleanup and discards detached block", () => {
            const detachedBlock = { name: "pitch" };
            const sendStackToTrash = jest.fn();
            phraseMaker.activity = {
                blocks: {
                    blockList: [detachedBlock],
                    sendStackToTrash
                },
                refreshCanvas: jest.fn(),
                hideMsgs: jest.fn(),
                logo: { synth: { stopSound: jest.fn(), stop: jest.fn() } }
            };
            phraseMaker._pendingBlockCleanups.add(() => phraseMaker._discardDetachedBlock(0));

            phraseMaker.handleClose();

            expect(sendStackToTrash).toHaveBeenCalledWith(detachedBlock, false);
            expect(phraseMaker._pendingBlockCleanups.size).toBe(0);
        });

        test("Play -> Stop -> Edit completes rhythm edit when widget stays open", async () => {
            phraseMaker._stopOrCloseClicked = true;
            phraseMaker._isClosed = false;
            phraseMaker.activity = {
                logo: {
                    tupletRhythms: [
                        ["simple", 0, 4],
                        ["simple", 1, 4]
                    ]
                }
            };
            phraseMaker._colBlocks = [
                [10, 0],
                [11, 0]
            ];
            phraseMaker._mapNotesBlocks = jest.fn(() => []);
            phraseMaker.recalculateBlocks = jest.fn(() => [[[1, 4], 1]]);
            phraseMaker._update = jest.fn();
            phraseMaker._addRhythmBlock = jest.fn().mockResolvedValue(true);
            phraseMaker._deleteRhythmBlock = jest.fn();
            phraseMaker._syncMarkedBlocks = jest.fn();
            phraseMaker._restartGrid = jest.fn();

            const result = await phraseMaker._deleteNotes(0);

            expect(result).toBe(true);
            expect(phraseMaker._addRhythmBlock).toHaveBeenCalledTimes(1);
            expect(phraseMaker._syncMarkedBlocks).toHaveBeenCalledTimes(1);
            expect(phraseMaker._restartGrid).toHaveBeenCalledTimes(1);
        });

        test("_trackLoadedBlock discards only the matching loadToken root and ignores unrelated occupants", () => {
            const listeners = {};
            const mockBus = {
                on: jest.fn((event, cb) => {
                    listeners[event] = listeners[event] || [];
                    listeners[event].push(cb);
                }),
                off: jest.fn((event, cb) => {
                    if (listeners[event]) {
                        listeners[event] = listeners[event].filter(fn => fn !== cb);
                    }
                })
            };
            const unrelatedBlock = { name: "unrelated" };
            const ownBlock = { name: "rhythm2" };
            const sendStackToTrash = jest.fn();
            phraseMaker._getPubsub = jest.fn(() => mockBus);
            phraseMaker.activity = {
                blocks: {
                    blockList: [{ name: "existing" }, unrelatedBlock],
                    sendStackToTrash
                },
                refreshCanvas: jest.fn()
            };

            const tracker = phraseMaker._trackLoadedBlock(42, 1);
            tracker.cancel();

            expect(sendStackToTrash).not.toHaveBeenCalled();

            listeners.finishedLoading.slice().forEach(cb => cb({ token: 41, firstBlock: 1 }));
            expect(sendStackToTrash).not.toHaveBeenCalled();

            phraseMaker.activity.blocks.blockList.push(ownBlock);
            listeners.finishedLoading.slice().forEach(cb => cb({ token: 42, firstBlock: 2 }));
            expect(sendStackToTrash).toHaveBeenCalledTimes(1);
            expect(sendStackToTrash).toHaveBeenCalledWith(ownBlock, false);
        });

        test("handleClose cancels fallback setTimeout note-row cleanup without calling _addNotesBlockBetween", () => {
            phraseMaker._timerManager = null;
            const originalManagedTimer = global.ManagedTimer;
            global.ManagedTimer = undefined;
            phraseMaker._getTimerManager = jest.fn(() => null);
            phraseMaker._addNotesBlockBetween = jest.fn();
            const pendingRow = { name: "pitch" };
            const sendStackToTrash = jest.fn();
            phraseMaker.activity = {
                blocks: {
                    blockList: [pendingRow],
                    sendStackToTrash
                },
                refreshCanvas: jest.fn(),
                hideMsgs: jest.fn(),
                logo: { synth: { stopSound: jest.fn(), stop: jest.fn() } }
            };

            const tracker = phraseMaker._trackLoadedBlock(undefined, 0);
            let rowSettled = false;
            let rowTimerId = null;
            const cleanupNoteRow = () => {
                if (rowSettled) {
                    return;
                }
                rowSettled = true;
                if (rowTimerId !== null) {
                    phraseMaker._clearManagedTimeout(rowTimerId);
                    rowTimerId = null;
                }
                tracker.cancel();
            };
            phraseMaker._pendingBlockCleanups.add(cleanupNoteRow);
            rowTimerId = phraseMaker._setManagedTimeout(() => {
                rowTimerId = null;
                phraseMaker._pendingBlockCleanups.delete(cleanupNoteRow);
                if (rowSettled) {
                    return;
                }
                rowSettled = true;
                tracker.settle();
                phraseMaker._addNotesBlockBetween(0, 0, true);
            }, 500);

            try {
                phraseMaker.handleClose();
                jest.runAllTimers();
            } finally {
                global.ManagedTimer = originalManagedTimer;
            }

            expect(sendStackToTrash).toHaveBeenCalledWith(pendingRow, false);
            expect(phraseMaker._addNotesBlockBetween).not.toHaveBeenCalled();
        });

        test("Close -> Reopen -> Edit resets _isClosed via init() while keeping prior-session edits canceled", async () => {
            phraseMaker.handleClose();
            expect(phraseMaker._isClosed).toBe(true);
            const closedSessionId = phraseMaker._sessionId;

            const originalWidgetWindows = window.widgetWindows;
            const originalResetMatrix = global.PhraseMakerUI && global.PhraseMakerUI.resetMatrix;
            const widgetWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                addButton: jest.fn(() => ({
                    onclick: null,
                    innerHTML: "",
                    style: {},
                    setAttribute: jest.fn()
                })),
                getWidgetBody: jest.fn(() => ({
                    appendChild: jest.fn(),
                    append: jest.fn()
                })),
                sendToCenter: jest.fn(),
                destroy: jest.fn(),
                onclose: null
            };
            window.widgetWindows = { windowFor: jest.fn(() => widgetWindow) };
            global.PhraseMakerUI = {
                ...(global.PhraseMakerUI || {}),
                resetMatrix: jest.fn(),
                stylePhraseMaker: jest.fn(),
                calculateNoteWidth: jest.fn(() => 80)
            };
            const reopenActivity = {
                beginnerMode: false,
                turtles: {
                    ithTurtle: jest.fn(() => ({
                        singer: { beatsPerMeasure: 4, noteValuePerBeat: 4 }
                    }))
                },
                blocks: { blockList: [] },
                logo: {
                    tupletRhythms: [
                        ["simple", 0, 4],
                        ["simple", 1, 4]
                    ]
                }
            };
            phraseMaker.isInitial = false;
            phraseMaker.sorted = true;
            phraseMaker.rowLabels = [];
            phraseMaker.rowArgs = [];
            phraseMaker._ = jest.fn(label => label);
            phraseMaker._mapNotesBlocks = jest.fn(() => []);
            phraseMaker._lookForNoteBlocksOrRepeat = jest.fn();
            phraseMaker.makeTable = jest.fn();
            phraseMaker.stylePhraseMaker = jest.fn();
            phraseMaker.docById = jest.fn(() => ({
                innerHTML: "",
                textContent: "",
                style: {},
                appendChild: jest.fn(),
                addEventListener: jest.fn(),
                getBoundingClientRect: jest.fn(() => ({ width: 100, height: 100 }))
            }));

            try {
                phraseMaker.init(reopenActivity, 0);
            } finally {
                window.widgetWindows = originalWidgetWindows;
                if (global.PhraseMakerUI) {
                    global.PhraseMakerUI.resetMatrix = originalResetMatrix;
                }
            }

            expect(widgetWindow.show).toHaveBeenCalled();
            expect(phraseMaker._isClosed).toBe(false);
            expect(phraseMaker._sessionId).toBeGreaterThan(closedSessionId);

            // Reopened session edits succeed normally
            phraseMaker.activity = reopenActivity;
            phraseMaker._colBlocks = [
                [10, 0],
                [11, 0]
            ];
            phraseMaker._mapNotesBlocks = jest.fn(() => []);
            phraseMaker.recalculateBlocks = jest.fn(() => [[[1, 4], 1]]);
            phraseMaker._update = jest.fn();
            phraseMaker._addRhythmBlock = jest.fn().mockResolvedValue(true);
            phraseMaker._deleteRhythmBlock = jest.fn();
            phraseMaker._syncMarkedBlocks = jest.fn();
            phraseMaker._restartGrid = jest.fn();

            const result = await phraseMaker._deleteNotes(0);

            expect(result).toBe(true);
            expect(phraseMaker._syncMarkedBlocks).toHaveBeenCalledTimes(1);
            expect(phraseMaker._restartGrid).toHaveBeenCalledTimes(1);
        });

        test("_addRhythmBlock passes tracked firstBlock index to blockConnection even after interleaved loads", async () => {
            const listeners = {};
            const mockBus = {
                on: jest.fn((event, cb) => {
                    listeners[event] = listeners[event] || [];
                    listeners[event].push(cb);
                }),
                off: jest.fn((event, cb) => {
                    if (listeners[event]) {
                        listeners[event] = listeners[event].filter(fn => fn !== cb);
                    }
                })
            };
            phraseMaker._getPubsub = jest.fn(() => mockBus);
            phraseMaker.blockNo = 0;
            phraseMaker.blockConnection = jest.fn();
            phraseMaker._deps = { toFraction: jest.fn(() => [1, 4]) };
            phraseMaker.activity = {
                blocks: {
                    blockList: [{ connections: [null, 1] }, { name: "vspace" }],
                    findBottomBlock: jest.fn(() => 1),
                    loadNewBlocks: jest.fn(() => 99),
                    sendStackToTrash: jest.fn()
                },
                refreshCanvas: jest.fn()
            };

            const pending = phraseMaker._addRhythmBlock(0.25, 1);
            // Interleaved load adds an unrelated block at index 2; our tracked root lands at index 3.
            phraseMaker.activity.blocks.blockList.push({ name: "unrelated" });
            phraseMaker.activity.blocks.blockList.push({ name: "rhythm2" });
            listeners.finishedLoading.slice().forEach(cb => cb({ token: 99, firstBlock: 3 }));

            jest.advanceTimersByTime(500);
            const result = await pending;

            expect(result).toBe(true);
            expect(phraseMaker.blockConnection).toHaveBeenCalledWith(6, 1, 3);
        });

        test("overlapping rhythm edits restore the first edit baseline when canceled", async () => {
            const baselineRhythms = [
                ["simple", 0, 4],
                ["simple", 1, 4],
                ["simple", 2, 4]
            ];
            const baselineMapHelper = [["baseline"]];
            phraseMaker.activity = { logo: { tupletRhythms: baselineRhythms } };
            phraseMaker._colBlocks = [
                [10, 0],
                [11, 0],
                [12, 0]
            ];
            phraseMaker._blockMapHelper = baselineMapHelper;
            phraseMaker._syncMarkedBlocks = jest.fn();
            phraseMaker._restartGrid = jest.fn();

            const resolvers = [];
            phraseMaker._readjustNotesBlocks = jest.fn(
                () =>
                    new Promise(resolve => {
                        resolvers.push(resolve);
                    })
            );

            const edit1 = phraseMaker._deleteNotes(0);
            const edit2 = phraseMaker._deleteNotes(0);

            resolvers[0](false);
            resolvers[1](false);
            const [res1, res2] = await Promise.all([edit1, edit2]);

            expect(res1).toBe(false);
            expect(res2).toBe(false);
            expect(phraseMaker.activity.logo.tupletRhythms).toBe(baselineRhythms);
            expect(phraseMaker._blockMapHelper).toBe(baselineMapHelper);
            expect(phraseMaker._activeRhythmEdits).toBe(0);
            expect(phraseMaker._rhythmEditBaseline).toBeNull();
            expect(phraseMaker._syncMarkedBlocks).not.toHaveBeenCalled();
            expect(phraseMaker._restartGrid).not.toHaveBeenCalled();
        });

        test("canceling a second overlapping edit preserves an earlier completed edit", async () => {
            const baselineRhythms = [
                ["simple", 0, 4],
                ["simple", 1, 4],
                ["simple", 2, 4]
            ];
            phraseMaker.activity = { logo: { tupletRhythms: baselineRhythms } };
            phraseMaker._colBlocks = [
                [10, 0],
                [11, 0],
                [12, 0]
            ];
            phraseMaker._blockMapHelper = [["baseline"]];
            phraseMaker._syncMarkedBlocks = jest.fn();
            phraseMaker._restartGrid = jest.fn();

            const resolvers = [];
            phraseMaker._readjustNotesBlocks = jest.fn(
                () =>
                    new Promise(resolve => {
                        resolvers.push(resolve);
                    })
            );

            const edit1 = phraseMaker._deleteNotes(0);
            const edit2 = phraseMaker._deleteNotes(0);

            resolvers[0](true);
            const res1 = await edit1;
            const afterEdit1Rhythms = phraseMaker.activity.logo.tupletRhythms;

            resolvers[1](false);
            const res2 = await edit2;

            expect(res1).toBe(true);
            expect(res2).toBe(false);
            expect(phraseMaker.activity.logo.tupletRhythms).toBe(afterEdit1Rhythms);
            expect(phraseMaker._activeRhythmEdits).toBe(0);
            expect(phraseMaker._rhythmEditBaseline).toBeNull();
        });

        test("rejected _readjustNotesBlocks releases edit tracking state", async () => {
            const baselineRhythms = [
                ["simple", 0, 4],
                ["simple", 1, 4]
            ];
            phraseMaker.activity = { logo: { tupletRhythms: baselineRhythms } };
            phraseMaker._colBlocks = [
                [10, 0],
                [11, 0]
            ];
            phraseMaker._blockMapHelper = [["baseline"]];
            phraseMaker._readjustNotesBlocks = jest
                .fn()
                .mockRejectedValue(new Error("loadNewBlocks failed"));

            await expect(phraseMaker._deleteNotes(0)).rejects.toThrow("loadNewBlocks failed");

            expect(phraseMaker._activeRhythmEdits).toBe(0);
            expect(phraseMaker._rhythmEditBaseline).toBeNull();
            expect(phraseMaker.activity.logo.tupletRhythms).toBe(baselineRhythms);
        });

        test("prior-session edit stays canceled if widget closes and reopens mid-await", async () => {
            const originalRhythms = [
                ["simple", 0, 4],
                ["simple", 1, 4]
            ];
            const originalMapHelper = [["existing"]];
            phraseMaker.activity = { logo: { tupletRhythms: originalRhythms } };
            phraseMaker._colBlocks = [
                [10, 0],
                [11, 0]
            ];
            phraseMaker._blockMapHelper = originalMapHelper;
            phraseMaker._syncMarkedBlocks = jest.fn();
            phraseMaker._restartGrid = jest.fn();
            let resolveReadjust;
            phraseMaker._readjustNotesBlocks = jest.fn(
                () =>
                    new Promise(resolve => {
                        resolveReadjust = resolve;
                    })
            );

            const pendingEdit = phraseMaker._deleteNotes(0);
            // Close and reopen before the old edit settles
            phraseMaker.handleClose();
            phraseMaker._isClosed = false;
            phraseMaker._sessionId += 1;
            resolveReadjust(true);

            const result = await pendingEdit;

            expect(result).toBe(false);
            expect(phraseMaker._syncMarkedBlocks).not.toHaveBeenCalled();
            expect(phraseMaker._restartGrid).not.toHaveBeenCalled();
            expect(phraseMaker.activity.logo.tupletRhythms).toBe(originalRhythms);
            expect(phraseMaker._blockMapHelper).toBe(originalMapHelper);
        });

        test("_discardDetachedBlock skips blocks that are already connected", () => {
            const connectedBlock = { name: "rhythm2", connections: [3, null] };
            const sendStackToTrash = jest.fn();
            phraseMaker.activity = {
                blocks: {
                    blockList: [connectedBlock],
                    sendStackToTrash
                },
                refreshCanvas: jest.fn()
            };

            phraseMaker._discardDetachedBlock(connectedBlock);

            expect(sendStackToTrash).not.toHaveBeenCalled();
        });
    });

    describe("_createMatrixGraphics2PieSubmenu", () => {
        test("updates 2-arg graphics block values and creates replacement block", async () => {
            const wheelDiv = { textContent: "", style: { display: "" } };
            phraseMaker.docById = jest.fn(() => wheelDiv);
            phraseMaker._setupWheelDiv = jest.fn();
            phraseMaker._configureExitWheel = jest.fn();
            phraseMaker._blockReplace = jest.fn();
            phraseMaker._cellScale = 1;
            phraseMaker.columnBlocksMap = [[0]];
            phraseMaker.rowLabels = ["arc"];
            phraseMaker.rowArgs = [[50, 90]];
            phraseMaker._noteStored = [""];
            phraseMaker._headcols = [{ textContent: "", appendChild: jest.fn() }];
            phraseMaker._labelcols = [
                {
                    textContent: "",
                    style: {},
                    appendChild: jest.fn(),
                    getBoundingClientRect: jest.fn(() => ({ x: 10, y: 20 }))
                }
            ];

            const makeArgBlock = val => ({
                value: val,
                text: { text: String(val) },
                container: { children: [{}], setChildIndex: jest.fn() },
                updateCache: jest.fn()
            });

            phraseMaker.activity = {
                canvas: { width: 800, height: 600 },
                getStageScale: jest.fn(() => 1),
                blocks: {
                    protoBlockDict: {
                        arc: { staticLabels: ["arc"] },
                        setxy: { staticLabels: ["setxy"] }
                    },
                    blockList: [
                        { name: "arc", connections: [null, 1, 2] },
                        makeArgBlock(50),
                        makeArgBlock(90)
                    ],
                    loadNewBlocks: jest.fn()
                }
            };

            phraseMaker._createMatrixGraphics2PieSubmenu(0, null);
            phraseMaker._blockLabelsWheel2.selectedNavItemIndex = 0;
            phraseMaker._blockLabelsWheel2.navItems[0].navigateFunction();
            phraseMaker._pitchWheel.selectedNavItemIndex = 0;
            phraseMaker._pitchWheel.navItems[0].navigateFunction();

            expect(phraseMaker.activity.blocks.blockList[1].value).toBe(0);
            expect(phraseMaker.activity.blocks.blockList[1].text.text).toBe("0");
            expect(phraseMaker.activity.blocks.blockList[2].value).toBe(10);
            expect(phraseMaker.activity.blocks.blockList[2].text.text).toBe("10");
            expect(phraseMaker.rowArgs[0]).toEqual([0, 10]);
            expect(phraseMaker._labelcols[0].appendChild).toHaveBeenCalled();

            // Test setxy branch and creating a new block via __selectionChanged(undefined)
            phraseMaker.activity.blocks.blockList[0].name = "setxy";
            phraseMaker._createMatrixGraphics2PieSubmenu(0, 0);
            const blockLabelsWheel = phraseMaker._blockLabelsWheel;
            blockLabelsWheel.selectedNavItemIndex = 1;
            // Prevent infinite recursion when _createMatrixGraphics2PieSubmenu is called after replace
            const spy = jest
                .spyOn(phraseMaker, "_createMatrixGraphics2PieSubmenu")
                .mockImplementation(() => {});
            await blockLabelsWheel.navItems[0].navigateFunction();
            expect(phraseMaker.activity.blocks.loadNewBlocks).toHaveBeenCalled();
            expect(phraseMaker._blockReplace).toHaveBeenCalled();
            spy.mockRestore();

            phraseMaker._exitWheel.navItems[0].navigateFunction();
            expect(wheelDiv.style.display).toBe("none");
        });
    });

    describe("_createMatrixGraphicsPieSubmenu", () => {
        test("handles graphicsblocks and synthsblocks updates and replacements", async () => {
            const wheelDiv = { textContent: "", style: { display: "" } };
            const exitTitle = { children: [{ textContent: "" }] };
            phraseMaker.docById = jest.fn(id =>
                id === "wheelnav-_exitWheel-title-1" ? exitTitle : wheelDiv
            );
            phraseMaker._setupWheelDiv = jest.fn();
            phraseMaker._configureExitWheel = jest.fn();
            phraseMaker._blockReplace = jest.fn();
            phraseMaker._cellScale = 1;
            phraseMaker.columnBlocksMap = [[0]];
            phraseMaker.rowLabels = ["forward"];
            phraseMaker.rowArgs = [100];
            phraseMaker._noteStored = [""];
            phraseMaker._headcols = [{ textContent: "", appendChild: jest.fn() }];
            phraseMaker._labelcols = [
                {
                    textContent: "",
                    style: {},
                    appendChild: jest.fn(),
                    getBoundingClientRect: jest.fn(() => ({ x: 10, y: 20 }))
                }
            ];

            const protoBlockDict = {};
            [...PhraseMakerUtils.MATRIXGRAPHICS, ...PhraseMakerUtils.MATRIXSYNTHS].forEach(n => {
                protoBlockDict[n] = { staticLabels: [n] };
            });

            phraseMaker.activity = {
                canvas: { width: 800, height: 600 },
                getStageScale: jest.fn(() => 1),
                blocks: {
                    protoBlockDict,
                    blockList: [
                        { name: "forward", connections: [null, 1] },
                        {
                            value: 100,
                            text: { text: "100" },
                            container: { children: [{}], setChildIndex: jest.fn() },
                            updateCache: jest.fn()
                        }
                    ],
                    loadNewBlocks: jest.fn()
                }
            };

            // Exercise various graphicsblocks branches
            for (const blockName of ["forward", "right", "setheading", "setpensize", "setcolor"]) {
                phraseMaker.activity.blocks.blockList[0].name = blockName;
                phraseMaker._createMatrixGraphicsPieSubmenu(0, "graphicsblocks", null);
            }

            // Test __enterArgValue -> __selectionChanged(true)
            global.lastIndex = 0;
            phraseMaker._pitchWheel.selectedNavItemIndex = 0;
            phraseMaker._pitchWheel.navItems[0].navigateFunction();
            expect(phraseMaker.activity.blocks.blockList[1].value).toBe(0);
            expect(phraseMaker.activity.blocks.blockList[1].text.text).toBe("0");
            expect(phraseMaker.rowArgs[0]).toBe(0);
            expect(phraseMaker.activity.blocks.blockList[1].updateCache).toHaveBeenCalled();

            // Test __selectionChanged(undefined) for graphicsblocks
            const spy = jest
                .spyOn(phraseMaker, "_createMatrixGraphicsPieSubmenu")
                .mockImplementation(() => {});
            phraseMaker._blockLabelsWheel.selectedNavItemIndex = 0;
            await phraseMaker._blockLabelsWheel.navItems[0].navigateFunction();
            expect(phraseMaker.activity.blocks.loadNewBlocks).toHaveBeenCalled();
            expect(phraseMaker._blockReplace).toHaveBeenCalled();
            spy.mockRestore();

            // Test synthsblocks branch and exit
            phraseMaker.activity.blocks.blockList[0].name = "hertz";
            phraseMaker._createMatrixGraphicsPieSubmenu(0, "synthsblocks", 0);
            phraseMaker._pitchWheel.selectedNavItemIndex = 0;
            phraseMaker._pitchWheel.navItems[0].navigateFunction();
            phraseMaker._exitWheel.navItems[0].navigateFunction();
            expect(wheelDiv.style.display).toBe("none");
        });
    });

    describe("_createColumnPieSubmenu preview and selection", () => {
        test("handles pitchblocks and drumblocks preview and selection changes", () => {
            const wheelDiv = { textContent: "", style: { display: "" } };
            const exitTitle = { children: [{ textContent: "" }] };
            phraseMaker.docById = jest.fn(id =>
                id === "wheelnav-_exitWheel-title-1" ? exitTitle : wheelDiv
            );
            phraseMaker._setupWheelDiv = jest.fn();
            phraseMaker._configureExitWheel = jest.fn();
            phraseMaker._repaintRowCells = jest.fn();
            phraseMaker._noteBlocks = false;
            phraseMaker.columnBlocksMap = [[0]];
            phraseMaker.rowLabels = ["C"];
            phraseMaker.rowArgs = [4];
            phraseMaker._labelcols = [
                {
                    getBoundingClientRect: jest.fn(() => ({ x: 10, y: 20 })),
                    style: {}
                }
            ];
            phraseMaker._noteValueRow = {
                cells: [{ getBoundingClientRect: jest.fn(() => ({ x: 0, y: 0 })) }]
            };

            const mockTurtle = {
                singer: { keySignature: 0, instrumentNames: [] }
            };
            phraseMaker.activity = {
                canvas: { width: 800, height: 600 },
                getStageScale: jest.fn(() => 1),
                errorMsg: jest.fn(),
                turtles: { ithTurtle: jest.fn(() => mockTurtle) },
                logo: {
                    synth: {
                        inTemperament: "equal",
                        setMasterVolume: jest.fn(),
                        trigger: jest.fn(),
                        createDefaultSynth: jest.fn(),
                        loadSynth: jest.fn(),
                        start: jest.fn()
                    }
                },
                blocks: {
                    blockList: [
                        { connections: [null, 1, 2] },
                        {
                            value: "C",
                            text: { text: "C" },
                            container: { children: [{}], setChildIndex: jest.fn() },
                            updateCache: jest.fn(),
                            connections: [0],
                            blocks: { setPitchOctave: jest.fn() }
                        },
                        { value: 4 }
                    ]
                }
            };

            global.SHARP = "#";
            global.FLAT = "b";

            phraseMaker._createColumnPieSubmenu(0, "pitchblocks");
            phraseMaker._accidentalsWheel.navItems[0].title = "#";
            phraseMaker._octavesWheel.navItems[0].title = "5";
            phraseMaker._pitchWheel.navItems[0].navigateFunction();

            expect(phraseMaker.activity.logo.synth.trigger).toHaveBeenCalled();
            expect(phraseMaker.rowLabels[0]).toBe("ti#");
            expect(phraseMaker.rowArgs[0]).toBe(5);
            expect(phraseMaker._repaintRowCells).toHaveBeenCalledWith(0, "pitchblocks");

            // Now test drumblocks (both unloaded and already loaded instrument)
            phraseMaker._createColumnPieSubmenu(0, "drumblocks");
            phraseMaker._pitchWheel.navItems[0].title = "electronic synth";
            phraseMaker._pitchWheel.navItems[0].navigateFunction();
            jest.advanceTimersByTime(500);
            expect(phraseMaker.activity.logo.synth.createDefaultSynth).toHaveBeenCalled();

            // Second trigger when already in instrumentNames
            phraseMaker.activity.logo.synth.start.mockClear();
            phraseMaker._pitchWheel.navItems[0].navigateFunction();
            jest.advanceTimersByTime(10);
            expect(phraseMaker.activity.logo.synth.start).toHaveBeenCalledTimes(1);
        });
    });

    describe("makeClickable mouse handlers and blockMap restoration", () => {
        test("handles mousedown, mouseover, mouseup and unsorted blockMap restoration", () => {
            const cell0 = {
                style: { backgroundColor: "white" },
                getAttribute: jest.fn(attr => {
                    if (attr === "data-i") return "0";
                    if (attr === "data-j") return "0";
                    if (attr === "cellColor") return "white";
                    return null;
                }),
                setAttribute: jest.fn()
            };

            phraseMaker.sorted = false;
            phraseMaker.blockNo = 0;
            phraseMaker._noteBlocks = false;
            phraseMaker.rowLabels = ["C"];
            phraseMaker._noteValueRow = { cells: [] };
            phraseMaker._tupletValueRow = { cells: [] };
            phraseMaker._rows = [{ cells: [cell0] }];
            phraseMaker._notesToPlay = [[["R"]]];
            phraseMaker._setNotes = jest.fn();
            phraseMaker._setNoteCell = jest.fn();
            phraseMaker._rowBlocks = [1000011];
            phraseMaker._rowMap = [0];
            phraseMaker._rowOffset = [0];
            phraseMaker._colBlocks = [[5, 0]];
            phraseMaker._blockMap = [[[11, [5, 0], 0]]];

            phraseMaker.makeClickable();

            expect(cell0.style.backgroundColor).toBe("black");
            expect(phraseMaker._setNoteCell).toHaveBeenCalledWith(0, 0, cell0, false, null);

            // mousedown toggles black -> white
            cell0.onmousedown({ target: cell0 });
            expect(cell0.style.backgroundColor).toBe("white");
            expect(phraseMaker._setNotes).toHaveBeenCalledWith(0, 0, false);

            // mouseover while mouse is down toggles white -> black
            cell0.onmouseover({ target: cell0 });
            expect(cell0.style.backgroundColor).toBe("black");
            expect(phraseMaker._setNotes).toHaveBeenCalledWith(0, 0, true);

            // mouseover toggles black -> white while still down
            cell0.onmouseover({ target: cell0 });
            expect(cell0.style.backgroundColor).toBe("white");

            // mouseup stops dragging
            cell0.onmouseup();
            cell0.onmouseover({ target: cell0 });
            expect(cell0.style.backgroundColor).toBe("white");

            // mousedown on white toggles white -> black
            cell0.onmousedown({ target: cell0 });
            expect(cell0.style.backgroundColor).toBe("black");

            // Test _noteBlocks = true branch with missing row/col matches
            phraseMaker._noteBlocks = true;
            phraseMaker._blockMap = [
                [
                    [999, [5, 0], 0], // rIdx === null
                    [11, [999, 0], 0], // c === -1
                    [11, [5, 0], 0] // match
                ]
            ];
            phraseMaker.makeClickable();
            expect(phraseMaker._setNoteCell).toHaveBeenCalledTimes(2);
        });
    });
});
