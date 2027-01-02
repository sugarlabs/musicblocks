/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2026 Ashutosh Kumar
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

const {
    piemenuPitches,
    piemenuAccidentals,
    piemenuCustomNotes,
    piemenuChords,
    piemenuNoteValue,
    piemenuIntervals,
    piemenuKey,
    piemenuNumber,
    piemenuColor,
    piemenuBoolean,
    piemenuModes,
    piemenuVoices,
    piemenuBasic,
    piemenuDissectNumber,
    getTemperamentSliceFont,
    getWheelSafeBounds,
    positionWheelDiv,
    handleWheelResize,
    debouncedSetWheelSize,
    syncKeySignatureBlocks
} = require("../piemenus");
const Block = require("../block");

// Mock Globals
global.INTERVALS = [
    ["perfect", "perfect", [1, 4, 5, 8]],
    ["minor", "minor", [2, 3, 6, 7]]
];
global.INTERVALVALUES = {
    "perfect 1": [0, 1],
    "perfect 4": [0, 4],
    "minor 2": [0, 2],
    "minor 3": [0, 3]
};
global.DEFAULTVOLUME = 0.5;
global.SHARP = "#";
global.FLAT = "b";
global.Singer = { setSynthVolume: jest.fn() };
global.numberToPitch = jest.fn().mockReturnValue("C4");
global.frequencyToPitch = jest.fn().mockReturnValue(["A", 4]);
global.getMunsellColor = jest.fn().mockReturnValue("#ff0000");
global.docById = jest.fn().mockReturnValue({
    style: { display: "", opacity: "" },
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    getBoundingClientRect: jest.fn().mockReturnValue({ x: 0, y: 0 })
});
global.document = {
    getElementById: global.docById,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn()
};
global.window = {
    innerWidth: 1024,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn()
};
global.wheelnav = jest.fn().mockImplementation(function (div) {
    const mockWheel = this;
    this.id = div;
    this.wheelRadius = 600;
    const navItemTemplate = () => ({
        title: "",
        enabled: true,
        navItem: {
            hide: jest.fn(),
            show: jest.fn(),
            forEach: jest.fn(),
            node: { style: { pointerEvents: "auto" } }
        },
        fillAttr: "",
        titleAttr: {},
        titleHoverAttr: {},
        titleSelectedAttr: {},
        sliceSelectedAttr: {},
        sliceHoverAttr: {},
        slicePathAttr: {},
        basicNavTitleMax: {},
        basicNavTitleMin: {},
        hoverNavTitleMax: {},
        hoverNavTitleMin: {},
        selectedNavTitleMax: {},
        selectedNavTitleMin: {},
        initNavTitle: {},
        navTitle: { attr: jest.fn() }
    });
    this.navItems = Array.from({ length: 40 }, navItemTemplate);
    this.selectedNavItemIndex = 0;
    this.colors = [];
    this.raphael = { canvas: {} };
    this.on = jest.fn();
    this.createWheel = jest.fn(labels => {
        if (labels) {
            this.navItems = labels.map((l, i) => {
                const item = navItemTemplate();
                item.title = l;
                return item;
            });
        }
    });
    this.initWheel = jest.fn();
    this.navigateWheel = jest.fn(index => {
        this.selectedNavItemIndex = index;
        if (this.navItems[index] && typeof this.navItems[index].navigateFunction === "function") {
            this.navItems[index].navigateFunction();
        }
    });
    this.removeWheel = jest.fn();
    this.refreshWheel = jest.fn();
    this.setTooltips = jest.fn();
});
global.slicePath = jest.fn().mockReturnValue({
    DonutSlice: jest.fn(),
    DonutSliceCustomization: jest.fn().mockReturnValue({ minRadiusPercent: 0, maxRadiusPercent: 0 })
});
global.platformColor = {
    piemenuVoicesColors: ["#aa0000", "#00aa00"],
    pitchWheelcolors: ["#ff0000"],
    exitWheelcolors: ["#00ff00"],
    accidentalsWheelcolors: ["#0000ff"],
    octavesWheelcolors: ["#ffff00"],
    accidentalsWheelcolorspush: "#cccccc",
    modeWheelcolors: ["#111111"],
    modeGroupWheelcolors: ["#222222"],
    modePieMenusIfColorPush: "#333333",
    modePieMenusElseColorPush: "#444444",
    textColor: "#ffffff"
};
global._ = jest.fn(s => s);
global.announceToScreenReader = jest.fn();
global.Tone = {
    start: jest.fn().mockResolvedValue(),
    ToneAudioBuffer: { loaded: jest.fn().mockResolvedValue() },
    context: { state: "running" }
};
global.last = arr => arr[arr.length - 1];
global.MUSICALMODES = {
    ionian: [2, 2, 1, 2, 2, 2, 1],
    major: [2, 2, 1, 2, 2, 2, 1],
    aeolian: [2, 1, 2, 2, 1, 2, 2],
    minor: [2, 1, 2, 2, 1, 2, 2],
    dorian: [2, 1, 2, 2, 2, 1, 2]
};
global.MODE_PIE_MENUS = {
    5: ["minor pentatonic", " ", " ", " ", " ", " ", " ", " ", " ", " ", " ", " "],
    7: ["ionian", " ", "dorian", " ", " ", " ", " ", " ", " ", "aeolian", " ", " "],
    custom: [" ", " ", " ", " ", " ", " ", " ", " ", " ", " ", " ", " "]
};
global.getCurrentEDO = jest.fn().mockReturnValue(12);
global.DEFAULTVOLUME = 0.5;
global.SHARP = "♯";
global.FLAT = "♭";
global.getSavedCustomModes = () => [];
global.getModeNamesForGroup = (grp, customModeNames = []) => {
    if (grp !== "custom") {
        return MODE_PIE_MENUS[grp];
    }
    const names = customModeNames.slice(0, 12);
    while (names.length < 12) {
        names.push(" ");
    }
    return names;
};
global.getModeLabel = modename => {
    switch (modename) {
        case "ionian":
        case "major":
            return "major / ionian";
        case "aeolian":
        case "minor":
            return "minor / aeolian";
        default:
            return modename === " " ? " " : modename;
    }
};
global.getModeNameFromLabel = (label, modes) => {
    if (label === "major / ionian") {
        return "major";
    }
    if (label === "minor / aeolian") {
        return "aeolian";
    }
    return label;
};
global.getModeSliceColors = (modes, colors) =>
    modes.map(modename => (modename === " " ? colors.emptyColor : colors.filledColor));
global.updateWheelItems = jest.fn();
global.getModeGroupTitleFont = wheelRadius => `100 ${Math.round(0.08 * wheelRadius)}px sans-serif`;
global.getModeSliceFont = (wheelRadius, sliceCount, labelLen) => {
    const arcPx = (2 * Math.PI * 0.575 * wheelRadius) / sliceCount;
    const size = Math.floor((arcPx * 0.85) / (labelLen * 0.6));
    const minSize = Math.round(0.06 * wheelRadius);
    const maxSize = Math.round(0.12 * wheelRadius);
    const clamped = Math.min(maxSize, Math.max(minSize, size));
    return `100 ${clamped}px sans-serif`;
};
global.configureWheel = jest.fn();

global.Synth = jest.fn().mockImplementation(() => ({
    newTone: jest.fn(),
    tone: {},
    createDefaultSynth: jest.fn(),
    loadSynth: jest.fn().mockResolvedValue(),
    setMasterVolume: jest.fn(),
    setVolume: jest.fn(),
    trigger: jest.fn().mockResolvedValue(),
    getCustomFrequency: jest.fn().mockReturnValue([261.63])
}));
global.instruments = [{}];
global.DEFAULTVOICE = "sine";
global.PREVIEWVOLUME = 0.5;
global.getNote = jest.fn().mockReturnValue(["C", 4]);
global.buildScale = jest.fn(() => [["C", "D", "E", "F", "G", "A", "B", "C"], []]);

global.DEFAULTVOLUME = 0.5;
global.SHARP = "♯";
global.FLAT = "♭";
global.NATURAL = "♮";
global.DOUBLESHARP = "𝄪";
global.DOUBLEFLAT = "𝄫";
global.NOTENAMES = ["C", "D", "E", "F", "G", "A", "B"];
global.FIXEDSOLFEGE = { do: "C", re: "D", mi: "E", fa: "F", sol: "G", la: "A", ti: "B" };
global.EQUIVALENTACCIDENTALS = {
    "F": "E♯",
    "C": "B♯",
    "B": "C♭",
    "E": "F♭",
    "G": "F𝄪",
    "D": "C𝄪",
    "A": "G𝄪",
    "F♯": "F♯",
    "F#": "F♯"
};

