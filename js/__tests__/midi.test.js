/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Diwangshu Kakoty
 *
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

const { getClosestStandardNoteValue, transcribeMidi } = require("../midi");
const { MIDI_INSTRUMENTS } = require("../utils/musicutils-constants");

const mockMidi = {
    header: {
        ppq: 480,
        tempos: [{ bpm: 120, ticks: 0 }],
        timeSignatures: [{ timeSignature: [4, 4], ticks: 0 }]
    },
    tracks: [
        {
            instrument: {
                name: "acoustic grand piano",
                family: "piano",
                number: 0,
                percussion: false
            },
            channel: 1,
            notes: [
                { name: "C4", midi: 60, time: 0, duration: 0.5, velocity: 0.8 },
                { name: "E4", midi: 64, time: 0.5, duration: 0.75, velocity: 0.9 },
                { name: "G4", midi: 67, time: 1.25, duration: 0.5, velocity: 0.85 }
            ]
        },
        {
            instrument: {
                name: "acoustic guitar (nylon)",
                family: "guitar",
                number: 24,
                percussion: false
            },
            channel: 2,
            notes: [
                { name: "G3", midi: 55, time: 0, duration: 0.6, velocity: 0.7 },
                { name: "C4", midi: 60, time: 0.6, duration: 0.8, velocity: 0.75 }
            ]
        },
        {
            instrument: { name: "drums", family: "percussion", number: 128, percussion: true },
            channel: 9,
            notes: [
                { name: "Snare Drum", midi: 38, time: 0, duration: 0.3, velocity: 0.9 },
                { name: "Kick Drum", midi: 36, time: 0.5, duration: 0.3, velocity: 0.8 }
            ]
        }
    ]
};

describe("getClosestStandardNoteValue", () => {
    it("should return the closest standard note duration for a given input", () => {
        expect(getClosestStandardNoteValue(1)).toEqual([1, 1]);
        expect(getClosestStandardNoteValue(0.0078125)).toEqual([1, 128]);
    });

    // The whole-note through 1/128-note family is the standard set of
    // powers-of-two note durations used throughout Western music notation.
    // Feeding each exact duration back in must return that same duration.
    it.each([
        [1, [1, 1]],
        [0.5, [1, 2]],
        [0.25, [1, 4]],
        [0.125, [1, 8]],
        [0.0625, [1, 16]],
        [0.03125, [1, 32]],
        [0.015625, [1, 64]],
        [0.0078125, [1, 128]]
    ])(
        "returns the exact match [%s -> %j] for every standard note duration",
        (duration, expected) => {
            expect(getClosestStandardNoteValue(duration)).toEqual(expected);
        }
    );

    it("snaps a duration to the standard value it is numerically nearer to", () => {
        expect(getClosestStandardNoteValue(0.24)).toEqual([1, 4]);
        expect(getClosestStandardNoteValue(0.12)).toEqual([1, 8]);
        // Dotted values are closer to these inputs than the plain note values.
        expect(getClosestStandardNoteValue(0.2)).toEqual([3, 16]);
        expect(getClosestStandardNoteValue(0.1)).toEqual([3, 32]);
        expect(getClosestStandardNoteValue(0.16)).toEqual([1, 6]);
    });

    it("prefers a plain note when equally close to a dotted note", () => {
        expect(getClosestStandardNoteValue(0.21875)).toEqual([1, 4]);
    });

    it("snaps durations at or beyond the largest value to the dotted whole note", () => {
        expect(getClosestStandardNoteValue(1.5)).toEqual([3, 2]);
        expect(getClosestStandardNoteValue(2)).toEqual([3, 2]);
        expect(getClosestStandardNoteValue(1000)).toEqual([3, 2]);
    });

    it("snaps zero and negative durations to the smallest standard value", () => {
        // Every standard duration is positive, so the smallest one (1/128)
        // is always nearest to zero and to any negative duration.
        expect(getClosestStandardNoteValue(0)).toEqual([1, 128]);
        expect(getClosestStandardNoteValue(-5)).toEqual([1, 128]);
    });
});

