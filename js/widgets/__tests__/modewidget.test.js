/**
 * MusicBlocks v3.6.2
 *
 * @author Ashutosh Singh
 *
 * @copyright 2026 Ashutosh Singh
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
 *
 * You should have received a copy of the GNU Affero General Public
 * License along with this library; if not, write to the Free Software
 * Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA
 */

const ModeWidget = require("../modewidget.js");
const ManagedTimer = require("../../utils/ManagedTimer.js");
global.ManagedTimer = ManagedTimer;
global.makeKeyboardAccessible = require("../../utils/dom-helpers.js").makeKeyboardAccessible;

// --- 1. Global Mocks ---
global._ = msg => msg;
global.announceToScreenReader = jest.fn();
global.platformColor = {
    selectorBackground: "#FFFFFF",
    selectorBackgroundHOVER: "#EEEEEE",
    modeWheelcolors: ["#FF0000", "#00FF00"],
    modeGroupWheelcolors: ["#111111"],
    modePieMenusIfColorPush: "#333333",
    modePieMenusElseColorPush: "#444444",
    textColor: "#ffffff",
    orange: "#FFA500"
};
global.DEFAULTVOICE = "piano";
global.last = arr => arr[arr.length - 1];

// Mock utils
const createClassListMock = () => {
    const classes = new Set();
    return {
        add: jest.fn((...cls) => cls.forEach(c => classes.add(c))),
        remove: jest.fn((...cls) => cls.forEach(c => classes.delete(c))),
        contains: jest.fn(c => classes.has(c)),
        toggle: jest.fn((c, force) => {
            const has = classes.has(c);
            const next = force !== undefined ? !!force : !has;
            if (next) classes.add(c);
            else classes.delete(c);
            return next;
        })
    };
};

global.docById = jest.fn().mockImplementation(id => ({
    style: {},
    classList: createClassListMock(),
    innerHTML: "",
    append: jest.fn(),
    appendChild: jest.fn(),
    replaceChildren: jest.fn(),
    removeChild: jest.fn(),
    firstChild: null,
    rows: [{ cells: [{ innerHTML: "" }] }, { cells: [{ innerHTML: "" }] }],
    insertRow: jest.fn().mockReturnValue({
        insertCell: jest.fn().mockReturnValue({
            style: {},
            classList: createClassListMock(),
            innerHTML: "",
            appendChild: jest.fn(),
            append: jest.fn()
        })
    })
}));

global.getNote = jest.fn().mockReturnValue(["C", "4"]);
global.closeSharePopup = jest.fn();
global.keySignatureToMode = jest.fn().mockReturnValue(["C", "ionian"]);
global.normalizeNoteAccidentals = jest.fn().mockImplementation(n => n);
global.MUSICALMODES = {
    ionian: [2, 2, 1, 2, 2, 2, 1],
    minor: [2, 1, 2, 2, 1, 2, 2]
};
global.TEMPERAMENT = {
    "equal": { isEDO: true, pitchNumber: 12 },
    "just intonation": { isEDO: false, pitchNumber: 12 }
};
global.getCurrentEDO = jest.fn().mockReturnValue(12);
global.getModePattern = jest.fn().mockReturnValue([2, 2, 1, 2, 2, 2, 1]);
global.DEFAULTMODE = "major";
global.piemenuModes = jest.fn();