describe("piemenus behavioral tests", () => {
    let mockBlock;

    beforeEach(() => {
        mockBlock = {
            container: { x: 100, y: 100, setChildIndex: jest.fn(), children: [] },
            blocks: {
                stageClick: false,
                blockScale: 1,
                turtles: { _canvas: { width: 1000, height: 1000 } },
                findPitchOctave: jest.fn().mockReturnValue(4),
                setPitchOctave: jest.fn(),
                blockList: { "mock-id": { name: "mock-block" } }
            },
            activity: {
                canvas: { offsetLeft: 0, offsetTop: 0 },
                blocksContainer: { x: 0, y: 0 },
                getStageScale: jest.fn().mockReturnValue(1),
                KeySignatureEnv: ["C", "major", false],
                logo: { synth: new global.Synth(), errorMsg: jest.fn() }
            },
            connections: ["mock-id"],
            updateCache: jest.fn(),
            text: { text: "" },
            value: "",
            name: "notename"
        };
        jest.clearAllMocks();
    });

    test("piemenuPitches sets up wheels correctly", () => {
        const noteLabels = ["C", "D", "E", "F", "G", "A", "B"];
        const noteValues = ["C", "D", "E", "F", "G", "A", "B"];
        piemenuPitches(mockBlock, noteLabels, noteValues, ["♯", "♭"], "C", "");

        expect(global.wheelnav).toHaveBeenCalled();
        expect(mockBlock._pitchWheel).toBeDefined();
        expect(mockBlock._accidentalsWheel).toBeDefined();
        expect(mockBlock._exitWheel).toBeDefined();
    });

    test("piemenuPitches works for a note name block with no parent", async () => {
        const noteLabels = ["C", "D", "E", "F", "G", "A", "B"];
        const noteValues = ["C", "D", "E", "F", "G", "A", "B"];

        // A note name block dragged out on its own has a null parent.
        mockBlock.connections = [null];

        expect(() =>
            piemenuPitches(mockBlock, noteLabels, noteValues, ["♯", "♭"], "G", "")
        ).not.toThrow();

        mockBlock._pitchWheel.selectedNavItemIndex = 0;
        mockBlock._pitchWheel.navItems[0].title = "C";
        await mockBlock._pitchWheel.navItems[0].navigateFunction();

        mockBlock._accidentalsWheel.selectedNavItemIndex = 0;
        mockBlock._accidentalsWheel.navItems[0].title = "♮";

        expect(() => mockBlock._exitWheel.navItems[0].navigateFunction()).not.toThrow();
        expect(mockBlock.value).toBe("C");
    });

    test("piemenu exit safely hides label and removes hasKeyboard from labelDiv", () => {
        const noteLabels = ["C", "D", "E", "F", "G", "A", "B"];
        const noteValues = ["C", "D", "E", "F", "G", "A", "B"];
        const labelDiv = { classList: { remove: jest.fn() } };
        global.docById = jest.fn(id => (id === "labelDiv" ? labelDiv : { style: {} }));

        mockBlock.label = { style: { display: "block" } };
        piemenuPitches(mockBlock, noteLabels, noteValues, ["♯", "♭"], "C", "");

        mockBlock._exitWheel.navItems[0].navigateFunction();

        expect(mockBlock.label.style.display).toBe("none");
        expect(labelDiv.classList.remove).toHaveBeenCalledWith("hasKeyboard");
    });

    test("pitch wrapping logic generic application (7 notes)", async () => {
        const noteLabels = ["C", "D", "E", "F", "G", "A", "B"];
        const noteValues = ["C", "D", "E", "F", "G", "A", "B"];

        // Ensure hasOctaveWheel is true
        mockBlock.blocks.blockList["mock-id"].name = "pitch";

        // Initial note was B (index 6).
        piemenuPitches(mockBlock, noteLabels, noteValues, ["♯", "♭"], "B", "");

        // Find the navigate function for the pitch wheel
        const navigateFunc = mockBlock._pitchWheel.navItems[0].navigateFunction; // Navigate to C (index 0)

        // Setup state for the navigate function
        mockBlock._pitchWheel.selectedNavItemIndex = 0;
        mockBlock._pitchWheel.navItems[0].title = "C";

        await navigateFunc();

        // Verify octave adjustment was called
        // Since B(6) -> C(0) is +1 wrapped, prev+delta = 7 > 6. deltaOctave = -1
        expect(mockBlock.blocks.setPitchOctave).toHaveBeenCalledWith("mock-id", 3);
    });

    test("pitch wrapping logic handles different note counts (e.g. 5 notes)", async () => {
        const noteLabels = ["N1", "N2", "N3", "N4", "N5"];
        const noteValues = ["N1", "N2", "N3", "N4", "N5"];

        // Ensure hasOctaveWheel is true
        mockBlock.blocks.blockList["mock-id"].name = "pitch";

        // Initial note was N5 (index 4).
        piemenuPitches(mockBlock, noteLabels, noteValues, ["♯", "♭"], "N5", "");

        // Navigate to N1 (index 0)
        const navigateFunc = mockBlock._pitchWheel.navItems[0].navigateFunction;

        // Setup state for the navigate function
        mockBlock._pitchWheel.selectedNavItemIndex = 0;
        mockBlock._pitchWheel.navItems[0].title = "N1";

        await navigateFunc();

        // N5(4) -> N1(0). noteCount=5, halfSpan=2.5. deltaPitch=-4.
        // -4 < -2.5, so delta = -4 + 5 = 1.
        // prevPitch+delta = 4+1 = 5. 5 > 4, so deltaOctave = -1.
        // Octave 4 -> 3.
        expect(mockBlock.blocks.setPitchOctave).toHaveBeenCalledWith("mock-id", 3);
    });
    test("announces the previewed note to screen readers on pitch navigation", async () => {
        const noteLabels = ["C", "D", "E", "F", "G", "A", "B"];
        const noteValues = ["C", "D", "E", "F", "G", "A", "B"];

        mockBlock.blocks.blockList["mock-id"].name = "pitch";

        piemenuPitches(mockBlock, noteLabels, noteValues, ["♯", "♭"], "B", "");

        const navigateFunc = mockBlock._pitchWheel.navItems[0].navigateFunction;
        mockBlock._pitchWheel.selectedNavItemIndex = 0;
        mockBlock._pitchWheel.navItems[0].title = "C";

        await navigateFunc();

        expect(global.announceToScreenReader).toHaveBeenCalledWith(expect.stringContaining("C"));
    });

    test("does not announce when the trigger is locked (rapid navigation)", async () => {
        const noteLabels = ["C", "D", "E", "F", "G", "A", "B"];
        const noteValues = ["C", "D", "E", "F", "G", "A", "B"];

        mockBlock.blocks.blockList["mock-id"].name = "pitch";

        piemenuPitches(mockBlock, noteLabels, noteValues, ["♯", "♭"], "B", "");

        const navigateFunc = mockBlock._pitchWheel.navItems[0].navigateFunction;
        mockBlock._pitchWheel.selectedNavItemIndex = 0;
        mockBlock._pitchWheel.navItems[0].title = "C";

        mockBlock._triggerLock = true;
        global.announceToScreenReader.mockClear();

        await navigateFunc();

        expect(global.announceToScreenReader).not.toHaveBeenCalled();
    });

    describe("Phrase Maker refresh on pitch change", () => {
        const noteLabels = ["C", "D", "E", "F", "G", "A", "B"];
        const noteValues = ["C", "D", "E", "F", "G", "A", "B"];

        beforeEach(() => {
            // hasOctaveWheel requires the parent block to be a "pitch"-family wrapper.
            mockBlock.blocks.blockList["mock-id"].name = "pitch";
        });

        test("notifies an open Phrase Maker when the exit wheel commits a new pitch", () => {
            const refreshRowForBlock = jest.fn();
            mockBlock.activity.logo.phraseMaker = { refreshRowForBlock };

            piemenuPitches(mockBlock, noteLabels, noteValues, ["♯", "♭"], "C", "");

            // Select G (index 4), natural accidental, octave 5.
            mockBlock._pitchWheel.selectedNavItemIndex = 4;
            mockBlock._accidentalsWheel.selectedNavItemIndex = 2;
            mockBlock._accidentalsWheel.navItems[2].title = "♮";
            mockBlock._octavesWheel.selectedNavItemIndex = 3;

            mockBlock._exitWheel.navItems[0].navigateFunction();

            expect(refreshRowForBlock).toHaveBeenCalledWith("mock-id", "G", "♮", 5);
        });

        test("does not throw and does not touch unrelated widgets when no Phrase Maker is open", () => {
            piemenuPitches(mockBlock, noteLabels, noteValues, ["♯", "♭"], "C", "");

            mockBlock._pitchWheel.selectedNavItemIndex = 4;
            mockBlock._accidentalsWheel.selectedNavItemIndex = 2;
            mockBlock._octavesWheel.selectedNavItemIndex = 3;

            expect(() => mockBlock._exitWheel.navItems[0].navigateFunction()).not.toThrow();
        });

        test("does not notify Phrase Maker for a scaledegree2 block", () => {
            mockBlock.name = "scaledegree2";
            const refreshRowForBlock = jest.fn();
            mockBlock.activity.logo.phraseMaker = { refreshRowForBlock };

            piemenuPitches(mockBlock, noteLabels, noteValues, ["♯", "♭"], "C", "");

            mockBlock._pitchWheel.selectedNavItemIndex = 4;
            mockBlock._accidentalsWheel.selectedNavItemIndex = 2;
            mockBlock._octavesWheel.selectedNavItemIndex = 3;

            mockBlock._exitWheel.navItems[0].navigateFunction();

            expect(refreshRowForBlock).not.toHaveBeenCalled();
        });
    });

    describe("manual accidental persistence (Issue #9003)", () => {
        const noteLabels = ["C", "D", "E", "F", "G", "A", "B"];
        const noteValues = ["C", "D", "E", "F", "G", "A", "B"];

        beforeEach(() => {
            global.buildScale = jest.fn(scaleName => {
                if (scaleName && scaleName.startsWith("G")) {
                    return [["G", "A", "B", "C", "D", "E", "F♯", "G"], []];
                }
                return [["C", "D", "E", "F", "G", "A", "B", "C"], []];
            });
        });

        const accidentals = ["𝄪", "♯", "♮", "♭", "𝄫"];

        test("preserves intentional natural when reopening pitch pie menu in G Major", () => {
            mockBlock.activity.KeySignatureEnv = ["G", "major", false];
            mockBlock.name = "notename";
            mockBlock.value = "F";
            mockBlock.manualAccidental = "♮";

            piemenuPitches(mockBlock, noteLabels, noteValues, accidentals, "F", "♮");

            // Does not overwrite intentional natural with key's F#
            expect(mockBlock.value).toBe("F");
            // Navigates the accidental wheel to natural (index 2)
            expect(mockBlock._accidentalsWheel.navigateWheel).toHaveBeenCalledWith(2);
        });

        test("sets block.manualAccidental when accidental is picked on accidental wheel", async () => {
            mockBlock.activity.KeySignatureEnv = ["G", "major", false];
            mockBlock.name = "notename";
            mockBlock.value = "F";

            piemenuPitches(mockBlock, noteLabels, noteValues, accidentals, "F", "");

            // Simulate selecting natural (index 2) on accidental wheel
            mockBlock._pitchWheel.selectedNavItemIndex = 3; // F
            mockBlock._accidentalsWheel.selectedNavItemIndex = 2;
            mockBlock._accidentalsWheel.navItems[2].title = "♮";

            await mockBlock._accidentalsWheel.navItems[2].navigateFunction();

            expect(mockBlock.manualAccidental).toBe("♮");
            expect(mockBlock.value).toBe("F");
        });

        test("clears block.manualAccidental when pitch is changed on pitch wheel", async () => {
            mockBlock.activity.KeySignatureEnv = ["G", "major", false];
            mockBlock.name = "notename";
            mockBlock.value = "F";
            mockBlock.manualAccidental = "♮";

            piemenuPitches(mockBlock, noteLabels, noteValues, accidentals, "F", "♮");
            expect(mockBlock.manualAccidental).toBe("♮");

            // Turn wheel to G (index 4)
            mockBlock._pitchWheel.selectedNavItemIndex = 4;
            mockBlock._pitchWheel.navItems[4].title = "G";

            await mockBlock._pitchWheel.navItems[4].navigateFunction();

            // When note changes, manual accidental override is cleared to follow key
            expect(mockBlock.manualAccidental).toBeNull();
        });

        test("preserves block.manualAccidental when clicking the already-selected pitch on pitch wheel", async () => {
            mockBlock.activity.KeySignatureEnv = ["G", "major", false];
            mockBlock.name = "notename";
            mockBlock.value = "F";
            mockBlock.manualAccidental = "♮";

            piemenuPitches(mockBlock, noteLabels, noteValues, accidentals, "F", "♮");
            expect(mockBlock.manualAccidental).toBe("♮");

            // Click the already-selected slice (F at index 3)
            mockBlock._pitchWheel.selectedNavItemIndex = 3;
            mockBlock._pitchWheel.navItems[3].title = "F";

            await mockBlock._pitchWheel.navItems[3].navigateFunction();

            // Clicking the active slice should preserve the manual accidental override
            expect(mockBlock.manualAccidental).toBe("♮");
            expect(mockBlock.value).toBe("F");
        });

        test("scaledegree2 preserves manual accidental when re-clicking same degree and resets on degree change", async () => {
            mockBlock.activity.KeySignatureEnv = ["C", "major", false];
            mockBlock.name = "scaledegree2";
            mockBlock.value = 1;
            mockBlock.manualAccidental = "♯";

            const degreeLabels = ["1", "2", "3", "4", "5", "6", "7"];
            const degreeValues = [1, 2, 3, 4, 5, 6, 7];

            piemenuPitches(mockBlock, degreeLabels, degreeValues, accidentals, 1, "♯");

            // Re-click degree 1 (index 0)
            mockBlock._pitchWheel.selectedNavItemIndex = 0;
            mockBlock._pitchWheel.navItems[0].title = "1";
            await mockBlock._pitchWheel.navItems[0].navigateFunction();

            expect(mockBlock.manualAccidental).toBe("♯");
            expect(mockBlock.value).toBe("1♯");

            // Change to degree 2 (index 1)
            mockBlock._pitchWheel.selectedNavItemIndex = 1;
            mockBlock._pitchWheel.navItems[1].title = "2";
            await mockBlock._pitchWheel.navItems[1].navigateFunction();

            expect(mockBlock.manualAccidental).toBeNull();
            expect(mockBlock.value).toBe(2);
        });

        test("preserves intentional natural for solfege blocks in G Major", () => {
            mockBlock.activity.KeySignatureEnv = ["G", "major", false];
            mockBlock.name = "solfege";
            mockBlock.value = "fa";
            mockBlock.manualAccidental = "♮";

            const solfLabels = ["do", "re", "mi", "fa", "sol", "la", "ti"];
            const solfValues = ["do", "re", "mi", "fa", "sol", "la", "ti"];

            piemenuPitches(mockBlock, solfLabels, solfValues, accidentals, "fa", "");

            expect(mockBlock.value).toBe("fa");
            expect(mockBlock._accidentalsWheel.navigateWheel).toHaveBeenCalledWith(2);
        });
    });

    test("outside click closure registers mousedown listener and handles outside clicks", () => {
        jest.useFakeTimers();

        let mousedownHandler = null;
        global.document.addEventListener = jest.fn().mockImplementation((event, handler) => {
            if (event === "mousedown") {
                mousedownHandler = handler;
            }
        });

        // Set mock return for docById("wheelDiv") so that showWheelDiv/hideWheelDiv work
        const mockWheelDiv = {
            style: { display: "" },
            contains: jest.fn().mockReturnValue(false)
        };
        global.docById.mockImplementation(id => {
            if (id === "wheelDiv") {
                return mockWheelDiv;
            }
            return {
                style: { display: "" },
                contains: jest.fn().mockReturnValue(false)
            };
        });

        const noteLabels = ["C", "D", "E", "F", "G", "A", "B"];
        const noteValues = ["C", "D", "E", "F", "G", "A", "B"];
        piemenuPitches(mockBlock, noteLabels, noteValues, ["♯", "♭"], "C", "");

        // Advance timers by 50ms to trigger the event listener registration
        jest.advanceTimersByTime(50);

        expect(global.document.addEventListener).toHaveBeenCalledWith(
            "mousedown",
            expect.any(Function)
        );
        expect(mousedownHandler).toBeInstanceOf(Function);

        // Mock exit wheel navigateFunction
        const mockNavigate = jest.fn();
        mockBlock._exitWheel.navItems[0].navigateFunction = mockNavigate;

        // Trigger outside click (interactive elements return false)
        const mockEvent = { target: { style: { cursor: "default" } } };
        mousedownHandler(mockEvent);

        expect(mockNavigate).toHaveBeenCalled();

        jest.useRealTimers();
    });

    describe("piemenuIntervals tests", () => {
        let mockBlock;

        beforeEach(() => {
            mockBlock = {
                blocks: {
                    stageClick: false,
                    blockScale: 1,
                    turtles: { _canvas: { width: 800, height: 600 } }
                },
                container: { x: 10, y: 10, setChildIndex: jest.fn(), children: [] },
                activity: {
                    canvas: { offsetLeft: 0, offsetTop: 0 },
                    blocksContainer: { x: 0, y: 0 },
                    getStageScale: () => 1,
                    turtles: { ithTurtle: () => ({ singer: { instrumentNames: ["sine"] } }) },
                    logo: {
                        synth: {
                            createDefaultSynth: jest.fn(),
                            loadSynth: jest.fn(),
                            setMasterVolume: jest.fn(),
                            trigger: jest.fn()
                        }
                    }
                },
                text: { text: "" },
                updateCache: jest.fn()
            };
        });

        test("shows valid tabs and hides inactive tabs based on activeTabs for perfect interval", () => {
            piemenuIntervals(mockBlock, "perfect 4");

            // Reset mock counts from initialization
            for (let k = 0; k < 8; k++) {
                mockBlock._intervalWheel.navItems[k].navItem.show.mockClear();
                mockBlock._intervalWheel.navItems[k].navItem.hide.mockClear();
            }

            // Manually trigger the navigateFunction on the first interval (perfect)
            mockBlock._intervalNameWheel.navItems[0].navigateFunction();

            // The perfect interval has active tabs [1, 4, 5, 8]
            // We expect tabs 1, 4, 5, 8 (indices 0, 3, 4, 7) to be shown and tabs 2, 3, 6, 7 (indices 1, 2, 5, 6) to be hidden.
            expect(mockBlock._intervalWheel.navItems[0].navItem.show).toHaveBeenCalled(); // tab 1
            expect(mockBlock._intervalWheel.navItems[1].navItem.hide).toHaveBeenCalled(); // tab 2
            expect(mockBlock._intervalWheel.navItems[2].navItem.hide).toHaveBeenCalled(); // tab 3
            expect(mockBlock._intervalWheel.navItems[3].navItem.show).toHaveBeenCalled(); // tab 4
            expect(mockBlock._intervalWheel.navItems[4].navItem.show).toHaveBeenCalled(); // tab 5
            expect(mockBlock._intervalWheel.navItems[5].navItem.hide).toHaveBeenCalled(); // tab 6
            expect(mockBlock._intervalWheel.navItems[6].navItem.hide).toHaveBeenCalled(); // tab 7
            expect(mockBlock._intervalWheel.navItems[7].navItem.show).toHaveBeenCalled(); // tab 8
        });

        test("shows valid tabs and hides inactive tabs based on activeTabs for minor interval", () => {
            piemenuIntervals(mockBlock, "minor 3");

            // Reset mock counts from initialization
            for (let k = 8; k < 16; k++) {
                mockBlock._intervalWheel.navItems[k].navItem.show.mockClear();
                mockBlock._intervalWheel.navItems[k].navItem.hide.mockClear();
            }

            // Manually trigger the navigateFunction on the second interval (minor)
            // Assuming "minor" is at index 1 based on INTERVALS setup
            mockBlock._intervalNameWheel.navItems[1].navigateFunction();

            // The minor interval (index 1) has active tabs [2, 3, 6, 7]
            // We expect tabs 2, 3, 6, 7 (indices 9, 10, 13, 14) to be shown and tabs 1, 4, 5, 8 (indices 8, 11, 12, 15) to be hidden.
            expect(mockBlock._intervalWheel.navItems[8].navItem.hide).toHaveBeenCalled(); // tab 1
            expect(mockBlock._intervalWheel.navItems[9].navItem.show).toHaveBeenCalled(); // tab 2
            expect(mockBlock._intervalWheel.navItems[10].navItem.show).toHaveBeenCalled(); // tab 3
            expect(mockBlock._intervalWheel.navItems[11].navItem.hide).toHaveBeenCalled(); // tab 4
            expect(mockBlock._intervalWheel.navItems[12].navItem.hide).toHaveBeenCalled(); // tab 5
            expect(mockBlock._intervalWheel.navItems[13].navItem.show).toHaveBeenCalled(); // tab 6
            expect(mockBlock._intervalWheel.navItems[14].navItem.show).toHaveBeenCalled(); // tab 7
            expect(mockBlock._intervalWheel.navItems[15].navItem.hide).toHaveBeenCalled(); // tab 8
        });

        test("selection change with invalid interval value does not throw", () => {
            piemenuIntervals(mockBlock, "perfect 4");

            // Simulate selecting an invalid interval like "perfect 2"
            mockBlock._intervalNameWheel.selectedNavItemIndex = 0; // "perfect"
            mockBlock._intervalWheel.selectedNavItemIndex = 1; // "2"
            mockBlock._intervalWheel.navItems[1].title = "2";

            // Trigger navigateFunction for index 1
            expect(() => {
                mockBlock._intervalWheel.navItems[1].navigateFunction();
            }).not.toThrow();
        });

        describe("cleanup on dismissal", () => {
            let origWindowAdd;
            let origWindowRemove;
            let origWheelnav;
            let origDocAdd;
            let origDocRemove;
            let origDocGetEl;
            let origGetNote;
            let origSinger;
            let keydownListeners;
            let docKeydownListeners;
            let wheelDiv;

            let origDocById;

            beforeEach(() => {
                jest.useFakeTimers();
                keydownListeners = [];
                docKeydownListeners = [];
                wheelDiv = {
                    style: { display: "none", opacity: "" },
                    addEventListener: jest.fn(),
                    removeEventListener: jest.fn(),
                    getBoundingClientRect: jest.fn().mockReturnValue({ x: 0, y: 0 }),
                    contains: jest.fn(() => false)
                };

                origWindowAdd = window.addEventListener;
                origWindowRemove = window.removeEventListener;
                origWheelnav = global.wheelnav;
                origDocAdd = global.document.addEventListener;
                origDocRemove = global.document.removeEventListener;
                origDocGetEl = global.document.getElementById;
                origDocById = global.docById;
                origGetNote = global.getNote;
                origSinger = global.Singer;
                global.docById = jest.fn(id => (id === "wheelDiv" ? wheelDiv : null));

                window.addEventListener = jest.fn((event, handler) => {
                    if (event === "keydown") {
                        keydownListeners.push(handler);
                    }
                });
                window.removeEventListener = jest.fn((event, handler) => {
                    if (event === "keydown") {
                        const idx = keydownListeners.indexOf(handler);
                        if (idx !== -1) {
                            keydownListeners.splice(idx, 1);
                        }
                    }
                });

                global.document.addEventListener = jest.fn((event, handler, capture) => {
                    if (event === "keydown") {
                        docKeydownListeners.push({ handler, capture });
                    }
                });
                global.document.removeEventListener = jest.fn((event, handler, capture) => {
                    if (event === "keydown") {
                        const idx = docKeydownListeners.findIndex(
                            entry => entry.handler === handler && entry.capture === capture
                        );
                        if (idx !== -1) {
                            docKeydownListeners.splice(idx, 1);
                        }
                    }
                });
                global.document.getElementById = jest.fn(id =>
                    id === "wheelDiv" ? wheelDiv : null
                );

                global.getNote = jest.fn(() => ["G", 4]);
                global.Singer = { setSynthVolume: jest.fn() };
                mockBlock.value = "perfect 4";
                mockBlock.text.text = "perfect 4";
                mockBlock.blocks.activeBlock = mockBlock;

                // Mirror wheelnav.js's real window keydown registration/teardown.
                global.wheelnav = jest.fn(function () {
                    this.navItems = [];
                    this.selectedNavItemIndex = 0;
                    this.currentClick = 0;
                    this.colors = [];
                    this.raphael = { canvas: {}, remove: jest.fn() };
                    this.keynavigateEnabled = false;
                    this.keyNavigateFunction = null;
                    this.on = jest.fn();
                    this.createWheel = jest.fn(labels => {
                        if (labels) {
                            this.navItems = labels.map(l => {
                                const item = {
                                    title: l,
                                    enabled: true,
                                    selected: false,
                                    hovered: false,
                                    navItem: { show: jest.fn(), hide: jest.fn() },
                                    navSlice: { show: jest.fn(), hide: jest.fn() },
                                    navTitle: { show: jest.fn(), hide: jest.fn() },
                                    sliceSelectedAttr: {},
                                    sliceHoverAttr: {},
                                    titleSelectedAttr: {},
                                    titleHoverAttr: {},
                                    navigateFunction: null
                                };
                                return item;
                            });
                        }
                        if (this.keynavigateEnabled) {
                            const self = this;
                            this.keyNavigateFunction = e => {
                                const code = e.which || e.keyCode;
                                if (code === 39 || code === 38) {
                                    const next = (self.currentClick + 1) % self.navItems.length;
                                    self.currentClick = next;
                                    self.navigateWheel(next);
                                } else if (code === 37 || code === 40) {
                                    const prev =
                                        (self.currentClick - 1 + self.navItems.length) %
                                        self.navItems.length;
                                    self.currentClick = prev;
                                    self.navigateWheel(prev);
                                }
                            };
                            window.addEventListener("keydown", this.keyNavigateFunction);
                        }
                    });
                    this.initWheel = jest.fn(labels => {
                        this.navItems = (labels || []).map(l => ({
                            title: l,
                            enabled: true,
                            selected: false,
                            hovered: false,
                            navItem: { show: jest.fn(), hide: jest.fn() },
                            sliceSelectedAttr: {},
                            sliceHoverAttr: {},
                            titleSelectedAttr: {},
                            titleHoverAttr: {},
                            navigateFunction: null
                        }));
                    });
                    this.navigateWheel = jest.fn(index => {
                        this.selectedNavItemIndex = index;
                        this.currentClick = index;
                        if (
                            this.navItems[index] &&
                            typeof this.navItems[index].navigateFunction === "function"
                        ) {
                            this.navItems[index].navigateFunction();
                        }
                    });
                    this.removeWheel = jest.fn(() => {
                        this.raphael.remove();
                        if (this.keynavigateEnabled && this.keyNavigateFunction) {
                            window.removeEventListener("keydown", this.keyNavigateFunction);
                        }
                    });
                    this.refreshWheel = jest.fn();
                    this.setTooltips = jest.fn();
                });
            });

            afterEach(() => {
                jest.useRealTimers();
                window.addEventListener = origWindowAdd;
                window.removeEventListener = origWindowRemove;
                global.wheelnav = origWheelnav;
                global.document.addEventListener = origDocAdd;
                global.document.removeEventListener = origDocRemove;
                global.document.getElementById = origDocGetEl;
                global.docById = origDocById;
                global.getNote = origGetNote;
                global.Singer = origSinger;
            });

            test("closing with × removes all three wheels, detaches window keydown listener, clears activeBlock, and ignores subsequent arrow keys", () => {
                piemenuIntervals(mockBlock, "perfect 4");
                expect(keydownListeners).toHaveLength(1);

                const savedValue = mockBlock.value;
                const savedText = mockBlock.text.text;
                mockBlock.activity.logo.synth.trigger.mockClear();
                mockBlock.updateCache.mockClear();

                // Close via the × exit button (and verify a repeat close call is idempotent).
                mockBlock._exitWheel.navigateWheel(0);
                mockBlock._exitWheel.navItems[0].navigateFunction();

                expect(mockBlock._intervalNameWheel.removeWheel).toHaveBeenCalledTimes(1);
                expect(mockBlock._intervalWheel.removeWheel).toHaveBeenCalledTimes(1);
                expect(mockBlock._exitWheel.removeWheel).toHaveBeenCalledTimes(1);
                expect(mockBlock.blocks.activeBlock).toBeNull();
                expect(keydownListeners).toHaveLength(0);

                // Arrow keys after dismissal must neither mutate the block nor preview audio.
                for (const listener of [...keydownListeners]) {
                    listener({ key: "ArrowRight", keyCode: 39, preventDefault: jest.fn() });
                }
                // Even invoking a stale navItem callback directly must be a no-op.
                mockBlock._intervalNameWheel.navItems[1].navigateFunction();
                mockBlock._intervalWheel.navItems[9].navigateFunction();

                expect(mockBlock.value).toBe(savedValue);
                expect(mockBlock.text.text).toBe(savedText);
                expect(mockBlock.updateCache).not.toHaveBeenCalled();
                expect(mockBlock.activity.logo.synth.trigger).not.toHaveBeenCalled();
            });

            test("closing with Escape removes all wheels, detaches window keydown listener, and clears activeBlock", () => {
                piemenuIntervals(mockBlock, "perfect 4");
                jest.advanceTimersByTime(60);
                expect(keydownListeners).toHaveLength(1);
                expect(docKeydownListeners.length).toBeGreaterThan(0);

                const escapeEntry = docKeydownListeners[docKeydownListeners.length - 1];
                escapeEntry.handler({
                    key: "Escape",
                    preventDefault: jest.fn(),
                    stopPropagation: jest.fn()
                });

                expect(mockBlock._intervalNameWheel.removeWheel).toHaveBeenCalledTimes(1);
                expect(mockBlock._intervalWheel.removeWheel).toHaveBeenCalledTimes(1);
                expect(mockBlock._exitWheel.removeWheel).toHaveBeenCalledTimes(1);
                expect(mockBlock.blocks.activeBlock).toBeNull();
                expect(keydownListeners).toHaveLength(0);
                expect(wheelDiv.style.display).toBe("none");
            });

            test("repeated open/close cycles do not accumulate window keydown listeners", () => {
                for (let cycle = 0; cycle < 5; cycle++) {
                    piemenuIntervals(mockBlock, "perfect 4");
                    expect(keydownListeners).toHaveLength(1);
                    mockBlock._exitWheel.navigateWheel(0);
                    expect(keydownListeners).toHaveLength(0);
                }
            });

            test("closing clears pending _triggerLock timer and resets _triggerLock to false", () => {
                piemenuIntervals(mockBlock, "perfect 4");
                // Flush the 50ms setup timers before triggering audio so only the unlock timer is pending.
                jest.advanceTimersByTime(60);
                expect(jest.getTimerCount()).toBe(0);

                // Trigger a valid interval preview to arm _triggerLock and its 125ms timeout.
                mockBlock._intervalNameWheel.selectedNavItemIndex = 0;
                mockBlock._intervalWheel.selectedNavItemIndex = 3; // perfect 4
                mockBlock._intervalWheel.navItems[3].navigateFunction();

                expect(mockBlock._triggerLock).toBe(true);
                expect(jest.getTimerCount()).toBe(1);

                mockBlock._exitWheel.navigateWheel(0);

                expect(mockBlock._triggerLock).toBe(false);
                expect(jest.getTimerCount()).toBe(0);
            });

            test("suppressed selection while _triggerLock is active does not extend the 125ms unlock timer", () => {
                piemenuIntervals(mockBlock, "perfect 4");
                jest.advanceTimersByTime(60);

                mockBlock._intervalNameWheel.selectedNavItemIndex = 0;
                mockBlock._intervalWheel.selectedNavItemIndex = 3;
                mockBlock._intervalWheel.navItems[3].navigateFunction();
                expect(mockBlock._triggerLock).toBe(true);

                // A rapid selection at +60ms is suppressed and must not push back the 125ms unlock.
                jest.advanceTimersByTime(60);
                mockBlock._intervalWheel.navItems[3].navigateFunction();
                expect(mockBlock._triggerLock).toBe(true);

                jest.advanceTimersByTime(65);
                expect(mockBlock._triggerLock).toBe(false);
                expect(jest.getTimerCount()).toBe(0);
            });
        });
    });

    test("outside click ignores interactive targets (labelDiv, movable, slices)", () => {
        jest.useFakeTimers();

        let mousedownHandler = null;
        global.document.addEventListener = jest.fn().mockImplementation((event, handler) => {
            if (event === "mousedown") {
                mousedownHandler = handler;
            }
        });

        const mockLabelDiv = { contains: jest.fn(t => t.id === "input-label") };
        const mockMovable = { contains: jest.fn(t => t.id === "movable-btn") };
        const mockChooseKeyDiv = {
            style: { display: "block" },
            contains: jest.fn(t => t.id === "wheel-slice")
        };
        const mockWheelDiv = {
            style: { display: "none" },
            contains: jest.fn().mockReturnValue(false)
        };

        global.docById.mockImplementation(id => {
            if (id === "labelDiv") return mockLabelDiv;
            if (id === "movable") return mockMovable;
            if (id === "chooseKeyDiv") return mockChooseKeyDiv;
            if (id === "wheelDiv") return mockWheelDiv;
            return { style: { display: "none" }, contains: jest.fn().mockReturnValue(false) };
        });

        const mockExit = {
            navItems: [
                {
                    navigateFunction: jest.fn(),
                    selected: false,
                    hovered: false,
                    enabled: true
                },
                { enabled: false }
            ],
            selectedNavItemIndex: 0,
            refreshWheel: jest.fn(),
            raphael: { canvas: true }
        };

        window.configureExitWheel(mockExit);
        jest.advanceTimersByTime(50);

        expect(mousedownHandler).toBeInstanceOf(Function);

        // Click inside labelDiv -> should not trigger exit
        mousedownHandler({ target: { id: "input-label", tagName: "DIV" } });
        expect(mockExit.navItems[0].navigateFunction).not.toHaveBeenCalled();

        // Click inside movable -> should not trigger exit
        mousedownHandler({ target: { id: "movable-btn", tagName: "INPUT" } });
        expect(mockExit.navItems[0].navigateFunction).not.toHaveBeenCalled();

        // Click inside slice element -> should not trigger exit
        mousedownHandler({ target: { id: "wheel-slice", tagName: "path" } });
        expect(mockExit.navItems[0].navigateFunction).not.toHaveBeenCalled();

        // Click outside on background -> should trigger exit
        mousedownHandler({ target: { id: "stage-bg", tagName: "CANVAS" } });
        expect(mockExit.navItems[0].navigateFunction).toHaveBeenCalledTimes(1);

        jest.useRealTimers();
    });

    test("fallback outside click hides all visible containers when activeExitWheel is not provided", () => {
        jest.useFakeTimers();

        let mousedownHandler = null;
        global.document.addEventListener = jest.fn().mockImplementation((event, handler) => {
            if (event === "mousedown") {
                mousedownHandler = handler;
            }
        });
        global.document.removeEventListener = jest.fn();

        const mockWheelDiv = {
            style: { display: "" },
            contains: jest.fn().mockReturnValue(false)
        };
        const mockChooseKeyDiv = {
            style: { display: "block" },
            contains: jest.fn().mockReturnValue(false)
        };
        const mockMovable = {
            style: { display: "block" },
            contains: jest.fn().mockReturnValue(false)
        };

        global.docById.mockImplementation(id => {
            if (id === "wheelDiv") return mockWheelDiv;
            if (id === "chooseKeyDiv") return mockChooseKeyDiv;
            if (id === "movable") return mockMovable;
            return { style: { display: "none" }, contains: jest.fn().mockReturnValue(false) };
        });

        // Trigger showWheelDiv to register handler
        const noteLabels = ["C", "D", "E", "F", "G", "A", "B"];
        const noteValues = ["C", "D", "E", "F", "G", "A", "B"];
        piemenuPitches(mockBlock, noteLabels, noteValues, ["♯", "♭"], "C", "");
        jest.advanceTimersByTime(50);

        // Remove activeExitWheel navigateFunction to test fallback branch
        mockBlock._exitWheel.navItems[0].navigateFunction = null;

        mousedownHandler({ target: { id: "bg", tagName: "BODY" } });

        expect(mockWheelDiv.style.display).toBe("none");
        expect(mockChooseKeyDiv.style.display).toBe("none");
        expect(mockMovable.style.display).toBe("none");
        expect(global.document.removeEventListener).toHaveBeenCalledWith(
            "mousedown",
            mousedownHandler
        );

        jest.useRealTimers();
    });

    describe("piemenuModes behavioral tests", () => {
        beforeEach(() => {
            global.isNonEDO = jest.fn().mockReturnValue(false);
            global.getNonEDOModeSteps = jest.fn().mockReturnValue(null);
        });

        test("onSelect is not called during initial navigation", () => {
            const onSelect = jest.fn();
            piemenuModes(mockBlock, "ionian", onSelect);

            // The initial navigateWheel to pre-select "ionian" must NOT
            // trigger onSelect — otherwise the pie menu opens and closes
            // in the same frame.
            expect(onSelect).not.toHaveBeenCalled();
        });

        test("onSelect fires when user clicks a mode slice", () => {
            const onSelect = jest.fn();
            piemenuModes(mockBlock, "ionian", onSelect);

            // Simulate user clicking dorian (index 2).
            mockBlock._modeNameWheel.selectedNavItemIndex = 2;
            mockBlock._modeNameWheel.navItems[2].navigateFunction();

            expect(onSelect).toHaveBeenCalledTimes(1);
            expect(onSelect).toHaveBeenCalledWith("dorian", "dorian");
        });

        test("onSelect is not called when switching mode groups", () => {
            const onSelect = jest.fn();
            piemenuModes(mockBlock, "ionian", onSelect);

            // Simulate user clicking a mode group (inner circle).
            mockBlock._modeGroupWheel.selectedNavItemIndex = 1;
            mockBlock._modeGroupWheel.navItems[1].navigateFunction();

            // Group switch must NOT fire onSelect — only mode name clicks should.
            expect(onSelect).not.toHaveBeenCalled();
        });

        test("selecting a mode slice assigns the internal mode name to the block", () => {
            piemenuModes(mockBlock, "ionian");

            // Navigate to the dorian slice (index 2) explicitly.
            mockBlock._modeNameWheel.selectedNavItemIndex = 2;
            mockBlock._modeNameWheel.navItems[2].navigateFunction();

            expect(mockBlock.value).toBe("dorian");
            expect(mockBlock.text.text).toBe("dorian");
        });

        test("selecting a group in the inner ring repaints the outer mode-name ring", () => {
            // global is mocked in this file; use the real implementation here.
            const realUpdate = require("../utils/piemenu.js").updateWheelItems;
            const prevUpdate = global.updateWheelItems;
            global.updateWheelItems = realUpdate;

            const savedModes = global.MODE_PIE_MENUS;
            const blank12 = Array(12).fill(" ");
            global.MODE_PIE_MENUS = {
                5: ["minor pentatonic", ...blank12.slice(1)],
                7: ["ionian", " ", "dorian", " ", " ", " ", " ", " ", " ", "aeolian", " ", " "],
                12: [
                    "ionian",
                    "dorian",
                    "phrygian",
                    "lydian",
                    "mixolydian",
                    "minor",
                    "locrian",
                    " ",
                    " ",
                    " ",
                    " ",
                    " "
                ],
                custom: blank12.slice()
            };

            piemenuModes(mockBlock, "major");

            const groupWheel = mockBlock._modeGroupWheel;
            const nameWheel = mockBlock._modeNameWheel;
            expect(nameWheel).toBeDefined();

            const idx = groupWheel.navItems.findIndex(n => n.title === "12");
            expect(idx).toBeGreaterThanOrEqual(0);
            groupWheel.selectedNavItemIndex = idx;
            groupWheel.navItems[idx].navigateFunction();

            // Raphael text must follow the new group, not freeze on the old one.
            const expected = global.MODE_PIE_MENUS["12"].map(getModeLabel);
            for (let i = 0; i < nameWheel.navItems.length; i++) {
                expect(nameWheel.navItems[i].navTitle.attr).toHaveBeenCalledWith({
                    text: expected[i]
                });
            }

            global.updateWheelItems = prevUpdate;
            global.MODE_PIE_MENUS = savedModes;
        });
    });
});

