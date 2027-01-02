/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2025 Om Santosh Suneri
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

global._ = str => str;
const {
    TACAT,
    TAPAL,
    TASCORE,
    PALS,
    PALS_INDEX_MAP,
    PALLABELS,
    analyzeProject,
    scoreToChartData,
    getChartOptions,
    runAnalytics,
    getStatsFromNotation
} = require("../rubrics");
const { isCustomTemperament, getTemperament } = require("../utils/musicutils");

global.last = jest.fn();
global.isCustomTemperament = isCustomTemperament;
global.getTemperament = getTemperament;
global.TextEncoder = require("util").TextEncoder;
global.TextDecoder = require("util").TextDecoder;

jest.mock("../utils/musicutils", () => ({
    isCustomTemperament: jest.fn(() => false),
    getTemperament: jest.fn(() => [])
}));
jest.mock("../utils/utils.js", () => ({
    _: jest.fn(str => str)
}));

describe("rubrics.js test suite", () => {
    describe("analyzeProject", () => {
        it("should return an array of scores", () => {
            const activity = {
                blocks: {
                    blockList: [
                        { name: "note", connections: [null, {}] },
                        { name: "setbpm", connections: [null, {}, {}] },
                        { name: "random", connections: [null] }
                    ]
                }
            };
            const result = analyzeProject(activity);
            expect(Array.isArray(result)).toBe(true);
            expect(result.length).toBe(PALS.length);
        });

        it("should calculate correct category and palette scores using PALS_INDEX_MAP", () => {
            const activity = {
                blocks: {
                    blockList: [{ name: "forward", connections: ["conn1"] }]
                }
            };
            const result = analyzeProject(activity);
            const turtlepIndex = PALS_INDEX_MAP.get("turtlep");
            // TASCORE["forward"] (3) + TASCORE["turtlep"] (5) = 8
            expect(result[turtlepIndex]).toBe(8);
        });

        it.each([
            ["setbpm3", "notesp"],
            ["everybeatdonew", "notesp"],
            ["scaledegree2", "pitchp"],
            ["mapdrum", "tonep"],
            ["decrescendo", "tonep"],
            ["staccatofactor", "tonep"],
            ["scrollxy", "turtlep"],
            ["xor", "numberp"],
            ["decrementOne", "boxp"],
            ["loadHeapFromApp", "boxp"],
            ["setDict2", "boxp"],
            ["input", "sensorp"],
            ["erasemedia", "mediap"],
            ["newturtle", "micep"]
        ])("counts the %s block toward %s", (name, palette) => {
            const scores = analyzeProject({
                blocks: { blockList: [{ name, connections: [0, 1, 1, null] }] }
            });
            expect(scores[PALS_INDEX_MAP.get(palette)]).toBeGreaterThan(0);
        });

        it.each(["decrescendo", "mapdrum", "setscalartransposition", "setturtle", "wrap"])(
            "does not count an empty %s block",
            name => {
                const scores = analyzeProject({
                    blocks: { blockList: [{ name, connections: [0, 1, null, 2] }] }
                });
                expect(scores.every(score => score === 0)).toBe(true);
            }
        );

        it("should ignore blocks in trash", () => {
            const activity = {
                blocks: {
                    blockList: [
                        { name: "note", trash: true, connections: [null, {}] },
                        { name: "setbpm", trash: false, connections: [null, {}, {}] }
                    ]
                }
            };
            const result = analyzeProject(activity);
            expect(result).toBeInstanceOf(Array);
        });

        it("should correctly map palettes to their indices in PALS_INDEX_MAP", () => {
            expect(PALS_INDEX_MAP).toBeInstanceOf(Map);
            expect(PALS_INDEX_MAP.size).toBe(PALS.length);
            PALS.forEach((pal, idx) => {
                expect(PALS_INDEX_MAP.get(pal)).toBe(idx);
            });
        });

        it("should warn when TAPAL value is not found in PALS_INDEX_MAP in cats loop", () => {
            const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
            const origIndex = PALS_INDEX_MAP.get("numberp");
            PALS_INDEX_MAP.delete("numberp");

            const activity = {
                blocks: {
                    blockList: [{ name: "random", connections: ["conn1"] }]
                }
            };
            analyzeProject(activity);

            expect(warnSpy).toHaveBeenCalledWith(
                "rubrics: TAPAL value not found in PALS:",
                "numberp"
            );
            warnSpy.mockRestore();
            PALS_INDEX_MAP.set("numberp", origIndex);
        });

        it("should warn when pal is not found in PALS_INDEX_MAP in pals loop", () => {
            const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
            const origIndex = PALS_INDEX_MAP.get("turtlep");
            PALS_INDEX_MAP.delete("turtlep");

            const activity = {
                blocks: {
                    blockList: [{ name: "forward", connections: ["conn1"] }]
                }
            };
            analyzeProject(activity);

            expect(warnSpy).toHaveBeenCalledWith("rubrics: pal not found in PALS:", "turtlep");
            warnSpy.mockRestore();
            PALS_INDEX_MAP.set("turtlep", origIndex);
        });

        it("skips a slot-1 flow block (tie/start/...) whose child connection is empty", () => {
            const notespIdx = PALS_INDEX_MAP.get("notesp");

            const withChild = analyzeProject({
                blocks: { blockList: [{ name: "tie", connections: [null, {}] }] }
            });
            const withoutChild = analyzeProject({
                blocks: { blockList: [{ name: "tie", connections: [null, null] }] }
            });

            // A "tie" with a real child flow scores rhythm points; an empty one
            // is dropped before scoring.
            expect(withChild[notespIdx]).toBeGreaterThan(0);
            expect(withoutChild.every(score => score === 0)).toBe(true);
        });

        it("skips a tuplet2 block whose slot-3 connection is empty", () => {
            const scored = analyzeProject({
                blocks: { blockList: [{ name: "tuplet2", connections: [null, {}, {}, {}] }] }
            });
            const dropped = analyzeProject({
                blocks: { blockList: [{ name: "tuplet2", connections: [null, {}, {}, null] }] }
            });

            expect(scored.some(score => score > 0)).toBe(true);
            expect(dropped.every(score => score === 0)).toBe(true);
        });

        it("skips an invert block whose slot-4 connection is empty", () => {
            const kept = analyzeProject({
                blocks: {
                    blockList: [{ name: "invert", connections: [null, {}, {}, {}, {}] }]
                }
            });
            const dropped = analyzeProject({
                blocks: {
                    blockList: [{ name: "invert", connections: [null, {}, {}, {}, null] }]
                }
            });

            expect(Array.isArray(kept)).toBe(true);
            expect(dropped.every(score => score === 0)).toBe(true);
        });

        it("skips a rhythmicdot2 block whose child flow slot is empty", () => {
            const notespIdx = PALS_INDEX_MAP.get("notesp");

            const populated = analyzeProject({
                blocks: {
                    blockList: [{ name: "rhythmicdot2", connections: [null, {}, {}, {}] }]
                }
            });
            const empty = analyzeProject({
                blocks: {
                    blockList: [{ name: "rhythmicdot2", connections: [null, {}, null, {}] }]
                }
            });

            expect(populated[notespIdx]).toBeGreaterThan(0);
            expect(empty.every(score => score === 0)).toBe(true);
        });

        it("scores a switch block under the ifthen category", () => {
            const flowpIdx = PALS_INDEX_MAP.get("flowp");

            const result = analyzeProject({
                blocks: {
                    blockList: [{ name: "switch", connections: ["parent", {}, {}, {}] }]
                }
            });

            // TASCORE["ifthen"] (5) + TASCORE["flowp"] (2.5) = 7.5
            expect(result[flowpIdx]).toBe(7.5);
        });

        it.each(["staccatofactor", "slurfactor"])("scores %s under the tone palette", blockName => {
            const tonepIdx = PALS_INDEX_MAP.get("tonep");

            const result = analyzeProject({
                blocks: {
                    blockList: [{ name: blockName, connections: [0] }]
                }
            });

            // TASCORE["tonefactor"] = 5
            expect(result[tonepIdx]).toBe(5);
        });

        it("maps every TACAT category to a known palette and score bin", () => {
            const unknownCategories = Object.entries(TACAT)
                .filter(([, category]) => category !== "ignore")
                .filter(([, category]) => !(category in TAPAL) || !(category in TASCORE))
                .map(([blockName, category]) => `${blockName} -> ${category}`);

            expect(unknownCategories).toEqual([]);
        });

        it("logs a debug line for a retained block that is absent from the catalog", () => {
            const debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});

            analyzeProject({
                blocks: {
                    blockList: [{ name: "notacatalogblock", connections: [{}, {}] }]
                }
            });

            expect(debugSpy).toHaveBeenCalledWith("notacatalogblock not in catalog");
            debugSpy.mockRestore();
        });
    });

    describe("scoreToChartData", () => {
        it("should return a properly formatted chart data object", () => {
            const scores = [10, 20, 30, 40, 50];
            const chartData = scoreToChartData(scores);

            expect(chartData).toHaveProperty("labels");
            expect(chartData).toHaveProperty("datasets");
            expect(Array.isArray(chartData.labels)).toBe(true);
            expect(chartData.datasets).toHaveLength(1);
            expect(chartData.datasets[0]).toHaveProperty("data");
            expect(chartData.datasets[0].data.length).toBe(scores.length);
        });

        it("handles an all-zero score vector without dividing by zero", () => {
            const chartData = scoreToChartData([0, 0, 0]);

            expect(chartData.datasets[0].data).toEqual([0, 0, 0]);
        });
    });

    describe("getChartOptions", () => {
        it("should return an object with correct chart settings", () => {
            const callback = jest.fn();
            const options = getChartOptions(callback);

            expect(options).toHaveProperty("onAnimationComplete", callback);
            expect(options).toHaveProperty("scaleShowLine", true);
            expect(options).toHaveProperty("datasetFill", true);
        });
    });

    describe("runAnalytics", () => {
        it("should set correct properties on logo object", () => {
            const activity = {
                logo: {
                    runningLilypond: false,
                    collectingStats: false,
                    notation: {
                        notationStaging: {},
                        notationDrumStaging: {}
                    },
                    runLogoCommands: jest.fn()
                },
                turtles: {
                    turtleList: [{ painter: { doClear: jest.fn() } }],
                    getTurtleCount: jest.fn(() => 1),
                    getTurtle: jest.fn(id => ({
                        painter: { doClear: jest.fn() }
                    }))
                }
            };

            runAnalytics(activity);

            expect(activity.logo.runningLilypond).toBe(true);
            expect(activity.logo.collectingStats).toBe(true);
            expect(activity.logo.runLogoCommands).toHaveBeenCalled();
        });
    });

    describe("getStatsFromNotation", () => {
        it("should return an object with musical statistics", () => {
            const activity = {
                logo: {
                    notation: {
                        notationStaging: {
                            0: [["C4", "D4"], 3],
                            1: [["E4", "F4"], 5]
                        }
                    },
                    synth: {
                        inTemperament: false,
                        _getFrequency: jest.fn(note => note.length * 100)
                    }
                },
                blocks: {
                    blockList: [
                        {
                            name: "rest2",
                            trash: false,
                            protoblock: { palette: { name: "ornament" } }
                        }
                    ]
                }
            };

            const stats = getStatsFromNotation(activity);

            expect(stats).toHaveProperty("numberOfNotes");
            expect(stats.numberOfNotes).toBeGreaterThan(0);
            expect(stats).toHaveProperty("rests", 1);
            expect(stats).toHaveProperty("ornaments", 1);
        });

        it("counts tuplet groupings, tracks the pitch range and reads articulation markers", () => {
            const freq = { C4: 300, D4: 100, F4: 400, G4: 500 };
            // Staging items are [notes, note value, dots, tuplet, roundDown, ...].
            const activity = {
                logo: {
                    notation: {
                        notationStaging: {
                            0: [
                                [["C4"], 2, 0, null, undefined],
                                [["D4", "F4"], 1, 0, [3, 4], 8],
                                [["G4"], 1, 0, [5, 4], 16],
                                [["R"], 4, 0, null, undefined],
                                "begin articulation",
                                "end articulation"
                            ]
                        }
                    },
                    synth: {
                        inTemperament: "equal",
                        _getFrequency: jest.fn(note => freq[note] ?? NaN)
                    }
                },
                blocks: {
                    blockList: [
                        {
                            name: "rest2",
                            trash: false,
                            protoblock: { palette: { name: "rhythm" } }
                        },
                        { name: "flat", trash: true },
                        {
                            name: "flat",
                            trash: false,
                            protoblock: { palette: { name: "ornament" } }
                        }
                    ]
                }
            };

            const stats = getStatsFromNotation(activity);

            // The half note C4 is not a tuplet.
            expect(stats.duples).toBe(0);
            expect(stats.triplets).toBe(1);
            expect(stats.quintuplets).toBe(1);
            // C4, D4, F4, G4 and the rest "R" each count as a note.
            expect(stats.numberOfNotes).toBe(5);
            // D4 is the cheapest frequency, G4 the dearest. Each tuple is
            // [noteName, runningNoteId, frequency]; the ids follow encounter
            // order C4=0, D4=1, F4=2, G4=3.
            expect(stats.lowestNote).toEqual(["D4", 1, 100]);
            expect(stats.highestNote).toEqual(["G4", 3, 500]);
            expect(stats.pitchNames.has("R")).toBe(true);
            expect(stats.pitchNames.has("C")).toBe(true);
            // Both markers are recorded by their staging index. Assert the
            // combined count rather than that they both land in .begin, so the
            // test still holds if the "end articulation" branch is later
            // corrected to push into .end.
            expect(stats.articulation.begin).toContain("4");
            expect(stats.articulation.begin.length + stats.articulation.end.length).toBe(2);
            expect(stats.rests).toBe(1);
            expect(stats.ornaments).toBe(1);
        });

        it("counts tuplets from the notation that real note values produce", () => {
            const { durationToNoteValue } = require("../utils/musicutils-rhythm");
            // A half note, three triplet eighths (1/12) and two quintuplet
            // sixteenths (1/20), staged the way doUpdateNotation stages them.
            const notes = [
                ["C4", 2],
                ["D4", 4],
                ["E4", 12],
                ["F4", 12],
                ["G4", 12],
                ["A4", 20],
                ["B4", 20]
            ];
            const staging = notes.map(([note, duration]) => {
                const obj = durationToNoteValue(duration);
                return [[note], obj[0], obj[1], obj[2], obj[3], false, false, null];
            });
            const activity = {
                logo: {
                    notation: { notationStaging: { 0: staging } },
                    synth: { inTemperament: "equal", _getFrequency: jest.fn(() => 440) }
                },
                blocks: { blockList: [] }
            };

            const stats = getStatsFromNotation(activity);

            expect(stats.duples).toBe(0);
            expect(stats.triplets).toBe(3);
            expect(stats.quintuplets).toBe(2);
        });

        it("pushes multiple 'end articulation' markers into .end, not .begin (regression)", () => {
            const activity = {
                logo: {
                    notation: {
                        notationStaging: {
                            0: [
                                [["C4"], 4],
                                "begin articulation",
                                [["D4"], 4],
                                "end articulation",
                                [["E4"], 4],
                                "end articulation"
                            ]
                        }
                    },
                    synth: {
                        inTemperament: false,
                        _getFrequency: jest.fn(() => 440)
                    }
                },
                blocks: { blockList: [] }
            };

            const stats = getStatsFromNotation(activity);

            expect(stats.articulation.begin).toHaveLength(1);
            expect(stats.articulation.end).toHaveLength(2);
            // The "end articulation" markers must NOT appear in .begin.
            expect(stats.articulation.begin).not.toContain("3");
            expect(stats.articulation.begin).not.toContain("5");
            expect(stats.articulation.end).toContain("3");
            expect(stats.articulation.end).toContain("5");
        });

        it("resolves note names through the custom temperament table when one is active", () => {
            isCustomTemperament.mockReturnValueOnce(true);
            getTemperament.mockReturnValueOnce([["idx", "Cff", "ratio", "C"]]);

            const activity = {
                logo: {
                    notation: {
                        notationStaging: {
                            0: [[["C4"], 4]]
                        }
                    },
                    synth: {
                        inTemperament: "custom",
                        getCustomFrequency: jest.fn(() => 261.6),
                        _getFrequency: jest.fn(() => {
                            throw new Error("_getFrequency must not be used in custom temperament");
                        })
                    }
                },
                blocks: { blockList: [] }
            };

            const stats = getStatsFromNotation(activity);

            expect(activity.logo.synth.getCustomFrequency).toHaveBeenCalled();
            // "C" matched row[3], so the stored name becomes row[1] + octave.
            expect(stats.pitchNames.has("Cff")).toBe(true);
            expect(stats.pitches).toContain(261.6);
        });

        it("resolves custom note names when getTemperament returns a dictionary object", () => {
            isCustomTemperament.mockReturnValueOnce(true);
            getTemperament.mockReturnValueOnce({
                pitchNumber: 12,
                0: ["idx", "Cff", "ratio", "C"]
            });

            const activity = {
                logo: {
                    notation: {
                        notationStaging: {
                            0: [[["C4"], 4]]
                        }
                    },
                    synth: {
                        inTemperament: "custom_dict",
                        getCustomFrequency: jest.fn(() => 261.6),
                        _getFrequency: jest.fn()
                    }
                },
                blocks: { blockList: [] }
            };

            const stats = getStatsFromNotation(activity);

            expect(activity.logo.synth.getCustomFrequency).toHaveBeenCalled();
            expect(stats.pitchNames.has("Cff")).toBe(true);
            expect(stats.pitches).toContain(261.6);
        });

        it("handles undefined return from getTemperament gracefully", () => {
            isCustomTemperament.mockReturnValueOnce(true);
            getTemperament.mockReturnValueOnce(undefined);

            const activity = {
                logo: {
                    notation: {
                        notationStaging: {
                            0: [[["C4"], 4]]
                        }
                    },
                    synth: {
                        inTemperament: "unknown_custom",
                        getCustomFrequency: jest.fn(() => 261.6),
                        _getFrequency: jest.fn()
                    }
                },
                blocks: { blockList: [] }
            };

            const stats = getStatsFromNotation(activity);

            expect(stats.pitchNames.has("C")).toBe(true);
            expect(stats.pitches).toContain(261.6);
        });

        it("resolves custom note names with 3-element entries and calculates lowest/highest notes", () => {
            isCustomTemperament.mockReturnValue(true);
            getTemperament.mockReturnValue({
                pitchNumber: 12,
                0: [1, "vvC", 4],
                1: [1.88, "^B", 4]
            });

            const activity = {
                logo: {
                    notation: {
                        notationStaging: {
                            0: [
                                [["vvC4"], 4],
                                [["^B4"], 4]
                            ]
                        }
                    },
                    synth: {
                        inTemperament: "custom",
                        getCustomFrequency: jest.fn(note => (note === "vvC4" ? 261.63 : 493.88)),
                        _getFrequency: jest.fn()
                    }
                },
                blocks: { blockList: [] }
            };

            try {
                const stats = getStatsFromNotation(activity);

                expect(stats.pitchNames.has("vvC")).toBe(true);
                expect(stats.pitchNames.has("^B")).toBe(true);
                expect(stats.pitches).toContain(261.63);
                expect(stats.pitches).toContain(493.88);
                expect(stats.lowestNote).toEqual(["vvC4", 0, 261.63]);
                expect(stats.highestNote).toEqual(["^B4", 1, 493.88]);
            } finally {
                isCustomTemperament.mockReturnValue(false);
                getTemperament.mockReturnValue([]);
            }
        });

        it("ignores rests and non-finite or non-positive frequencies in lowestNote and highestNote", () => {
            const freqMap = {
                R: 0,
                R4: 440,
                C4: Infinity,
                D4: -10,
                E4: 329.63,
                G4: 392.0
            };
            const activity = {
                logo: {
                    notation: {
                        notationStaging: {
                            0: [
                                [["R"], 4],
                                [["R4"], 4],
                                [["C4"], 4],
                                [["D4"], 4],
                                [["E4"], 4],
                                [["G4"], 4]
                            ]
                        }
                    },
                    synth: {
                        inTemperament: false,
                        _getFrequency: jest.fn(note => freqMap[note] ?? NaN)
                    }
                },
                blocks: { blockList: [] }
            };

            const stats = getStatsFromNotation(activity);

            expect(stats.lowestNote).toEqual(["E4", 4, 329.63]);
            expect(stats.highestNote).toEqual(["G4", 5, 392.0]);
            expect(stats.numberOfNotes).toBe(6);
        });

        it("leaves lowestNote and highestNote undefined when notation contains only rests or invalid frequencies", () => {
            const activity = {
                logo: {
                    notation: {
                        notationStaging: {
                            0: [[["R"], 4], null, [{ bad: true }, 4], [[NaN, -5, {}, "C4"], 4]]
                        }
                    },
                    synth: {
                        inTemperament: false,
                        _getFrequency: jest.fn(() => NaN)
                    }
                },
                blocks: { blockList: [] }
            };

            const stats = getStatsFromNotation(activity);

            expect(stats.lowestNote).toBeUndefined();
            expect(stats.highestNote).toBeUndefined();
            expect(stats.numberOfNotes).toBe(2);
        });

        it("processes finite positive numeric frequency notes and advances numberOfNotes and noteId", () => {
            const activity = {
                logo: {
                    notation: {
                        notationStaging: {
                            0: [[[42, "C4"], 4]]
                        }
                    },
                    synth: {
                        inTemperament: false,
                        _getFrequency: jest.fn(note => (note === "C4" ? 261.63 : NaN))
                    }
                },
                blocks: { blockList: [] }
            };

            const stats = getStatsFromNotation(activity);

            expect(stats.numberOfNotes).toBe(2);
            expect(stats.pitches).toEqual([42, 261.63]);
            expect(stats.pitchNames.has("42")).toBe(true);
            expect(stats.lowestNote).toEqual([42, 0, 42]);
            expect(stats.highestNote).toEqual(["C4", 1, 261.63]);
        });

        it("handles blocks without protoblock or palette metadata and missing notationStaging cleanly", () => {
            const activity = {
                logo: {
                    notation: {},
                    synth: { inTemperament: false, _getFrequency: jest.fn(() => 440) }
                },
                blocks: {
                    blockList: [
                        null,
                        { name: "rest2", trash: false },
                        { name: "slur", trash: false, protoblock: {} },
                        { name: "trill", trash: false, protoblock: { palette: null } },
                        {
                            name: "mordent",
                            trash: false,
                            protoblock: { palette: { name: "ornament" } }
                        }
                    ]
                }
            };

            const stats = getStatsFromNotation(activity);

            expect(stats.rests).toBe(1);
            expect(stats.ornaments).toBe(1);
            expect(stats.numberOfNotes).toBe(0);
        });

        it.each([
            ["null activity", null],
            ["undefined activity", undefined],
            ["empty activity without logo or blocks", {}],
            ["missing notation and blocks", { logo: {} }],
            ["null notation and missing blockList", { logo: { notation: null }, blocks: {} }],
            [
                "non-array blockList",
                { logo: { notation: { notationStaging: null } }, blocks: { blockList: "invalid" } }
            ]
        ])("returns zero counters and undefined extrema for %s", (_label, activity) => {
            const stats = getStatsFromNotation(activity);

            expect(stats.duples).toBe(0);
            expect(stats.triplets).toBe(0);
            expect(stats.quintuplets).toBe(0);
            expect(stats.numberOfNotes).toBe(0);
            expect(stats.rests).toBe(0);
            expect(stats.ornaments).toBe(0);
            expect(stats.pitches).toEqual([]);
            expect(stats.pitchNames.size).toBe(0);
            expect(stats.lowestNote).toBeUndefined();
            expect(stats.highestNote).toBeUndefined();
        });

        it("counts non-trashed blocks from the ornament palette and ignores trashed or other palettes", () => {
            const stats = getStatsFromNotation({
                logo: {
                    notation: { notationStaging: {} },
                    synth: { inTemperament: "equal", _getFrequency: jest.fn() }
                },
                blocks: {
                    blockList: [
                        null,
                        {
                            name: "newslur",
                            trash: false,
                            protoblock: { palette: { name: "ornament" } }
                        },
                        {
                            name: "newstaccato",
                            trash: false,
                            protoblock: { palette: { name: "ornament" } }
                        },
                        {
                            name: "glide",
                            trash: true,
                            protoblock: { palette: { name: "ornament" } }
                        },
                        {
                            name: "newnote",
                            trash: false,
                            protoblock: { palette: { name: "rhythm" } }
                        }
                    ]
                }
            });

            expect(stats.ornaments).toBe(2);
            expect(stats.rests).toBe(0);
        });
    });
});