// Shared mode pie menu helpers, required from musicutils so the smoke tests
// exercise the real extraction logic (modewidget.js sees them as globals).
global.MODE_PIE_MENUS = {
    5: ["minor pentatonic", " ", " ", " ", " ", " ", " ", " ", " ", " ", " ", " "],
    7: ["ionian", " ", "dorian", " ", " ", " ", " ", " ", " ", "aeolian", " ", " "],
    custom: [" ", " ", " ", " ", " ", " ", " ", " ", " ", " ", " ", " "]
};
const {
    getSavedCustomModes,
    getModeNamesForGroup,
    getModeLabel,
    getModeNameFromLabel,
    getModeSliceColors,
    getModeGroupTitleFont,
    getModeSliceFont,
    scalePatternToEDO,
    isNonEDO,
    getNonEDOModeSteps,
    getNonEDOFrequency,
    isEquallyTempered,
    pitchToFrequency
} = require("../../utils/musicutils.js");
const { configureWheel, updateWheelItems } = require("../../utils/piemenu.js");
global.getSavedCustomModes = getSavedCustomModes;
global.getModeNamesForGroup = getModeNamesForGroup;
global.getModeLabel = getModeLabel;
global.getModeNameFromLabel = getModeNameFromLabel;
global.getModeSliceColors = getModeSliceColors;
global.updateWheelItems = updateWheelItems;
global.getModeGroupTitleFont = getModeGroupTitleFont;
global.getModeSliceFont = getModeSliceFont;
global.configureWheel = configureWheel;
global.scalePatternToEDO = scalePatternToEDO;
global.isNonEDO = isNonEDO;
global.getNonEDOModeSteps = getNonEDOModeSteps;
global.getNonEDOFrequency = getNonEDOFrequency;
global.isEquallyTempered = isEquallyTempered;
global.isUnsafeObjectKey = key => ["__proto__", "constructor", "prototype"].includes(key);
global.TuningFormats = require("../../utils/tuningformats");
global.pitchToFrequency = pitchToFrequency || jest.fn().mockReturnValue(440);
global.generateNoteNames =
    global.generateNoteNames ||
    jest.fn().mockReturnValue(["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]);
global.numberToPitch = global.numberToPitch || jest.fn().mockReturnValue(["C", 4]);
global.NOTESTABLE = global.NOTESTABLE || [
    "C",
    "C#",
    "D",
    "D#",
    "E",
    "F",
    "F#",
    "G",
    "G#",
    "A",
    "A#",
    "B"
];

// Mock slicePath
global.slicePath = jest.fn().mockReturnValue({
    DonutSlice: jest.fn(),
    DonutSliceCustomization: jest.fn().mockReturnValue({})
});

// Mock wheelnav
global.wheelnav = jest.fn().mockImplementation(() => {
    const navItemTemplate = () => ({
        title: "",
        navItem: {
            hide: jest.fn(),
            show: jest.fn()
        },
        navigateFunction: null,
        fillAttr: "",
        titleAttr: {},
        titleHoverAttr: {},
        titleSelectedAttr: {},
        sliceHoverAttr: {},
        slicePathAttr: {},
        sliceSelectedAttr: {},
        basicNavTitleMax: {},
        basicNavTitleMin: {},
        hoverNavTitleMax: {},
        hoverNavTitleMin: {},
        selectedNavTitleMax: {},
        selectedNavTitleMin: {},
        initNavTitle: {}
    });
    const mockWheel = {
        raphael: {},
        colors: [],
        slicePathFunction: null,
        slicePathCustom: {},
        sliceSelectedPathCustom: {},
        sliceInitPathCustom: {},
        navItems: [],
        titleFont: "",
        selectedNavItemIndex: 0,
        createWheel: jest.fn().mockImplementation(function (labels) {
            if (labels) {
                this.navItems = labels.map((l, i) => {
                    const item = navItemTemplate();
                    item.title = l;
                    return item;
                });
            }
        }),
        navigateWheel: jest.fn().mockImplementation(function (index) {
            this.selectedNavItemIndex = index;
            if (
                this.navItems[index] &&
                typeof this.navItems[index].navigateFunction === "function"
            ) {
                this.navItems[index].navigateFunction();
            }
        }),
        refreshWheel: jest.fn(),
        removeWheel: jest.fn(),
        initWheel: jest.fn().mockImplementation(function (labels) {
            if (labels) {
                this.navItems = labels.map(l => {
                    const item = navItemTemplate();
                    item.title = l;
                    return item;
                });
            }
        })
    };
    return mockWheel;
});

// Mock Window
if (typeof window === "undefined") {
    global.window = {};
}
window.innerWidth = 1024;
window.widgetWindows = {
    windowFor: jest.fn().mockReturnValue({
        clear: jest.fn(),
        show: jest.fn(),
        destroy: jest.fn(),
        updateTitle: jest.fn(),
        addButton: jest.fn().mockImplementation(() => {
            const btn = {
                append: jest.fn(),
                appendChild: jest.fn(),
                replaceChildren: jest.fn(),
                removeChild: jest.fn(),
                setAttribute: jest.fn(),
                firstChild: null
            };
            btn.onclick = jest.fn();
            return btn;
        }),
        getWidgetBody: jest.fn().mockReturnValue({
            style: {},
            children: [{ style: {} }],
            offsetHeight: 400,
            append: jest.fn(),
            appendChild: jest.fn(),
            getElementsByTagName: jest.fn().mockReturnValue([
                {
                    style: {},
                    setAttribute: jest.fn()
                }
            ])
        }),
        getWidgetFrame: jest.fn().mockReturnValue({ offsetHeight: 500 }),
        getDragElement: jest.fn().mockReturnValue({ offsetHeight: 20 }),
        isMaximized: jest.fn().mockReturnValue(false),
        sendToCenter: jest.fn()
    })
};

// Mock Document
if (typeof document === "undefined") {
    global.document = {};
}
document.createElement = jest.fn().mockImplementation(tag => ({
    style: {},
    classList: createClassListMock(),
    setAttribute: jest.fn(),
    innerHTML: "",
    append: jest.fn(),
    appendChild: jest.fn(),
    prepend: jest.fn(),
    addEventListener: jest.fn(),
    replaceChildren: jest.fn(),
    removeChild: jest.fn(),
    firstChild: null,
    children: [{ style: {} }],
    querySelector: jest.fn().mockReturnValue({
        style: {},
        setAttribute: jest.fn()
    }),
    insertRow: jest.fn().mockReturnValue({
        insertCell: jest.fn().mockReturnValue({
            style: {},
            classList: createClassListMock(),
            innerHTML: ""
        })
    }),
    getElementById: jest.fn().mockReturnValue({ src: "" })
}));
// Add replaceChildren to modeTableDiv mock (used in constructor)
const originalCreateElement = document.createElement;
document.createElement = jest.fn(tag => {
    const el = originalCreateElement(tag);
    if (!el.replaceChildren) {
        el.replaceChildren = jest.fn();
    }
    return el;
});
document.getElementById = document.createElement; // For internal usage

describe("ModeWidget", () => {
    let modeWidget;
    let mockActivity;

    beforeEach(() => {
        mockActivity = {
            logo: {
                modeBlock: 1,
                resetSynth: jest.fn(),
                synth: {
                    trigger: jest.fn(),
                    stop: jest.fn()
                }
            },
            turtles: {
                ithTurtle: jest.fn().mockReturnValue({
                    singer: { keySignature: "C major" }
                })
            },
            blocks: {
                blockList: [],
                isLoading: jest.fn(() => false),
                runAfterLoad: jest.fn(callback => callback())
            },
            storage: {},
            textMsg: jest.fn(),
            hideMsgs: jest.fn(),
            errorMsg: jest.fn(),
            refreshCanvas: jest.fn()
        };

        modeWidget = new ModeWidget(mockActivity);
    });

    test("announces Mode opened on construction and Mode closed on onclose", () => {
        expect(announceToScreenReader).toHaveBeenCalledWith("Mode opened");
        announceToScreenReader.mockClear();

        modeWidget.widgetWindow.onclose();

        expect(announceToScreenReader).toHaveBeenCalledWith("Mode closed");
    });

    test("should initialize pitch from natural key signature", () => {
        expect(modeWidget._pitch).toBe("C");
    });

    test("should initialize pitch without truncating accidental roots in key signature", () => {
        const testCases = [
            { keySig: "C major", expectedPitch: "C" },
            { keySig: "F# major", expectedPitch: "F#" },
            { keySig: "Bb minor", expectedPitch: "Bb" },
            { keySig: "Db dorian", expectedPitch: "Db" }
        ];

        testCases.forEach(({ keySig, expectedPitch }) => {
            mockActivity.turtles.ithTurtle.mockReturnValue({
                singer: { keySignature: keySig }
            });
            const widget = new ModeWidget(mockActivity);
            expect(widget._pitch).toBe(expectedPitch);
        });
    });

    test("should handle legacy array keySignature values without error", () => {
        const testCases = [
            { keySig: ["C"], expectedPitch: "C" },
            { keySig: ["F#", "major"], expectedPitch: "F#" }
        ];

        testCases.forEach(({ keySig, expectedPitch }) => {
            mockActivity.turtles.ithTurtle.mockReturnValue({
                singer: { keySignature: keySig }
            });
            const widget = new ModeWidget(mockActivity);
            expect(widget._pitch).toBe(expectedPitch);
        });
    });

    test("should calculate major scale intervals correctly", () => {
        modeWidget._selectedNotes = [
            true,
            false,
            true,
            false,
            true,
            true,
            false,
            true,
            false,
            true,
            false,
            true
        ];

        expect(modeWidget._calculateMode()).toEqual([2, 2, 1, 2, 2, 2, 1]);
    });

    test("should return all 1s for chromatic scale", () => {
        modeWidget._selectedNotes = Array(12).fill(true);

        expect(modeWidget._calculateMode()).toEqual(Array(12).fill(1));
    });

    test("should return [12] when only root is selected", () => {
        modeWidget._selectedNotes = [
            true,
            false,
            false,
            false,
            false,
            false,
            false,
            false,
            false,
            false,
            false,
            false
        ];

        expect(modeWidget._calculateMode()).toEqual([12]);
    });

    test("should save and undo state correctly", () => {
        modeWidget._selectedNotes = Array(12).fill(false);
        modeWidget._selectedNotes[0] = true;

        modeWidget._saveState();
        modeWidget._selectedNotes[1] = true;

        modeWidget._undo();

        expect(modeWidget._selectedNotes[1]).toBe(false);
    });

    test("should trigger synth when playing a note", () => {
        modeWidget._playNote(0);

        expect(mockActivity.logo.synth.trigger).toHaveBeenCalled();
    });

    test("12-EDO audition passes a frequency from the preview tuning", () => {
        modeWidget._activeEDO = 12;
        modeWidget._activeTemperamentKey = "equal";
        mockActivity.logo.synth.inTemperament = "just intonation";
        mockActivity.logo.synth.trigger.mockClear();

        modeWidget._triggerNote(0, 12);

        const frequency = mockActivity.logo.synth.trigger.mock.calls[0][1];
        expect(typeof frequency).toBe("number");
        expect(frequency).toBeCloseTo(pitchToFrequency("C", 4, 0, ["C"], "equal"));
    });

    test("12-EDO audition uses saved ratios for a custom preview temperament", () => {
        const key = "customPreviewRatios";
        const previousTemperament = global.TEMPERAMENT[key];
        global.TEMPERAMENT[key] = { isEDO: false, pitchNumber: 12 };
        modeWidget._activeEDO = 12;
        modeWidget._activeTemperamentKey = key;
        mockActivity.logo.synth.getCustomFrequency = jest.fn().mockReturnValue(432);

        try {
            modeWidget._triggerNote(0, 12);

            expect(mockActivity.logo.synth.getCustomFrequency).toHaveBeenCalledWith("C4", key);
            expect(mockActivity.logo.synth.trigger).toHaveBeenLastCalledWith(
                0,
                432,
                modeWidget._noteValue,
                DEFAULTVOICE,
                null,
                null
            );
        } finally {
            if (previousTemperament) {
                global.TEMPERAMENT[key] = previousTemperament;
            } else {
                delete global.TEMPERAMENT[key];
            }
        }
    });

    test("non-EDO labeled temperament plays the octave an octave up", () => {
        const labels = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
        const mu = require("../../utils/musicutils");
        const saved = mu.TEMPERAMENT.testNonEDO;
        const savedGlobal = global.TEMPERAMENT.testNonEDO;
        const entry = {
            isEDO: false,
            noteLabels: labels,
            ratios: labels.map((_, i) => Math.pow(2, i / 12))
        };
        mu.TEMPERAMENT.testNonEDO = entry;
        global.TEMPERAMENT.testNonEDO = entry;
        try {
            modeWidget._activeTemperamentKey = "testNonEDO";
            modeWidget._activeEDO = labels.length;
            mockActivity.logo.synth.trigger.mockClear();

            // Within-octave degree stays at octave 4.
            modeWidget._triggerNote(1, labels.length);
            const expected1 = mu.pitchToFrequency(labels[1], 4, 0, ["C"], "testNonEDO");
            expect(mockActivity.logo.synth.trigger).toHaveBeenLastCalledWith(
                0,
                expected1,
                modeWidget._noteValue,
                DEFAULTVOICE,
                null,
                null
            );

            // The octave note (index === n) wraps to the root label but must
            // sound an octave higher (octave 5), not the starting note.
            modeWidget._triggerNote(labels.length, labels.length);
            const expectedOct = mu.pitchToFrequency(labels[0], 5, 0, ["C"], "testNonEDO");
            expect(mockActivity.logo.synth.trigger).toHaveBeenLastCalledWith(
                0,
                expectedOct,
                modeWidget._noteValue,
                DEFAULTVOICE,
                null,
                null
            );
        } finally {
            if (saved) {
                mu.TEMPERAMENT.testNonEDO = saved;
            } else {
                delete mu.TEMPERAMENT.testNonEDO;
            }
            if (savedGlobal) {
                global.TEMPERAMENT.testNonEDO = savedGlobal;
            } else {
                delete global.TEMPERAMENT.testNonEDO;
            }
        }
    });

    test("should initialize a custom mode with only the root selected", () => {
        modeWidget._resetToCustom();

        expect(modeWidget._selectedNotes[0]).toBe(true);
        expect(modeWidget._selectedNotes.slice(1).every(v => v === false)).toBe(true);
        expect(modeWidget._selectedModeName).toBe("");
    });

    test("should translate notes to a new EDO slice count", () => {
        modeWidget._activeEDO = 12;
        modeWidget._selectedNotes = [
            true,
            false,
            true,
            false,
            true,
            true,
            false,
            true,
            false,
            true,
            false,
            true
        ];

        modeWidget._translateNotesToEDO(19);

        expect(modeWidget._selectedNotes).toHaveLength(19);
        expect(modeWidget._selectedNotes[0]).toBe(true);
    });

    test("should cache source EDO state before translating for round-trip restore", () => {
        // Simulate a 12-EDO major: notes at 0,2,4,5,7,9,11
        modeWidget._activeEDO = 12;
        modeWidget._selectedNotes = [
            true,
            false,
            true,
            false,
            true,
            true,
            false,
            true,
            false,
            true,
            false,
            true
        ];
        const originalNotes = modeWidget._selectedNotes.slice();

        // Cache the 12-EDO state (as _wireEdoSelect now does)
        modeWidget._edoNoteCache[12] = modeWidget._selectedNotes.slice();

        // Switch to 5-EDO (translate + cache destination)
        modeWidget._translateNotesToEDO(5);
        modeWidget._edoNoteCache[5] = modeWidget._selectedNotes.slice();
        modeWidget._activeEDO = 5;

        expect(modeWidget._selectedNotes).toHaveLength(5);

        // Switch back to 12-EDO — should restore from cache, not translate
        modeWidget._selectedNotes = modeWidget._edoNoteCache[12].slice();
        modeWidget._activeEDO = 12;

        expect(modeWidget._selectedNotes).toHaveLength(12);
        expect(modeWidget._selectedNotes).toEqual(originalNotes);
    });

    describe("_wireEdoSelect", () => {
        test("rescales _selectedNotes to a never-before-visited EDO instead of leaving it untranslated", () => {
            modeWidget._activeTemperamentKey = "equal";
            modeWidget.logo.synth.inTemperament = "equal";
            modeWidget._activeEDO = 12;
            // 12-EDO major scale: root, 2nd, 3rd, 4th, 5th, 6th, 7th.
            modeWidget._selectedNotes = [
                true,
                false,
                true,
                false,
                true,
                true,
                false,
                true,
                false,
                true,
                false,
                true
            ];
            modeWidget._edoNoteCache = {};
            const select = prepareSelect(modeWidget);

            const savedGetCurrentEDO = global.getCurrentEDO;
            const savedTemperament = global.TEMPERAMENT;
            global.getCurrentEDO = jest.fn(key => (key === "equal19" ? 19 : 12));
            global.TEMPERAMENT = {
                ...savedTemperament,
                equal19: { isEDO: true, pitchNumber: 19 }
            };

            fireEdoChange(select, "equal19");

            expect(modeWidget._activeEDO).toBe(19);
            expect(modeWidget._selectedNotes).toHaveLength(19);
            // A correct rescale of a 7-note pattern into 19-EDO spreads notes
            // across the full range (scalePatternToEDO puts them at 0, 3, 6,
            // 8, 11, 14, 17). Before the fix, _translateNotesToEDO's guard
            // always short-circuited, so nothing above index 11 ever got
            // selected — the array just got padded with false by
            // _reconcileNotes downstream, silently losing the scale.
            expect(modeWidget._selectedNotes.slice(12).some(v => v === true)).toBe(true);

            global.getCurrentEDO = savedGetCurrentEDO;
            global.TEMPERAMENT = savedTemperament;
        });

        test("restores from cache instead of re-translating on a previously-visited EDO", () => {
            modeWidget._activeTemperamentKey = "equal";
            modeWidget.logo.synth.inTemperament = "equal";
            modeWidget._activeEDO = 12;
            const twelveEdoNotes = [
                true,
                false,
                true,
                false,
                true,
                true,
                false,
                true,
                false,
                true,
                false,
                true
            ];
            modeWidget._selectedNotes = twelveEdoNotes.slice();
            modeWidget._edoNoteCache = {};
            const select = prepareSelect(modeWidget);

            const savedGetCurrentEDO = global.getCurrentEDO;
            const savedTemperament = global.TEMPERAMENT;
            global.getCurrentEDO = jest.fn(key => (key === "equal19" ? 19 : 12));
            global.TEMPERAMENT = {
                ...savedTemperament,
                equal19: { isEDO: true, pitchNumber: 19 }
            };

            // Visit 19-EDO once, then switch back to 12-EDO.
            fireEdoChange(select, "equal19");
            fireEdoChange(select, "equal");

            expect(modeWidget._activeEDO).toBe(12);
            expect(modeWidget._selectedNotes).toEqual(twelveEdoNotes);

            global.getCurrentEDO = savedGetCurrentEDO;
            global.TEMPERAMENT = savedTemperament;
        });
    });

    describe("messages can be translated", () => {
        // A translation can only be found if the text passed to _() is always the same.
        const translations = {
            "Mode remapped from %1-EDO to %2-EDO. Some notes may have changed.": "remap %2 < %1",
            "Restored your %s-EDO selection.": "restored %s",
            "Mode %1 is %2-EDO; preview tuning switched from %3-EDO to %2-EDO.": "%3 > %2: %1",
            "Mode %1 restored preview tuning %2.": "%2 for %1",
            "Previewing in %s-EDO tuning.": "now %s",
            "Previewing %s.": "now in %s"
        };
        let savedTranslate, savedGetCurrentEDO, savedTemperament;

        beforeEach(() => {
            savedTranslate = global._;
            savedGetCurrentEDO = global.getCurrentEDO;
            savedTemperament = global.TEMPERAMENT;
            global._ = msg => translations[msg] ?? msg;
            global.getCurrentEDO = jest.fn(key => (key === "equal19" ? 19 : 12));
            global.TEMPERAMENT = {
                ...savedTemperament,
                equal19: { isEDO: true, pitchNumber: 19 }
            };
            modeWidget._activeTemperamentKey = "equal";
            modeWidget.logo.synth.inTemperament = "equal";
            modeWidget._activeEDO = 12;
            modeWidget._selectedNotes = Array(12).fill(true);
            modeWidget._edoNoteCache = {};
            mockActivity.textMsg.mockClear();
        });

        afterEach(() => {
            global._ = savedTranslate;
            global.getCurrentEDO = savedGetCurrentEDO;
            global.TEMPERAMENT = savedTemperament;
        });

        test("remapping to a smaller EDO and restoring a cached one", () => {
            const select = prepareSelect(modeWidget);
            fireEdoChange(select, "equal19");
            modeWidget._edoNoteCache = {};
            fireEdoChange(select, "equal");
            expect(mockActivity.textMsg).toHaveBeenLastCalledWith("remap 12 < 19", 3000);

            fireEdoChange(select, "equal19");
            expect(mockActivity.textMsg).toHaveBeenLastCalledWith("restored 19", 3000);
        });

        test("switching the tuning", () => {
            const select = prepareSelect(modeWidget);
            fireEdoChange(select, "equal19");
            expect(mockActivity.textMsg).toHaveBeenCalledWith("now 19", 3000);

            global.TEMPERAMENT["my $& tuning"] = { isEDO: false, pitchNumber: 12 };
            fireEdoChange(select, "my $& tuning");
            expect(mockActivity.textMsg).toHaveBeenCalledWith("now in my $& tuning", 3000);
        });

        test("loading a mode that switches the tuning", () => {
            const pattern = Array(19).fill(1);
            localStorage.setItem(
                "customModes",
                JSON.stringify([
                    { name: "my %2 mode", pattern, edo: 19, temperamentKey: "equal19" }
                ])
            );
            modeWidget._loadMode("my %2 mode", pattern, prepareSelect(modeWidget));
            expect(mockActivity.textMsg).toHaveBeenLastCalledWith("12 > 19: my %2 mode", 3000);
            localStorage.removeItem("customModes");
        });

        test("loading a mode that restores its temperament", () => {
            const pattern = Array(12).fill(1);
            modeWidget._activeTemperamentKey = "just intonation";
            modeWidget._saveCustomMode("jiMode", pattern);
            modeWidget._activeTemperamentKey = "equal";
            modeWidget._loadMode("jiMode", pattern, prepareSelect(modeWidget));
            expect(mockActivity.textMsg).toHaveBeenLastCalledWith(
                expect.stringMatching(/^just intonation for jiMode$/i),
                3000
            );
            modeWidget._deleteCustomMode("jiMode");
        });
    });

    test("EDO switching, wheel rebuild, and import leave project temperament unchanged", () => {
        const savedGlobals = {
            TEMPERAMENT: global.TEMPERAMENT,
            getCurrentEDO: global.getCurrentEDO,
            isEquallyTempered: global.isEquallyTempered
        };
        const synth = modeWidget.logo.synth;
        const temperamentChanged = jest.fn();
        synth.inTemperament = "just intonation";
        synth.temperamentChanged = temperamentChanged;
        global.TEMPERAMENT = {
            ...savedGlobals.TEMPERAMENT,
            equal19: { isEDO: true, edo: 19, pitchNumber: 19 }
        };
        global.getCurrentEDO = key => (key === "equal19" ? 19 : 12);
        global.isEquallyTempered = key => key === "equal" || key === "equal19";

        try {
            modeWidget._activeTemperamentKey = "equal";
            modeWidget._activeEDO = 12;
            modeWidget._rebuildWheel = jest.fn(function (edo) {
                this._activeEDO = edo;
                this._activeTemperamentKey = "equal19";
            });
            const select = prepareSelect(modeWidget);
            fireEdoChange(select, "equal19");
            expect(modeWidget._activeTemperamentKey).toBe("equal19");
            expect(synth.inTemperament).toBe("just intonation");

            modeWidget._rebuildWheel = ModeWidget.prototype._rebuildWheel;
            modeWidget._piemenuMode = jest.fn();
            modeWidget._rebuildWheel(19);
            expect(modeWidget._activeEDO).toBe(19);
            expect(synth.inTemperament).toBe("just intonation");

            jest.spyOn(modeWidget, "_applyModePattern").mockImplementation(() => {});
            jest.spyOn(modeWidget, "_updateModeDisplay").mockImplementation(() => {});
            modeWidget._applyImportedMode(19, Array(7).fill(1), "imported");
            expect(modeWidget._activeTemperamentKey).toBe("equal19");
            expect(synth.inTemperament).toBe("just intonation");
            expect(temperamentChanged).not.toHaveBeenCalled();
        } finally {
            global.TEMPERAMENT = savedGlobals.TEMPERAMENT;
            global.getCurrentEDO = savedGlobals.getCurrentEDO;
            global.isEquallyTempered = savedGlobals.isEquallyTempered;
        }
    });

    test("should fall back to generated names when numberToPitch returns a NaN octave", () => {
        modeWidget._activeEDO = 5;
        global.numberToPitch = jest.fn().mockReturnValue([undefined, NaN]);
        global.generateNoteNames = jest.fn().mockReturnValue(["C", "D", "E", "G", "A"]);

        const result = modeWidget._pitchNameAndOctave(3);

        // j=3 with aIndex=4 ("A" at index 4 in a 5-EDO table): name E, octave 5.
        expect(result).toEqual(["E", 5]);
    });

    test("should persist a custom mode to the registry and localStorage", () => {
        const pattern = [2, 2, 1, 2, 2, 2, 1];
        modeWidget._saveCustomMode("myMode", pattern);

        expect(MUSICALMODES["myMode"]).toEqual(pattern);
        const saved = JSON.parse(localStorage.getItem("customModes"));
        expect(saved.some(m => m.name === "myMode" && m.pattern.join() === pattern.join())).toBe(
            true
        );
    });

    test("should scale built-in mode intervals to the active EDO", () => {
        modeWidget._activeEDO = 19;
        global.getModePattern.mockReturnValue([3, 2, 3, 3, 2, 3, 3]);
        const applySpy = jest.spyOn(modeWidget, "_applyModePattern").mockImplementation(() => {});
        const modeNameSpy = jest.spyOn(modeWidget, "_setModeName").mockImplementation(() => {});

        modeWidget._loadMode("minor", [2, 1, 2, 2, 1, 2, 2], { value: 19 });

        expect(global.getModePattern).toHaveBeenCalledWith("minor", 19);
        expect(applySpy).toHaveBeenCalledWith([3, 2, 3, 3, 2, 3, 3]);

        applySpy.mockRestore();
        modeNameSpy.mockRestore();
    });

    test("should use the stored pattern for a custom mode without rescaling", () => {
        localStorage.setItem(
            "customModes",
            JSON.stringify([{ name: "myMode", pattern: [3, 2, 3, 3, 2, 3, 3], edo: 19 }])
        );
        modeWidget._activeEDO = 19;
        global.getModePattern.mockClear();
        const applySpy = jest.spyOn(modeWidget, "_applyModePattern").mockImplementation(() => {});
        const modeNameSpy = jest.spyOn(modeWidget, "_setModeName").mockImplementation(() => {});

        modeWidget._loadMode("myMode", [3, 2, 3, 3, 2, 3, 3], { value: 19 });

        expect(global.getModePattern).not.toHaveBeenCalled();
        expect(applySpy).toHaveBeenCalledWith([3, 2, 3, 3, 2, 3, 3]);

        applySpy.mockRestore();
        modeNameSpy.mockRestore();
    });

    // Shared 41-EDO custom-mode fixture for the tuning-persistence tests.
    function setup41EDOMode() {
        MUSICALMODES["m41"] = Array(41).fill(1);
        localStorage.setItem(
            "customModes",
            JSON.stringify([
                { name: "m41", pattern: Array(41).fill(1), edo: 41, temperamentKey: "equal41" }
            ])
        );
        global.TEMPERAMENT.equal41 = { isEDO: true, edo: 41, pitchNumber: 41 };
        // Fidelity note: global.isEquallyTempered here is the REAL function and the
        // real temperament dict has no equal41, so without this override the widget
        // takes the non-equal path and the repro is unfaithful:
        const savedIsEquallyTempered = global.isEquallyTempered;
        global.isEquallyTempered = k => k === "equal" || k === "equal41";
        const savedGetCurrentEDO = global.getCurrentEDO;
        global.getCurrentEDO = k => (k === "equal41" ? 41 : 12);
        return () => {
            delete MUSICALMODES["m41"];
            delete global.TEMPERAMENT.equal41;
            localStorage.removeItem("customModes");
            delete mockActivity.logo.synth.inTemperament; // shared mock: restore pristine shape
            global.isEquallyTempered = savedIsEquallyTempered;
            global.getCurrentEDO = savedGetCurrentEDO;
        };
    }

    // Fires the real listener _wireEdoSelect registered via addEventListener,
    // since this file stubs document.createElement to a plain mock (see top of
    // file) rather than a real jsdom element that supports dispatchEvent.
    function fireEdoChange(select, value) {
        select.value = value;
        const handler = select.addEventListener.mock.calls.find(call => call[0] === "change")[1];
        handler();
    }

    function prepareSelect(widget) {
        widget._edoSelect.options = [];
        widget._edoSelect.appendChild = jest.fn(o => widget._edoSelect.options.push(o));
        return widget._edoSelect;
    }

    test("opening a legacy 41-EDO mode adopts 41-EDO and unlocks the dropdown", () => {
        const teardown = setup41EDOMode();
        try {
            const modes = JSON.parse(localStorage.getItem("customModes"));
            delete modes[0].temperamentKey;
            localStorage.setItem("customModes", JSON.stringify(modes));
            global.keySignatureToMode.mockReturnValue(["C", "ionian"]);
            global.getModePattern.mockReturnValue([2, 2, 1, 2, 2, 2, 1]);
            const w2 = new ModeWidget(mockActivity);
            const projectTemperament = w2.logo.synth.inTemperament;
            const select = prepareSelect(w2);
            fireEdoChange(select, "equal");
            expect(w2._activeEDO).toBe(12);

            w2._loadMode("m41", Array(41).fill(1), select);

            expect(w2._activeEDO).toBe(41);
            expect(w2._activeTemperamentKey).toBe("equal41");
            expect(w2.logo.synth.inTemperament).toBe(projectTemperament);
            expect(select.value).toBe("equal41");

            // The reported lock: the dropdown used to match a stale key and no-op.
            fireEdoChange(select, "equal");

            expect(w2._activeEDO).toBe(12);
            expect(w2._activeTemperamentKey).toBe("equal");
            expect(w2.logo.synth.inTemperament).toBe(projectTemperament);
            expect(select.value).toBe("equal");
            expect(w2._modeWheel.navItems).toHaveLength(12);
            expect(w2._modeLabelCell.textContent).toBe("C ionian");
        } finally {
            teardown();
        }
    });

    test("a 41-EDO mode saved with a 12-pitch key falls back to equal 41-EDO", () => {
        const teardown = setup41EDOMode();
        try {
            localStorage.setItem(
                "customModes",
                JSON.stringify([
                    {
                        name: "m41",
                        pattern: Array(41).fill(1),
                        edo: 41,
                        temperamentKey: "just intonation"
                    }
                ])
            );
            global.keySignatureToMode.mockReturnValue(["C", "ionian"]);
            global.getModePattern.mockReturnValue([2, 2, 1, 2, 2, 2, 1]);
            const w2 = new ModeWidget(mockActivity);
            const select = prepareSelect(w2);
            w2._activeTemperamentKey = "just intonation";
            w2.logo.synth.inTemperament = "just intonation";
            const projectTemperament = w2.logo.synth.inTemperament;
            w2._activeEDO = 12;

            w2._loadMode("m41", Array(41).fill(1), select);

            expect(w2._activeEDO).toBe(41);
            expect(w2._activeTemperamentKey).toBe("equal41");
            expect(w2.logo.synth.inTemperament).toBe(projectTemperament);
            expect(select.value).toBe("equal41");
        } finally {
            teardown();
        }
    });

    test("ignores inherited object names in saved tuning keys", () => {
        localStorage.setItem(
            "customModes",
            JSON.stringify([
                {
                    name: "protoMode",
                    pattern: [2, 2, 1, 2, 2, 2, 1],
                    edo: 12,
                    temperamentKey: "__proto__"
                }
            ])
        );
        modeWidget._activeEDO = 12;
        modeWidget._activeTemperamentKey = "equal";
        modeWidget.logo.synth.inTemperament = "equal";

        try {
            modeWidget._loadMode("protoMode", [2, 2, 1, 2, 2, 2, 1], null);

            expect(modeWidget._isKnownTemperament("equal")).toBe(true);
            expect(modeWidget._isKnownTemperament("__proto__")).toBe(false);
            expect(modeWidget._isKnownTemperament("toString")).toBe(false);
            expect(modeWidget._activeEDO).toBe(12);
            expect(modeWidget._activeTemperamentKey).toBe("equal");
            expect(modeWidget.logo.synth.inTemperament).toBe("equal");
        } finally {
            localStorage.removeItem("customModes");
        }
    });

    test("should persist and restore the temperament key with a custom mode", () => {
        const pattern = Array(12).fill(1);
        modeWidget._activeTemperamentKey = "just intonation";
        modeWidget._activeEDO = 12;

        expect(modeWidget._saveCustomMode("jiChromatic", pattern)).toBe(true);
        expect(
            JSON.parse(localStorage.getItem("customModes")).find(m => m.name === "jiChromatic")
        ).toMatchObject({ temperamentKey: "just intonation" });

        modeWidget._activeTemperamentKey = "equal";
        modeWidget.logo.synth.inTemperament = "equal";
        const fakeSelect = { options: [], appendChild: jest.fn() };

        modeWidget._loadMode("jiChromatic", pattern, fakeSelect);

        // The widget restores its preview tuning without changing the project.
        expect(modeWidget.logo.synth.inTemperament).toBe("equal");
        expect(modeWidget._activeTemperamentKey).toBe("just intonation");
        expect(modeWidget._activeEDO).toBe(12);
        expect(modeWidget._selectedNotes).toEqual(Array(12).fill(true));
        expect(fakeSelect.value).toBe("just intonation");

        modeWidget._deleteCustomMode("jiChromatic");
    });

    test("restoring an already-active preview tuning ignores the project tuning", () => {
        const pattern = [2, 2, 1, 2, 2, 2, 1];
        localStorage.setItem(
            "customModes",
            JSON.stringify([
                { name: "jiMode", pattern, edo: 12, temperamentKey: "just intonation" }
            ])
        );
        modeWidget._activeEDO = 12;
        modeWidget._activeTemperamentKey = "just intonation";
        modeWidget.logo.synth.inTemperament = "equal";
        const rebuild = jest.spyOn(modeWidget, "_rebuildWheel");
        const apply = jest.spyOn(modeWidget, "_applyModePattern").mockImplementation(() => {});
        const setName = jest.spyOn(modeWidget, "_setModeName").mockImplementation(() => {});

        try {
            modeWidget._loadMode("jiMode", pattern, null);

            expect(rebuild).not.toHaveBeenCalled();
            expect(modeWidget._activeTemperamentKey).toBe("just intonation");
            expect(modeWidget.logo.synth.inTemperament).toBe("equal");
        } finally {
            rebuild.mockRestore();
            apply.mockRestore();
            setName.mockRestore();
            localStorage.removeItem("customModes");
        }
    });

    test("should detect a built-in mode at a non-12 EDO", () => {
        modeWidget._activeEDO = 19;
        modeWidget._modeLabelCell = { textContent: "" };
        modeWidget.widgetWindow = { updateTitle: jest.fn() };
        modeWidget._selectedNotes = Array.from({ length: 19 }, (_, i) =>
            [0, 3, 5, 8, 11, 13, 16].includes(i)
        );
        // Return mode-specific patterns so the hash map has distinct entries.
        global.getModePattern.mockImplementation((_mode, _edo) => {
            if (_mode === "ionian") return [3, 2, 3, 3, 2, 3, 3];
            return [2, 2, 1, 2, 2, 2, 1];
        });
        modeWidget._rebuildModeIndex();

        modeWidget._setModeName();

        expect(modeWidget._modeLabelCell.textContent).toBe("C ionian");
    });

    describe("cross-EDO custom mode shadowing", () => {
        // 41-EDO major: rescales to 12-EDO major, so only the EDO guard
        // decides the match. All patterns resolve alike via the getModePattern mock.
        const EDO41_MAJOR = [7, 7, 4, 7, 7, 7, 2];
        const MAJOR12 = [2, 2, 1, 2, 2, 2, 1];
        const CASES = [
            ["another EDO", "EDO-41", 41, EDO41_MAJOR, "ionian"],
            ["no edo at all", "legacy", undefined, MAJOR12, "legacy"]
        ];
        let savedCustomModes;

        beforeEach(() => {
            savedCustomModes = localStorage.getItem("customModes");
            global.getModePattern.mockImplementation(() => MAJOR12);
            modeWidget._activeEDO = 12;
            modeWidget._activeTemperamentKey = "equal";
        });

        afterEach(() => {
            CASES.forEach(([, name]) => delete MUSICALMODES[name]);
            if (savedCustomModes === null) {
                localStorage.removeItem("customModes");
            } else {
                localStorage.setItem("customModes", savedCustomModes);
            }
            modeWidget._rebuildModeIndex();
        });

        test.each(CASES)(
            "a custom saved at %s resolves to %s",
            (_label, name, edo, pattern, expected) => {
                localStorage.setItem("customModes", JSON.stringify([{ name, pattern, edo }]));
                MUSICALMODES[name] = pattern;
                modeWidget._rebuildModeIndex();

                expect(modeWidget._findModeNameForPattern(MAJOR12)).toBe(expected);
            }
        );
    });

    test("should refuse to save a mode with nothing but the tonic selected", () => {
        // The state left behind by Clear: _calculateMode() returns [12].
        modeWidget._selectedNotes = Array(12).fill(false);
        modeWidget._selectedNotes[0] = true;

        const result = modeWidget._saveCustomMode("emptyMode", modeWidget._calculateMode());

        expect(result).toBe(false);
        expect(MUSICALMODES["emptyMode"]).toBeUndefined();
        expect(getSavedCustomModes().some(m => m.name === "emptyMode")).toBe(false);
        expect(mockActivity.errorMsg).toHaveBeenCalledWith(
            expect.stringContaining("at least one note in addition to the tonic")
        );
    });

    test("should refuse to save an empty pattern", () => {
        // Not reachable from the wheel, but a guard written as `=== 1` would let it through.
        const result = modeWidget._saveCustomMode("emptyPattern", []);

        expect(result).toBe(false);
        expect(MUSICALMODES["emptyPattern"]).toBeUndefined();
        expect(getSavedCustomModes().some(m => m.name === "emptyPattern")).toBe(false);
        expect(mockActivity.errorMsg).toHaveBeenCalledWith(
            expect.stringContaining("at least one note in addition to the tonic")
        );
    });

    test("should save a mode with the tonic and one other note", () => {
        // Two intervals is the smallest pattern the length guard accepts.
        modeWidget._activeEDO = 12;
        modeWidget._activeTemperamentKey = "equal";

        try {
            expect(modeWidget._saveCustomMode("tritoneMode", [6, 6])).toBe(true);
            expect(MUSICALMODES["tritonemode"]).toEqual([6, 6]);
            expect(getSavedCustomModes().some(m => m.name === "tritoneMode")).toBe(true);
            expect(mockActivity.errorMsg).not.toHaveBeenCalled();
        } finally {
            delete MUSICALMODES["tritoneMode"];
            delete MUSICALMODES["tritonemode"];
            localStorage.removeItem("customModes");
        }
    });

    test("should refuse to overwrite a built-in mode on save", () => {
        const originalIonian = MUSICALMODES.ionian;

        const result = modeWidget._saveCustomMode("ionian", [2, 2, 1, 2, 2, 2, 1]);

        expect(result).toBe(false);
        expect(MUSICALMODES.ionian).toEqual(originalIonian);
        expect(mockActivity.errorMsg).toHaveBeenCalledWith(
            expect.stringContaining("Cannot overwrite built-in mode")
        );
    });

    test("should rename imported mode that collides with a built-in name", () => {
        MUSICALMODES["major"] = [2, 2, 1, 2, 2, 2, 1];
        global.TuningFormats.parseModeJson = jest.fn(text => JSON.parse(text));
        const saveSpy = jest.spyOn(modeWidget, "_saveCustomMode").mockReturnValue(true);
        global.readTextFile = jest.fn((_inputId, cb) => {
            cb(null, {
                text: JSON.stringify({ name: "major", edo: 31, pattern: [3, 4, 2, 3, 4, 3, 3] }),
                file: { name: "mode.json", size: 100 }
            });
        });
        jest.spyOn(modeWidget, "_temperamentKeyForEDO").mockReturnValue("equal31");
        jest.spyOn(modeWidget, "_cacheState").mockImplementation(() => {});
        jest.spyOn(modeWidget, "_rebuildWheel").mockImplementation(() => {});
        jest.spyOn(modeWidget, "_applyModePattern").mockImplementation(() => {});
        jest.spyOn(modeWidget, "_updateModeDisplay").mockImplementation(() => {});

        modeWidget._importFile();

        expect(saveSpy).toHaveBeenCalledWith(
            "major (31 EDO)",
            [3, 4, 2, 3, 4, 3, 3],
            31,
            "equal31"
        );
        saveSpy.mockRestore();
        delete MUSICALMODES["major"];
    });

    test("should import a JSON mode and apply it", () => {
        const saveSpy = jest.spyOn(modeWidget, "_saveCustomMode").mockReturnValue(true);
        global.readTextFile = jest.fn((_inputId, cb) => {
            cb(null, {
                text: JSON.stringify({ name: "dorian", edo: 12, pattern: [2, 1, 2, 2, 2, 1, 2] }),
                file: { name: "dorian.json", size: 100 }
            });
        });
        jest.spyOn(modeWidget, "_temperamentKeyForEDO").mockReturnValue("equal");
        jest.spyOn(modeWidget, "_cacheState").mockImplementation(() => {});
        jest.spyOn(modeWidget, "_rebuildWheel").mockImplementation(() => {});
        jest.spyOn(modeWidget, "_applyModePattern").mockImplementation(() => {});
        jest.spyOn(modeWidget, "_updateModeDisplay").mockImplementation(() => {});

        modeWidget._importFile();

        expect(saveSpy).toHaveBeenCalledWith("dorian", [2, 1, 2, 2, 2, 1, 2], 12, "equal");
        saveSpy.mockRestore();
    });

    test("should import a .scl file and detect EDO", () => {
        const saveSpy = jest.spyOn(modeWidget, "_saveCustomMode").mockReturnValue(true);
        global.readTextFile = jest.fn((_inputId, cb) => {
            const content = [
                "! major.scl",
                "!",
                "Major scale",
                "7",
                "200.00",
                "400.00",
                "500.00",
                "700.00",
                "900.00",
                "1100.00",
                "1200.00"
            ].join("\n");
            cb(null, {
                text: content,
                file: { name: "major.scl", size: 200 }
            });
        });
        jest.spyOn(modeWidget, "_temperamentKeyForEDO").mockReturnValue("equal");
        jest.spyOn(modeWidget, "_cacheState").mockImplementation(() => {});
        jest.spyOn(modeWidget, "_rebuildWheel").mockImplementation(() => {});
        jest.spyOn(modeWidget, "_applyModePattern").mockImplementation(() => {});
        jest.spyOn(modeWidget, "_updateModeDisplay").mockImplementation(() => {});

        modeWidget._importFile();

        expect(saveSpy).toHaveBeenCalled();
        const [name, pattern, edo] = saveSpy.mock.calls[0];
        expect(edo).toBe(12);
        expect(pattern).toEqual([2, 2, 1, 2, 2, 2, 1]);
        // The message names the EDO the import chose.
        expect(mockActivity.textMsg).toHaveBeenCalledWith(
            "Mode imported: Major scale (12-EDO)",
            3000
        );
        saveSpy.mockRestore();
    });

    test("should preserve equal temperament when importing a 21-EDO mode", () => {
        delete TEMPERAMENT.equal21;

        const key = modeWidget._temperamentKeyForEDO(21);

        expect(key).toBe("equal21");
        expect(TEMPERAMENT.equal21).toMatchObject({
            isEDO: true,
            edo: 21,
            pitchNumber: 21
        });
        delete TEMPERAMENT.equal21;
    });

    test("_modeExportData refuses a tonic-only mode, since import would reject the file", () => {
        // The state left behind by Clear: _calculateMode() returns [12].
        modeWidget._activeEDO = 12;
        modeWidget._selectedNotes = Array(12).fill(false);
        modeWidget._selectedNotes[0] = true;
        global.downloadTextFile = jest.fn();

        expect(modeWidget._modeExportData()).toBeNull();
        expect(mockActivity.errorMsg).toHaveBeenCalledWith(
            expect.stringContaining("at least one note in addition to the tonic")
        );

        modeWidget._exportJson();
        modeWidget._exportScl();
        expect(global.downloadTextFile).not.toHaveBeenCalled();
    });

    test("_modeExportData exports a mode with the tonic and one other note", () => {
        modeWidget._activeEDO = 12;
        modeWidget._selectedNotes = Array(12).fill(false);
        modeWidget._selectedNotes[0] = true;
        modeWidget._selectedNotes[6] = true;

        expect(modeWidget._modeExportData()).toEqual({ pattern: [6, 6], edo: 12 });
        expect(mockActivity.errorMsg).not.toHaveBeenCalled();
    });

    test("_exportJson produces valid JSON with name, edo, pattern", () => {
        jest.spyOn(modeWidget, "_modeExportData").mockReturnValue({
            pattern: [2, 2, 1, 2, 2, 2, 1],
            edo: 12
        });
        jest.spyOn(modeWidget, "_findModeNameForPattern").mockReturnValue("major");
        modeWidget._selectedModeName = "major";
        let downloadedContent;
        global.downloadTextFile = jest.fn(content => {
            downloadedContent = content;
        });

        modeWidget._exportJson();

        const parsed = JSON.parse(downloadedContent);
        expect(parsed).toEqual({ name: "major", edo: 12, pattern: [2, 2, 1, 2, 2, 2, 1] });
    });

    test("_exportJson ignores stale _selectedModeName and resolves name from pattern", () => {
        jest.spyOn(modeWidget, "_modeExportData").mockReturnValue({
            pattern: [2, 2, 1, 2, 2, 2, 1],
            edo: 12
        });
        jest.spyOn(modeWidget, "_findModeNameForPattern").mockReturnValue("ionian");
        modeWidget._selectedModeName = "41EDO";
        let downloadedContent;
        global.downloadTextFile = jest.fn(content => {
            downloadedContent = content;
        });

        modeWidget._exportJson();

        const parsed = JSON.parse(downloadedContent);
        expect(parsed).toEqual({ name: "ionian", edo: 12, pattern: [2, 2, 1, 2, 2, 2, 1] });
        expect(modeWidget._findModeNameForPattern).toHaveBeenCalledWith([2, 2, 1, 2, 2, 2, 1]);
    });

    test("_exportScl writes the resolved mode name as the description line", () => {
        jest.spyOn(modeWidget, "_modeExportData").mockReturnValue({
            pattern: [2, 2, 1, 2, 2, 2, 1],
            edo: 12
        });
        jest.spyOn(modeWidget, "_findModeNameForPattern").mockReturnValue("major");
        let downloadedContent;
        global.downloadTextFile = jest.fn(content => {
            downloadedContent = content;
        });

        modeWidget._exportScl();

        expect(downloadedContent.split("\n")[2]).toBe("major");
    });

    test("_exportScl falls back to custom when the pattern has no known name", () => {
        jest.spyOn(modeWidget, "_modeExportData").mockReturnValue({
            pattern: [3, 3, 3, 3],
            edo: 12
        });
        jest.spyOn(modeWidget, "_findModeNameForPattern").mockReturnValue(null);
        let downloadedContent;
        global.downloadTextFile = jest.fn(content => {
            downloadedContent = content;
        });

        modeWidget._exportScl();

        expect(downloadedContent.split("\n")[2]).toBe("custom");
    });

    test("_importFile shows error for unsupported file type", () => {
        global.readTextFile = jest.fn((_inputId, cb) => {
            cb(null, {
                text: "some data",
                file: { name: "mode.txt", size: 100 }
            });
        });
        modeWidget._importFile();

        expect(mockActivity.errorMsg).toHaveBeenCalledWith(
            expect.stringContaining("Unsupported file type")
        );
    });

    test("_importFile shows error for bad JSON", () => {
        global.readTextFile = jest.fn((_inputId, cb) => {
            cb(null, {
                text: "not json",
                file: { name: "bad.json", size: 100 }
            });
        });
        modeWidget._importFile();

        expect(mockActivity.errorMsg).toHaveBeenCalledWith(
            expect.stringContaining("Error reading JSON file")
        );
    });

    test("_importFile shows error for bad .scl content", () => {
        global.readTextFile = jest.fn((_inputId, cb) => {
            cb(null, {
                text: "not a scl file",
                file: { name: "bad.scl", size: 100 }
            });
        });
        modeWidget._importFile();

        expect(mockActivity.errorMsg).toHaveBeenCalledWith(
            expect.stringContaining("Error reading .scl file")
        );
    });

    test("_saveCustomMode rejects an unset EDO instead of saving garbage", () => {
        modeWidget._activeEDO = undefined;

        const result = modeWidget._saveCustomMode("mydorian", [2, 1, 2, 2, 2, 1, 2]);

        expect(result).toBe(false);
        expect(mockActivity.errorMsg).toHaveBeenCalledWith(expect.stringContaining("Invalid EDO"));
    });

    const toPitches = cents => cents.map(c => ({ cents: c, ratio: Math.pow(2, c / 1200) }));

    test("_findEdoSteps keeps the current EDO when the .scl fits it", () => {
        modeWidget._activeEDO = 12;
        const result = modeWidget._findEdoSteps(toPitches([200, 400, 600, 800, 1000, 1200]));
        expect(result).toEqual({ edo: 12, pattern: [2, 2, 2, 2, 2, 2] });
    });

    test("_findEdoSteps reads a 12-EDO major scale back as 12-EDO, not 48", () => {
        // What _exportScl writes for major on the 12-EDO wheel.
        const pitches = toPitches([200, 400, 500, 700, 900, 1100, 1200]);
        for (const active of [12, 19, 31]) {
            modeWidget._activeEDO = active;
            expect(modeWidget._findEdoSteps(pitches)).toEqual({
                edo: 12,
                pattern: [2, 2, 1, 2, 2, 2, 1]
            });
        }
    });

    test("_findEdoSteps picks the coarsest grid that fits when the current EDO doesn't", () => {
        modeWidget._activeEDO = 12;
        // 19-EDO major: also fits 38-EDO.
        const steps = [3, 3, 2, 3, 3, 3, 2];
        let total = 0;
        const cents = steps.map(s => ((total += s) * 1200) / 19);
        expect(modeWidget._findEdoSteps(toPitches(cents))).toEqual({ edo: 19, pattern: steps });

        modeWidget._activeEDO = 19;
        const wholeTone = modeWidget._findEdoSteps(toPitches([200, 400, 600, 800, 1000, 1200]));
        expect(wholeTone).toEqual({ edo: 6, pattern: [1, 1, 1, 1, 1, 1] });
    });

    test("points a ratio-based .scl file to the temperament widget", () => {
        global.readTextFile = jest.fn((_inputId, cb) => {
            // 5-limit just major: no equal division up to 55 fits it within 0.5 cents.
            const content = [
                "! ji.scl",
                "Just major",
                "7",
                "9/8",
                "5/4",
                "4/3",
                "3/2",
                "5/3",
                "15/8",
                "2/1"
            ].join("\n");
            cb(null, { text: content, file: { name: "ji.scl", size: 100 } });
        });

        modeWidget._importFile();

        expect(mockActivity.errorMsg).toHaveBeenCalledWith(
            expect.stringContaining("Not a valid EDO mode.")
        );
        expect(mockActivity.errorMsg).toHaveBeenCalledWith(
            expect.stringContaining("import the file in the temperament widget")
        );
    });

    test("_importFile reports an empty .scl file as unreadable", () => {
        const saveSpy = jest.spyOn(modeWidget, "_saveCustomMode");
        global.readTextFile = jest.fn((_inputId, cb) => {
            cb(null, { text: "", file: { name: "empty.scl", size: 0 } });
        });

        modeWidget._importFile();

        expect(mockActivity.errorMsg).toHaveBeenCalledWith(
            expect.stringContaining("Error reading .scl file")
        );
        expect(saveSpy).not.toHaveBeenCalled();
        saveSpy.mockRestore();
    });

    describe("the 0.5-cent EDO tolerance on .scl import", () => {
        // A major scale with its third moved off 400 cents. Every other pitch is a whole
        // semitone, so within the tolerance the coarsest fit is 12 EDO (#9615).
        const importMajorWithThird = third => {
            modeWidget._activeEDO = 5;
            const saveSpy = jest.spyOn(modeWidget, "_saveCustomMode").mockReturnValue(true);
            jest.spyOn(modeWidget, "_temperamentKeyForEDO").mockReturnValue("equal");
            jest.spyOn(modeWidget, "_cacheState").mockImplementation(() => {});
            jest.spyOn(modeWidget, "_rebuildWheel").mockImplementation(() => {});
            jest.spyOn(modeWidget, "_applyModePattern").mockImplementation(() => {});
            jest.spyOn(modeWidget, "_updateModeDisplay").mockImplementation(() => {});
            global.readTextFile = jest.fn((_inputId, cb) => {
                const content = [
                    "! major.scl",
                    "Major scale",
                    "7",
                    "200.0",
                    third,
                    "500.0",
                    "700.0",
                    "900.0",
                    "1100.0",
                    "2/1"
                ].join("\n");
                cb(null, { text: content, file: { name: "major.scl", size: 100 } });
            });

            modeWidget._importFile();
            const calls = saveSpy.mock.calls;
            saveSpy.mockRestore();
            return calls;
        };

        test("a pitch exactly 0.5 cents off its step still imports", () => {
            const calls = importMajorWithThird("400.5");

            expect(calls.length).toBe(1);
            expect(calls[0][2]).toBe(12);
            expect(calls[0][1]).toEqual([2, 2, 1, 2, 2, 2, 1]);
            expect(mockActivity.errorMsg).not.toHaveBeenCalled();
        });

        test("a pitch just past 0.5 cents off fits no EDO and is refused", () => {
            const pitches = [200, 400.6, 500, 700, 900, 1100, 1200].map(cents => ({
                cents,
                ratio: Math.pow(2, cents / 1200)
            }));
            expect(modeWidget._findEdoSteps(pitches)).toBeNull();

            const calls = importMajorWithThird("400.6");

            expect(calls.length).toBe(0);
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                expect.stringContaining("Not a valid EDO mode.")
            );
        });
    });

    test("_findEdoSteps rejects multi-octave .scl files", () => {
        const pitches = [200, 400, 1200, 1400].map(c => ({
            cents: c,
            ratio: Math.pow(2, c / 1200)
        }));
        const result = modeWidget._findEdoSteps(pitches);
        expect(result).toBeNull();
    });

    test("should cancel in-flight animations and clear pending timeouts", () => {
        modeWidget._locked = true;
        modeWidget._playing = true;
        modeWidget._setAnimationTimeout(jest.fn(), 500);
        expect(modeWidget._timerManager.activeTimeoutCount).toBe(1);
        modeWidget._newPattern = [true, false];
        modeWidget._notesToPlay = [0, 2];

        modeWidget._cancelAnimations();

        expect(modeWidget._locked).toBe(false);
        expect(modeWidget._playing).toBe(false);
        expect(modeWidget._timerManager.activeTimeoutCount).toBe(0);
        expect(modeWidget._animationTimeouts.size).toBe(0);
        expect(modeWidget._activeTimeouts.size).toBe(0);
        expect(modeWidget._newPattern).toBeNull();
        expect(modeWidget._notesToPlay).toBeNull();
    });

    describe("_piemenuModes", () => {
        beforeEach(() => {
            global.piemenuModes.mockClear();
        });

        test("delegates to piemenuModes with a mock block", () => {
            modeWidget._selectedModeName = "dorian";
            modeWidget._activeTemperamentKey = "equal19";
            modeWidget._piemenuModes();

            expect(global.piemenuModes).toHaveBeenCalledTimes(1);
            const [mockBlock, selectedMode, , previewTemperament] =
                global.piemenuModes.mock.calls[0];
            expect(selectedMode).toBe("dorian");
            expect(previewTemperament).toBe("equal19");
            expect(mockBlock.value).toBe("dorian");
            expect(mockBlock.activity).toBeDefined();
        });

        test("sets _modePiemenuOpen to true while open", () => {
            modeWidget._piemenuModes();
            expect(modeWidget._modePiemenuOpen).toBe(true);
        });

        test("intercept applies mode selection via _loadMode", () => {
            modeWidget._piemenuModes();
            const [, , onSelect] = global.piemenuModes.mock.calls[0];
            expect(typeof onSelect).toBe("function");

            onSelect("major", "major");

            expect(modeWidget._selectedModeName).toBe("major");
        });
    });

    describe("_modeStepPattern", () => {
        test("prefers the native pattern when provided", () => {
            modeWidget._activeTemperamentKey = "just intonation";
            expect(modeWidget._modeStepPattern("major", [3, 2, 2, 3])).toEqual([3, 2, 2, 3]);
        });

        test("uses ratio-derived steps under a non-EDO temperament", () => {
            modeWidget._activeTemperamentKey = "just intonation";
            const spy = jest
                .spyOn(global, "getNonEDOModeSteps")
                .mockReturnValue([2, 2, 1, 2, 2, 2, 1]);
            const result = modeWidget._modeStepPattern("major", null);
            expect(spy).toHaveBeenCalledWith("major", "just intonation");
            expect(result).toEqual([2, 2, 1, 2, 2, 2, 1]);
            spy.mockRestore();
        });

        test("falls back to getModePattern at the active EDO when ratio mapping fails", () => {
            modeWidget._activeTemperamentKey = "just intonation";
            modeWidget._activeEDO = 12;
            const spy = jest.spyOn(global, "getNonEDOModeSteps").mockReturnValue(null);
            expect(modeWidget._modeStepPattern("dorian", null)).toEqual(
                global.getModePattern("dorian", 12)
            );
            spy.mockRestore();
        });
    });

    describe("_updateModeDisplay", () => {
        test("updates the mode table label without touching the window title", () => {
            modeWidget._modeLabelCell = { textContent: "" };

            modeWidget._updateModeDisplay("C major");

            expect(modeWidget._modeLabelCell.textContent).toBe("C major");
            // The window title is set once, to "custom mode", by windowFor() in the
            // constructor and must stay that way: block-drag-controller.js and
            // block.js both gate reinitialization on the open title still reading
            // "custom mode" (widgetWindows.isReinitWidgetTitle()). Overwriting it
            // with the current mode name here used to silently disable that once
            // any mode had been displayed.
            expect(modeWidget.widgetWindow.updateTitle).not.toHaveBeenCalled();
        });

        test("clearing the mode name still leaves the window title untouched", () => {
            modeWidget._modeLabelCell = { textContent: "C major" };

            modeWidget._updateModeDisplay("");

            expect(modeWidget._modeLabelCell.textContent).toBe("");
            expect(modeWidget.widgetWindow.updateTitle).not.toHaveBeenCalled();
        });
    });

    describe("mode pie menu safety", () => {
        test("closes when the control-bar button is clicked while open", () => {
            modeWidget._piemenuModes();
            expect(modeWidget._modePiemenuOpen).toBe(true);
            modeWidget._onModePieButtonClick();
            expect(modeWidget._modePiemenuOpen).toBe(false);
        });
    });

    describe("narrow slice labels", () => {
        // 48px font: "10" needs 57.6px, so 30deg fits and 10deg does not.
        const makeItem = (title, sliceAngle) => ({
            title,
            sliceAngle,
            selected: false,
            navTitle: { hide: jest.fn(), show: jest.fn() },
            navItem: { mouseover: jest.fn(), mouseout: jest.fn() }
        });

        let wheel;

        beforeEach(() => {
            wheel = {
                // wheelnav derives this from WHEELSIZE / 2 (modewidget.js:1862).
                wheelRadius: 200,
                navItems: [makeItem("0", 30), makeItem("10", 10)]
            };
            modeWidget._hideNarrowLabels(wheel);
        });

        test("hides labels that do not fit, selection keeps the narrow one visible", () => {
            const [wide, narrow] = wheel.navItems;

            expect(wide._narrow).toBe(false);
            expect(narrow._narrow).toBe(true);
            expect(wide.navTitle.show).toHaveBeenCalled();
            expect(wide.navTitle.hide).not.toHaveBeenCalled();
            expect(narrow.navTitle.hide).toHaveBeenCalled();

            narrow.selected = true;
            modeWidget._syncNarrowLabels(wheel);
            expect(narrow.navTitle.show).toHaveBeenCalled();
            expect(wide.navTitle.hide).not.toHaveBeenCalled();
        });
    });

    describe("window maximization and scaling", () => {
        test("widgetWindow.onmaximize is bound to the ModeWidget instance", () => {
            const widget = new ModeWidget(mockActivity);
            const mockSvg = { style: {}, setAttribute: jest.fn() };
            widget._meterWheelDiv = { querySelector: jest.fn().mockReturnValue(mockSvg) };

            expect(typeof widget.widgetWindow.onmaximize).toBe("function");

            // Invoke as WidgetWindow would invoke it (this = widgetWindow)
            widget.widgetWindow.onmaximize.call(widget.widgetWindow);

            // Verify _scale ran successfully with correct context by checking SVG was modified
            expect(mockSvg.setAttribute).toHaveBeenCalledWith("height", expect.any(String));
            expect(mockSvg.setAttribute).toHaveBeenCalledWith("width", expect.any(String));
        });

        test("_scale scales SVG to fit window when maximized", () => {
            const mockSvg = { style: {}, setAttribute: jest.fn() };
            modeWidget._meterWheelDiv = { querySelector: jest.fn().mockReturnValue(mockSvg) };

            const originalIsMaximized = modeWidget.widgetWindow.isMaximized;
            const originalGetFrame = modeWidget.widgetWindow.getWidgetFrame;
            const originalGetDrag = modeWidget.widgetWindow.getDragElement;
            const originalGetBody = modeWidget.widgetWindow.getWidgetBody;

            modeWidget.widgetWindow.isMaximized = jest.fn().mockReturnValue(true);
            modeWidget.widgetWindow.getWidgetFrame = jest
                .fn()
                .mockReturnValue({ offsetHeight: 500 });
            modeWidget.widgetWindow.getDragElement = jest
                .fn()
                .mockReturnValue({ offsetHeight: 20 });
            const widgetBody = { style: {}, offsetHeight: 400, children: [{ style: {} }] };
            modeWidget.widgetWindow.getWidgetBody = jest.fn().mockReturnValue(widgetBody);

            modeWidget._scale();

            const expectedScale = (500 - 20) / 400; // windowHeight / bodyHeight = 1.2
            const expectedSize = `${400 * expectedScale}px`; // WHEELSIZE (400) * scale
            expect(mockSvg.setAttribute).toHaveBeenCalledWith("height", expectedSize);
            expect(mockSvg.setAttribute).toHaveBeenCalledWith("width", expectedSize);

            // Restore
            modeWidget.widgetWindow.isMaximized = originalIsMaximized;
            modeWidget.widgetWindow.getWidgetFrame = originalGetFrame;
            modeWidget.widgetWindow.getDragElement = originalGetDrag;
            modeWidget.widgetWindow.getWidgetBody = originalGetBody;
        });

        test("_scale resets SVG to default size when unmaximized", () => {
            const mockSvg = { style: {}, setAttribute: jest.fn() };
            modeWidget._meterWheelDiv = { querySelector: jest.fn().mockReturnValue(mockSvg) };

            const originalIsMaximized = modeWidget.widgetWindow.isMaximized;
            modeWidget.widgetWindow.isMaximized = jest.fn().mockReturnValue(false);

            modeWidget._scale();

            expect(mockSvg.setAttribute).toHaveBeenCalledWith("height", "400px"); // scale = 1
            expect(mockSvg.setAttribute).toHaveBeenCalledWith("width", "400px");

            // Restore
            modeWidget.widgetWindow.isMaximized = originalIsMaximized;
        });

        test("_scale safely exits if widgetWindow or svg is not available", () => {
            const mockSvg = { style: {}, setAttribute: jest.fn() };
            modeWidget._meterWheelDiv = { querySelector: jest.fn().mockReturnValue(mockSvg) };

            // Test: widgetWindow is null
            const originalWindow = modeWidget.widgetWindow;
            modeWidget.widgetWindow = null;
            expect(() => modeWidget._scale()).not.toThrow();
            expect(mockSvg.setAttribute).not.toHaveBeenCalled();

            // Restore and test: svgContainer is null
            modeWidget.widgetWindow = originalWindow;
            modeWidget._meterWheelDiv = null;
            expect(() => modeWidget._scale()).not.toThrow();

            // Test: svg element is null
            modeWidget._meterWheelDiv = { querySelector: jest.fn().mockReturnValue(null) };
            expect(() => modeWidget._scale()).not.toThrow();
        });
    });

    describe("Undo during animation", () => {
        beforeEach(() => {
            jest.useFakeTimers();
        });

        afterEach(() => {
            jest.clearAllTimers();
            jest.useRealTimers();
        });

        test.each(["_rotateRight", "_rotateLeft", "_invert"])(
            "Undo keeps the original notes after %s callbacks would have run",
            operation => {
                const original = [...modeWidget._selectedNotes];
                const label = modeWidget._modeLabelCell.textContent;
                modeWidget[operation]();
                jest.advanceTimersByTime(250);
                modeWidget._undo();
                jest.runAllTimers();

                expect(modeWidget._selectedNotes).toEqual(original);
                expect(modeWidget._modeLabelCell.textContent).toBe(label);
                expect(modeWidget._locked).toBe(false);
                expect(modeWidget._undoStack).toHaveLength(0);
                modeWidget._rotateRight();
                jest.runAllTimers();
                expect(modeWidget._locked).toBe(false);
            }
        );

        test("Undo cancels rotation with the fallback timer implementation", () => {
            modeWidget._timerManager = null;
            const original = [...modeWidget._selectedNotes];
            modeWidget._rotateRight();
            jest.advanceTimersByTime(250);
            modeWidget._undo();
            jest.runAllTimers();

            expect(modeWidget._selectedNotes).toEqual(original);
            expect(modeWidget._activeTimeouts.size).toBe(0);
            expect(modeWidget._locked).toBe(false);
        });

        test("Undo stops playback before restoring notes", () => {
            const original = [...modeWidget._selectedNotes];
            modeWidget._clear();
            modeWidget._playButton.onclick();
            jest.advanceTimersByTime(500);
            const triggerCount = mockActivity.logo.synth.trigger.mock.calls.length;
            const stopCount = mockActivity.logo.synth.stop.mock.calls.length;
            const setIcon = jest.spyOn(modeWidget, "_setPlayButtonIcon");
            modeWidget._undo();
            jest.runAllTimers();

            expect(modeWidget._selectedNotes).toEqual(original);
            expect(modeWidget._playing).toBe(false);
            expect(modeWidget._locked).toBe(false);
            expect(mockActivity.logo.synth.stop).toHaveBeenCalledTimes(stopCount + 1);
            expect(mockActivity.logo.synth.trigger).toHaveBeenCalledTimes(triggerCount);
            expect(setIcon).toHaveBeenCalledWith("play-button.svg", "Play all");
        });

        test("Undo with no history leaves playback running", () => {
            modeWidget._playButton.onclick();
            const stopCount = mockActivity.logo.synth.stop.mock.calls.length;
            modeWidget._undo();

            expect(modeWidget._playing).toBe(true);
            expect(modeWidget._locked).toBe(true);
            expect(mockActivity.logo.synth.stop).toHaveBeenCalledTimes(stopCount);
        });

        test("finishing playback restores the Play button and unlocks the widget", () => {
            const setIcon = jest.spyOn(modeWidget, "_setPlayButtonIcon");
            modeWidget._playButton.onclick();
            expect(modeWidget._locked).toBe(true);

            jest.runAllTimers();

            expect(modeWidget._playing).toBe(false);
            expect(modeWidget._locked).toBe(false);
            expect(setIcon).toHaveBeenLastCalledWith("play-button.svg", "Play all");
        });

        test.each(["managed", "fallback"])(
            "Undo preserves a pending export with %s timers",
            timers => {
                if (timers === "fallback") {
                    modeWidget._timerManager = null;
                }
                modeWidget._rotateRight();
                jest.runAllTimers();
                modeWidget.blocks.loadNewBlocks = jest.fn();
                modeWidget._save();
                expect(modeWidget.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);

                modeWidget._undo();
                jest.advanceTimersByTime(2000);

                expect(modeWidget.blocks.loadNewBlocks).toHaveBeenCalledTimes(2);
                const exported = modeWidget.blocks.loadNewBlocks.mock.calls[1][0];
                expect(exported[0][1][0]).toBe("definemode");
            }
        );

        test("Undo preserves pointer restoration after scaling", () => {
            const svg = { style: {}, setAttribute: jest.fn() };
            modeWidget._meterWheelDiv = { querySelector: jest.fn().mockReturnValue(svg) };
            modeWidget._rotateRight();
            modeWidget._scale();
            expect(svg.style.pointerEvents).toBe("none");

            modeWidget._undo();
            jest.advanceTimersByTime(100);

            expect(svg.style.pointerEvents).toBe("auto");
        });

        test.each(["managed", "fallback"])(
            "closing right after Save still adds the Define Mode block with %s timers",
            timers => {
                if (timers === "fallback") {
                    modeWidget._timerManager = null;
                }
                modeWidget.blocks.loadNewBlocks = jest.fn();
                modeWidget._save();
                modeWidget.widgetWindow.onclose();
                jest.advanceTimersByTime(2000);

                expect(modeWidget.blocks.loadNewBlocks).toHaveBeenCalledTimes(2);
                const exported = modeWidget.blocks.loadNewBlocks.mock.calls[1][0];
                expect(exported[0][1][0]).toBe("definemode");
            }
        );

        test("Save does not add the Define Mode block to a project opened meanwhile", () => {
            modeWidget.activity.workspaceClears = 0;
            modeWidget.blocks.loadNewBlocks = jest.fn();
            modeWidget._save();
            modeWidget.widgetWindow.onclose();
            // New Project, Load or a lesson clears the workspace.
            modeWidget.activity.workspaceClears += 1;
            jest.advanceTimersByTime(2000);

            expect(modeWidget.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
        });

        test("Save waits for a load in progress and checks again before adding Define Mode", () => {
            modeWidget.activity.workspaceClears = 0;
            modeWidget.blocks.loadNewBlocks = jest.fn();
            const waiting = [];
            modeWidget.blocks.runAfterLoad = jest.fn(callback => waiting.push(callback));
            modeWidget._save();
            jest.advanceTimersByTime(2000);
            expect(modeWidget.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);

            // A lesson clears the workspace before the other load finishes.
            modeWidget.activity.workspaceClears += 1;
            waiting.forEach(callback => callback());

            expect(modeWidget.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
        });

        test("Save maps preview degrees to the project's pitch count", () => {
            modeWidget._activeEDO = 19;
            modeWidget._selectedNotes = Array.from({ length: 19 }, (_, i) =>
                [0, 3, 6, 8, 11, 14, 17].includes(i)
            );
            modeWidget.logo.synth.inTemperament = "just intonation";
            modeWidget.blocks.loadNewBlocks = jest.fn();

            modeWidget._save();
            jest.advanceTimersByTime(2000);

            const defineModeStack = modeWidget.blocks.loadNewBlocks.mock.calls[1][0];
            const degrees = defineModeStack
                .filter(block => Array.isArray(block[1]) && block[1][0] === "number")
                .map(block => block[1][1].value);
            expect(degrees).toEqual([0, 2, 4, 5, 7, 9, 11]);
        });

        test.each([
            ["sparse 19-EDO notes", 19, "equal", [0, 17, 18], [0, 11]],
            ["harmonic minor to 5-EDO", 12, "equal5", [0, 2, 3, 5, 7, 8, 11], [0, 1, 2, 3]]
        ])(
            "Save projects %s without wrapping extra degrees",
            (name, previewEDO, temperament, selected, expected) => {
                const savedGetCurrentEDO = global.getCurrentEDO;
                global.getCurrentEDO = jest.fn(key => (key === "equal5" ? 5 : 12));
                modeWidget._activeEDO = previewEDO;
                modeWidget._selectedNotes = Array.from({ length: previewEDO }, (_, i) =>
                    selected.includes(i)
                );
                modeWidget.logo.synth.inTemperament = temperament;
                modeWidget.blocks.loadNewBlocks = jest.fn();
                const pitchNameAndOctave = jest.spyOn(modeWidget, "_pitchNameAndOctave");

                try {
                    modeWidget._save();
                    jest.advanceTimersByTime(2000);

                    const actionStack = modeWidget.blocks.loadNewBlocks.mock.calls[0][0];
                    const defineModeStack = modeWidget.blocks.loadNewBlocks.mock.calls[1][0];
                    const actionPitches = actionStack.filter(block => block[1] === "pitch");
                    const degrees = defineModeStack
                        .filter(block => Array.isArray(block[1]) && block[1][0] === "number")
                        .map(block => block[1][1].value);

                    expect(degrees).toEqual(expected);
                    expect(actionPitches).toHaveLength(expected.length);
                    expect(pitchNameAndOctave).toHaveBeenCalledWith(
                        expect.any(Number),
                        temperament === "equal5" ? 5 : 12,
                        temperament
                    );
                } finally {
                    pitchNameAndOctave.mockRestore();
                    global.getCurrentEDO = savedGetCurrentEDO;
                }
            }
        );

        test("Save still adds Define Mode when a load in progress fails", () => {
            modeWidget.blocks.loadNewBlocks = jest.fn();
            const waiting = [];
            modeWidget.blocks.runAfterLoad = jest.fn((callback, onFailure) =>
                waiting.push({ callback, onFailure })
            );
            modeWidget._save();
            jest.advanceTimersByTime(2000);

            // The other load fails, which drops the waiting callback.
            waiting.shift().onFailure(new Error("load failed"));
            jest.advanceTimersByTime(0);
            expect(waiting).toHaveLength(1);
            waiting.shift().callback();

            expect(modeWidget.blocks.loadNewBlocks).toHaveBeenCalledTimes(2);
            expect(modeWidget.blocks.loadNewBlocks.mock.calls[1][0][0][1][0]).toBe("definemode");
        });

        test("Save waits again if another callback starts a load first", () => {
            modeWidget.activity.workspaceClears = 0;
            modeWidget.blocks.loadNewBlocks = jest.fn();
            const waiting = [];
            modeWidget.blocks.runAfterLoad = jest.fn(callback => waiting.push(callback));
            modeWidget._save();
            jest.advanceTimersByTime(2000);

            // An earlier callback started a load before this one ran.
            modeWidget.blocks.isLoading = jest.fn(() => true);
            waiting.shift()();
            expect(waiting).toHaveLength(1);

            // A lesson clears the workspace before that load finishes.
            modeWidget.activity.workspaceClears += 1;
            modeWidget.blocks.isLoading = jest.fn(() => false);
            waiting.shift()();

            expect(modeWidget.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
        });

        test("closing the widget still cancels its own timers", () => {
            modeWidget._rotateRight();
            expect(modeWidget._timerManager.activeTimeoutCount).toBeGreaterThan(0);
            modeWidget.widgetWindow.onclose();

            expect(modeWidget._timerManager.activeTimeoutCount).toBe(0);
        });
    });

    describe("Clear during animation", () => {
        beforeEach(() => {
            jest.useFakeTimers();
            modeWidget._setModeName = jest.fn();
            modeWidget._selectedNotes = Array.from({ length: 12 }, (_, i) =>
                [0, 2, 4, 5, 7, 9, 11].includes(i)
            );
        });

        afterEach(() => {
            jest.clearAllTimers();
            jest.useRealTimers();
        });

        test.each(["_rotateRight", "_rotateLeft"])(
            "Clear stays cleared after %s callbacks would have run",
            rotate => {
                modeWidget[rotate]();
                jest.advanceTimersByTime(250);
                modeWidget._clear();
                jest.runAllTimers();

                expect(modeWidget._selectedNotes).toEqual(modeWidget._blankNotes(12));
                expect(modeWidget._locked).toBe(false);
                for (let i = 1; i < 12; i++) {
                    expect(modeWidget._noteWheel.navItems[i].navItem.hide).toHaveBeenCalled();
                }
                modeWidget._rotateRight();
                jest.runAllTimers();
                expect(modeWidget._locked).toBe(false);
            }
        );

        test("Clear cancels rotation with the fallback timer implementation", () => {
            modeWidget._timerManager = null;
            modeWidget._rotateRight();
            modeWidget._clear();
            jest.runAllTimers();
            expect(modeWidget._selectedNotes).toEqual(modeWidget._blankNotes(12));
            expect(modeWidget._activeTimeouts.size).toBe(0);
        });

        test("Clear stops playback and restores its button", () => {
            modeWidget._playing = true;
            modeWidget._playAll();
            const triggerCount = mockActivity.logo.synth.trigger.mock.calls.length;
            const setIcon = jest.spyOn(modeWidget, "_setPlayButtonIcon");
            modeWidget._clear();
            jest.runAllTimers();

            expect(modeWidget._playing).toBe(false);
            expect(modeWidget._locked).toBe(false);
            expect(mockActivity.logo.synth.trigger).toHaveBeenCalledTimes(triggerCount);
            expect(setIcon).toHaveBeenCalledWith("play-button.svg", "Play all");
        });

        test("play button's accessible name tracks Play/Stop so screen readers hear its current state", () => {
            modeWidget._playButton.onclick();
            expect(modeWidget._playButton.setAttribute).toHaveBeenLastCalledWith(
                "aria-label",
                "Stop"
            );

            modeWidget._playButton.onclick();
            expect(modeWidget._playButton.setAttribute).toHaveBeenLastCalledWith(
                "aria-label",
                "Play all"
            );
        });

        test("idle Clear preserves the root and can be undone", () => {
            const original = [...modeWidget._selectedNotes];
            modeWidget._clear();
            expect(modeWidget._selectedNotes).toEqual(modeWidget._blankNotes(12));
            modeWidget._undo();
            expect(modeWidget._selectedNotes).toEqual(original);
        });
    });

    describe("timer fallback without ManagedTimer", () => {
        let widget;

        beforeEach(() => {
            jest.useFakeTimers();
            widget = new ModeWidget(mockActivity);
            widget._timerManager = null;
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        test("_setWidgetTimeout tracks the timeout and runs the callback, then stops tracking it", () => {
            const callback = jest.fn();

            const id = widget._setWidgetTimeout(callback, 500);
            expect(widget._activeTimeouts.has(id)).toBe(true);

            jest.advanceTimersByTime(500);

            expect(callback).toHaveBeenCalledTimes(1);
            expect(widget._activeTimeouts.has(id)).toBe(false);
        });

        test("_clearWidgetTimeout returns false for null, undefined, or untracked ids", () => {
            expect(widget._clearWidgetTimeout(null)).toBe(false);
            expect(widget._clearWidgetTimeout(undefined)).toBe(false);
            expect(widget._clearWidgetTimeout(999999)).toBe(false);
        });

        test("_clearWidgetTimeout cancels a tracked timeout before it fires", () => {
            const callback = jest.fn();
            const id = widget._setWidgetTimeout(callback, 500);

            expect(widget._clearWidgetTimeout(id)).toBe(true);
            expect(widget._activeTimeouts.has(id)).toBe(false);

            jest.advanceTimersByTime(500);
            expect(callback).not.toHaveBeenCalled();
        });

        test("_clearWidgetTimers cancels tracked timeouts and returns count", () => {
            widget._setWidgetTimeout(jest.fn(), 500);
            widget._setWidgetTimeout(jest.fn(), 700);

            const count = widget._clearWidgetTimers();

            expect(count).toBe(2);
            expect(widget._activeTimeouts.size).toBe(0);
        });

        test("_cancelAnimations clears tracked timeouts and resets playing/locked flags", () => {
            widget._setAnimationTimeout(jest.fn(), 500);
            widget._locked = true;
            widget._playing = true;
            widget._newPattern = [2, 2, 1];
            widget._notesToPlay = [0, 2, 4];

            widget._cancelAnimations();

            expect(widget._activeTimeouts.size).toBe(0);
            expect(widget._locked).toBe(false);
            expect(widget._playing).toBe(false);
            expect(widget._newPattern).toBeNull();
            expect(widget._notesToPlay).toBeNull();
            // Changing tuning mid-playback must not leave a stale "Stop" label (#10399).
            expect(widget._playButton.setAttribute).toHaveBeenLastCalledWith(
                "aria-label",
                "Play all"
            );
        });

        test("widgetWindow.onclose invokes _clearWidgetTimers and stops synth", () => {
            widget._setWidgetTimeout(jest.fn(), 500);
            widget._playing = true;
            widget._locked = true;

            widget.widgetWindow.onclose();

            expect(widget._activeTimeouts.size).toBe(0);
            expect(widget._playing).toBe(false);
            expect(widget._locked).toBe(false);
            expect(widget.logo.synth.stop).toHaveBeenCalled();
        });
    });

    describe("timer delegation to ManagedTimer", () => {
        let widget;

        beforeEach(() => {
            widget = new ModeWidget(mockActivity);
        });

        afterEach(() => {
            widget._clearWidgetTimers();
            jest.useRealTimers();
        });

        test("initializes with ManagedTimer when available", () => {
            expect(widget._timerManager).toBeInstanceOf(ManagedTimer);
        });

        test("_setWidgetTimeout delegates to the timer manager", () => {
            const callback = jest.fn();
            widget._timerManager = {
                setTimeout: jest.fn().mockReturnValue(42),
                clearAll: jest.fn().mockReturnValue(0)
            };

            expect(widget._setWidgetTimeout(callback, 500)).toBe(42);
            expect(widget._timerManager.setTimeout).toHaveBeenCalledWith(callback, 500);
        });

        test("_clearWidgetTimeout delegates to the timer manager", () => {
            widget._timerManager = {
                clearTimeout: jest.fn().mockReturnValue(true),
                clearAll: jest.fn().mockReturnValue(0)
            };

            expect(widget._clearWidgetTimeout(5)).toBe(true);
            expect(widget._timerManager.clearTimeout).toHaveBeenCalledWith(5);
        });

        test("_clearWidgetTimers delegates to the timer manager clearAll", () => {
            widget._timerManager = {
                clearAll: jest.fn().mockReturnValue(3)
            };

            const count = widget._clearWidgetTimers();

            expect(widget._timerManager.clearAll).toHaveBeenCalledTimes(1);
            expect(count).toBe(3);
        });

        test("_cancelAnimations clears only animation timers and resets state", () => {
            jest.useFakeTimers();
            const unrelated = jest.fn();
            const animation = jest.fn();
            widget._setWidgetTimeout(unrelated, 500);
            widget._setAnimationTimeout(animation, 500);
            widget._locked = true;
            widget._playing = true;
            widget._newPattern = [2, 2, 1];
            widget._notesToPlay = [0, 2, 4];

            widget._cancelAnimations();

            jest.runAllTimers();
            expect(unrelated).toHaveBeenCalledTimes(1);
            expect(animation).not.toHaveBeenCalled();
            expect(widget._animationTimeouts.size).toBe(0);
            expect(widget._locked).toBe(false);
            expect(widget._playing).toBe(false);
            expect(widget._newPattern).toBeNull();
            expect(widget._notesToPlay).toBeNull();
        });

        test("widgetWindow.onclose delegates to timer manager clearAll", () => {
            widget._timerManager = {
                clearAll: jest.fn().mockReturnValue(1)
            };
            widget._playing = true;

            widget.widgetWindow.onclose();

            expect(widget._timerManager.clearAll).toHaveBeenCalledTimes(1);
            expect(widget._playing).toBe(false);
        });
    });

    describe("proportional slice wiring", () => {
        beforeEach(() => {
            modeWidget._activeEDO = 12;
            modeWidget._activeTemperamentKey = "just intonation";
        });

        test("one floored proportional array feeds all three rings from pitch 0", () => {
            modeWidget._piemenuMode();

            const widths = modeWidget._modeWheel.navItems.map(item => item.sliceAngle);
            expect(widths).toHaveLength(12);
            const navAngle = -90 + widths[0] / 2;
            for (const wheel of [
                modeWidget._modeWheel,
                modeWidget._noteWheel,
                modeWidget._playWheel
            ]) {
                expect(wheel.navItems.map(item => item.sliceAngle)).toEqual(widths);
                expect(wheel.navAngle).toBeCloseTo(navAngle, 6);
            }
        });

        test("equal temperament keeps its slice start at -90", () => {
            modeWidget._activeTemperamentKey = "equal";
            modeWidget._piemenuMode();

            expect(modeWidget._modeWheel.navAngle).toBe(-90);
        });
    });
});