describe("piemenuNumber wheel configuration", () => {
    let mockBlock;

    beforeEach(() => {
        global.platformColor.numberWheelcolors = ["#555555"];
        global.platformColor.exitWheelcolors2 = ["#666666"];
        global.docById = jest.fn().mockImplementation(id => {
            if (id === "labelDiv") {
                return {
                    replaceChildren: jest.fn(),
                    classList: { add: jest.fn(), remove: jest.fn() }
                };
            }
            return {
                style: {},
                addEventListener: jest.fn(),
                removeEventListener: jest.fn(),
                focus: jest.fn(),
                getBoundingClientRect: jest.fn().mockReturnValue({ x: 0, y: 0 })
            };
        });
        global.document.getElementById = global.docById;
        global.document.createElement = jest.fn().mockReturnValue({ style: {} });

        mockBlock = {
            container: { x: 100, y: 100, setChildIndex: jest.fn(), children: [] },
            blocks: {
                stageClick: false,
                blockScale: 1,
                turtles: { _canvas: { width: 1000, height: 1000 } },
                blockList: { "mock-id": { name: "mock-block" } }
            },
            activity: {
                canvas: { offsetLeft: 0, offsetTop: 0 },
                blocksContainer: { x: 0, y: 0 },
                getStageScale: jest.fn().mockReturnValue(1)
            },
            connections: ["mock-id"],
            protoblock: { scale: 1 },
            updateCache: jest.fn(),
            text: { text: "" },
            value: 5,
            _exitKeyPressed: jest.fn(),
            _usePieNumberC1: jest.fn().mockReturnValue(false)
        };
        jest.clearAllMocks();
    });

    test("configures the radius tier for a short value list and leaves navAngle untouched", () => {
        mockBlock.blocks.blockList["mock-id"].name = "mock-block";
        piemenuNumber(mockBlock, [1, 2, 3], 2);

        expect(global.configureWheel).toHaveBeenCalledWith(
            mockBlock._numberWheel,
            expect.objectContaining({ minRadius: 0.2, maxRadius: 0.6, selectionPaths: true })
        );
        expect(mockBlock._numberWheel.navAngle).toBeUndefined();
        expect(mockBlock._numberWheel.titleRotateAngle).toBeUndefined();
    });

    test("configures the radius tier for a long value list (>16)", () => {
        mockBlock.blocks.blockList["mock-id"].name = "mock-block";
        const values = Array.from({ length: 20 }, (_, i) => i);
        piemenuNumber(mockBlock, values, 5);

        expect(global.configureWheel).toHaveBeenCalledWith(
            mockBlock._numberWheel,
            expect.objectContaining({ minRadius: 0.6, maxRadius: 1.0 })
        );
    });

    test("configures the radius tier for a medium value list (>10)", () => {
        mockBlock.blocks.blockList["mock-id"].name = "mock-block";
        const values = Array.from({ length: 12 }, (_, i) => i);
        piemenuNumber(mockBlock, values, 5);

        expect(global.configureWheel).toHaveBeenCalledWith(
            mockBlock._numberWheel,
            expect.objectContaining({ minRadius: 0.5, maxRadius: 0.9 })
        );
    });

    test.each([
        [10, 0.2, 0.6], // exactly 10: not > 10, falls into the short tier
        [11, 0.5, 0.9], // exactly 11: > 10, not > 16, medium tier
        [16, 0.5, 0.9], // exactly 16: not > 16, stays in the medium tier
        [17, 0.6, 1.0] // exactly 17: > 16, long tier
    ])(
        "configures the radius tier at the exact boundary of %i values (min=%f, max=%f)",
        (length, minRadius, maxRadius) => {
            mockBlock.blocks.blockList["mock-id"].name = "mock-block";
            const values = Array.from({ length }, (_, i) => i);
            piemenuNumber(mockBlock, values, 5);

            expect(global.configureWheel).toHaveBeenCalledWith(
                mockBlock._numberWheel,
                expect.objectContaining({ minRadius, maxRadius })
            );
        }
    );

    test("sets navAngle to -90 for a setheading block", () => {
        mockBlock.blocks.blockList["mock-id"].name = "setheading";
        piemenuNumber(mockBlock, [0, 90, 180, 270], 90);

        expect(mockBlock._numberWheel.navAngle).toBe(-90);
        expect(mockBlock._numberWheel.titleRotateAngle).toBeUndefined();
    });

    test("sets titleRotateAngle to 0 for a setbpm3 block and leaves navAngle untouched", () => {
        mockBlock.blocks.blockList["mock-id"].name = "setbpm3";
        piemenuNumber(mockBlock, [40, 60, 90, 120], 90);

        expect(mockBlock._numberWheel.titleRotateAngle).toBe(0);
        expect(mockBlock._numberWheel.navAngle).toBeUndefined();
    });
});

describe("piemenuKey behavioral tests", () => {
    let mockActivity;

    beforeEach(() => {
        mockActivity = {
            blocks: {
                blockList: { length: 2 },
                findStacks: jest.fn(),
                stackList: [],
                _makeNewBlockWithConnections: jest.fn(),
                adjustExpandableClampBlock: jest.fn(),
                updateBlockText: jest.fn()
            },
            logo: {
                blocks: {
                    blockList: { length: 2 }
                },
                synth: new global.Synth()
            },
            KeySignatureEnv: ["C", "major", false],
            storage: {},
            textMsg: jest.fn(),
            refreshCanvas: jest.fn(),
            _refreshStaff: jest.fn(),
            turtles: { ithTurtle: jest.fn().mockReturnValue({ singer: { instrumentNames: [] } }) }
        };
        global.event = { clientX: 100, clientY: 100 };
        jest.clearAllMocks();
    });

    test("generates setkey blocks correctly when exiting and no setkey exists", () => {
        // Prepare blockList to trigger the for...of loops
        mockActivity.blocks.blockList = {
            0: { name: "start", connections: [null, 1] },
            1: { name: "action", connections: [0] },
            length: 2
        };
        // The start block is at index 0
        mockActivity.blocks.stackList = [0];

        piemenuKey(mockActivity);

        // Find the exitWheel instance created in piemenuKey
        const exitWheel = global.wheelnav.mock.instances.find(w => w.id === "exitWheel");
        expect(exitWheel).toBeDefined();

        // Trigger __exitMenu which calls __generateSetKeyBlocks
        exitWheel.navItems[0].navigateFunction();

        // Verify that blocks were created
        expect(mockActivity.blocks._makeNewBlockWithConnections).toHaveBeenCalled();
    });

    test("refreshes the staff on screen when exiting", () => {
        piemenuKey(mockActivity);
        expect(mockActivity._refreshStaff).not.toHaveBeenCalled();

        const exitWheel = global.wheelnav.mock.instances.find(w => w.id === "exitWheel");
        exitWheel.navItems[0].navigateFunction();

        expect(mockActivity._refreshStaff).toHaveBeenCalledTimes(1);
    });

    test("mode ring is built from MODE_PIE_MENUS, not just the 7 church modes", () => {
        piemenuKey(mockActivity);

        const modenameWheel = global.wheelnav.mock.instances.find(w => w.id === "modenameWheel");
        expect(modenameWheel).toBeDefined();

        const titles = modenameWheel.navItems.map(item => item.title);
        // Must expose all MODE_PIE_MENUS scales (e.g. pentatonic), not just church modes.
        expect(titles).toContain("minor pentatonic");
        expect(titles).toContain("dorian");
        expect(titles).not.toContain("phrygian");
        expect(titles.length).toBe(4);
    });

    test("opens clear of the palette", () => {
        const chooseKeyDiv = { style: { display: "" } };
        const movable = {
            style: { display: "", marginLeft: "24px" },
            offsetWidth: 220,
            getBoundingClientRect: () => ({ height: 70, width: 220 })
        };
        const previousDocById = global.docById;
        mockActivity.palettes = { collapsed: false, paletteWidth: 165 };
        global.docById = jest.fn(id => {
            if (id === "chooseKeyDiv") return chooseKeyDiv;
            if (id === "movable") return movable;
            if (id === "palette") {
                return {
                    style: { display: "", visibility: "", transform: "" },
                    getBoundingClientRect: () => ({ right: 128 })
                };
            }
            if (id === "toolbars") {
                return {
                    style: { display: "", visibility: "" },
                    getBoundingClientRect: () => ({ bottom: 64 })
                };
            }
            return {
                style: { display: "none" },
                getBoundingClientRect: () => ({ right: 0, bottom: 0, height: 0 })
            };
        });
        global.document.getElementById = global.docById;
        window.innerWidth = 1280;
        window.innerHeight = 720;
        global.event = { clientX: 194, clientY: 91 };

        try {
            piemenuKey(mockActivity);
        } finally {
            global.docById = previousDocById;
            global.document.getElementById = previousDocById;
            delete mockActivity.palettes;
        }

        expect(parseInt(chooseKeyDiv.style.left, 10)).toBe(173);
        expect(parseInt(chooseKeyDiv.style.top, 10)).toBe(141);
        expect(parseInt(chooseKeyDiv.style.width, 10)).toBe(350);
        expect(parseInt(chooseKeyDiv.style.height, 10)).toBe(350);
        expect(parseInt(movable.style.left, 10)).toBe(238);
        expect(parseInt(movable.style.left, 10) + 24 + 220).toBe(482);
        expect(parseInt(movable.style.top, 10)).toBe(491);
    });

    test("shrinks to the safe width on a narrow viewport", () => {
        const chooseKeyDiv = { style: { display: "" } };
        const movable = {
            style: { display: "", marginLeft: "24px" },
            offsetWidth: 280,
            getBoundingClientRect: () => ({ height: 70, width: 280 })
        };
        const previousDocById = global.docById;
        mockActivity.palettes = { collapsed: false, paletteWidth: 165 };
        global.docById = jest.fn(id => {
            if (id === "chooseKeyDiv") return chooseKeyDiv;
            if (id === "movable") return movable;
            if (id === "palette") {
                return {
                    style: { display: "", visibility: "", transform: "" },
                    getBoundingClientRect: () => ({ right: 128 })
                };
            }
            if (id === "toolbars") {
                return {
                    style: { display: "", visibility: "" },
                    getBoundingClientRect: () => ({ bottom: 64 })
                };
            }
            return {
                style: { display: "none" },
                getBoundingClientRect: () => ({ right: 0, bottom: 0, height: 0 })
            };
        });
        global.document.getElementById = global.docById;
        window.innerWidth = 500;
        window.innerHeight = 720;
        global.event = { clientX: 194, clientY: 91 };

        try {
            piemenuKey(mockActivity);
        } finally {
            global.docById = previousDocById;
            global.document.getElementById = previousDocById;
            delete mockActivity.palettes;
        }

        expect(parseInt(chooseKeyDiv.style.width, 10)).toBe(319);
        expect(parseInt(chooseKeyDiv.style.height, 10)).toBe(319);
        expect(parseInt(chooseKeyDiv.style.left, 10)).toBe(173);
        expect(parseInt(chooseKeyDiv.style.left, 10) + 319).toBe(492);
        expect(parseInt(movable.style.left, 10)).toBe(188);
        expect(parseInt(movable.style.left, 10) + 24 + 280).toBe(492);
        expect(parseInt(movable.style.top, 10)).toBe(460);
    });

    test("shrinks to the safe height on a short viewport", () => {
        const chooseKeyDiv = { style: { display: "" } };
        const movable = {
            style: { display: "" },
            getBoundingClientRect: () => ({ height: 70 })
        };
        const previousDocById = global.docById;
        mockActivity.palettes = { collapsed: false, paletteWidth: 165 };
        global.docById = jest.fn(id => {
            if (id === "chooseKeyDiv") return chooseKeyDiv;
            if (id === "movable") return movable;
            if (id === "palette") {
                return {
                    style: { display: "", visibility: "", transform: "" },
                    getBoundingClientRect: () => ({ right: 128 })
                };
            }
            if (id === "toolbars") {
                return {
                    style: { display: "", visibility: "" },
                    getBoundingClientRect: () => ({ bottom: 64 })
                };
            }
            return {
                style: { display: "none" },
                getBoundingClientRect: () => ({ right: 0, bottom: 0, height: 0 })
            };
        });
        global.document.getElementById = global.docById;
        window.innerWidth = 500;
        window.innerHeight = 350;
        global.event = { clientX: 194, clientY: 91 };

        try {
            piemenuKey(mockActivity);
        } finally {
            global.docById = previousDocById;
            global.document.getElementById = previousDocById;
            delete mockActivity.palettes;
        }

        expect(parseInt(chooseKeyDiv.style.width, 10)).toBe(200);
        expect(parseInt(chooseKeyDiv.style.height, 10)).toBe(200);
        expect(parseInt(chooseKeyDiv.style.top, 10)).toBe(72);
        expect(parseInt(movable.style.top, 10)).toBe(272);
        expect(parseInt(movable.style.top, 10) + 70).toBe(342);
    });

    test("updates an existing setkey block in place instead of creating a new one", () => {
        mockActivity.storage.KeySignatureEnv = "G,dorian,false";
        mockActivity.blocks.blockList = {
            0: { name: "setkey2", connections: [null, 1, 2], trash: false },
            1: { name: "notename", value: "C" },
            2: { name: "modename", value: "major" },
            length: 3
        };

        piemenuKey(mockActivity);

        const exitWheel = global.wheelnav.mock.instances.find(w => w.id === "exitWheel");
        expect(exitWheel).toBeDefined();

        // __exitMenu → __generateSetKeyBlocks (must take the update branch).
        exitWheel.navItems[0].navigateFunction();

        // Existing block's key/mode children are updated…
        expect(mockActivity.blocks.blockList[1].value).toBe("G");
        expect(mockActivity.blocks.blockList[2].value).toBe("dorian");
        // …and no new block is created.
        expect(mockActivity.blocks._makeNewBlockWithConnections).not.toHaveBeenCalled();
    });
});

