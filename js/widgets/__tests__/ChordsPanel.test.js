/**
 * @license
 * MusicBlocks
 *
 * Tests for ChordsPanel and Chords block integration.
 */

const ChordsPanel = require("../ChordsPanel.js");

describe("ChordsPanel", () => {
    let mockSynth;
    let mockInstruments;
    let mockWidgetBody;
    let mockWidgetWindow;
    let mockActivity;

    beforeEach(() => {
        global._ = s => s;
        global.DEFAULTVOICE = "piano";
        global.VOICENAMES = {
            piano: ["piano", "piano"],
            guitar: ["guitar", "guitar"]
        };
        global.FIXEDSOLFEGE = {
            do: "C",
            re: "D",
            mi: "E",
            fa: "F",
            sol: "G",
            la: "A",
            ti: "B"
        };
        global.convertFromSolfege = name => global.FIXEDSOLFEGE[String(name).toLowerCase()] || name;

        mockSynth = {
            trigger: jest.fn().mockResolvedValue(undefined),
            loadSynth: jest.fn().mockResolvedValue(undefined),
            startSound: jest.fn(),
            stopSound: jest.fn()
        };
        mockInstruments = { 0: { piano: {} } };

        mockWidgetBody = document.createElement("div");
        mockWidgetWindow = {
            clear: jest.fn(),
            show: jest.fn(),
            destroy: jest.fn(),
            getWidgetBody: jest.fn(() => mockWidgetBody),
            onclose: null
        };

        window.widgetWindows = {
            windowFor: jest.fn(() => mockWidgetWindow)
        };

        mockActivity = {
            logo: {
                synth: mockSynth,
                deps: { instruments: mockInstruments },
                doStopTurtles: jest.fn()
            }
        };
    });

    afterEach(() => {
        delete global._;
        delete global.DEFAULTVOICE;
        delete global.VOICENAMES;
        delete global.FIXEDSOLFEGE;
        delete global.convertFromSolfege;
        delete window.widgetWindows;
    });

    test("extracts piano (C4, E4, G4) and guitar (D4, F4, A4) chords from blockList", () => {
        const blockList = {
            0: { name: "chords", connections: [null, 1, 2, 12] },
            1: { name: "voicename", value: "piano", connections: [0] },
            2: { name: "vspace", connections: [0, 3] },
            3: { name: "pitch", connections: [2, 4, 5, 6] },
            4: { name: "solfege", value: "do", connections: [3] },
            5: { name: "number", value: 4, connections: [3] },
            6: { name: "pitch", connections: [3, 7, 8, 9] },
            7: { name: "solfege", value: "mi", connections: [6] },
            8: { name: "number", value: 4, connections: [6] },
            9: { name: "pitch", connections: [6, 10, 11, null] },
            10: { name: "solfege", value: "sol", connections: [9] },
            11: { name: "number", value: 4, connections: [9] },
            12: { name: "hidden", connections: [0, null] },
            20: { name: "chords", connections: [null, 21, 22, null] },
            21: { name: "voicename", value: "guitar", connections: [20] },
            22: { name: "pitch", connections: [20, 23, 24, 25] },
            23: { name: "notename", value: "D", connections: [22] },
            24: { name: "number", value: 4, connections: [22] },
            25: { name: "pitch", connections: [22, 26, 27, 28] },
            26: { name: "notename", value: "F", connections: [25] },
            27: { name: "number", value: 4, connections: [25] },
            28: { name: "pitch", connections: [25, 29, 30, null] },
            29: { name: "notename", value: "A", connections: [28] },
            30: { name: "number", value: 4, connections: [28] }
        };
        const logo = {
            blockList,
            parseArg: (_lg, _t, blk) => blockList[blk].value
        };

        const pianoChord = ChordsPanel.extractChordFromBlock(logo, 0, 0);
        const guitarChord = ChordsPanel.extractChordFromBlock(logo, 0, 20);

        expect(pianoChord).toEqual({
            id: "0",
            blk: 0,
            instrument: "piano",
            notes: ["C4", "E4", "G4"]
        });
        expect(guitarChord).toEqual({
            id: "20",
            blk: 20,
            instrument: "guitar",
            notes: ["D4", "F4", "A4"]
        });
    });

    test("renders chords without auto-playing and triggers individual notes and Play once with selected instrument", () => {
        const panel = new ChordsPanel(mockActivity);
        panel.addOrUpdateChord({
            id: "0",
            blk: 0,
            instrument: "piano",
            notes: ["C4", "E4", "G4"]
        });
        panel.addOrUpdateChord({
            id: "20",
            blk: 20,
            instrument: "guitar",
            notes: ["D4", "F4", "A4"]
        });

        expect(mockSynth.trigger).not.toHaveBeenCalled();

        const cards = mockWidgetBody.querySelectorAll(".chords-panel-card");
        expect(cards).toHaveLength(2);

        const guitarNoteBtns = cards[1].querySelectorAll(".chords-note-btn");
        expect(Array.from(guitarNoteBtns).map(b => b.textContent)).toEqual(["D4", "F4", "A4"]);

        guitarNoteBtns[1].click();
        expect(mockSynth.trigger).toHaveBeenCalledWith(
            0,
            "F4",
            0.8,
            "guitar",
            null,
            null,
            false,
            0
        );

        const pianoPlayBtn = cards[0].querySelector(".chords-play-btn");
        pianoPlayBtn.click();
        expect(mockSynth.trigger).toHaveBeenCalledWith(
            0,
            ["C4", "E4", "G4"],
            1.0,
            "piano",
            null,
            null,
            false,
            0
        );
    });

    test("Sustain toggles continuous sound on/off, loads unloaded instrument, and releases on Stop or panel close without stopping project", async () => {
        const panel = new ChordsPanel(mockActivity);
        panel.addOrUpdateChord({
            id: "20",
            blk: 20,
            instrument: "guitar",
            notes: ["D4", "F4", "A4"]
        });

        const sustainBtn = mockWidgetBody.querySelector(".chords-sustain-btn");
        expect(sustainBtn.getAttribute("aria-pressed")).toBe("false");

        await panel.toggleSustain("20");
        expect(mockSynth.loadSynth).toHaveBeenCalledWith(0, "guitar");
        expect(mockSynth.startSound).toHaveBeenCalledTimes(3);
        expect(mockSynth.startSound).toHaveBeenNthCalledWith(1, 0, "guitar", "D4");
        expect(mockSynth.startSound).toHaveBeenNthCalledWith(2, 0, "guitar", "F4");
        expect(mockSynth.startSound).toHaveBeenNthCalledWith(3, 0, "guitar", "A4");
        expect(sustainBtn.getAttribute("aria-pressed")).toBe("true");

        // Toggle off releases sustained notes
        await panel.toggleSustain("20");
        expect(mockSynth.stopSound).toHaveBeenCalledTimes(3);
        expect(sustainBtn.getAttribute("aria-pressed")).toBe("false");

        // Re-enable sustain and close panel -> releases sustained notes, does not stop project
        await panel.toggleSustain("20");
        expect(sustainBtn.getAttribute("aria-pressed")).toBe("true");
        mockWidgetWindow.onclose();
        expect(mockSynth.stopSound).toHaveBeenCalledTimes(6);
        expect(mockWidgetWindow.destroy).toHaveBeenCalled();
        expect(mockActivity.logo.doStopTurtles).not.toHaveBeenCalled();
    });
});