describe("transcribeMidi", () => {
    let loadNewBlocksSpy;

    beforeEach(() => {
        // Mock dependencies
        global.getReverseDrumMidi = jest.fn(() => ({
            38: ["snare drum"],
            36: ["kick drum"],
            41: ["tom tom"]
        }));
        global.getMidiInstrument = jest.fn(() => MIDI_INSTRUMENTS);

        global.VOICENAMES = [
            ["piano", "acoustic grand piano"],
            ["guitar", "guitar"],
            ["acoustic guitar", "acoustic guitar"]
        ];

        global.activity = {
            textMsg: jest.fn(),
            blocks: {
                loadNewBlocks: jest.fn(),
                palettes: { _hideMenus: jest.fn() },
                trashStacks: []
            }
        };

        // Spy on loadNewBlocks
        loadNewBlocksSpy = jest.spyOn(activity.blocks, "loadNewBlocks");
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it("should process all tracks and generate blocks", async () => {
        await transcribeMidi(mockMidi);
        expect(loadNewBlocksSpy).toHaveBeenCalled();
        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        expect(Array.isArray(loadedBlocks)).toBe(true);
        expect(loadedBlocks.length).toBeGreaterThan(0);
    });

    it("should handle default tempo correctly", async () => {
        const midiWithoutTempo = {
            ...mockMidi,
            header: {
                ...mockMidi.header,
                tempos: []
            }
        };

        await transcribeMidi(midiWithoutTempo);
        expect(loadNewBlocksSpy).toHaveBeenCalled();
        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        const bpmBlock = loadedBlocks.find(
            block => Array.isArray(block[1]) && block[1][0] === "setbpm3"
        );
        expect(bpmBlock).toBeDefined();
        const tempoValueBlock = loadedBlocks.find(block => block[0] === bpmBlock[4][1]);
        expect(tempoValueBlock).toBeDefined();
        // MIDI files without a tempo event play at 120 bpm, which is also the tempo
        // @tonejs/midi uses to time their notes.
        expect(tempoValueBlock[1][1].value).toBe(120);
    });

    it("should skip tracks with no notes", async () => {
        const emptyTrackMidi = {
            ...mockMidi,
            tracks: [{ ...mockMidi.tracks[0], notes: [] }]
        };

        await transcribeMidi(emptyTrackMidi);
        expect(loadNewBlocksSpy).toHaveBeenCalled();
        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        const trackBlocks = loadedBlocks.filter(
            block => Array.isArray(block[1]) && block[1][0] === "setturtlename2"
        );
        expect(trackBlocks.length).toBe(0);
    });

    it("should handle percussion instruments correctly", async () => {
        await transcribeMidi(mockMidi);
        expect(loadNewBlocksSpy).toHaveBeenCalled();
        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        const drumBlocks = loadedBlocks.filter(block => block[1] === "playdrum");
        expect(drumBlocks.length).toBeGreaterThan(0);
    });

    it("should keep a melodic track after percussion as pitches", async () => {
        const mixedTrackMidi = {
            header: mockMidi.header,
            tracks: [
                {
                    instrument: { name: "drums", percussion: true },
                    channel: 9,
                    notes: [{ name: "Kick Drum", midi: 36, time: 0, duration: 0.5 }]
                },
                {
                    instrument: { name: "acoustic grand piano", percussion: false },
                    channel: 0,
                    notes: [{ name: "C4", midi: 60, time: 0, duration: 0.5 }]
                }
            ]
        };

        await expect(transcribeMidi(mixedTrackMidi)).resolves.toBeNull();

        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        expect(loadedBlocks.filter(block => block[1] === "pitch")).toHaveLength(1);
        expect(loadedBlocks.filter(block => block[1] === "playdrum")).toHaveLength(1);
    });

    it("should preserve each percussion note's drum sound", async () => {
        const percussionMidi = {
            header: mockMidi.header,
            tracks: [
                {
                    instrument: { name: "drums", percussion: true },
                    channel: 9,
                    notes: [
                        { name: "Kick Drum", midi: 36, time: 0, duration: 0.5 },
                        { name: "Snare Drum", midi: 38, time: 0.5, duration: 0.5 }
                    ]
                }
            ]
        };

        await transcribeMidi(percussionMidi);

        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        const drumNames = loadedBlocks
            .filter(block => Array.isArray(block[1]) && block[1][0] === "drumname")
            .map(block => block[1][1].value);
        expect(drumNames).toEqual(["kick drum", "snare drum"]);
    });

    it("should import a General MIDI drum key as the drum of that name", async () => {
        const { REVERSE_DRUM_MIDI_MAP } = require("../utils/musicutils-constants.js");
        global.getReverseDrumMidi = jest.fn(() => REVERSE_DRUM_MIDI_MAP);
        // Each of these keys is shared with a drum that is only its closest match,
        // such as the taiko ("japanese drum") on the Cowbell key.
        const notes = [40, 47, 50, 55, 56].map((midi, i) => ({
            name: "C2",
            midi,
            time: i * 0.5,
            duration: 0.5
        }));

        await transcribeMidi({
            header: mockMidi.header,
            tracks: [{ instrument: { name: "drums", percussion: true }, channel: 9, notes }]
        });

        const drumNames = loadNewBlocksSpy.mock.calls[0][0]
            .filter(block => Array.isArray(block[1]) && block[1][0] === "drumname")
            .map(block => block[1][1].value);
        expect(drumNames).toEqual(["snare hard", "tom mid", "tom hi", "splash", "cow bell"]);
    });

    it("should preserve a leading rest before a note", async () => {
        const delayedNoteMidi = {
            header: mockMidi.header,
            tracks: [
                {
                    instrument: { name: "acoustic grand piano", percussion: false },
                    channel: 0,
                    notes: [{ name: "C4", midi: 60, time: 0.5, duration: 0.5 }]
                }
            ]
        };

        await transcribeMidi(delayedNoteMidi);

        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        expect(loadedBlocks.filter(block => block[1] === "rest2")).toHaveLength(1);
        expect(loadedBlocks.filter(block => block[1] === "pitch")).toHaveLength(1);
    });

    it("should preserve simultaneous notes as a chord", async () => {
        const chordMidi = {
            header: mockMidi.header,
            tracks: [
                {
                    instrument: { name: "acoustic grand piano", percussion: false },
                    channel: 0,
                    notes: [
                        { name: "C4", midi: 60, time: 0, duration: 0.5 },
                        { name: "E4", midi: 64, time: 0, duration: 0.5 }
                    ]
                }
            ]
        };

        await transcribeMidi(chordMidi);

        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        expect(loadedBlocks.filter(block => block[1] === "pitch")).toHaveLength(2);
    });

    it("should preserve notes that overlap", async () => {
        const overlappingNotesMidi = {
            header: mockMidi.header,
            tracks: [
                {
                    instrument: { name: "acoustic grand piano", percussion: false },
                    channel: 0,
                    notes: [
                        { name: "C4", midi: 60, time: 0, duration: 1 },
                        { name: "E4", midi: 64, time: 0.5, duration: 0.5 }
                    ]
                }
            ]
        };

        await transcribeMidi(overlappingNotesMidi);

        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        expect(loadedBlocks.filter(block => block[1] === "pitch")).toHaveLength(2);
    });

    it("maps every unique exported program to its Music Blocks instrument", async () => {
        const expected = Object.entries(MIDI_INSTRUMENTS).filter(
            ([name, program]) => name !== "default" && program !== 81
        );
        const midi = {
            header: mockMidi.header,
            tracks: expected.map(([name, number], index) => ({
                instrument: { name: `unrelated instrument ${index}`, number, percussion: false },
                channel: index % 9,
                notes: [{ name: "C4", midi: 60, time: 0, duration: 0.5 }]
            }))
        };

        await transcribeMidi(midi);

        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        expect(
            loadedBlocks
                .filter(block => Array.isArray(block[1]) && block[1][0] === "voicename")
                .map(block => block[1][1].value)
        ).toEqual(expected.map(([name]) => name));
    });

    it("maps every saxophone program to saxophone", async () => {
        const midi = {
            header: mockMidi.header,
            tracks: [64, 65, 66, 67].map(number => ({
                instrument: { name: "unrelated instrument", number, percussion: false },
                channel: 0,
                notes: [{ name: "C4", midi: 60, time: 0, duration: 0.5 }]
            }))
        };

        await transcribeMidi(midi);

        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        expect(
            loadedBlocks
                .filter(block => Array.isArray(block[1]) && block[1][0] === "voicename")
                .map(block => block[1][1].value)
        ).toEqual(["saxophone", "saxophone", "saxophone", "saxophone"]);
    });

    it("does not let a conflicting name override mapped saxophone programs", async () => {
        const midi = {
            header: mockMidi.header,
            tracks: [64, 65, 66, 67].map(number => ({
                instrument: { name: "acoustic grand piano", number, percussion: false },
                channel: 0,
                notes: [{ name: "C4", midi: 60, time: 0, duration: 0.5 }]
            }))
        };

        await transcribeMidi(midi);

        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        expect(
            loadedBlocks
                .filter(block => Array.isArray(block[1]) && block[1][0] === "voicename")
                .map(block => block[1][1].value)
        ).toEqual(["saxophone", "saxophone", "saxophone", "saxophone"]);
    });

    it("uses the General MIDI name to disambiguate program 81", async () => {
        const midi = {
            header: mockMidi.header,
            tracks: [
                {
                    instrument: { name: "lead 2 (sawtooth)", number: 81, percussion: false },
                    channel: 0,
                    notes: [{ name: "C4", midi: 60, time: 0, duration: 0.5 }]
                }
            ]
        };

        await transcribeMidi(midi);

        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        expect(
            loadedBlocks.find(block => Array.isArray(block[1]) && block[1][0] === "voicename")[1][1]
                .value
        ).toBe("sawtooth");
    });

    it("does not let a conflicting name override mapped program 81", async () => {
        const midi = {
            header: mockMidi.header,
            tracks: [
                {
                    instrument: { name: "acoustic guitar", number: 81, percussion: false },
                    channel: 0,
                    notes: [{ name: "C4", midi: 60, time: 0, duration: 0.5 }]
                }
            ]
        };

        await transcribeMidi(midi);

        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        expect(
            loadedBlocks.find(block => Array.isArray(block[1]) && block[1][0] === "voicename")[1][1]
                .value
        ).toBe("electronic synth");
    });

    it("keeps the name lookup fallback for an unmapped program", async () => {
        const midi = {
            header: mockMidi.header,
            tracks: [
                {
                    instrument: { name: "acoustic guitar (nylon)", number: 1, percussion: false },
                    channel: 0,
                    notes: [{ name: "C4", midi: 60, time: 0, duration: 0.5 }]
                }
            ]
        };

        await transcribeMidi(midi);

        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        expect(
            loadedBlocks.find(block => Array.isArray(block[1]) && block[1][0] === "voicename")[1][1]
                .value
        ).toBe("acoustic guitar");
    });

    it("defaults unmapped programs with no instrument name to electronic synth", async () => {
        const midi = {
            header: mockMidi.header,
            tracks: [
                {
                    instrument: { name: "", number: 1, percussion: false },
                    channel: 0,
                    notes: [{ name: "C4", midi: 60, time: 0, duration: 0.5 }]
                }
            ]
        };

        await transcribeMidi(midi);

        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        expect(
            loadedBlocks.find(block => Array.isArray(block[1]) && block[1][0] === "voicename")[1][1]
                .value
        ).toBe("electronic synth");
    });

    it("defaults unmapped programs without matching name to electronic synth", async () => {
        const midi = {
            header: mockMidi.header,
            tracks: [
                {
                    instrument: { name: "unrecognized instrument", number: 115, percussion: false },
                    channel: 0,
                    notes: [{ name: "C4", midi: 60, time: 0, duration: 0.5 }]
                }
            ]
        };

        await transcribeMidi(midi);

        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        expect(
            loadedBlocks.find(block => Array.isArray(block[1]) && block[1][0] === "voicename")[1][1]
                .value
        ).toBe("electronic synth");
    });

    it("does not assign a melodic instrument to a percussion track", async () => {
        const midi = {
            header: mockMidi.header,
            tracks: [
                {
                    instrument: { name: "alto sax", number: 65, percussion: true },
                    channel: 9,
                    notes: [{ name: "Kick Drum", midi: 36, time: 0, duration: 0.5 }]
                }
            ]
        };

        await transcribeMidi(midi);

        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        expect(
            loadedBlocks.some(block => Array.isArray(block[1]) && block[1][0] === "voicename")
        ).toBe(false);
        expect(loadedBlocks.some(block => block[1] === "playdrum")).toBe(true);
    });

    it("should generate correct note durations", async () => {
        await transcribeMidi(mockMidi);
        expect(loadNewBlocksSpy).toHaveBeenCalled();

        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        const noteBlocks = loadedBlocks.filter(
            block => Array.isArray(block[1]) && block[1][0] === "newnote"
        );

        noteBlocks.forEach(block => {
            const divideBlock = loadedBlocks.find(b => b[0] === block[4][1]);
            expect(divideBlock).toBeDefined();

            const numeratorBlock = loadedBlocks.find(b => b[0] === divideBlock[4][1]);
            const denominatorBlock = loadedBlocks.find(b => b[0] === divideBlock[4][2]);

            expect(numeratorBlock).toBeDefined();
            expect(denominatorBlock).toBeDefined();
            expect(numeratorBlock[1][1].value).toBeGreaterThan(0);
            expect(denominatorBlock[1][1].value).toBeGreaterThan(0);
        });
    });

    it("should generate rest notes for gaps between notes", async () => {
        await transcribeMidi(mockMidi);
        expect(loadNewBlocksSpy).toHaveBeenCalled();
        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        const restBlocks = loadedBlocks.filter(block => block[1] === "rest2");
        expect(restBlocks.length).toBeGreaterThan(0);
    });

    // Regression tests for the `for...in` string-key comparisons in
    // transcribeMidi(). `for (const i in sched)` yields string keys, so the
    // strict comparisons `i === 0`, `i === sched.length - 1`, `na === 0` and
    // `na === notes.length - 1` are never true. Those flags decide which block
    // each newnote and each trailing pitch docks to, so the emitted graph ends
    // up with connections that the target block does not reciprocate.
    const blockName = block => (Array.isArray(block[1]) ? block[1][0] : block[1]);

    // The instrument each imported track plays, from its set instrument block.
    const instrumentsOf = blocks => {
        const byIndex = new Map(blocks.map(block => [block[0], block]));
        return blocks
            .filter(block => blockName(block) === "settimbre")
            .map(block => byIndex.get(block[4][1])[1][1].value);
    };

    /**
     * Mirrors the integrity check Blocks.adjustDocks() performs: for every
     * non-null connection A -> B, block B must list A among its own
     * connections. adjustDocks() logs "Did not find match for ..." and aborts
     * the rest of that block's docks when this does not hold.
     */
    const findUnreciprocatedConnections = blocks => {
        const byIndex = new Map(blocks.map(block => [block[0], block]));
        const broken = [];
        blocks.forEach(block => {
            const [index, , , , connections] = block;
            (connections || []).forEach((target, dock) => {
                if (target === null || target === undefined) return;
                const other = byIndex.get(target);
                if (other === undefined) {
                    broken.push(
                        `${blockName(block)}(${index}).connections[${dock}] -> missing block ${target}`
                    );
                    return;
                }
                if (!(other[4] || []).includes(index)) {
                    broken.push(
                        `${blockName(block)}(${index}).connections[${dock}] -> ` +
                            `${blockName(other)}(${target}), which does not connect back`
                    );
                }
            });
        });
        return broken;
    };

    it("should emit a block graph whose connections are all reciprocated", async () => {
        await transcribeMidi(mockMidi);
        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];

        expect(findUnreciprocatedConnections(loadedBlocks)).toEqual([]);
    });

    it("should dock the first note of an action to the action, not to its name text", async () => {
        const singleNoteMidi = {
            header: mockMidi.header,
            tracks: [
                {
                    instrument: { name: "acoustic grand piano", percussion: false },
                    channel: 0,
                    notes: [{ name: "C4", midi: 60, time: 0, duration: 0.5 }]
                }
            ]
        };

        await transcribeMidi(singleNoteMidi);
        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];

        const actionBlock = loadedBlocks.find(block => blockName(block) === "action");
        expect(actionBlock).toBeDefined();

        // connections[1] is the action's name text, connections[2] its first child.
        const nameText = loadedBlocks.find(block => block[0] === actionBlock[4][1]);
        const firstChild = loadedBlocks.find(block => block[0] === actionBlock[4][2]);
        expect(blockName(nameText)).toBe("text");
        expect(blockName(firstChild)).toBe("newnote");

        // The child has to point back at the action block.
        expect(firstChild[4][0]).toBe(actionBlock[0]);
        expect(firstChild[4][0]).not.toBe(nameText[0]);
    });

    it("should end the last pitch of a note rather than chaining it to the hidden block", async () => {
        const chordMidi = {
            header: mockMidi.header,
            tracks: [
                {
                    instrument: { name: "acoustic grand piano", percussion: false },
                    channel: 0,
                    notes: [
                        { name: "C4", midi: 60, time: 0, duration: 0.5 },
                        { name: "E4", midi: 64, time: 0, duration: 0.5 }
                    ]
                }
            ]
        };

        await transcribeMidi(chordMidi);
        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];

        const pitchBlocks = loadedBlocks.filter(block => blockName(block) === "pitch");
        expect(pitchBlocks).toHaveLength(2);

        // connections[3] is the pitch's "next" dock. Only the last pitch of the
        // chord ends the stack.
        expect(pitchBlocks[0][4][3]).toBe(pitchBlocks[1][0]);
        expect(pitchBlocks[1][4][3]).toBeNull();
    });
    // Follow the generated Start/action connections, rather than treating array order as
    // playback order. Each Start stack has its own clock and tempo.
    const readPlayback = blocks => {
        const byIndex = new Map(blocks.map(block => [block[0], block]));
        const value = id => byIndex.get(id)[1][1].value;
        const fraction = id => {
            const divide = byIndex.get(id);
            return value(divide[4][1]) / value(divide[4][2]);
        };
        const actions = new Map(
            blocks
                .filter(block => blockName(block) === "action")
                .map(block => [value(block[4][1]), block[4][2]])
        );
        const notes = [];
        const walk = (id, clock) => {
            while (id !== null) {
                const block = byIndex.get(id);
                expect(block).toBeDefined();
                const name = blockName(block);
                if (name === "nameddo") {
                    walk(actions.get(block[1][1].value), clock);
                } else if (name === "settimbre") {
                    walk(block[4][2], clock);
                } else if (name === "tie") {
                    const first = notes.length;
                    walk(block[4][1], clock);
                    for (let i = first + 1; i < notes.length;) {
                        const previous = notes[i - 1];
                        const current = notes[i];
                        if (
                            previous.end === current.start &&
                            JSON.stringify(previous.pitches) === JSON.stringify(current.pitches)
                        ) {
                            previous.end = current.end;
                            notes.splice(i, 1);
                        } else i++;
                    }
                } else if (name === "setbpm3") {
                    clock.bpm = value(block[4][1]) * fraction(block[4][2]) * 4;
                } else if (name === "newnote") {
                    const duration = (fraction(block[4][1]) * 240) / clock.bpm;
                    const pitches = [];
                    let child = byIndex.get(block[4][2]);
                    while (child) {
                        const childName = blockName(child);
                        if (childName === "pitch") {
                            pitches.push(`${value(child[4][1])}${value(child[4][2])}`);
                        } else if (childName === "playdrum") {
                            pitches.push(value(child[4][1]));
                        }
                        child = byIndex.get(child[4][child[4].length - 1]);
                    }
                    const end = Math.round((clock.seconds + duration) * 1e8) / 1e8;
                    notes.push({ start: clock.seconds, end, pitches, voice: clock.voice });
                    clock.seconds = end;
                }
                id = block[4][block[4].length - 1];
            }
        };
        blocks
            .filter(block => blockName(block) === "start")
            .forEach((block, voice) => {
                walk(block[4][1], { seconds: 0, bpm: 120, voice });
            });
        return notes;
    };

    const attacksOf = notes =>
        notes
            .flatMap(({ start, end, pitches }) => pitches.map(pitch => [pitch, start, end]))
            .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]) || a[2] - b[2]);

    describe("meter timeline", () => {
        it("ignores a meter event whose tick conversion is not finite", async () => {
            await transcribeMidi({
                ...mockMidi,
                tracks: [mockMidi.tracks[0]],
                header: {
                    ppq: 0,
                    tempos: [],
                    timeSignatures: [{ ticks: 480, timeSignature: [3, 4] }]
                }
            });
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            expect(blocks.filter(block => blockName(block) === "meter")).toHaveLength(1);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        const { Midi } = require("@tonejs/midi");
        const importFile = async (
            signatures,
            notes,
            { tempos = [{ ticks: 0, bpm: 120 }], voices = 1, limit } = {}
        ) => {
            const file = new Midi();
            file.header.tempos = tempos;
            file.header.timeSignatures = signatures;
            file.header.update();
            for (let i = 0; i < voices; i++) {
                const track = file.addTrack();
                track.name = "Voice " + i;
                notes.forEach(note => track.addNote({ midi: 60 + i, ...note }));
            }
            await transcribeMidi(new Midi(file.toArray()), limit);
            return loadNewBlocksSpy.mock.calls[0][0];
        };
        const meterEvents = blocks => {
            const byId = new Map(blocks.map(block => [block[0], block]));
            const value = id => byId.get(id)[1][1].value;
            const fraction = id => {
                const block = byId.get(id);
                return value(block[4][1]) / value(block[4][2]);
            };
            const actions = new Map(
                blocks
                    .filter(block => blockName(block) === "action")
                    .map(block => [value(block[4][1]), block[4][2]])
            );
            const result = [];
            const walk = (id, clock) => {
                while (id !== null) {
                    const block = byId.get(id);
                    const name = blockName(block);
                    if (name === "nameddo") walk(actions.get(block[1][1].value), clock);
                    if (name === "settimbre") walk(block[4][2], clock);
                    if (name === "tie") walk(block[4][1], clock);
                    if (name === "meter")
                        result.push([
                            clock.voice,
                            clock.time,
                            value(block[4][1]),
                            1 / fraction(block[4][2])
                        ]);
                    if (name === "setbpm3")
                        clock.bpm = value(block[4][1]) * fraction(block[4][2]) * 4;
                    if (name === "newnote") clock.time += (fraction(block[4][1]) * 240) / clock.bpm;
                    id = block[4][block[4].length - 1];
                }
            };
            blocks
                .filter(block => blockName(block) === "start")
                .forEach((block, voice) => walk(block[4][1], { time: 0, bpm: 120, voice }));
            return result;
        };

        it.each([undefined, null, NaN, Infinity])(
            "preserves a valid starting meter when a later event has ticks=%s",
            async ticks => {
                const malformed = { timeSignature: [5, 4] };
                if (ticks !== undefined) malformed.ticks = ticks;
                await transcribeMidi({
                    ...mockMidi,
                    tracks: [mockMidi.tracks[0]],
                    header: {
                        ...mockMidi.header,
                        timeSignatures: [{ ticks: 0, timeSignature: [3, 4] }, malformed]
                    }
                });
                expect(meterEvents(loadNewBlocksSpy.mock.calls[0][0])).toEqual([[0, 0, 3, 4]]);
            }
        );

        it.each([false, true])(
            "splits a held note at tempo boundaries with a later meter: %s",
            withMeter =>
                importFile(
                    withMeter
                        ? [
                              { ticks: 0, timeSignature: [4, 4] },
                              { ticks: 960, timeSignature: [3, 4] }
                          ]
                        : [],
                    [{ ticks: 0, durationTicks: 1440 }],
                    {
                        tempos: [
                            { ticks: 0, bpm: 120 },
                            { ticks: 480, bpm: 60 },
                            ...(withMeter ? [] : [{ ticks: 960, bpm: 90 }])
                        ]
                    }
                ).then(blocks => {
                    const notes = blocks.filter(block => blockName(block) === "newnote");
                    const byId = new Map(blocks.map(block => [block[0], block]));
                    expect(notes).toHaveLength(3);
                    const values = notes.map(note => {
                        const divide = byId.get(note[4][1]);
                        return (
                            byId.get(divide[4][1])[1][1].value / byId.get(divide[4][2])[1][1].value
                        );
                    });
                    values.forEach(value => expect(value).toBeCloseTo(0.25, 2));
                    expect(blocks.filter(block => blockName(block) === "tie")).toHaveLength(1);
                    expect(notes.map(note => !!note[1][1].midiMeterContinuation)).toEqual([
                        false,
                        true,
                        false
                    ]);
                    if (withMeter)
                        expect(meterEvents(blocks)).toEqual([
                            [0, 0, 4, 4],
                            [0, 1.5, 3, 4]
                        ]);
                })
        );

        it("preserves a leading rest split by a tempo change", async () => {
            const blocks = await importFile([], [{ ticks: 384, durationTicks: 480 }], {
                tempos: [
                    { ticks: 0, bpm: 120 },
                    { ticks: 288, bpm: 60 }
                ]
            });
            const notes = readPlayback(blocks);
            const pitch = notes.find(note => note.pitches.length);
            expect(pitch.start).toBeCloseTo(0.5, 5);
            expect(blocks.filter(block => blockName(block) === "tie")).toHaveLength(0);
        });

        it.each([
            [0, 4],
            [4, 4]
        ])(
            "ignores an invalid or redundant early meter %j and keeps staggered attacks separate",
            async (numerator, denominator) => {
                const blocks = await importFile(
                    [{ ticks: 2, timeSignature: [numerator, denominator] }],
                    [
                        { midi: 60, ticks: 480, durationTicks: 480 },
                        { midi: 64, ticks: 481, durationTicks: 479 }
                    ]
                );
                const attacks = attacksOf(readPlayback(blocks));
                expect(attacks.map(([pitch]) => pitch)).toEqual(["C4", "E4"]);
                expect(attacks[0][1]).toBe(0.5);
                expect(attacks[1][1]).toBeCloseTo(481 / 960, 8);
                expect(meterEvents(blocks)).toEqual([
                    [0, 0, 4, 4],
                    [1, 0, 4, 4]
                ]);
            }
        );

        it.each([
            [480, 1],
            [481, 3]
        ])(
            "uses the exact tempo boundaries with a change back at tick %i and a limit of %i",
            async (returnTick, limit) => {
                const blocks = await importFile([], [{ ticks: 0, durationTicks: 3840 }], {
                    tempos: [
                        { ticks: 0, bpm: 120 },
                        { ticks: 480, bpm: 60 },
                        { ticks: returnTick, bpm: 120 }
                    ],
                    limit: String(limit)
                });
                expect(blocks.filter(block => blockName(block) === "newnote")).toHaveLength(limit);
                const attacks = attacksOf(readPlayback(blocks));
                expect(attacks).toHaveLength(1);
                expect(attacks[0][2]).toBeCloseTo(4 + (returnTick - 480) / 960, 7);
                expect(activity.textMsg).not.toHaveBeenCalled();
            }
        );

        it("keeps a preceding note and a tempo-split tie on the same clock", async () => {
            const blocks = await importFile(
                [],
                [
                    { midi: 60, ticks: 0, durationTicks: 288 },
                    { midi: 62, ticks: 288, durationTicks: 1152 },
                    { midi: 64, ticks: 1440, durationTicks: 480 }
                ],
                {
                    tempos: [
                        { ticks: 0, bpm: 120 },
                        { ticks: 480, bpm: 60 }
                    ]
                }
            );
            expect(readPlayback(blocks).map(({ start, end }) => [start, end])).toEqual([
                [0, 0.3],
                [0.3, 2.5],
                [2.5, 3.5]
            ]);
        });

        it.each([0, 1, 2, 3])(
            "keeps a meter at tick 2 aligned with a held note starting at tick %s",
            async start => {
                const blocks = await importFile(
                    [{ ticks: 2, timeSignature: [3, 4] }],
                    [{ ticks: start, durationTicks: 480 }]
                );
                const meters = meterEvents(blocks);
                expect(meters.map(meter => meter.slice(2))).toEqual([
                    [4, 4],
                    [3, 4]
                ]);
                expect(meters[1][1]).toBeCloseTo(2 / 960, 5);
                const notes = readPlayback(blocks).filter(note => note.pitches.length);
                expect(notes).toHaveLength(1);
                expect(notes[0].start).toBeCloseTo(start / 960, 5);
                expect(notes[0].end).toBeCloseTo((start + 480) / 960, 5);
                expect(findUnreciprocatedConnections(blocks)).toEqual([]);
            }
        );

        it("does not spend the note limit on repeated equal-BPM events", async () => {
            const blocks = await importFile(
                [],
                [
                    { ticks: 0, durationTicks: 3840 },
                    { midi: 64, ticks: 3840, durationTicks: 480 }
                ],
                {
                    tempos: [0, 960, 1920, 2880].map(ticks => ({ ticks, bpm: 120 })),
                    limit: "2"
                }
            );
            expect(readPlayback(blocks).map(({ start, end }) => [start, end])).toEqual([
                [0, 4],
                [4, 4.5]
            ]);
            expect(activity.textMsg).not.toHaveBeenCalled();
            expect(blocks.filter(block => blockName(block) === "tie")).toHaveLength(0);
        });

        it("preserves long fragments and the following attack across a tempo change", async () => {
            const blocks = await importFile(
                [],
                [
                    { ticks: 0, durationTicks: 6720 },
                    { midi: 64, ticks: 6720, durationTicks: 480 }
                ],
                {
                    tempos: [
                        { ticks: 0, bpm: 120 },
                        { ticks: 3840, bpm: 60 }
                    ]
                }
            );
            expect(
                readPlayback(blocks).map(({ start, end, pitches }) => [start, end, pitches])
            ).toEqual([
                [0, 10, ["C4"]],
                [10, 11, ["E4"]]
            ]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("keeps a multi-fragment tie in one action across the sixteen-second boundary", async () => {
            const blocks = await importFile(
                [],
                [
                    { ticks: 0, durationTicks: 24000 },
                    { midi: 64, ticks: 24000, durationTicks: 480 }
                ],
                {
                    tempos: [
                        { ticks: 0, bpm: 120 },
                        { ticks: 14400, bpm: 60 },
                        { ticks: 16320, bpm: 120 }
                    ]
                }
            );
            const byId = new Map(blocks.map(block => [block[0], block]));
            const ties = blocks.filter(block => blockName(block) === "tie");
            expect(ties).toHaveLength(1);
            const actionFor = block => {
                while (block && blockName(block) !== "action") block = byId.get(block[4][0]);
                return block?.[0];
            };
            const tiedNotes = blocks.filter(block => blockName(block) === "newnote").slice(0, 3);
            expect(new Set(tiedNotes.map(actionFor))).toEqual(new Set([actionFor(ties[0])]));
            expect(
                readPlayback(blocks).map(({ start, end, pitches }) => [start, end, pitches])
            ).toEqual([
                [0, 27, ["C4"]],
                [27, 27.5, ["E4"]]
            ]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("keeps tied pitch spelling while independent notes adopt the new key", async () => {
            const file = new Midi();
            file.header.tempos = [
                { ticks: 0, bpm: 120 },
                { ticks: 480, bpm: 60 }
            ];
            file.header.keySignatures = [
                { ticks: 0, key: "C", scale: "major" },
                { ticks: 480, key: "F", scale: "major" }
            ];
            file.header.update();
            const track = file.addTrack();
            track.addNote({ midi: 61, ticks: 0, durationTicks: 960 });
            track.addNote({ midi: 61, ticks: 960, durationTicks: 480 });
            const parsed = new Midi(file.toArray());
            // @tonejs/midi's writer omits key names; supply the parsed header shape
            // used by the importer, as in the key-signature fixtures below.
            parsed.header.keySignatures = file.header.keySignatures;
            await transcribeMidi(parsed);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            expect(
                readPlayback(blocks).map(({ start, end, pitches }) => [start, end, pitches])
            ).toEqual([
                [0, 1.5, ["C#4"]],
                [1.5, 2.5, ["D♭4"]]
            ]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("uses the last conflicting meter at each tick in every voice", async () => {
            const blocks = await importFile(
                [
                    { ticks: 0, timeSignature: [3, 4] },
                    { ticks: 0, timeSignature: [5, 4] },
                    { ticks: 960, timeSignature: [2, 4] },
                    { ticks: 960, timeSignature: [6, 8] }
                ],
                Array.from({ length: 4 }, (_, i) => ({ ticks: i * 480, durationTicks: 480 })),
                { voices: 2 }
            );
            expect(meterEvents(blocks)).toEqual([
                [0, 0, 5, 4],
                [0, 1, 6, 8],
                [1, 0, 5, 4],
                [1, 1, 6, 8]
            ]);
        });

        it("applies a later meter at its position in every voice", async () => {
            const blocks = await importFile(
                [
                    { ticks: 0, timeSignature: [4, 4] },
                    { ticks: 1920, timeSignature: [3, 8] }
                ],
                Array.from({ length: 7 }, (_, i) => ({ ticks: i * 480, durationTicks: 480 })),
                { voices: 2 }
            );
            expect(meterEvents(blocks)).toEqual([
                [0, 0, 4, 4],
                [0, 2, 3, 8],
                [1, 0, 4, 4],
                [1, 2, 3, 8]
            ]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
            expect(
                readPlayback(blocks)
                    .filter(note => note.voice === 0)
                    .at(-1).end
            ).toBe(3.5);
        });

        it("retains default 4/4 until a delayed meter event, including in a rest", async () => {
            const blocks = await importFile(
                [{ ticks: 960, timeSignature: [6, 8] }],
                [{ ticks: 1920, durationTicks: 480 }]
            );
            expect(meterEvents(blocks)).toEqual([
                [0, 0, 4, 4],
                [0, 1, 6, 8]
            ]);
            expect(readPlayback(blocks).find(note => note.pitches.length).start).toBe(2);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("ties a held note across meter changes without losing its duration", async () => {
            const blocks = await importFile(
                [
                    { ticks: 0, timeSignature: [4, 4] },
                    { ticks: 480, timeSignature: [3, 4] },
                    { ticks: 960, timeSignature: [6, 8] }
                ],
                [{ ticks: 0, durationTicks: 1920 }]
            );
            expect(meterEvents(blocks)).toEqual([
                [0, 0, 4, 4],
                [0, 0.5, 3, 4],
                [0, 1, 6, 8]
            ]);
            expect(blocks.filter(block => blockName(block) === "tie")).toHaveLength(1);
            expect(readPlayback(blocks).map(note => [note.start, note.end])).toEqual([[0, 2]]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("keeps tempo and denominator changes aligned", async () => {
            const blocks = await importFile(
                [
                    { ticks: 0, timeSignature: [4, 4] },
                    { ticks: 960, timeSignature: [6, 8] }
                ],
                [
                    { ticks: 0, durationTicks: 960 },
                    { ticks: 960, durationTicks: 960 }
                ],
                {
                    tempos: [
                        { ticks: 0, bpm: 120 },
                        { ticks: 960, bpm: 60 }
                    ]
                }
            );
            expect(meterEvents(blocks)).toEqual([
                [0, 0, 4, 4],
                [0, 1, 6, 8]
            ]);
            expect(readPlayback(blocks).map(note => [note.start, note.end])).toEqual([
                [0, 1],
                [1, 3]
            ]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("does not leave an incomplete tie when the note limit is reached", async () => {
            const blocks = await importFile(
                [{ ticks: 480, timeSignature: [3, 4] }],
                [{ ticks: 0, durationTicks: 960 }],
                { limit: 1 }
            );
            expect(blocks.filter(block => blockName(block) === "tie")).toHaveLength(0);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it.each([false, true])(
            "reports truncation with a string limit and earlier note=%s",
            async earlierNote => {
                const file = new Midi();
                file.header.setTempo(120);
                const start = earlierNote ? 480 : 0;
                file.header.timeSignatures = Array.from({ length: 100 }, (_, i) => ({
                    ticks: start + 480 * (i + 1),
                    timeSignature: [i % 2 === 0 ? 3 : 4, 4]
                }));
                file.header.update();
                const track = file.addTrack();
                if (earlierNote) track.addNote({ midi: 60, ticks: 0, durationTicks: 480 });
                track.addNote({ midi: 62, ticks: start, durationTicks: 480 * 101 });
                file.addTrack().addNote({ midi: 64, ticks: 0, durationTicks: 480 });

                await transcribeMidi(new Midi(file.toArray()), "100");
                const blocks = loadNewBlocksSpy.mock.calls[0][0];
                expect(activity.textMsg).toHaveBeenCalledTimes(1);
                expect(activity.textMsg).toHaveBeenCalledWith(
                    "MIDI file is too large. Generating only 100 noteblocks"
                );
                expect(blocks.filter(block => blockName(block) === "tie")).toHaveLength(0);
                expect(readPlayback(blocks).flatMap(note => note.pitches)).toEqual(
                    earlierNote ? ["C4"] : []
                );
            }
        );

        it("imports the complete split note at the exact note limit", async () => {
            const blocks = await importFile(
                [{ ticks: 480, timeSignature: [3, 4] }],
                [{ ticks: 0, durationTicks: 960 }],
                { limit: 2 }
            );
            expect(blocks.filter(block => blockName(block) === "tie")).toHaveLength(1);
            expect(readPlayback(blocks).map(note => [note.start, note.end])).toEqual([[0, 1]]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });
    });

    describe("polyphonic note boundaries", () => {
        const { Midi } = require("@tonejs/midi");

        const importNotes = async notes => {
            const file = new Midi();
            file.header.setTempo(120);
            const track = file.addTrack();
            notes.forEach(([midi, start, end]) => {
                track.addNote({ midi, time: start, duration: end - start });
            });
            const parsed = new Midi(file.toArray());
            await transcribeMidi(parsed, 1000);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            const playback = readPlayback(blocks);
            const boundaries = [...new Set([0, ...playback.flatMap(n => [n.start, n.end])])].sort(
                (a, b) => a - b
            );
            const events = boundaries
                .slice(0, -1)
                .map((start, index) => [
                    boundaries[index + 1] - start,
                    playback.filter(n => n.start <= start && n.end > start).flatMap(n => n.pitches)
                ]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
            return { events, blocks, parsed, playback };
        };

        it("attacks a held note once while a shorter note enters and leaves", async () => {
            const { playback, blocks } = await importNotes([
                [60, 0, 2],
                [64, 0.5, 1]
            ]);
            expect(attacksOf(playback)).toEqual([
                ["C4", 0, 2],
                ["E4", 0.5, 1]
            ]);
            expect(blocks.filter(b => blockName(b) === "start")).toHaveLength(2);
        });

        it("keeps a sustained chord while another voice plays repeated notes", async () => {
            const { playback } = await importNotes([
                [60, 0, 2],
                [67, 0, 2],
                [64, 0.5, 1],
                [64, 1, 1.5]
            ]);
            expect(attacksOf(playback)).toEqual([
                ["C4", 0, 2],
                ["G4", 0, 2],
                ["E4", 0.5, 1],
                ["E4", 1, 1.5]
            ]);
        });

        it("keeps the same-pitch reattack at a shared end/start boundary", async () => {
            const { playback } = await importNotes([
                [60, 0, 1],
                [60, 1, 2],
                [64, 0.5, 1.5]
            ]);
            expect(attacksOf(playback)).toEqual([
                ["C4", 0, 1],
                ["E4", 0.5, 1.5],
                ["C4", 1, 2]
            ]);
        });

        it("keeps independent voices aligned across tempo changes and nonstandard gaps", async () => {
            const file = new Midi();
            file.header.tempos = [
                { ticks: 0, bpm: 120 },
                { ticks: 480, bpm: 60 }
            ];
            file.header.update();
            const track = file.addTrack();
            track.addNote({ midi: 60, ticks: 0, durationTicks: 1440 });
            track.addNote({ midi: 64, ticks: 240, durationTicks: 240 });
            track.addNote({ midi: 67, ticks: 600, durationTicks: 240 });
            track.addNote({ midi: 69, ticks: 960, durationTicks: 240 });
            const decoded = new Midi(file.toArray());
            await transcribeMidi(decoded, 1000);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            expect(attacksOf(readPlayback(blocks))).toEqual([
                ["C4", 0, 2.5],
                ["E4", 0.25, 0.5],
                ["G4", 0.75, 1.25],
                ["A4", 1.5, 2]
            ]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("keeps a long held note and a late voice entry at their full lengths", async () => {
            const { playback } = await importNotes([
                [60, 0, 8],
                [64, 4, 4.5]
            ]);
            expect(attacksOf(playback)).toEqual([
                ["C4", 0, 8],
                ["E4", 4, 4.5]
            ]);
        });

        it("copies the source track's instrument and name to its extra voices", async () => {
            const { blocks } = await importNotes([
                [60, 0, 2],
                [64, 0.5, 1]
            ]);
            const byIndex = new Map(blocks.map(b => [b[0], b]));
            expect(instrumentsOf(blocks)).toEqual(["piano", "piano"]);
            expect(
                blocks
                    .filter(b => blockName(b) === "setturtlename2")
                    .map(b => byIndex.get(b[4][1])[1][1].value)
            ).toEqual(["track0 voice 1", "track0 voice 2"]);
        });

        it("does not restart a held drum when another drum is struck", async () => {
            const file = new Midi();
            file.header.setTempo(120);
            const track = file.addTrack();
            track.channel = 9;
            track.addNote({ midi: 38, time: 0, duration: 2 });
            track.addNote({ midi: 36, time: 0.5, duration: 0.5 });
            track.addNote({ midi: 41, time: 0.5, duration: 0.5 });
            await transcribeMidi(new Midi(file.toArray()), 1000);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            expect(attacksOf(readPlayback(blocks))).toEqual([
                ["snare drum", 0, 2],
                ["kick drum", 0.5, 1],
                ["tom tom", 0.5, 1]
            ]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it.each([0, 1, 2, 3, 4, 5, 6])(
            "honours a %i note-block limit across voices without orphaned stacks",
            async limit => {
                const file = new Midi();
                file.header.setTempo(120);
                const track = file.addTrack();
                track.addNote({ midi: 60, time: 0, duration: 2 });
                track.addNote({ midi: 64, time: 0.5, duration: 0.5 });
                track.addNote({ midi: 67, time: 0.75, duration: 0.5 });
                await transcribeMidi(new Midi(file.toArray()), limit);
                const blocks = loadNewBlocksSpy.mock.calls[0][0];
                expect(blocks.filter(b => blockName(b) === "newnote")).toHaveLength(
                    Math.min(limit, 5)
                );
                expect(findUnreciprocatedConnections(blocks)).toEqual([]);
                expect(blocks.every((block, index) => block[0] === index)).toBe(true);
                // An action starts with its first note, or the volume it plays at.
                for (const action of blocks.filter(b => blockName(b) === "action")) {
                    expect(["newnote", "setsynthvolume"]).toContain(
                        blockName(blocks[action[4][2]])
                    );
                }
                const attacks = attacksOf(readPlayback(blocks));
                expect(attacks.length).toBeLessThanOrEqual(3);
                expect(new Set(attacks.map(a => a[0])).size).toBe(attacks.length);
            }
        );

        it.each([
            [
                "a later note outlasting the held note",
                [
                    [60, 0, 4],
                    [64, 1, 2],
                    [67, 3, 5]
                ],
                [
                    [1, ["C4"]],
                    [1, ["C4", "E4"]],
                    [1, ["C4"]],
                    [1, ["C4", "G4"]],
                    [1, ["G4"]]
                ]
            ],
            [
                "nested overlaps that begin before the previous tail",
                [
                    [60, 0, 4],
                    [64, 1, 3],
                    [67, 2, 4]
                ],
                [
                    [1, ["C4"]],
                    [1, ["C4", "E4"]],
                    [1, ["C4", "E4", "G4"]],
                    [1, ["C4", "G4"]]
                ]
            ],
            [
                "unequal-length notes starting together",
                [
                    [60, 0, 2],
                    [64, 0, 1]
                ],
                [
                    [1, ["C4", "E4"]],
                    [1, ["C4"]]
                ]
            ],
            [
                "a chord with identical start and end times",
                [
                    [60, 0, 1],
                    [64, 0, 1],
                    [67, 0, 1]
                ],
                [[1, ["C4", "E4", "G4"]]]
            ],
            [
                "a note ending exactly when the next begins",
                [
                    [60, 0, 1],
                    [64, 1, 2]
                ],
                [
                    [1, ["C4"]],
                    [1, ["E4"]]
                ]
            ],
            [
                "independent overlapping instances of the same pitch",
                [
                    [60, 0, 2],
                    [60, 1, 3]
                ],
                [
                    [1, ["C4"]],
                    [1, ["C4", "C4"]],
                    [1, ["C4"]]
                ]
            ],
            [
                "leading silence and gaps after a chord",
                [
                    [60, 1, 2],
                    [64, 1, 2],
                    [67, 3, 4]
                ],
                [
                    [1, []],
                    [1, ["C4", "E4"]],
                    [1, []],
                    [1, ["G4"]]
                ]
            ],
            [
                "zero-duration notes before leading silence",
                [
                    [60, 0, 0],
                    [64, 1, 2]
                ],
                [
                    [1, []],
                    [1, ["E4"]]
                ]
            ]
        ])(
            "preserves %s through MIDI decoding and block generation",
            async (_, notes, expected) => {
                const { events, playback, parsed } = await importNotes(notes);
                expect(events).toEqual(expected);
                expect(attacksOf(playback)).toEqual(
                    parsed.tracks[0].notes
                        .filter(note => note.durationTicks > 0)
                        .map(note => [note.name, note.time, note.time + note.duration])
                        .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]) || a[2] - b[2])
                );
            }
        );

        it("keeps a staggered attack separate from a chord within the same centisecond", async () => {
            const file = new Midi();
            file.header.setTempo(120);
            const track = file.addTrack();
            // C and G start together. E starts three ticks (3.125 ms) later.
            for (const [midi, ticks] of [
                [60, 96],
                [67, 96],
                [64, 99]
            ]) {
                track.addNote({ midi, ticks, durationTicks: 288 });
            }

            await transcribeMidi(new Midi(file.toArray()));
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            expect(blocks.filter(b => blockName(b) === "start")).toHaveLength(2);
            expect(attacksOf(readPlayback(blocks))).toEqual([
                ["C4", 0.1, 0.4],
                ["G4", 0.1, 0.4],
                ["E4", 0.103125, 0.403125]
            ]);
        });

        it("does not create an empty action or start stack for a track with no playable notes", async () => {
            const { events, blocks } = await importNotes([[60, 0, 0]]);
            expect(events).toEqual([]);
            expect(blocks).toEqual([]);
        });

        it("preserves overlapping notes and valid connections across action chunks", async () => {
            const notes = Array.from({ length: 60 }, (_, index) => [
                60 + (index % 12),
                index * 0.5,
                index * 0.5 + 1
            ]);
            const { events, blocks, parsed, playback } = await importNotes(notes);
            expect(attacksOf(playback)).toEqual(
                parsed.tracks[0].notes.map(note => [
                    note.name,
                    note.time,
                    note.time + note.duration
                ])
            );
            expect(blocks.every((block, index) => block[0] === index)).toBe(true);
            expect(blocks.filter(block => blockName(block) === "action").length).toBeGreaterThan(1);
            expect(events).toHaveLength(61);
            events.forEach(([duration, pitches], index) => {
                const start = index * 0.5;
                expect(duration).toBe(0.5);
                expect([...pitches].sort()).toEqual(
                    parsed.tracks[0].notes
                        .filter(note => note.time <= start && note.time + note.duration > start)
                        .map(note => note.name)
                        .sort()
                );
            });
        });

        it("skips an unplayable track without mixing subsequent tracks or their instruments", async () => {
            const file = new Midi();
            file.header.setTempo(120);
            file.addTrack().addNote({ midi: 60, time: 0, duration: 0 });
            const piano = file.addTrack();
            piano.instrument.number = 0;
            piano.addNote({ midi: 60, time: 0, duration: 2 });
            piano.addNote({ midi: 64, time: 1, duration: 2 });
            const guitar = file.addTrack();
            guitar.instrument.number = 24;
            guitar.addNote({ midi: 67, time: 0, duration: 1 });
            await transcribeMidi(new Midi(file.toArray()), 1000);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
            expect(blocks.filter(block => blockName(block) === "start")).toHaveLength(3);
            expect(instrumentsOf(blocks)).toEqual(["piano", "piano", "guitar"]);
            expect(blocks.filter(block => blockName(block) === "newnote")).toHaveLength(4);
            expect(
                blocks
                    .filter(block => blockName(block) === "notename")
                    .map(block => block[1][1].value)
            ).toEqual(["C", "E", "G"]);
        });

        it("preserves active pitches for 100 deterministic overlapping tracks", async () => {
            let seed = 12345;
            const random = limit => {
                seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
                return seed % limit;
            };
            for (let example = 0; example < 100; example++) {
                loadNewBlocksSpy.mockClear();
                const notes = Array.from({ length: 6 }, (_, index) => {
                    const start = random(5) * 0.5;
                    return [60 + index, start, start + (1 + random(4)) * 0.5];
                });
                const { events, parsed, playback } = await importNotes(notes);
                expect(attacksOf(playback)).toEqual(
                    parsed.tracks[0].notes
                        .map(note => [note.name, note.time, note.time + note.duration])
                        .sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]) || a[2] - b[2])
                );
                const source = parsed.tracks[0].notes;
                const boundaries = [
                    ...new Set([
                        0,
                        ...source.flatMap(note => [note.time, note.time + note.duration])
                    ])
                ].sort((a, b) => a - b);
                const expected = boundaries.slice(0, -1).map((start, index) => {
                    const end = boundaries[index + 1];
                    const pitches = source
                        .filter(note => note.time <= start && note.time + note.duration > start)
                        .map(note => note.name)
                        .sort();
                    return [end - start, pitches];
                });
                expect(
                    events.map(([duration, pitches]) => [duration, [...pitches].sort()])
                ).toEqual(expected);
            }
        });
    });

    describe("tempo and note values", () => {
        const { Midi } = require("@tonejs/midi");
        const PPQ = 480;
        const patternFile = (format, tracks) =>
            Uint8Array.from(
                require("midi-file").writeMidi({
                    header: { format, numTracks: tracks.length, ticksPerBeat: PPQ },
                    tracks: tracks.map(events => [
                        ...events,
                        { deltaTime: 0, meta: true, type: "endOfTrack" }
                    ])
                })
            );
        const pedal = (deltaTime, value, channel = 0) => ({
            deltaTime,
            type: "controller",
            channel,
            controllerType: 64,
            value
        });
        const on = (deltaTime, noteNumber = 60, channel = 0) => ({
            deltaTime,
            type: "noteOn",
            channel,
            noteNumber,
            velocity: 100
        });
        const off = (deltaTime, noteNumber = 60, channel = 0) => ({
            deltaTime,
            type: "noteOff",
            channel,
            noteNumber,
            velocity: 0
        });

        it.each([1, 2])("scopes pedal state and restrikes for MIDI format %i", async format => {
            const source = patternFile(format, [
                [pedal(0, 127), on(0), off(480), pedal(1440, 0)],
                [on(0), off(480)],
                [on(960), off(480)]
            ]);
            const blocks = await importBlocks(new Midi(source), source);
            expect(
                readPlayback(blocks)
                    .filter(note => note.pitches.length > 0)
                    .map(({ start, end, pitches }) => [start, end, pitches])
            ).toEqual(
                format === 2
                    ? [
                          [0, 2, ["C4"]],
                          [0, 0.5, ["C4"]],
                          [1, 1.5, ["C4"]]
                      ]
                    : [
                          [0, 1, ["C4"]],
                          [0, 1, ["C4"]],
                          [1, 2, ["C4"]]
                      ]
            );
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("keeps format-0 channel isolation when one source track is split", async () => {
            const source = patternFile(0, [
                [pedal(0, 127), on(0), on(0, 64, 1), off(480), off(0, 64, 1), pedal(1440, 0)]
            ]);
            const blocks = await importBlocks(new Midi(source), source);
            expect(
                readPlayback(blocks)
                    .filter(note => note.pitches.length > 0)
                    .map(({ end, pitches }) => [end, pitches])
            ).toEqual([
                [2, ["C4"]],
                [0.5, ["E4"]]
            ]);
        });

        it.each([1, 2])("bounds an unreleased pedal within MIDI format %i", async format => {
            const source = patternFile(format, [
                [pedal(0, 127), on(0), off(480)],
                [on(0, 64), off(3840, 64)]
            ]);
            const blocks = await importBlocks(new Midi(source), source);
            expect(
                readPlayback(blocks)
                    .filter(note => note.pitches.length > 0)
                    .map(({ end, pitches }) => [end, pitches])
            ).toEqual([
                [format === 2 ? 0.5 : 4, ["C4"]],
                [4, ["E4"]]
            ]);
        });

        it("keeps format-2 pattern identity through channel and program splitting", async () => {
            const source = patternFile(2, [
                [
                    pedal(0, 127, 1),
                    on(0, 60, 1),
                    on(0, 64),
                    off(480, 60, 1),
                    off(0, 64),
                    { deltaTime: 0, type: "programChange", channel: 1, programNumber: 10 },
                    on(0, 67, 1),
                    off(480, 67, 1),
                    pedal(960, 0, 1)
                ],
                [],
                [on(0, 60, 1), off(480, 60, 1)]
            ]);
            const parsed = new Midi(source);
            expect(parsed.tracks).toHaveLength(5);
            const original = parsed.toJSON();
            const originalBytes = source.slice();
            const blocks = await importBlocks(parsed, source);
            expect(parsed.toJSON()).toEqual(original);
            expect(source).toEqual(originalBytes);
            expect(
                readPlayback(blocks)
                    .filter(note => note.pitches.length > 0)
                    .map(({ start, end, pitches }) => [start, end, pitches])
            ).toEqual([
                [0, 2, ["C4"]],
                [0, 0.5, ["E4"]],
                [0.5, 2, ["G4"]],
                [0, 0.5, ["C4"]]
            ]);
        });

        it.each([-1, 0, 1])("compares pedal-down to note-off in ticks: offset=%i", async offset => {
            const midi = new Midi();
            const track = midi.addTrack();
            track.addNote({ midi: 60, ticks: 222, durationTicks: 805 - 222 });
            track.addCC({ number: 64, ticks: 805 + offset, value: 1 });
            track.addCC({ number: 64, ticks: 1920, value: 0 });
            const source = midi.toArray();
            const blocks = await importBlocks(new Midi(source), source);
            expect(
                readPlayback(blocks)
                    .filter(note => note.pitches.length > 0)
                    .map(({ start, end }) => [start, end])
            ).toEqual([[0.23125, offset <= 0 ? 2 : 0.83854167]]);
        });

        it("keeps the seconds-based path for notes without tick positions", async () => {
            const file = {
                header: { ppq: PPQ, tempos: [], timeSignatures: [] },
                tracks: [
                    {
                        channel: 0,
                        instrument: { name: "piano", number: 0, percussion: false },
                        notes: [{ name: "C4", midi: 60, time: 0.25, duration: 0.5 }],
                        controlChanges: {
                            64: [
                                { time: 0.75, value: 1 },
                                { time: 2, value: 0 }
                            ]
                        }
                    }
                ]
            };
            const blocks = await importBlocks(file);
            expect(
                readPlayback(blocks)
                    .filter(note => note.pitches.length > 0)
                    .map(({ start, end }) => [start, end])
            ).toEqual([[0.25, 2]]);
        });

        it.each(
            [
                ["meta", [255, 1, 1, 65]],
                ["SysEx", [240, 1, 247]],
                ["escape", [247, 1, 1]]
            ].flatMap(([name, boundary]) => [
                [name, boundary, false],
                [name, boundary, true]
            ])
        )(
            "requires a new status after %s: boundary=%j, explicit=%s",
            async (name, boundary, explicit) => {
                const base = patternFile(1, [[on(0), off(480)]]);
                const events = [
                    0,
                    176,
                    64,
                    127,
                    0,
                    ...boundary,
                    0,
                    ...(explicit ? [176] : []),
                    64,
                    0,
                    0,
                    255,
                    47,
                    0
                ];
                const source = Uint8Array.from([
                    ...base,
                    77,
                    84,
                    114,
                    107,
                    0,
                    0,
                    0,
                    events.length,
                    ...events
                ]);
                new DataView(source.buffer).setUint16(10, 2);
                const parsed = new Midi(source); // The dependency accepts the invalid running-status form.
                if (!explicit)
                    await expect(transcribeMidi(parsed, 100, source)).rejects.toThrow(
                        "Missing MIDI running status"
                    );
                else {
                    const blocks = await importBlocks(parsed, source);
                    expect(
                        readPlayback(blocks)
                            .filter(note => note.pitches.length > 0)
                            .map(note => note.end)
                    ).toEqual([0.5]);
                }
            }
        );

        it("prepares note timing once across many same-channel tracks despite a low output limit", async () => {
            const midi = new Midi();
            let reads = 0;
            for (let i = 0; i < 256; i++) {
                const track = midi.addTrack();
                for (let n = 0; n < 100; n++) {
                    track.addNote({ midi: 60, ticks: n * 480, durationTicks: 240 });
                    const note = track.notes[n];
                    const time = note.time;
                    Object.defineProperty(note, "time", {
                        get: () => {
                            reads++;
                            return time;
                        }
                    });
                }
            }
            midi.tracks[0].addCC({ number: 64, ticks: 0, value: 1 });
            midi.tracks[0].addCC({ number: 64, ticks: 48000, value: 0 });
            await transcribeMidi(midi, 100);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            expect(readPlayback(blocks).filter(note => note.pitches.length > 0)).toHaveLength(100);
            expect(reads).toBeLessThanOrEqual(256 * 100 * 4);
        });

        it("rejects a format-2 source that does not match the parsed track list", async () => {
            const source = patternFile(2, [[on(0), off(480)]]);
            const parsed = new Midi(source);
            parsed.tracks.push(parsed.tracks[0]);
            await expect(transcribeMidi(parsed, 100, source)).rejects.toThrow(
                "MIDI source track mapping mismatch"
            );
        });

        it.each([1, 2])(
            "tracks format-2 splits introduced by channel-prefix metadata: channel %i",
            async channel => {
                const source = patternFile(2, [
                    [
                        { deltaTime: 0, meta: true, type: "channelPrefix", channel },
                        pedal(0, 127, 1),
                        on(0, 60, 1),
                        off(480, 60, 1),
                        pedal(1440, 0, 1)
                    ],
                    [on(0, 64), off(480, 64)]
                ]);
                const parsed = new Midi(source);
                expect(parsed.tracks).toHaveLength(channel === 1 ? 2 : 3);
                const blocks = await importBlocks(parsed, source);
                expect(
                    readPlayback(blocks)
                        .filter(note => note.pitches.length > 0)
                        .map(({ end, pitches }) => [end, pitches])
                ).toEqual([
                    [2, ["C4"]],
                    [0.5, ["E4"]]
                ]);
            }
        );

        it("uses notes beyond the output limit to bound an unreleased pedal", async () => {
            const midi = new Midi();
            const first = midi.addTrack();
            first.addNote({ midi: 60, time: 0, duration: 0.5 });
            first.addCC({ number: 64, ticks: 0, value: 1 });
            midi.addTrack().addNote({ midi: 64, time: 10, duration: 1 });
            await transcribeMidi(midi, 1);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            expect(
                readPlayback(blocks)
                    .filter(note => note.pitches.length > 0)
                    .map(({ start, end, pitches }) => [start, end, pitches])
            ).toEqual([[0, 11, ["C4"]]]);
        });

        it.each(["padding", "uncounted track"])("ignores trailing MIDI %s", async trailing => {
            const midi = new Midi();
            midi.addTrack().addNote({ midi: 60, ticks: 0, durationTicks: 480 });
            const controller = new Midi();
            const track = controller.addTrack();
            track.addCC({ number: 64, ticks: 0, value: 1 });
            track.addCC({ number: 64, ticks: 1920, value: 0 });
            const { parseMidi, writeMidi } = require("midi-file");
            const extra = parseMidi(controller.toArray());
            extra.header.format = 0;
            extra.header.numTracks = 1;
            extra.tracks = [extra.tracks[1]];
            const suffix = trailing === "padding" ? [0] : writeMidi(extra).slice(14);
            const source = Uint8Array.from([...midi.toArray(), ...suffix]);
            const blocks = await importBlocks(new Midi(source), source);
            expect(
                readPlayback(blocks)
                    .filter(note => note.pitches.length > 0)
                    .map(({ end, pitches }) => [end, pitches])
            ).toEqual([[0.5, ["C4"]]]);
        });

        it.each(["missing", "wrong tag"])("rejects a counted track that is %s", async problem => {
            const midi = new Midi();
            midi.addTrack().addNote({ midi: 60, ticks: 0, durationTicks: 480 });
            const source = midi.toArray();
            const parsed = new Midi(source);
            const view = new DataView(source.buffer, source.byteOffset, source.byteLength);
            if (problem === "missing") view.setUint16(10, view.getUint16(10) + 1);
            else view.setUint32(14, 0x4a554e4b);
            await expect(transcribeMidi(parsed, 100, source)).rejects.toThrow(
                problem === "missing" ? "Truncated MIDI track" : "Invalid MIDI track tag"
            );
        });

        it("uses every source channel to bound an unreleased pedal after Tone drops track zero", async () => {
            const { writeMidi } = require("midi-file");
            const end = { deltaTime: 0, meta: true, type: "endOfTrack" };
            const source = Uint8Array.from(
                writeMidi({
                    header: { format: 1, numTracks: 3, ticksPerBeat: 480 },
                    tracks: [
                        [
                            {
                                deltaTime: 1920,
                                type: "controller",
                                channel: 1,
                                controllerType: 64,
                                value: 0
                            },
                            end
                        ],
                        [
                            {
                                deltaTime: 0,
                                type: "controller",
                                channel: 0,
                                controllerType: 64,
                                value: 127
                            },
                            end
                        ],
                        [
                            {
                                deltaTime: 0,
                                type: "noteOn",
                                channel: 0,
                                noteNumber: 60,
                                velocity: 100
                            },
                            {
                                deltaTime: 480,
                                type: "noteOff",
                                channel: 0,
                                noteNumber: 60,
                                velocity: 0
                            },
                            end
                        ]
                    ]
                })
            );
            const parsed = new Midi(source);
            expect(
                parsed.tracks
                    .flatMap(track => track.controlChanges[64] || [])
                    .map(event => event.ticks)
            ).toEqual([0]);
            const blocks = await importBlocks(parsed, source);
            expect(
                readPlayback(blocks)
                    .filter(note => note.pitches.length > 0)
                    .map(({ end, pitches }) => [end, pitches])
            ).toEqual([[2, ["C4"]]]);
        });

        it.each([
            [[0], 2, "Truncated MIDI track"],
            [[0], 1, "Truncated MIDI event"],
            [[128, 128, 128, 128], 4, "Invalid MIDI variable length"],
            [[0, 64, 0], 3, "Missing MIDI running status"],
            [[0, 255, 1, 5, 1], 5, "Truncated MIDI event"],
            [[0, 241], 2, "Invalid MIDI channel event"]
        ])(
            "rejects malformed source events without guessing their channels: %j",
            async (events, length, error) => {
                const source = Uint8Array.from([
                    77,
                    84,
                    104,
                    100,
                    0,
                    0,
                    0,
                    6,
                    0,
                    1,
                    0,
                    1,
                    1,
                    224,
                    77,
                    84,
                    114,
                    107,
                    0,
                    0,
                    0,
                    length,
                    ...events
                ]);
                await expect(transcribeMidi(new Midi(), 100, source)).rejects.toThrow(error);
            }
        );

        it.each([1, 15])("preserves a controller-only track's source channel %i", async channel => {
            const midi = new Midi();
            const controller = midi.addTrack();
            controller.channel = channel;
            controller.addCC({ number: 64, ticks: 0, value: 1 });
            controller.addCC({ number: 64, ticks: 1920, value: 0 });
            const notes = midi.addTrack();
            notes.channel = channel;
            notes.addNote({ midi: 60, ticks: 0, durationTicks: 480 });
            const other = midi.addTrack();
            other.channel = 0;
            other.addNote({ midi: 64, ticks: 0, durationTicks: 480 });
            const source = midi.toArray();
            const parsed = new Midi(source);
            expect(parsed.tracks[0].channel).toBe(0); // Dependency loses the CC-only channel.
            const blocks = await importBlocks(parsed, source);
            expect(
                readPlayback(blocks)
                    .filter(note => note.pitches.length > 0)
                    .map(({ start, end, pitches }) => [start, end, pitches])
            ).toEqual([
                [0, 2, ["C4"]],
                [0, 0.5, ["E4"]]
            ]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it.each([false, true])(
            "reads controller channels with running status=%s",
            async running => {
                const { writeMidi } = require("midi-file");
                const end = { deltaTime: 0, meta: true, type: "endOfTrack" };
                const source = Uint8Array.from(
                    writeMidi(
                        {
                            header: { format: 1, numTracks: 4, ticksPerBeat: 480 },
                            tracks: [
                                [
                                    {
                                        deltaTime: 0,
                                        meta: true,
                                        type: "setTempo",
                                        microsecondsPerBeat: 500000
                                    },
                                    end
                                ],
                                [
                                    { deltaTime: 0, type: "sysEx", data: [1, 2, 247] },
                                    {
                                        deltaTime: 0,
                                        type: "channelAftertouch",
                                        channel: 1,
                                        amount: 20
                                    },
                                    {
                                        deltaTime: 0,
                                        type: "controller",
                                        channel: 1,
                                        controllerType: 64,
                                        value: 127
                                    },
                                    {
                                        deltaTime: 1440,
                                        type: "controller",
                                        channel: 1,
                                        controllerType: 64,
                                        value: 0
                                    },
                                    end
                                ],
                                [
                                    {
                                        deltaTime: 0,
                                        type: "noteOn",
                                        channel: 1,
                                        noteNumber: 60,
                                        velocity: 100
                                    },
                                    {
                                        deltaTime: 240,
                                        type: "noteOff",
                                        channel: 1,
                                        noteNumber: 60,
                                        velocity: 0
                                    },
                                    end
                                ],
                                [
                                    {
                                        deltaTime: 0,
                                        type: "noteOn",
                                        channel: 0,
                                        noteNumber: 64,
                                        velocity: 100
                                    },
                                    {
                                        deltaTime: 240,
                                        type: "noteOff",
                                        channel: 0,
                                        noteNumber: 64,
                                        velocity: 0
                                    },
                                    end
                                ]
                            ]
                        },
                        { running }
                    )
                );
                const blocks = await importBlocks(new Midi(source), source.buffer);
                expect(
                    readPlayback(blocks)
                        .filter(note => note.pitches.length > 0)
                        .map(({ end, pitches }) => [end, pitches])
                ).toEqual([
                    [1.5, ["C4"]],
                    [0.25, ["E4"]]
                ]);
            }
        );

        it("preserves a non-grid pedal release when the next note starts at that tick", async () => {
            const midi = new Midi();
            midi.header.tempos = [{ ticks: 0, bpm: 120 }];
            midi.header.update();
            const track = midi.addTrack();
            track.addNote({ midi: 60, ticks: 0, durationTicks: 240 });
            track.addNote({ midi: 64, ticks: 414, durationTicks: 480 });
            track.addCC({ number: 64, ticks: 0, value: 1 });
            track.addCC({ number: 64, ticks: 414, value: 0 });
            const blocks = await importBlocks(new Midi(midi.toArray()));
            expect(noteValues(blocks)).toEqual(["69/320", "1/4"]);
            expect(
                readPlayback(blocks)
                    .filter(note => note.pitches.length > 0)
                    .map(({ start, end, pitches }) => [start, end, pitches])
            ).toEqual([
                [0, 0.43125, ["C4"]],
                [0.43125, 0.93125, ["E4"]]
            ]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("releases each sustained note at the first pedal-up in its own cycle", async () => {
            const midi = new Midi();
            midi.header.tempos = [{ ticks: 0, bpm: 120 }];
            midi.header.update();
            const track = midi.addTrack();
            track.addNote({ midi: 60, ticks: 0, durationTicks: 480 });
            track.addNote({ midi: 64, ticks: 1920, durationTicks: 480 });
            for (const [ticks, value] of [
                [0, 1],
                [960, 0],
                [1440, 1],
                [2880, 0]
            ]) {
                track.addCC({ number: 64, ticks, value });
            }
            const blocks = await importBlocks(new Midi(midi.toArray()));
            expect(noteValues(blocks)).toEqual(["1/2", "1/2", "1/2"]);
            expect(
                readPlayback(blocks)
                    .filter(note => note.pitches.length > 0)
                    .map(({ start, end, pitches }) => [start, end, pitches])
            ).toEqual([
                [0, 1, ["C4"]],
                [2, 3, ["E4"]]
            ]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it.each([
            [
                "held pedal",
                [
                    [0, 1],
                    [1920, 0]
                ],
                false,
                ["1/1", "1/4"]
            ],
            [
                "released pedal",
                [
                    [0, 1],
                    [240, 0]
                ],
                false,
                ["1/4", "3/4", "1/4"]
            ],
            [
                "pedal pressed after note-off",
                [
                    [960, 1],
                    [1920, 0]
                ],
                false,
                ["1/4", "3/4", "1/4"]
            ],
            [
                "pedal released at note-off",
                [
                    [0, 1],
                    [480, 0]
                ],
                false,
                ["1/4", "3/4", "1/4"]
            ],
            [
                "pedal off value 63",
                [
                    [0, 63 / 127],
                    [1920, 0]
                ],
                false,
                ["1/4", "3/4", "1/4"]
            ],
            [
                "pedal on value 64",
                [
                    [0, 64 / 127],
                    [1920, 0]
                ],
                false,
                ["1/1", "1/4"]
            ],
            [
                "percussion",
                [
                    [0, 1],
                    [1920, 0]
                ],
                true,
                ["1/4", "3/4", "1/4"]
            ]
        ])("imports %s without changing source notes", async (_, events, percussion, expected) => {
            const midi = new Midi();
            midi.header.tempos = [{ ticks: 0, bpm: 120 }];
            midi.header.update();
            const track = midi.addTrack();
            track.channel = percussion ? 9 : 0;
            track.addNote({ midi: percussion ? 36 : 60, ticks: 0, durationTicks: 480 });
            track.addNote({ midi: percussion ? 38 : 64, ticks: 1920, durationTicks: 480 });
            events.forEach(([ticks, value]) => track.addCC({ number: 64, ticks, value }));
            const file = new Midi(midi.toArray());
            const source = JSON.stringify(file.toJSON());
            const blocks = await importBlocks(file);
            expect(noteValues(blocks)).toEqual(expected);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
            expect(JSON.stringify(file.toJSON())).toBe(source);
        });

        it("ends sustained notes at a repeated pitch and bounds an unreleased pedal", async () => {
            const midi = new Midi();
            midi.header.tempos = [{ ticks: 0, bpm: 120 }];
            midi.header.update();
            const track = midi.addTrack();
            track.addNote({ midi: 60, ticks: 0, durationTicks: 480 });
            track.addNote({ midi: 60, ticks: 960, durationTicks: 480 });
            track.addNote({ midi: 64, ticks: 1920, durationTicks: 480 });
            track.addCC({ number: 64, ticks: 0, value: 1 });
            const blocks = await importBlocks(new Midi(midi.toArray()));
            expect(noteValues(blocks)).toEqual(["1/2", "3/4", "1/1", "1/4"]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("applies pedal events to another track on the same channel only", async () => {
            const midi = new Midi();
            const controller = midi.addTrack();
            controller.channel = 0;
            controller.addCC({ number: 64, ticks: 0, value: 1 });
            controller.addCC({ number: 64, ticks: 1920, value: 0 });
            const notes = midi.addTrack();
            notes.channel = 0;
            notes.addNote({ midi: 60, ticks: 0, durationTicks: 480 });
            const other = midi.addTrack();
            other.channel = 1;
            other.addNote({ midi: 64, ticks: 0, durationTicks: 480 });
            const blocks = await importBlocks(new Midi(midi.toArray()));
            expect(noteValues(blocks)).toEqual(["1/1", "1/4"]);
        });

        it("keeps equal-onset notes until the next later attack", async () => {
            const midi = new Midi();
            const track = midi.addTrack();
            track.addNote({ midi: 60, ticks: 0, durationTicks: 480 });
            track.addNote({ midi: 60, ticks: 0, durationTicks: 480 });
            track.addNote({ midi: 60, ticks: 1920, durationTicks: 480 });
            track.addCC({ number: 64, ticks: 0, value: 1 });
            track.addCC({ number: 64, ticks: 2880, value: 0 });
            const blocks = await importBlocks(new Midi(midi.toArray()));
            expect(noteValues(blocks)).toEqual(["1/1", "1/2"]);
            expect(
                readPlayback(blocks)
                    .filter(note => note.pitches.length > 0)
                    .map(({ start, end, pitches }) => [start, end, pitches])
            ).toEqual([
                [0, 2, ["C4", "C4"]],
                [2, 3, ["C4"]]
            ]);
        });

        it.each([0, 1])(
            "limits sustained notes by same-pitch attacks on channel %i",
            async channel => {
                const midi = new Midi();
                const first = midi.addTrack();
                first.channel = 0;
                first.addNote({ midi: 60, ticks: 0, durationTicks: 480 });
                first.addCC({ number: 64, ticks: 0, value: 1 });
                first.addCC({ number: 64, ticks: 2880, value: 0 });
                const second = midi.addTrack();
                second.channel = channel;
                second.addNote({ midi: 60, ticks: 960, durationTicks: 480 });
                const blocks = await importBlocks(new Midi(midi.toArray()));
                const values = noteValues(blocks);
                expect(values[0]).toBe(channel === 0 ? "1/2" : "3/2");
                expect(findUnreciprocatedConnections(blocks)).toEqual([]);
            }
        );

        it("uses another track's final pedal event for an unreleased pedal", async () => {
            const midi = new Midi();
            const track = midi.addTrack();
            track.channel = 0;
            track.addNote({ midi: 60, ticks: 0, durationTicks: 480 });
            track.addCC({ number: 64, ticks: 0, value: 1 });
            const other = midi.addTrack();
            other.channel = 1;
            other.addCC({ number: 64, ticks: 1920, value: 0 });
            const blocks = await importBlocks(new Midi(midi.toArray()));
            expect(noteValues(blocks)).toEqual(["1/1"]);
        });

        it.each([
            [
                [
                    [0, 120],
                    [480, 60]
                ],
                ["1/4", "1/2", "1/4"]
            ],
            [[[480, 60]], ["1/4", "1/2", "1/4"]]
        ])("times pedal release across tempo changes %j", async (tempos, expected) => {
            const midi = new Midi();
            midi.header.tempos = tempos.map(([ticks, bpm]) => ({ ticks, bpm }));
            midi.header.update();
            const track = midi.addTrack();
            track.addNote({ midi: 60, ticks: 0, durationTicks: 480 });
            track.addNote({ midi: 64, ticks: 1440, durationTicks: 480 });
            track.addCC({ number: 64, ticks: 0, value: 1 });
            track.addCC({ number: 64, ticks: 1440, value: 0 });
            const blocks = await importBlocks(new Midi(midi.toArray()));
            expect(noteValues(blocks)).toEqual(expected);
            expect(readPlayback(blocks).map(({ start, end }) => [start, end])).toEqual([
                [0, 2.5],
                [2.5, 3.5]
            ]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        // Writes a real MIDI file with @tonejs/midi and reads it back, so every note carries
        // the time in seconds the library derives from the file's tempo map.
        // lengths are in quarter notes; a negative length is a rest.
        const midiFile = ({ tempos = [], timeSignature = null, lengths, tracks = [lengths] }) => {
            const midi = new Midi();
            midi.header.tempos = tempos.map(([ticks, bpm]) => ({ ticks, bpm }));
            if (timeSignature) {
                midi.header.timeSignatures = [{ ticks: 0, timeSignature }];
            }
            midi.header.update();
            tracks.forEach(trackLengths => {
                const track = midi.addTrack();
                track.instrument.number = 0;
                let ticks = 0;
                trackLengths.forEach((quarters, index) => {
                    const durationTicks = Math.abs(quarters) * PPQ;
                    if (quarters > 0) {
                        track.addNote({ midi: 60 + index, ticks, durationTicks });
                    }
                    ticks += durationTicks;
                });
            });
            return new Midi(midi.toArray());
        };

        const importBlocks = async (file, source) => {
            await transcribeMidi(file, undefined, source);
            return loadNewBlocksSpy.mock.calls[0][0];
        };

        const numberOf = (blocksByIndex, index) => blocksByIndex.get(index)[1][1].value;

        // Note values of the imported notes and rests, in order, as "numerator/denominator".
        const noteValues = blocks => {
            const byIndex = new Map(blocks.map(block => [block[0], block]));
            return blocks
                .filter(block => blockName(block) === "newnote")
                .map(block => {
                    const divide = byIndex.get(block[4][1]);
                    return `${numberOf(byIndex, divide[4][1])}/${numberOf(byIndex, divide[4][2])}`;
                });
        };

        // Decodes one setbpm3 block's own number into bpm/beatValue/quarterNotesPerMinute
        // (MeterActions.setBPM plays bpm * beatValue / 0.25 quarter notes per minute).
        const decodeTempo = (byIndex, setbpm) => {
            const beat = byIndex.get(setbpm[4][2]);
            const bpm = numberOf(byIndex, setbpm[4][1]);
            const beatValue = numberOf(byIndex, beat[4][1]) / numberOf(byIndex, beat[4][2]);
            return { bpm, beatValue, quarterNotesPerMinute: (bpm * beatValue) / 0.25 };
        };

        // The file's starting tempo. finalizeTracks() always appends exactly one setbpm3 per
        // track, after any mid-track tempo-change blocks (see midTrackTempoChanges below), so
        // it's always the *last* setbpm3 in the array even though it's chronologically first.
        const tempoOf = blocks => {
            const byIndex = new Map(blocks.map(block => [block[0], block]));
            const setbpms = blocks.filter(block => blockName(block) === "setbpm3");
            return decodeTempo(byIndex, setbpms[setbpms.length - 1]);
        };

        // Tempo changes mid-track, in chronological order. Only valid for a single-track
        // fixture: within one track these are pushed to the block array as the note loop
        // walks forward through the schedule, so array order matches chronological order.
        const midTrackTempoChanges = blocks => {
            const byIndex = new Map(blocks.map(block => [block[0], block]));
            const setbpms = blocks.filter(block => blockName(block) === "setbpm3");
            return setbpms.slice(0, -1).map(setbpm => decodeTempo(byIndex, setbpm));
        };

        it("imports a 128th note whose endpoints round to the same centisecond", async () => {
            // PPQ 480 at 240 bpm: C4 spans ticks 184–199 (95.833–103.646 ms).
            const file = new Midi();
            file.header.setTempo(240);
            const track = file.addTrack();
            track.addNote({ midi: 60, ticks: 184, durationTicks: 15 });
            track.addNote({ midi: 67, ticks: 480, durationTicks: 120 });

            const blocks = await importBlocks(new Midi(file.toArray()));
            const attacks = attacksOf(readPlayback(blocks));
            expect(attacks.map(([pitch]) => pitch)).toEqual(["C4", "G4"]);
            expect(attacks[0][2] - attacks[0][1]).toBeCloseTo(1 / 128, 8);
        });

        it.each([
            [120, 480, 481, 1],
            [120, 479, 480, 0],
            [120, 479, 481, 1],
            [240, 45, 60, 0],
            [240, 45, 61, 1],
            [240, 40, 55, 1]
        ])(
            "at %i bpm preserves the attack after C4 ends at tick %i and G4 starts at tick %i",
            async (bpm, c4End, g4Start, restCount) => {
                const file = new Midi();
                file.header.setTempo(bpm);
                const track = file.addTrack();
                track.addNote({ midi: 60, ticks: 0, durationTicks: c4End });
                track.addNote({ midi: 67, ticks: g4Start, durationTicks: PPQ });

                const blocks = await importBlocks(new Midi(file.toArray()));
                expect(blocks.filter(block => blockName(block) === "start")).toHaveLength(1);
                const attacks = attacksOf(readPlayback(blocks));
                expect(attacks.map(([pitch]) => pitch)).toEqual(["C4", "G4"]);
                expect(attacks[1][1]).toBeCloseTo((g4Start * 60) / (bpm * PPQ), 8);
                expect(blocks.filter(block => blockName(block) === "rest2")).toHaveLength(
                    restCount
                );
            }
        );

        it("writes a quarter-note chord at 137 BPM while another voice overlaps it", async () => {
            const file = new Midi();
            file.header.setTempo(137);
            const track = file.addTrack();
            for (const midi of [60, 64, 67]) {
                track.addNote({ midi, ticks: 0, durationTicks: PPQ });
            }
            track.addNote({ midi: 71, ticks: 120, durationTicks: 120 });

            const blocks = await importBlocks(new Midi(file.toArray()));
            expect(noteValues(blocks)).toEqual(["1/4", "1/16", "1/16"]);
            const playback = readPlayback(blocks);
            expect(playback).toHaveLength(3);
            expect(playback[0].pitches).toEqual(["C4", "E4", "G4"]);
            expect(playback[0].end).toBeCloseTo(60 / 137, 8);
            expect(playback[2].pitches).toEqual(["B4"]);
            expect(playback[2].start).toBeCloseTo(15 / 137, 8);
        });

        it("keeps a chord's elapsed duration when its release crosses a tempo change", async () => {
            const file = new Midi();
            file.header.tempos = [
                { ticks: 0, bpm: 120 },
                { ticks: 240, bpm: 60 }
            ];
            file.header.update();
            const track = file.addTrack();
            for (const midi of [60, 64, 67]) {
                track.addNote({ midi, ticks: 0, durationTicks: PPQ });
            }
            track.addNote({ midi: 71, ticks: 360, durationTicks: 240 });

            const blocks = await importBlocks(new Midi(file.toArray()));
            expect(noteValues(blocks).slice(0, 2)).toEqual(["1/8", "1/8"]);
            expect(blocks.filter(block => blockName(block) === "tie")).toHaveLength(1);
            expect(attacksOf(readPlayback(blocks))).toEqual([
                ["C4", 0, 0.75],
                ["E4", 0, 0.75],
                ["G4", 0, 0.75],
                ["B4", 0.5, 1]
            ]);
        });

        it("keeps a one-tick note and rest before the next single-voice attack", async () => {
            const file = new Midi();
            file.header.setTempo(120);
            const track = file.addTrack();
            track.addNote({ midi: 60, ticks: 0, durationTicks: 1 });
            track.addNote({ midi: 67, ticks: 2, durationTicks: PPQ });

            const blocks = await importBlocks(new Midi(file.toArray()));
            const attacks = attacksOf(readPlayback(blocks));
            expect(attacks.map(([pitch]) => pitch)).toEqual(["C4", "G4"]);
            expect(attacks[1][1]).toBeCloseTo(2 / (2 * PPQ), 7);
            expect(attacks[0][2]).toBeCloseTo(1 / (2 * PPQ), 8);
            expect(blocks.filter(block => blockName(block) === "rest2")).toHaveLength(1);
        });

        it.each([
            [470, 1],
            [471, 1],
            [470, 15],
            [470, PPQ]
        ])(
            "keeps the attack after a note ending at tick %i when the next note lasts %i ticks",
            async (c4End, g4Duration) => {
                const file = new Midi();
                file.header.setTempo(120);
                const track = file.addTrack();
                track.addNote({ midi: 60, ticks: 0, durationTicks: c4End });
                track.addNote({ midi: 67, ticks: 471, durationTicks: g4Duration });

                const blocks = await importBlocks(new Midi(file.toArray()));
                const attacks = attacksOf(readPlayback(blocks));
                expect(attacks.map(([pitch]) => pitch)).toEqual(["C4", "G4"]);
                expect(attacks[1][1]).toBeCloseTo(471 / (2 * PPQ), 8);
                expect(attacks[0][2]).toBeCloseTo(c4End / (2 * PPQ), 8);
                expect(attacks[1][2] - attacks[1][1]).toBeCloseTo(g4Duration / (2 * PPQ), 8);
            }
        );

        it.each([240, 245])(
            "preserves the onset and duration of a 1/128 note after a rest at %i bpm",
            async bpm => {
                const file = new Midi();
                file.header.setTempo(bpm);
                const track = file.addTrack();
                track.addNote({ midi: 60, ticks: 260, durationTicks: 15 });
                track.addNote({ midi: 67, ticks: 480, durationTicks: 120 });

                const blocks = await importBlocks(new Midi(file.toArray()));
                const attacks = attacksOf(readPlayback(blocks));
                const secondsPerTick = 60 / (PPQ * bpm);
                expect(attacks.map(([pitch]) => pitch)).toEqual(["C4", "G4"]);
                const [, start, end] = attacks[0];
                expect(start).toBeCloseTo(260 * secondsPerTick, 7);
                expect(end - start).toBeCloseTo(15 * secondsPerTick, 7);
            }
        );

        it("keeps conventional note values before a long rest and a short attack", async () => {
            const blocks = await importBlocks(
                midiFile({ tempos: [[0, 120]], lengths: [96 / PPQ, 1, 1, -97.8, 1 / PPQ] })
            );
            expect(noteValues(blocks).slice(0, 3)).toEqual(["1/16", "1/4", "1/4"]);
            const attacks = attacksOf(readPlayback(blocks));
            expect(attacks[3][1]).toBeCloseTo(50, 8);
            expect(attacks[3][2] - attacks[3][1]).toBeCloseTo(1 / (2 * PPQ), 8);
        });

        it("keeps earlier quantization from running past a one-tick attack", async () => {
            const blocks = await importBlocks(
                midiFile({ tempos: [[0, 120]], lengths: [430 / PPQ, 21 / PPQ, 1 / PPQ] })
            );
            const attacks = attacksOf(readPlayback(blocks));
            expect(attacks).toHaveLength(3);
            expect(attacks[1][1]).toBeCloseTo(430 / (2 * PPQ), 8);
            expect(attacks[2][1]).toBeCloseTo(451 / (2 * PPQ), 8);
            expect(attacks[2][2] - attacks[2][1]).toBeCloseTo(1 / (2 * PPQ), 8);
        });

        it.each([40, 60, 72, 90, 120, 140, 180, 208])(
            "keeps quarter, eighth, half and whole notes at %i bpm",
            async bpm => {
                const blocks = await importBlocks(
                    midiFile({ tempos: [[0, bpm]], lengths: [1, 0.5, 0.5, 2, 4] })
                );

                expect(noteValues(blocks)).toEqual(["1/4", "1/8", "1/8", "1/2", "1/1"]);
                expect(tempoOf(blocks).quarterNotesPerMinute).toBe(bpm);
            }
        );

        it.each([
            [[4, 4], 120],
            [[3, 4], 96],
            [[6, 8], 120],
            [[2, 2], 120],
            [[3, 8], 72]
        ])(
            "plays a %j file at its own tempo of %i quarter notes per minute",
            async (meter, bpm) => {
                const blocks = await importBlocks(
                    midiFile({ tempos: [[0, bpm]], timeSignature: meter, lengths: [1, 1] })
                );
                const tempo = tempoOf(blocks);

                expect(tempo.quarterNotesPerMinute).toBe(bpm);
                expect(tempo.beatValue).toBe(1 / meter[1]);
                expect(noteValues(blocks)).toEqual(["1/4", "1/4"]);
            }
        );

        it("reads a file with no tempo event at 120 bpm, the MIDI default", async () => {
            const blocks = await importBlocks(midiFile({ lengths: [1, 0.5, 0.5] }));

            expect(noteValues(blocks)).toEqual(["1/4", "1/8", "1/8"]);
            expect(tempoOf(blocks).quarterNotesPerMinute).toBe(120);
        });

        // Seconds the imported project plays each note and rest for.
        const playbackSeconds = blocks => {
            const { quarterNotesPerMinute } = tempoOf(blocks);
            return noteValues(blocks).map(value => {
                const [numerator, denominator] = value.split("/").map(Number);
                return ((numerator / denominator) * 4 * 60) / quarterNotesPerMinute;
            });
        };

        it("writes a setbpm3 block at a tempo change, so notation reads at 120 after it", async () => {
            // 60 bpm for two quarter notes, then 120 bpm: under MIDI timing the notes last
            // 1, 1, 0.5, 0.5 and 1 seconds. Before the mid-track setbpm3 fix, every note was
            // notated against the file's starting 60 bpm alone, so notes 3-5 (actually
            // quarter, quarter, half at the new tempo) read as eighth, eighth, quarter.
            const blocks = await importBlocks(
                midiFile({
                    tempos: [
                        [0, 60],
                        [2 * PPQ, 120]
                    ],
                    lengths: [1, 1, 1, 1, 2]
                })
            );

            expect(tempoOf(blocks).quarterNotesPerMinute).toBe(60);
            expect(midTrackTempoChanges(blocks).map(t => t.quarterNotesPerMinute)).toEqual([120]);
            expect(noteValues(blocks)).toEqual(["1/4", "1/4", "1/4", "1/4", "1/2"]);

            // Playback timing is unchanged by the fix: each note still plays for as long as
            // it does in the file, just against the tempo actually in force at that point.
            const tempos = [60, 60, 120, 120, 120];
            const seconds = noteValues(blocks).map((value, i) => {
                const [numerator, denominator] = value.split("/").map(Number);
                return ((numerator / denominator) * 4 * 60) / tempos[i];
            });
            expect(seconds).toEqual([1, 1, 0.5, 0.5, 1]);
        });

        it("reads notes before a delayed first tempo event at 120 bpm, then at the new tempo", async () => {
            // MIDI plays 120 bpm until the first tempo event, here 60 bpm at the third
            // quarter note, so the notes and rest last 0.25, 0.25, 0.5, 1 and 1 seconds. Before
            // the fix, the last two notes (actually quarter notes at 60 bpm) were notated
            // against the file's starting 120 bpm alone and read as half notes.
            const blocks = await importBlocks(
                midiFile({ tempos: [[2 * PPQ, 60]], lengths: [0.5, -0.5, 1, 1, 1] })
            );

            expect(tempoOf(blocks).quarterNotesPerMinute).toBe(120);
            expect(midTrackTempoChanges(blocks).map(t => t.quarterNotesPerMinute)).toEqual([60]);
            expect(noteValues(blocks)).toEqual(["1/8", "1/8", "1/4", "1/4", "1/4"]);

            const tempos = [120, 120, 120, 60, 60];
            const seconds = noteValues(blocks).map((value, i) => {
                const [numerator, denominator] = value.split("/").map(Number);
                return ((numerator / denominator) * 4 * 60) / tempos[i];
            });
            expect(seconds).toEqual([0.25, 0.25, 0.5, 1, 1]);
        });

        it("sizes rests at the file's tempo", async () => {
            const blocks = await importBlocks(
                midiFile({ tempos: [[0, 150]], lengths: [1, -1, 0.5, -0.5, 1] })
            );

            expect(noteValues(blocks)).toEqual(["1/4", "1/4", "1/8", "1/8", "1/4"]);
            expect(blocks.filter(block => blockName(block) === "rest2")).toHaveLength(2);
        });

        it("keeps the block graph fully reciprocated across a tempo change", async () => {
            const blocks = await importBlocks(
                midiFile({
                    tempos: [
                        [0, 60],
                        [2 * PPQ, 120]
                    ],
                    lengths: [1, 1, 1, 1, 2]
                })
            );

            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("writes a setbpm3 block at each of several tempo changes, in order", async () => {
            // Three tempo segments: 60 bpm, then 90 at the second quarter, then 150 at the
            // fourth, each covering exactly one quarter note.
            const blocks = await importBlocks(
                midiFile({
                    tempos: [
                        [0, 60],
                        [PPQ, 90],
                        [3 * PPQ, 150]
                    ],
                    lengths: [1, 1, 1, 1]
                })
            );

            expect(tempoOf(blocks).quarterNotesPerMinute).toBe(60);
            expect(midTrackTempoChanges(blocks).map(t => t.quarterNotesPerMinute)).toEqual([
                90, 150
            ]);
            expect(noteValues(blocks)).toEqual(["1/4", "1/4", "1/4", "1/4"]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("imports a melody that lasts as long as the file", async () => {
            const file = midiFile({ tempos: [[0, 150]], lengths: [1, 1, 0.5, 0.5, 2, 4] });
            const lastNote = file.tracks[0].notes[file.tracks[0].notes.length - 1];
            const blocks = await importBlocks(file);

            const wholeNotes = noteValues(blocks)
                .map(value => value.split("/").map(Number))
                .reduce((sum, [numerator, denominator]) => sum + numerator / denominator, 0);
            const seconds = (wholeNotes * 4 * 60) / tempoOf(blocks).quarterNotesPerMinute;

            expect(seconds).toBeCloseTo(lastNote.time + lastNote.duration, 2);
        });

        describe("long and tied lengths", () => {
            // Where each track's notes and rests start in whole notes, then where it ends
            const trackPositions = blocks => {
                const byIndex = new Map(blocks.map(block => [block[0], block]));
                const tracks = [];
                let positions;
                blocks.forEach(block => {
                    if (blockName(block) === "action") {
                        const track = parseInt(numberOf(byIndex, block[4][1]).slice(5));
                        positions = tracks[track] = tracks[track] || [0];
                    } else if (blockName(block) === "newnote") {
                        const divide = byIndex.get(block[4][1]);
                        const value =
                            numberOf(byIndex, divide[4][1]) / numberOf(byIndex, divide[4][2]);
                        positions.push(positions[positions.length - 1] + value);
                    }
                });
                return tracks;
            };

            it("keeps a rest of several bars at its full length", async () => {
                const blocks = await importBlocks(midiFile({ lengths: [-8, 1, 1] }));

                expect(noteValues(blocks)).toEqual(["2/1", "1/4", "1/4"]);
            });

            it("keeps a track that comes in after a long rest in time with the others", async () => {
                const blocks = await importBlocks(
                    midiFile({ tracks: [Array(12).fill(1), [-8, 1, 1, 1, 1]] })
                );

                const [melody, bass] = trackPositions(blocks);
                expect(bass[1]).toBe(melody[8]);
                expect(bass[bass.length - 1]).toBe(melody[melody.length - 1]);
            });

            it("keeps a note held over several bars at its full length", async () => {
                const blocks = await importBlocks(midiFile({ lengths: [9, 11.5, 1] }));

                expect(noteValues(blocks)).toEqual(["9/4", "23/8", "1/4"]);
            });

            it("keeps a note that runs across a tempo change at its own length", async () => {
                // One second at 120 bpm then one at 240 bpm, tied across the change.
                const blocks = await importBlocks(
                    midiFile({
                        tempos: [
                            [0, 120],
                            [2 * PPQ, 240]
                        ],
                        lengths: [6, 1]
                    })
                );

                expect(noteValues(blocks)).toEqual(["1/2", "1/1", "1/4"]);
                expect(midTrackTempoChanges(blocks).map(t => t.quarterNotesPerMinute)).toEqual([
                    240
                ]);
            });

            it("writes tied lengths exactly", async () => {
                const blocks = await importBlocks(
                    midiFile({ lengths: [2.5, 0.5, 1, 5, 3, 3.5, 0.5, 1.75] })
                );

                expect(noteValues(blocks)).toEqual([
                    "5/8",
                    "1/8",
                    "1/4",
                    "5/4",
                    "3/4",
                    "7/8",
                    "1/8",
                    "7/16"
                ]);
            });

            it("does not let rounding add up along a track", async () => {
                const lengths = Array(12).fill(1.1);
                const blocks = await importBlocks(midiFile({ lengths }));

                const total = noteValues(blocks)
                    .map(value => value.split("/").map(Number))
                    .reduce((sum, [numerator, denominator]) => sum + numerator / denominator, 0);
                expect(Math.abs(total - (12 * 1.1) / 4)).toBeLessThan(1 / 32);
            });
        });

        describe("dotted notes and triplets", () => {
            // Pitches of the imported notes, in order, as [note name, octave].
            const pitchesOf = blocks => {
                const byIndex = new Map(blocks.map(block => [block[0], block]));
                return blocks
                    .filter(block => blockName(block) === "pitch")
                    .map(block => [numberOf(byIndex, block[4][1]), numberOf(byIndex, block[4][2])]);
            };

            it.each([60, 120, 180])(
                "imports dotted notes at their dotted length at %i bpm",
                async bpm => {
                    // dotted quarter, eighth, dotted half, quarter, dotted eighth, sixteenth,
                    // dotted whole
                    const blocks = await importBlocks(
                        midiFile({ tempos: [[0, bpm]], lengths: [1.5, 0.5, 3, 1, 0.75, 0.25, 6] })
                    );

                    expect(noteValues(blocks)).toEqual([
                        "3/8",
                        "1/8",
                        "3/4",
                        "1/4",
                        "3/16",
                        "1/16",
                        "3/2"
                    ]);
                }
            );

            it("imports eighth-, quarter- and half-note triplets", async () => {
                const blocks = await importBlocks(
                    midiFile({
                        tempos: [[0, 120]],
                        lengths: [1 / 3, 1 / 3, 1 / 3, 2 / 3, 2 / 3, 2 / 3, 4 / 3, 4 / 3, 4 / 3]
                    })
                );

                expect(noteValues(blocks)).toEqual([
                    "1/12",
                    "1/12",
                    "1/12",
                    "1/6",
                    "1/6",
                    "1/6",
                    "1/3",
                    "1/3",
                    "1/3"
                ]);
            });

            it("imports a melody with dotted notes and triplets that lasts as long as the file", async () => {
                const file = midiFile({
                    tempos: [[0, 150]],
                    lengths: [1.5, 0.5, 1 / 3, 1 / 3, 1 / 3, 3, 0.75, 0.25, 2 / 3, 2 / 3, 2 / 3]
                });
                const lastNote = file.tracks[0].notes[file.tracks[0].notes.length - 1];
                const blocks = await importBlocks(file);

                const seconds = playbackSeconds(blocks).reduce((sum, value) => sum + value, 0);

                expect(seconds).toBeCloseTo(lastNote.time + lastNote.duration, 2);
            });

            it("keeps a sixteenth note played short a sixteenth", async () => {
                // At 96 of its 120 ticks, the sixteenth is nearer a dotted thirty-second (3/64)
                // than a sixteenth, which is why dotted values shorter than 3/32 aren't used.
                const blocks = await importBlocks(
                    midiFile({ tempos: [[0, 120]], lengths: [96 / PPQ, 1] })
                );

                expect(noteValues(blocks)).toEqual(["1/16", "1/4"]);
            });

            it("reads notes in MIDI's lowest octave with their octave number", async () => {
                const midi = new Midi();
                const track = midi.addTrack();
                track.addNote({ midi: 0, ticks: 0, durationTicks: PPQ });
                track.addNote({ midi: 11, ticks: PPQ, durationTicks: PPQ });
                track.addNote({ midi: 61, ticks: 2 * PPQ, durationTicks: PPQ });
                const blocks = await importBlocks(new Midi(midi.toArray()));

                expect(pitchesOf(blocks)).toEqual([
                    ["C", -1],
                    ["B", -1],
                    ["C#", 4]
                ]);
            });
        });
    });

    it("stops at the requested 100 note-block limit across action chunks", async () => {
        const { Midi } = require("@tonejs/midi");
        const PPQ = 480;
        const midi = new Midi();
        midi.header.tempos = [{ ticks: 0, bpm: 120 }];
        midi.header.update();
        const track = midi.addTrack();
        track.instrument.number = 0;
        // Add 150 notes to exceed the 100 limit
        for (let i = 0; i < 150; i++) {
            track.addNote({ midi: 60, ticks: i * PPQ, durationTicks: PPQ });
        }

        await transcribeMidi(new Midi(midi.toArray()), 100);

        const loadedBlocks = loadNewBlocksSpy.mock.calls[0][0];
        const noteBlocks = loadedBlocks.filter(
            block => Array.isArray(block[1]) && block[1][0] === "newnote"
        );

        // This exactly matches the legacy `master` behavior.
        expect(noteBlocks.length).toBe(100);
    });

    describe("key and time signatures", () => {
        // One quarter note a beat at 120 bpm, so each note lasts half a second and a beat is
        // 480 ticks.
        const PPQ = 480;
        const midiFile = ({
            names,
            keySignatures = [],
            timeSignatures = [[0, [4, 4]]],
            tempos = [[0, 120]],
            percussion = false
        }) => ({
            header: {
                ppq: PPQ,
                tempos: tempos.map(([ticks, bpm]) => ({ ticks, bpm })),
                timeSignatures: timeSignatures.map(([ticks, timeSignature]) => ({
                    ticks,
                    timeSignature
                })),
                keySignatures: keySignatures.map(([ticks, key, scale]) => ({ ticks, key, scale }))
            },
            tracks: [
                {
                    instrument: { name: "acoustic grand piano", percussion },
                    channel: percussion ? 9 : 0,
                    notes: names.map((name, i) => ({
                        name,
                        midi: 60 + i,
                        time: i * 0.5,
                        duration: 0.5
                    }))
                }
            ]
        });

        // What an imported track plays, in order: its notes and the key, meter and tempo
        // blocks between them. The start block's own meter and tempo come after every note
        // in the block array, so they are left out.
        const importFlow = async file => {
            await transcribeMidi(file);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            const byIndex = new Map(blocks.map(block => [block[0], block]));
            const value = index => byIndex.get(index)[1][1].value;
            const flow = [];
            for (const block of blocks) {
                const name = blockName(block);
                if (name === "start") break;
                if (name === "setkey2") {
                    flow.push(`key ${value(block[4][1])} ${value(block[4][2])}`);
                }
                if (name === "meter") {
                    const divide = byIndex.get(block[4][2]);
                    flow.push(`meter ${value(block[4][1])}/${value(divide[4][2])}`);
                }
                if (name === "setbpm3") flow.push("tempo");
                if (name === "setsynthvolume") flow.push(`volume ${value(block[4][2])}`);
                if (name === "notename" && blockName(byIndex.get(block[4][0])) === "pitch") {
                    flow.push(value(block[0]));
                }
                if (name === "drumname") flow.push("drum");
            }
            return { flow, blocks };
        };

        it("sets the key at the start and spells a flat key with flats", async () => {
            const { flow, blocks } = await importFlow(
                midiFile({ names: ["F4", "A4", "A#4", "C5"], keySignatures: [[0, "F", "major"]] })
            );

            expect(flow).toEqual(["key F major", "F", "A", "B♭", "C"]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("changes key where the file does, and respells after it", async () => {
            const { flow, blocks } = await importFlow(
                midiFile({
                    names: ["C4", "F#4", "D#4", "G4"],
                    keySignatures: [
                        [0, "G", "major"],
                        [2 * PPQ, "Eb", "major"]
                    ]
                })
            );

            expect(flow).toEqual(["key G major", "C", "F#", "key E♭ major", "E♭", "G"]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it.each([
            ["C", "A", "A#"],
            ["Bb", "G", "B♭"],
            ["E", "C♯", "A#"]
        ])("reads %s minor as the key of its tonic", async (key, tonic, spelled) => {
            const { flow } = await importFlow(
                midiFile({ names: ["A#4"], keySignatures: [[0, key, "minor"]] })
            );

            expect(flow).toEqual([`key ${tonic} minor`, spelled]);
        });

        it("keeps sharps and sets no key for a file with no key signature", async () => {
            const { flow } = await importFlow(midiFile({ names: ["C#4", "A#4"] }));

            expect(flow).toEqual(["C#", "A#"]);
        });

        it("keeps key changes inside a held note without changing its pitch or re-attacking it", async () => {
            const file = midiFile({
                names: ["C#4", "C#4"],
                keySignatures: [
                    [PPQ, "F", "major"],
                    [2 * PPQ, "Bb", "major"]
                ]
            });
            file.tracks[0].notes[0].duration = 1.5;
            file.tracks[0].notes[1].time = 1.5;
            const { blocks, flow } = await importFlow(file);
            expect(flow).toEqual(["C#", "key F major", "C#", "key B♭ major", "C#", "D♭"]);
            expect(
                readPlayback(blocks).map(({ start, end, pitches }) => [start, end, pitches])
            ).toEqual([
                [0, 1.5, ["C#4"]],
                [1.5, 2, ["D♭4"]]
            ]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("keeps a key change inside a rest without tying the rest", async () => {
            const file = midiFile({ names: ["A#4"], keySignatures: [[PPQ, "F", "major"]] });
            file.tracks[0].notes[0].time = 1;
            const { blocks } = await importFlow(file);
            expect(
                blocks.map(blockName).filter(n => ["rest2", "tie", "setkey2", "pitch"].includes(n))
            ).toEqual(["rest2", "setkey2", "rest2", "pitch"]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("does not split drums at a key change", async () => {
            const file = midiFile({
                names: ["C4"],
                percussion: true,
                keySignatures: [[PPQ, "F", "major"]]
            });
            file.tracks[0].notes[0].duration = 1;
            const { flow } = await importFlow(file);
            expect(flow).toEqual(["drum"]);
        });

        it("sets no key before a file's first key signature", async () => {
            const { flow } = await importFlow(
                midiFile({ names: ["A#4", "A#4"], keySignatures: [[PPQ, "F", "major"]] })
            );

            expect(flow).toEqual(["A#", "key F major", "B♭"]);
        });

        it("skips a repeated key signature and one the MIDI library could not name", async () => {
            const { flow } = await importFlow(
                midiFile({
                    names: ["A#4", "A#4", "A#4"],
                    keySignatures: [
                        [0, "F", "major"],
                        [PPQ, "F", "major"],
                        [2 * PPQ, undefined, "major"]
                    ]
                })
            );

            expect(flow).toEqual(["key F major", "B♭", "B♭", "B♭"]);
        });

        it("writes a meter block where the time signature changes", async () => {
            const { flow, blocks } = await importFlow(
                midiFile({
                    names: ["C4", "D4", "E4", "F4", "G4", "A4", "B4"],
                    timeSignatures: [
                        [0, [4, 4]],
                        [4 * PPQ, [3, 4]],
                        [7 * PPQ, [3, 4]]
                    ]
                })
            );

            expect(flow).toEqual(["C", "D", "E", "F", "meter 3/4", "G", "A", "B"]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("starts in 4/4 and changes meter at a file's first time signature", async () => {
            const { flow, blocks } = await importFlow(
                midiFile({
                    names: ["C4", "D4", "E4", "F4"],
                    timeSignatures: [[2 * PPQ, [3, 4]]]
                })
            );

            expect(flow).toEqual(["C", "D", "meter 3/4", "E", "F"]);
            const byIndex = new Map(blocks.map(block => [block[0], block]));
            const startMeter = blocks.filter(block => blockName(block) === "meter").pop();
            expect(byIndex.get(startMeter[4][1])[1][1].value).toBe(4);
            expect(byIndex.get(byIndex.get(startMeter[4][2])[4][2])[1][1].value).toBe(4);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("keeps tempo, meter and key changes on their tick within a centisecond", async () => {
            const { Midi } = require("@tonejs/midi");
            const file = new Midi();
            file.header.tempos = [
                { ticks: 0, bpm: 240 },
                { ticks: 8, bpm: 120 }
            ];
            file.header.timeSignatures = [{ ticks: 8, timeSignature: [3, 4] }];
            file.header.keySignatures = [{ ticks: 8, key: "F", scale: "major" }];
            file.header.update();
            const track = file.addTrack();
            track.addNote({ midi: 70, ticks: 0, durationTicks: 8, velocity: 0.5 });
            track.addNote({ midi: 70, ticks: 8, durationTicks: 1, velocity: 0.5 });

            const { flow, blocks } = await importFlow(file);

            expect(flow).toEqual(["A#", "tempo", "meter 3/4", "key F major", "B♭"]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("writes tempo, meter and key changes at the same note in that order", async () => {
            const { flow, blocks } = await importFlow(
                midiFile({
                    names: ["C4", "A#4"],
                    tempos: [
                        [0, 120],
                        [PPQ, 60]
                    ],
                    timeSignatures: [
                        [0, [4, 4]],
                        [PPQ, [6, 8]]
                    ],
                    keySignatures: [
                        [0, "C", "major"],
                        [PPQ, "F", "major"]
                    ]
                })
            );

            expect(flow).toEqual(["key C major", "C", "tempo", "meter 6/8", "key F major", "B♭"]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("writes a volume change after tempo, meter and key changes at the same note", async () => {
            const file = midiFile({
                names: ["C4", "A#4"],
                tempos: [
                    [0, 120],
                    [PPQ, 60]
                ],
                timeSignatures: [
                    [0, [4, 4]],
                    [PPQ, [6, 8]]
                ],
                keySignatures: [
                    [0, "C", "major"],
                    [PPQ, "F", "major"]
                ]
            });
            file.tracks[0].notes[1].velocity = 0.9;
            const { flow, blocks } = await importFlow(file);

            expect(flow).toEqual([
                "key C major",
                "C",
                "tempo",
                "meter 6/8",
                "key F major",
                "volume 90",
                "B♭"
            ]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("reads a file with no time or key signatures in 4/4 with no key", async () => {
            const file = midiFile({ names: ["C#4", "D4"] });
            delete file.header.timeSignatures;
            delete file.header.keySignatures;
            const { flow, blocks } = await importFlow(file);

            expect(flow).toEqual(["C#", "D"]);
            const meter = blocks.find(block => blockName(block) === "meter");
            const byIndex = new Map(blocks.map(block => [block[0], block]));
            expect(byIndex.get(meter[4][1])[1][1].value).toBe(4);
        });

        it("changes meter but sets no key on a drum track", async () => {
            const { flow, blocks } = await importFlow(
                midiFile({
                    names: ["C2", "D2"],
                    percussion: true,
                    keySignatures: [[0, "F", "major"]],
                    timeSignatures: [
                        [0, [4, 4]],
                        [PPQ, [2, 4]]
                    ]
                })
            );

            expect(flow).toEqual(["drum", "meter 2/4", "drum"]);
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });
    });

    describe("velocity", () => {
        // Quarter notes at 120 bpm: each lasts half a second.
        const midiFile = ({ velocities, names, percussion = false }) => ({
            header: {
                ppq: 480,
                tempos: [{ ticks: 0, bpm: 120 }],
                timeSignatures: [{ ticks: 0, timeSignature: [4, 4] }]
            },
            tracks: [
                {
                    instrument: { name: "acoustic grand piano", percussion },
                    channel: percussion ? 9 : 0,
                    notes: velocities.flatMap((velocity, i) =>
                        (Array.isArray(velocity) ? velocity : [velocity]).map((v, j) => ({
                            name: names ? names[i] : ["C4", "E4", "G4"][j],
                            midi: 60 + j,
                            time: i * 0.5,
                            duration: 0.5,
                            velocity: v
                        }))
                    )
                }
            ]
        });

        // What the imported track plays, in order: "volume N" for each set synth volume
        // block and "note" for each note.
        const importFlow = async file => {
            await transcribeMidi(file);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            const byIndex = new Map(blocks.map(block => [block[0], block]));
            const flow = [];
            for (const block of blocks) {
                const name = blockName(block);
                if (name === "start") break;
                if (name === "setsynthvolume") {
                    const voice = byIndex.get(block[4][1])[1][1].value;
                    flow.push(`${voice} ${byIndex.get(block[4][2])[1][1].value}`);
                }
                if (name === "newnote") flow.push("note");
            }
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
            return flow;
        };

        it("sets the volume where the velocity changes", async () => {
            const flow = await importFlow(midiFile({ velocities: [0.1, 0.1, 1, 0.5] }));

            expect(flow).toEqual([
                "piano 10",
                "note",
                "note",
                "piano 100",
                "note",
                "piano 50",
                "note"
            ]);
        });

        it("reads back the velocities Save as MIDI writes", async () => {
            const flow = await importFlow(midiFile({ velocities: [13 / 127, 64 / 127, 1] }));

            expect(flow).toEqual(["piano 10", "note", "piano 50", "note", "piano 100", "note"]);
        });

        it("adds no block for the default volume or small changes", async () => {
            const flow = await importFlow(midiFile({ velocities: [0.5, 0.55, 0.46, 0.59] }));

            expect(flow).toEqual(["note", "note", "note", "note"]);
        });

        it("plays a chord at the volume of its loudest note", async () => {
            const flow = await importFlow(midiFile({ velocities: [[0.2, 0.9, 0.4]] }));

            expect(flow).toEqual(["piano 90", "note"]);
        });

        it("keeps the volume over a rest and for notes with no velocity", async () => {
            const file = midiFile({ velocities: [0.9, 0.9, undefined] });
            // A gap after the first note becomes a rest.
            file.tracks[0].notes[1].time = 1;
            file.tracks[0].notes[2].time = 1.5;
            const flow = await importFlow(file);

            expect(flow).toEqual(["piano 90", "note", "note", "note", "note"]);
        });

        it("sets the volume after a tempo change at the same note", async () => {
            const file = midiFile({ velocities: [0.5, 1] });
            file.header.tempos.push({ ticks: 480, bpm: 60 });
            await transcribeMidi(file);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            const byIndex = new Map(blocks.map(block => [block[0], block]));
            const setbpm = blocks.find(block => blockName(block) === "setbpm3");
            const vspace = byIndex.get(setbpm[4][3]);

            expect(blockName(byIndex.get(vspace[4][1]))).toBe("setsynthvolume");
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        it("sets the volume at the start of a later action", async () => {
            // The first action holds 25 notes, so the 26th starts the next one.
            const velocities = Array.from({ length: 27 }, (_, i) => (i < 25 ? 0.5 : 1));
            await transcribeMidi(midiFile({ velocities, names: velocities.map(() => "C4") }));
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            const byIndex = new Map(blocks.map(block => [block[0], block]));
            const actions = blocks.filter(block => blockName(block) === "action");

            expect(actions).toHaveLength(2);
            expect(blockName(byIndex.get(actions[1][4][2]))).toBe("setsynthvolume");
            expect(findUnreciprocatedConnections(blocks)).toEqual([]);
        });

        // A drum track whose notes are given as [midi number, velocity], one chord per entry.
        const drumFile = chords => {
            const file = midiFile({ velocities: [], percussion: true });
            file.tracks[0].notes = chords.flatMap((chord, i) =>
                chord.map(([midi, velocity]) => ({
                    name: "C2",
                    midi,
                    time: i * 0.5,
                    duration: 0.5,
                    velocity
                }))
            );
            return file;
        };

        it("sets the volume of a drum where its velocity changes", async () => {
            const flow = await importFlow(drumFile([[[38, 0.2]], [[38, 0.2]], [[38, 0.9]]]));

            expect(flow).toEqual(["snare drum 20", "note", "note", "snare drum 90", "note"]);
        });

        it("keeps a volume for each drum", async () => {
            const flow = await importFlow(
                drumFile([
                    [
                        [38, 0.9],
                        [36, 0.3]
                    ],
                    [
                        [38, 0.9],
                        [36, 0.8]
                    ],
                    [[41, 0.52]]
                ])
            );

            expect(flow).toEqual([
                "snare drum 90",
                "kick drum 30",
                "note",
                "kick drum 80",
                "note",
                "note"
            ]);
        });

        it("sets the volume of an unknown drum, which plays as a kick drum", async () => {
            const flow = await importFlow(drumFile([[[99, 0.9]]]));

            expect(flow).toEqual(["kick drum 90", "note"]);
        });

        it("reads back the drum velocities Save as MIDI writes", async () => {
            const flow = await importFlow(drumFile([[[38, 25 / 127]], [[38, 114 / 127]]]));

            expect(flow).toEqual(["snare drum 20", "note", "snare drum 90", "note"]);
        });
    });

    describe("source track names", () => {
        const importedNames = () => {
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            const byIndex = new Map(blocks.map(b => [b[0], b]));
            return blocks
                .filter(b => blockName(b) === "setturtlename2")
                .map(b => byIndex.get(b[4][1])[1][1].value);
        };

        it("uses a non-empty MIDI track name", async () => {
            const { Midi } = require("@tonejs/midi");
            const file = new Midi();
            file.header.setTempo(120);
            const track = file.addTrack();
            track.name = "Piano";
            track.addNote({ midi: 60, time: 0, duration: 1 });
            await transcribeMidi(new Midi(file.toArray()), 1000);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            const byIndex = new Map(blocks.map(b => [b[0], b]));
            const names = blocks
                .filter(b => blockName(b) === "setturtlename2")
                .map(b => byIndex.get(b[4][1])[1][1].value);
            expect(names).toEqual(["Piano"]);
        });

        it("falls back to trackN for an unnamed track", async () => {
            const { Midi } = require("@tonejs/midi");
            const file = new Midi();
            file.header.setTempo(120);
            const track = file.addTrack();
            track.addNote({ midi: 60, time: 0, duration: 1 });
            await transcribeMidi(new Midi(file.toArray()), 1000);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            const byIndex = new Map(blocks.map(b => [b[0], b]));
            const names = blocks
                .filter(b => blockName(b) === "setturtlename2")
                .map(b => byIndex.get(b[4][1])[1][1].value);
            expect(names).toEqual(["track0"]);
        });

        it("appends a voice suffix for multi-voice tracks", async () => {
            const { Midi } = require("@tonejs/midi");
            const file = new Midi();
            file.header.setTempo(120);
            const track = file.addTrack();
            track.name = "Strings";
            track.addNote({ midi: 60, time: 0, duration: 2 });
            track.addNote({ midi: 64, time: 0.5, duration: 1 });
            await transcribeMidi(new Midi(file.toArray()), 1000);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            const byIndex = new Map(blocks.map(b => [b[0], b]));
            const names = blocks
                .filter(b => blockName(b) === "setturtlename2")
                .map(b => byIndex.get(b[4][1])[1][1].value);
            expect(names).toEqual(["Strings voice 1", "Strings voice 2"]);
        });

        it("trims a padded MIDI track name", async () => {
            const { Midi } = require("@tonejs/midi");
            const file = new Midi();
            file.header.setTempo(120);
            const track = file.addTrack();
            track.name = "  Piano  ";
            track.addNote({ midi: 60, time: 0, duration: 1 });
            await transcribeMidi(new Midi(file.toArray()), 1000);
            expect(importedNames()).toEqual(["Piano"]);
        });

        it("falls back to trackN for a whitespace-only track name", async () => {
            const { Midi } = require("@tonejs/midi");
            const file = new Midi();
            file.header.setTempo(120);
            const track = file.addTrack();
            track.name = "   ";
            track.addNote({ midi: 60, time: 0, duration: 1 });
            await transcribeMidi(new Midi(file.toArray()), 1000);
            expect(importedNames()).toEqual(["track0"]);
        });

        it("deduplicates repeated source track names", async () => {
            const { Midi } = require("@tonejs/midi");
            const file = new Midi();
            file.header.setTempo(120);
            for (const name of ["Piano", "Piano", "Piano 2"]) {
                const track = file.addTrack();
                track.name = name;
                track.addNote({ midi: 60, time: 0, duration: 1 });
            }
            await transcribeMidi(new Midi(file.toArray()), 1000);
            expect(importedNames()).toEqual(["Piano", "Piano 2", "Piano 2 2"]);
        });

        it("deduplicates fallback names", async () => {
            const { Midi } = require("@tonejs/midi");
            const file = new Midi();
            file.header.setTempo(120);
            const unnamed = file.addTrack();
            unnamed.addNote({ midi: 60, time: 0, duration: 1 });
            const named = file.addTrack();
            named.name = "track0";
            named.addNote({ midi: 64, time: 0, duration: 1 });
            await transcribeMidi(new Midi(file.toArray()), 1000);
            expect(importedNames()).toEqual(["track0", "track0 2"]);
        });

        it("deduplicates multi-voice labels", async () => {
            const { Midi } = require("@tonejs/midi");
            const file = new Midi();
            file.header.setTempo(120);
            const strings = file.addTrack();
            strings.name = "Strings";
            strings.addNote({ midi: 60, time: 0, duration: 2 });
            strings.addNote({ midi: 64, time: 0.5, duration: 1 });
            const other = file.addTrack();
            other.name = "Strings voice 1";
            other.addNote({ midi: 67, time: 0, duration: 1 });
            await transcribeMidi(new Midi(file.toArray()), 1000);
            expect(importedNames()).toEqual([
                "Strings voice 1",
                "Strings voice 2",
                "Strings voice 1 2"
            ]);
        });

        it("avoids names already used by mice in the workspace", async () => {
            const { Midi } = require("@tonejs/midi");
            const file = new Midi();
            file.header.setTempo(120);
            const track = file.addTrack();
            track.name = "Piano";
            track.addNote({ midi: 60, time: 0, duration: 1 });
            activity.turtles = {
                getTurtleCount: () => 1,
                getTurtle: () => ({ name: "Piano" })
            };
            await transcribeMidi(new Midi(file.toArray()), 1000);
            expect(importedNames()).toEqual(["Piano 2"]);
        });

        it("treats numeric workspace turtle names as strings when reserving names", async () => {
            const { Midi } = require("@tonejs/midi");
            const file = new Midi();
            file.header.setTempo(120);
            for (const name of ["7", "0"]) {
                const track = file.addTrack();
                track.name = name;
                track.addNote({ midi: 60, time: 0, duration: 1 });
            }
            activity.turtles = {
                getTurtleCount: () => 2,
                getTurtle: index => ({ name: [7, 0][index] })
            };
            await transcribeMidi(new Midi(file.toArray()), 1000);
            expect(importedNames()).toEqual(["7 2", "0 2"]);
        });
    });

    describe("malformed tempo, meter, note name, and channel-9 percussion guards", () => {
        it("guards zero, negative, sub-0.5, and NaN BPM tempo events without emitting zero-duration notes", async () => {
            const malformedTemposMidi = {
                header: {
                    ppq: 480,
                    tempos: [
                        { ticks: 0, bpm: 0 },
                        { ticks: 480, bpm: 0.2 },
                        { ticks: 960, bpm: NaN },
                        { ticks: 1440, bpm: -120 }
                    ],
                    timeSignatures: [{ timeSignature: [4, 4], ticks: 0 }]
                },
                tracks: [
                    {
                        instrument: { name: "acoustic grand piano", percussion: false },
                        channel: 0,
                        notes: [
                            {
                                name: "C4",
                                midi: 60,
                                time: 0,
                                duration: 0.5,
                                ticks: 0,
                                durationTicks: 480
                            },
                            {
                                name: "D4",
                                midi: 62,
                                time: 0.5,
                                duration: 0.5,
                                ticks: 480,
                                durationTicks: 480
                            },
                            {
                                name: "E4",
                                midi: 64,
                                time: 1.0,
                                duration: 0.5,
                                ticks: 960,
                                durationTicks: 480
                            },
                            {
                                name: "F4",
                                midi: 65,
                                time: 1.5,
                                duration: 0.5,
                                ticks: 1440,
                                durationTicks: 480
                            }
                        ]
                    }
                ]
            };

            await transcribeMidi(malformedTemposMidi);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];

            const bpms = blocks
                .filter(b => Array.isArray(b[1]) && b[1][0] === "setbpm3")
                .map(b => blocks[b[4][1]][1][1].value);
            expect(bpms.length).toBeGreaterThan(0);
            bpms.forEach(bpm => {
                expect(Number.isFinite(bpm)).toBe(true);
                expect(bpm).toBeGreaterThanOrEqual(30);
                expect(bpm).toBeLessThanOrEqual(1000);
            });

            const durations = blocks
                .filter(b => Array.isArray(b[1]) && b[1][0] === "newnote")
                .map(b => {
                    const div = blocks[b[4][1]];
                    return [blocks[div[4][1]][1][1].value, blocks[div[4][2]][1][1].value];
                });
            expect(durations).toHaveLength(4);
            durations.forEach(([num, den]) => {
                expect(Number.isFinite(num)).toBe(true);
                expect(Number.isFinite(den)).toBe(true);
                expect(num).toBeGreaterThan(0);
                expect(den).toBeGreaterThan(0);
            });
        });

        it("keeps previous valid BPM when transitioning to NaN or negative BPM", async () => {
            for (const [initialBpm, invalidBpm] of [
                [90, NaN],
                [80, -120]
            ]) {
                loadNewBlocksSpy.mockClear();
                const transitionMidi = {
                    header: {
                        ppq: 480,
                        tempos: [
                            { ticks: 0, bpm: initialBpm },
                            { ticks: 480, bpm: invalidBpm }
                        ],
                        timeSignatures: [{ timeSignature: [4, 4], ticks: 0 }]
                    },
                    tracks: [
                        {
                            instrument: { name: "acoustic grand piano", percussion: false },
                            channel: 0,
                            notes: [
                                {
                                    name: "C4",
                                    midi: 60,
                                    time: 0,
                                    duration: 60 / initialBpm,
                                    ticks: 0,
                                    durationTicks: 480
                                },
                                {
                                    name: "D4",
                                    midi: 62,
                                    time: 60 / initialBpm,
                                    duration: 60 / initialBpm,
                                    ticks: 480,
                                    durationTicks: 480
                                }
                            ]
                        }
                    ]
                };

                await transcribeMidi(transitionMidi);
                const blocks = loadNewBlocksSpy.mock.calls[0][0];
                const bpms = blocks
                    .filter(b => Array.isArray(b[1]) && b[1][0] === "setbpm3")
                    .map(b => blocks[b[4][1]][1][1].value);
                // An invalid event retaining the same BPM needs no extra tempo block.
                expect(bpms).toEqual([initialBpm]);

                const durations = blocks
                    .filter(b => Array.isArray(b[1]) && b[1][0] === "newnote")
                    .map(b => {
                        const div = blocks[b[4][1]];
                        return [blocks[div[4][1]][1][1].value, blocks[div[4][2]][1][1].value];
                    });
                expect(durations).toEqual([
                    [1, 4],
                    [1, 4]
                ]);
            }
        });

        it("normalizes delayed sub-30 BPM consistently with Music Blocks playback bounds", async () => {
            const subMinDelayedMidi = {
                header: {
                    ppq: 480,
                    tempos: [{ ticks: 480, bpm: 0.2 }],
                    timeSignatures: [{ timeSignature: [4, 4], ticks: 0 }]
                },
                tracks: [
                    {
                        instrument: { name: "acoustic grand piano", percussion: false },
                        channel: 0,
                        notes: [
                            {
                                name: "C4",
                                midi: 60,
                                time: 0,
                                duration: 0.5,
                                ticks: 0,
                                durationTicks: 480
                            },
                            {
                                name: "E4",
                                midi: 64,
                                time: 0.5,
                                duration: 2,
                                ticks: 480,
                                durationTicks: 480
                            }
                        ]
                    }
                ]
            };

            await transcribeMidi(subMinDelayedMidi);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            const bpms = blocks
                .filter(b => Array.isArray(b[1]) && b[1][0] === "setbpm3")
                .map(b => blocks[b[4][1]][1][1].value);
            // Mid-track transition clamps 0.2 BPM to 30 BPM (MeterActions.setBPM floor);
            // start's initial 120 BPM block is appended afterward by finalizeTracks().
            expect(bpms).toEqual([30, 120]);

            const durations = blocks
                .filter(b => Array.isArray(b[1]) && b[1][0] === "newnote")
                .map(b => {
                    const div = blocks[b[4][1]];
                    return [blocks[div[4][1]][1][1].value, blocks[div[4][2]][1][1].value];
                });
            expect(durations).toEqual([
                [1, 4],
                [1, 4]
            ]);
        });

        it("falls back safely when tick durationTicks is negative on a valid second-timed note", async () => {
            const negDurTickMidi = {
                header: {
                    ppq: 480,
                    tempos: [{ ticks: 0, bpm: 120 }],
                    timeSignatures: [{ timeSignature: [4, 4], ticks: 0 }]
                },
                tracks: [
                    {
                        instrument: { name: "acoustic grand piano", percussion: false },
                        channel: 0,
                        notes: [
                            {
                                name: "C4",
                                midi: 60,
                                time: 0,
                                duration: 0.5,
                                ticks: 0,
                                durationTicks: -480
                            }
                        ]
                    }
                ]
            };

            await transcribeMidi(negDurTickMidi);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            const durations = blocks
                .filter(b => Array.isArray(b[1]) && b[1][0] === "newnote")
                .map(b => {
                    const div = blocks[b[4][1]];
                    return [blocks[div[4][1]][1][1].value, blocks[div[4][2]][1][1].value];
                });
            expect(durations).toEqual([[1, 4]]);
        });

        it("keeps chord grouping aligned when one simultaneous note lacks durationTicks under clamped tempo", async () => {
            const mixedChordMidi = {
                header: {
                    ppq: 480,
                    tempos: [{ ticks: 0, bpm: 2000 }],
                    timeSignatures: [{ timeSignature: [4, 4], ticks: 0 }]
                },
                tracks: [
                    {
                        instrument: { name: "acoustic grand piano", percussion: false },
                        channel: 0,
                        notes: [
                            {
                                name: "C4",
                                midi: 60,
                                time: 0.03,
                                duration: 0.03,
                                ticks: 480,
                                durationTicks: 480
                            },
                            {
                                name: "E4",
                                midi: 64,
                                time: 0.03,
                                duration: 0.03,
                                ticks: 480
                            }
                        ]
                    }
                ]
            };

            await transcribeMidi(mixedChordMidi);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            // Single voice stack (leading 1/4 rest + single 1/4 chord), no extra voice/note split.
            const pitchBlocks = blocks.filter(b => b[1] === "pitch");
            const noteBlocks = blocks.filter(b => Array.isArray(b[1]) && b[1][0] === "newnote");
            const startBlocks = blocks.filter(b => Array.isArray(b[1]) && b[1][0] === "start");
            expect(pitchBlocks).toHaveLength(2);
            expect(noteBlocks).toHaveLength(2);
            expect(startBlocks).toHaveLength(1);
        });

        it("keeps chord grouping aligned after an invalid tempo event when one note omits durationTicks", async () => {
            const invalidTempoMixedMidi = {
                header: {
                    ppq: 480,
                    tempos: [
                        { ticks: 0, bpm: 2000 },
                        { ticks: 240, bpm: NaN }
                    ],
                    timeSignatures: [{ timeSignature: [4, 4], ticks: 0 }]
                },
                tracks: [
                    {
                        instrument: { name: "acoustic grand piano", percussion: false },
                        channel: 0,
                        notes: [
                            {
                                name: "C4",
                                midi: 60,
                                time: 0.03,
                                duration: 0.03,
                                ticks: 480,
                                durationTicks: 480
                            },
                            {
                                name: "E4",
                                midi: 64,
                                time: 0.03,
                                duration: 0.03,
                                ticks: 480
                            }
                        ]
                    }
                ]
            };

            await transcribeMidi(invalidTempoMixedMidi);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            expect(blocks.filter(b => b[1] === "pitch")).toHaveLength(2);
            expect(blocks.filter(b => Array.isArray(b[1]) && b[1][0] === "newnote")).toHaveLength(
                2
            );
            expect(blocks.filter(b => Array.isArray(b[1]) && b[1][0] === "start")).toHaveLength(1);
        });

        it("applies every tempo event at the same tick when computing fallback durations and chord alignment", async () => {
            const equalTickTempoMidi = {
                header: {
                    ppq: 480,
                    tempos: [
                        { ticks: 0, bpm: 120 },
                        { ticks: 480, bpm: 120 },
                        { ticks: 480, bpm: 2000 }
                    ],
                    timeSignatures: [{ timeSignature: [4, 4], ticks: 0 }]
                },
                tracks: [
                    {
                        instrument: { name: "acoustic grand piano", percussion: false },
                        channel: 0,
                        notes: [
                            {
                                name: "C4",
                                midi: 60,
                                time: 0,
                                duration: 0.53,
                                ticks: 0,
                                durationTicks: 960
                            },
                            {
                                name: "E4",
                                midi: 64,
                                time: 0,
                                duration: 0.53,
                                ticks: 0
                            }
                        ]
                    }
                ]
            };

            await transcribeMidi(equalTickTempoMidi);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            expect(blocks.filter(b => b[1] === "tie")).toHaveLength(1);
            expect(blocks.filter(b => b[1] === "pitch")).toHaveLength(4);
            const notes = blocks.filter(b => Array.isArray(b[1]) && b[1][0] === "newnote");
            expect(notes).toHaveLength(2);
            expect(blocks.filter(b => Array.isArray(b[1]) && b[1][0] === "start")).toHaveLength(1);
            const div = blocks[notes[0][4][1]];
            expect([blocks[div[4][1]][1][1].value, blocks[div[4][2]][1][1].value]).toEqual([1, 4]);
        });

        it("preserves the last effective tick-zero tempo when ppq is invalid", async () => {
            const multiTickZeroInvalidPpqMidi = {
                header: {
                    ppq: 0,
                    tempos: [
                        { ticks: 0, bpm: 120 },
                        { ticks: 0, bpm: 60 }
                    ],
                    timeSignatures: [{ timeSignature: [4, 4], ticks: 0 }]
                },
                tracks: [
                    {
                        instrument: { name: "acoustic grand piano", percussion: false },
                        channel: 0,
                        notes: [
                            {
                                name: "C4",
                                midi: 60,
                                time: 0,
                                duration: 1.0,
                                ticks: 0,
                                durationTicks: 480
                            }
                        ]
                    }
                ]
            };

            await transcribeMidi(multiTickZeroInvalidPpqMidi);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            const bpms = blocks
                .filter(b => Array.isArray(b[1]) && b[1][0] === "setbpm3")
                .map(b => blocks[b[4][1]][1][1].value);
            expect(bpms).toEqual([60]);
            const notes = blocks.filter(b => Array.isArray(b[1]) && b[1][0] === "newnote");
            const div = blocks[notes[0][4][1]];
            expect([blocks[div[4][1]][1][1].value, blocks[div[4][2]][1][1].value]).toEqual([1, 4]);
        });

        it("integrates second-based fallback durations piecewise across mid-note tempo changes", async () => {
            const crossTempoChordMidi = {
                header: {
                    ppq: 480,
                    tempos: [
                        { ticks: 0, bpm: 2000 },
                        { ticks: 480, bpm: 120 }
                    ],
                    timeSignatures: [{ timeSignature: [4, 4], ticks: 0 }]
                },
                tracks: [
                    {
                        instrument: { name: "acoustic grand piano", percussion: false },
                        channel: 0,
                        notes: [
                            {
                                name: "C4",
                                midi: 60,
                                time: 0,
                                duration: 0.53,
                                ticks: 0,
                                durationTicks: 960
                            },
                            {
                                name: "E4",
                                midi: 64,
                                time: 0,
                                duration: 0.53,
                                ticks: 0
                            }
                        ]
                    }
                ]
            };

            await transcribeMidi(crossTempoChordMidi);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            expect(blocks.filter(b => b[1] === "tie")).toHaveLength(1);
            // Both pitches remain in one voice, tied across the tempo boundary.
            expect(blocks.filter(b => b[1] === "pitch")).toHaveLength(4);
            expect(blocks.filter(b => Array.isArray(b[1]) && b[1][0] === "newnote")).toHaveLength(
                2
            );
            expect(blocks.filter(b => Array.isArray(b[1]) && b[1][0] === "start")).toHaveLength(1);
        });

        it("falls back safely when durationTicks is missing and timeSignature is invalid", async () => {
            const badHeaderMidi = {
                header: {
                    ppq: 480,
                    tempos: [{ ticks: 480, bpm: 150 }],
                    timeSignatures: [{ timeSignature: [0, 0], ticks: 0 }]
                },
                tracks: [
                    {
                        instrument: { name: "acoustic grand piano", percussion: false },
                        channel: 0,
                        notes: [
                            { name: "C4", midi: 60, time: 0, duration: 0.5, ticks: 0 },
                            { name: "G4", midi: 67, time: 0.5, duration: 0.5, ticks: 480 }
                        ]
                    }
                ]
            };

            await transcribeMidi(badHeaderMidi);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            const meters = blocks.filter(b => b[1] === "meter");
            expect(meters.length).toBe(1);
            expect(blocks[meters[0][4][1]][1][1].value).toBe(4);
            const noteBlocks = blocks.filter(b => Array.isArray(b[1]) && b[1][0] === "newnote");
            expect(noteBlocks).toHaveLength(2);
        });

        it("clamps BPM above 1000 to 1000 consistently for both immediate and delayed tempo events", async () => {
            for (const [tempoTicks, noteStartSec] of [
                [0, 0],
                [480, 0.25]
            ]) {
                loadNewBlocksSpy.mockClear();
                const fastMidi = {
                    header: {
                        ppq: 480,
                        tempos: [{ ticks: tempoTicks, bpm: 2000 }],
                        timeSignatures: [{ timeSignature: [4, 4], ticks: 0 }]
                    },
                    tracks: [
                        {
                            instrument: { name: "acoustic grand piano", percussion: false },
                            channel: 0,
                            notes: [
                                {
                                    name: "C4",
                                    midi: 60,
                                    time: noteStartSec,
                                    duration: 0.03,
                                    ticks: tempoTicks,
                                    durationTicks: 480
                                }
                            ]
                        }
                    ]
                };

                await transcribeMidi(fastMidi);
                const blocks = loadNewBlocksSpy.mock.calls[0][0];
                const bpms = blocks
                    .filter(b => Array.isArray(b[1]) && b[1][0] === "setbpm3")
                    .map(b => blocks[b[4][1]][1][1].value);
                expect(bpms).toContain(1000);

                const durations = blocks
                    .filter(b => Array.isArray(b[1]) && b[1][0] === "newnote")
                    .map(b => {
                        const div = blocks[b[4][1]];
                        return [blocks[div[4][1]][1][1].value, blocks[div[4][2]][1][1].value];
                    });
                const expectedNotes =
                    tempoTicks === 0
                        ? [[1, 4]]
                        : [
                              [1, 4],
                              [1, 4]
                          ];
                expect(durations).toEqual(expectedNotes);
            }
        });

        it("keeps tempo boundaries and note positions aligned on rounded fractional BPMs", async () => {
            const fractionalTempoMidi = {
                header: {
                    ppq: 480,
                    tempos: [
                        { ticks: 0, bpm: 60.4 },
                        { ticks: 19200, bpm: 120 }
                    ],
                    timeSignatures: [{ timeSignature: [4, 4], ticks: 0 }]
                },
                tracks: [
                    {
                        instrument: { name: "acoustic grand piano", percussion: false },
                        channel: 0,
                        notes: [
                            {
                                name: "C4",
                                midi: 60,
                                time: 39.74,
                                duration: 0.5,
                                ticks: 19200,
                                durationTicks: 480
                            }
                        ]
                    }
                ]
            };

            await transcribeMidi(fractionalTempoMidi);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            const bpms = blocks
                .filter(b => Array.isArray(b[1]) && b[1][0] === "setbpm3")
                .map(b => blocks[b[4][1]][1][1].value);
            expect(bpms).toEqual([120, 60]);

            const durations = blocks
                .filter(b => Array.isArray(b[1]) && b[1][0] === "newnote")
                .map(b => {
                    const div = blocks[b[4][1]];
                    return [blocks[div[4][1]][1][1].value, blocks[div[4][2]][1][1].value];
                });
            // Last note starts exactly at 19200 ticks = 40.00s under sanitized 60 BPM, selecting 120 BPM.
            expect(durations[durations.length - 1]).toEqual([1, 4]);
        });

        it("guards invalid ppq safely when notes provide finite ticks and durationTicks", async () => {
            const invalidPpqMidi = {
                header: {
                    ppq: 0,
                    tempos: [{ ticks: 480, bpm: 90 }],
                    timeSignatures: [{ timeSignature: [4, 4], ticks: 0 }]
                },
                tracks: [
                    {
                        instrument: { name: "acoustic grand piano", percussion: false },
                        channel: 0,
                        notes: [
                            {
                                name: "C4",
                                midi: 60,
                                time: 0,
                                duration: 0.5,
                                ticks: 0,
                                durationTicks: 480
                            },
                            {
                                name: "G4",
                                midi: 67,
                                time: 0.5,
                                duration: 0.5,
                                ticks: 480,
                                durationTicks: 480
                            }
                        ]
                    }
                ]
            };

            await transcribeMidi(invalidPpqMidi);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            // With ppq: 0 and delayed 90 BPM event, opening notes stay at 120 BPM rather than
            // letting the delayed event collapse to start: 0.
            const delayedBpms = blocks
                .filter(b => Array.isArray(b[1]) && b[1][0] === "setbpm3")
                .map(b => blocks[b[4][1]][1][1].value);
            expect(delayedBpms).toEqual([120]);
            const delayedDurations = blocks
                .filter(b => Array.isArray(b[1]) && b[1][0] === "newnote")
                .map(b => {
                    const div = blocks[b[4][1]];
                    return [blocks[div[4][1]][1][1].value, blocks[div[4][2]][1][1].value];
                });
            expect(delayedDurations).toEqual([
                [1, 4],
                [1, 4]
            ]);

            loadNewBlocksSpy.mockClear();
            await transcribeMidi({
                ...invalidPpqMidi,
                header: {
                    ...invalidPpqMidi.header,
                    tempos: [{ ticks: 0, bpm: 120 }]
                }
            });
            const nonDelayedBlocks = loadNewBlocksSpy.mock.calls[0][0];
            const nonDelayedDurations = nonDelayedBlocks
                .filter(b => Array.isArray(b[1]) && b[1][0] === "newnote")
                .map(b => {
                    const div = nonDelayedBlocks[b[4][1]];
                    return [
                        nonDelayedBlocks[div[4][1]][1][1].value,
                        nonDelayedBlocks[div[4][2]][1][1].value
                    ];
                });
            expect(nonDelayedDurations).toEqual([
                [1, 4],
                [1, 4]
            ]);
        });

        it("sorts out-of-order tempo events by tick before computing note timing", async () => {
            const unsortedTemposMidi = {
                header: {
                    ppq: 480,
                    tempos: [
                        { ticks: 960, bpm: 60 },
                        { ticks: 480, bpm: 120 }
                    ],
                    timeSignatures: [{ timeSignature: [4, 4], ticks: 0 }]
                },
                tracks: [
                    {
                        instrument: { name: "acoustic grand piano", percussion: false },
                        channel: 0,
                        notes: [
                            {
                                name: "C4",
                                midi: 60,
                                time: 0.5,
                                duration: 0.5,
                                ticks: 480,
                                durationTicks: 480
                            },
                            {
                                name: "D4",
                                midi: 62,
                                time: 1.0,
                                duration: 1.0,
                                ticks: 960,
                                durationTicks: 480
                            }
                        ]
                    }
                ]
            };

            await transcribeMidi(unsortedTemposMidi);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            const bpms = blocks
                .filter(b => Array.isArray(b[1]) && b[1][0] === "setbpm3")
                .map(b => blocks[b[4][1]][1][1].value);
            // The 120 BPM event at tick 480 is redundant. Only 60 BPM changes the flow.
            expect(bpms).toEqual([60, 120]);

            const durations = blocks
                .filter(b => Array.isArray(b[1]) && b[1][0] === "newnote")
                .map(b => {
                    const div = blocks[b[4][1]];
                    return [blocks[div[4][1]][1][1].value, blocks[div[4][2]][1][1].value];
                });
            // Leading rest (1/4 at 120 BPM) + C4 (1/4 at 120 BPM) + D4 (1/4 at 60 BPM)
            expect(durations).toEqual([
                [1, 4],
                [1, 4],
                [1, 4]
            ]);
        });

        it("treats MIDI channel 9 as percussion even when track.instrument is missing or percussion is false", async () => {
            const ch9Midi = {
                header: {
                    ppq: 480,
                    tempos: [{ ticks: 0, bpm: 120 }],
                    timeSignatures: [{ timeSignature: [4, 4], ticks: 0 }]
                },
                tracks: [
                    {
                        channel: 9,
                        notes: [{ name: "Snare Drum", midi: 38, time: 0, duration: 0.5 }]
                    },
                    {
                        instrument: { name: "standard kit", percussion: false },
                        channel: 9,
                        notes: [{ name: "Kick Drum", midi: 36, time: 0, duration: 0.5 }]
                    }
                ]
            };

            await transcribeMidi(ch9Midi);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            const drumBlocks = blocks.filter(b => b[1] === "playdrum");
            const pitchBlocks = blocks.filter(b => b[1] === "pitch");
            expect(drumBlocks).toHaveLength(2);
            expect(pitchBlocks).toHaveLength(0);
        });

        it("falls back safely when a melodic note has no octave suffix or non-string name", async () => {
            const bareNoteMidi = {
                header: {
                    ppq: 480,
                    tempos: [{ ticks: 0, bpm: 120 }],
                    timeSignatures: [{ timeSignature: [4, 4], ticks: 0 }]
                },
                tracks: [
                    {
                        instrument: { name: "acoustic grand piano", percussion: false },
                        channel: 0,
                        notes: [
                            { name: "C", midi: 60, time: 0, duration: 0.5 },
                            { name: "", midi: 60, time: 0.5, duration: 0.5 },
                            { name: null, midi: 60, time: 1.0, duration: 0.5 }
                        ]
                    }
                ]
            };

            await transcribeMidi(bareNoteMidi);
            const blocks = loadNewBlocksSpy.mock.calls[0][0];
            const pitchBlocks = blocks.filter(b => b[1] === "pitch");
            expect(pitchBlocks).toHaveLength(3);
            pitchBlocks.forEach(pb => {
                const pitchName = blocks[pb[4][1]][1][1].value;
                const octave = blocks[pb[4][2]][1][1].value;
                expect([pitchName, octave]).toEqual(["C", 4]);
            });
        });

        it("falls back to 120 BPM when header.tempos is non-array or has malformed entries", async () => {
            for (const tempos of [
                null,
                [null, { ticks: NaN, bpm: 90 }, { ticks: -480, bpm: 90 }]
            ]) {
                loadNewBlocksSpy.mockClear();
                const malformedContainerMidi = {
                    header: {
                        ppq: 480,
                        tempos,
                        timeSignatures: [{ timeSignature: [4, 4], ticks: 0 }]
                    },
                    tracks: [
                        {
                            instrument: { name: "acoustic grand piano", percussion: false },
                            channel: 0,
                            notes: [
                                {
                                    name: "C4",
                                    midi: 60,
                                    time: 0,
                                    duration: 0.5,
                                    ticks: 0,
                                    durationTicks: 480
                                }
                            ]
                        }
                    ]
                };

                await transcribeMidi(malformedContainerMidi);
                const blocks = loadNewBlocksSpy.mock.calls[0][0];
                const bpms = blocks
                    .filter(b => Array.isArray(b[1]) && b[1][0] === "setbpm3")
                    .map(b => blocks[b[4][1]][1][1].value);
                expect(bpms).toEqual([120]);

                const durations = blocks
                    .filter(b => Array.isArray(b[1]) && b[1][0] === "newnote")
                    .map(b => {
                        const div = blocks[b[4][1]];
                        return [blocks[div[4][1]][1][1].value, blocks[div[4][2]][1][1].value];
                    });
                expect(durations).toEqual([[1, 4]]);
            }
        });

        it("avoids overflow for extreme subnormal raw BPM during raw-to-normalized fallback", async () => {
            const makeExtremeBpmMidi = note => ({
                header: {
                    ppq: 480,
                    tempos: [{ ticks: 0, bpm: 3e-307 }],
                    timeSignatures: [{ timeSignature: [4, 4], ticks: 0 }]
                },
                tracks: [
                    {
                        instrument: { name: "acoustic grand piano", percussion: false },
                        channel: 0,
                        notes: [note]
                    }
                ]
            });

            await transcribeMidi(
                makeExtremeBpmMidi({
                    name: "C4",
                    midi: 60,
                    time: 0,
                    duration: 1.25e306,
                    ticks: 0,
                    durationTicks: 3
                })
            );
            const tickBlocks = loadNewBlocksSpy.mock.calls[0][0];
            const tickDurations = tickBlocks
                .filter(b => Array.isArray(b[1]) && b[1][0] === "newnote")
                .map(b => {
                    const div = tickBlocks[b[4][1]];
                    return [tickBlocks[div[4][1]][1][1].value, tickBlocks[div[4][2]][1][1].value];
                });
            expect(tickDurations).toHaveLength(1);

            loadNewBlocksSpy.mockClear();
            await transcribeMidi(
                makeExtremeBpmMidi({
                    name: "C4",
                    midi: 60,
                    time: 0,
                    duration: 1.25e306,
                    ticks: 0
                })
            );
            const fallbackBlocks = loadNewBlocksSpy.mock.calls[0][0];
            const fallbackBpms = fallbackBlocks
                .filter(b => Array.isArray(b[1]) && b[1][0] === "setbpm3")
                .map(b => fallbackBlocks[b[4][1]][1][1].value);
            expect(fallbackBpms).toEqual([30]);

            const fallbackDurations = fallbackBlocks
                .filter(b => Array.isArray(b[1]) && b[1][0] === "newnote")
                .map(b => {
                    const div = fallbackBlocks[b[4][1]];
                    return [
                        fallbackBlocks[div[4][1]][1][1].value,
                        fallbackBlocks[div[4][2]][1][1].value
                    ];
                });
            expect(fallbackDurations).toEqual(tickDurations);
        });
    });

    describe("drum tracks saved by Music Blocks", () => {
        const { DRUM_MIDI_MAP, REVERSE_DRUM_MIDI_MAP } = require("../utils/musicutils-constants");

        beforeEach(() => {
            global.getMidiDrum = jest.fn(() => DRUM_MIDI_MAP);
            global.getReverseDrumMidi = jest.fn(() => REVERSE_DRUM_MIDI_MAP);
        });

        afterEach(() => {
            delete global.getMidiDrum;
            delete global.getReverseDrumMidi;
        });

        const importedDrum = async (name, midi) => {
            loadNewBlocksSpy.mockClear();
            await transcribeMidi({
                header: mockMidi.header,
                tracks: [
                    {
                        name,
                        instrument: { name: "drums", percussion: true },
                        channel: 9,
                        notes: [{ name: "C2", midi, time: 0, duration: 0.5 }]
                    }
                ]
            });
            const block = loadNewBlocksSpy.mock.calls[0][0].find(
                ([, type]) => Array.isArray(type) && type[0] === "drumname"
            );
            return block[1][1].value;
        };

        it.each(Object.entries(DRUM_MIDI_MAP))("should import %s as itself", async (drum, midi) => {
            expect(await importedDrum(`Track 1 - ${drum}`, midi)).toBe(drum);
        });

        it.each([
            ["a drum saved to another key", "Track 1 - japanese drum", 38],
            ["an unknown drum", "Track 1 - my sample", 38],
            ["an inherited property", "Track 1 - constructor", 38],
            ["a title from another program", "japanese drum", 38],
            ["no drum", "Track 1 - ", 38],
            ["nothing", "", 38],
            ["no title", undefined, 38]
        ])("should import by key when the title names %s", async (_case, name, midi) => {
            expect(await importedDrum(name, midi)).toBe("snare drum");
        });
    });
});