describe("syncKeySignatureBlocks inserting a new setkey block", () => {
    // A blockList that grows like the real one, so the "last block created"
    // indexes the function relies on point at the blocks it just made.
    const makeActivity = blockList => {
        const blocks = {
            blockList,
            stackList: [],
            findStacks: jest.fn(() => {
                blocks.stackList = blockList
                    .map((b, i) => (b && b.connections[0] === null ? i : null))
                    .filter(i => i !== null);
            }),
            _makeNewBlockWithConnections: jest.fn((name, _value, connections) => {
                blockList.push({ name, connections: connections.slice() });
            }),
            adjustExpandableClampBlock: jest.fn()
        };
        return {
            blocks,
            logo: { blocks },
            KeySignatureEnv: ["G", "dorian", false],
            textMsg: jest.fn()
        };
    };

    test("does not throw when the start block is empty", () => {
        const blockList = [{ name: "start", connections: [null, null, null] }];
        const activity = makeActivity(blockList);

        expect(() => syncKeySignatureBlocks(activity)).not.toThrow();

        const setKey = blockList.findIndex(b => b.name === "setkey2");
        expect(blockList[0].connections[1]).toBe(setKey);
        expect(blockList[setKey].connections).toEqual([0, setKey + 1, setKey + 2, null]);
        expect(blockList[setKey + 1]).toMatchObject({ name: "notename", value: "G" });
        expect(blockList[setKey + 2]).toMatchObject({ name: "modename", value: "dorian" });
    });

    test("still re-parents the first block of a non-empty start block", () => {
        const blockList = [
            { name: "start", connections: [null, 1, null] },
            { name: "newnote", connections: [0, null, null] }
        ];
        const activity = makeActivity(blockList);

        syncKeySignatureBlocks(activity);

        const setKey = blockList.findIndex(b => b.name === "setkey2");
        expect(blockList[0].connections[1]).toBe(setKey);
        expect(blockList[setKey].connections[3]).toBe(1);
        expect(blockList[1].connections[0]).toBe(setKey);
    });

    test("uses the lowest-numbered start block, comparing ids as numbers", () => {
        // Filler blocks 0-8 are connected, so they are not stacks.
        const blockList = Array.from({ length: 9 }, () => ({ name: "text", connections: [0] }));
        blockList.push({ name: "start", connections: [null, 11, null] }); // 9
        blockList.push({ name: "start", connections: [null, 12, null] }); // 10
        blockList.push({ name: "newnote", connections: [9, null, null] }); // 11
        blockList.push({ name: "newnote", connections: [10, null, null] }); // 12
        const activity = makeActivity(blockList);

        syncKeySignatureBlocks(activity);

        const setKey = blockList.findIndex(b => b.name === "setkey2");
        expect(blockList[9].connections[1]).toBe(setKey);
        expect(blockList[10].connections[1]).toBe(12);
    });
});

describe("pie menu Escape-key dismissal", () => {
    let elements;

    const makeEl = () => ({
        style: { display: "", position: "", opacity: "" },
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        getBoundingClientRect: jest.fn().mockReturnValue({ x: 0, y: 0 })
    });

    beforeEach(() => {
        elements = {};
        global.docById = jest.fn(id => {
            if (!elements[id]) elements[id] = makeEl();
            return elements[id];
        });
        global.document = {
            getElementById: global.docById,
            addEventListener: jest.fn(),
            removeEventListener: jest.fn()
        };
        // Earlier suites may leave a module-level activeExitWheel behind;
        // dismiss once so each test starts from the no-exit-wheel state.
        require("../piemenus").dismissActivePieMenu();
        elements = {};
        global.document.removeEventListener.mockClear();
    });

    test("Escape hides every visible pie-menu container and detaches listeners", () => {
        const { handleEscapeKey } = require("../piemenus");
        const event = { key: "Escape", preventDefault: jest.fn(), stopPropagation: jest.fn() };

        handleEscapeKey(event);

        expect(event.preventDefault).toHaveBeenCalled();
        expect(elements["wheelDiv"].style.display).toBe("none");
        expect(elements["wheelDivptm"].style.display).toBe("none");
        expect(global.document.removeEventListener).toHaveBeenCalledWith(
            "keydown",
            handleEscapeKey,
            true
        );
    });

    test("other keys leave the menu open", () => {
        const { handleEscapeKey } = require("../piemenus");
        const event = { key: "a", preventDefault: jest.fn(), stopPropagation: jest.fn() };

        handleEscapeKey(event);

        expect(event.preventDefault).not.toHaveBeenCalled();
        expect(elements["wheelDiv"] ? elements["wheelDiv"].style.display : "").not.toBe("none");
    });

    test("Escape does nothing when no pie menu is open", () => {
        const { handleEscapeKey } = require("../piemenus");
        global.docById = jest.fn(id => {
            if (!elements[id]) {
                elements[id] = makeEl();
                elements[id].style.display = "none";
            }
            return elements[id];
        });
        global.document.getElementById = global.docById;
        const event = { key: "Escape", preventDefault: jest.fn(), stopPropagation: jest.fn() };

        handleEscapeKey(event);

        expect(event.preventDefault).not.toHaveBeenCalled();
    });

    test("showWheelDiv registers the Escape listener alongside outside-click", () => {
        jest.useFakeTimers();
        const { showWheelDiv, handleEscapeKey } = require("../piemenus");

        try {
            showWheelDiv();
            jest.advanceTimersByTime(50);

            expect(global.document.addEventListener).toHaveBeenCalledWith(
                "keydown",
                handleEscapeKey,
                true
            );
        } finally {
            jest.useRealTimers();
        }
    });
});

describe("piemenuVoices teardown on close", () => {
    let mockBlock;
    let synth;

    const openVoiceMenu = () => {
        const { piemenuVoices } = require("../piemenus");
        piemenuVoices(
            mockBlock,
            ["guitar", "piano"],
            ["guitar", "piano"],
            [0, 0],
            "guitar",
            undefined
        );
    };

    beforeEach(() => {
        // Real DOM nodes here: enableWheelScroll() reaches for wheelDiv through
        // document.getElementById, so a docById stub alone would not be seen.
        document.body.innerHTML = "";
        const byId = document.getElementById.bind(document);
        global.docById = jest.fn(id => {
            let el = byId(id);
            if (!el) {
                el = document.createElement("div");
                el.id = id;
                document.body.appendChild(el);
            }
            return el;
        });

        global.localStorage = {};
        global.platformColor.piemenuVoicesColors = ["#aa0000", "#00aa00"];
        global.getDrumName = jest.fn().mockReturnValue(null);
        global.getVoiceSynthName = jest.fn(v => v);
        global.getDrumSynthName = jest.fn(v => v);

        synth = {
            createDefaultSynth: jest.fn(),
            loadSynth: jest.fn(),
            trigger: jest.fn(),
            start: jest.fn()
        };

        mockBlock = {
            container: { x: 100, y: 100, setChildIndex: jest.fn(), children: [] },
            blocks: {
                stageClick: false,
                blockScale: 1,
                activeBlock: null,
                turtles: { _canvas: { width: 1000, height: 1000 } }
            },
            activity: {
                canvas: { offsetLeft: 0, offsetTop: 0 },
                blocksContainer: { x: 0, y: 0 },
                getStageScale: jest.fn().mockReturnValue(1),
                turtles: {
                    ithTurtle: jest.fn().mockReturnValue({ singer: { instrumentNames: [] } })
                },
                logo: { synth, errorMsg: jest.fn() }
            },
            updateCache: jest.fn(),
            text: { text: "" },
            value: "guitar"
        };
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    test("the exit button removes both wheels and clears the active block", () => {
        openVoiceMenu();
        mockBlock.blocks.activeBlock = mockBlock;

        mockBlock._exitWheel.navItems[0].navigateFunction();

        // wheelnav only detaches its window keydown listener from removeWheel(),
        // so a menu closed without this keeps answering the arrow keys.
        expect(mockBlock._voiceWheel.removeWheel).toHaveBeenCalled();
        expect(mockBlock._exitWheel.removeWheel).toHaveBeenCalled();
        expect(mockBlock.blocks.activeBlock).toBeNull();
    });

    test("closing cancels a voice preview that is still waiting on the synth", () => {
        jest.useFakeTimers();

        try {
            openVoiceMenu();

            // An instrument the turtle has not loaded defers its preview by 500ms.
            mockBlock._voiceWheel.selectedNavItemIndex = 1;
            mockBlock._voiceWheel.navItems[1].navigateFunction();

            mockBlock._exitWheel.navItems[0].navigateFunction();
            jest.advanceTimersByTime(1000);

            expect(synth.trigger).not.toHaveBeenCalled();
        } finally {
            jest.useRealTimers();
        }
    });

    test("the preview still plays while the menu is open", () => {
        jest.useFakeTimers();

        try {
            openVoiceMenu();

            mockBlock._voiceWheel.selectedNavItemIndex = 1;
            mockBlock._voiceWheel.navItems[1].navigateFunction();
            jest.advanceTimersByTime(1000);

            expect(synth.trigger).toHaveBeenCalled();
        } finally {
            jest.useRealTimers();
        }
    });

    test("selection and preview use selectedNavItemIndex directly to handle duplicate or truncated labels", () => {
        jest.useFakeTimers();

        try {
            getDrumName.mockImplementation(name =>
                name && name.startsWith("electronic") ? name : null
            );

            const { piemenuVoices } = require("../piemenus");
            piemenuVoices(
                mockBlock,
                ["electron...", "electron..."],
                ["electronic soft kick", "electronic hollow kick"],
                [0, 0],
                "electronic soft kick",
                undefined
            );

            // Test navigation and selection at index 0
            mockBlock._voiceWheel.selectedNavItemIndex = 0;
            mockBlock._voiceWheel.navItems[0].navigateFunction();

            expect(getDrumName).toHaveBeenCalledWith("electronic soft kick");
            expect(getDrumSynthName).toHaveBeenCalledWith("electronic soft kick");
            expect(synth.loadSynth).toHaveBeenCalledWith(0, "electronic soft kick");

            jest.advanceTimersByTime(1000);

            expect(synth.trigger).toHaveBeenCalledWith(
                0,
                "G4",
                1 / 4,
                "electronic soft kick",
                null,
                null,
                false
            );
            expect(mockBlock.value).toBe("electronic soft kick");
            expect(mockBlock.text.text).toBe("electron...");

            // Test navigation and selection at index 1
            mockBlock._voiceWheel.selectedNavItemIndex = 1;
            mockBlock._voiceWheel.navItems[1].navigateFunction();

            expect(getDrumName).toHaveBeenCalledWith("electronic hollow kick");
            expect(getDrumSynthName).toHaveBeenCalledWith("electronic hollow kick");
            expect(synth.loadSynth).toHaveBeenCalledWith(0, "electronic hollow kick");

            jest.advanceTimersByTime(1000);

            expect(synth.trigger).toHaveBeenCalledWith(
                0,
                "G4",
                1 / 4,
                "electronic hollow kick",
                null,
                null,
                false
            );
            expect(mockBlock.value).toBe("electronic hollow kick");
            expect(mockBlock.text.text).toBe("electron...");
        } finally {
            jest.useRealTimers();
        }
    });

    test("switching drums replaces the pending preview and closing cancels it", () => {
        jest.useFakeTimers();

        try {
            const { piemenuVoices } = require("../piemenus");
            const drums = ["electronic soft kick", "electronic hollow kick"];
            getDrumName.mockImplementation(name => (drums.includes(name) ? name : null));
            piemenuVoices(mockBlock, drums, drums, [0, 0], drums[0], undefined);

            const wheel = mockBlock._voiceWheel;
            wheel.selectedNavItemIndex = 0;
            wheel.navItems[0].navigateFunction();
            wheel.selectedNavItemIndex = 1;
            wheel.navItems[1].navigateFunction();
            jest.advanceTimersByTime(500);

            expect(mockBlock.value).toBe(drums[1]);
            expect(synth.trigger).toHaveBeenCalledTimes(1);
            expect(synth.trigger.mock.calls[0][3]).toBe(drums[1]);

            wheel.navItems[1].navigateFunction();
            mockBlock._exitWheel.navItems[0].navigateFunction();
            jest.runOnlyPendingTimers();

            expect(synth.trigger).toHaveBeenCalledTimes(1);
        } finally {
            jest.useRealTimers();
        }
    });

    test("hiding the wheel div detaches the scroll-to-rotate listener", () => {
        const { hideWheelDiv } = require("../piemenus");

        openVoiceMenu();

        const wheelDiv = document.getElementById("wheelDiv");
        const scrollHandler = wheelDiv._scrollHandler;
        expect(typeof scrollHandler).toBe("function");

        const removeEventListener = jest.spyOn(wheelDiv, "removeEventListener");
        hideWheelDiv();

        // Left attached, the handler holds the closed menu's wheel and block alive.
        expect(removeEventListener).toHaveBeenCalledWith("wheel", scrollHandler);
        expect(wheelDiv._scrollHandler).toBeNull();
    });
});

describe("piemenuBasic and temperament wheel readability and positioning", () => {
    const { piemenuBasic, getTemperamentSliceFont } = require("../piemenus");

    let mockBlock;
    let wheelDivMock;
    let toolbarsMock;
    let paletteMock;

    beforeEach(() => {
        wheelDivMock = {
            style: {
                display: "",
                opacity: "",
                position: "",
                left: "",
                top: "",
                width: "550px",
                height: "550px"
            },
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            getBoundingClientRect: jest
                .fn()
                .mockReturnValue({ x: 0, y: 0, width: 550, height: 550 })
        };
        toolbarsMock = {
            style: { display: "" },
            offsetHeight: 64,
            offsetTop: 0,
            getBoundingClientRect: jest.fn().mockReturnValue({ bottom: 64, top: 0, height: 64 })
        };
        paletteMock = {
            style: { display: "", transform: "" },
            offsetWidth: 160,
            offsetLeft: 0,
            getBoundingClientRect: jest.fn().mockReturnValue({ right: 160, left: 0, width: 160 })
        };

        global.docById = jest.fn().mockImplementation(id => {
            if (id === "wheelDiv") return wheelDivMock;
            if (id === "toolbars") return toolbarsMock;
            if (id === "palette") return paletteMock;
            return null;
        });
        global.document.getElementById = global.docById;

        mockBlock = {
            name: "temperamentname",
            value: "equal",
            text: { text: "Equal (12EDO)" },
            container: {
                x: 500,
                y: 500,
                setChildIndex: jest.fn(),
                children: []
            },
            blocks: {
                stageClick: false,
                blockScale: 1,
                turtles: {
                    _canvas: { width: 1000, height: 1000 }
                }
            },
            activity: {
                canvas: { offsetLeft: 0, offsetTop: 0 },
                blocksContainer: { x: 0, y: 0 },
                getStageScale: jest.fn().mockReturnValue(1),
                logo: { synth: new global.Synth() }
            },
            updateCache: jest.fn()
        };
    });

    test("getTemperamentSliceFont scales font proportionally for slice count and label length", () => {
        const wheelRadius = 600;
        const sliceCount = 11;

        const shortFont = getTemperamentSliceFont(wheelRadius, sliceCount, 6);
        const mediumFont = getTemperamentSliceFont(wheelRadius, sliceCount, 13);
        const longFont = getTemperamentSliceFont(wheelRadius, sliceCount, 25);

        const shortSize = parseInt(shortFont.match(/\d+/)[0], 10);
        const mediumSize = parseInt(mediumFont.match(/\d+/)[0], 10);
        const longSize = parseInt(longFont.match(/\d+/)[0], 10);

        expect(shortSize).toBe(60); // capped at maxSize
        expect(mediumSize).toBe(44); // dynamically scaled proportional to label length
        expect(longSize).toBe(37); // protected by minSize floor for readability
        expect(shortSize).toBeGreaterThan(mediumSize);
        expect(mediumSize).toBeGreaterThan(longSize);
    });

    test("piemenuBasic initializes wheels and sets proportional fonts on temperament items", () => {
        const labels = [
            "Equal (12EDO)",
            "Equal (5EDO)",
            "Equal (7EDO)",
            "Equal (17EDO)",
            "Equal (19EDO)",
            "Equal (31EDO)",
            "5-limit Just Intonation",
            "Pythagorean (3-limit JI)",
            "Meantone (1/3)",
            "Meantone (1/4)",
            "custom"
        ];
        const values = [
            "equal",
            "equal5",
            "equal7",
            "equal17",
            "equal19",
            "equal31",
            "just intonation",
            "Pythagorean",
            "1/3 comma meantone",
            "1/4 comma meantone",
            "custom"
        ];

        piemenuBasic(mockBlock, labels, values, "equal");

        expect(global.wheelnav).toHaveBeenCalled();
        expect(mockBlock._basicWheel).toBeDefined();
        expect(mockBlock._exitWheel).toBeDefined();
        expect(mockBlock._basicWheel.titleRotateAngle).toBe(0);

        // Check that navItem fonts were assigned
        for (let i = 0; i < mockBlock._basicWheel.navItems.length; i++) {
            expect(mockBlock._basicWheel.navItems[i].titleAttr.font).toMatch(
                /bold \d+px sans-serif/
            );
        }
    });

    test("piemenuBasic centers the wheel over block when in the middle of workspace", () => {
        const labels = ["Option A", "Option B"];
        const values = ["a", "b"];
        mockBlock.container.x = 500;
        mockBlock.container.y = 500;
        wheelDivMock.style.width = "500px";
        wheelDivMock.style.height = "500px";

        piemenuBasic(mockBlock, labels, values, "a");

        const left = parseInt(wheelDivMock.style.left, 10);
        const top = parseInt(wheelDivMock.style.top, 10);

        expect(left).toBeGreaterThan(200);
        expect(left).toBeLessThan(400);
        expect(top).toBeGreaterThan(200);
        expect(top).toBeLessThan(400);
    });

    test("piemenuBasic bounds the wheel inside canvas when block is near edges", () => {
        const labels = ["Option A", "Option B"];
        const values = ["a", "b"];

        // Near top-left edge
        mockBlock.container.x = 10;
        mockBlock.container.y = 10;
        piemenuBasic(mockBlock, labels, values, "a");
        expect(parseInt(wheelDivMock.style.left, 10)).toBeGreaterThanOrEqual(0);
        expect(parseInt(wheelDivMock.style.top, 10)).toBeGreaterThanOrEqual(0);

        // Near bottom-right edge
        mockBlock.container.x = 980;
        mockBlock.container.y = 980;
        piemenuBasic(mockBlock, labels, values, "a");
        const left = parseInt(wheelDivMock.style.left, 10);
        const top = parseInt(wheelDivMock.style.top, 10);
        const actualSize = parseInt(wheelDivMock.style.width, 10);
        expect(left + actualSize).toBeLessThanOrEqual(1000);
        expect(top + actualSize).toBeLessThanOrEqual(1000);
    });

    test("piemenuBasic respects DOM toolbar and palette bounds to never overlap bars", () => {
        const labels = ["Option A", "Option B"];
        const values = ["a", "b"];

        toolbarsMock.getBoundingClientRect.mockReturnValue({ bottom: 70, top: 0, height: 70 });
        paletteMock.getBoundingClientRect.mockReturnValue({ right: 180, left: 0, width: 180 });

        mockBlock.container.x = 0;
        mockBlock.container.y = 0;
        piemenuBasic(mockBlock, labels, values, "a");

        const left = parseInt(wheelDivMock.style.left, 10);
        const top = parseInt(wheelDivMock.style.top, 10);

        expect(top).toBeGreaterThanOrEqual(78); // 70px toolbar + 8px margin
        expect(left).toBeGreaterThanOrEqual(188); // 180px palette + 8px margin
    });

    test("piemenuBasic scales down to fit available space on small viewports", () => {
        const labels = ["Option A", "Option B"];
        const values = ["a", "b"];

        mockBlock.blocks.turtles._canvas = { width: 340, height: 340 };
        toolbarsMock.getBoundingClientRect.mockReturnValue({ bottom: 64, top: 0, height: 64 });
        paletteMock.style.display = "none";

        mockBlock.container.x = 50;
        mockBlock.container.y = 50;
        piemenuBasic(mockBlock, labels, values, "a");

        const top = parseInt(wheelDivMock.style.top, 10);
        const actualSize = parseInt(wheelDivMock.style.width, 10);

        expect(top).toBeGreaterThanOrEqual(72); // 64 + 8
        expect(top + actualSize).toBeLessThanOrEqual(340);
    });

    test("piemenuBasic updates block value and exits when a selection is navigated", () => {
        const labels = ["Option A", "Option B"];
        const values = ["valA", "valB"];

        piemenuBasic(mockBlock, labels, values, "valA");

        mockBlock._basicWheel.selectedNavItemIndex = 1;
        mockBlock._basicWheel.navItems[1].navigateFunction();

        expect(mockBlock.value).toBe("valB");
        expect(mockBlock.text.text).toBe("Option B");
        expect(mockBlock._basicWheel.removeWheel).toHaveBeenCalled();
    });
});

describe("pie-menu exit key listener reference regression coverage", () => {
    let mockBlock;
    let labelDivMock;
    let numberLabelMock;
    let originalDocById;
    let originalCreateElement;

    beforeEach(() => {
        labelDivMock = {
            style: { display: "", opacity: "" },
            classList: {
                _classes: new Set(),
                add: jest.fn(function (c) {
                    this._classes.add(c);
                }),
                remove: jest.fn(function (c) {
                    this._classes.delete(c);
                }),
                contains: jest.fn(function (c) {
                    return this._classes.has(c);
                })
            },
            replaceChildren: jest.fn(),
            getBoundingClientRect: jest.fn().mockReturnValue({ x: 0, y: 0 })
        };

        numberLabelMock = {
            id: "numberLabel",
            style: { display: "", opacity: "", left: "", top: "", width: "", fontSize: "" },
            focus: jest.fn(),
            addEventListener: jest.fn(),
            removeEventListener: jest.fn()
        };

        originalDocById = global.docById;
        global.docById = jest.fn(id => {
            if (id === "labelDiv") {
                return labelDivMock;
            }
            if (id === "numberLabel") {
                return numberLabelMock;
            }
            return {
                style: {
                    display: "",
                    opacity: "",
                    position: "",
                    left: "",
                    top: "",
                    width: "",
                    height: ""
                },
                getBoundingClientRect: jest.fn().mockReturnValue({
                    x: 0,
                    y: 0,
                    top: 0,
                    bottom: 0,
                    left: 0,
                    right: 0,
                    width: 0,
                    height: 0
                }),
                addEventListener: jest.fn(),
                removeEventListener: jest.fn()
            };
        });

        originalCreateElement = global.document.createElement;
        global.document.createElement = jest.fn(() => numberLabelMock);

        global.COLORS40 = Array(40).fill(["#000000", "#111111", "#222222"]);
        global.getMunsellColor = jest.fn().mockReturnValue("#123456");
        global.platformColor.numberWheelcolors = ["#333333"];
        global.platformColor.noteValueWheelcolors = ["#444444"];
        global.platformColor.subNoteValueWheelcolors = ["#555555"];
        global.platformColor.tabsWheelcolors = ["#666666"];

        mockBlock = {
            container: { x: 100, y: 100, setChildIndex: jest.fn(), children: [] },
            blocks: {
                stageClick: false,
                blockScale: 1,
                turtles: { _canvas: { width: 1000, height: 1000 } },
                findPitchOctave: jest.fn().mockReturnValue(4),
                setPitchOctave: jest.fn(),
                blockList: { "mock-id": { name: "mock-block", connections: [null] } },
                meter_block_changed: jest.fn()
            },
            activity: {
                canvas: { offsetLeft: 0, offsetTop: 0 },
                blocksContainer: { x: 0, y: 0 },
                getStageScale: jest.fn().mockReturnValue(1),
                KeySignatureEnv: ["C", "major", false],
                logo: { synth: new global.Synth(), errorMsg: jest.fn() }
            },
            connections: ["mock-id"],
            protoblock: { scale: 1 },
            updateCache: jest.fn(),
            text: { text: "" },
            value: "",
            name: "number",
            _check_meter_block: null,
            _usePieNumberC1: jest.fn().mockReturnValue(false),
            _labelChanged: jest.fn(),
            _exitKeyPressed: Block.prototype._exitKeyPressed
        };
        mockBlock._boundExitKeyPressed = mockBlock._exitKeyPressed.bind(mockBlock);
    });

    afterEach(() => {
        global.docById = originalDocById;
        global.document.createElement = originalCreateElement;
    });

    const testExitCleanup = (setupFn, triggerKey) => {
        setupFn();

        expect(labelDivMock.classList.contains("hasKeyboard")).toBe(true);

        const keypressCalls = numberLabelMock.addEventListener.mock.calls.filter(
            c => c[0] === "keypress"
        );
        expect(keypressCalls.length).toBe(1);
        const registeredHandler = keypressCalls[0][1];

        // Verify the registered handler is the stable bound handler
        expect(registeredHandler).toBe(mockBlock._boundExitKeyPressed);

        // Simulate exit key (Enter or Tab)
        const event = { key: triggerKey, preventDefault: jest.fn() };
        mockBlock._exitKeyPressed(event);

        expect(event.preventDefault).toHaveBeenCalled();
        expect(mockBlock._labelChanged).toHaveBeenCalledWith(true, false);

        // Verify that removeEventListener was called with the exact same handler reference
        const removeCalls = numberLabelMock.removeEventListener.mock.calls.filter(
            c => c[0] === "keypress"
        );
        expect(removeCalls.length).toBe(1);
        const removedHandler = removeCalls[0][1];

        expect(removedHandler).toBe(registeredHandler);
        expect(removedHandler).toBe(mockBlock._boundExitKeyPressed);
        expect(labelDivMock.classList.contains("hasKeyboard")).toBe(false);
    };

    describe("piemenuNoteValue", () => {
        test("removes the exact registered handler reference on Enter", () => {
            testExitCleanup(() => piemenuNoteValue(mockBlock, 4), "Enter");
        });

        test("removes the exact registered handler reference on Tab", () => {
            testExitCleanup(() => piemenuNoteValue(mockBlock, 4), "Tab");
        });
    });

    describe("piemenuNumber", () => {
        test("removes the exact registered handler reference on Enter", () => {
            testExitCleanup(() => piemenuNumber(mockBlock, [1, 2, 4, 8], 4), "Enter");
        });

        test("removes the exact registered handler reference on Tab", () => {
            testExitCleanup(() => piemenuNumber(mockBlock, [1, 2, 4, 8], 4), "Tab");
        });
    });

    describe("piemenuColor", () => {
        test("removes the exact registered handler reference on Enter", () => {
            testExitCleanup(() => piemenuColor(mockBlock, [0, 10, 20, 30], 0, "setcolor"), "Enter");
        });

        test("removes the exact registered handler reference on Tab", () => {
            testExitCleanup(() => piemenuColor(mockBlock, [0, 10, 20, 30], 0, "setcolor"), "Tab");
        });
    });

    describe("piemenuCustomNotes", () => {
        const noteLabels = {
            custom: {
                0: [1, "C", 4],
                1: [1.189, "D#", 4],
                2: [1.334, "F", 4],
                3: [1.498, "G", 4],
                4: [1.781, "A#", 4],
                pitchNumber: 5
            }
        };
        const customLabels = ["custom"];

        test("sets note wheel labels in descending pitch order (highest to lowest / tonic)", () => {
            piemenuCustomNotes(mockBlock, noteLabels, customLabels, "custom", "C");

            expect(mockBlock._cusNoteWheel).toBeDefined();
            expect(mockBlock._cusNoteWheel.createWheel).toHaveBeenCalledWith([
                "A#",
                "G",
                "F",
                "D#",
                "C"
            ]);
        });

        test("enables rotation by default and keeps upright title orientation", () => {
            piemenuCustomNotes(mockBlock, noteLabels, customLabels, "custom", "C");

            expect(mockBlock._cusNoteWheel.clickModeRotate).not.toBe(false);
            expect(mockBlock._cusNoteWheel.titleRotateAngle).toBe(0);
        });

        test("creates and navigates octave wheel when parent is custompitch", () => {
            mockBlock.connections = ["parent-id"];
            mockBlock.blocks.blockList["parent-id"] = { name: "custompitch" };
            mockBlock.blocks.findPitchOctave.mockReturnValue(4);

            piemenuCustomNotes(mockBlock, noteLabels, customLabels, "custom", "C");

            expect(mockBlock._octavesWheel).toBeDefined();
            expect(mockBlock._octavesWheel.createWheel).toHaveBeenCalled();
            expect(mockBlock._octavesWheel.navigateWheel).toHaveBeenCalledWith(4); // 8 - 4
        });

        test("increments octave when wrapping upward from highest pitch across boundary to tonic", () => {
            mockBlock.connections = ["parent-id"];
            mockBlock.blocks.blockList["parent-id"] = { name: "custompitch" };
            mockBlock.blocks.findPitchOctave.mockReturnValue(4);

            // Starting note: A# (index 0)
            piemenuCustomNotes(mockBlock, noteLabels, customLabels, "custom", "A#");

            // Navigate to C (index 4) - upward wrap across boundary
            const cItemIndex = 4;
            mockBlock._cusNoteWheel.navigateWheel(cItemIndex);

            expect(mockBlock.blocks.setPitchOctave).toHaveBeenCalledWith("parent-id", 5);
            expect(mockBlock._octavesWheel.navigateWheel).toHaveBeenCalledWith(3); // 8 - 5
        });

        test("decrements octave when wrapping downward from tonic across boundary to highest pitch", () => {
            mockBlock.connections = ["parent-id"];
            mockBlock.blocks.blockList["parent-id"] = { name: "custompitch" };
            mockBlock.blocks.findPitchOctave.mockReturnValue(4);

            // Starting note: C (index 4)
            piemenuCustomNotes(mockBlock, noteLabels, customLabels, "custom", "C");

            // Navigate to A# (index 0) - downward wrap across boundary
            const aSharpIndex = 0;
            mockBlock._cusNoteWheel.navigateWheel(aSharpIndex);

            expect(mockBlock.blocks.setPitchOctave).toHaveBeenCalledWith("parent-id", 3);
            expect(mockBlock._octavesWheel.navigateWheel).toHaveBeenCalledWith(5); // 8 - 3
        });

        test("keeps octave unchanged when navigating within the same octave in both directions", () => {
            mockBlock.connections = ["parent-id"];
            mockBlock.blocks.blockList["parent-id"] = { name: "custompitch" };
            mockBlock.blocks.findPitchOctave.mockReturnValue(4);

            // Starting note: C (index 4)
            piemenuCustomNotes(mockBlock, noteLabels, customLabels, "custom", "C");
            mockBlock.blocks.setPitchOctave.mockClear();

            // Navigate C4 -> D#4 -> F4 -> G4 (indices 4 -> 3 -> 2 -> 1)
            mockBlock._cusNoteWheel.navigateWheel(3); // D#
            expect(mockBlock.blocks.setPitchOctave).not.toHaveBeenCalled();
            mockBlock._cusNoteWheel.navigateWheel(2); // F
            expect(mockBlock.blocks.setPitchOctave).not.toHaveBeenCalled();
            mockBlock._cusNoteWheel.navigateWheel(1); // G
            expect(mockBlock.blocks.setPitchOctave).not.toHaveBeenCalled();

            // Reverse direction G4 -> F4 -> D#4 -> C4 (indices 1 -> 2 -> 3 -> 4)
            mockBlock._cusNoteWheel.navigateWheel(2); // F
            expect(mockBlock.blocks.setPitchOctave).not.toHaveBeenCalled();
            mockBlock._cusNoteWheel.navigateWheel(3); // D#
            expect(mockBlock.blocks.setPitchOctave).not.toHaveBeenCalled();
            mockBlock._cusNoteWheel.navigateWheel(4); // C
            expect(mockBlock.blocks.setPitchOctave).not.toHaveBeenCalled();
        });

        test("triggers pitch preview with synth and announces to screen reader", async () => {
            piemenuCustomNotes(mockBlock, noteLabels, customLabels, "custom", "C");

            mockBlock._cusNoteWheel.navigateWheel(4); // C
            await new Promise(r => setTimeout(r, 10));

            expect(mockBlock.activity.logo.synth.trigger).toHaveBeenCalled();
            expect(global.announceToScreenReader).toHaveBeenCalledWith(
                expect.stringContaining("C")
            );
        });

        test("opens safely without octave wheel and previews when connections is empty", async () => {
            mockBlock.connections = [];

            expect(() => {
                piemenuCustomNotes(mockBlock, noteLabels, customLabels, "custom", "C");
            }).not.toThrow();

            expect(mockBlock._cusNoteWheel).toBeDefined();
            expect(mockBlock._octavesWheel).toBeUndefined();
            expect(mockBlock.blocks.findPitchOctave).not.toHaveBeenCalled();

            mockBlock._cusNoteWheel.selectedNavItemIndex = 3; // D#
            await mockBlock._cusNoteWheel.navItems[3].navigateFunction();

            expect(mockBlock.value).toBe("D#");
            expect(mockBlock.blocks.findPitchOctave).not.toHaveBeenCalled();
            expect(mockBlock.activity.logo.synth.trigger).toHaveBeenCalled();
        });

        test("opens safely without octave wheel when parent block entry is missing", () => {
            mockBlock.connections = ["missing-parent"];

            expect(() => {
                piemenuCustomNotes(mockBlock, noteLabels, customLabels, "custom", "C");
            }).not.toThrow();

            expect(mockBlock._cusNoteWheel).toBeDefined();
            expect(mockBlock._octavesWheel).toBeUndefined();
        });
    });
});

describe("shared wheel safe positioning", () => {
    let wheelDivMock;
    let toolbarsMock;
    let paletteMock;
    let previousWidth;
    let previousHeight;

    const makeBlock = (x, y, canvas = { width: 1000, height: 1000 }) => ({
        container: { x, y, setChildIndex: jest.fn(), children: [] },
        blocks: {
            stageClick: false,
            blockScale: 1,
            turtles: { _canvas: canvas },
            findPitchOctave: jest.fn().mockReturnValue(4),
            setPitchOctave: jest.fn(),
            blockList: { "mock-id": { name: "mock-block", connections: [null] } }
        },
        activity: {
            canvas: { offsetLeft: 0, offsetTop: 0, width: canvas.width, height: canvas.height },
            blocksContainer: { x: 0, y: 0 },
            getStageScale: jest.fn().mockReturnValue(1),
            KeySignatureEnv: ["C", "major", false],
            logo: { synth: new global.Synth(), errorMsg: jest.fn(), blocks: { blockScale: 1 } },
            turtles: {
                ithTurtle: jest.fn().mockReturnValue({
                    singer: { instrumentNames: ["default"] }
                })
            }
        },
        connections: ["mock-id"],
        updateCache: jest.fn(),
        text: { text: "" },
        value: "",
        name: "notename",
        label: { style: {}, focus: jest.fn() },
        protoblock: { scale: 1 },
        _exitKeyPressed: jest.fn(),
        _labelChanged: jest.fn(),
        _usePieNumberC1: jest.fn().mockReturnValue(true)
    });

    beforeEach(() => {
        previousWidth = window.innerWidth;
        previousHeight = window.innerHeight;
        window.innerWidth = 1400;
        window.innerHeight = 900;

        wheelDivMock = {
            style: {
                display: "",
                opacity: "",
                position: "",
                left: "",
                top: "",
                width: "",
                height: ""
            },
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            getBoundingClientRect: jest.fn().mockReturnValue({ x: 0, y: 0, width: 0, height: 0 })
        };
        toolbarsMock = {
            style: { display: "", visibility: "" },
            offsetHeight: 64,
            offsetTop: 0,
            getBoundingClientRect: jest.fn().mockReturnValue({ bottom: 70, top: 0, height: 70 })
        };
        paletteMock = {
            style: { display: "", visibility: "", transform: "" },
            offsetWidth: 160,
            offsetLeft: 0,
            getBoundingClientRect: jest.fn().mockReturnValue({ right: 180, left: 0, width: 180 })
        };

        global.docById = jest.fn(id => {
            if (id === "wheelDiv") return wheelDivMock;
            if (id === "toolbars") return toolbarsMock;
            if (id === "palette") return paletteMock;
            return {
                style: {},
                addEventListener: jest.fn(),
                removeEventListener: jest.fn(),
                replaceChildren: jest.fn(),
                focus: jest.fn(),
                classList: { add: jest.fn(), remove: jest.fn(), contains: jest.fn() }
            };
        });
        global.document.getElementById = global.docById;
    });

    afterEach(() => {
        window.innerWidth = previousWidth;
        window.innerHeight = previousHeight;
    });

    const placedBox = () => {
        const left = parseInt(wheelDivMock.style.left, 10);
        const top = parseInt(wheelDivMock.style.top, 10);
        const size = parseInt(wheelDivMock.style.width, 10);
        return { left, top, size };
    };

    const expectInsideSafeRect = block => {
        const bounds = getWheelSafeBounds(block);
        const { left, top, size } = placedBox();
        expect(left).toBeGreaterThanOrEqual(bounds.safeLeft);
        expect(top).toBeGreaterThanOrEqual(bounds.safeTop);
        expect(left + size).toBeLessThanOrEqual(bounds.rightBound - 8);
        expect(top + size).toBeLessThanOrEqual(bounds.bottomBound - 8);
    };

    test("getWheelSafeBounds clears the toolbar and palette", () => {
        const bounds = getWheelSafeBounds(makeBlock(0, 0));
        expect(bounds.safeTop).toBe(78);
        expect(bounds.safeLeft).toBe(188);
    });

    test("getWheelSafeBounds ignores a collapsed palette", () => {
        paletteMock.style.transform = "translateX(-100%)";
        const bounds = getWheelSafeBounds(makeBlock(0, 0));
        expect(bounds.safeLeft).toBe(8);
    });

    test("getWheelSafeBounds uses the tighter of viewport and canvas", () => {
        window.innerWidth = 1600;
        window.innerHeight = 1200;
        const bounds = getWheelSafeBounds(makeBlock(0, 0, { width: 800, height: 700 }));
        expect(bounds.rightBound).toBe(800);
        expect(bounds.bottomBound).toBe(700);
    });

    test("getWheelSafeBounds handles DOM fallback measurements and activity properties", () => {
        // Toolbar with 0 bottom from getBoundingClientRect falls back to offsetTop + offsetHeight
        toolbarsMock.getBoundingClientRect = jest.fn().mockReturnValue({ bottom: 0 });
        toolbarsMock.offsetTop = 10;
        toolbarsMock.offsetHeight = 50;

        // Palette with 0 right from getBoundingClientRect falls back to offsetLeft + offsetWidth
        paletteMock.getBoundingClientRect = jest.fn().mockReturnValue({ right: 0 });
        paletteMock.offsetLeft = 5;
        paletteMock.offsetWidth = 120;

        const block = makeBlock(0, 0);
        block.activity.toolbarHeight = 65;
        block.activity.palettes = { collapsed: false, paletteWidth: 150 };
        block.activity.canvas = { offsetLeft: 160, offsetTop: 70, width: 900, height: 800 };
        delete block.blocks.turtles._canvas;

        const bounds = getWheelSafeBounds(block);
        expect(bounds.safeTop).toBe(70 + 8);
        expect(bounds.safeLeft).toBe(160 + 8);
        expect(bounds.rightBound).toBe(160 + 900);
        expect(bounds.bottomBound).toBe(70 + 800);
    });

    test("getWheelSafeBounds handles null block and fallback dimensions", () => {
        const bounds = getWheelSafeBounds(null);
        expect(bounds.safeTop).toBe(78);
        expect(bounds.safeLeft).toBe(188);
        expect(bounds.rightBound).toBe(1200);
        expect(bounds.bottomBound).toBe(900);
    });

    test("positionWheelDiv handles missing wheelDiv gracefully", () => {
        global.docById = jest.fn().mockReturnValue(null);
        global.document.getElementById = global.docById;
        const placed = positionWheelDiv(null, 400, 300, 200);
        expect(placed.left).toBe(300);
        expect(placed.top).toBe(200);
    });

    test("positionWheelDiv places at caller desired position when inside safe bounds (normal placement)", () => {
        const block = makeBlock(500, 500);
        const placed = positionWheelDiv(block, 400, 300, 200);
        expect(placed.size).toBe(400);
        expect(parseInt(wheelDivMock.style.width, 10)).toBe(400);
        expect(placed.left).toBe(300);
        expect(placed.top).toBe(200);
        expect(wheelDivMock.style.left).toBe("300px");
        expect(wheelDivMock.style.top).toBe("200px");
    });

    test("positionWheelDiv clamps desired position near left boundary", () => {
        const block = makeBlock(0, 500);
        const placed = positionWheelDiv(block, 400, 50, 300);
        expect(placed.left).toBe(188);
        expect(placed.top).toBe(300);
        expect(parseInt(wheelDivMock.style.left, 10)).toBe(188);
    });

    test("positionWheelDiv clamps desired position near right boundary", () => {
        const block = makeBlock(950, 500);
        const bounds = getWheelSafeBounds(block);
        const placed = positionWheelDiv(block, 400, 950, 300);
        expect(placed.left).toBe(bounds.rightBound - 400 - 8);
        expect(placed.top).toBe(300);
        expect(parseInt(wheelDivMock.style.left, 10)).toBe(bounds.rightBound - 400 - 8);
    });

    test("positionWheelDiv clamps desired position near top boundary", () => {
        const block = makeBlock(500, 0);
        const placed = positionWheelDiv(block, 400, 300, 10);
        expect(placed.left).toBe(300);
        expect(placed.top).toBe(78);
        expect(parseInt(wheelDivMock.style.top, 10)).toBe(78);
    });

    test("positionWheelDiv clamps desired position near bottom boundary", () => {
        const block = makeBlock(500, 950);
        const bounds = getWheelSafeBounds(block);
        const placed = positionWheelDiv(block, 400, 300, 950);
        expect(placed.left).toBe(300);
        expect(placed.top).toBe(bounds.bottomBound - 400 - 8);
        expect(parseInt(wheelDivMock.style.top, 10)).toBe(bounds.bottomBound - 400 - 8);
    });

    test("positionWheelDiv clamps all 4 corner and extreme out-of-bounds positions", () => {
        const block = makeBlock(500, 500);
        const bounds = getWheelSafeBounds(block);
        const maxLeft = bounds.rightBound - 400 - 8;
        const maxTop = bounds.bottomBound - 400 - 8;

        // Top-Left corner / negative position
        const tl = positionWheelDiv(block, 400, -100, -100);
        expect(tl.left).toBe(bounds.safeLeft);
        expect(tl.top).toBe(bounds.safeTop);

        // Top-Right corner
        const tr = positionWheelDiv(block, 400, 2000, -100);
        expect(tr.left).toBe(maxLeft);
        expect(tr.top).toBe(bounds.safeTop);

        // Bottom-Left corner
        const bl = positionWheelDiv(block, 400, -100, 2000);
        expect(bl.left).toBe(bounds.safeLeft);
        expect(bl.top).toBe(maxTop);

        // Bottom-Right corner
        const br = positionWheelDiv(block, 400, 2000, 2000);
        expect(br.left).toBe(maxLeft);
        expect(br.top).toBe(maxTop);
    });

    test("the instrument wheel fits below the toolbar on a short landscape screen", () => {
        window.innerWidth = 844;
        window.innerHeight = 390;
        toolbarsMock.getBoundingClientRect.mockReturnValue({ bottom: 64 });
        const block = makeBlock(630, 150);
        block.name = "voice";
        piemenuVoices(block, ["piano", "guitar"], ["piano", "guitar"], [0, 1], "guitar", 0);

        expect(wheelDivMock.style.width).toBe("310px");
        expect(wheelDivMock.style.height).toBe("310px");
        expectInsideSafeRect(block);
    });

    test("an open instrument wheel fits beside the palette and regains its size on resize", () => {
        const block = makeBlock(400, 300);
        block.name = "voice";
        piemenuVoices(block, ["piano", "guitar"], ["piano", "guitar"], [0, 1], "guitar", 0);
        const original = placedBox();
        expect(original.size).toBe(400);

        window.innerWidth = 390;
        handleWheelResize();
        expect(wheelDivMock.style.width).toBe("194px");
        expect(wheelDivMock.style.height).toBe("194px");
        expectInsideSafeRect(block);

        window.innerWidth = 1400;
        handleWheelResize();
        expect(placedBox()).toEqual(original);
    });

    test("the wheel uses the viewport only on the axis exhausted by the palette or toolbar", () => {
        const block = makeBlock(400, 300);
        window.innerWidth = 192;
        window.innerHeight = 320;
        expect(positionWheelDiv(block, 400, 400, 0)).toMatchObject({
            size: 176,
            left: 8,
            top: 78
        });

        window.innerWidth = 480;
        window.innerHeight = 144;
        toolbarsMock.getBoundingClientRect.mockReturnValue({ bottom: 128 });
        handleWheelResize();
        expect(placedBox()).toEqual({ size: 128, left: 344, top: 8 });

        window.innerHeight = 480;
        handleWheelResize();
        expectInsideSafeRect(block);
        expect(placedBox().size).toBe(284);
    });

    test("an invalid canvas width still respects the available viewport and toolbar", () => {
        window.innerWidth = 390;
        const block = makeBlock(400, 300);
        const bounds = getWheelSafeBounds(block);
        bounds.rightBound = NaN;
        expect(positionWheelDiv(block, 400, 400, 0, bounds)).toMatchObject({
            size: 194,
            left: 188,
            top: 78
        });
    });

    test("positionWheelDiv uses the width setWheelSize applied on a narrower screen", () => {
        window.innerWidth = 800;
        const block = makeBlock(900, 900);
        const placed = positionWheelDiv(block, 400, 900, 900);
        expect(placed.size).toBe(350);
        expect(parseInt(wheelDivMock.style.width, 10)).toBe(350);
        const bounds = getWheelSafeBounds(block);
        expect(placed.left).toBeLessThanOrEqual(bounds.rightBound - 350 - 8);
        expect(placed.top).toBeLessThanOrEqual(bounds.bottomBound - 350 - 8);
    });

    test("unrelated pie menus preserve their preferred anchor positions", () => {
        const block = makeBlock(400, 300);

        // piemenuPitches
        piemenuPitches(
            block,
            ["C", "D", "E", "F", "G", "A", "B"],
            ["C", "D", "E", "F", "G", "A", "B"],
            ["♯", "♭"],
            "C",
            ""
        );
        expect(parseInt(wheelDivMock.style.left, 10)).toBe(400 + 28 - 200);
        expect(parseInt(wheelDivMock.style.top, 10)).toBe(300 + 6 - 200);

        // piemenuAccidentals
        block.name = "accidentalname";
        piemenuAccidentals(
            block,
            ["double sharp 𝄪", "sharp ♯", "natural ♮", "flat ♭", "double flat 𝄫"],
            ["ds", "s", "n", "f", "df"],
            "n"
        );
        expect(parseInt(wheelDivMock.style.left, 10)).toBe(400 + 28 - 200);
        expect(parseInt(wheelDivMock.style.top, 10)).toBe(300 + 6 - 200);

        // piemenuChords
        global.CHORDNAMES = ["major", "minor"];
        block.name = "chordname";
        piemenuChords(block, "major");
        expect(parseInt(wheelDivMock.style.left, 10)).toBe(400 + 28 - 200);
        expect(parseInt(wheelDivMock.style.top, 10)).toBe(300 + 6 - 200);
        expect(block._chordWheel.navItems[0].titleAttr.font).toBe("32 32px sans-serif");
    });

    test("pie menus clamp safely away from toolbar and palette when block is in top-left corner", () => {
        const cornerBlock = makeBlock(0, 0);

        // piemenuPitches
        piemenuPitches(
            cornerBlock,
            ["C", "D", "E", "F", "G", "A", "B"],
            ["C", "D", "E", "F", "G", "A", "B"],
            ["♯", "♭"],
            "C",
            ""
        );
        expect(parseInt(wheelDivMock.style.left, 10)).toBeGreaterThanOrEqual(188);
        expect(parseInt(wheelDivMock.style.top, 10)).toBeGreaterThanOrEqual(78);

        // piemenuAccidentals
        cornerBlock.name = "accidentalname";
        piemenuAccidentals(
            cornerBlock,
            ["double sharp 𝄪", "sharp ♯", "natural ♮", "flat ♭", "double flat 𝄫"],
            ["ds", "s", "n", "f", "df"],
            "n"
        );
        expect(parseInt(wheelDivMock.style.left, 10)).toBeGreaterThanOrEqual(188);
        expect(parseInt(wheelDivMock.style.top, 10)).toBeGreaterThanOrEqual(78);

        // piemenuNumber
        cornerBlock.name = "number";
        cornerBlock.label = { style: {} };
        cornerBlock.protoblock = { scale: 1 };
        piemenuNumber(cornerBlock, [1, 2, 3, 4], 1);
        expect(parseInt(wheelDivMock.style.left, 10)).toBeGreaterThanOrEqual(188);
        expect(parseInt(wheelDivMock.style.top, 10)).toBeGreaterThanOrEqual(78);
    });

    test("piemenuNoteValue positions above block when space permits and flips below when near top toolbar", () => {
        // Space above block
        const midBlock = makeBlock(400, 500);
        piemenuNoteValue(midBlock, "1");
        expect(parseInt(wheelDivMock.style.top, 10)).toBe(500 + 6 - 300); // 206
        expectInsideSafeRect(midBlock);

        // Near top toolbar: flips below block and is clamped to safeTop
        const topBlock = makeBlock(400, 20);
        piemenuNoteValue(topBlock, "1");
        expect(parseInt(wheelDivMock.style.top, 10)).toBe(78);
        expectInsideSafeRect(topBlock);

        // Near bottom-right edge
        const brBlock = makeBlock(950, 950);
        piemenuNoteValue(brBlock, "1");
        expectInsideSafeRect(brBlock);
    });

    test("piemenuNumber positions above block or below when near top and handles sound preview triggers", () => {
        const midBlock = makeBlock(400, 500);
        midBlock.name = "number";
        midBlock._usePieNumberC1 = jest.fn().mockReturnValue(true);
        midBlock.blocks.blockList["pitch-parent"] = { name: "pitchnumber" };
        midBlock.connections = ["pitch-parent"];

        piemenuNumber(midBlock, [1, 2, 3, 4], 1);
        expect(parseInt(wheelDivMock.style.top, 10)).toBe(500 + 6 - 300);
        expectInsideSafeRect(midBlock);

        // Trigger pitch number preview navigation
        midBlock._numberWheel.navItems[0].navigateFunction();

        // Hertz block preview trigger
        midBlock.blocks.blockList["hertz-parent"] = { name: "hertz" };
        midBlock.connections = ["hertz-parent"];
        piemenuNumber(midBlock, [100, 200, 440], 440);
        midBlock._numberWheel.navItems[0].navigateFunction();
        expectInsideSafeRect(midBlock);

        // Near top toolbar
        const topBlock = makeBlock(400, 10);
        topBlock.name = "number";
        piemenuNumber(topBlock, [1, 2, 3], 2);
        expect(parseInt(wheelDivMock.style.top, 10)).toBeGreaterThanOrEqual(78);
        expectInsideSafeRect(topBlock);
    });

    test("piemenuColor positions above block or flips below near top toolbar and bounds safely", () => {
        const midBlock = makeBlock(400, 500);
        midBlock.name = "color";
        piemenuColor(midBlock, [0, 10, 20], 0, "color");
        expect(parseInt(wheelDivMock.style.top, 10)).toBe(500 + 6 - 300);
        expectInsideSafeRect(midBlock);

        const topBlock = makeBlock(400, 10);
        topBlock.name = "color";
        piemenuColor(topBlock, [0, 10, 20], 0, "color");
        expect(parseInt(wheelDivMock.style.top, 10)).toBeGreaterThanOrEqual(78);
        expectInsideSafeRect(topBlock);

        const brBlock = makeBlock(950, 950);
        brBlock.name = "color";
        piemenuColor(brBlock, [0, 10, 20], 0, "color");
        expectInsideSafeRect(brBlock);
    });

    test("piemenuCustomNotes clamps safely across workspace edges", () => {
        const noteLabels = {
            C: { pitchNumber: 1 },
            D: { pitchNumber: 2 },
            E: { pitchNumber: 3 },
            custom1: { pitchNumber: 1 },
            custom2: { pitchNumber: 2 }
        };

        const midBlock = makeBlock(400, 400);
        piemenuCustomNotes(midBlock, noteLabels, ["custom1", "custom2"], "custom1", "C");
        expectInsideSafeRect(midBlock);

        const cornerBlock = makeBlock(0, 0);
        piemenuCustomNotes(cornerBlock, noteLabels, ["custom1", "custom2"], "custom1", "C");
        expectInsideSafeRect(cornerBlock);

        const brBlock = makeBlock(950, 950);
        piemenuCustomNotes(brBlock, noteLabels, ["custom1", "custom2"], "custom1", "C");
        expectInsideSafeRect(brBlock);
    });

    test("piemenuBoolean, piemenuVoices, and non-temperament piemenuBasic clamp safely", () => {
        // piemenuBoolean
        const boolBlock = makeBlock(0, 0);
        boolBlock.name = "boolean";
        piemenuBoolean(boolBlock, ["true", "false"], [true, false], true);
        expectInsideSafeRect(boolBlock);

        const boolBrBlock = makeBlock(950, 950);
        boolBrBlock.name = "boolean";
        piemenuBoolean(boolBrBlock, ["true", "false"], [true, false], true);
        expectInsideSafeRect(boolBrBlock);

        // piemenuVoices
        const voiceBlock = makeBlock(0, 0);
        voiceBlock.name = "voice";
        piemenuVoices(voiceBlock, ["piano", "guitar"], ["piano", "guitar"], [], "piano", 0);
        expectInsideSafeRect(voiceBlock);

        const voiceBrBlock = makeBlock(950, 950);
        voiceBrBlock.name = "voice";
        piemenuVoices(voiceBrBlock, ["piano", "guitar"], ["piano", "guitar"], [], "piano", 0);
        expectInsideSafeRect(voiceBrBlock);

        // Non-temperament piemenuBasic (generic 2-option menu: 300px centered)
        const basicBlock = makeBlock(400, 400);
        basicBlock.name = "wrapmode";
        piemenuBasic(basicBlock, ["on", "off"], ["on", "off"], "on");
        expect(parseInt(wheelDivMock.style.width, 10)).toBe(300);
        expect(parseInt(wheelDivMock.style.left, 10)).toBe(400 + 28 - 150);
        expect(parseInt(wheelDivMock.style.top, 10)).toBe(400 + 6 - 150);
        expectInsideSafeRect(basicBlock);

        const basicCornerBlock = makeBlock(0, 0);
        basicCornerBlock.name = "wrapmode";
        piemenuBasic(basicCornerBlock, ["on", "off"], ["on", "off"], "on");
        expectInsideSafeRect(basicCornerBlock);

        const basicBrBlock = makeBlock(950, 950);
        basicBrBlock.name = "wrapmode";
        piemenuBasic(basicBrBlock, ["on", "off"], ["on", "off"], "on");
        expectInsideSafeRect(basicBrBlock);

        // Grid menu: retains 400px size, centered anchor, and bold proportional slice font
        const gridBlock = makeBlock(500, 500);
        gridBlock.name = "grid";
        const gridLabels = [
            "none",
            "Cartesian",
            "Cartesian/Polar",
            "polar",
            "treble",
            "grand staff"
        ];
        piemenuBasic(gridBlock, gridLabels, [0, 1, 2, 3, 4, 5], 0);
        expect(parseInt(wheelDivMock.style.width, 10)).toBe(400);
        expect(parseInt(wheelDivMock.style.left, 10)).toBe(500 + 28 - 200);
        expect(parseInt(wheelDivMock.style.top, 10)).toBe(500 + 6 - 200);
        expect(gridBlock._basicWheel.navItems[0].titleAttr.font).toMatch(/bold \d+px sans-serif/);
        expectInsideSafeRect(gridBlock);

        // Grid near top-left toolbar/palette
        const gridCorner = makeBlock(0, 0);
        gridCorner.name = "grid";
        piemenuBasic(gridCorner, gridLabels, [0, 1, 2, 3, 4, 5], 0);
        expect(parseInt(wheelDivMock.style.left, 10)).toBeGreaterThanOrEqual(188);
        expect(parseInt(wheelDivMock.style.top, 10)).toBeGreaterThanOrEqual(78);
        expectInsideSafeRect(gridCorner);

        // Pitch Converter (outputtools): retains 400px size, centered anchor, and bold proportional slice font
        const converterBlock = makeBlock(500, 500);
        converterBlock.name = "outputtools";
        const converterLabels = [
            "pitch number",
            "pitch in hertz",
            "alphabet",
            "letter class",
            "solfege class",
            "staff y",
            "solfege syllable",
            "pitch class",
            "scalar class",
            "scale degree",
            "nth degree",
            "pitch to shade",
            "pitch to color"
        ];
        piemenuBasic(converterBlock, converterLabels, converterLabels, "letter class");
        expect(parseInt(wheelDivMock.style.width, 10)).toBe(400);
        expect(parseInt(wheelDivMock.style.left, 10)).toBe(500 + 28 - 200);
        expect(parseInt(wheelDivMock.style.top, 10)).toBe(500 + 6 - 200);
        expect(converterBlock._basicWheel.navItems[0].titleAttr.font).toMatch(
            /bold \d+px sans-serif/
        );
        expectInsideSafeRect(converterBlock);

        // Pitch Converter near top-left toolbar/palette
        const converterCorner = makeBlock(0, 0);
        converterCorner.name = "outputtools";
        piemenuBasic(converterCorner, converterLabels, converterLabels, "letter class");
        expect(parseInt(wheelDivMock.style.left, 10)).toBeGreaterThanOrEqual(188);
        expect(parseInt(wheelDivMock.style.top, 10)).toBeGreaterThanOrEqual(78);
        expectInsideSafeRect(converterCorner);
    });

    test("piemenuIntervals and piemenuModes clamp safely across workspace boundaries", () => {
        // piemenuIntervals
        const intervalBlock = makeBlock(0, 0);
        intervalBlock.name = "interval";
        piemenuIntervals(intervalBlock, "perfect 1");
        expectInsideSafeRect(intervalBlock);

        const intervalBr = makeBlock(950, 950);
        intervalBr.name = "interval";
        piemenuIntervals(intervalBr, "perfect 1");
        expectInsideSafeRect(intervalBr);

        // piemenuModes
        const modeBlock = makeBlock(0, 0);
        modeBlock.name = "mode";
        piemenuModes(modeBlock, "major");
        expectInsideSafeRect(modeBlock);

        const modeBr = makeBlock(950, 950);
        modeBr.name = "mode";
        piemenuModes(modeBr, "major");
        expectInsideSafeRect(modeBr);
    });

    test("piemenuDissectNumber clamps safely when button is near boundaries or in normal space", () => {
        const makeWidget = (btnLeft, btnTop) => ({
            _dissectNumber: {
                value: 2,
                getBoundingClientRect: jest.fn().mockReturnValue({
                    left: btnLeft,
                    top: btnTop,
                    height: 30,
                    width: 60
                })
            },
            activity: {
                beginnerMode: false,
                canvas: { offsetLeft: 0, offsetTop: 0, width: 1000, height: 1000 },
                logo: {
                    blocks: { blockScale: 1, turtles: { _canvas: { width: 1000, height: 1000 } } }
                }
            }
        });

        // Normal placement
        const normalWidget = makeWidget(700, 500);
        piemenuDissectNumber(normalWidget);
        expect(parseInt(wheelDivMock.style.left, 10)).toBe(700 - 28 - 300 - 10);
        expect(parseInt(wheelDivMock.style.top, 10)).toBe(500 - 6 + 15 - 150);

        // Near top-left corner
        const cornerWidget = makeWidget(50, 50);
        piemenuDissectNumber(cornerWidget);
        expect(parseInt(wheelDivMock.style.left, 10)).toBeGreaterThanOrEqual(188);
        expect(parseInt(wheelDivMock.style.top, 10)).toBeGreaterThanOrEqual(78);

        // Near bottom-right edge
        const brWidget = makeWidget(990, 990);
        piemenuDissectNumber(brWidget);
        expect(parseInt(wheelDivMock.style.left, 10) + 300).toBeLessThanOrEqual(1000 - 8);
        expect(parseInt(wheelDivMock.style.top, 10) + 300).toBeLessThanOrEqual(1000 - 8);
    });

    test("open pie menu keeps position if it still fits after resize, and repositions inside safe bounds when viewport shrinks", () => {
        // 1. Menu that still fits after minor resize retains its exact preferred position
        const block = makeBlock(400, 400);
        block.name = "wrapmode";
        piemenuBasic(block, ["on", "off"], ["on", "off"], "on");
        const initialLeft = parseInt(wheelDivMock.style.left, 10);
        const initialTop = parseInt(wheelDivMock.style.top, 10);
        expect(initialLeft).toBe(400 + 28 - 150);
        expect(initialTop).toBe(400 + 6 - 150);

        // Resize window slightly where it still fits
        window.innerWidth = 1300;
        window.innerHeight = 950;
        handleWheelResize();
        expect(parseInt(wheelDivMock.style.left, 10)).toBe(initialLeft);
        expect(parseInt(wheelDivMock.style.top, 10)).toBe(initialTop);

        // 2. Open pie menu that no longer fits after viewport shrink is repositioned inside safe bounds
        const edgeBlock = makeBlock(700, 700);
        edgeBlock.name = "grid";
        piemenuBasic(edgeBlock, ["none", "Cartesian", "polar", "treble"], [0, 1, 2, 3], 0);
        expect(parseInt(wheelDivMock.style.width, 10)).toBe(400);

        // Shrink viewport to 600x600 (canvas width/height 600)
        window.innerWidth = 600;
        window.innerHeight = 600;
        edgeBlock.blocks.turtles._canvas.width = 600;
        edgeBlock.blocks.turtles._canvas.height = 600;
        handleWheelResize();

        const currentWidth = parseInt(wheelDivMock.style.width, 10);
        const currentLeft = parseInt(wheelDivMock.style.left, 10);
        const currentTop = parseInt(wheelDivMock.style.top, 10);
        const bounds = getWheelSafeBounds(edgeBlock);

        expect(currentLeft + currentWidth + 8).toBeLessThanOrEqual(bounds.rightBound);
        expect(currentTop + currentWidth + 8).toBeLessThanOrEqual(bounds.bottomBound);
        expect(currentLeft).toBeGreaterThanOrEqual(bounds.safeLeft);
        expect(currentTop).toBeGreaterThanOrEqual(bounds.safeTop);

        // 3. Near top-left toolbar/palette after resize
        const cornerBlock = makeBlock(0, 0);
        cornerBlock.name = "outputtools";
        const converterLabels = ["a", "b", "c", "d", "e", "f"];
        piemenuBasic(cornerBlock, converterLabels, converterLabels, "a");
        handleWheelResize();
        expect(parseInt(wheelDivMock.style.left, 10)).toBeGreaterThanOrEqual(188);
        expect(parseInt(wheelDivMock.style.top, 10)).toBeGreaterThanOrEqual(78);
    });

    test("debouncedSetWheelSize triggers debounced resize handling and falls back cleanly when hidden", () => {
        jest.useFakeTimers();

        const block = makeBlock(750, 750);
        block.name = "grid";
        piemenuBasic(block, ["none", "Cartesian", "polar", "treble"], [0, 1, 2, 3], 0);

        window.innerWidth = 500;
        window.innerHeight = 500;
        block.blocks.turtles._canvas.width = 500;
        block.blocks.turtles._canvas.height = 500;

        debouncedSetWheelSize();
        jest.advanceTimersByTime(150);

        const currentLeft = parseInt(wheelDivMock.style.left, 10);
        const currentTop = parseInt(wheelDivMock.style.top, 10);
        const currentWidth = parseInt(wheelDivMock.style.width, 10);
        const bounds = getWheelSafeBounds(block);

        expect(currentLeft + currentWidth + 8).toBeLessThanOrEqual(bounds.rightBound);
        expect(currentTop + currentWidth + 8).toBeLessThanOrEqual(bounds.bottomBound);

        // Hide wheel and verify resize does not throw, does not reposition, and keeps display hidden
        wheelDivMock.style.display = "none";
        const hiddenLeft = wheelDivMock.style.left;
        const hiddenTop = wheelDivMock.style.top;

        expect(() => {
            debouncedSetWheelSize();
            jest.advanceTimersByTime(150);
        }).not.toThrow();

        expect(wheelDivMock.style.display).toBe("none");
        expect(wheelDivMock.style.left).toBe(hiddenLeft);
        expect(wheelDivMock.style.top).toBe(hiddenTop);

        jest.useRealTimers();
    });
});

describe("pie menus when localStorage access is denied", () => {
    const denyStorage = () => {
        Object.defineProperty(global, "localStorage", {
            configurable: true,
            get() {
                throw new DOMException("Access is denied", "SecurityError");
            }
        });
    };

    let originalDocById;
    let originalGetDrumName;
    let originalGetVoiceSynthName;
    let originalGetDrumSynthName;
    let originalPiemenuVoicesColors;
    let originalLocalStorage;

    beforeEach(() => {
        originalDocById = global.docById;
        originalGetDrumName = global.getDrumName;
        originalGetVoiceSynthName = global.getVoiceSynthName;
        originalGetDrumSynthName = global.getDrumSynthName;
        originalPiemenuVoicesColors = global.platformColor.piemenuVoicesColors;
        originalLocalStorage = Object.getOwnPropertyDescriptor(global, "localStorage");
        document.body.innerHTML = "";
        const byId = document.getElementById.bind(document);
        global.docById = jest.fn(id => {
            let el = byId(id);
            if (!el) {
                el = document.createElement("div");
                el.id = id;
                document.body.appendChild(el);
            }
            return el;
        });
        global.platformColor.piemenuVoicesColors = ["#aa0000", "#00aa00"];
        global.getDrumName = jest.fn().mockReturnValue(null);
        global.getVoiceSynthName = jest.fn(v => v);
        global.getDrumSynthName = jest.fn(v => v);
        global.wheelnav.mockClear();
    });

    afterEach(() => {
        if (originalLocalStorage) {
            Object.defineProperty(global, "localStorage", originalLocalStorage);
        } else {
            delete global.localStorage;
        }
        global.docById = originalDocById;
        global.getDrumName = originalGetDrumName;
        global.getVoiceSynthName = originalGetVoiceSynthName;
        global.getDrumSynthName = originalGetDrumSynthName;
        global.platformColor.piemenuVoicesColors = originalPiemenuVoicesColors;
        document.body.innerHTML = "";
    });

    test("piemenuVoices still opens at the default size", () => {
        const mockBlock = {
            container: { x: 100, y: 100, setChildIndex: jest.fn(), children: [] },
            blocks: {
                stageClick: false,
                blockScale: 1,
                activeBlock: null,
                turtles: { _canvas: { width: 1000, height: 1000 } }
            },
            activity: {
                canvas: { offsetLeft: 0, offsetTop: 0 },
                blocksContainer: { x: 0, y: 0 },
                getStageScale: jest.fn().mockReturnValue(1),
                turtles: {
                    ithTurtle: jest.fn().mockReturnValue({ singer: { instrumentNames: [] } })
                },
                logo: {
                    synth: {
                        createDefaultSynth: jest.fn(),
                        loadSynth: jest.fn(),
                        trigger: jest.fn(),
                        start: jest.fn()
                    },
                    errorMsg: jest.fn()
                }
            },
            updateCache: jest.fn(),
            text: { text: "" },
            value: "guitar"
        };

        denyStorage();

        expect(() =>
            piemenuVoices(mockBlock, ["guitar", "piano"], ["guitar", "piano"], [0, 0], "guitar")
        ).not.toThrow();
        expect(global.wheelnav).toHaveBeenCalledWith("wheelDiv", null, 800, 800);
    });

    test("piemenuIntervals still opens at the default size", () => {
        const mockBlock = {
            blocks: {
                stageClick: false,
                blockScale: 1,
                turtles: { _canvas: { width: 800, height: 600 } }
            },
            container: { x: 10, y: 10, setChildIndex: jest.fn(), children: [] },
            activity: {
                canvas: { offsetLeft: 0, offsetTop: 0 },
                blocksContainer: { x: 0, y: 0 },
                getStageScale: () => 1,
                turtles: { ithTurtle: () => ({ singer: { instrumentNames: ["sine"] } }) },
                logo: {
                    synth: {
                        createDefaultSynth: jest.fn(),
                        loadSynth: jest.fn(),
                        setMasterVolume: jest.fn(),
                        trigger: jest.fn()
                    }
                }
            },
            text: { text: "" },
            updateCache: jest.fn()
        };

        denyStorage();

        expect(() => piemenuIntervals(mockBlock, "perfect 4")).not.toThrow();
        expect(global.wheelnav).toHaveBeenCalledWith("wheelDiv", null, 800, 800);
    });
});

describe("piemenuCustomNotes preview sound and frequency resolution", () => {
    let mockBlock;
    let synth;
    let mockVoice;

    beforeEach(() => {
        document.body.innerHTML = "";
        const byId = document.getElementById.bind(document);
        global.docById = jest.fn(id => {
            let el = byId(id);
            if (!el) {
                el = document.createElement("div");
                el.id = id;
                document.body.appendChild(el);
            }
            return el;
        });

        global.platformColor.intervalNameWheelcolors = ["#111111"];
        global.platformColor.intervalWheelcolors = ["#222222"];
        global.platformColor.octavesWheelcolors = ["#333333"];
        global.platformColor.exitWheelcolors = ["#444444"];
        global.setWheelSize = jest.fn();
        global.configureExitWheel = jest.fn();

        mockVoice = {
            triggerAttackRelease: jest.fn()
        };
        global.instruments = [{ [global.DEFAULTVOICE]: mockVoice }];

        synth = {
            createDefaultSynth: jest.fn(),
            loadSynth: jest.fn().mockResolvedValue(),
            setMasterVolume: jest.fn(),
            setVolume: jest.fn(),
            getCustomFrequency: jest.fn().mockReturnValue([261.63]),
            trigger: jest.fn().mockResolvedValue(),
            newTone: jest.fn(),
            tone: {}
        };

        mockBlock = {
            blockIndex: 5,
            container: {
                x: 100,
                y: 100,
                setChildIndex: jest.fn(),
                children: [{}]
            },
            connections: [null],
            blocks: {
                stageClick: false,
                blockScale: 1,
                activeBlock: null,
                turtles: { _canvas: { width: 1000, height: 1000 } },
                setPitchOctave: jest.fn(),
                blockList: [{ name: "flow" }]
            },
            activity: {
                canvas: { offsetLeft: 0, offsetTop: 0 },
                blocksContainer: { x: 0, y: 0 },
                getStageScale: jest.fn().mockReturnValue(1),
                errorMsg: jest.fn(),
                turtles: {
                    ithTurtle: jest.fn().mockReturnValue({
                        singer: { instrumentNames: [global.DEFAULTVOICE] }
                    })
                },
                logo: { synth }
            },
            updateCache: jest.fn(),
            text: { text: "" },
            value: "C(+0¢)",
            customID: null
        };
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    test("plays preview and resolves customID fallback from customWheel label", async () => {
        const noteLabels = {
            my_temperament: {
                pitchNumber: 1,
                0: [1, "C(+0¢)", 4]
            }
        };
        const customLabels = ["my_temperament"];

        piemenuCustomNotes(mockBlock, noteLabels, customLabels, "my_temperament", "C(+0¢)");

        // Simulate selection change on cusNoteWheel
        mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
        mockBlock._customWheel.selectedNavItemIndex = 0;
        mockBlock._cusNoteWheel.navItems[0].title = "C(+0¢)";
        mockBlock._customWheel.navItems[0].title = "my_temperament";

        await mockBlock._cusNoteWheel.navItems[0].navigateFunction();

        expect(synth.getCustomFrequency).toHaveBeenCalledWith(["C4"], "my_temperament");
        expect(synth.trigger).toHaveBeenCalledWith(
            0,
            [261.63],
            1 / 8,
            global.DEFAULTVOICE,
            null,
            null,
            false
        );
    });

    test("uses explicit customID when set on the block", async () => {
        mockBlock.customID = "explicit_temperament";
        const noteLabels = {
            explicit_temperament: {
                pitchNumber: 1,
                0: [1, "D(+0¢)", 4]
            }
        };
        const customLabels = ["explicit_temperament"];

        piemenuCustomNotes(mockBlock, noteLabels, customLabels, "explicit_temperament", "D(+0¢)");

        mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
        mockBlock._customWheel.selectedNavItemIndex = 0;
        mockBlock._cusNoteWheel.navItems[0].title = "D(+0¢)";
        mockBlock._customWheel.navItems[0].title = "explicit_temperament";

        await mockBlock._cusNoteWheel.navItems[0].navigateFunction();

        expect(synth.getCustomFrequency).toHaveBeenCalledWith(["D4"], "explicit_temperament");
        expect(synth.trigger).toHaveBeenCalledWith(
            0,
            [261.63],
            1 / 8,
            global.DEFAULTVOICE,
            null,
            null,
            false
        );
    });

    test("does not attach octave wheel when connected to a block without octave, resolving octave via findPitchOctave", async () => {
        mockBlock.connections = [0];
        mockBlock.blocks.blockList = [{ name: "storein" }];
        mockBlock.blocks.findPitchOctave = jest.fn().mockReturnValue(5);

        const noteLabels = {
            my_temperament: {
                pitchNumber: 1,
                0: [1, "C(+0¢)", 4]
            }
        };
        const customLabels = ["my_temperament"];

        piemenuCustomNotes(mockBlock, noteLabels, customLabels, "my_temperament", "C(+0¢)");

        expect(mockBlock._octavesWheel).toBeUndefined();

        mockBlock._triggerLock = false;
        mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
        mockBlock._customWheel.selectedNavItemIndex = 0;
        mockBlock._cusNoteWheel.navItems[0].title = "C(+0¢)";
        mockBlock._customWheel.navItems[0].title = "my_temperament";

        await mockBlock._cusNoteWheel.navItems[0].navigateFunction();

        expect(mockBlock.blocks.findPitchOctave).toHaveBeenCalledWith(0);
        expect(synth.getCustomFrequency).toHaveBeenCalledWith(["C5"], "my_temperament");
    });

    test("supports octave wheel and updates pitch octave when connected to pitch block", async () => {
        mockBlock.connections = [0];
        mockBlock.blocks.blockList = [{ name: "pitch" }];

        const noteLabels = {
            my_temperament: {
                pitchNumber: 1,
                0: [1, "C(+0¢)", 4]
            }
        };
        const customLabels = ["my_temperament"];

        piemenuCustomNotes(mockBlock, noteLabels, customLabels, "my_temperament", "C(+0¢)");

        expect(mockBlock._octavesWheel).toBeDefined();

        mockBlock._triggerLock = false;
        mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
        mockBlock._customWheel.selectedNavItemIndex = 0;
        mockBlock._octavesWheel.selectedNavItemIndex = 2; // Octave 3 (index 2)
        mockBlock._cusNoteWheel.navItems[0].title = "C(+0¢)";
        mockBlock._customWheel.navItems[0].title = "my_temperament";
        mockBlock._octavesWheel.navItems[2].title = "3";

        await mockBlock._octavesWheel.navItems[2].navigateFunction();

        expect(mockBlock.blocks.setPitchOctave).toHaveBeenCalledWith(0, 3);
        expect(synth.getCustomFrequency).toHaveBeenCalledWith(["C3"], "my_temperament");
    });

    test("does not trigger audio preview if frequency is non-finite, zero, or negative", async () => {
        synth.getCustomFrequency.mockReturnValue(["^^G♭"]); // unparsed string

        const noteLabels = {
            my_temperament: {
                pitchNumber: 1,
                0: [1, "^^G♭(+0¢)", 4]
            }
        };
        const customLabels = ["my_temperament"];

        piemenuCustomNotes(mockBlock, noteLabels, customLabels, "my_temperament", "^^G♭(+0¢)");

        mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
        mockBlock._customWheel.selectedNavItemIndex = 0;
        mockBlock._cusNoteWheel.navItems[0].title = "^^G♭(+0¢)";
        mockBlock._customWheel.navItems[0].title = "my_temperament";

        await mockBlock._cusNoteWheel.navItems[0].navigateFunction();

        expect(synth.getCustomFrequency).toHaveBeenCalledWith(["^^G♭4"], "my_temperament");
        expect(synth.trigger).not.toHaveBeenCalled();

        synth.getCustomFrequency.mockReturnValue([0]);
        mockBlock._triggerLock = false;
        await mockBlock._cusNoteWheel.navItems[0].navigateFunction();
        expect(synth.trigger).not.toHaveBeenCalled();

        synth.getCustomFrequency.mockReturnValue([-440]);
        mockBlock._triggerLock = false;
        await mockBlock._cusNoteWheel.navItems[0].navigateFunction();
        expect(synth.trigger).not.toHaveBeenCalled();
    });

    test("uses note value directly from currently selected rawNote", async () => {
        mockBlock.value = "C(+14¢)";

        const noteLabels = {
            my_temperament: {
                pitchNumber: 1,
                0: [1, "D(+30¢)", 4]
            }
        };
        const customLabels = ["my_temperament"];

        piemenuCustomNotes(mockBlock, noteLabels, customLabels, "my_temperament", "D(+30¢)");

        mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
        mockBlock._customWheel.selectedNavItemIndex = 0;
        mockBlock._cusNoteWheel.navItems[0].title = "D(+30¢)";
        mockBlock._customWheel.navItems[0].title = "my_temperament";

        await mockBlock._cusNoteWheel.navItems[0].navigateFunction();

        expect(mockBlock.value).toBe("D(+30¢)");
        expect(mockBlock.text.text).toBe("D(+30¢)");
        expect(synth.getCustomFrequency).toHaveBeenCalledWith(["D4"], "my_temperament");
    });

    test("handles rapid selections with delayed loadSynth by bailing out of stale requests", async () => {
        // Start with empty instruments to force loadSynth path
        global.instruments = [];

        let resolveFirstLoad;
        let resolveSecondLoad;
        let loadCount = 0;

        synth.loadSynth.mockImplementation(() => {
            loadCount++;
            if (loadCount === 1) {
                return new Promise(resolve => {
                    resolveFirstLoad = () => {
                        global.instruments = [{ [global.DEFAULTVOICE]: mockVoice }];
                        resolve();
                    };
                });
            } else {
                return new Promise(resolve => {
                    resolveSecondLoad = () => {
                        global.instruments = [{ [global.DEFAULTVOICE]: mockVoice }];
                        resolve();
                    };
                });
            }
        });

        const noteLabels = {
            my_temperament: {
                pitchNumber: 2,
                0: [1, "C(+0¢)", 4],
                1: [2, "D(+0¢)", 4]
            }
        };
        const customLabels = ["my_temperament"];

        piemenuCustomNotes(mockBlock, noteLabels, customLabels, "my_temperament", "C(+0¢)");

        synth.getCustomFrequency.mockImplementation(notes => {
            if (notes[0] === "C4") return [261.63];
            if (notes[0] === "D4") return [293.66];
            return [0];
        });

        mockBlock._customWheel.selectedNavItemIndex = 0;
        mockBlock._customWheel.navItems[0].title = "my_temperament";
        mockBlock._cusNoteWheel.navItems[0].title = "C(+0¢)";
        mockBlock._cusNoteWheel.navItems[1].title = "D(+0¢)";

        // Selection 1: select C(+0¢) (navItem 0)
        mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
        const promise1 = mockBlock._cusNoteWheel.navItems[0].navigateFunction();

        // Selection 2: immediately select D(+0¢) (navItem 1) before first loadSynth finishes
        mockBlock._cusNoteWheel.selectedNavItemIndex = 1;
        const promise2 = mockBlock._cusNoteWheel.navItems[1].navigateFunction();

        await Promise.resolve();
        await Promise.resolve();

        // First loadSynth finishes
        resolveFirstLoad();
        await promise1;

        // Second loadSynth finishes
        if (resolveSecondLoad) {
            resolveSecondLoad();
        }
        await promise2;

        // Verify only Selection 2 was played, and stale Selection 1 was dropped
        expect(synth.trigger).toHaveBeenCalledTimes(1);
        expect(synth.trigger).toHaveBeenCalledWith(
            0,
            [293.66],
            1 / 8,
            global.DEFAULTVOICE,
            null,
            null,
            false
        );
        expect(synth.trigger).not.toHaveBeenCalledWith(
            0,
            [261.63],
            1 / 8,
            global.DEFAULTVOICE,
            null,
            null,
            false
        );
    });

    test("resets _triggerLock in finally block even when getCustomFrequency throws", async () => {
        global.ErrorHandler.capture.mockClear();
        jest.useFakeTimers();
        try {
            synth.getCustomFrequency.mockImplementation(() => {
                throw new Error("Frequency resolution failure");
            });
            const noteLabels = {
                my_temperament: {
                    pitchNumber: 1,
                    0: [1, "C(+0¢)", 4]
                }
            };
            const customLabels = ["my_temperament"];

            piemenuCustomNotes(mockBlock, noteLabels, customLabels, "my_temperament", "C(+0¢)");

            mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
            mockBlock._customWheel.selectedNavItemIndex = 0;
            mockBlock._cusNoteWheel.navItems[0].title = "C(+0¢)";
            mockBlock._customWheel.navItems[0].title = "my_temperament";

            await mockBlock._cusNoteWheel.navItems[0].navigateFunction();

            expect(mockBlock._triggerLock).toBe(true);
            jest.advanceTimersByTime(150);
            expect(mockBlock._triggerLock).toBe(false);
            expect(global.ErrorHandler.capture).toHaveBeenCalledWith(expect.any(Error), {
                operation: "customNotePreview"
            });
        } finally {
            jest.useRealTimers();
        }
    });

    test("logs warning and does not deadlock when loadSynth rejects", async () => {
        global.instruments = [];
        global.ErrorHandler.recoverable.mockClear();
        synth.loadSynth.mockRejectedValue(new Error("Network sound load error"));

        const noteLabels = {
            my_temperament: {
                pitchNumber: 1,
                0: [1, "C(+0¢)", 4]
            }
        };
        const customLabels = ["my_temperament"];

        piemenuCustomNotes(mockBlock, noteLabels, customLabels, "my_temperament", "C(+0¢)");

        mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
        mockBlock._customWheel.selectedNavItemIndex = 0;
        mockBlock._cusNoteWheel.navItems[0].title = "C(+0¢)";
        mockBlock._customWheel.navItems[0].title = "my_temperament";

        await mockBlock._cusNoteWheel.navItems[0].navigateFunction();

        expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(expect.any(Error), {
            operation: "loadCustomNotePreviewSynth"
        });
    });

    test("awaits audio readiness and plays sound right away on first preview after page load", async () => {
        const mockUnloadedVoice = {
            loaded: false,
            triggerAttackRelease: jest.fn()
        };
        global.instruments = [{ [global.DEFAULTVOICE]: mockUnloadedVoice }];
        let bufferLoadedResolved = false;
        global.Tone.ToneAudioBuffer.loaded = jest.fn().mockImplementation(async () => {
            bufferLoadedResolved = true;
            mockUnloadedVoice.loaded = true;
        });

        const noteLabels = {
            my_temperament: {
                pitchNumber: 1,
                0: [1, "C(+0¢)", 4]
            }
        };
        const customLabels = ["my_temperament"];

        piemenuCustomNotes(mockBlock, noteLabels, customLabels, "my_temperament", "C(+0¢)");

        mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
        mockBlock._customWheel.selectedNavItemIndex = 0;
        mockBlock._cusNoteWheel.navItems[0].title = "C(+0¢)";
        mockBlock._customWheel.navItems[0].title = "my_temperament";

        await mockBlock._cusNoteWheel.navItems[0].navigateFunction();

        expect(global.Tone.start).toHaveBeenCalled();
        expect(global.Tone.ToneAudioBuffer.loaded).toHaveBeenCalled();
        expect(bufferLoadedResolved).toBe(true);
        expect(synth.trigger).toHaveBeenCalledWith(
            0,
            [261.63],
            1 / 8,
            global.DEFAULTVOICE,
            null,
            null,
            false
        );
    });

    test("resets previous cents when selecting a wheel note without cents", async () => {
        mockBlock.value = "C(+14¢)";
        synth.getCustomFrequency.mockReturnValue([293.66]);

        const noteLabels = {
            my_temperament: {
                pitchNumber: 1,
                0: [1.125, "D", 4]
            }
        };
        const customLabels = ["my_temperament"];

        piemenuCustomNotes(mockBlock, noteLabels, customLabels, "my_temperament", "C(+14¢)");

        mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
        mockBlock._customWheel.selectedNavItemIndex = 0;
        mockBlock._cusNoteWheel.navItems[0].title = "D";
        mockBlock._customWheel.navItems[0].title = "my_temperament";

        await mockBlock._cusNoteWheel.navItems[0].navigateFunction();

        expect(mockBlock.value).toBe("D");
        expect(mockBlock.text.text).toBe("D");
        expect(synth.getCustomFrequency).toHaveBeenCalledWith(["D4"], "my_temperament");
        expect(synth.trigger).toHaveBeenCalledTimes(1);
        const triggeredFreqs = synth.trigger.mock.calls[0][1];
        expect(triggeredFreqs[0]).toBeCloseTo(293.66, 4);
    });

    test("preserves tuned cents on octave change and applies cents detune on preview", async () => {
        mockBlock.connections = [0];
        mockBlock.blocks.blockList = [{ name: "custompitch" }];
        mockBlock.blocks.findPitchOctave = jest.fn().mockReturnValue(4);
        mockBlock.value = "C(+14¢)";
        synth.getCustomFrequency.mockReturnValue([523.25]);

        const noteLabels = {
            my_temperament: {
                pitchNumber: 1,
                0: [1, "C(+0¢)", 4]
            }
        };
        const customLabels = ["my_temperament"];

        piemenuCustomNotes(mockBlock, noteLabels, customLabels, "my_temperament", "C(+14¢)");

        mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
        mockBlock._customWheel.selectedNavItemIndex = 0;
        mockBlock._octavesWheel.selectedNavItemIndex = 3; // Octave 5 (8 - 5)
        mockBlock._cusNoteWheel.navItems[0].title = "C(+0¢)";
        mockBlock._customWheel.navItems[0].title = "my_temperament";
        mockBlock._octavesWheel.navItems[3].title = "5";

        await mockBlock._octavesWheel.navItems[3].navigateFunction();

        expect(mockBlock.value).toBe("C(+14¢)");
        expect(mockBlock.text.text).toBe("C(+14¢)");
        expect(mockBlock.blocks.setPitchOctave).toHaveBeenCalledWith(0, 5);
        expect(synth.getCustomFrequency).toHaveBeenCalledWith(["C5"], "my_temperament");
        const triggeredFreqs = synth.trigger.mock.calls[0][1];
        expect(triggeredFreqs[0]).toBeCloseTo(523.25 * Math.pow(2, 14 / 1200), 4);
    });

    test("bails out of stale selections during Tone.start even when voice is already loaded", async () => {
        const originalToneStart = global.Tone.start;
        let resolveFirstStart;
        let resolveSecondStart;
        let startCount = 0;

        try {
            global.Tone.start = jest.fn().mockImplementation(() => {
                startCount++;
                if (startCount === 1) {
                    return new Promise(resolve => {
                        resolveFirstStart = resolve;
                    });
                }
                return new Promise(resolve => {
                    resolveSecondStart = resolve;
                });
            });

            const noteLabels = {
                my_temperament: {
                    pitchNumber: 2,
                    0: [1, "C", 4],
                    1: [1.125, "D", 4]
                }
            };
            const customLabels = ["my_temperament"];

            piemenuCustomNotes(mockBlock, noteLabels, customLabels, "my_temperament", "C");

            synth.getCustomFrequency.mockImplementation(notes => {
                if (notes[0] === "C4") return [261.63];
                if (notes[0] === "D4") return [293.66];
                return [0];
            });

            mockBlock._customWheel.selectedNavItemIndex = 0;
            mockBlock._customWheel.navItems[0].title = "my_temperament";
            mockBlock._cusNoteWheel.navItems[0].title = "C";
            mockBlock._cusNoteWheel.navItems[1].title = "D";

            mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
            const promise1 = mockBlock._cusNoteWheel.navItems[0].navigateFunction();

            mockBlock._cusNoteWheel.selectedNavItemIndex = 1;
            const promise2 = mockBlock._cusNoteWheel.navItems[1].navigateFunction();

            resolveFirstStart();
            await promise1;
            resolveSecondStart();
            await promise2;

            expect(synth.trigger).toHaveBeenCalledTimes(1);
            expect(synth.trigger).toHaveBeenCalledWith(
                0,
                [293.66],
                1 / 8,
                global.DEFAULTVOICE,
                null,
                null,
                false
            );
        } finally {
            global.Tone.start = originalToneStart;
        }
    });

    test("resets previous temperament cents when switching temperament and selecting a new note", async () => {
        mockBlock.value = "C(+14¢)";
        mockBlock.text.text = "C(+14¢)";
        mockBlock.customID = "temp_a";

        const noteLabels = {
            temp_a: {
                pitchNumber: 2,
                0: [1, "C(+14¢)", 4],
                1: [1.125, "D", 4]
            },
            temp_b: {
                pitchNumber: 2,
                0: [1, "C", 4],
                1: [1.125, "D(+30¢)", 4]
            }
        };
        const customLabels = ["temp_a", "temp_b"];

        synth.getCustomFrequency.mockImplementation(notes => {
            if (notes[0] === "C4") return [261.63];
            if (notes[0] === "D4") return [293.66];
            return [0];
        });

        piemenuCustomNotes(mockBlock, noteLabels, customLabels, "temp_a", "C(+14¢)");

        mockBlock._customWheel.selectedNavItemIndex = 1;
        mockBlock._customWheel.navItems[1].title = "temp_b";
        mockBlock._customWheel.navItems[1].navigateFunction();
        await Promise.resolve();

        expect(mockBlock.customID).toBe("temp_b");
        expect(mockBlock._cusNoteWheel.refreshWheel).toHaveBeenCalled();

        // Select "D(+30¢)" (index 0 since labelsDict is reversed: ["D(+30¢)", "C"])
        mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
        await mockBlock._cusNoteWheel.navItems[0].navigateFunction();

        expect(mockBlock.value).toBe("D(+30¢)");
        expect(mockBlock.text.text).toBe("D(+30¢)");
        const lastFreqs = synth.trigger.mock.calls[synth.trigger.mock.calls.length - 1][1];
        expect(lastFreqs[0]).toBeCloseTo(293.66 * Math.pow(2, 30 / 1200), 4);
    });

    test("matches full label with cents before stripped note letter so G(+14) and G(-14) stay distinct", () => {
        const noteLabels = {
            split_fifth: {
                pitchNumber: 4,
                0: [1.0, "C", 4],
                1: [1.488, "G(-14)", 4],
                2: [1.5, "E", 4],
                3: [1.512, "G(+14)", 4]
            }
        };
        const customLabels = ["split_fifth"];

        // Reversed wheel order: ["G(+14)", "E", "G(-14)", "C"]
        piemenuCustomNotes(mockBlock, noteLabels, customLabels, "split_fifth", "G(-14¢)");
        expect(mockBlock._cusNoteWheel.navigateWheel).toHaveBeenCalledWith(2);
        expect(mockBlock._cusNoteWheel.selectedNavItemIndex).toBe(2);

        piemenuCustomNotes(mockBlock, noteLabels, customLabels, "split_fifth", "G(+14)");
        expect(mockBlock._cusNoteWheel.navigateWheel).toHaveBeenCalledWith(0);
    });

    test("cancels pending audio preview and screen reader announcement when menu closes early", async () => {
        const originalToneStart = global.Tone.start;
        let resolveToneStart;
        global.Tone.start = jest.fn().mockImplementation(
            () =>
                new Promise(resolve => {
                    resolveToneStart = resolve;
                })
        );
        synth.stopSound = jest.fn();
        global.announceToScreenReader.mockClear();

        try {
            const noteLabels = {
                my_temperament: {
                    pitchNumber: 1,
                    0: [1, "C(+14¢)", 4]
                }
            };
            piemenuCustomNotes(
                mockBlock,
                noteLabels,
                ["my_temperament"],
                "my_temperament",
                "C(+14¢)"
            );

            mockBlock._customWheel.selectedNavItemIndex = 0;
            mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
            const pendingPreview = mockBlock._cusNoteWheel.navItems[0].navigateFunction();

            // Close menu via exit wheel (same handler invoked by Escape and outside click)
            mockBlock._exitWheel.navItems[0].navigateFunction();
            resolveToneStart();
            await pendingPreview;

            expect(synth.trigger).not.toHaveBeenCalled();
            expect(global.announceToScreenReader).not.toHaveBeenCalled();
            expect(synth.stopSound).toHaveBeenCalledWith(0, global.DEFAULTVOICE);
            expect(mockBlock._triggerLock).toBe(false);
        } finally {
            global.Tone.start = originalToneStart;
        }
    });

    test("rapid navigation always plays and announces latest note instead of skipping", async () => {
        synth.stopSound = jest.fn();
        global.announceToScreenReader.mockClear();

        const noteLabels = {
            my_temperament: {
                pitchNumber: 2,
                0: [1, "C(+0¢)", 4],
                1: [1.125, "D(+30¢)", 4]
            }
        };
        synth.getCustomFrequency.mockImplementation(notes => {
            if (notes[0] === "C4") return [261.63];
            if (notes[0] === "D4") return [293.66];
            return [0];
        });

        piemenuCustomNotes(mockBlock, noteLabels, ["my_temperament"], "my_temperament", "C(+0¢)");

        mockBlock._customWheel.selectedNavItemIndex = 0;
        mockBlock._cusNoteWheel.navItems[0].title = "D(+30¢)";
        mockBlock._cusNoteWheel.navItems[1].title = "C(+0¢)";

        // Select C(+0¢), which sets _triggerLock = true, then immediately select D(+30¢)
        mockBlock._cusNoteWheel.selectedNavItemIndex = 1;
        await mockBlock._cusNoteWheel.navItems[1].navigateFunction();
        expect(mockBlock._triggerLock).toBe(true);

        mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
        await mockBlock._cusNoteWheel.navItems[0].navigateFunction();

        expect(synth.stopSound).toHaveBeenCalledWith(0, global.DEFAULTVOICE);
        expect(synth.trigger).toHaveBeenCalledTimes(2);
        expect(synth.trigger.mock.calls[1][1][0]).toBeCloseTo(293.66 * Math.pow(2, 30 / 1200), 4);
        expect(global.announceToScreenReader).toHaveBeenLastCalledWith("played D(+30¢)4");
    });

    test("records undoable value_change and updates accessible ARIA label across wheel flow", async () => {
        mockBlock.customID = "temp_a";
        mockBlock.value = "C(+0¢)";
        mockBlock.text.text = "C(+0¢)";
        mockBlock._updateAccessibleElement = jest.fn();
        mockBlock._recordValueChange = jest.fn();

        const noteLabels = {
            temp_a: {
                pitchNumber: 2,
                0: [1, "C(+0¢)", 4],
                1: [1.125, "D(+14¢)", 4]
            }
        };

        piemenuCustomNotes(mockBlock, noteLabels, ["temp_a"], "temp_a", "C(+0¢)");

        mockBlock._customWheel.selectedNavItemIndex = 0;
        mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
        mockBlock._cusNoteWheel.navItems[0].title = "D(+14¢)";

        await mockBlock._cusNoteWheel.navItems[0].navigateFunction();
        expect(mockBlock._updateAccessibleElement).toHaveBeenCalled();

        mockBlock._exitWheel.navItems[0].navigateFunction();
        expect(mockBlock._recordValueChange).toHaveBeenCalledWith(
            "C(+0¢)",
            "D(+14¢)",
            "C(+0¢)",
            "D(+14¢)",
            "temp_a",
            "temp_a"
        );
        expect(mockBlock._cusNoteWheel.removeWheel).toHaveBeenCalled();
        expect(mockBlock._exitWheel.removeWheel).toHaveBeenCalled();
    });

    test("clamps out-of-range octaves into [1, 8] and emits errorMsg warning", async () => {
        mockBlock.connections = [0];
        mockBlock.blocks.blockList = [{ name: "playnote" }];
        mockBlock.blocks.findPitchOctave = jest.fn().mockReturnValue(12);
        synth.getCustomFrequency.mockImplementation(notes => {
            if (notes[0] === "C8") return [4186.01];
            return [0];
        });

        const noteLabels = {
            my_temperament: {
                pitchNumber: 1,
                0: [1, "C(+0¢)", 4]
            }
        };
        piemenuCustomNotes(mockBlock, noteLabels, ["my_temperament"], "my_temperament", "C(+0¢)");

        mockBlock._customWheel.selectedNavItemIndex = 0;
        mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
        mockBlock._cusNoteWheel.navItems[0].title = "C(+0¢)";

        await mockBlock._cusNoteWheel.navItems[0].navigateFunction();

        expect(mockBlock.activity.errorMsg).toHaveBeenCalledWith(
            "Octave value must be between 1 and 8.",
            5
        );
        expect(synth.getCustomFrequency).toHaveBeenCalledWith(["C8"], "my_temperament");
        expect(synth.trigger).toHaveBeenCalledWith(
            0,
            [4186.01],
            1 / 8,
            global.DEFAULTVOICE,
            null,
            null,
            false
        );
    });

    test("emits translated invalid pitch error with blockIndex when frequency preview is invalid", async () => {
        mockBlock.connections = [0];
        mockBlock.blocks.blockList = [{ name: "playnote" }];
        mockBlock.blocks.findPitchOctave = jest.fn().mockReturnValue(4);
        synth.getCustomFrequency.mockReturnValue([0]);

        const noteLabels = {
            my_temperament: {
                pitchNumber: 1,
                0: [1, "C(+0¢)", 4]
            }
        };
        piemenuCustomNotes(mockBlock, noteLabels, ["my_temperament"], "my_temperament", "C(+0¢)");

        mockBlock._customWheel.selectedNavItemIndex = 0;
        mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
        mockBlock._cusNoteWheel.navItems[0].title = "C(+0¢)";

        await mockBlock._cusNoteWheel.navItems[0].navigateFunction();

        expect(mockBlock.activity.errorMsg).toHaveBeenCalledWith("Not a valid pitch name", 5);
        expect(synth.trigger).not.toHaveBeenCalled();
    });

    test("opening menu on out-of-range octave does not emit error or mutate block octave", () => {
        mockBlock.connections = [0];
        mockBlock.blocks.blockList = [{ name: "custompitch" }];
        mockBlock.blocks.findPitchOctave = jest.fn().mockReturnValue(9);

        const noteLabels = {
            my_temperament: {
                pitchNumber: 1,
                0: [1, "C", 4]
            }
        };
        piemenuCustomNotes(mockBlock, noteLabels, ["my_temperament"], "my_temperament", "C");

        expect(mockBlock.activity.errorMsg).not.toHaveBeenCalled();
        expect(mockBlock.blocks.setPitchOctave).not.toHaveBeenCalled();
        // Displays closest valid slice (8 -> index 0) without altering the stored block octave
        expect(mockBlock._octavesWheel.navigateWheel).toHaveBeenCalledWith(0);
    });

    test("re-tapping the currently selected note preserves its cents offset", async () => {
        mockBlock.value = "D♯(+14¢)";
        mockBlock.text.text = "D♯(+14¢)";
        synth.getCustomFrequency.mockReturnValue([311.13]);

        const noteLabels = {
            my_temperament: {
                pitchNumber: 2,
                0: [1, "C", 4],
                1: [1.189, "D#", 4]
            }
        };
        // Labels order is reversed: index 0 -> "D#", index 1 -> "C"
        piemenuCustomNotes(mockBlock, noteLabels, ["my_temperament"], "my_temperament", "D♯(+14¢)");

        mockBlock._customWheel.selectedNavItemIndex = 0;
        mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
        mockBlock._cusNoteWheel.navItems[0].title = "D#";
        await mockBlock._cusNoteWheel.navItems[0].navigateFunction();

        expect(mockBlock.value).toBe("D#(+14¢)");
        expect(mockBlock.text.text).toBe("D#(+14¢)");
        const triggeredFreqs = synth.trigger.mock.calls[0][1];
        expect(triggeredFreqs[0]).toBeCloseTo(311.13 * Math.pow(2, 14 / 1200), 4);
    });

    test("cancelling menu without making a selection restores customID and records no undo step", () => {
        mockBlock.customID = null;
        mockBlock.value = "C";
        mockBlock.text.text = "C";
        mockBlock._recordValueChange = jest.fn();

        const noteLabels = {
            custom: {
                pitchNumber: 2,
                0: [1, "C", 4],
                1: [1.189, "D#", 4]
            }
        };
        piemenuCustomNotes(mockBlock, noteLabels, ["custom"], "custom", "C");

        mockBlock._exitWheel.navItems[0].navigateFunction();

        expect(mockBlock.customID).toBeNull();
        expect(mockBlock._recordValueChange).not.toHaveBeenCalled();
    });

    test("records initialOctave and updated octave when octave wheel changes on close", async () => {
        mockBlock.customID = "temp_a";
        mockBlock.value = "C";
        mockBlock.text.text = "C";
        mockBlock.connections = [0];
        mockBlock.blocks.blockList = [{ name: "custompitch" }];
        mockBlock.blocks.findPitchOctave = jest.fn().mockReturnValue(4);
        mockBlock._recordValueChange = jest.fn();
        synth.getCustomFrequency.mockReturnValue([523.25]);

        const noteLabels = {
            temp_a: {
                pitchNumber: 2,
                0: [1, "C", 4],
                1: [1.125, "D", 4]
            }
        };
        piemenuCustomNotes(mockBlock, noteLabels, ["temp_a"], "temp_a", "C");

        mockBlock._customWheel.selectedNavItemIndex = 0;
        mockBlock._cusNoteWheel.selectedNavItemIndex = 1;
        mockBlock._octavesWheel.selectedNavItemIndex = 3; // "5"
        await mockBlock._octavesWheel.navItems[3].navigateFunction();

        mockBlock._exitWheel.navItems[0].navigateFunction();

        expect(mockBlock._recordValueChange).toHaveBeenCalledWith(
            "C",
            "C",
            "C",
            "C",
            "temp_a",
            "temp_a",
            4,
            5
        );
    });

    test("routes preview debug and error paths through debugLog and ErrorHandler", async () => {
        const originalToneStart = global.Tone.start;
        const originalBufferLoaded = global.Tone.ToneAudioBuffer.loaded;
        const originalDebugLog = global.debugLog;
        const originalInstruments = global.instruments;
        const toneErr = new Error("audio blocked");
        const bufferErr = new Error("buffer timeout");
        const stopErr = new Error("stop failed");
        const volErr = new Error("volume failed");
        const triggerErr = new Error("trigger failed");

        global.debugLog = jest.fn();
        global.Tone.start = jest.fn().mockRejectedValue(toneErr);
        global.Tone.ToneAudioBuffer.loaded = jest.fn().mockRejectedValue(bufferErr);
        global.instruments = [{ [global.DEFAULTVOICE]: { loaded: false } }];
        synth.stopSound = jest.fn(() => {
            throw stopErr;
        });
        global.ErrorHandler.recoverable.mockClear();
        global.ErrorHandler.capture.mockClear();

        try {
            const noteLabels = {
                my_temperament: {
                    pitchNumber: 1,
                    0: [1, "C(+0¢)", 4]
                }
            };
            piemenuCustomNotes(mockBlock, noteLabels, ["my_temperament"], "my_temperament", "C");
            mockBlock._customWheel.selectedNavItemIndex = 0;
            mockBlock._cusNoteWheel.selectedNavItemIndex = 0;
            mockBlock._cusNoteWheel.navItems[0].title = "C(+0¢)";

            // Volume setup throws -> logs Tone.start + buffer wait debug and reports recoverable error
            synth.setVolume.mockImplementationOnce(() => {
                throw volErr;
            });
            await mockBlock._cusNoteWheel.navItems[0].navigateFunction();
            expect(global.debugLog).toHaveBeenCalledWith("Tone.start() skipped or failed", toneErr);
            expect(global.debugLog).toHaveBeenCalledWith(
                "Error waiting for buffer load:",
                bufferErr
            );
            expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(volErr, {
                operation: "setCustomNotePreviewVolume"
            });

            // stopSound + Trigger throw -> logs stop debug, captures error via ErrorHandler
            synth.trigger.mockRejectedValueOnce(triggerErr);
            await mockBlock._cusNoteWheel.navItems[0].navigateFunction();
            expect(global.debugLog).toHaveBeenCalledWith(
                "Failed to stop previous preview sound:",
                stopErr
            );
            expect(global.ErrorHandler.capture).toHaveBeenCalledWith(triggerErr, {
                operation: "triggerCustomNotePreview"
            });
        } finally {
            global.Tone.start = originalToneStart;
            global.Tone.ToneAudioBuffer.loaded = originalBufferLoaded;
            global.debugLog = originalDebugLog;
            global.instruments = originalInstruments;
        }
    });
});
