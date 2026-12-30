/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2024 omsuneri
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

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { TextEncoder } = require("util");
global.TextEncoder = TextEncoder;
global._ = jest.fn(str => str);
global.isUnsafeObjectKey = key => ["__proto__", "constructor", "prototype"].includes(key);
global.TuningFormats = require("../tuningformats");
global.window = {
    btoa: jest.fn(str => Buffer.from(str, "utf8").toString("base64"))
};
const {
    scaleDegreeToPitchMapping,
    buildScale,
    getNote,
    getModeLength,
    nthDegreeToPitch,
    getInterval,
    _calculate_pitch_number,
    _getStepSize,
    reducedFraction,
    toFraction,
    durationToNoteValue,
    calcNoteValueToDisplay,
    noteToPitchOctave,
    pitchToFrequency,
    noteIsSolfege,
    getSolfege,
    splitSolfege,
    i18nSolfege,
    splitScaleDegree,
    getNumNote,
    calcOctave,
    calcOctaveInterval,
    isInt,
    convertFromSolfege,
    convertFactor,
    getPitchInfo,
    noteToFrequency,
    computeTargetPitchFrequency,
    setOctaveRatio,
    getOctaveRatio,
    ratioToWheelAngle,
    TEMPERAMENT,
    getTemperamentsList,
    getTemperament,
    getTemperamentKeys,
    isEquallyTempered,
    addTemperamentToList,
    addTemperamentToDictionary,
    updateTemperaments,
    deleteTemperamentFromList,
    DEFAULTINVERT,
    DEFAULTMODE,
    getInvertMode,
    getIntervalNumber,
    getIntervalDirection,
    getIntervalRatio,
    INTERVALVALUES,
    getModeNumbers,
    getDrumIndex,
    getDrumName,
    getDrumSymbol,
    getFilterTypes,
    getOscillatorTypes,
    getDrumIcon,
    getDrumSynthName,
    getNoiseName,
    getNoiseIcon,
    getNoiseSynthName,
    getVoiceName,
    getVoiceIcon,
    getVoiceSynthName,
    isCustomTemperament,
    getTemperamentName,
    getTemperamentCents,
    getTemperamentRatio,
    noteToObj,
    frequencyToPitch,
    getArticulation,
    keySignatureToMode,
    getScaleAndHalfSteps,
    modeMapper,
    getSharpFlatPreference,
    getCustomNote,
    pitchToNumber,
    numberToPitchSharp,
    getNumber,
    getNoteFromInterval,
    NOTESSHARP,
    MUSICALMODES,
    getStepSizeUp,
    getStepSizeDown,
    INVALIDPITCH,
    numberToPitch,
    GetNotesForInterval,
    base64Encode,
    NOTESTEP,
    ACCIDENTALNAMES,
    NOTESFLAT,
    NOTENAMES,
    SHARP,
    FLAT,
    SOLFEGENAMES1,
    ALLNOTENAMES,
    NOTENAMES1,
    PITCHES1,
    PITCHES3,
    normalizeNoteAccidentals,
    getCurrentEDO,
    scalePatternToEDO,
    PITCH_COLLECTIONS_EDO_OVERRIDES,
    getModePattern,
    generateNoteNames,
    getEdoNoteNamePosition,
    isNonEDO,
    getNonEDOModeSteps,
    getSavedCustomModes,
    getModeNamesForGroup,
    getModeLabel,
    getModeNameFromLabel,
    getModeSliceColors,
    getModeGroupTitleFont,
    temperamentHasRatios,
    parseSclFile,
    parseModeJson,
    parseNoteString,
    stripMicrotonalPrefix
} = require("../musicutils");

const DOUBLESHARP = "\ud834\udd2a";
const DOUBLEFLAT = "\ud834\udd2b";

describe("musicutils", () => {
    describe("getNonEDOFrequency browser runtime", () => {
        it("returns a ratio-temperament preview frequency without Node global", () => {
            const constants = fs.readFileSync(
                path.join(__dirname, "..", "musicutils-constants.js"),
                "utf8"
            );
            const i18n = fs.readFileSync(path.join(__dirname, "..", "musicutils-i18n.js"), "utf8");
            const temperament = fs.readFileSync(
                path.join(__dirname, "..", "musicutils-temperament.js"),
                "utf8"
            );
            const pitch = fs.readFileSync(
                path.join(__dirname, "..", "musicutils-pitch.js"),
                "utf8"
            );
            const lookups = fs.readFileSync(
                path.join(__dirname, "..", "musicutils-lookups.js"),
                "utf8"
            );
            const rhythm = fs.readFileSync(
                path.join(__dirname, "..", "musicutils-rhythm.js"),
                "utf8"
            );
            const solfege = fs.readFileSync(
                path.join(__dirname, "..", "musicutils-solfege.js"),
                "utf8"
            );
            const modewheel = fs.readFileSync(
                path.join(__dirname, "..", "musicutils-modewheel.js"),
                "utf8"
            );
            const modecore = fs.readFileSync(
                path.join(__dirname, "..", "musicutils-modecore.js"),
                "utf8"
            );
            const pitchscale = fs.readFileSync(
                path.join(__dirname, "..", "musicutils-pitchscale.js"),
                "utf8"
            );
            const buildscale = fs.readFileSync(
                path.join(__dirname, "..", "musicutils-buildscale.js"),
                "utf8"
            );
            const pitchinfo = fs.readFileSync(
                path.join(__dirname, "..", "musicutils-pitchinfo.js"),
                "utf8"
            );
            const source = fs.readFileSync(path.join(__dirname, "..", "musicutils.js"), "utf8");
            const sandbox = {
                TextEncoder,
                _: value => value,
                localStorage: { getItem: () => null },
                window: { btoa: value => Buffer.from(value, "binary").toString("base64") }
            };

            vm.createContext(sandbox);
            vm.runInContext(constants, sandbox);
            vm.runInContext(i18n, sandbox);
            vm.runInContext(temperament, sandbox);
            vm.runInContext(pitch, sandbox);
            vm.runInContext(lookups, sandbox);
            vm.runInContext(rhythm, sandbox);
            vm.runInContext(solfege, sandbox);
            vm.runInContext(modewheel, sandbox);
            vm.runInContext(modecore, sandbox);
            vm.runInContext(pitchscale, sandbox);
            vm.runInContext(buildscale, sandbox);
            vm.runInContext(pitchinfo, sandbox);
            vm.runInContext(source, sandbox);

            expect(
                vm.runInContext("getNonEDOFrequency(0, 4, 'just intonation', 'C major')", sandbox)
            ).toEqual({ freq: 264, noteName: "C", octave: 4 });
        });
    });

    describe("musicutils core constants", () => {
        const last = arr => arr[arr.length - 1];

        it("keeps NOTENAMES as the seven natural note letters", () => {
            expect(NOTENAMES).toEqual(["C", "D", "E", "F", "G", "A", "B"]);
        });

        it("keeps the expected solfege base syllables in SOLFEGENAMES1 without duplicates", () => {
            const baseSolfegeNames = [
                ...new Set(SOLFEGENAMES1.map(name => name.replace(/[♯♭𝄪𝄫]/gu, "")))
            ];

            expect(baseSolfegeNames).toEqual(["do", "re", "mi", "fa", "sol", "la", "ti"]);
            expect(baseSolfegeNames).toHaveLength(7);
        });

        it("includes sharps, flats, and double accidentals in ALLNOTENAMES", () => {
            expect(ALLNOTENAMES).toEqual(
                expect.arrayContaining(["C#", "Db", "Cx", "Dbb", "Fx", "Cb"])
            );
        });

        it("keeps major and minor mode definitions at seven steps and one octave", () => {
            expect(MUSICALMODES.major).toHaveLength(7);
            expect(MUSICALMODES.minor).toHaveLength(7);
            expect(MUSICALMODES.major.reduce((sum, step) => sum + step, 0)).toBe(12);
            expect(MUSICALMODES.minor.reduce((sum, step) => sum + step, 0)).toBe(12);
        });
    });

    it("should set and get Octave Ratio", () => {
        setOctaveRatio(4);
        const octaveR = getOctaveRatio();
        expect(octaveR).toBe(4);
        setOctaveRatio(2);
    });
});

describe("getCurrentEDO", () => {
    beforeEach(() => {
        global.TEMPERAMENT = {
            "equal": { pitchNumber: 12 },
            "equal19": { pitchNumber: 19 },
            "just intonation": { pitchNumber: 12 },
            "custom": []
        };
    });

    it("should return 12 for 'equal' temperament", () => {
        expect(getCurrentEDO("equal")).toBe(12);
    });

    it("should return 19 for 'equal19' temperament", () => {
        expect(getCurrentEDO("equal19")).toBe(19);
    });

    it("should return 12 for undefined temperament", () => {
        expect(getCurrentEDO(undefined)).toBe(12);
    });

    it("should return 12 for null temperament", () => {
        expect(getCurrentEDO(null)).toBe(12);
    });

    it("should return 12 for empty string", () => {
        expect(getCurrentEDO("")).toBe(12);
    });

    it("should return 12 for nonexistent temperament", () => {
        expect(getCurrentEDO("nonexistent")).toBe(12);
    });
});

describe("Temperament Functions", () => {
    global.TEMPERAMENTS = [
        [_("Equal (12EDO)"), "equal", "equal"],
        [_("Equal (5EDO)"), "equal5", "equal5"],
        [_("Equal (7EDO)"), "equal7", "equal7"],
        [_("Equal (17EDO)"), "equal17", "equal17"],
        [_("Equal (19EDO)"), "equal19", "equal19"],
        [_("Equal (31EDO)"), "equal31", "equal31"],
        [_("5-limit Just Intonation"), "just intonation", "just intonation"],
        [_("Pythagorean (3-limit JI)"), "Pythagorean", "Pythagorean"],
        [_("Meantone") + " (1/3)", "1/3 comma meantone", "meantone (1/3)"],
        [_("Meantone") + " (1/4)", "1/4 comma meantone", "meantone (1/4)"],
        [_("custom"), "custom", "custom"]
    ];
    global.INITIALTEMPERAMENTS = [
        [_("Equal (12EDO)"), "equal", "equal"],
        [_("Equal (5EDO)"), "equal5", "equal5"],
        [_("Equal (7EDO)"), "equal7", "equal7"],
        [_("Equal (17EDO)"), "equal17", "equal17"],
        [_("Equal (19EDO)"), "equal19", "equal19"],
        [_("Equal (31EDO)"), "equal31", "equal31"],
        [_("5-limit Just Intonation"), "just intonation", "just intonation"],
        [_("Pythagorean (3-limit JI)"), "Pythagorean", "Pythagorean"],
        [_("Meantone") + " (1/3)", "1/3 comma meantone", "meantone (1/3)"],
        [_("Meantone") + " (1/4)", "1/4 comma meantone", "meantone (1/4)"]
    ];

    global.PreDefinedTemperaments = {
        "equal": true,
        "equal5": true,
        "equal7": true,
        "equal17": true,
        "equal19": true,
        "equal31": true,
        "just intonation": true,
        "Pythagorean": true,
        "1/3 comma meantone": true,
        "1/4 comma meantone": true
    };

    it("getTemperamentsList should return the list of temperaments", () => {
        expect(getTemperamentsList()).toEqual([
            [_("Equal (12EDO)"), "equal", "equal"],
            [_("Equal (5EDO)"), "equal5", "equal5"],
            [_("Equal (7EDO)"), "equal7", "equal7"],
            [_("Equal (17EDO)"), "equal17", "equal17"],
            [_("Equal (19EDO)"), "equal19", "equal19"],
            [_("Equal (31EDO)"), "equal31", "equal31"],
            [_("5-limit Just Intonation"), "just intonation", "just intonation"],
            [_("Pythagorean (3-limit JI)"), "Pythagorean", "Pythagorean"],
            [_("Meantone") + " (1/3)", "1/3 comma meantone", "meantone (1/3)"],
            [_("Meantone") + " (1/4)", "1/4 comma meantone", "meantone (1/4)"],
            [_("custom"), "custom", "custom"]
        ]);
    });

    describe("getTemperament", () => {
        it("should return the correct temperament for a valid key", () => {
            const equalTemperament = getTemperament("equal");
            expect(equalTemperament).toHaveProperty("perfect 1");
            expect(equalTemperament).toHaveProperty("minor 2");
            expect(equalTemperament).toHaveProperty("pitchNumber", 12);
        });

        it("should return the correct temperament for equal5 key", () => {
            const equal5Temperament = getTemperament("equal5");
            expect(equal5Temperament).toHaveProperty("perfect 1");
            expect(equal5Temperament).toHaveProperty("minor 2");
            expect(equal5Temperament).toHaveProperty("pitchNumber", 5);
        });

        it("should return the correct temperament for equal17 key", () => {
            const equal17Temperament = getTemperament("equal17");
            expect(equal17Temperament).toHaveProperty("perfect 1");
            expect(equal17Temperament).toHaveProperty("minor 2");
            expect(equal17Temperament).toHaveProperty("pitchNumber", 17);
        });

        it("should return the correct temperament for EDO aliases like 12-EDO and 19-EDO", () => {
            expect(getTemperament("12-EDO")).toBe(getTemperament("equal"));
            expect(getTemperament("12EDO")).toBe(getTemperament("equal"));
            expect(getTemperament("19-EDO")).toBe(getTemperament("equal19"));
            expect(getTemperament("19EDO")).toBe(getTemperament("equal19"));
            expect(isEquallyTempered("12-EDO")).toBe(true);
            expect(isEquallyTempered("19-EDO")).toBe(true);
        });

        it("should return undefined for an invalid key", () => {
            const invalidTemperament = getTemperament("invalid");
            expect(invalidTemperament).toBeUndefined();
        });
    });

    describe("named interval lookups", () => {
        // The temperament widget fills its ratio, cents, and frequency columns
        // with getTemperamentRatio(t[t.interval[i]]). When a temperament omits
        // the named interval keys, every lookup is undefined and the widget
        // silently falls back to a ratio of 1 for every pitch.
        const widgetRatios = key => {
            const t = getTemperament(key);
            return t.interval.map(name => getTemperamentRatio(t[name]));
        };

        it.each(["equal", "equal5", "equal7", "equal17", "equal19", "equal31"])(
            "%s resolves every name in its interval array to a distinct ratio",
            key => {
                const ratios = widgetRatios(key);
                expect(new Set(ratios).size).toBe(ratios.length);
            }
        );

        it("equal17 named intervals match its ratios table and close the octave", () => {
            const t = getTemperament("equal17");
            const ratios = widgetRatios("equal17");
            expect(ratios.slice(0, t.ratios.length)).toEqual(t.ratios);
            expect(ratios[ratios.length - 1]).toBe(2);
        });
    });

    describe("interval tables agree with playback", () => {
        // The temperament widget labels each row with
        // getNoteFromInterval(startingPitch, t.interval[i]) and prices it with
        // getTemperamentRatio(t[t.interval[i]]). Those two must describe the same
        // pitch, otherwise the widget displays a frequency the synth will not play.
        //
        // Excluded, and why:
        //   equal5 / equal7 - their interval arrays name notes outside the scale
        //   equal31         - uses microtonal names ("mid 2") absent from INTERVALVALUES
        //   just intonation / Pythagorean - C# vs D-flat spelling only, same ratio
        const ALIGNED = ["equal", "equal17", "equal19", "1/3 comma meantone", "1/4 comma meantone"];

        const rowsOf = key => {
            const t = getTemperament(key);
            const root = pitchToFrequency("C", 4, 0, "C major", key);
            // the closing octave entry has no pitch of its own
            return t.interval.slice(0, -1).map(name => {
                const spelled = getNoteFromInterval("C4", name);
                const note = Array.isArray(spelled) ? spelled[0] : String(spelled);
                return {
                    name,
                    note,
                    widget: root * getTemperamentRatio(t[name]),
                    synth: pitchToFrequency(note, 4, 0, "C major", key)
                };
            });
        };

        it.each(ALIGNED)("%s prices every interval at the pitch it names", key => {
            rowsOf(key).forEach(row => {
                const drift = 1200 * Math.log2(row.widget / row.synth);
                expect({ note: row.note, drift: Math.abs(Math.round(drift)) }).toEqual({
                    note: row.note,
                    drift: 0
                });
            });
        });

        it("equal19 spells the step between augmented 4 and perfect 5", () => {
            // A missing "diminished 5" shifted every later name down one step.
            const interval = getTemperament("equal19").interval;
            expect(interval[9]).toBe("augmented 4");
            expect(interval[10]).toBe("diminished 5");
            expect(interval[11]).toBe("perfect 5");
            expect(getTemperament("equal19")["perfect 5"]).toBeCloseTo(Math.pow(2, 11 / 19), 12);
        });

        it("equal17 orders its first chromatic steps sharp before flat", () => {
            expect(getTemperament("equal17").interval.slice(0, 6)).toEqual([
                "perfect 1",
                "augmented 1",
                "minor 2",
                "major 2",
                "augmented 2",
                "minor 3"
            ]);
        });

        it("1/4 comma meantone labels each ratio with a distinct note", () => {
            const t = getTemperament("1/4 comma meantone");
            expect(new Set(t.noteLabels).size).toBe(t.noteLabels.length);
            // the fifth is tempered to 5^(1/4), about 696.578 cents, not a pure 3/2
            const g = t.noteLabels.indexOf("G");
            expect(1200 * Math.log2(t.ratios[g])).toBeCloseTo(696.578, 2);
        });

        it("1/4 comma meantone stacks tempered fifths into pure major thirds", () => {
            const key = "1/4 comma meantone";
            const t = getTemperament(key);
            const fifth = Math.pow(5, 1 / 4);
            // each label sits at its place on the chain of fifths from C
            const chain = {
                "C": 0,
                "G": 1,
                "D": 2,
                "A": 3,
                "E": 4,
                "B": 5,
                "F♯": 6,
                "C♯": 7,
                "G♯": 8,
                "D♯": 9,
                "A♯": 10,
                "E♯": 11,
                "B♯": 12,
                "F": -1,
                "B♭": -2,
                "E♭": -3,
                "A♭": -4,
                "D♭": -5,
                "G♭": -6,
                "C♭": -7,
                "F♭": -8
            };
            t.noteLabels.forEach((label, i) => {
                const expected =
                    Math.pow(fifth, chain[label]) /
                    Math.pow(2, Math.floor(chain[label] * Math.log2(fifth)));
                expect({ label, ratio: t.ratios[i] }).toEqual({
                    label,
                    ratio: expect.closeTo(expected, 6)
                });
            });
            const c4 = pitchToFrequency("C", 4, 0, "C major", key);
            expect(pitchToFrequency("E", 4, 0, "C major", key) / c4).toBeCloseTo(5 / 4, 6);
            expect(pitchToFrequency("G", 4, 0, "C major", key) / c4).toBeCloseTo(fifth, 6);
            // A4 stays at 440, so C4 is a meantone major sixth, 5^(3/4) / 2, below it
            expect(c4).toBeCloseTo(440 / (Math.pow(5, 3 / 4) / 2), 3);
        });
    });

    describe("pitchToFrequency with accidentals in non-EDO tables", () => {
        // Just Intonation and Pythagorean label sharps "C#" and have no flats, while notes
        // arrive as "C♯" and "D♭"; those used to fall through to the 12-EDO formula.
        const freq = (note, octave, key) => pitchToFrequency(note, octave, 0, "C major", key);

        it.each(["just intonation", "Pythagorean"])(
            "%s gives an accidental its table ratio whatever its spelling",
            key => {
                const t = getTemperament(key);
                const c4 = freq("C", 4, key);
                expect(freq("C" + SHARP, 4, key) / c4).toBeCloseTo(t.ratios[1], 12);
                expect(freq("C#", 4, key) / c4).toBeCloseTo(t.ratios[1], 12);
                expect(freq("D" + FLAT, 4, key)).toBe(freq("C#", 4, key));
                expect(freq("Db", 4, key)).toBe(freq("C#", 4, key));
                expect(freq("G" + FLAT, 4, key)).toBe(freq("F#", 4, key));
                // not the 12-EDO value
                expect(freq("C" + SHARP, 4, key)).not.toBeCloseTo(
                    pitchToFrequency("C" + SHARP, 4, 0, "C major", "equal"),
                    6
                );
            }
        );

        it.each(["just intonation", "Pythagorean"])(
            "%s moves the octave when an enharmonic spelling crosses C",
            key => {
                expect(freq("B" + SHARP, 4, key)).toBe(freq("C", 5, key));
                expect(freq("C" + FLAT, 4, key)).toBe(freq("B", 3, key));
            }
        );

        it("1/4 comma meantone still tells C♯ and D♭ apart", () => {
            const key = "1/4 comma meantone";
            expect(freq("C" + SHARP, 4, key)).not.toBe(freq("D" + FLAT, 4, key));
            expect(freq("C#", 4, key)).toBe(freq("C" + SHARP, 4, key));
            expect(freq("Db", 4, key)).toBe(freq("D" + FLAT, 4, key));
        });
    });

    describe("getTemperamentKeys", () => {
        it("should return an array with the correct length", () => {
            const keys = getTemperamentKeys();
            expect(keys.length).toBe(11);
        });

        it("should return an array containing all keys", () => {
            const keys = getTemperamentKeys();
            expect(keys).toEqual(
                expect.arrayContaining([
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
                ])
            );
        });
    });

    describe("addTemperamentToList", () => {
        // Read TEMPERAMENTS straight off the module rather than importing it
        // as a top-level binding: addTemperamentToDictionary/updateTemperaments
        // later reassign the module's internal TEMPERAMENTS to a new array, and
        // a destructured import here would go stale after that (see the
        // "updateTemperaments" test below).
        const musicutils = require("../musicutils");

        it("adds a new entry to TEMPERAMENTS if not predefined", () => {
            const newEntry = [
                "brand-new-temperament",
                "brand-new-temperament",
                "brand-new-temperament"
            ];
            addTemperamentToList(newEntry);
            expect(musicutils.TEMPERAMENTS).toContainEqual(newEntry);
        });

        it("does not add a duplicate entry if already present", () => {
            const before = musicutils.TEMPERAMENTS.filter(entry => entry[1] === "equal").length;
            const duplicateEntry = ["Equal (12EDO)", "equal", "equal"];
            addTemperamentToList(duplicateEntry);
            expect(musicutils.TEMPERAMENTS.filter(entry => entry[1] === "equal").length).toBe(
                before
            );
        });
    });

    describe("addTemperamentToDictionary", () => {
        it("add the new entry to temparment", () => {
            addTemperamentToDictionary("music", "blocks");
            expect(TEMPERAMENT["music"]).toBe("blocks");
        });
    });

    describe("deleteTemperamentFromList", () => {
        it("removes an entry from TEMPERAMENT by key", () => {
            TEMPERAMENT["tempToDelete"] = true;
            deleteTemperamentFromList("tempToDelete");
            expect(TEMPERAMENT["tempToDelete"]).toBeUndefined();
        });

        it("does nothing if the key does not exist", () => {
            deleteTemperamentFromList("doesn't exist");
            expect(TEMPERAMENT["doesn't exist"]).toBeUndefined();
        });
    });
    describe("updateTemperaments", () => {
        it("should reset TEMPERAMENTS to INITIALTEMPERAMENTS", () => {
            updateTemperaments();

            INITIALTEMPERAMENTS.forEach(temp => {
                expect(TEMPERAMENTS).toContainEqual(temp);
            });
        });
    });
});

describe("Constants", () => {
    it("should have correct default values", () => {
        expect(DEFAULTINVERT).toBe("even");
        expect(DEFAULTMODE).toBe("major");
    });
});

describe("getInvertMode", () => {
    it("should return the correct invert mode name", () => {
        expect(getInvertMode("even")).toBe("even");
        expect(getInvertMode("scalar")).toBe("scalar");
        expect(getInvertMode("nonexistent")).toBe("nonexistent");
    });
    it("should safely return non-string or nullish inputs without throwing", () => {
        expect(getInvertMode(null)).toBeNull();
        expect(getInvertMode(undefined)).toBeUndefined();
        expect(getInvertMode(123)).toBe(123);
        expect(getInvertMode({})).toEqual({});
        expect(getInvertMode("")).toBe("");
        expect(getInvertMode("  EVEN  ")).toBe("even");
    });
});

describe("getIntervalNumber", () => {
    it("should return the number of semi-tones for a given interval", () => {
        expect(getIntervalNumber("perfect 5")).toBe(7);
        expect(getIntervalNumber("major 3")).toBe(4);
    });

    it("should return 0 for invalid, empty or non-string interval names", () => {
        expect(getIntervalNumber("invalid")).toBe(0);
        expect(getIntervalNumber("")).toBe(0);
        expect(getIntervalNumber(null)).toBe(0);
        expect(getIntervalNumber(undefined)).toBe(0);
    });
});

describe("getIntervalDirection", () => {
    it("should return the direction of the interval", () => {
        expect(getIntervalDirection("diminished 6")).toBe(-1);
        expect(getIntervalDirection("minor 3")).toBe(-1);
    });

    it("should return 0 for invalid, empty or non-string interval names", () => {
        expect(getIntervalDirection("invalid")).toBe(0);
        expect(getIntervalDirection("")).toBe(0);
        expect(getIntervalDirection(null)).toBe(0);
        expect(getIntervalDirection(undefined)).toBe(0);
    });
});

describe("getIntervalRatio", () => {
    it("should return the ratio for a given interval", () => {
        expect(getIntervalRatio("perfect 5")).toBe(1.5);
        expect(getIntervalRatio("major 3")).toBe(1.25);
    });

    it("should return 1 for invalid, empty or non-string interval names", () => {
        expect(getIntervalRatio("invalid")).toBe(1);
        expect(getIntervalRatio("")).toBe(1);
        expect(getIntervalRatio(null)).toBe(1);
        expect(getIntervalRatio(undefined)).toBe(1);
    });

    it("should return the just diminished seventh for diminished 7", () => {
        expect(getIntervalRatio("diminished 7")).toBeCloseTo(128 / 75, 10);
    });

    it("should keep every diminished ratio the octave inversion of its augmented complement", () => {
        // A diminished nth and an augmented (9 - n)th add up to an octave, so
        // their ratios must multiply to 2.
        const complements = [
            ["diminished 2", "augmented 7"],
            ["diminished 3", "augmented 6"],
            ["diminished 4", "augmented 5"],
            ["diminished 5", "augmented 4"],
            ["diminished 6", "augmented 3"],
            ["diminished 7", "augmented 2"],
            ["diminished 8", "augmented 1"]
        ];

        for (const [diminished, augmented] of complements) {
            expect(getIntervalNumber(diminished) + getIntervalNumber(augmented)).toBe(12);
            expect(getIntervalRatio(diminished) * getIntervalRatio(augmented)).toBeCloseTo(2, 10);
        }
    });

    it("should keep every ratio within half a semitone of its semitone count", () => {
        // Derived from the table itself so a newly added interval is covered
        // automatically rather than needing to be listed here.
        const intervals = Object.keys(INTERVALVALUES);

        for (const interval of intervals) {
            const semitones = 12 * Math.log2(getIntervalRatio(interval));
            expect(Math.abs(semitones - getIntervalNumber(interval))).toBeLessThan(0.5);
        }
    });
});

describe("getModeNumbers", () => {
    it("should return the correct mode numbers for a valid mode", () => {
        expect(getModeNumbers("chromatic")).toBe("0 1 2 3 4 5 6 7 8 9 10 11");
        expect(getModeNumbers("major")).toBe("0 2 4 5 7 9 11");
        expect(getModeNumbers("minor")).toBe("0 2 3 5 7 8 10");
    });

    it("should return an empty string for an invalid mode", () => {
        expect(getModeNumbers("invalidMode")).toBe("");
    });

    it("should handle custom mode correctly", () => {
        expect(getModeNumbers("custom")).toBe("0 1 2 3 4 5 6 7 8 9 10 11");
    });
});

jest.mock("../musicutils", () => {
    const actualModule = jest.requireActual("../musicutils");
    return {
        ...actualModule,
        getDrumIndex: jest.fn(),
        getDrumName: jest.fn(),
        getDrumSymbol: jest.fn()
    };
});

describe("getDrum", () => {
    let DRUMNAMES, DEFAULTDRUM;

    beforeEach(() => {
        DRUMNAMES = [
            ["snare drum", "snare drum", "images/snaredrum.svg", "sn", "drum"],
            ["kick drum", "kick drum", "images/kick.svg", "bd", "drum"],
            ["tom tom", "tom tom", "images/tom.svg", "tomml", "drum"],
            ["floor tom", "floor tom", "images/floortom.svg", "tomfl", "drum"],
            ["bass drum", "bass drum", "images/kick.svg", "bd", "drum"],
            ["hi hat", "hi hat", "images/hihat.svg", "hh", "bell"]
        ];
        DEFAULTDRUM = "kick drum";

        // Mock for getDrumIndex
        require("../musicutils").getDrumIndex.mockImplementation(name => {
            if (name.slice(0, 4) === "http") return null;
            if (name === "") return DRUMNAMES.findIndex(drum => drum[0] === DEFAULTDRUM);

            const index = DRUMNAMES.findIndex(drum => drum[0].toLowerCase() === name.toLowerCase());
            return index >= 0 ? index : -1;
        });

        // Mock for getDrumName
        require("../musicutils").getDrumName.mockImplementation(name => {
            if (name === "") name = DEFAULTDRUM;
            if (name.slice(0, 4) === "http") return null;

            for (let drum = 0; drum < DRUMNAMES.length; drum++) {
                if (DRUMNAMES[drum][0].toLowerCase() === name.toLowerCase()) {
                    return DRUMNAMES[drum][0];
                } else if (DRUMNAMES[drum][1].toLowerCase() === name.toLowerCase()) {
                    return DRUMNAMES[drum][1];
                }
            }

            return null;
        });

        require("../musicutils").getDrumSymbol.mockImplementation(name => {
            if (name === "") return "hh";

            for (let drum = 0; drum < DRUMNAMES.length; drum++) {
                if (
                    DRUMNAMES[drum][0].toLowerCase() === name.toLowerCase() ||
                    DRUMNAMES[drum][1].toLowerCase() === name.toLowerCase()
                ) {
                    return DRUMNAMES[drum][3];
                }
            }

            return "hh";
        });
    });

    describe("getDrumIndex", () => {
        it("should return the index of a valid drum name", () => {
            expect(getDrumIndex("snare drum")).toBe(0);
            expect(getDrumIndex("kick drum")).toBe(1);
            expect(getDrumIndex("floor tom")).toBe(3);
        });

        it("should return -1 for an invalid drum name", () => {
            expect(getDrumIndex("invalid drum")).toBe(-1);
        });

        it("should return the index of the DEFAULTDRUM for empty input", () => {
            expect(getDrumIndex("")).toBe(1);
        });

        it("should ignore case sensitivity when matching drum names", () => {
            expect(getDrumIndex("SNARE DRUM")).toBe(0);
        });

        it('should return null for names starting with "http"', () => {
            expect(getDrumIndex("http")).toBe(null);
        });
    });

    describe("getDrumName", () => {
        it("should return the name of a valid drum", () => {
            expect(getDrumName("snare drum")).toBe("snare drum");
            expect(getDrumName("kick drum")).toBe("kick drum");
        });

        it("should return the DEFAULTDRUM name for empty input", () => {
            expect(getDrumName("")).toBe("kick drum");
        });

        it('should return null for names starting with "http"', () => {
            expect(getDrumName("http")).toBe(null);
        });

        it("should ignore case sensitivity when matching drum names", () => {
            expect(getDrumName("SNARE DRUM")).toBe("snare drum");
            expect(getDrumName("KICK DRUM")).toBe("kick drum");
        });

        it("should return null for an invalid drum name", () => {
            expect(getDrumName("invalid drum")).toBe(null);
        });

        it("should match the second element of DRUMNAMES if provided", () => {
            expect(getDrumName("kick drum")).toBe("kick drum");
        });
    });

    describe("getDrumSymbol", () => {
        it("should return the correct symbol for a valid drum name", () => {
            expect(getDrumSymbol("snare drum")).toBe("sn");
            expect(getDrumSymbol("kick drum")).toBe("bd");
            expect(getDrumSymbol("bass drum")).toBe("bd");
            expect(getDrumSymbol("floor tom")).toBe("tomfl");
        });

        it('should return "hh" for an empty name', () => {
            expect(getDrumSymbol("")).toBe("hh");
        });

        it('should return "hh" for an invalid drum name', () => {
            expect(getDrumSymbol("invalid drum")).toBe("hh");
        });

        it("should return the symbol for a name matching the second element of DRUMNAMES", () => {
            expect(getDrumSymbol("snare drum")).toBe("sn");
            expect(getDrumSymbol("kick drum")).toBe("bd");
        });

        it("should ignore case sensitivity when matching drum names", () => {
            expect(getDrumSymbol("SNARE DRUM")).toBe("sn");
            expect(getDrumSymbol("KICK DRUM")).toBe("bd");
        });
    });
});

describe("getFilterTypes", () => {
    it("should return default filter type", () => {
        expect(getFilterTypes("")).toBe("highpass"); //DEFAULTFILTERTYPES
    });
    it("should return correct filter types", () => {
        expect(getFilterTypes("highpass")).toBe("highpass");
        expect(getFilterTypes("notch")).toBe("notch");
    });
    it("should return default filter type for non-string or nullish inputs", () => {
        expect(getFilterTypes(null)).toBe("highpass");
        expect(getFilterTypes(undefined)).toBe("highpass");
        expect(getFilterTypes(123)).toBe("highpass");
        expect(getFilterTypes({})).toBe("highpass");
    });
});

describe("getOscillatorTypes", () => {
    beforeEach(() => {
        global.OSCTYPES = [
            ["sine", "sine"],
            ["square", "square"],
            ["triangle", "triangle"],
            ["sawtooth", "sawtooth"]
        ];
    });

    it("should return correct oscillator type for valid display names", () => {
        expect(getOscillatorTypes("sine")).toBe("sine");
        expect(getOscillatorTypes("square")).toBe("square");
    });
    it("should handle case insensitive matching", () => {
        expect(getOscillatorTypes("SINE")).toBe("sine");
        expect(getOscillatorTypes("SawTooth")).toBe("sawtooth");
    });
    it("should return null for invalid oscillator types", () => {
        expect(getOscillatorTypes("invalid")).toBe(null);
        expect(getOscillatorTypes("random")).toBe(null);
    });
    it("should return null for empty string or non-string inputs", () => {
        expect(getOscillatorTypes("")).toBe(null);
        expect(getOscillatorTypes(null)).toBe(null);
        expect(getOscillatorTypes(undefined)).toBe(null);
        expect(getOscillatorTypes(123)).toBe(null);
    });
});

describe("getDrumIcon", () => {
    beforeEach(() => {
        global.DRUMNAMES = [
            ["snare drum", "snare drum", "images/snaredrum.svg"],
            ["kick drum", "kick drum", "images/kick.svg"],
            ["tom tom", "tom tom", "images/tom.svg"],
            ["floor tom", "floor tom", "images/floortom.svg"],
            ["bass drum", "bass drum", "images/kick.svg"],
            ["hi hat", "hi hat", "images/hihat.svg"]
        ];
        global.DEFAULTDRUM = "kick drum";
    });

    it("should return correct icon path for exact drum names", () => {
        expect(getDrumIcon("snare drum")).toBe("images/snaredrum.svg");
        expect(getDrumIcon("hi hat")).toBe("images/hihat.svg");
    });
    it("should handle case insensitive matching", () => {
        expect(getDrumIcon("SNARE DRUM")).toBe("images/snaredrum.svg");
        expect(getDrumIcon("HI HAT")).toBe("images/hihat.svg");
    });
    it("should return default drum icon for invalid drum names", () => {
        expect(getDrumIcon("invalid drum")).toBe("images/snaredrum.svg");
        expect(getDrumIcon("123")).toBe("images/snaredrum.svg");
    });
    it("should return default drum icon for a drum loaded from a URL", () => {
        expect(getDrumIcon("https://example.com/custom-drum.wav")).toBe("images/snaredrum.svg");
    });
});

describe("getDrumSynthName", () => {
    beforeEach(() => {
        global.DRUMNAMES = [
            ["snare drum", "snare drum", "images/snaredrum.svg"],
            ["kick drum", "kick drum", "images/kick.svg"],
            ["tom tom", "tom tom", "images/tom.svg"],
            ["floor tom", "floor tom", "images/floortom.svg"],
            ["bass drum", "bass drum", "images/kick.svg"],
            ["hi hat", "hi hat", "images/hihat.svg"]
        ];
        global.DEFAULTDRUM = "kick drum";
    });

    it("should return correct synth name for exact matches", () => {
        expect(getDrumSynthName("snare drum")).toBe("snare drum");
        expect(getDrumSynthName("tom tom")).toBe("tom tom");
    });
    it("should return null for null", () => {
        expect(getDrumSynthName(null)).toBeNull();
    });
});

describe("getNoiseName", () => {
    beforeEach(() => {
        global.NOISENAMES = [
            ["white noise", "noise1", "images/noise1.svg"],
            ["brown noise", "noise2", "images/noise2.svg"],
            ["pink noise", "noise3", "images/noise3.svg"],
            ["", "custom noise", "images/custom.svg"]
        ];
        global.DEFAULTNOISE = "noise1";
    });

    it("should return display name of default noise for empty string", () => {
        expect(getNoiseName("")).toBe("white noise");
    });
    it("should return corresponding display name for valid identifiers", () => {
        expect(getNoiseName("noise1")).toBe("white noise");
        expect(getNoiseName("noise3")).toBe("pink noise");
    });
    it("should return corresponding display name when searching by display name", () => {
        expect(getNoiseName("white noise")).toBe("white noise");
        expect(getNoiseName("pink noise")).toBe("pink noise");
        expect(getNoiseName("brown noise")).toBe("brown noise");
    });
    it("should return identifier when display name is empty", () => {
        expect(getNoiseName("custom noise")).toBe("custom noise");
    });
    it("should resolve localized and cross-language noise display names via _()", () => {
        const savedTranslate = global._;
        global._ = str => (str === "pink noise" ? "ruido rosa" : str);
        global.NOISENAMES = [["ruido rosa", "noise3", "images/noise3.svg"]];
        try {
            expect(getNoiseName("ruido rosa")).toBe("ruido rosa");
            expect(getNoiseName("pink noise")).toBe("ruido rosa");
            expect(getNoiseName("noise3")).toBe("ruido rosa");
        } finally {
            global._ = savedTranslate;
        }
    });
});

describe("getNoiseIcon", () => {
    beforeEach(() => {
        global.NOISENAMES = [
            ["white noise", "noise1", "images/noise1.svg"],
            ["brown noise", "noise2", "images/noise2.svg"],
            ["pink noise", "noise3", "images/noise3.svg"],
            ["", "custom noise", "images/custom.svg"]
        ];
        global.DEFAULTNOISE = "noise1";
    });

    it("should return icon path for default noise when input is empty", () => {
        expect(getNoiseIcon("")).toBe("images/noise1.svg");
    });
    it("should return correct icon path when searching by display name", () => {
        expect(getNoiseIcon("white noise")).toBe("images/noise1.svg");
        expect(getNoiseIcon("pink noise")).toBe("images/noise3.svg");
    });
    it("should return correct icon path when searching by identifier", () => {
        expect(getNoiseIcon("noise1")).toBe("images/noise1.svg");
    });
    it("should handle custom noise with empty display name", () => {
        expect(getNoiseIcon("custom noise")).toBe("images/custom.svg");
    });
    it("should return default synth.svg for non-existent noise names", () => {
        expect(getNoiseIcon("nonexistent")).toBe("images/synth.svg");
    });
    it("should return synth.svg for a noise loaded from a URL", () => {
        expect(getNoiseIcon("https://example.com/custom-noise.wav")).toBe("images/synth.svg");
    });
    it("should be case sensitive for noise names", () => {
        expect(getNoiseIcon("WHITE NOISE")).toBe("images/synth.svg");
    });
});

describe("ratioToWheelAngle", () => {
    it("returns 270 degrees for unison (ratio === base^0)", () => {
        expect(ratioToWheelAngle(1, 2)).toBe(270);
    });
    it("returns 630 degrees (270 + 360) for one full octave (ratio === base)", () => {
        expect(ratioToWheelAngle(2, 2)).toBeCloseTo(630, 6);
    });
    it("returns 450 degrees (270 + 180) for a half octave (ratio === sqrt(base))", () => {
        expect(ratioToWheelAngle(Math.sqrt(2), 2)).toBeCloseTo(450, 6);
    });
});

describe("getNoiseSynthName", () => {
    beforeEach(() => {
        global.NOISENAMES = [
            ["white noise", "noise1", "images/noise1.svg"],
            ["brown noise", "noise2", "images/noise2.svg"],
            ["pink noise", "noise3", "images/noise3.svg"],
            ["", "custom noise", "images/custom.svg"]
        ];
        global.DEFAULTNOISE = "noise1";
    });

    it("should return null for null input", () => {
        expect(getNoiseSynthName(null)).toBeNull();
    });
    it("should return null for undefined input", () => {
        expect(getNoiseSynthName(undefined)).toBeNull();
    });
    it("should return default noise for empty string", () => {
        expect(getNoiseSynthName("")).toEqual("noise1");
    });
    it("should handle undefined NOISENAMES", () => {
        global.NOISENAMES = undefined;
        expect(() => getNoiseSynthName("any")).toThrow();
    });
});

describe("getVoiceName", () => {
    beforeEach(() => {
        global.VOICENAMES = [
            ["piano", "piano", "images/piano.svg"],
            ["violin", "violin", "images/violin.svg"],
            ["guitar", "guitar", "images/guitar.svg"],
            ["", "custom voice", "images/custom.svg"],
            ["electronic synth", "synth", "images/synth.svg"]
        ];
        global.DEFAULTVOICE = "electronic synth";
    });

    it("should return default voice for empty string", () => {
        expect(getVoiceName("")).toBe("electronic synth");
    });
    it("should return null for http links", () => {
        expect(getVoiceName("http://example.com")).toBeNull();
        expect(getVoiceName("https://example.com")).toBeNull();
    });
    it("should return voice name for exact matches", () => {
        expect(getVoiceName("piano")).toBe("piano");
        expect(getVoiceName("guitar")).toBe("guitar");
    });
    it("should be case sensitive", () => {
        expect(getVoiceName("PIANO")).toBe("electronic synth");
    });
});

describe("Voice and Temperament Functions", () => {
    beforeEach(() => {
        global.VOICENAMES = [
            ["piano", "piano_synth", "images/piano.svg"],
            ["violin", "violin_synth", "images/violin.svg"],
            ["electronic synth", "synth", "images/synth.svg"],
            ["", "custom voice", "images/custom.svg"]
        ];
        global.CUSTOMSAMPLES = [
            ["custom_sample1", "sample1", "images/sample1.svg"],
            ["custom_sample2", "sample2", "images/sample2.svg"]
        ];
        global.DEFAULTVOICE = "electronic synth";
        global.PreDefinedTemperaments = {
            "equal": true,
            "just intonation": true
        };
    });

    describe("getVoiceIcon", () => {
        it("should return icon path for default voice when input is empty", () => {
            expect(getVoiceIcon("")).toBe("images/synth.svg");
        });
        it("should return correct icon path when searching by synth name", () => {
            expect(getVoiceIcon("piano_synth")).toBe("images/piano.svg");
        });
        it("should handle custom samples", () => {
            expect(getVoiceIcon("custom_sample1")).toBe("custom_sample1");
        });
    });

    describe("getVoiceSynthName", () => {
        it("should return null for null/undefined input", () => {
            expect(getVoiceSynthName(null)).toBeNull();
            expect(getVoiceSynthName(undefined)).toBeNull();
        });
        it("should return default voice synth name for empty string", () => {
            expect(getVoiceSynthName("")).toBe("synth");
        });
        it("should return the same http link", () => {
            const url = "http://example.com/sound.mp3";
            expect(getVoiceSynthName(url)).toBe(url);
        });
        it("should return correct synth name for display names", () => {
            expect(getVoiceSynthName("piano")).toBe("piano_synth");
            expect(getVoiceSynthName("violin")).toBe("violin_synth");
        });
    });

    describe("isCustomTemperament", () => {
        it("should return false for predefined temperaments", () => {
            expect(isCustomTemperament("equal")).toBeFalsy();
            expect(isCustomTemperament("just intonation")).toBeFalsy();
        });
        it("should return true for custom temperaments", () => {
            expect(isCustomTemperament("custom_temp")).toBeTruthy();
        });
    });
});

describe("getTemperamentName", () => {
    beforeEach(() => {
        global.TEMPERAMENTS = [
            ["equal", "equal"],
            ["just", "just"],
            ["pythagorean", "pythagorean"]
        ];
        global.DEFAULTTEMPERAMENT = "equal";
    });

    it("should return default temperament when input is empty string", () => {
        expect(getTemperamentName("")).toBe("equal");
    });
    it("should be case insensitive when matching names", () => {
        expect(getTemperamentName("EQUAL")).toBe("equal");
        expect(getTemperamentName("Equal")).toBe("equal");
    });
});

describe("noteToObj", () => {
    it("should correctly parse note with octave", () => {
        expect(noteToObj("C4")).toEqual(["C", 4]);
        expect(noteToObj("G3")).toEqual(["G", 3]);
    });
    it("should handle notes with accidentals and octave", () => {
        expect(noteToObj("C#4")).toEqual(["C#", 4]);
        expect(noteToObj("F#5")).toEqual(["F#", 5]);
    });
    it("should default to octave 4 when no octave is specified", () => {
        expect(noteToObj("C")).toEqual(["C", 4]);
        expect(noteToObj("Bb")).toEqual(["Bb", 4]);
    });
    it("should correctly parse multi-digit octaves", () => {
        expect(noteToObj("C10")).toEqual(["C", 10]);
        expect(noteToObj("Gb12")).toEqual(["Gb", 12]);
        expect(noteToObj("A11")).toEqual(["A", 11]);
    });
    it("should correctly parse negative octaves and zero octave", () => {
        expect(noteToObj("A-1")).toEqual(["A", -1]);
        expect(noteToObj("F#-2")).toEqual(["F#", -2]);
        expect(noteToObj("C0")).toEqual(["C", 0]);
    });
    it("should preserve complex accidentals and microtonal annotations", () => {
        expect(noteToObj("Sol𝄪4")).toEqual(["Sol𝄪", 4]);
        expect(noteToObj("C(+14¢)4")).toEqual(["C(+14¢)", 4]);
    });
    it("should return default octave 4 when input is not a non-empty string", () => {
        expect(noteToObj("")).toEqual(["", 4]);
        expect(noteToObj(null)).toEqual([null, 4]);
        expect(noteToObj(undefined)).toEqual([undefined, 4]);
        expect(noteToObj(123)).toEqual([123, 4]);
    });
});

describe("frequencyToPitch", () => {
    beforeEach(() => {
        global.A0 = 27.5;
        global.C8 = 4186.01;
        global.C10 = 16744.04;
        global.TWELVEHUNDRETHROOT2 = Math.pow(2, 1 / 1200);
        global.PITCHES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
    });

    it("respects the octave ratio in a non-EDO temperament", () => {
        const temperament = {
            ...getTemperament("just intonation"),
            octaveRatio: 2.02
        };

        const hz = 27.5 * Math.pow(2.02, 4);

        expect(frequencyToPitch(hz, temperament)).toEqual(["A", 4, 0]);
    });

    it.each([2, 2.01, 3])("respects the configured octave ratio %s", octaveRatio => {
        const temperament = {
            isEDO: true,
            pitchNumber: 12,
            octaveRatio
        };

        const hz = 27.5 * Math.pow(octaveRatio, 4);

        expect(frequencyToPitch(hz, temperament)).toEqual(["A", 4, 0]);
    });

    it.each([12, 13, 19, 31])(
        "preserves cents and upper boundaries in stretched %s-EDO",
        pitchNumber => {
            const temperament = {
                isEDO: true,
                pitchNumber,
                octaveRatio: 2.01
            };

            const hz = pitchToFrequency("A", 4, 10, "C", temperament);
            const result = frequencyToPitch(hz, temperament);

            expect(result.slice(0, 2)).toEqual(["A", 4]);
            expect(result[2]).toBeCloseTo(10);

            const c10 = pitchToFrequency("C", 10, 0, "C", temperament);

            expect(frequencyToPitch(c10, temperament)).toEqual(["C", 10, 0]);
            expect(frequencyToPitch(c10 * 1.1, temperament)).toEqual(["C", 10, 0]);
        }
    );

    it.each([19, 31])("preserves cents below C10 in standard %s-EDO", pitchNumber => {
        const temperament = { isEDO: true, pitchNumber, octaveRatio: 2 };
        const hz = pitchToFrequency("C", 10, -10, "C", temperament);
        const result = frequencyToPitch(hz, temperament);
        expect(result.slice(0, 2)).toEqual(["C", 10]);
        expect(result[2]).toBeCloseTo(-10);
    });

    it("preserves cents below C10 for imported 19-EDO without isEDO", () => {
        const imported = { pitchNumber: 19, octaveRatio: 2 };
        const result = frequencyToPitch(16760, imported);
        expect(result).toEqual(frequencyToPitch(16760, { ...imported, isEDO: true }));
        expect(result[2]).toBeCloseTo(-14.14);
    });

    it.each([1.9, 2.01])("uses the non-EDO ratio table for C10 at ratio %s", octaveRatio => {
        const temperament = { ...getTemperament("just intonation"), octaveRatio };
        const c10 = pitchToFrequency("C", 10, 0, "C", temperament);
        const hz = pitchToFrequency("C", 10, -10, "C", temperament);
        expect(frequencyToPitch(c10 * 1.02, temperament)).toEqual(["C", 10, 0]);
        expect(frequencyToPitch(hz, temperament)).toEqual(["C", 10, -10]);
    });

    it("finds the correct octave for compressed non-EDO ratios", () => {
        const temperament = { ...getTemperament("just intonation"), octaveRatio: 1.1 };
        const hz = pitchToFrequency("A", 4, 0, "C", temperament);
        expect(frequencyToPitch(hz, temperament)).toEqual(["A", 4, 0]);
    });

    it.each([
        [1.1, "A", 5],
        [1.8, "B", 9]
    ])(
        "preserves notes above C10 in overlapping octaves at ratio %s",
        (octaveRatio, note, octave) => {
            const temperament = { ...getTemperament("just intonation"), octaveRatio };
            const hz = pitchToFrequency(note, octave, 0, "C", temperament);
            expect(hz).toBeGreaterThan(pitchToFrequency("C", 10, 0, "C", temperament));
            expect(frequencyToPitch(hz, temperament)).toEqual([note, octave, 0]);
        }
    );

    it("still clamps above the highest note of an overlapping table", () => {
        const temperament = { ...getTemperament("just intonation"), octaveRatio: 1.1 };
        const b10 = pitchToFrequency("B", 10, 0, "C", temperament);
        expect(frequencyToPitch(b10, temperament)).toEqual(["B", 10, 0]);
        expect(frequencyToPitch(b10 * 1.01, temperament)).toEqual(["C", 10, 0]);
    });

    it("preserves the standard meantone cutoff and cents", () => {
        expect(frequencyToPitch(16700, "1/4 comma meantone")).toEqual(["C", 10, -14.8]);
    });

    it.each([1.02, 1.05, 1.06])("round-trips compressed A notes at ratio %s", octaveRatio => {
        const temperament = { ...getTemperament("just intonation"), octaveRatio };
        for (const octave of [4, 10]) {
            const hz = pitchToFrequency("A", octave, 0, "C", temperament);
            expect(frequencyToPitch(hz, temperament)).toEqual(["A", octave, 0]);
        }
    });

    it("terminates for a non-EDO octave ratio close to one", () => {
        const temperament = {
            ...getTemperament("just intonation"),
            octaveRatio: 1 + Number.EPSILON
        };
        const result = frequencyToPitch(27.5 * 1.01, temperament);
        expect(result).toHaveLength(3);
        expect(Number.isFinite(result[1])).toBe(true);
        expect(Number.isFinite(result[2])).toBe(true);
    });

    it("should handle frequencies below A0", () => {
        expect(frequencyToPitch(20)).toEqual(["A", 0, 0]);
        expect(frequencyToPitch(27.4)).toEqual(["A", 0, 0]);
    });

    // 1. Verify the loop actually reaches the new upper octaves (C9)
    it("should correctly map frequencies in the extended C9 range", () => {
        // C9 is approx 8372 Hz. This proves the loop goes past 8.
        const c9 = frequencyToPitch(8372);
        expect(c9).toEqual(["C", 9, 0]);
    });

    // 2. Verify standard notes didn't break (Regression Check)
    it("should correctly map standard notes (Regression Check)", () => {
        // A0 (Lowest note)
        expect(frequencyToPitch(27.5)).toEqual(["A", 0, 0]);
        // A4 (Standard Concert Pitch)
        expect(frequencyToPitch(440)).toEqual(["A", 4, 0]);
        // C4 (Middle C)
        expect(frequencyToPitch(261.63)).toEqual(["C", 4, 0]);
    });

    it("should handle frequencies above C10", () => {
        expect(frequencyToPitch(17000)).toEqual(["C", 10, 0]);
        expect(frequencyToPitch(20000)).toEqual(["C", 10, 0]);
    });

    it("should handle frequencies with cents deviation", () => {
        const result = frequencyToPitch(442);
        expect(result[0]).toBe("A");
        expect(result[1]).toBe(4);
        const result2 = frequencyToPitch(438);
        expect(result2[0]).toBe("A");
        expect(result2[2]).toBeLessThan(0);
    });

    it("should map intermediate frequencies to nearest note", () => {
        const intermediateFreq = A0 * Math.pow(2, 1 / 3);
        const result = frequencyToPitch(intermediateFreq);
        expect(result[0]).toBe("D♭");
        expect(result[1]).toBe(1);
    });

    it("should work with equal19 temperament", () => {
        global.TEMPERAMENT = {
            equal: { pitchNumber: 12 },
            equal19: { pitchNumber: 19 }
        };
        const result = frequencyToPitch(440, "equal19");
        expect(result[0]).toBe("A");
        expect(result[1]).toBe(4);
        expect(result[2]).toBe(0);
    });

    it("should return a pitch name in a temperament with no A, such as 4-EDO", () => {
        const custom4 = { pitchNumber: 4 };
        for (const hz of [220, 261.63, 330, 392, 440, 450]) {
            const [name, octave] = frequencyToPitch(hz, custom4);
            expect(["C", "D", "F", "G"]).toContain(name);
            // The name and octave must map back to the same step as pitchToNumber.
            const steps = Math.round(4 * Math.log2(hz / 27.5));
            expect(pitchToNumber(name, octave, "C major", custom4)).toBe(steps);
        }
    });

    it("should fallback to 12-EDO for undefined temperament", () => {
        global.TEMPERAMENT = {};
        const result = frequencyToPitch(440, undefined);
        expect(result[0]).toBe("A");
        expect(result[1]).toBe(4);
    });

    it("should fallback to 12-EDO for unknown temperament", () => {
        global.TEMPERAMENT = {};
        const result = frequencyToPitch(440, "unknown");
        expect(result[0]).toBe("A");
        expect(result[1]).toBe(4);
    });

    it.each(["just intonation", "Pythagorean"])(
        "should spell sharps with ♯ in %s, like equal temperament",
        temperament => {
            expect(frequencyToPitch(277.18, "equal")[0]).toBe("D♭");
            const [name, octave] = frequencyToPitch(277.18, temperament);
            expect(name).toBe("C♯");
            expect(octave).toBe(4);
            expect(frequencyToPitch(466.16, temperament)[0]).toBe("A♯");
        }
    );
});

describe("cents calculations", () => {
    global.TWELVEHUNDRETHROOT2 = Number("1.0005777895065549");
    global.A0 = 27.5;

    beforeEach(() => {
        global.TEMPERAMENT = {
            equal: { pitchNumber: 12 },
            equal19: { pitchNumber: 19 },
            equal31: { pitchNumber: 31 }
        };
    });

    describe("getTemperamentCents", () => {
        it("converts numeric ratio to cents", () => {
            // 3/2 ratio = 701.96 cents
            const cents = getTemperamentCents(3 / 2);
            expect(cents).toBeCloseTo(701.955, 1);
        });

        it("returns cents from object format", () => {
            const cents = getTemperamentCents({ ratio: 3 / 2, cents: 700 });
            expect(cents).toBe(700);
        });

        it("returns 0 for invalid input", () => {
            expect(getTemperamentCents(null)).toBe(0);
            expect(getTemperamentCents(undefined)).toBe(0);
            expect(getTemperamentCents("invalid")).toBe(0);
        });
    });

    describe("getTemperamentRatio", () => {
        it("returns numeric ratio as-is", () => {
            expect(getTemperamentRatio(1.5)).toBe(1.5);
        });

        it("extracts ratio from object format", () => {
            expect(getTemperamentRatio({ ratio: 3 / 2, cents: 700 })).toBe(3 / 2);
        });

        it("returns 1 for invalid input", () => {
            expect(getTemperamentRatio(null)).toBe(1);
            expect(getTemperamentRatio(undefined)).toBe(1);
        });
    });

    describe("frequencyToPitch cents with non-12 EDO", () => {
        it("computes cents deviation in 19-EDO", () => {
            // ~0.05 steps above A4 in 19-EDO → stays on "A" with ~3 cents deviation
            const freq = 440 * Math.pow(2, 0.05 / 19);
            const result = frequencyToPitch(freq, "equal19");
            expect(result[0]).toBe("A");
            expect(result[1]).toBe(4);
            expect(result[2]).toBeGreaterThan(2);
            expect(result[2]).toBeLessThan(5);
        });

        it("computes cents deviation in 31-EDO", () => {
            // ~0.3 steps above A4 in 31-EDO → stays on "A" with ~12 cents deviation
            const freq = 440 * Math.pow(2, 0.3 / 31);
            const result = frequencyToPitch(freq, "equal31");
            expect(result[0]).toBe("A");
            expect(result[1]).toBe(4);
            expect(result[2]).toBeGreaterThan(10);
            expect(result[2]).toBeLessThan(15);
        });
    });

    describe("pitchToFrequency cents with non-12 EDO", () => {
        // A cent is 1/1200 of an octave in every temperament, not a hundredth of a step:
        // A4 + 50 cents is 440 * 2^(50/1200) Hz in 19 and 31 EDO as in 12 EDO.
        it("handles non-zero cents with 19-EDO", () => {
            const result = pitchToFrequency("A", 4, 50, "C", "equal19");
            expect(result).toBeCloseTo(440 * Math.pow(2, 50 / 1200), 4);
        });

        it("handles non-zero cents with 31-EDO", () => {
            const result = pitchToFrequency("A", 4, 50, "C", "equal31");
            expect(result).toBeCloseTo(440 * Math.pow(2, 50 / 1200), 4);
        });

        it.each(["equal5", "equal17", "equal19", "equal31"])(
            "plays back the cents frequencyToPitch measured in %s",
            temperament => {
                for (const hz of [271.3, 452.9, 600]) {
                    const [note, octave, cents] = frequencyToPitch(hz, temperament);
                    // frequencyToPitch drops less than half a cent.
                    expect(
                        Math.abs(
                            1200 *
                                Math.log2(
                                    pitchToFrequency(note, octave, cents, "C", temperament) / hz
                                )
                        )
                    ).toBeLessThan(0.51);
                }
            }
        );

        it("handles negative cents", () => {
            const result = pitchToFrequency("A", 4, -30, "C");
            const expected = A0 * Math.pow(2, 1 / 1200) ** (48 * 100 - 30);
            expect(result).toBeCloseTo(expected, 4);
        });
    });

    describe("frequencyToPitch sub-cent rounding", () => {
        it("rounds sub-0.5-cent deviation to 0", () => {
            const freq = 440 * Math.pow(2, 0.003 / 12); // tiny deviation (~0.003 steps = ~0.25 cents)
            const result = frequencyToPitch(freq);
            expect(result[2]).toBe(0);
        });
    });
});

describe("getArticulation", () => {
    it.each(["x", "##", "bb", "𝄪", "𝄫"])(
        "extracts %s from lowercase note names without changing solfege parsing",
        accidental => {
            for (const note of ["a", "b", "c", "d", "e", "f", "g"]) {
                expect(getArticulation(note + accidental)).toBe(accidental);
                expect(getArticulation(note.toUpperCase() + accidental)).toBe(accidental);
                expect(getArticulation("^" + note + accidental)).toBe(accidental);
            }
            expect(getArticulation("do" + accidental)).toBe(accidental);
            expect(getArticulation("fa" + accidental)).toBe(accidental);
        }
    );

    it("should remove solfege syllables", () => {
        expect(getArticulation("do")).toBe("");
        expect(getArticulation("re")).toBe("");
    });
    it("should extract articulation symbols (extract from do^ or C^^)", () => {
        expect(getArticulation("do^")).toBe("^");
        expect(getArticulation("C^^")).toBe("^^");
    });
    it("should preserve non-articulation characters", () => {
        expect(getArticulation("X")).toBe("X");
        expect(getArticulation("123")).toBe("123");
    });
    it("should handle empty and special cases", () => {
        expect(getArticulation("")).toBe("");
        expect(getArticulation("doremifa")).toBe("remifa"); // Only strips the first prefix
    });
    it("should return an empty string for invalid inputs", () => {
        expect(getArticulation(null)).toBe("");
        expect(getArticulation(undefined)).toBe("");
        expect(getArticulation(42)).toBe("");
        expect(getArticulation({})).toBe("");
    });
    it("should handle custom note names like BAGPIPE_D correctly", () => {
        // "BAGPIPE_D" should not have internal letters stripped.
        // If "B" is seen as a note name prefix, it extracts "AGPIPE_D".
        // Crucially, it no longer removes A, G, E, or D from the middle.
        expect(getArticulation("BAGPIPE_D")).toBe("AGPIPE_D");
    });
});

describe("keySignatureToMode", () => {
    it("keeps E♯ as the tonic, as it does B♯, C♭ and F♭", () => {
        // E♯ was in neither NOTESSHARP nor NOTESFLAT, so E♯ major played C major.
        expect(keySignatureToMode("E♯ major")).toEqual(["E♯", "major"]);
        expect(keySignatureToMode("E# minor")).toEqual(["E♯", "minor"]);
        expect(keySignatureToMode("E♯m")).toEqual(["E♯", "natural minor"]);
        expect(buildScale("E♯ major", 12)[0]).toEqual([
            "E♯",
            "F𝄪",
            "G𝄪",
            "A♯",
            "B♯",
            "C𝄪",
            "D𝄪",
            "E♯"
        ]);
    });

    it("starts the steps of a non-seven-note E♯ scale from F", () => {
        // E♯ is in neither note list, so the steps started from C (E♯ D E G A).
        expect(buildScale("E♯ major pentatonic", 12)[0]).toEqual([
            "E♯",
            "F𝄪",
            "G𝄪",
            "B♯",
            "C𝄪",
            "E♯"
        ]);
    });

    it("plays a tonic with a double accidental as the key it sounds as", () => {
        // The Set Key wheel offers 𝄪 and 𝄫; every such key used to play C major.
        expect(keySignatureToMode("C𝄪 major")).toEqual(["D", "major"]);
        expect(keySignatureToMode("B𝄪 major")).toEqual(["C♯", "major"]);
        expect(keySignatureToMode("Gx dorian")).toEqual(["A", "dorian"]);
        expect(keySignatureToMode("F𝄫 minor")).toEqual(["E♭", "minor"]);
        expect(keySignatureToMode("Cbb lydian")).toEqual(["B♭", "lydian"]);
        expect(keySignatureToMode("C𝄪")).toEqual(["D", "major"]);
        // Stacked signs, as the 31-EDO name table writes them, keep their mode too.
        expect(keySignatureToMode("C♯♯ minor")).toEqual(["D", "minor"]);
        expect(keySignatureToMode("E♭♭ dorian")).toEqual(["D", "dorian"]);
    });

    it("starts a double-accidental key on the tuning's own step when it has one", () => {
        // 31 EDO names C♯♯ as a step of its own, below D; 12 and 19 EDO have none.
        const edo31 = buildScale("C𝄪 major", 31)[0];
        expect(edo31[0]).toBe("C♯♯");
        expect(buildScale("Cx major", 31)[0]).toEqual(edo31);
        expect(buildScale("C♯♯ major", 31)[0]).toEqual(edo31);
        expect(buildScale("C𝄪 major", 12)[0][0]).toBe("D");
        expect(buildScale("C𝄪 major", 19)[0][0]).toBe("D");
    });

    it("keeps a double-accidental key's minor mode however it is written", () => {
        const minor31 = buildScale("C𝄪 minor", 31);
        expect(minor31[0][0]).toBe("C♯♯");
        expect(buildScale("C𝄪m", 31)).toEqual(minor31);
        expect(buildScale("C♯♯ minor", 31)).toEqual(minor31);
        expect(minor31[1]).toEqual(buildScale("C minor", 31)[1]);
    });

    it("still falls back to C major outside 12 EDO when there is no key", () => {
        expect(buildScale(null, 19)).toEqual(buildScale("C major", 19));
        expect(buildScale(undefined, 31)).toEqual(buildScale("C major", 31));
    });

    beforeEach(() => {
        global.MAQAMTABLE = {};
        global.BTOFLAT = {};
        global.STOSHARP = {};
        global.FLAT = "b";
        global.SHARP = "#";
        global.SOLFEGENAMES1 = [];
        global.NOTESSHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
        global.NOTESFLAT = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
        global.MUSICALMODES = {
            major: [2, 2, 1, 2, 2, 2, 1],
            minor: [2, 1, 2, 2, 1, 2, 2]
        };
    });

    it("should handle empty and null inputs", () => {
        expect(keySignatureToMode("")).toEqual(["C", "major"]);
        expect(keySignatureToMode(null)).toEqual(["C", "major"]);
    });
    it("should handle basic major keys", () => {
        expect(keySignatureToMode("C major")).toEqual(["C", "major"]);
        expect(keySignatureToMode("D major")).toEqual(["D", "major"]);
    });
    it("should handle full minor key names", () => {
        expect(keySignatureToMode("A minor")).toEqual(["A", "minor"]);
        expect(keySignatureToMode("E minor")).toEqual(["E", "minor"]);
    });
    it("should match custom mode names case-insensitively", () => {
        // A mixed-case custom mode registered in MUSICALMODES must resolve
        // even when the key signature carries a different casing.
        MUSICALMODES.MyMode = [3, 2, 3, 2, 2];
        expect(keySignatureToMode("C MyMode")).toEqual(["C", "MyMode"]);
        expect(keySignatureToMode("C mymode")).toEqual(["C", "MyMode"]);
        expect(keySignatureToMode("C MYMODE")).toEqual(["C", "MyMode"]);
        delete MUSICALMODES.MyMode;
    });
});

describe("getScaleAndHalfSteps", () => {
    beforeEach(() => {
        global.SOLFMAPPER = [
            "do",
            "do",
            "re",
            "re",
            "mi",
            "fa",
            "fa",
            "sol",
            "sol",
            "la",
            "la",
            "ti"
        ];
        global.SOLFEGENAMES = ["do", "re", "mi", "fa", "sol", "la", "ti"];
        global.NOTESSHARP = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
        global.NOTESFLAT = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
        global.MUSICALMODES = {
            major: [2, 2, 1, 2, 2, 2, 1],
            minor: [2, 1, 2, 2, 1, 2, 2]
        };
        global.EXTRATRANSPOSITIONS = {};
        global.MAQAMTABLE = {};
        global.BTOFLAT = {};
        global.STOSHARP = {};
        global.FLAT = "♭";
        global.SHARP = "#";
        global.SOLFEGENAMES1 = [];
    });

    it(" should handle major scale correctly", () => {
        const result = getScaleAndHalfSteps("C major");
        expect(result).toEqual([
            ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"],
            ["do", "", "re", "", "mi", "fa", "", "sol", "", "la", "", "ti"],
            "C",
            "major"
        ]);
    });
    it("should handle minor scale correctly", () => {
        const result = getScaleAndHalfSteps("A minor");
        expect(result).toEqual([
            ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"],
            ["do", "", "re", "mi", "", "fa", "", "sol", "la", "", "ti", ""],
            "A",
            "minor"
        ]);
    });
});

describe("modeMapper", () => {
    beforeEach(() => {
        global.SHARP = "♯";
        global.FLAT = "♭";
    });

    it.each([
        ["C", "ionian", ["c", "major"]],
        ["D", "ionian", ["d", "major"]],
        ["E♭", "dorian", ["e♭", "minor"]],
        ["B♭", "dorian", ["f", "minor"]],
        ["E♭", "locrian", ["d♭", "minor"]],
        ["B♭", "locrian", ["c♭", "major"]],
        ["A", "aeolian", ["a", "minor"]],
        ["C", "aeolian", ["c", "minor"]],
        ["D", "natural minor", ["d", "minor"]],
        ["E", "major", ["e", "major"]],
        ["F♯", "minor", ["f♯", "minor"]],
        ["C", "phrygian", ["a♭", "major"]],
        ["A♯", "mixolydian", ["c", "minor"]],
        ["C", "DORIAN", ["b♭", "major"]]
    ])("should correctly map %s %s to %j", (key, mode, expected) => {
        expect(modeMapper(key, mode)).toEqual(expected);
    });

    // Modes whose key signature has flats map to a flat-named key, so the
    // sharp/flat preference lookup finds them.
    it.each([
        ["C", "dorian", ["b♭", "major"]],
        ["D", "phrygian", ["b♭", "major"]],
        ["F", "mixolydian", ["b♭", "major"]],
        ["A", "locrian", ["b♭", "major"]],
        ["C", "phrygian", ["a♭", "major"]],
        ["G", "locrian", ["a♭", "major"]],
        ["C", "locrian", ["d♭", "major"]],
        ["G♭", "lydian", ["d♭", "major"]]
    ])("should map %s %s to the flat key %j", (key, mode, expected) => {
        expect(modeMapper(key, mode)).toEqual(expected);
    });

    it.each([
        ["D", "major pentatonic", ["d", "major"]],
        ["B", "minor pentatonic", ["b", "minor"]],
        ["B", "minyo", ["b", "minor"]],
        ["E", "harmonic minor", ["e", "minor"]],
        ["D", "harmonic minor", ["d", "minor"]],
        ["B", "melodic minor", ["b", "minor"]],
        ["A♭", "melodic minor", ["a♭", "minor"]]
    ])("should map %s %s to its parent key %j", (key, mode, expected) => {
        expect(modeMapper(key, mode)).toEqual(expected);
    });
});

describe("getSharpFlatPreference", () => {
    it('should return "sharp" for keys that traditionally use sharps', () => {
        expect(getSharpFlatPreference("G")).toBe("sharp");
        expect(getSharpFlatPreference("D")).toBe("sharp");
    });
    it('should return "natural" for C major and keys not in sharp/flat preferences', () => {
        expect(getSharpFlatPreference("C")).toBe("natural");
        expect(getSharpFlatPreference("Am")).toBe("natural");
    });

    it.each([
        ["F♯ major", "sharp"],
        ["C♯ major", "sharp"],
        ["F♯ minor", "sharp"],
        ["C♯ minor", "sharp"],
        ["G♯ minor", "sharp"],
        ["D♯ minor", "sharp"],
        ["A♯ minor", "sharp"],
        ["B♭ major", "flat"],
        ["E♭ major", "flat"],
        ["A♭ major", "flat"],
        ["D♭ major", "flat"],
        ["G♭ major", "flat"],
        ["C♭ major", "flat"],
        ["B♭ minor", "flat"],
        ["E♭ minor", "flat"],
        ["A♭ minor", "flat"],
        // B♭ locrian has the notes of C♭ major, seven flats.
        ["B♭ locrian", "flat"]
    ])("should treat %s as a %s key", (keySignature, expected) => {
        expect(getSharpFlatPreference(keySignature)).toBe(expected);
    });

    it("should accept # and b in place of ♯ and ♭", () => {
        expect(getSharpFlatPreference("F# major")).toBe("sharp");
        expect(getSharpFlatPreference("Bb major")).toBe("flat");
    });

    it("should spell a transposed note in B♭ locrian with flats", () => {
        // C4 down a whole step is the tonic, B♭3, not A♯3.
        expect(getNote("C", 4, -2, "B♭ locrian", false, null, null, "equal").slice(0, 2)).toEqual([
            "B♭",
            3
        ]);
        expect(getNote("F", 4, 1, "B♭ locrian", false, null, null, "equal")[0]).toBe("G♭");
    });

    it.each(["harmonic minor", "melodic minor"])(
        "should give %s the preference of the natural minor on the same tonic",
        mode => {
            for (const tonic of ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"]) {
                expect(getSharpFlatPreference(`${tonic} ${mode}`)).toBe(
                    getSharpFlatPreference(`${tonic} minor`)
                );
            }
            for (const tonic of ["E♭", "A♭", "B♭"]) {
                expect(getSharpFlatPreference(`${tonic} ${mode}`)).toBe("flat");
            }
        }
    );

    it.each([
        ["B♭ melodic minor", "C", -2, "B♭", 3],
        ["G melodic minor", "D", 1, "E♭", 4],
        ["A♭ harmonic minor", "D", 1, "E♭", 4],
        ["A♭ melodic minor", "C", 1, "D♭", 4]
    ])(
        "should spell a transposed note in %s with flats, as in its minor",
        (ks, note, t, out, octave) => {
            const [name, oct] = getNote(note, 4, t, ks, false, null, null, "equal");
            expect(name).toBe(out);
            expect(oct).toBe(octave);
        }
    );
});

describe("getCustomNote", () => {
    beforeEach(() => {
        global.DOUBLEFLAT = "𝄫";
        global.FLAT = "♭";
        global.DOUBLESHARP = "𝄪";
        global.SHARP = "♯";
    });

    it("should handle array input by taking first element", () => {
        expect(getCustomNote(["C", "other"])).toBe("C");
        expect(getCustomNote(["D#", "other"])).toBe("D♯");
    });
    it("should convert double flat notation", () => {
        expect(getCustomNote("Cbb")).toBe("C𝄫");
        expect(getCustomNote("Dbb")).toBe("D𝄫");
    });
});

describe("pitchToNumber", () => {
    beforeEach(() => {
        global.DOUBLEFLAT = "𝄫";
        global.FLAT = "♭";
        global.DOUBLESHARP = "𝄪";
        global.SHARP = "♯";
        global.PITCHES = ["C", "D", "E", "F", "G", "A", "B"];
        global.FIXEDSOLFEGE1 = {
            do: "C",
            re: "D",
            mi: "E",
            fa: "F",
            sol: "G",
            la: "A",
            ti: "B"
        };
        global.getScaleAndHalfSteps = jest.fn().mockImplementation(keySignature => {
            const defaultScale = ["C", "D", "E", "F", "G", "A", "B"];
            const defaultSolfege = ["do", "re", "mi", "fa", "sol", "la", "ti"];
            return [defaultScale, defaultSolfege];
        });
        global.console.debug = jest.fn();
    });

    it("should handle rest notes", () => {
        expect(pitchToNumber("R", 4, "C major")).toBe(0);
        expect(pitchToNumber("r", 4, "C major")).toBe(0);
    });
    it("should handle basic notes", () => {
        expect(pitchToNumber("C", 4, "C major")).toBe(39);
        expect(pitchToNumber("A", 4, "C major")).toBe(48);
    });
    it("should handle single flat and sharp", () => {
        expect(pitchToNumber("Db", 4, "C major")).toBe(40);
        expect(pitchToNumber("C#", 4, "C major")).toBe(40);
        // D index = 1 -> 4*12 + 1 - 5 - 1 = 40
    });
    it("should handle double flat and double sharp", () => {
        expect(pitchToNumber("D𝄫", 4, "C major")).toBe(39);
        expect(pitchToNumber("C𝄪", 4, "C major")).toBe(41);
    });
    it("should handle mixed accidental and normalize pitch", () => {
        expect(pitchToNumber("C#b", 4, "C major")).toBe(39);
        expect(pitchToNumber("c#", 4, "C major")).toBe(40);
    });
    it("should cancel a mixed accidental regardless of sharp/flat order", () => {
        // Regression: a trailing "#b" or "b#" must be stripped as one unit
        // (a cancelled accidental, net zero), not caught by the single-flat
        // or single-sharp check first, which would strip only one character.
        expect(pitchToNumber("C#b", 4, "C major")).toBe(pitchToNumber("C", 4, "C major"));
        expect(pitchToNumber("Cb#", 4, "C major")).toBe(pitchToNumber("C", 4, "C major"));
    });
    it("should use solfege mapping when pitch not in PITCHES", () => {
        expect(pitchToNumber("do", 4, "C major")).toBe(39);
    });

    it("should fallback using FIXEDSOLFEGE1 when solfege not found", () => {
        global.getScaleAndHalfSteps = jest
            .fn()
            .mockReturnValue([["C", "D", "E", "F", "G", "A", "B"], []]);

        expect(pitchToNumber("do", 4, "C major")).toBe(39);
        expect(pitchToNumber("re", 4, "C major")).toBe(41);
    });
    it("should fallback to index 0 and log debg for invalid pitch", () => {
        global.getScaleAndHalfSteps = jest
            .fn()
            .mockReturnValue([["C", "D", "E", "F", "G", "A", "B"], []]);
        expect(pitchToNumber("xyz", 4, "C major")).toBe(39);
        expect(console.debug).toHaveBeenCalled();
    });

    it("should work with equal19 temperament", () => {
        const result = pitchToNumber("C", 4, "C major", "equal19");
        // 4 * 19 + 0 (C index) - 14 (A index in 19-EDO table) = 62
        expect(result).toBe(62);
    });

    it("should map 19-EDO enharmonic flats to their EDO pitch positions", () => {
        expect(pitchToNumber("F♭", 4, "C major", "equal19")).toBe(69);
        expect(pitchToNumber("C♭", 4, "C major", "equal19")).toBe(61);
        expect(pitchToNumber("C♭", 4, "C major", "equal19")).toBe(
            pitchToNumber("B♯", 3, "C major", "equal19")
        );
    });

    it("should place C-flat below C in 31-EDO", () => {
        const cFlat = pitchToNumber("C♭", 4, "C major", "equal31");
        expect(cFlat).toBe(pitchToNumber("C", 4, "C major", "equal31") - 1);
        expect(numberToPitch(cFlat, "equal31")).toEqual(["C♭", 4]);
    });

    it("uses the generated 31-EDO table positions for single accidentals", () => {
        const names = generateNoteNames(31);
        const c4 = pitchToNumber("C", 4, "C major", "equal31");
        const b4 = pitchToNumber("B", 4, "C major", "equal31");
        const e4 = pitchToNumber("E", 4, "C major", "equal31");
        const f4 = pitchToNumber("F", 4, "C major", "equal31");

        expect(c4).toBe(101);
        expect(b4).toBe(129);
        expect(e4).toBe(111);
        expect(f4).toBe(114);
        expect(names[(names.indexOf("C") + 30) % 31]).toBe("C" + FLAT);
        expect(names.indexOf("B" + SHARP)).toBe(names.indexOf("B") + 1);
        expect(names.indexOf("E" + SHARP) + 1).toBe(names.indexOf("F" + FLAT));
        expect(pitchToNumber("C" + FLAT, 4, "C major", "equal31")).toBe(100);
        expect(pitchToNumber("B" + SHARP, 4, "C major", "equal31")).toBe(130);
        expect(pitchToNumber("E" + SHARP, 4, "C major", "equal31")).toBe(112);
        expect(pitchToNumber("F" + FLAT, 4, "C major", "equal31")).toBe(113);
    });

    it("uses the proportional A reference when an EDO name table has no A", () => {
        const previous = TEMPERAMENT.equal3;
        TEMPERAMENT.equal3 = { pitchNumber: 3 };
        try {
            expect(pitchToNumber("C", 4, "C major", "equal3")).toBe(10);
            expect(pitchToNumber("e", 4, "C major", "equal3")).toBe(
                pitchToNumber("E", 4, "C major", "equal3")
            );
        } finally {
            if (previous === undefined) {
                delete TEMPERAMENT.equal3;
            } else {
                TEMPERAMENT.equal3 = previous;
            }
        }
    });

    it("should map quarter-comma meantone notes using temperament labels", () => {
        expect(pitchToNumber("F♭", 4, "C major", "1/4 comma meantone")).toBe(76);
        expect(pitchToNumber("E♯", 4, "C major", "1/4 comma meantone")).toBe(77);
    });

    it("should handle lowercase pitches in alternate tunings (equal19)", () => {
        // Verifies that lowercase 'c' and uppercase 'C' resolve identically in equal19
        const upperCaseResult = pitchToNumber("C", 4, "C major", "equal19");
        expect(pitchToNumber("c", 4, "C major", "equal19")).toBe(upperCaseResult);
    });

    it("should fallback to 12-EDO for undefined temperament", () => {
        const result = pitchToNumber("C", 4, "C major", undefined);
        expect(result).toBe(39);
    });

    it("should fallback to 12-EDO for unknown temperament", () => {
        const result = pitchToNumber("C", 4, "C major", "unknown");
        expect(result).toBe(39);
    });

    it("uses the first label as reference when a ratio temperament has no A", () => {
        const temperament = {
            pitchNumber: 3,
            noteLabels: ["C", "D", "E"],
            ratios: [1, 1.25, 1.5]
        };

        expect(pitchToNumber("c", 4, "C major", temperament)).toBe(12);
        expect(numberToPitchSharp(0, temperament)).toEqual(["C", 0]);
    });
});

describe("custom equal temperaments without note labels", () => {
    it("uses the EDO pitch table for a 24-step custom temperament", () => {
        const previous = TEMPERAMENT.custom24;
        TEMPERAMENT.custom24 = {
            isEDO: true,
            pitchNumber: 24,
            ratios: Array.from({ length: 24 }, (_, i) => Math.pow(2, i / 24))
        };
        try {
            expect(pitchToFrequency("C", 4, 0, "C major", "custom24")).toBeCloseTo(261.63, 1);
            expect(pitchToFrequency("D", 4, 0, "C major", "custom24")).toBeCloseTo(293.66, 1);
        } finally {
            if (previous === undefined) {
                delete TEMPERAMENT.custom24;
            } else {
                TEMPERAMENT.custom24 = previous;
            }
        }
    });

    it("matches equal7 pitch numbers for a 7-step custom temperament", () => {
        const previous = TEMPERAMENT.custom7;
        TEMPERAMENT.custom7 = {
            isEDO: true,
            pitchNumber: 7,
            ratios: Array.from({ length: 7 }, (_, i) => Math.pow(2, i / 7))
        };
        try {
            for (const pitch of ["C", "D", "E", "F", "G", "A", "B", "C♭", "D♯"]) {
                expect(pitchToNumber(pitch, 4, "C major", "custom7")).toBe(
                    pitchToNumber(pitch, 4, "C major", "equal7")
                );
            }
        } finally {
            if (previous === undefined) {
                delete TEMPERAMENT.custom7;
            } else {
                TEMPERAMENT.custom7 = previous;
            }
        }
    });
});

describe("numberToPitchSharp", () => {
    beforeEach(() => {
        global.SHARP = "♯";
        global.PITCHES2 = ["A", "A♯", "B", "C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯"];
    });

    it("should convert 0 to A0", () => {
        expect(numberToPitchSharp(0)).toEqual(["A", 0]);
    });
    it("should convert positive numbers within first octave", () => {
        expect(numberToPitchSharp(1)).toEqual(["A♯", 0]);
        expect(numberToPitchSharp(2)).toEqual(["B", 0]);
    });
    it("round-trips all 12 pitch classes through pitchToNumber", () => {
        const names = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
        for (const name of names) {
            const pn = pitchToNumber(name, 4, "C major");
            expect(numberToPitchSharp(pn)).toEqual([name.replace("#", SHARP), 4]);
        }
    });
    it("round-trips natural notes across octaves, including negative octaves", () => {
        for (let oct = -1; oct <= 6; oct++) {
            expect(numberToPitchSharp(pitchToNumber("C", oct, "C major"))).toEqual(["C", oct]);
            expect(numberToPitchSharp(pitchToNumber("A", oct, "C major"))).toEqual(["A", oct]);
        }
    });
    it("round-trips through pitchToNumber in non-12-EDO and meantone temperaments", () => {
        for (const edo of ["equal19", "equal31", "1/3 comma meantone", "1/4 comma meantone"]) {
            expect(numberToPitchSharp(pitchToNumber("C", 4, "C major", edo), edo)).toEqual([
                "C",
                4
            ]);
            expect(numberToPitchSharp(pitchToNumber("A", 4, "C major", edo), edo)).toEqual([
                "A",
                4
            ]);
            expect(numberToPitchSharp(pitchToNumber("D", 4, "C major", edo), edo)).toEqual([
                "D",
                4
            ]);
        }
    });
    it("keeps C-flat in the correct octave in 31-EDO numeric conversions", () => {
        const cFlat = pitchToNumber("C" + FLAT, 4, "C major", "equal31");
        expect(numberToPitchSharp(cFlat, "equal31")).toEqual(["C" + FLAT, 4]);
        expect(getNote(-1, 4, 0, "C major", false, undefined, undefined, "equal31")).toEqual([
            "C" + FLAT,
            4,
            0
        ]);
        expect(getNote(30, 4, 0, "C major", false, undefined, undefined, "equal31")).toEqual([
            "C" + FLAT,
            5,
            0
        ]);
        expect(getNote(61, 4, 0, "C major", false, undefined, undefined, "equal31")).toEqual([
            "C" + FLAT,
            6,
            0
        ]);
        expect(getNote(29, 4, 1, "C major", false, undefined, undefined, "equal31", true)).toEqual([
            "C" + FLAT,
            5,
            0
        ]);
        expect(getNote(-1, 4, 1, "C major", false, undefined, undefined, "equal31", true)).toEqual([
            "C",
            4,
            0
        ]);
    });
    it("keeps C-flat in the correct octave when named notes and solfege are transposed in 31-EDO", () => {
        const pentatonicSteps = getModePattern("minor pentatonic", 31);
        const namedSequence = [["D" + FLAT, 4]];
        for (const step of pentatonicSteps) {
            const [note, octave] = namedSequence[namedSequence.length - 1];
            namedSequence.push(
                getNote(
                    note,
                    octave,
                    step,
                    "D" + FLAT + " minor pentatonic",
                    false,
                    undefined,
                    undefined,
                    "equal31",
                    true
                )
            );
        }
        expect(namedSequence).toEqual([
            ["D" + FLAT, 4],
            ["F" + FLAT, 4, 0],
            ["G" + FLAT, 4, 0],
            ["A" + FLAT, 4, 0],
            ["C" + FLAT, 5, 0],
            ["D" + FLAT, 5, 0]
        ]);
        expect(
            getNote("C" + FLAT, 4, 0, "C major", false, undefined, undefined, "equal31")
        ).toEqual(["C" + FLAT, 4, 0]);
        expect(
            getNote("C", 4, -1, "C major", false, undefined, undefined, "equal31", true).slice(0, 2)
        ).toEqual(["C" + FLAT, 4]);

        expect(getNote("ti", 4, 2, "C major", true, undefined, undefined, "equal31", true)).toEqual(
            ["C" + FLAT, 5, 0]
        );
        expect(
            getNote("do", 4, -1, "C major", true, undefined, undefined, "equal31", true).slice(0, 2)
        ).toEqual(["C" + FLAT, 4]);
    });
});

describe("getNumber", () => {
    beforeEach(() => {
        global.DOUBLEFLAT = "𝄫";
        global.FLAT = "♭";
        global.DOUBLESHARP = "𝄪";
        global.SHARP = "♯";
        global.NOTESTEP = {
            C: 0,
            D: 2,
            E: 4,
            F: 5,
            G: 7,
            A: 9,
            B: 11
        };
    });

    it("should handle natural notes in octave 4", () => {
        expect(getNumber("C", 4)).toBe(37);
        expect(getNumber("D", 4)).toBe(39);
    });
    it("should handle negative octaves", () => {
        expect(getNumber("C", -1)).toBe(-11);
    });
    it("should handle flat notes", () => {
        expect(getNumber("Bb", 4)).toBe(47);
        expect(getNumber("Eb", 4)).toBe(40);
    });
});

describe("getNoteFromInterval", () => {
    beforeEach(() => {
        global.DOUBLEFLAT = "𝄫";
        global.FLAT = "♭";
        global.DOUBLESHARP = "𝄪";
        global.SHARP = "♯";
        global.INTERVALVALUES = {
            "major 2": [2, 1],
            "major 3": [4, 1],
            "major 6": [9, 1],
            "major 7": [11, 1],
            "perfect 1": [0, 1],
            "perfect 4": [5, 1],
            "perfect 5": [7, 1],
            "perfect 8": [12, 1],
            "minor 2": [1, 1],
            "minor 3": [3, 1],
            "minor 6": [8, 1],
            "minor 7": [10, 1],
            "diminished 4": [4, 1],
            "diminished 5": [6, 1],
            "diminished 8": [11, 1],
            "augmented 1": [1, 1],
            "augmented 2": [3, 1],
            "augmented 3": [5, 1],
            "augmented 4": [6, 1],
            "augmented 5": [8, 1],
            "augmented 6": [10, 1],
            "augmented 7": [12, 1],
            "augmented 8": [13, 1]
        };
        global.pitchToNumber = jest.fn((note, octave) => {
            const pitches = ["C", "D", "E", "F", "G", "A", "B"];
            return octave * 12 + pitches.indexOf(note);
        });

        global.numberToPitch = jest.fn(num => {
            const pitches = ["C", "D", "E", "F", "G", "A", "B"];
            const octave = Math.floor(num / 12);
            const note = pitches[num % 12];
            return [note, octave];
        });

        global.numberToPitchSharp = jest.fn(num => {
            const pitches = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
            const octave = Math.floor(num / 12);
            const note = pitches[num % 12];
            return [note, octave];
        });

        global.getNumber = jest.fn((note, octave) => {
            const pitches = ["C", "D", "E", "F", "G", "A", "B"];
            return octave * 12 + pitches.indexOf(note);
        });
    });

    it("should calculate major 2nd correctly", () => {
        expect(getNoteFromInterval("C4", "major 2")).toEqual(["D", 4]);
        expect(getNoteFromInterval("F4", "major 2")).toEqual(["G", 4]);
    });
    it("should calculate augmented intervals correctly", () => {
        expect(getNoteFromInterval("C4", "augmented 4")).toEqual(["F♯", 4]);
        expect(getNoteFromInterval("F4", "augmented 5")).toEqual(["C♯", 5]);
    });
    it("should calculate minor 3rd correctly", () => {
        expect(getNoteFromInterval("C4", "minor 3")).toEqual(["E♭", 4]);
    });
    it("should calculate diminished interval correctly", () => {
        expect(getNoteFromInterval("B4", "diminished 5")).toBeDefined();
    });
    it("should handle octave rollover correctly", () => {
        const result = getNoteFromInterval("B4", "major 2");
        expect(result[1]).toBe(5);
        expect(result[0]).toBeDefined();
    });
    it("should handle perfect octave correctly", () => {
        expect(getNoteFromInterval("C4", "perfect 8")).toEqual(["C", 5]);
    });
});

describe("numberToPitch", () => {
    beforeEach(() => {
        global.PITCHES = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
        global.TEMPERAMENT = {
            "equal": {
                pitchNumber: 12,
                interval: [
                    "perfect 1",
                    "minor 2",
                    "major 2",
                    "minor 3",
                    "major 3",
                    "perfect 4",
                    "diminished 5",
                    "perfect 5",
                    "minor 6",
                    "major 6",
                    "minor 7",
                    "major 7"
                ]
            },
            "just intonation": {
                pitchNumber: 12,
                0: [1, "C", 4],
                1: [16 / 15, "D♭", 4],
                2: [9 / 8, "D", 4],
                3: [6 / 5, "E♭", 4],
                4: [5 / 4, "E", 4],
                5: [4 / 3, "F", 4],
                6: [45 / 32, "G♭", 4],
                7: [3 / 2, "G", 4],
                8: [8 / 5, "A♭", 4],
                9: [5 / 3, "A", 4],
                10: [9 / 5, "B♭", 4],
                11: [15 / 8, "B", 4]
            }
        };
        global.isCustomTemperament = jest.fn(temp => {
            return temp !== "equal" && temp in global.TEMPERAMENT;
        });
        global.getNoteFromInterval = jest.fn((pitch, interval) => {
            if (!interval) return ["C", 4];
            return ["C", 4];
        });
        global.console.debug = jest.fn();
    });

    it("should convert single-digit positive numbers", () => {
        expect(numberToPitch(0, "equal")).toEqual(["A", 0]);
        expect(numberToPitch(1, "equal")).toEqual(["B♭", 0]);
    });
    it("should handle octave transitions", () => {
        expect(numberToPitch(11, "equal")).toEqual(["A♭", 1]);
        expect(numberToPitch(13, "equal")).toEqual(["B♭", 1]);
    });
    it("should maintain correct ratios", () => {
        const result1 = numberToPitch(4, "just intonation", "C4", 0);
        const result2 = numberToPitch(7, "just intonation", "C4", 0);
        expect(Array.isArray(result1)).toBe(true);
        expect(Array.isArray(result2)).toBe(true);
    });
});

describe("GetNotesForInterval", () => {
    global.last = jest.fn(arr => arr[arr.length - 1]);

    it("should handle basic note status with two notes", () => {
        const tur = {
            singer: {
                noteStatus: [["C4", "E4"]]
            }
        };
        expect(GetNotesForInterval(tur)).toEqual({
            firstNote: "C",
            secondNote: "E",
            octave: 0
        });
    });
    it("should read notes stored as frequencies (cents or hertz)", () => {
        // 450 Hz is A4 plus about 39 cents; 659.26 Hz is E5.
        expect(GetNotesForInterval({ singer: { noteStatus: [[450]] } })).toEqual({
            firstNote: "A",
            secondNote: "A",
            octave: 0
        });
        expect(GetNotesForInterval({ singer: { noteStatus: [["C4", 659.26]] } })).toEqual({
            firstNote: "C",
            secondNote: "E",
            octave: 1
        });
        expect(GetNotesForInterval({ singer: { noteStatus: [[]] } })).toEqual({
            firstNote: "C",
            secondNote: "C",
            octave: 0
        });
        expect(GetNotesForInterval({ singer: { noteStatus: [[440]] } }, "equal19")).toEqual({
            firstNote: "A",
            secondNote: "A",
            octave: 0
        });
        expect(GetNotesForInterval({ singer: { noteStatus: [[450]] } }, "equal19")).toEqual({
            firstNote: "A#",
            secondNote: "A#",
            octave: 0
        });
    });
    it("should handle note pitches with accidentals", () => {
        const tur = {
            singer: {
                noteStatus: null,
                notePitches: { 1: ["C♯", "E♭"] },
                inNoteBlock: [1]
            }
        };
        expect(GetNotesForInterval(tur)).toEqual({
            firstNote: "C#",
            secondNote: "Eb",
            octave: 0
        });
    });
    it("should fall back to C when not inside a note block", () => {
        // Clicking current interval on its own: the singer has a notePitches
        // map but inNoteBlock is empty, so there is no pitch list to read.
        const tur = {
            singer: {
                noteStatus: null,
                notePitches: {},
                inNoteBlock: []
            }
        };
        expect(GetNotesForInterval(tur)).toEqual({
            firstNote: "C",
            secondNote: "C",
            octave: 0
        });
    });
    it("should handle empty tur object", () => {
        const tur = {
            singer: {}
        };
        expect(GetNotesForInterval(tur)).toEqual({
            firstNote: "C",
            secondNote: "C",
            octave: 0
        });
    });

    it("should handle negative octaves and compute correct octave difference", () => {
        const tur = {
            singer: {
                noteStatus: [["C-1", "E1"]]
            }
        };
        expect(GetNotesForInterval(tur)).toEqual({
            firstNote: "C",
            secondNote: "E",
            octave: 2
        });
    });

    it("should handle both notes in negative octaves", () => {
        const tur = {
            singer: {
                noteStatus: [["C-2", "G-1"]]
            }
        };
        expect(GetNotesForInterval(tur)).toEqual({
            firstNote: "C",
            secondNote: "G",
            octave: 1
        });
    });

    it("should handle single note with negative octave without corrupting note name", () => {
        const tur = {
            singer: {
                noteStatus: [["C-1"]]
            }
        };
        expect(GetNotesForInterval(tur)).toEqual({
            firstNote: "C",
            secondNote: "C",
            octave: 0
        });
    });

    it("should handle notes with accidentals and negative octaves", () => {
        const tur = {
            singer: {
                noteStatus: [["C#-1", "Eb2"]]
            }
        };
        expect(GetNotesForInterval(tur)).toEqual({
            firstNote: "C#",
            secondNote: "Eb",
            octave: 3
        });
    });

    it("should handle multi-digit and negative octaves across zero", () => {
        const tur = {
            singer: {
                noteStatus: [["C-1", "C10"]]
            }
        };
        expect(GetNotesForInterval(tur)).toEqual({
            firstNote: "C",
            secondNote: "C",
            octave: 11
        });
    });

    // Octave numbers change at C, so the octave count follows letter steps
    // (like a scalar interval) instead of the difference of octave numbers.
    it.each([
        ["A4", "C5", "A", "C", 0],
        ["A4", "E5", "A", "E", 0],
        ["B3", "F4", "B", "F", 0],
        ["A4", "C6", "A", "C", 1],
        ["C4", "C5", "C", "C", 1],
        ["B4", "C♭5", "B", "Cb", 0],
        ["G4", "E4", "G", "E", -1],
        ["E5", "A4", "E", "A", -1],
        ["C5", "C4", "C", "C", -1],
        ["C5", "A3", "C", "A", -2]
    ])("counts %s to %s by letter steps", (from, to, firstNote, secondNote, octave) => {
        expect(GetNotesForInterval({ singer: { noteStatus: [[from, to]] } })).toEqual({
            firstNote,
            secondNote,
            octave
        });
    });

    it("counts octaves by letter steps for the pitches of the current note", () => {
        const tur = {
            singer: {
                noteStatus: null,
                notePitches: { 1: ["A", "C"] },
                noteOctaves: { 1: [4, 5] },
                inNoteBlock: [1]
            }
        };
        expect(GetNotesForInterval(tur)).toEqual({
            firstNote: "A",
            secondNote: "C",
            octave: 0
        });
    });

    it("ignores microtonal prefixes when counting letter steps", () => {
        const tur = {
            singer: {
                noteStatus: null,
                notePitches: { 1: ["^A", "vC"] },
                noteOctaves: { 1: [4, 5] },
                inNoteBlock: [1]
            }
        };
        expect(GetNotesForInterval(tur)).toEqual({
            firstNote: "A",
            secondNote: "C",
            octave: 0
        });
    });

    it("falls back to the octave number difference for names that are not letters", () => {
        const tur = {
            singer: {
                noteStatus: null,
                notePitches: { 1: ["sol", "do"] },
                noteOctaves: { 1: [4, 5] },
                inNoteBlock: [1]
            }
        };
        expect(GetNotesForInterval(tur).octave).toBe(1);
    });
});

describe("base64Encode", () => {
    it("should handle empty string", () => {
        const input = "";
        const result = base64Encode(input);
        expect(result.length).toBe(0);
    });
    it("should handle special characters and Unicode", () => {
        const input = "¡Hola! 你好";
        const result = base64Encode(input);
        const bytes = new TextEncoder().encode(input);
        expect(result.length).toBe(bytes.length);
        for (let i = 0; i < bytes.length; i++) {
            expect(result.charCodeAt(i)).toBe(bytes[i]);
        }
    });
});

describe("getNote", () => {
    it("should return rest note", () => {
        expect(getNote("rest")).toEqual(["R", "", 0]);
        expect(getNote("r")).toEqual(["R", "", 0]);
    });

    it("should return the correct note for C4 in C major", () => {
        const result = getNote("C", 4, 0, "C major");
        expect(result).toEqual(["C", 4, 0]);
    });

    it("should return the correct note for C4 with transposition in C major", () => {
        const result = getNote("C", 4, 2, "C major");
        expect(result).toEqual(["D", 4, 0]);
    });

    it("should return the correct note for F4 in F major", () => {
        const result = getNote("F", 4, 0, "F major");
        expect(result).toEqual(["F", 4, 0]);
    });

    it("should return the correct note for F♯4 in F major", () => {
        const result = getNote("F♯", 4, 0, "F major");
        expect(result).toEqual(["F♯", 4, 0]);
    });

    it("should return the correct note for G♯4 in G major", () => {
        const result = getNote("G♯", 4, 0, "G major");
        expect(result).toEqual(["G♯", 4, 0]);
    });

    it("should handle negative transposition", () => {
        const result = getNote("D", 4, -2, "C major");
        expect(result[0]).toBe("C");
        expect(result[1]).toBe(4);
        expect(Math.abs(result[2])).toBe(0);
    });

    it("should handle octave increment on transposition overflow", () => {
        const result = getNote("B", 4, 1, "C major");
        expect(result[1]).toBe(5);
    });

    it("should normalize lowercase note input", () => {
        const result = getNote("c", 4, 0, "C major");
        expect(result[0]).toBeDefined();
        expect(result[1]).toBe(4);
    });

    it("should preserve sharp accidental when no transposition", () => {
        const result = getNote("A♯", 4, 0, "A major");
        expect(result[0]).toBe("A♯");
    });

    it("should fallback safely for unknown note", () => {
        const result = getNote("invalidNote", 4, 0, "C major");
        expect(result).toBeDefined();
    });

    it("should return cents for fractional positive transposition", () => {
        // 2.5 semitones = 2 semitones + 50 cents
        const result = getNote("C", 4, 2.5, "C major");
        expect(result[0]).toBe("D");
        expect(result[1]).toBe(4);
        expect(result[2]).toBe(50);
    });

    it("should return cents for fractional negative transposition", () => {
        // -1.3 semitones = -1 semitone - 30 cents
        const result = getNote("C", 4, -1.3, "C major");
        expect(result[0]).toBe("B");
        expect(result[2]).toBeCloseTo(-30, 0);
    });

    it("should return 0 cents for integer transposition", () => {
        const result = getNote("C", 4, 3, "C major");
        expect(result[2]).toBe(0);
    });

    it("should return 0 cents for zero transposition", () => {
        const result = getNote("C", 4, 0, "C major");
        expect(result[2]).toBe(0);
    });

    it("should handle small fractional transposition as cents", () => {
        // 0.07 semitones = 7 cents
        const result = getNote("C", 4, 0.07, "C major");
        expect(result[2]).toBeCloseTo(7, 0);
    });

    it("should spell transposed notes with flats in flat keys", () => {
        expect(getNote("A", 4, 1, "B♭ major")).toEqual(["B♭", 4, 0]);
        expect(getNote("D", 4, 1, "E♭ major")).toEqual(["E♭", 4, 0]);
        expect(getNote("G", 4, 1, "A♭ major")).toEqual(["A♭", 4, 0]);
        expect(getNote("C", 4, 1, "B♭ minor")).toEqual(["D♭", 4, 0]);
        expect(getNote("A♭", 4, 2, "A♭ minor")).toEqual(["B♭", 4, 0]);
    });

    it("should spell pitch numbers with sharps in sharp keys", () => {
        expect(getNote(6, 4, 0, "F♯ major")).toEqual(["F♯", 4, 0]);
        expect(getNote(1, 4, 0, "C♯ major")).toEqual(["C♯", 4, 0]);
        expect(getNote(8, 4, 0, "C♯ minor")).toEqual(["G♯", 4, 0]);
        expect(getNote(1, 4, 0, "A♯ minor")).toEqual(["C♯", 4, 0]);
    });

    it("should not change spellings in keys without a sharp or flat preference", () => {
        expect(getNote("A", 4, 1, "C major")).toEqual(["A♯", 4, 0]);
        expect(getNote(10, 4, 0, "C major")).toEqual(["B♭", 4, 0]);
    });
});

describe("getPitchInfo with frequency input", () => {
    it("should handle numeric frequency input via 1-arg form as pitch number", () => {
        // 1-arg form treats number as pitch number, not frequency
        const result = getPitchInfo(60);
        expect(result.name).toBe("C");
        expect(result.octave).toBe(4);
    });
});

describe("frequencyToPitch cents precision", () => {
    it("should return correct cents for A4+50 cents", () => {
        // A4 + 50 cents = 440 * 2^(50/1200)
        // This is halfway between A and B♭, function rounds to nearest
        const freq = 440 * Math.pow(2, 50 / 1200);
        const result = frequencyToPitch(freq);
        // 50 cents above A4 is exactly between A and B♭
        expect(result[1]).toBe(4);
        expect(Math.abs(result[2])).toBeLessThanOrEqual(50);
    });

    it("should return correct cents for A4-30 cents", () => {
        // A4 - 30 cents = 440 * 2^(-30/1200)
        const freq = 440 * Math.pow(2, -30 / 1200);
        const result = frequencyToPitch(freq);
        expect(result[0]).toBe("A");
        expect(result[1]).toBe(4);
        expect(result[2]).toBeCloseTo(-30, 0);
    });

    it("should return correct cents for C4+25 cents", () => {
        // C4 + 25 cents = 261.63 * 2^(25/1200)
        const freq = 261.63 * Math.pow(2, 25 / 1200);
        const result = frequencyToPitch(freq);
        expect(result[0]).toBe("C");
        expect(result[1]).toBe(4);
        expect(result[2]).toBeCloseTo(25, 0);
    });
});

describe("buildScale", () => {
    const testCases = [
        {
            keySignature: "C♭ major",
            expected: [
                ["C♭", "D♭", "E♭", "F♭", "G♭", "A♭", "B♭", "C♭"], // Scale notes
                [2, 2, 1, 2, 2, 2, 1] //Intervals
            ]
        },
        {
            keySignature: "F♭ major",
            expected: [
                ["F♭", "G♭", "A♭", "B𝄫", "C♭", "D♭", "E♭", "F♭"],
                [2, 2, 1, 2, 2, 2, 1]
            ]
        },
        {
            keySignature: "D major",
            expected: [
                ["D", "E", "F♯", "G", "A", "B", "C♯", "D"],
                [2, 2, 1, 2, 2, 2, 1]
            ]
        },
        {
            keySignature: "C major",
            expected: [
                ["C", "D", "E", "F", "G", "A", "B", "C"],
                [2, 2, 1, 2, 2, 2, 1]
            ]
        },
        {
            keySignature: "G major",
            expected: [
                ["G", "A", "B", "C", "D", "E", "F♯", "G"],
                [2, 2, 1, 2, 2, 2, 1]
            ]
        },
        {
            keySignature: "A minor",
            expected: [
                ["A", "B", "C", "D", "E", "F", "G", "A"],
                [2, 1, 2, 2, 1, 2, 2]
            ]
        },
        {
            keySignature: "F♯ major",
            expected: [
                ["F♯", "G♯", "A♯", "B", "C♯", "D♯", "E♯", "F♯"],
                [2, 2, 1, 2, 2, 2, 1]
            ]
        },
        {
            keySignature: "Bb major",
            expected: [
                ["B♭", "C", "D", "E♭", "F", "G", "A", "B♭"],
                [2, 2, 1, 2, 2, 2, 1]
            ]
        },
        {
            keySignature: "E major",
            expected: [
                ["E", "F♯", "G♯", "A", "B", "C♯", "D♯", "E"],
                [2, 2, 1, 2, 2, 2, 1]
            ]
        }
    ];

    testCases.forEach(({ keySignature, expected }) => {
        it(`should return the correct scale and intervals for ${keySignature}`, () => {
            const result = buildScale(keySignature);
            expect(result).toEqual(expected);
        });
    });

    it("should handle invalid key signatures gracefully", () => {
        const result = buildScale(""); // Invalid key signature
        expect(result).toEqual([
            ["C", "D", "E", "F", "G", "A", "B", "C"],
            [2, 2, 1, 2, 2, 2, 1]
        ]); // Default C major scale
    });

    // The sharp/flat preference tables are keyed on "<key> major" / "<key> minor",
    // so the mode has to be mapped onto its major/minor equivalent before the
    // lookup. Without that, every mode name the mode pie menu offers misses the
    // table and the scale is spelled with the wrong accidental.
    const modalCases = [
        // E natural minor and E minor are the same key and must agree.
        { keySignature: "E natural minor", expected: ["E", "F♯", "G", "A", "B", "C", "D", "E"] },
        { keySignature: "E aeolian", expected: ["E", "F♯", "G", "A", "B", "C", "D", "E"] },
        { keySignature: "B natural minor", expected: ["B", "C♯", "D", "E", "F♯", "G", "A", "B"] },
        { keySignature: "G ionian", expected: ["G", "A", "B", "C", "D", "E", "F♯", "G"] },
        { keySignature: "C lydian", expected: ["C", "D", "E", "F♯", "G", "A", "B", "C"] },
        { keySignature: "A dorian", expected: ["A", "B", "C", "D", "E", "F♯", "G", "A"] },
        { keySignature: "B phrygian", expected: ["B", "C", "D", "E", "F♯", "G", "A", "B"] },
        { keySignature: "D mixolydian", expected: ["D", "E", "F♯", "G", "A", "B", "C", "D"] }
    ];

    modalCases.forEach(({ keySignature, expected }) => {
        it(`should spell ${keySignature} with the accidental of its relative key`, () => {
            expect(buildScale(keySignature)[0]).toEqual(expected);
        });
    });

    it("should spell a mode the same way as its major/minor synonym", () => {
        expect(buildScale("E natural minor")[0]).toEqual(buildScale("E minor")[0]);
        expect(buildScale("E aeolian")[0]).toEqual(buildScale("E minor")[0]);
        expect(buildScale("C ionian")[0]).toEqual(buildScale("C major")[0]);
    });

    it("should not repeat a letter name in a seven-note modal scale", () => {
        modalCases.forEach(({ keySignature }) => {
            const letters = buildScale(keySignature)[0]
                .slice(0, 7)
                .map(note => note[0]);
            expect(new Set(letters).size).toBe(7);
        });
    });

    it("should agree with getSharpFlatPreference for modal key signatures", () => {
        // getSharpFlatPreference already normalises through modeMapper; buildScale
        // must not contradict it.
        expect(getSharpFlatPreference("E natural minor")).toBe("sharp");
        expect(buildScale("E natural minor")[0]).toContain("F♯");
        expect(buildScale("E natural minor")[0]).not.toContain("G♭");
    });

    it.each([
        ["A harmonic minor", "A B C D E F G♯ A"],
        ["D harmonic minor", "D E F G A B♭ C♯ D"],
        ["E harmonic minor", "E F♯ G A B C D♯ E"],
        ["G harmonic minor", "G A B♭ C D E♭ F♯ G"],
        ["B harmonic minor", "B C♯ D E F♯ G A♯ B"],
        ["A melodic minor", "A B C D E F♯ G♯ A"],
        ["E melodic minor", "E F♯ G A B C♯ D♯ E"],
        ["G melodic minor", "G A B♭ C D E F♯ G"]
    ])("should spell %s with one letter per degree", (keySignature, expected) => {
        expect(buildScale(keySignature)[0].join(" ")).toBe(expected);
    });

    it.each([
        ["D major pentatonic", "D E F♯ A B D"],
        ["A major pentatonic", "A B C♯ E F♯ A"],
        ["E major pentatonic", "E F♯ G♯ B C♯ E"],
        ["B major pentatonic", "B C♯ D♯ F♯ G♯ B"],
        ["B minor pentatonic", "B D E F♯ A B"],
        ["B minyo", "B D E F♯ A B"],
        ["B♭ major pentatonic", "B♭ C D F G B♭"],
        ["F minor pentatonic", "F A♭ B♭ C E♭ F"]
    ])("should spell %s with the accidentals of its key", (keySignature, expected) => {
        expect(buildScale(keySignature)[0].join(" ")).toBe(expected);
    });

    it("should give each note of D major pentatonic one scale degree", () => {
        expect(scaleDegreeToPitchMapping("D major pentatonic", 3, false, null)).toBe("F♯");
        expect(scaleDegreeToPitchMapping("D major pentatonic", null, false, "G")).toEqual([
            "4",
            "♮"
        ]);
        expect(getSharpFlatPreference("D major pentatonic")).toBe("sharp");
    });

    it("should not repeat a letter in any seven-note scale it can spell", () => {
        const roots = ["C", "D♭", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
        const modes = ["harmonic minor", "melodic minor", "harmonic major", "hungarian"];
        for (const root of roots) {
            for (const mode of modes) {
                const letters = buildScale(`${root} ${mode}`)[0]
                    .slice(0, 7)
                    .map(note => note[0]);
                expect(new Set(letters).size).toBe(7);
            }
        }
    });

    it("should spell a scale on a sharp or flat tonic from that tonic", () => {
        expect(buildScale("G♯ lydian")[0].join(" ")).toBe("G♯ A♯ B♯ C𝄪 D♯ E♯ F𝄪 G♯");
        expect(buildScale("B♭ harmonic minor")[0].join(" ")).toBe("B♭ C D♭ E♭ F G♭ A B♭");
    });

    it("should build the bebop scale as mixolydian with a passing major seventh", () => {
        // Its steps were stored from the top down, so C bebop was C D♭ D E♭ F G A♭ B♭ (#9959).
        expect(buildScale("C bebop")[0].join(" ")).toBe("C D E F G A B♭ B C");
        expect(buildScale("F bebop")[0].join(" ")).toBe("F G A B♭ C D E♭ E F");
    });

    it("should build the major bebop scale as major with a passing note after the fifth", () => {
        expect(buildScale("C major bebop")[0].join(" ")).toBe("C D E F G A♭ A B C");
        expect(buildScale("F major bebop")[0].join(" ")).toBe("F G A B♭ C D♭ D E F");
    });

    it("should build the minor bebop scale as dorian with a passing major third", () => {
        expect(buildScale("C minor bebop")[0].join(" ")).toBe("C D E♭ E F G A B♭ C");
        expect(buildScale("F minor bebop")[0].join(" ")).toBe("F G A♭ A B♭ C D E♭ F");
    });

    it("should build the augmented scale from alternating minor thirds and semitones", () => {
        expect(buildScale("C augmented")[0].join(" ")).toBe("C E♭ E G A♭ B C");
        expect(buildScale("F augmented")[0].join(" ")).toBe("F A♭ A C D♭ E F");
    });

    it("should build the Prometheus scale as C D E F♯ A B♭", () => {
        expect(buildScale("C prometheus")[0].join(" ")).toBe("C D E F♯ A B♭ C");
        expect(buildScale("F prometheus")[0].join(" ")).toBe("F G A B D E♭ F");
    });

    it.each([
        ["C chinese", "C E F♯ G B C"],
        ["D chinese", "D F♯ G♯ A C♯ D"],
        ["E chinese", "E G♯ A♯ B D♯ E"],
        ["G chinese", "G B C♯ D F♯ G"],
        ["A chinese", "A C♯ D♯ E G♯ A"],
        ["B chinese", "B D♯ E♯ F♯ A♯ B"],
        ["F chinese", "F A B C E F"],
        ["E♭ chinese", "E♭ G A B♭ D E♭"],
        ["C♭ chinese", "C♭ E♭ F G♭ B♭ C♭"],
        ["E egyptian", "E F♯ A B D E"],
        ["B egyptian", "B C♯ E F♯ A B"],
        ["A alt pentatonic", "A B D E F♯ A"],
        ["E alt pentatonic", "E F♯ A B C♯ E"],
        ["D♭ minor pentatonic", "D♭ F♭ G♭ A♭ C♭ D♭"],
        ["A♭ minyo", "A♭ C♭ D♭ E♭ G♭ A♭"],
        ["C♯ major pentatonic", "C♯ D♯ E♯ G♯ A♯ C♯"],
        ["D♭ hirajoshi", "D♭ E𝄫 G♭ A𝄫 C♭ D♭"],
        ["B in", "B C E F♯ G B"],
        ["C♭ major pentatonic", "C♭ D♭ E♭ G♭ A♭ C♭"]
    ])("should spell the five-note scale %s with the letters of its degrees", (key, expected) => {
        expect(buildScale(key)[0].join(" ")).toBe(expected);
    });

    it("should keep the old spelling when a degree needs more than a double accidental", () => {
        // Its sixth note, G♯, would need a triple sharp to be spelled as an F, so the scale is
        // left as it was.
        expect(buildScale("A♯ enigmatic")[0].join(" ")).toBe("A♯ B D E F♯ G♯ G𝄪 A♯");
    });

    it("should leave scales that already use each letter once unchanged", () => {
        expect(buildScale("C major")[0].join(" ")).toBe("C D E F G A B C");
        expect(buildScale("E natural minor")[0].join(" ")).toBe("E F♯ G A B C D E");
        expect(buildScale("C harmonic minor")[0].join(" ")).toBe("C D E♭ F G A♭ B C");
    });
});

describe("scalePatternToEDO", () => {
    const major = [2, 2, 1, 2, 2, 2, 1];

    it("returns the identity for 12-EDO", () => {
        expect(scalePatternToEDO(major, 12)).toEqual(major);
    });

    it("converts the major pattern to 19-EDO steps", () => {
        expect(scalePatternToEDO(major, 19)).toEqual([3, 3, 2, 3, 3, 3, 2]);
    });

    it("converts the major pattern to 31-EDO steps", () => {
        expect(scalePatternToEDO(major, 31)).toEqual([5, 5, 3, 5, 5, 5, 3]);
    });

    it("fits a seven-degree mode inside a five-step octave", () => {
        // 5 EDO has five steps for seven degrees, so two of the intervals come
        // out 0 and the pattern still sums to one octave. Raising them to 1, as
        // this used to, added a step for every collapsed degree, so the scale
        // ran past its own octave instead of closing on the tonic.
        expect(scalePatternToEDO(major, 5)).toEqual([1, 1, 0, 1, 1, 0, 1]);
    });

    it("keeps a mode inside the octave of an EDO with fewer steps than degrees", () => {
        const modes = [
            "major",
            "natural minor",
            "harmonic minor",
            "dorian",
            "phrygian",
            "lydian",
            "mixolydian",
            "locrian",
            "chromatic",
            "whole tone",
            "major pentatonic",
            "minor blues",
            "hungarian"
        ];
        for (const edo of [3, 4, 5, 6, 7, 8, 9, 10, 11]) {
            for (const mode of modes) {
                const steps = scalePatternToEDO(MUSICALMODES[mode], edo);
                expect(steps.reduce((a, b) => a + b, 0)).toBe(edo);
                expect(steps.every(step => step >= 0)).toBe(true);
            }
        }
    });

    it("scales a 19-summing pattern down to 12 (mismatched-request direction)", () => {
        // A native 19-EDO pattern asked for at EDO 12 must compress, not pass through.
        const nineteen = [4, 3, 2, 3, 4, 3]; // hypothetical 19-EDO major, sums to 19
        const out = scalePatternToEDO(nineteen, 12);
        expect(out.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(12 + out.length);
        expect(out.every(s => s >= 1)).toBe(true);
    });

    it("returns the pattern unchanged when its sum equals the requested EDO", () => {
        const p = [3, 3, 3, 3, 3, 3, 3]; // sums to 21
        expect(scalePatternToEDO(p, 21)).toEqual(p);
    });
});

describe("getModePattern", () => {
    it("returns PITCH_COLLECTIONS_EDO_OVERRIDES when present", () => {
        PITCH_COLLECTIONS_EDO_OVERRIDES[19] = { major: [3, 2, 3, 3, 3, 2, 3] };
        try {
            expect(getModePattern("major", 19)).toEqual([3, 2, 3, 3, 3, 2, 3]);
        } finally {
            delete PITCH_COLLECTIONS_EDO_OVERRIDES[19];
        }
    });

    it("falls back to scalePatternToEDO conversion when no override exists", () => {
        expect(getModePattern("minor", 19)).toEqual([3, 2, 3, 3, 2, 3, 3]);
    });

    it("keeps the 12-EDO pattern identical", () => {
        expect(getModePattern("major", 12)).toEqual([2, 2, 1, 2, 2, 2, 1]);
    });

    describe("custom mode", () => {
        let savedCustom;

        beforeEach(() => {
            savedCustom = MUSICALMODES.custom;
        });

        afterEach(() => {
            MUSICALMODES.custom = savedCustom;
        });

        it("keeps the default chromatic pattern in 12-EDO", () => {
            expect(getModePattern("custom", 12)).toEqual(new Array(12).fill(1));
        });

        it("uses the current pattern after MUSICALMODES.custom is replaced", () => {
            // The define mode block (default name "custom") replaces the array.
            MUSICALMODES.custom = [2, 2, 3, 2, 3];
            expect(getModePattern("custom", 12)).toEqual([2, 2, 3, 2, 3]);
            expect(buildScale("C custom")).toEqual([
                ["C", "D", "E", "G", "A", "C"],
                [2, 2, 3, 2, 3]
            ]);
        });

        it("uses a replaced pattern in another EDO when its steps fit that EDO", () => {
            MUSICALMODES.custom = [3, 3, 2, 3, 3, 3, 2]; // sums to 19
            expect(getModePattern("custom", 19)).toEqual([3, 3, 2, 3, 3, 3, 2]);
        });

        it("falls back to one step per pitch when the pattern doesn't fit the EDO", () => {
            MUSICALMODES.custom = [2, 2, 3, 2, 3]; // sums to 12
            expect(getModePattern("custom", 19)).toEqual(new Array(19).fill(1));
        });

        it("falls back when a step is not a positive integer, even if the sum fits", () => {
            MUSICALMODES.custom = [4, 3, 0, 3]; // sums to 10, but has a 0 step
            expect(getModePattern("custom", 10)).toEqual(new Array(10).fill(1));
            MUSICALMODES.custom = [6, -1, 7]; // sums to 12
            expect(getModePattern("custom", 12)).toEqual(new Array(12).fill(1));
        });

        it("returns a copy, not the stored array", () => {
            MUSICALMODES.custom = [2, 2, 3, 2, 3];
            const out = getModePattern("custom", 12);
            out.push(99);
            expect(MUSICALMODES.custom).toEqual([2, 2, 3, 2, 3]);
        });
    });

    it("rescales a native 19-EDO custom mode requested at EDO 12", () => {
        MUSICALMODES._nineteenNative = [4, 3, 2, 3, 4, 3]; // sums to 19
        try {
            const out = getModePattern("_nineteenNative", 12);
            expect(out).not.toEqual(MUSICALMODES._nineteenNative);
            expect(out.every(s => s >= 1)).toBe(true);
        } finally {
            delete MUSICALMODES._nineteenNative;
        }
    });
});

describe("buildScale keeps the tonic named as the key", () => {
    // The final double-accidental pass of buildScale used to respell the tonic itself when
    // the next degree landed on the same letter, so C♯ fibonacci began on B𝄪.
    test.each([
        ["C♯ fibonacci", ["C♯", "C𝄪", "D♯", "F", "G♯", "C♯"]],
        ["F♯ fibonacci", ["F♯", "F𝄪", "G♯", "A♯", "C♯", "F♯"]]
    ])("%s starts and ends on the key's own name", (keySignature, expected) => {
        const [scale, halfSteps] = buildScale(keySignature);
        expect(scale).toEqual(expected);
        expect(halfSteps).toEqual([1, 1, 2, 3, 5]);

        // The user-facing lookup must also report the key note, in octaves 0 and 1.
        expect(nthDegreeToPitch(keySignature, 1)).toEqual([expected[0], 0]);
        expect(nthDegreeToPitch(keySignature, 6)).toEqual([expected[0], 1]);
    });

    test("every sharp key starts every mode on its own tonic", () => {
        for (const key of ["C♯", "D♯", "F♯", "G♯", "A♯"]) {
            for (const mode of Object.keys(MUSICALMODES)) {
                expect(buildScale(`${key} ${mode}`)[0][0]).toBe(key);
            }
        }
    });

    // modeMapper maps these modes to D major, so they were spelled from the sharp names and
    // the octave came back as F♯ and C♯.
    test.each([
        ["G♭ phrygian", ["G♭", "A𝄫", "B𝄫", "C♭", "D♭", "E𝄫", "F♭", "G♭"]],
        ["D♭ locrian", ["D♭", "E𝄫", "F♭", "G♭", "A𝄫", "B𝄫", "C♭", "D♭"]]
    ])("%s ends on the key's own name", (keySignature, expected) => {
        expect(buildScale(keySignature)[0]).toEqual(expected);
    });

    test("every key ends every mode on the note it starts on", () => {
        // E♯ and B♯ are in neither note list, so their octave came back as F and C.
        const keys = "C D E F G A B C♯ D♯ E♯ F♯ G♯ A♯ B♯ C♭ D♭ E♭ F♭ G♭ A♭ B♭".split(" ");
        for (const key of keys) {
            for (const mode of Object.keys(MUSICALMODES)) {
                const scale = buildScale(`${key} ${mode}`)[0];
                expect(scale[scale.length - 1]).toBe(scale[0]);
            }
        }
    });

    // Naming the octave E♯ after the letters were checked left E E♯ (and B B♯) at the end.
    test.each([
        ["E♯ chinese", ["E♯", "G𝄪", "A𝄪", "B♯", "D𝄪", "E♯"]],
        ["E♯ enigmatic", ["E♯", "F♯", "A", "B", "C♯", "D♯", "D𝄪", "E♯"]],
        ["B♯ chinese", ["B♯", "D𝄪", "E𝄪", "F𝄪", "A𝄪", "B♯"]],
        ["B♯ enigmatic", ["B♯", "C♯", "E", "F♯", "G♯", "A♯", "A𝄪", "B♯"]]
    ])("%s does not repeat the tonic's letter just before the octave", (keySignature, expected) => {
        expect(buildScale(keySignature)[0]).toEqual(expected);
    });

    // A define-mode block with a single pitch number makes a one-step custom mode; the
    // repair passes used to respell its octave (C♯ custom ended C♯ D♭).
    test("a one-step custom mode ends on the tonic it starts on", () => {
        const saved = MUSICALMODES.custom;
        MUSICALMODES.custom = [12];
        try {
            expect(buildScale("C♯ custom", 12)[0]).toEqual(["C♯", "C♯"]);
            expect(buildScale("F♯ custom", 12)[0]).toEqual(["F♯", "F♯"]);
        } finally {
            if (saved === undefined) {
                delete MUSICALMODES.custom;
            } else {
                MUSICALMODES.custom = saved;
            }
        }
    });

    // Only a scale whose steps reach the octave ends on the tonic's name; one that stops
    // short keeps its own last note.
    test("a scale that stops short of the octave keeps its last note", () => {
        const saved = PITCH_COLLECTIONS_EDO_OVERRIDES[12];
        PITCH_COLLECTIONS_EDO_OVERRIDES[12] = {
            "major": [2, 2, 1],
            "major pentatonic": [2, 2, 3, 2, 2]
        };
        try {
            expect(buildScale("C major", 12)).toEqual([
                ["C", "D", "E", "F"],
                [2, 2, 1]
            ]);
            // A five-note mode is spelled one letter per degree, and still keeps its last note.
            expect(buildScale("C major pentatonic", 12)).toEqual([
                ["C", "D", "E", "G", "A", "B"],
                [2, 2, 3, 2, 2]
            ]);
        } finally {
            if (saved === undefined) {
                delete PITCH_COLLECTIONS_EDO_OVERRIDES[12];
            } else {
                PITCH_COLLECTIONS_EDO_OVERRIDES[12] = saved;
            }
        }
    });
});

describe("getSolfege for notes spelled with double accidentals", () => {
    it("gives the movable syllable, not the note name", () => {
        // B𝄫 is the second degree of A♭ phrygian (fa in movable Do); E♭♭ the third of C minor in
        // 31 EDO and D♯♯ a degree of B♭ phrygian in 21 EDO. All came back as their own names.
        expect(getSolfege("B𝄫", "A♭ phrygian", true, "equal", 12)).toBe("fa");
        // Fixed Do has no syllable for B𝄫 in its table: the name comes back, not undefined.
        expect(getSolfege("B𝄫", "C major", false, "equal", 12)).toBe("B𝄫");
        expect(getSolfege("E♭♭", "C minor", true, "equal31")).toBe("do");
        expect(getSolfege("E♭", "C minor", true, "equal31")).toBe(
            getSolfege("E♭", "C minor", true, "equal", 12)
        );
    });
});

describe("buildScale with explicit EDO", () => {
    it.each([
        [19, [3, 3, 2, 3, 3, 3, 2]],
        [31, [5, 5, 3, 5, 5, 5, 3]]
    ])("builds the C major scale in %i-EDO", (edo, expectedSteps) => {
        const [scale, steps] = buildScale("C major", edo);
        const names = generateNoteNames(edo);
        expect(steps).toEqual(expectedSteps);
        expect(steps.reduce((a, b) => a + b, 0)).toBe(edo);
        expect(scale[0]).toBe("C");
        expect(scale[scale.length - 1]).toBe("C");
        expect(scale.slice(0, -1).every(name => names.includes(name))).toBe(true);
        expect(scale.length).toBe(steps.length + 1);
    });

    it("spells seven-note modes by letter in 21-EDO (1/4-comma meantone)", () => {
        // Stretching the 12-EDO step pattern over the 21-name table gave C major as
        // C D E♭ E♯ G♭ A B, and meantone plays whatever names come back.
        expect(buildScale("C major", 21)).toEqual([
            ["C", "D", "E", "F", "G", "A", "B", "C"],
            [4, 4, 2, 3, 3, 3, 2]
        ]);
        for (const key of ["G major", "A dorian", "D minor", "F♯ major", "B♭ major", "E lydian"]) {
            const [scale, steps] = buildScale(key, 21);
            expect(scale).toEqual(buildScale(key, 12)[0]);
            expect(steps.reduce((a, b) => a + b, 0)).toBe(21);
        }
    });

    it("leaves C♭ and F♭ keys in other tables without them as they were", () => {
        // 18 to 28 EDO also have no C♭ or F♭, but B♯ and E♯ are not their slots there.
        expect(buildScale("F♭ lydian", 19)[0]).toEqual("E♯ G♭ A♭ B B♯ D♭ E♭ E♯".split(" "));
        expect(buildScale("E♭ hungarian", 19)[0]).toEqual("E♭ F G♭ A♯ B♭ B♯ D E♭".split(" "));
        expect(buildScale("D♭ major blues", 22)[0]).toEqual("D♭ E♭ E♯ F A♭ B D♭".split(" "));
        expect(buildScale("A♭ harmonic major", 18)[0]).toEqual("A♭ B♭ C♯ D E E♯ G♯ A♭".split(" "));
    });

    it("spells keys with C♭ or F♭ by letter in 21-EDO, whose table has neither", () => {
        // G♭ major played G♭ A B C D♭ E♭ F under 1/4-comma meantone, and E♭ minor
        // E♭ F♯ G♭ A B C D: with no C♭ in the table the respelling gave up. The table
        // names the C♭ slot B♯, as it does for a C♭ tonic.
        expect(buildScale("G♭ major", 21)).toEqual([
            ["G♭", "A♭", "B♭", "B♯", "D♭", "E♭", "F", "G♭"],
            [3, 3, 2, 4, 4, 3, 2]
        ]);
        const inTable = name => ({ "C♭": "B♯", "F♭": "E♯" })[name] ?? name;
        for (const key of ["E♭ minor", "A♭ minor", "D♭ mixolydian", "B♭ phrygian", "F locrian"]) {
            const [scale, steps] = buildScale(key, 21);
            expect(scale).toEqual(buildScale(key, 12)[0].map(inTable));
            expect(steps.reduce((a, b) => a + b, 0)).toBe(21);
        }
    });

    it("spells pentatonic, whole-tone and chromatic modes by letter in 21-EDO", () => {
        // C major pentatonic played C D E♭ G♭ A under 1/4-comma meantone.
        expect(buildScale("C major pentatonic", 21)).toEqual([
            ["C", "D", "E", "G", "A", "C"],
            [4, 4, 5, 3, 5]
        ]);
        for (const key of ["G minor pentatonic", "C whole tone", "D chromatic", "A bebop"]) {
            const [scale, steps] = buildScale(key, 21);
            expect(scale).toEqual(buildScale(key, 12)[0]);
            expect(steps.reduce((a, b) => a + b, 0)).toBe(21);
            expect(steps.every(step => step > 0)).toBe(true);
        }
    });

    it("never respells a custom mode, which is written in the EDO's own steps", () => {
        const saved = MUSICALMODES.custom;
        try {
            for (const [edo, pattern] of [
                [19, [3, 3, 2, 3, 3, 3, 2]],
                [21, [3, 3, 3, 3, 3, 3, 3]],
                [21, [4, 4, 2, 3, 3, 3, 2]]
            ]) {
                MUSICALMODES.custom = pattern;
                expect(buildScale("C custom", edo)[1]).toEqual(pattern);
            }
        } finally {
            MUSICALMODES.custom = saved;
        }
    });

    it("finds a double sharp under its stacked spelling in the 21-EDO table", () => {
        // F♯ enigmatic needs C𝄪 and D𝄪, which the table writes C♯♯ and D♯♯.
        const [scale, steps] = buildScale("F♯ enigmatic", 21);
        expect(scale).toEqual(["F♯", "G", "A♯", "B♯", "C♯♯", "D♯♯", "E♯", "F♯"]);
        expect(steps.reduce((a, b) => a + b, 0)).toBe(21);
    });

    it("reads stacked and double accidentals alike in 21-EDO degree lookups", () => {
        // F♯ enigmatic in 21 EDO has C♯♯ as a degree: C𝄪 must find it, and C♯ sits a
        // sharp below it, not level with it.
        expect(getInterval(1, "F♯ enigmatic", "C𝄪", 21)).toBe(
            getInterval(1, "F♯ enigmatic", "C♯♯", 21)
        );
        // The fifth degree is C♯♯: C♯ is a flattened fifth and C𝄪 the same note.
        expect(scaleDegreeToPitchMapping("F♯ enigmatic", null, false, "C♯", 21)).toEqual([
            "5",
            FLAT
        ]);
        expect(scaleDegreeToPitchMapping("F♯ enigmatic", null, false, "C♯♯", 21)).toEqual([
            "5",
            NATURAL
        ]);
        expect(scaleDegreeToPitchMapping("F♯ enigmatic", null, false, "C𝄪", 21)).toEqual([
            "5",
            NATURAL
        ]);
    });

    it("keeps the stretched 21-EDO scale when a name is missing from the table", () => {
        // The 21-name table has no double flats, so D♭ minor, with a B𝄫, stays as it was.
        expect(buildScale("D♭ minor", 21)).toEqual([
            ["D♭", "E♭", "E", "G♭", "A♭", "A♯", "C", "D♭"],
            [4, 1, 4, 3, 2, 4, 3]
        ]);
    });

    it("plays the augmented fourth, not the diminished fifth, in 19-EDO lydian", () => {
        // 6 semitones is 9.5 steps of 19 and rounded up to G♭, 63 cents above F♯.
        expect(buildScale("C lydian", 19)).toEqual([
            ["C", "D", "E", "F♯", "G", "A", "B", "C"],
            [3, 3, 3, 2, 3, 3, 2]
        ]);
        for (const key of ["E♭ lydian", "G lydian", "C hungarian", "D romanian minor"]) {
            const [scale, steps] = buildScale(key, 19);
            expect(scale).toEqual(buildScale(key, 12)[0]);
            expect(steps.reduce((a, b) => a + b, 0)).toBe(19);
        }
        expect(buildScale("A dorian", 19)).toEqual([
            ["A", "B", "C", "D", "E", "F♯", "G", "A"],
            [3, 2, 3, 3, 3, 2, 3]
        ]);
    });

    it("resolves both names on a collapsed pitch to the same pitch", () => {
        // A zero step puts two degrees on one pitch. The solfege slot list holds
        // one name per pitch, so the second name has to resolve through the
        // position of its degree instead of looking itself up in the list.
        MUSICALMODES["collapsed mode"] = [1, 0, 2, 2, 2, 2, 3];
        try {
            const [, slots] = getScaleAndHalfSteps("C collapsed mode");
            expect(slots).toEqual([
                "do",
                "mi",
                "",
                "fa",
                "",
                "sol",
                "",
                "la",
                "",
                "ti",
                "",
                ""
            ]);
            // re and mi share the pitch at slot 1.
            const re = pitchToNumber("re", 4, "C collapsed mode");
            const mi = pitchToNumber("mi", 4, "C collapsed mode");
            expect(re).toBe(mi);
            // and both are one step above do, which is what slot 1 means.
            expect(mi - pitchToNumber("do", 4, "C collapsed mode")).toBe(1);
        } finally {
            delete MUSICALMODES["collapsed mode"];
        }
    });

    it("keeps a 5-EDO scale inside its octave, closing on the tonic", () => {
        const [scale, steps] = buildScale("C major", 5);
        // Five steps for seven degrees: F lands on E and B on A, so the scale
        // is the 5-EDO pentatonic and ends on the tonic instead of running on
        // into the next octave.
        expect(steps).toEqual([1, 1, 0, 1, 1, 0, 1]);
        expect(steps.reduce((a, b) => a + b, 0)).toBe(5);
        expect(scale).toEqual(["C", "D", "E", "E", "G", "A", "A", "C"]);
    });

    it.each([
        [5, "major"],
        [5, "natural minor"],
        [5, "chromatic"],
        [5, "whole tone"],
        [7, "chromatic"],
        [7, "lydian"],
        [7, "hungarian"],
        [7, "diminished"]
    ])("closes a %s-EDO %s scale on its tonic", (edo, mode) => {
        const [scale, steps] = buildScale("C " + mode, edo);
        expect(steps.reduce((a, b) => a + b, 0)).toBe(edo);
        expect(scale[scale.length - 1]).toBe(scale[0]);
    });

    it("keeps the 12-EDO result identical when edo is 12", () => {
        expect(buildScale("C major", 12)).toEqual([
            ["C", "D", "E", "F", "G", "A", "B", "C"],
            [2, 2, 1, 2, 2, 2, 1]
        ]);
    });

    describe("C♭ and F♭ major across 12, 19, and 31 EDO", () => {
        it("preserves exact byte-for-byte 12-EDO output for C♭ major and F♭ major", () => {
            expect(buildScale("C♭ major", 12)).toEqual([
                ["C♭", "D♭", "E♭", "F♭", "G♭", "A♭", "B♭", "C♭"],
                [2, 2, 1, 2, 2, 2, 1]
            ]);
            expect(buildScale("F♭ major", 12)).toEqual([
                ["F♭", "G♭", "A♭", "B𝄫", "C♭", "D♭", "E♭", "F♭"],
                [2, 2, 1, 2, 2, 2, 1]
            ]);
        });

        it.each([
            [
                "C♭ major",
                19,
                "B♯",
                [3, 3, 2, 3, 3, 3, 2],
                ["B♯", "D♭", "E♭", "E♯", "G♭", "A♭", "B♭", "B♯"]
            ],
            [
                "F♭ major",
                19,
                "E♯",
                [3, 3, 2, 3, 3, 3, 2],
                ["E♯", "G♭", "A♭", "A♯", "B♯", "D♭", "E♭", "E♯"]
            ],
            [
                "C♭ major",
                31,
                "C♭",
                [5, 5, 3, 5, 5, 5, 3],
                ["C♭", "D♭", "E♭", "F♭", "G♭", "A♭", "B♭", "C♭"]
            ],
            [
                "F♭ major",
                31,
                "F♭",
                [5, 5, 3, 5, 5, 5, 3],
                ["F♭", "G♭", "A♭", "A♯♯", "C♭", "D♭", "E♭", "F♭"]
            ],
            ["C♭ major", 7, "B", [1, 1, 1, 1, 1, 1, 1], ["B", "C", "D", "E", "F", "G", "A", "B"]],
            ["F♭ major", 7, "E", [1, 1, 1, 1, 1, 1, 1], ["E", "F", "G", "A", "B", "C", "D", "E"]]
        ])(
            "builds %s in %i-EDO with native intervals and resolved tonic %s",
            (key, edo, expectedTonic, expectedSteps, expectedScale) => {
                const [scale, steps] = buildScale(key, edo);
                const edoNames = generateNoteNames(edo);
                const expectedPattern = getModePattern("major", edo);

                // 1. Interval pattern equals active getModePattern("major", edo)
                expect(steps).toEqual(expectedPattern);
                expect(steps).toEqual(expectedSteps);

                // 2. Interval sum equals requested EDO
                expect(steps.reduce((a, b) => a + b, 0)).toBe(edo);

                // 3. Scale length is interval pattern length + 1
                expect(scale.length).toBe(steps.length + 1);

                // 4. First note corresponds to expected tonic position returned by getEdoNoteNamePosition
                const tonicPos = getEdoNoteNamePosition(expectedTonic, edo);
                expect(tonicPos).toBeGreaterThanOrEqual(0);
                expect(scale[0]).toBe(edoNames[tonicPos]);
                expect(scale[0]).toBe(expectedTonic);

                // 5. Scale is generated using valid names from generateNoteNames(edo)
                expect(scale.every(name => edoNames.includes(name))).toBe(true);

                // 6. Final note returns to starting pitch position
                expect(scale[scale.length - 1]).toBe(scale[0]);

                // 7. No invalid idx = 0 fallback silently changes requested tonic (C is index 0)
                expect(scale[0]).not.toBe("C");

                // Exact scale match
                expect(scale).toEqual(expectedScale);
            }
        );

        it("uses active temperament fallback when edo argument is omitted", () => {
            try {
                global.globalActivity = {
                    logo: {
                        synth: {
                            inTemperament: "equal19"
                        }
                    }
                };
                const [scale19, steps19] = buildScale("C♭ major");
                expect(steps19).toEqual(getModePattern("major", 19));
                expect(steps19.reduce((a, b) => a + b, 0)).toBe(19);
                expect(scale19[0]).toBe("B♯");
                expect(scale19[scale19.length - 1]).toBe("B♯");

                const [fScale19, fSteps19] = buildScale("F♭ major");
                expect(fSteps19).toEqual(getModePattern("major", 19));
                expect(fSteps19.reduce((a, b) => a + b, 0)).toBe(19);
                expect(fScale19[0]).toBe("E♯");
                expect(fScale19[fScale19.length - 1]).toBe("E♯");

                global.globalActivity.logo.synth.inTemperament = "equal31";
                const [scale31, steps31] = buildScale("C♭ major");
                expect(steps31).toEqual(getModePattern("major", 31));
                expect(steps31.reduce((a, b) => a + b, 0)).toBe(31);
                expect(scale31[0]).toBe("C♭");
                expect(scale31[scale31.length - 1]).toBe("C♭");

                const [fScale31, fSteps31] = buildScale("F♭ major");
                expect(fSteps31).toEqual(getModePattern("major", 31));
                expect(fSteps31.reduce((a, b) => a + b, 0)).toBe(31);
                expect(fScale31[0]).toBe("F♭");
                expect(fScale31[fScale31.length - 1]).toBe("F♭");
            } finally {
                delete global.globalActivity;
            }
        });

        it("preserves standard scale generation for C, D, G major and A minor in 12, 19, and 31 EDO", () => {
            [12, 19, 31].forEach(edo => {
                const majorPattern = getModePattern("major", edo);
                const minorPattern = getModePattern("minor", edo);

                const [cScale, cSteps] = buildScale("C major", edo);
                expect(cSteps).toEqual(majorPattern);
                expect(cScale[0]).toBe("C");
                expect(cScale[cScale.length - 1]).toBe("C");

                const [dScale, dSteps] = buildScale("D major", edo);
                expect(dSteps).toEqual(majorPattern);
                expect(dScale[0]).toBe("D");
                expect(dScale[dScale.length - 1]).toBe("D");

                const [gScale, gSteps] = buildScale("G major", edo);
                expect(gSteps).toEqual(majorPattern);
                expect(gScale[0]).toBe("G");
                expect(gScale[gScale.length - 1]).toBe("G");

                const [aScale, aSteps] = buildScale("A minor", edo);
                expect(aSteps).toEqual(minorPattern);
                expect(aScale[0]).toBe("A");
                expect(aScale[aScale.length - 1]).toBe("A");
            });
        });

        it("falls back to default root when tonic cannot be represented in non-12 EDO", () => {
            // In 5-EDO note names are [C, D, E, G, A].
            // Neither C♭ nor normalized B exists in 5-EDO.
            // Falls back to the default root (index 0, "C") to preserve the return contract
            // and prevent runtime TypeErrors in direct-indexing callers.
            const [cScale5, cSteps5] = buildScale("C major", 5);

            for (const key of ["C♭ major", "B major", "F♯ major"]) {
                const result = buildScale(key, 5);
                expect(Array.isArray(result)).toBe(true);
                const [scale, steps] = result;
                expect(scale[0]).toBe("C");
                expect(steps).toEqual(cSteps5);
                expect(scale).toEqual(cScale5);
            }
        });

        it("safely handles unsupported tonics in 5-EDO across scale utility callers", () => {
            // Verifies that callers indexing buildScale(...)[0] or [1] do not throw TypeError
            expect(() => _getStepSize("C♭ major", "C", "up", 0, "equal", 5)).not.toThrow();
            expect(_getStepSize("C♭ major", "C", "up", 0, "equal", 5)).toBe(1);
            expect(getInterval(2, "C♭ major", "C", 5)).toBe(2);
            expect(getModeLength("C♭ major", 5)).toBe(getModePattern("major", 5).length);
            expect(getModeLength("C♭ major", 5)).toBe(7);
            expect(nthDegreeToPitch("C♭ major", 1, 5)).toEqual(["C", 0]);
            expect(scaleDegreeToPitchMapping("C♭ major", 1, false, null, 5)).toBe("C");
        });

        it("does not crash temperament widget scale initialization pattern with unsupported 5-EDO tonics", () => {
            // Temperament widget evaluates that.scaleNotes = buildScale(that.scale)[0]
            const widgetPatternEval = key => {
                const scaleNotes = buildScale(key, 5)[0];
                return scaleNotes[0];
            };
            expect(() => widgetPatternEval("C♭ major")).not.toThrow();
            expect(widgetPatternEval("C♭ major")).toBe("C");
            expect(() => widgetPatternEval("B major")).not.toThrow();
            expect(widgetPatternEval("B major")).toBe("C");
            expect(() => widgetPatternEval("F♯ major")).not.toThrow();
            expect(widgetPatternEval("F♯ major")).toBe("C");
        });
    });
});

//Both getStepSizeUp and getStepSizeDown function uses _getStepSize
describe("getStepSize", () => {
    it("respects microtonal B and C♭ distinction in 31-EDO and enharmonics in 12-EDO", () => {
        // In 31-EDO B (pos 28) and C♭ (pos 30) are distinct pitch classes separated by 2 steps.
        // Walking up from B to C♭ major's tonic (C♭) requires 2 steps.
        expect(_getStepSize("C♭ major", "B", "up", 0, "equal", 31)).toBe(2);
        expect(_getStepSize("C♭ major", "B", "down", 0, "equal", 31)).toBe(-1);
        expect(_getStepSize("B major", "C♭", "up", 0, "equal", 31)).toBe(3);
        expect(_getStepSize("B major", "C♭", "down", 0, "equal", 31)).toBe(-2);

        // In 12-EDO B and C♭ are enharmonically equivalent.
        expect(_getStepSize("C♭ major", "B", "up", 0, "equal", 12)).toBe(2);

        // In 19-EDO C♭ maps to B♯, which is 1 step above B (index 17 -> 18).
        expect(_getStepSize("C♭ major", "B", "up", 0, "equal", 19)).toBe(1);
        // From B♯ (the tonic) to next scale degree (D♭) is 3 steps.
        expect(_getStepSize("C♭ major", "B♯", "up", 0, "equal", 19)).toBe(3);
        expect(_getStepSize("C♭ major", "C♭", "up", 0, "equal", 19)).toBe(3);
        // From C (pos 0) in C♭ major (tonic B♯ at pos 18), next note is D♭ (pos 2), which is 2 steps up.
        expect(_getStepSize("C♭ major", "C", "up", 0, "equal", 19)).toBe(2);
        expect(_getStepSize("C♭ major", "C", "down", 0, "equal", 19)).toBe(-1);
        // In 19-EDO F♭ maps to E♯, which is 1 step above E (index 6 -> 7).
        expect(_getStepSize("F♭ major", "E", "up", 0, "equal", 19)).toBe(1);
        expect(_getStepSize("F♭ major", "E♯", "up", 0, "equal", 19)).toBe(3);
        expect(_getStepSize("F♭ major", "F♭", "up", 0, "equal", 19)).toBe(3);
        // From F (pos 8) in F♭ major (tonic E♯ at pos 7), next note is G♭ (pos 10), which is 2 steps up.
        expect(_getStepSize("F♭ major", "F", "up", 0, "equal", 19)).toBe(2);
        expect(_getStepSize("F♭ major", "F", "down", 0, "equal", 19)).toBe(-1);
    });
    it('should return the correct step size for "C" in "C major" going up', () => {
        const result = _getStepSize("C major", "C", "up", 0, "equal");
        expect(result).toBe(2);
    });

    it('should return the correct step size for "C" in "C major" going down', () => {
        const result = _getStepSize("C major", "C", "down", 0, "equal");
        expect(result).toBe(-1);
    });

    it('should return the correct step size for "F" in "F major" going up', () => {
        const result = _getStepSize("F major", "F", "up", 0, "equal");
        expect(result).toBe(2);
    });

    it('should return the correct step size for "F" in "F major" going down', () => {
        const result = _getStepSize("F major", "F", "down", 0, "equal");
        expect(result).toBe(-1);
    });

    it('should return the correct step size for "G" in "G major" going up', () => {
        const result = _getStepSize("G major", "G", "up", 0, "equal");
        expect(result).toBe(2);
    });

    it('should return the correct step size for "G" in "G major" going down', () => {
        const result = _getStepSize("G major", "G", "down", 0, "equal");
        expect(result).toBe(-1);
    });

    it('should return the correct step size for "F#" in "F# major" going up', () => {
        // Same as "F♯ major" / "F♯": F♯ up to G♯.
        const result = _getStepSize("F# major", "F#", "up", 0, "equal");
        expect(result).toBe(2);
    });

    it('should return the correct step size for "G#" in "G# major" going down', () => {
        // Same as "G♯ major" / "G♯": G♯ down to F𝄪.
        const result = _getStepSize("G# major", "G#", "down", 0, "equal");
        expect(result).toBe(-1);
    });

    it("should step to the next scale note however the scale spells it", () => {
        // G is not in A harmonic minor; the next note up is G♯, one semitone away.
        expect(_getStepSize("A harmonic minor", "G", "up", 0, "equal")).toBe(1);
        expect(_getStepSize("A harmonic minor", "A♭", "up", 0, "equal")).toBe(1);
        expect(_getStepSize("A harmonic minor", "A", "down", 0, "equal")).toBe(-1);
        // C is not in D major; the next note up is C♯.
        expect(_getStepSize("D major", "C", "up", 0, "equal")).toBe(1);
        // ASCII accidentals are read as ♯ and ♭.
        expect(_getStepSize("A harmonic minor", "G#", "up", 0, "equal")).toBe(1);
        expect(_getStepSize("D major", "C#", "up", 0, "equal")).toBe(1);
        expect(_getStepSize("B♭ major", "Bb", "up", 0, "equal")).toBe(2);
        // Double accidentals outside the scale step from the note they sound as: F𝄪 is G,
        // and the next note up in A harmonic minor is G♯.
        for (const name of ["F𝄪", "Fx", "F##"]) {
            expect(_getStepSize("A harmonic minor", name, "up", 0, "equal")).toBe(1);
        }
        // A𝄫 is G; the next note down in A harmonic minor is F.
        for (const name of ["A𝄫", "Abb"]) {
            expect(_getStepSize("A harmonic minor", name, "down", 0, "equal")).toBe(-2);
        }
    });

    it("respects microtonal enharmonics distinction in non-12 EDO and maintains 12-EDO equivalence", () => {
        // In 19-EDO E♯ (pos 7) and F (pos 8) are distinct:
        // Stepping up from E♯ to the next note in C major (F) is 1 step.
        expect(_getStepSize("C major", "E♯", "up", 0, "equal", 19)).toBe(1);
        // Stepping down from E♯ to the previous note in C major (E, pos 6) is -1 step.
        expect(_getStepSize("C major", "E♯", "down", 0, "equal", 19)).toBe(-1);
        // Stepping up from F (pos 8) to the next note in F♯ major (F♯, pos 9) is 1 step.
        expect(_getStepSize("F♯ major", "F", "up", 0, "equal", 19)).toBe(1);

        // In 12-EDO E♯ and F are enharmonically equivalent.
        expect(_getStepSize("C major", "E♯", "up", 0, "equal", 12)).toBe(2);
        expect(_getStepSize("C major", "E♯", "down", 0, "equal", 12)).toBe(-1);
    });

    it('should return 0 for "C" going down in a key without a lower note', () => {
        const result = _getStepSize("C major", "C", "down", 0, "equal");
        expect(result).toBe(-1);
    });

    it("should return an error or appropriate value for invalid key signature", () => {
        const result = _getStepSize("Invalid key", "C", "up", 0, "equal");
        expect(result).toBe(2);
    });

    // Test for a non-standard temperament
    it('should return the correct step size for "C" in "C major" with a non-standard temperament', () => {
        // "just" has no ratio data, so it is treated as an equal division and
        // scalar step follows the mode (C -> D = 2 semitones).
        const result = _getStepSize("C major", "C", "up", 0, "just");
        expect(result).toBe(2);
    });
});

describe("getModeLength", () => {
    it("should return length", () => {
        const modeLength = getModeLength("");
        expect(modeLength).toBe(7);
    });
    it("should return length", () => {
        const modeLength = getModeLength("E major");
        expect(modeLength).toBe(7);
    });
});

describe("nthDegreeToPitch", () => {
    it("should return the correct note for the 2nd scale degree in C major", () => {
        const result = nthDegreeToPitch("C major", 2);
        expect(result).toEqual(["D", 0]);
    });

    it("should name the raised degrees of harmonic minor by their own letter", () => {
        expect(nthDegreeToPitch("A harmonic minor", 7)).toEqual(["G♯", 0]);
        expect(nthDegreeToPitch("E harmonic minor", 2)).toEqual(["F♯", 0]);
        expect(nthDegreeToPitch("E harmonic minor", 7)).toEqual(["D♯", 0]);
    });

    it("should handle a scale degree larger than the scale length (wrapping case)", () => {
        const result = nthDegreeToPitch("C major", 8);
        expect(result).toEqual(["C", 1]);
    });

    it("should return the note below the root for scale degree 0 in C major (downward wrapping)", () => {
        const result = nthDegreeToPitch("C major", 0);
        expect(result).toEqual(["B", -1]);
    });

    it("should return the correct note for the 5th scale degree in A minor", () => {
        const result = nthDegreeToPitch("A minor", 5);
        expect(result).toEqual(["E", 0]);
    });

    it("should handle negative scale degrees (reverse wrapping)", () => {
        const result = nthDegreeToPitch("C major", -1);
        expect(result).toEqual(["A", -1]);
    });

    it("should fallback to C major for a scale degree when the key signature is unknown", () => {
        const result = nthDegreeToPitch("Unknown", 2); //default keysignature will be C major
        expect(result).toEqual(["D", 0]);
    });
});

describe("getInterval", () => {
    it("should find a pitch by its sound when the scale spells it differently", () => {
        // A harmonic minor spells its seventh G♯; A♭ is the same note.
        expect(getInterval(1, "A harmonic minor", "A♭")).toBe(1);
        expect(getInterval(1, "A harmonic minor", "G♯")).toBe(1);
        // G is not in the scale: step up from the G♯ above it.
        expect(getInterval(1, "A harmonic minor", "G")).toBe(1);
        // C is not in D major: step up from the C♯ above it.
        expect(getInterval(1, "D major", "C")).toBe(1);
    });

    it("should step from the nearest scale note for a sharp or flat outside the scale", () => {
        // C♯ is not in C major: step up from D, the next note above.
        expect(getInterval(1, "C major", "C♯")).toBe(2);
        // D♭ is not in C major: step down from C, the next note below.
        expect(getInterval(-1, "C major", "D♭")).toBe(-1);
        // ASCII accidentals are read as ♯ and ♭, inside or outside the scale.
        expect(getInterval(1, "G major", "F#")).toBe(1);
        expect(getInterval(1, "C major", "C#")).toBe(2);
        expect(getInterval(1, "A harmonic minor", "G#")).toBe(1);
        // Double accidentals, inside or outside the scale.
        for (const name of ["F𝄪", "Fx", "F##", "A𝄫", "Abb"]) {
            expect(getInterval(1, "A harmonic minor", name)).toBe(1);
        }
        expect(getInterval(1, "G♯ major", "Fx")).toBe(1);
    });

    it("should keep matching notes by name in other temperaments", () => {
        expect(getInterval(1, "C major", "C♯", 19)).toBe(3);
        expect(getInterval(1, "C major", "D♭", 19)).toBe(3);
        expect(getInterval(1, "C major", "E♯", 19)).toBe(3);
        expect(getInterval(1, "C major", "C♭", 19)).toBe(2);
        // In 19-EDO C♭ major generates 19-EDO steps [3, 3, 2, 3, 3, 3, 2] with tonic B♯.
        expect(getInterval(2, "C♭ major", "B♯", 19)).toBe(6);
        expect(getInterval(2, "C♭ major", "C♭", 19)).toBe(6);
        expect(getInterval(2, "F♭ major", "F♭", 19)).toBe(6);
    });

    it("should use the current temperament's EDO when none is given", () => {
        const savedActivity = global.globalActivity;
        global.globalActivity = { logo: { synth: { inTemperament: "equal19" } } };
        try {
            expect(getInterval(2, "C♭ major", "B♯")).toBe(6);
        } finally {
            global.globalActivity = savedActivity;
        }
    });

    it("should return the correct interval for a pitch in the scale", () => {
        const result = getInterval(2, "C major", "E");
        expect(result).toBe(3); // Example: `E` is the 3rd degree in C major.
    });
    it("should wrap around when pitch is not in the current scale", () => {
        const result = getInterval(5, "C major", "B");
        expect(result).toBe(8);
    });

    it("should return 0 for a pitch not found in equivalent mappings", () => {
        const result = getInterval(2, "C major", "Z");
        expect(result).toBe(0);
    });

    it("should correctly shift pitches up or down if they are not in the consonant scale", () => {
        const resultUp = getInterval(1, "C major", "B");
        expect(resultUp).toBe(1);

        const resultDown = getInterval(-1, "C major", "Cb");
        expect(resultDown).toBe(-2);
    });
});

describe("reducedFraction", () => {
    global.NSYMBOLS = { 1: "𝅝", 2: "𝅗𝅥", 4: "♩", 8: "♪", 16: "𝅘𝅥𝅯" };

    it("should return reduced fraction with a common numerator and denominator", () => {
        expect(reducedFraction(4, 8)).toBe("1<br>&mdash;<br>2<br>𝅗𝅥");
        expect(reducedFraction(8, 16)).toBe("1<br>&mdash;<br>2<br>𝅗𝅥");
    });

    it("should return a fraction without symbols for non-standard denominators", () => {
        expect(reducedFraction(10, 15)).toBe("2<br>&mdash;<br>3<br><br>");
        expect(reducedFraction(25, 50)).toBe("1<br>&mdash;<br>2<br>𝅗𝅥");
    });

    it("should handle edge case where denominator is 0", () => {
        expect(reducedFraction(5, 0)).toBe("1<br>&mdash;<br>0<br><br>");
    });

    it("should handle positive and negative fractions correctly", () => {
        expect(reducedFraction(-4, 8)).toBe("1<br>&mdash;<br>-2<br><br>");
        expect(reducedFraction(5, -15)).toBe("1<br>&mdash;<br>-3<br><br>");
    });
});

describe("toFraction", () => {
    it("should return array with numerator and denomrator from floating point number", () => {
        expect(toFraction(2.2)).toEqual([11, 5]);
        expect(toFraction(0.1)).toEqual([1, 10]);
    });
    it("should return array with numerator and denomrator from floating point number", () => {
        expect(toFraction(0.0)).toEqual([0, 2]);
    });

    it("should handle common musical note fractions correctly", () => {
        expect(toFraction(0.5)).toEqual([1, 2]);
        expect(toFraction(0.25)).toEqual([1, 4]);
        expect(toFraction(0.125)).toEqual([1, 8]);
    });

    it("should handle whole numbers by flipping numerator and denominator", () => {
        expect(toFraction(2)).toEqual([2, 1]);
        expect(toFraction(4)).toEqual([4, 1]);
        expect(toFraction(8)).toEqual([8, 1]);
    });

    it("should handle thirds correctly", () => {
        const result = toFraction(1 / 3);
        expect(result[0]).toBe(1);
        expect(result[1]).toBe(3);
    });

    it("should handle dotted note values (1.5 = 3/2)", () => {
        expect(toFraction(1.5)).toEqual([3, 2]);
        expect(toFraction(0.75)).toEqual([3, 4]);
    });

    it("should handle value equal to 1", () => {
        expect(toFraction(1)).toEqual([1, 1]);
    });

    it("should handle very small positive decimals", () => {
        const result = toFraction(0.0625);
        expect(result[0]).toBe(1);
        expect(result[1]).toBe(16);
    });

    it("should handle sixths correctly", () => {
        const result = toFraction(1 / 6);
        expect(result[0]).toBe(1);
        expect(result[1]).toBe(6);
    });
});

describe("calcNoteValueToDisplay", () => {
    global.NSYMBOLS = { 1: "𝅝", 2: "𝅗𝅥", 4: "♩", 8: "♪", 16: "𝅘𝅥𝅯" };

    it("should return a note value with a symbol when the note value is in NSYMBOLS", () => {
        const result = calcNoteValueToDisplay(1, 2);
        expect(result).toBe("2<br>&mdash;<br>1<br>𝅝");
    });

    it("should return a reduced fraction when note value is not in NSYMBOLS", () => {
        const result = calcNoteValueToDisplay(3, 4); // Result will not be in NSYMBOLS
        // 4/3 is not a dotted note, so it gets no note symbol: a dotted whole
        // note would be 3/2.
        expect(result).toBe("4<br>&mdash;<br>3<br><br>");
    });

    it("should handle note values with fractional components and display them correctly", () => {
        const result = calcNoteValueToDisplay(1, 3);
        expect(result).toBe("3<br>&mdash;<br>1<br>𝅝");
    });

    it("should handle cases where note value cannot be found in NSYMBOLS and returns a reduced fraction", () => {
        const result = calcNoteValueToDisplay(5, 6); // Not in NSYMBOLS
        // 6/5 is not a dotted note either.
        expect(result).toBe("6<br>&mdash;<br>5<br><br>");
    });

    it("should return a note value with a symbol for valid inputs that map to an NSYMBOL", () => {
        const result = calcNoteValueToDisplay(8, 8); // 1 should map to a symbol
        expect(result).toBe("1<br>&mdash;<br>1<br>𝅝");
    });

    it("should handle larger numerators and denominators properly", () => {
        const result = calcNoteValueToDisplay(100, 200); // Should return a reduced fraction
        expect(result).toBe("2<br>&mdash;<br>1<br>𝅝");
    });

    it("should handle when enter 0 as a parameter", () => {
        expect(calcNoteValueToDisplay(1, 0)).toBe("0<br>&mdash;<br>1<br>𝅝");
    });
});

describe("durationToNoteValue", () => {
    global.POWER2 = [1, 2, 4, 8, 16, 32, 64, 128];

    it("should correctly convert a duration to a note value with no dots", () => {
        expect(durationToNoteValue(1)).toEqual([1, 0, null]);
        expect(durationToNoteValue(2)).toEqual([2, 0, null]);
        expect(durationToNoteValue(4)).toEqual([4, 0, null]);
    });

    it("should correctly convert a duration to a note value with one dot", () => {
        expect(durationToNoteValue(1 / 1.5)).toEqual([1, 1, null]);
        expect(durationToNoteValue(2 / 1.5)).toEqual([2, 1, null]);
        expect(durationToNoteValue(4 / 1.5)).toEqual([4, 1, null]);
        expect(durationToNoteValue(8 / 1.5)).toEqual([8, 1, null]);
    });

    it("should correctly convert a duration to a note value with two dots", () => {
        expect(durationToNoteValue(1 / 1.75)).toEqual([1, 2, null]);
        expect(durationToNoteValue(2 / 1.75)).toEqual([2, 2, null]);
        expect(durationToNoteValue(4 / 1.75)).toEqual([4, 2, null]);
    });

    it("should handle tuplet durations that do not match power-of-two note values", () => {
        expect(durationToNoteValue(1.5)).toEqual([1, 0, [3, 0.5], 1]);
        expect(durationToNoteValue(1.75)).toEqual([1, 0, [3.5, 0.5], 1]);
    });

    it("should round down durations that do not match exact note values in POWER2", () => {
        const result = durationToNoteValue(0.3);
        expect(result).toEqual([1, 0, [0.6, 0.5], 1]);
    });

    it("should return the default rounded value for durations without an exact tuplet factor", () => {
        const result = durationToNoteValue(0.5);
        expect(result).toEqual([1, 0, [1, 0.5], 1]);
    });
});

describe("noteToPitchOctave", () => {
    it("should correctly extract pitch and octave from a note string with a single character", () => {
        const result = noteToPitchOctave("C4");
        expect(result).toEqual(["C", 4]); // Pitch is 'C' and octave is 4
    });

    it("should correctly extract pitch and octave from a note string with a sharp note", () => {
        const result = noteToPitchOctave("C#5");
        expect(result).toEqual(["C#", 5]); // Pitch is 'C#' and octave is 5
    });

    it("should correctly extract pitch and octave from a note string with a flat note", () => {
        const result = noteToPitchOctave("Db6");
        expect(result).toEqual(["Db", 6]); // Pitch is 'Db' and octave is 6
    });

    it("should correctly handle a note string with a lowercase pitch", () => {
        const result = noteToPitchOctave("g3");
        expect(result).toEqual(["g", 3]); // Pitch is 'g' and octave is 3
    });

    it("should handle multi-character note names with no octave", () => {
        const result = noteToPitchOctave("B#");
        expect(result).toEqual(["B#", NaN]); // No octave, returns NaN for octave
    });

    it("should correctly extract pitch and octave from a note string with multi-digit octave", () => {
        const result = noteToPitchOctave("C10");
        expect(result).toEqual(["C", 10]); // Pitch is 'C' and octave is 10
    });

    it("should correctly extract pitch and octave from a sharp note with multi-digit octave", () => {
        const result = noteToPitchOctave("C#11");
        expect(result).toEqual(["C#", 11]); // Pitch is 'C#' and octave is 11
    });

    it("should correctly extract pitch and octave from a flat note with multi-digit octave", () => {
        const result = noteToPitchOctave("Db12");
        expect(result).toEqual(["Db", 12]); // Pitch is 'Db' and octave is 12
    });

    it("should correctly handle a note string with lowercase pitch and multi-digit octave", () => {
        const result = noteToPitchOctave("g20");
        expect(result).toEqual(["g", 20]); // Pitch is 'g' and octave is 20
    });

    it("should correctly handle solfege note strings with octave", () => {
        expect(noteToPitchOctave("do7")).toEqual(["do", 7]);
        expect(noteToPitchOctave("fa4")).toEqual(["fa", 4]);
        expect(noteToPitchOctave("sol5")).toEqual(["sol", 5]);
        expect(noteToPitchOctave("do#7")).toEqual(["do#", 7]);
    });

    it("should safely return NaN octave for unparseable strings ending in digits", () => {
        expect(noteToPitchOctave("hello10")).toEqual(["hello10", NaN]);
        expect(noteToPitchOctave("xyz123")).toEqual(["xyz123", NaN]);
    });

    it("should correctly handle Carnatic note strings with octave", () => {
        expect(noteToPitchOctave("sa4")).toEqual(["sa", 4]);
        expect(noteToPitchOctave("dha-1")).toEqual(["dha", -1]);
        expect(noteToPitchOctave("ma#5")).toEqual(["ma#", 5]);
    });

    it("should safely return NaN octave for adversarial non-note words", () => {
        expect(noteToPitchOctave("away5")).toEqual(["away5", NaN]);
        expect(noteToPitchOctave("regard4")).toEqual(["regard4", NaN]);
        expect(noteToPitchOctave("hi4")).toEqual(["hi4", NaN]);
        expect(noteToPitchOctave("random9")).toEqual(["random9", NaN]);
        expect(noteToPitchOctave("banana2")).toEqual(["banana2", NaN]);
    });
});

describe("pitchToFrequency", () => {
    global.TWELTHROOT2 = 1.0594630943592953;
    global.TWELVEHUNDRETHROOT2 = Number("1.0005777895065549");
    global.A0 = 27.5;

    it("calculates frequency with 0 cents", () => {
        const result = pitchToFrequency("A", 4, 0, "C");
        expect(result).toBe(A0 * Math.pow(TWELTHROOT2, 48));
    });

    it("calculates frequency with non-zero cents", () => {
        const result = pitchToFrequency("A", 4, 50, "C");
        expect(result).toBe(A0 * Math.pow(TWELVEHUNDRETHROOT2, 48 * 100 + 50));
    });

    it("handles edge case with extreme pitch number", () => {
        const result = pitchToFrequency("C", 8, 0, "C");
        expect(result).toBe(A0 * Math.pow(TWELTHROOT2, 87));
    });

    it("throws error if pitchToNumber fails", () => {
        expect(pitchToFrequency("Z", 4, 0, "C")).toBe(A0 * Math.pow(TWELTHROOT2, 39));
    });

    it("should work with equal19 temperament", () => {
        global.TEMPERAMENT = { equal19: [] };
        const result = pitchToFrequency("C", 4, 0, "C", "equal19");
        // C4 in 19-EDO: A0 * Math.pow(2, 62/19) ≈ 264.02
        expect(result).toBeGreaterThan(260);
        expect(result).toBeLessThan(268);
    });

    it("should fallback to 12-EDO for undefined temperament", () => {
        global.TEMPERAMENT = {};
        const result = pitchToFrequency("A", 4, 0, "C", undefined);
        expect(result).toBe(A0 * Math.pow(TWELTHROOT2, 48));
    });

    it("plays just intonation intervals at their true ratios (non-EDO accuracy)", () => {
        // Non-EDO temperaments must produce their pure ratios, not 12-EDO
        // approximations. The module-local TEMPERAMENT always carries the real
        // "just intonation" ratios, so pitchToFrequency should resolve the just
        // major third (5/4) and perfect fifth (3/2) exactly.
        const c4 = pitchToFrequency("C", 4, 0, "C", "just intonation");
        const e4 = pitchToFrequency("E", 4, 0, "C", "just intonation");
        const g4 = pitchToFrequency("G", 4, 0, "C", "just intonation");
        expect(e4 / c4).toBeCloseTo(5 / 4, 5);
        expect(g4 / c4).toBeCloseTo(3 / 2, 5);

        // Pythagorean: compare within the same temperament. Its major third is
        // 81/64 (≈1.265), noticeably sharper than JI's pure 5/4 (1.25).
        const pyC = pitchToFrequency("C", 4, 0, "C", "Pythagorean");
        const pyE = pitchToFrequency("E", 4, 0, "C", "Pythagorean");
        expect(pyE / pyC).toBeCloseTo(81 / 64, 4);
    });
});

describe("noteToFrequency", () => {
    global.TWELTHROOT2 = 1.0594630943592953;
    global.TWELVEHUNDRETHROOT2 = Number("1.0005777895065549");
    global.A0 = 27.5;
    it("converts note to frequency correctly", () => {
        const result = noteToFrequency("A4", "C");
        expect(result).toBe(A0 * Math.pow(TWELTHROOT2, 48));
    });

    it("handles invalid note input gracefully", () => {
        expect(noteToFrequency("X9", "C")).toBeNaN();
    });
});

describe("computeTargetPitchFrequency", () => {
    it("computes correct frequencies for natural notes", () => {
        expect(computeTargetPitchFrequency("A4")).toBeCloseTo(440, 2);
        expect(computeTargetPitchFrequency("C4")).toBeCloseTo(261.63, 2);
    });

    it("computes correct frequencies for flat accidentals", () => {
        expect(computeTargetPitchFrequency("Db4")).toBeCloseTo(277.18, 2);
        expect(computeTargetPitchFrequency("Eb4")).toBeCloseTo(311.13, 2);
        expect(computeTargetPitchFrequency("Gb4")).toBeCloseTo(369.99, 2);
        expect(computeTargetPitchFrequency("Ab4")).toBeCloseTo(415.3, 2);
        expect(computeTargetPitchFrequency("Bb4")).toBeCloseTo(466.16, 2);
    });

    it("verifies enharmonic equivalence between flats and sharps", () => {
        expect(computeTargetPitchFrequency("Db4")).toBeCloseTo(
            computeTargetPitchFrequency("C#4"),
            6
        );
        expect(computeTargetPitchFrequency("Eb4")).toBeCloseTo(
            computeTargetPitchFrequency("D#4"),
            6
        );
        expect(computeTargetPitchFrequency("Gb4")).toBeCloseTo(
            computeTargetPitchFrequency("F#4"),
            6
        );
        expect(computeTargetPitchFrequency("Ab4")).toBeCloseTo(
            computeTargetPitchFrequency("G#4"),
            6
        );
        expect(computeTargetPitchFrequency("Bb4")).toBeCloseTo(
            computeTargetPitchFrequency("A#4"),
            6
        );
    });

    it("handles ASCII double-sharp and double-flat accidentals", () => {
        expect(computeTargetPitchFrequency("C##4")).toBeCloseTo(
            computeTargetPitchFrequency("D4"),
            6
        );
        expect(computeTargetPitchFrequency("Dbb4")).toBeCloseTo(
            computeTargetPitchFrequency("C4"),
            6
        );
        expect(computeTargetPitchFrequency("Cx4")).toBeCloseTo(
            computeTargetPitchFrequency("D4"),
            6
        );
    });

    it("handles Unicode accidentals", () => {
        expect(computeTargetPitchFrequency("D♭4")).toBeCloseTo(
            computeTargetPitchFrequency("C#4"),
            6
        );
        expect(computeTargetPitchFrequency("C♯4")).toBeCloseTo(
            computeTargetPitchFrequency("C#4"),
            6
        );
        expect(computeTargetPitchFrequency("C𝄪4")).toBeCloseTo(
            computeTargetPitchFrequency("D4"),
            6
        );
        expect(computeTargetPitchFrequency("D𝄫4")).toBeCloseTo(
            computeTargetPitchFrequency("C4"),
            6
        );
        expect(computeTargetPitchFrequency("D♮4")).toBeCloseTo(293.66, 2);
        expect(computeTargetPitchFrequency("D♮4")).toBeCloseTo(
            computeTargetPitchFrequency("D4"),
            6
        );
        expect(computeTargetPitchFrequency("C♮4")).toBeCloseTo(
            computeTargetPitchFrequency("C4"),
            6
        );
    });

    it("handles octave shifts accurately", () => {
        expect(computeTargetPitchFrequency("A3")).toBeCloseTo(220, 2);
        expect(computeTargetPitchFrequency("A4")).toBeCloseTo(440, 2);
        expect(computeTargetPitchFrequency("A5")).toBeCloseTo(880, 2);
        expect(computeTargetPitchFrequency("B#4")).toBeCloseTo(
            computeTargetPitchFrequency("C5"),
            6
        );
        expect(computeTargetPitchFrequency("Cb4")).toBeCloseTo(
            computeTargetPitchFrequency("B3"),
            6
        );
        expect(computeTargetPitchFrequency("B##4")).toBeCloseTo(
            computeTargetPitchFrequency("C#5"),
            6
        );
        expect(computeTargetPitchFrequency("Cbb4")).toBeCloseTo(
            computeTargetPitchFrequency("Bb3"),
            6
        );
    });

    it("returns NaN for invalid or unparseable note inputs", () => {
        expect(Number.isNaN(computeTargetPitchFrequency(""))).toBe(true);
        expect(Number.isNaN(computeTargetPitchFrequency("C"))).toBe(true);
        expect(Number.isNaN(computeTargetPitchFrequency("H4"))).toBe(true);
        expect(Number.isNaN(computeTargetPitchFrequency("invalid4"))).toBe(true);
        expect(Number.isNaN(computeTargetPitchFrequency("invalid"))).toBe(true);
        expect(Number.isNaN(computeTargetPitchFrequency("C#b4"))).toBe(true);
        expect(Number.isNaN(computeTargetPitchFrequency("Cb#4"))).toBe(true);
        expect(Number.isNaN(computeTargetPitchFrequency("C###4"))).toBe(true);
        expect(Number.isNaN(computeTargetPitchFrequency("Cbbb4"))).toBe(true);
        expect(Number.isNaN(computeTargetPitchFrequency(null))).toBe(true);
        expect(Number.isNaN(computeTargetPitchFrequency(undefined))).toBe(true);
        expect(Number.isNaN(computeTargetPitchFrequency(440))).toBe(true);
    });
});

describe("noteIsSolfege", () => {
    const SHARP = "♯";
    const FLAT = "♭";

    global.SOLFEGECONVERSIONTABLE = {
        "C♭": "do" + FLAT,
        "C": "do",
        "C♯": "do" + SHARP,
        "D♭": "re" + FLAT,
        "D": "re",
        "D♯": "re" + SHARP,
        "E♭": "mi" + FLAT,
        "E": "mi",
        "E♯": "mi" + SHARP,
        "F♭": "fa" + FLAT,
        "F": "fa",
        "F♯": "fa" + SHARP,
        "G♭": "sol" + FLAT,
        "G": "sol",
        "G♯": "sol" + SHARP,
        "A♭": "la" + FLAT,
        "A": "la",
        "A♯": "la" + SHARP,
        "B♭": "ti" + FLAT,
        "B": "ti",
        "B♯": "ti" + SHARP,
        "R": _("rest")
    };

    it("should return false for standard note without solfege conversion", () => {
        expect(noteIsSolfege("C")).toBe(false);
    });

    it("should return false for a rest note", () => {
        expect(noteIsSolfege("R")).toBe(false);
    });

    it("should return false for E♯ and F♭, which are letter names too", () => {
        expect(noteIsSolfege("E♯")).toBe(false);
        expect(noteIsSolfege("F♭")).toBe(false);
    });

    it("should return true for a solfege name", () => {
        expect(noteIsSolfege("mi")).toBe(true);
    });
});

describe("getSolfege", () => {});

describe("getSolfege", () => {
    const SHARP = "♯";
    const FLAT = "♭";

    global.SOLFEGECONVERSIONTABLE = {
        "C♭": "do" + FLAT,
        "C": "do",
        "C♯": "do" + SHARP,
        "D♭": "re" + FLAT,
        "D": "re",
        "D♯": "re" + SHARP,
        "E♭": "mi" + FLAT,
        "E": "mi",
        "E♯": "mi" + SHARP,
        "F♭": "fa" + FLAT,
        "F": "fa",
        "F♯": "fa" + SHARP,
        "G♭": "sol" + FLAT,
        "G": "sol",
        "G♯": "sol" + SHARP,
        "A♭": "la" + FLAT,
        "A": "la",
        "A♯": "la" + SHARP,
        "B♭": "ti" + FLAT,
        "B": "ti",
        "B♯": "ti" + SHARP,
        "R": _("rest")
    };

    it("should return the note itself if it is already a solfege note", () => {
        expect(getSolfege("C")).toBe("do");
        expect(getSolfege("R")).toBe("rest");
    });

    it("should return the correct solfege for standard notes", () => {
        expect(getSolfege("C♭")).toBe("do" + FLAT);
        expect(getSolfege("D")).toBe("re");
    });

    it("should return the correct solfege for sharp and flat notes", () => {
        expect(getSolfege("G♯")).toBe("sol" + SHARP);
        expect(getSolfege("A♯")).toBe("la" + SHARP);
    });

    it("should return the correct solfege for ASCII sharp and flat notes", () => {
        expect(getSolfege("C#")).toBe("do" + SHARP);
        expect(getSolfege("Db")).toBe("re" + FLAT);
        expect(getSolfege("F#")).toBe("fa" + SHARP);
        expect(getSolfege("Bb")).toBe("ti" + FLAT);
        expect(getSolfege("c#")).toBe("do" + SHARP);
        expect(getSolfege("db")).toBe("re" + FLAT);
        expect(getSolfege("c")).toBe("do");
        expect(getSolfege("bb")).toBe("ti" + FLAT);
        expect(getSolfege("b#")).toBe("ti" + SHARP);
        expect(getSolfege("bbb")).toBe("bbb");
        expect(getSolfege("b##")).toBe("b##");
    });

    it("should return the note itself for invalid notes not present in the conversion table", () => {
        expect(getSolfege("X")).toBe("X");
        expect(getSolfege("Hb")).toBe("Hb");
    });

    it("should return correct movable solfege", () => {
        // G Major: G=do, A=re, B=mi, C=fa, D=sol, E=la, F#=ti
        expect(getSolfege("G", "G major", true)).toBe("do");
        expect(getSolfege("F#", "G major", true)).toBe("ti");
        // Fixed Do fallback (movable=false)
        expect(getSolfege("G", "G major", false)).toBe("sol");
        // Unknown note in scale fallbacks to fixed do behavior
    });
});

describe("splitSolfege", () => {
    global.SOLFNOTES = ["ti", "la", "sol", "fa", "mi", "re", "do"];

    it("should correctly split solfege notes without attributes", () => {
        expect(splitSolfege("do")).toEqual(["do", ""]);
        expect(splitSolfege("la")).toEqual(["la", ""]);
        expect(splitSolfege("ti")).toEqual(["ti", ""]);
    });

    it("should correctly split solfege notes with sharp (♯) or flat (♭) attributes", () => {
        expect(splitSolfege("do♯")).toEqual(["do", "♯"]);
        expect(splitSolfege("ti♯")).toEqual(["ti", "♯"]);
        expect(splitSolfege("do♭")).toEqual(["do", "♭"]);
    });

    it("should correctly handle solfege with compound attributes (e.g., 'sol♯♯')", () => {
        expect(splitSolfege("sol♯♯")).toEqual(["sol", "♯♯"]);
        expect(splitSolfege("do♯♯")).toEqual(["do", "♯♯"]);
    });

    it("should return ['sol', ''] if input is null or not a valid string", () => {
        expect(splitSolfege(null)).toEqual(["sol", ""]);
        expect(splitSolfege(undefined)).toEqual(["sol", ""]);
        expect(splitSolfege(123)).toEqual(["sol", ""]);
        expect(splitSolfege({})).toEqual(["sol", ""]);
    });
});

describe("i18nSolfege", () => {
    global.SOLFNOTES = ["ti", "la", "sol", "fa", "mi", "re", "do"];

    afterEach(() => {
        global._.mockImplementation(str => str);
    });

    it("should return the internationalized version of a solfege note", () => {
        expect(i18nSolfege("do")).toEqual("do");
        expect(i18nSolfege("ti")).toEqual("ti");
    });

    it("should return internationalized solfege notes with attributes", () => {
        expect(i18nSolfege("do♯")).toEqual("do♯");
        expect(i18nSolfege("ti♭")).toEqual("ti♭");
    });

    it("should return the same note if it's not a valid solfege note", () => {
        expect(i18nSolfege("C♯")).toEqual("C♯");
        expect(i18nSolfege("G")).toEqual("G");
        expect(i18nSolfege("B♭")).toEqual("B♭");
        expect(i18nSolfege("R")).toEqual("R"); // Assuming R is a rest note.
    });

    it("should handle null or undefined values gracefully", () => {
        expect(i18nSolfege(null)).toEqual("sol"); //default
    });

    it("should use a complete localized solfege sequence", () => {
        global._.mockImplementation(str =>
            str === "ti la sol fa mi re do" ? "ती ला सोल फा मी रे दो" : str
        );

        expect(i18nSolfege("sol")).toEqual("सोल");
        expect(i18nSolfege("do♯")).toEqual("दो♯");
    });

    it("should map localized solfege labels back to canonical notes", () => {
        global._.mockImplementation(str =>
            str === "ti la sol fa mi re do" ? "ती ला सोल फा मी रे दो" : str
        );

        expect(i18nSolfege("सोल")).toEqual("sol");
        expect(i18nSolfege("दो♯")).toEqual("do♯");
    });

    it("should ignore malformed solfege translations", () => {
        global._.mockImplementation(str =>
            str === "ti la sol fa mi re do" ? "not a note sequence" : str
        );

        expect(i18nSolfege("sol")).toEqual("sol");
        expect(i18nSolfege("do♯")).toEqual("do♯");
    });
});

describe("splitScaleDegree", () => {
    global.NATURAL = "♮";

    it("should split a scale degree into note and attributes", () => {
        expect(splitScaleDegree("C")).toEqual(["C", ""]);
        expect(splitScaleDegree("C♯")).toEqual(["C", "♯"]);
        expect(splitScaleDegree("B♭")).toEqual(["B", "♭"]);
    });

    it("should return default natural attribute when no attributes are provided", () => {
        expect(splitScaleDegree("")).toEqual([5, NATURAL]);
        expect(splitScaleDegree(null)).toEqual([5, NATURAL]);
    });

    it("should handle invalid or undefined inputs gracefully", () => {
        expect(splitScaleDegree(undefined)).toEqual([5, NATURAL]);
        expect(splitScaleDegree("")).toEqual([5, NATURAL]);
    });
});

describe("getNumNote", () => {
    const SHARP = "♯";
    global.NOTESTABLE = {
        1: "do",
        2: "do" + SHARP,
        3: "re",
        4: "re" + SHARP,
        5: "mi",
        6: "fa",
        7: "fa" + SHARP,
        8: "sol",
        9: "sol" + SHARP,
        10: "la",
        11: "la" + SHARP,
        0: "ti"
    };

    it("should correctly convert a value to a note and octave", () => {
        expect(getNumNote(7, 0)).toEqual(["fa♯", 1]);

        expect(getNumNote(9, 0)).toEqual(["sol♯", 1]);

        expect(getNumNote(8, 1)).toEqual(["sol♯", 1]);

        expect(getNumNote(13, 1)).toEqual(["do♯", 2]);
    });
});

describe("calcOctave", () => {
    const SHARP = "♯";
    const FLAT = "♭";
    const DOUBLESHARP = "𝄪";
    const DOUBLEFLAT = "𝄫";

    global.SOLFEGENAMES1 = [
        "do",
        "do" + SHARP,
        "do" + DOUBLESHARP,
        "re" + DOUBLEFLAT,
        "re" + FLAT,
        "re",
        "re" + SHARP,
        "re" + DOUBLESHARP,
        "mi" + DOUBLEFLAT,
        "mi" + FLAT,
        "mi",
        "fa",
        "fa" + SHARP,
        "fa" + DOUBLESHARP,
        "sol" + DOUBLEFLAT,
        "sol" + FLAT,
        "sol",
        "sol" + SHARP,
        "sol" + DOUBLESHARP,
        "la",
        "la" + DOUBLEFLAT,
        "la" + FLAT,
        "la" + SHARP,
        "la" + DOUBLESHARP,
        "ti" + DOUBLEFLAT,
        "ti" + FLAT,
        "ti"
    ];
    global.FIXEDSOLFEGE1 = {
        "do𝄫": "B" + FLAT,
        "do♭": "C" + FLAT,
        "do": "C",
        "do♯": "C" + SHARP,
        "do𝄪": "D",
        "re𝄫": "C",
        "re♭": "D" + FLAT,
        "re": "D",
        "re♯": "D" + SHARP,
        "re𝄪": "E",
        "mi𝄫": "D",
        "mi♭": "E" + FLAT,
        "mi": "E",
        "mi♯": "E" + SHARP,
        "mi𝄪": "F" + SHARP,
        "fa𝄫": "E" + FLAT,
        "fa♭": "F" + FLAT,
        "fa": "F",
        "fa♯": "F" + SHARP,
        "fa𝄪": "G",
        "sol𝄫": "F",
        "sol♭": "G" + FLAT,
        "sol": "G",
        "sol♯": "G" + SHARP,
        "sol𝄪": "A",
        "la𝄫": "G",
        "la♭": "A" + FLAT,
        "la": "A",
        "la♯": "A" + SHARP,
        "la𝄪": "B",
        "ti𝄫": "A",
        "ti♭": "B" + FLAT,
        "ti": "B",
        "ti♯": "B" + SHARP,
        "ti𝄪": "C" + SHARP,
        "R": _("rest")
    };

    it("should return correct octave for a numeric argument", () => {
        expect(calcOctave(4, 5, null, "C")).toBe(5);
    });

    it("should treat a number passed as a string like the same number", () => {
        // NumberBlocks.calculateValueWithOctave forwards a block value to
        // calcOctave only when it is a string, so "5" is a real input here.
        expect(calcOctave(4, "5", null, "C")).toBe(calcOctave(4, 5, null, "C"));
        expect(calcOctave(4, "2", ["C"], "C")).toBe(2);
        expect(calcOctave(4, "7", ["C"], "C")).toBe(7);
    });

    it.each([0, "0"])("preserves explicit octave zero (%p)", octave => {
        expect(calcOctave(4, octave, ["A4"], "A")).toBe(0);
    });

    it("should floor and clamp other numeric arguments to the 1..9 octave range", () => {
        expect(calcOctave(4, -1, ["C"], "C")).toBe(1);
        expect(calcOctave(4, 0.5, ["C"], "C")).toBe(1);
        expect(calcOctave(4, 12, ["C"], "C")).toBe(9);
        expect(calcOctave(4, 3.7, ["C"], "C")).toBe(3);
        expect(calcOctave(4, "12", ["C"], "C")).toBe(9);
        expect(calcOctave(4, "3.7", ["C"], "C")).toBe(3);
    });

    it("should fall back to the computed octave for a non-numeric argument", () => {
        expect(calcOctave(4, "not a number", ["C"], "C")).toBe(
            calcOctave(4, "current", ["C"], "C")
        );
        expect(calcOctave(4, "", ["C"], "C")).toBe(calcOctave(4, "current", ["C"], "C"));
        expect(calcOctave(4, NaN, ["C"], "C")).toBe(calcOctave(4, "current", ["C"], "C"));
        expect(calcOctave(4, NaN, ["C"], "G")).toBe(3);
        expect(calcOctave(4, null, ["C"], "C")).toBe(calcOctave(4, "current", ["C"], "C"));
        expect(calcOctave(4, undefined, ["C"], "C")).toBe(calcOctave(4, "current", ["C"], "C"));
    });

    it("should return correct octave based on currentNote and lastNotePlayed", () => {
        expect(calcOctave(4, "next", ["C"], "C")).toBe(5);
        expect(calcOctave(4, "next", ["C"], "D")).toBe(5);
        expect(calcOctave(4, "previous", ["C"], "D")).toBe(3);
    });

    it("should correctly calculate octave based on half-steps between notes", () => {
        expect(calcOctave(4, "current", ["C"], "G")).toBe(3);
        expect(calcOctave(4, "next", ["C"], "B")).toBe(4);
        expect(calcOctave(4, "previous", ["C"], "A")).toBe(2);
    });

    it("should clamp 'next' at the top of the 1..9 octave range", () => {
        expect(calcOctave(9, "next", ["C"], "C")).toBe(9);
    });

    it("should be able to handle default case", () => {
        expect(calcOctave(4, "default", ["do"], "do")).toBe(4);
    });

    it("should correctly handle lastNotePlayed with multi-digit or negative octaves", () => {
        expect(calcOctave(4, "current", ["C10"], "G")).toBe(calcOctave(4, "current", ["C4"], "G"));
        expect(calcOctave(4, "current", ["A-1"], "G")).toBe(calcOctave(4, "current", ["A4"], "G"));
    });
});

describe("calcOctaveInterval", () => {
    it("should return correct octave value for argument 'next'", () => {
        expect(calcOctaveInterval("next")).toBe(1);
        expect(calcOctaveInterval(_("next"))).toBe(1);
    });

    it("should return correct octave value for argument 'previous'", () => {
        expect(calcOctaveInterval("previous")).toBe(-1);
        expect(calcOctaveInterval(_("previous"))).toBe(-1);
    });

    it("should return correct octave value for argument 'current'", () => {
        expect(calcOctaveInterval("current")).toBe(0);
        expect(calcOctaveInterval(_("current"))).toBe(0);
    });

    it("should return correct octave value for numeric arguments", () => {
        expect(calcOctaveInterval(1)).toBe(1);
        expect(calcOctaveInterval(0)).toBe(0);
        expect(calcOctaveInterval(-1)).toBe(-1);
        expect(calcOctaveInterval(2)).toBe(2);
        expect(calcOctaveInterval(-2)).toBe(-2);
    });

    it("should return default value of 0 for invalid or undefined arguments", () => {
        expect(calcOctaveInterval(undefined)).toBe(0);
        expect(calcOctaveInterval(null)).toBe(0);
        expect(calcOctaveInterval("invalid")).toBe(0);
    });
});

describe("isInt", () => {
    it("should return true for integer values", () => {
        expect(isInt(1)).toBe(true);
        expect(isInt(-10)).toBe(true);
        expect(isInt(123456)).toBe(true);
    });

    it("should return false for non-integer values", () => {
        expect(isInt(1.23)).toBe(false); // Decimal numbers
        expect(isInt(-0.56)).toBe(false); // Negative decimals
        expect(isInt("abc")).toBe(false); // Non-numeric string
    });

    it("should return false for NaN", () => {
        expect(isInt(NaN)).toBe(false); // NaN value
    });

    it("should return true for numeric strings", () => {
        expect(isInt("1")).toBe(true); // String containing an integer
        expect(isInt("-10")).toBe(true); // String containing a negative integer
        expect(isInt("3.5")).toBe(false); // String containing a decimal
    });

    it("should handle edge cases correctly", () => {
        expect(isInt("1e21")).toBe(true); // Scientific notation integer
        expect(isInt("1e-21")).toBe(false); // Scientific notation decimal
        expect(isInt("")).toBe(false); // Empty string
        expect(isInt("   ")).toBe(false); // Whitespace string
        expect(isInt("0x10")).toBe(true); // Hexadecimal string
        expect(isInt(null)).toBe(false); // Null
        expect(isInt(false)).toBe(false); // Boolean
        expect(isInt([])).toBe(false); // Empty array
    });
});

describe("convertFromSolfege", () => {
    const SHARP = "♯";
    const FLAT = "♭";
    global.FIXEDSOLFEGE1 = {
        "do𝄫": "B" + FLAT,
        "do♭": "C" + FLAT,
        "do": "C",
        "do♯": "C" + SHARP,
        "do𝄪": "D",
        "re𝄫": "C",
        "re♭": "D" + FLAT,
        "re": "D",
        "re♯": "D" + SHARP,
        "re𝄪": "E",
        "mi𝄫": "D",
        "mi♭": "E" + FLAT,
        "mi": "E",
        "mi♯": "E" + SHARP,
        "mi𝄪": "F" + SHARP,
        "fa𝄫": "E" + FLAT,
        "fa♭": "F" + FLAT,
        "fa": "F",
        "fa♯": "F" + SHARP,
        "fa𝄪": "G",
        "sol𝄫": "F",
        "sol♭": "G" + FLAT,
        "sol": "G",
        "sol♯": "G" + SHARP,
        "sol𝄪": "A",
        "la𝄫": "G",
        "la♭": "A" + FLAT,
        "la": "A",
        "la♯": "A" + SHARP,
        "la𝄪": "B",
        "ti𝄫": "A",
        "ti♭": "B" + FLAT,
        "ti": "B",
        "ti♯": "B" + SHARP,
        "ti𝄪": "C" + SHARP,
        "R": _("rest")
    };
    global.EQUIVALENTNATURALS = {
        "E♯": "F",
        "B♯": "C",
        "C♭": "B",
        "F♭": "E",
        "D𝄪": "E",
        "A𝄪": "B",
        "G𝄪": "A",
        "E𝄪": "F♯",
        "C𝄪": "D",
        "F𝄪": "G",
        "B𝄪": "C♯"
    };
    const testCases = [
        { input: "do𝄫", expected: "B" + FLAT },
        { input: "do♭", expected: "B" },
        { input: "do♯", expected: "C♯" },
        { input: "re♯", expected: "D♯" },
        { input: "E♯", expected: "F" },
        { input: "R", expected: _("rest") },
        { input: "do#", expected: "C" + SHARP },
        { input: "dob", expected: "B" }
    ];

    testCases.forEach(({ input, expected }) => {
        it(`should convert ${input} to ${expected}`, () => {
            expect(convertFromSolfege(input)).toBe(expected);
        });
    });

    it("should return the input if no conversion is available", () => {
        const nonSolfegeNote = "X";
        expect(convertFromSolfege(nonSolfegeNote)).toBe(nonSolfegeNote);
    });
});

describe("EQUIVALENTNATURALS extended mappings", () => {
    it("should map D𝄪 to E", () => {
        expect(global.EQUIVALENTNATURALS["D𝄪"]).toBe("E");
    });

    it("should map A𝄪 to B", () => {
        expect(global.EQUIVALENTNATURALS["A𝄪"]).toBe("B");
    });

    it("should map G𝄪 to A", () => {
        expect(global.EQUIVALENTNATURALS["G𝄪"]).toBe("A");
    });

    it("should map E♯ to F (original)", () => {
        expect(global.EQUIVALENTNATURALS["E♯"]).toBe("F");
    });

    it("should map B♯ to C (original)", () => {
        expect(global.EQUIVALENTNATURALS["B♯"]).toBe("C");
    });

    it("should map C♭ to B (original)", () => {
        expect(global.EQUIVALENTNATURALS["C♭"]).toBe("B");
    });

    it("should map F♭ to E (original)", () => {
        expect(global.EQUIVALENTNATURALS["F♭"]).toBe("E");
    });
});

describe("EQUIVALENTNATURALS double flats", () => {
    const DOUBLEFLAT = "𝄫";

    it("should spell C𝄫 and F𝄫 the way the solfege table spells them", () => {
        // FIXEDSOLFEGE1 already maps do𝄫 to B♭ and fa𝄫 to E♭, so the Western
        // spellings of the same two pitches must not land a semitone higher.
        expect(convertFromSolfege("C" + DOUBLEFLAT)).toBe("B" + FLAT);
        expect(convertFromSolfege("F" + DOUBLEFLAT)).toBe("E" + FLAT);
        expect(convertFromSolfege("C" + FLAT + FLAT)).toBe("B" + FLAT);
        expect(convertFromSolfege("F" + FLAT + FLAT)).toBe("E" + FLAT);
        expect(convertFromSolfege("C" + DOUBLEFLAT)).toBe(convertFromSolfege("do" + DOUBLEFLAT));
        expect(convertFromSolfege("F" + DOUBLEFLAT)).toBe(convertFromSolfege("fa" + DOUBLEFLAT));
    });

    it("should place every double flat a semitone below the matching single flat", () => {
        for (const letter of NOTENAMES) {
            const flat = _calculate_pitch_number(letter + FLAT, 4);
            expect(_calculate_pitch_number(letter + DOUBLEFLAT, 4)).toBe(flat - 1);
            expect(_calculate_pitch_number(letter + FLAT + FLAT, 4)).toBe(flat - 1);
        }
    });
});

describe("convertFactor", () => {
    const testCases = [
        { input: 0.0625, expected: "16" },
        { input: 0.125, expected: "8" },
        { input: 0.09375, expected: "16." },
        { input: 0.1875, expected: "8." },
        { input: 0.21875, expected: "8.." },
        { input: 0.25, expected: "4" },
        { input: 0.3125, expected: "4 16" },
        { input: 0.375, expected: "4." },
        { input: 0.4375, expected: "4.." },
        { input: 0.5, expected: "2" },
        { input: 0.5625, expected: "2 16" },
        { input: 0.625, expected: "2 8" },
        { input: 0.6875, expected: "2 8 16" },
        { input: 0.75, expected: "2." },
        { input: 0.8125, expected: "2 4 16" },
        { input: 0.875, expected: "2.." },
        { input: 0.9375, expected: "2 4 8 16" },
        { input: 1, expected: "1" }
    ];

    testCases.forEach(({ input, expected }) => {
        it(`should return "${expected}" for ${input}`, () => {
            expect(convertFactor(input)).toBe(expected);
        });
    });

    it("should return null for unknown factors", () => {
        expect(convertFactor(0)).toBeNull();
        expect(convertFactor(0.675)).toBeNull();
        expect(convertFactor("string")).toBeNull(); // Non-numeric input
    });
});

describe("scaleDegreeToPitchMapping", () => {
    it("maps scale degree to pitch with movable do", () => {
        const result = scaleDegreeToPitchMapping("C major", 1, true, null);
        expect(result).toBe("C");
    });

    it("maps pitch to scale degree with movable do", () => {
        const result = scaleDegreeToPitchMapping("C major", null, true, "C");
        expect(result).toEqual(["1", "♮", "8", "♮"]);
    });

    it("maps scale degree to pitch in a chosen mode", () => {
        const result = scaleDegreeToPitchMapping("D minior", 2, false, null);
        expect(result).toBe("E");
    });

    it("maps pitch to scale degree in a chosen mode", () => {
        const result = scaleDegreeToPitchMapping("D", null, false, "E");
        expect(result).toEqual(["2", "♮"]);
    });

    it("handles invalid pitch input gracefully", () => {
        const result = scaleDegreeToPitchMapping("C major", null, true, "Z");
        expect(result).toEqual([]);
    });

    it("handles undefined scale degree gracefully", () => {
        const result = scaleDegreeToPitchMapping("C major", 10, false, null);
        expect(result).toBeUndefined();
    });

    it("handles fallback to major scale for incomplete modes", () => {
        const result = scaleDegreeToPitchMapping("A minor", 5, false, null);
        expect(result).toBe("E");
    });

    it("handles edge cases for pitch alterations", () => {
        const result = scaleDegreeToPitchMapping("C major", null, false, "C#");
        expect(result).toEqual(["1", "8"]);
    });

    it("maps altered pitches to correct accidentals in flat and sharp keys", () => {
        expect(scaleDegreeToPitchMapping("F major", null, false, "B")).toEqual(["4", "♯"]);
        expect(scaleDegreeToPitchMapping("F major", null, false, "B" + DOUBLEFLAT)).toEqual([
            "4",
            "♭"
        ]);
        expect(scaleDegreeToPitchMapping("C minor", null, false, "B")).toEqual(["7", "♯"]);
        expect(scaleDegreeToPitchMapping("G major", null, false, "F" + DOUBLESHARP)).toEqual([
            "7",
            "♯"
        ]);
        expect(scaleDegreeToPitchMapping("G major", null, false, "F")).toEqual(["7", "♭"]);
        expect(scaleDegreeToPitchMapping("F major", null, false, "B♭")).toEqual(["4", "♮"]);
        expect(scaleDegreeToPitchMapping("G major", null, false, "F♯")).toEqual(["7", "♮"]);
        expect(scaleDegreeToPitchMapping("C major", null, false, "C" + DOUBLEFLAT)).toEqual([
            "1",
            DOUBLEFLAT,
            "8",
            DOUBLEFLAT
        ]);
        expect(scaleDegreeToPitchMapping("F♭ major", null, false, "B♯")).toEqual(["4"]);
        expect(scaleDegreeToPitchMapping("G major", null, false, "F" + DOUBLEFLAT)).toEqual(["7"]);
    });
});

describe("getPitchInfo", () => {
    let activity, tur;

    beforeEach(() => {
        activity = {
            errorMsg: jest.fn(),
            logo: {
                synth: {
                    _getFrequency: jest.fn(),
                    changeInTemperament: false
                }
            }
        };

        tur = {
            singer: {
                lastNotePlayed: null,
                inNoteBlock: {},
                notePitches: {},
                noteOctaves: {},
                keySignature: "C major",
                movable: false,
                pitchNumberOffset: 0
            }
        };
    });

    it("returns correct pitch for 'alphabet'", () => {
        expect(getPitchInfo(activity, "alphabet", "C4", tur)).toBe("C");
        // lowercase octave-free 'c' should default to octave 4, capitalize, and return "C" (#9430)
        expect(getPitchInfo(activity, "alphabet", "c", tur)).toBe("C");
    });

    it("should correctly parse string inputs", () => {
        expect(getPitchInfo("C#5")).toEqual({
            name: "C#",
            octave: 5,
            pitchNumber: 73
        });

        // High octave and textual variants
        expect(getPitchInfo("C10").pitchNumber).toBe(132);
        expect(getPitchInfo("Fx10").pitchNumber).toBe(139);
        expect(getPitchInfo("Cx4").pitchNumber).toBe(62);

        // Unicode double accidentals
        // F𝄪5 (F double-sharp) → same pitch as G5 = 79
        const infoDoubleSharp = getPitchInfo("F𝄪5");
        expect(infoDoubleSharp.pitchNumber).toBe(79);

        // Bb𝄫5 (B double-flat) → same pitch as A5 = 81
        const infoDoubleFlat = getPitchInfo("B𝄫5");
        expect(infoDoubleFlat.pitchNumber).toBe(81);
    });

    it("should correctly parse numeric inputs", () => {
        expect(getPitchInfo(60)).toEqual({
            name: "C",
            octave: 4,
            pitchNumber: 60
        });
    });

    it("should handle invalid inputs", () => {
        expect(getPitchInfo("InvalidNote")).toEqual({
            name: null,
            octave: null,
            pitchNumber: global.INVALIDPITCH
        });
    });

    it("should handle accidental offset accumulation edge cases", () => {
        // Gb-1
        expect(getPitchInfo("Gb-1").pitchNumber).toBe(6);
        // D𝄫-1
        expect(getPitchInfo("D𝄫-1").pitchNumber).toBe(0);
        // E##4
        expect(getPitchInfo("E##4").pitchNumber).toBe(66);
    });

    it("returns correct alphabet class", () => {
        expect(getPitchInfo(activity, "alphabet class", "C4", tur)).toBe("C");
        // D♯ is not in C major and neither is E♭, so it keeps its own letter.
        expect(getPitchInfo(activity, "letter class", "D#4", tur)).toBe("D");
    });

    it("returns correct solfege syllable (fixed do)", () => {
        tur.singer.movable = false;
        expect(getPitchInfo(activity, "solfege syllable", "C4", tur)).toBe("do");
    });

    it("returns correct solfege syllable (movable do)", () => {
        tur.singer.movable = true;
        tur.singer.keySignature = "G major";
        // In G major, G is Do.
        expect(getPitchInfo(activity, "solfege syllable", "G4", tur)).toBe("do");
    });

    it("returns correct pitch class", () => {
        const pClass = getPitchInfo(activity, "pitch class", "C4", tur);
        expect(typeof pClass).toBe("number");
    });

    it("returns correct scalar class", () => {
        const sClass = getPitchInfo(activity, "scalar class", "C4", tur);
        // Expect '1' for C in C Major
        expect(sClass).toBe("1");
    });

    it("returns correct scale degree", () => {
        const deg = getPitchInfo(activity, "scale degree", "C4", tur);
        expect(deg).toMatch(/^1/);
    });

    it("returns correct nth degree", () => {
        // C in C major is index 0
        expect(getPitchInfo(activity, "nth degree", "C4", tur)).toBe(0);
    });

    it("returns correct staff y", () => {
        const y = getPitchInfo(activity, "staff y", "C4", tur);
        // 0 * ... + 0 = 0
        expect(y).toBe(0);
    });

    it("returns pitch in hertz", () => {
        activity.logo.synth._getFrequency.mockReturnValue(261.63);
        const freq = getPitchInfo(activity, "pitch in hertz", "C4", tur);
        expect(freq).toBe(261.63);
    });

    it("returns color", () => {
        const color = getPitchInfo(activity, "pitch to color", "C4", tur);
        expect(typeof color).toBe("number");

        const turFlat = { singer: { keySignature: "F major", movable: false } };
        const flatColor = getPitchInfo(activity, "pitch to color", "Bb4", turFlat);
        expect(typeof flatColor).toBe("number");

        const unknownColor = getPitchInfo(activity, "pitch to color", "X4", tur);
        expect(unknownColor).toBe(0);
    });

    it("gives enharmonic spellings the same color", () => {
        const color = note => getPitchInfo(activity, "pitch to color", note, tur);
        expect(color("E♯4")).toBe(color("F4"));
        expect(color("F♭4")).toBe(color("E4"));
        expect(color("C♭4")).toBe(color("B3"));
        expect(color("B♯4")).toBe(color("C5"));
        expect(color("C♯4")).toBe(color("D♭4"));
        expect(color("A4")).toBeCloseTo(74.97);
    });

    it("handles errors during getPitchInfo smoothly", () => {
        // Mock _getFrequency to throw an error so the try/catch inside getPitchInfo is hit
        activity.logo.synth._getFrequency.mockImplementationOnce(() => {
            throw new Error("Mock error");
        });
        getPitchInfo(activity, "pitch in hertz", "C4", tur);
        // The error should be caught and logged (or at least not crash the test)
    });

    it("returns shade", () => {
        // octave * 12.5 -> 4 * 12.5 = 50
        const shade = getPitchInfo(activity, "pitch to shade", "C4", tur);
        expect(shade).toBe(50);
    });

    it("handles solfege class with accidental", () => {
        // C♯ keeps its spelling (D♭ is not in C major either), so its class is do.
        expect(getPitchInfo(activity, "solfege class", "C#4", tur)).toBe("do");
    });

    describe("solfege for every spelling (#9776)", () => {
        const solfege = (type, note, keySignature, movable) =>
            getPitchInfo(activity, type, note, { singer: { keySignature, movable } });

        it("gives fixed Do syllables for E♯ and F♭", () => {
            expect(solfege("solfege syllable", "E♯4", "C major", false)).toBe("mi♯");
            expect(solfege("solfege syllable", "F♭4", "C major", false)).toBe("fa♭");
            expect(solfege("solfege class", "E♯4", "C major", false)).toBe("mi");
            expect(solfege("solfege class", "F♭4", "C major", false)).toBe("fa");
        });

        it("keeps the fixed Do syllables the table already had", () => {
            expect(solfege("solfege syllable", "C♯4", "C major", false)).toBe("do♯");
            expect(solfege("solfege syllable", "C♭4", "C major", false)).toBe("do♭");
            expect(solfege("solfege syllable", "B♯4", "C major", false)).toBe("ti♯");
            expect(solfege("solfege syllable", "R", "C major", false)).toBe("rest");
        });

        it("gives the movable Do class of the key's own sharps and flats", () => {
            expect(solfege("solfege class", "F♯4", "D major", true)).toBe("mi");
            expect(solfege("solfege class", "C♯4", "D major", true)).toBe("ti");
            expect(solfege("solfege class", "B♭4", "F major", true)).toBe("fa");
        });

        it("gives movable Do syllables for notes outside the key", () => {
            expect(solfege("solfege syllable", "C♯4", "C major", true)).toBe("do♯");
            expect(solfege("solfege syllable", "C4", "D major", true)).toBe("ti♭");
            expect(solfege("solfege syllable", "G♯4", "D major", true)).toBe("fa♯");
            expect(solfege("solfege class", "C4", "D major", true)).toBe("ti");
        });

        it("drops a double accidental from the movable Do class", () => {
            // C♭ is two steps below the C♯ of C♯ major.
            expect(solfege("solfege syllable", "C♭4", "C♯ major", true)).toBe("do𝄫");
            expect(solfege("solfege class", "C♭4", "C♯ major", true)).toBe("do");
        });

        it("measures an outside note against the mode's own scale", () => {
            // F is mi in D minor, so F♯ is mi♯ rather than the major scale's mi.
            expect(solfege("solfege syllable", "F4", "D minor", true)).toBe("mi");
            expect(solfege("solfege syllable", "F♯4", "D minor", true)).toBe("mi♯");
        });

        it("gives a syllable past the seventh note of a longer scale", () => {
            // B is the eighth note of C algerian, so its index runs off the end of the names.
            expect(solfege("solfege syllable", "B4", "C algerian", true)).toBe("ti");
        });

        it("leaves notes inside the key as they were", () => {
            expect(solfege("solfege syllable", "D4", "D major", true)).toBe("do");
            expect(solfege("solfege syllable", "F♯4", "D major", true)).toBe("mi");
            expect(solfege("solfege syllable", "D4", "F major", true)).toBe("la");
        });

        it("still returns undefined for text that is not a note", () => {
            expect(solfege("solfege syllable", "xyz", "C major", false)).toBeUndefined();
            expect(solfege("solfege class", "xyz", "D major", true)).toBeUndefined();
        });

        it("gives a syllable for every spelling in every key and mode", () => {
            const notes = [];
            for (const letter of ["C", "D", "E", "F", "G", "A", "B"]) {
                notes.push(letter, letter + SHARP, letter + FLAT);
            }
            const keys = ["C", "C♯", "D", "E♭", "F♯", "A", "B♭", "C♭"];
            const syllables = "(do|re|mi|fa|sol|la|ti)";
            const pattern = {
                "solfege syllable": new RegExp(
                    `^${syllables}(${SHARP}|${FLAT}|${DOUBLESHARP}|${DOUBLEFLAT})?$`,
                    "u"
                ),
                "solfege class": new RegExp(`^${syllables}$`)
            };
            for (const mode of Object.keys(MUSICALMODES)) {
                for (const key of keys) {
                    const keySignature = key + " " + mode;
                    for (const note of notes) {
                        for (const movable of [false, true]) {
                            for (const type of Object.keys(pattern)) {
                                const result = solfege(type, note + "4", keySignature, movable);
                                expect([keySignature, note, movable, type, result]).toEqual([
                                    keySignature,
                                    note,
                                    movable,
                                    type,
                                    expect.stringMatching(pattern[type])
                                ]);
                            }
                        }
                    }
                }
            }
        });
    });

    it("returns pitch number", () => {
        const pNum = getPitchInfo(activity, "pitch number", "C4", tur);
        expect(typeof pNum).toBe("number");
    });

    it("keeps an off-scale spelling whose enharmonic is off the scale too", () => {
        // "Db" translates to "D♭". In C major neither D♭ nor C♯ is in the scale, so the
        // note keeps the spelling it was given rather than being swapped for C♯.
        expect(getPitchInfo(activity, "alphabet", "Db4", tur)).toBe("D♭");
    });

    it("respells an off-scale note only when its enharmonic is in the scale", () => {
        tur.singer.keySignature = "F major";
        // A♯ is B♭ in F major.
        expect(getPitchInfo(activity, "alphabet", "A#4", tur)).toBe("B♭");
        expect(getPitchInfo(activity, "scale degree", "A#4", tur)).toBe("4♮");
        // E♭ and F♯ have no enharmonic in F major; they used to come back as D♯ and G♭.
        expect(getPitchInfo(activity, "alphabet", "E♭4", tur)).toBe("E♭");
        expect(getPitchInfo(activity, "scale degree", "E♭4", tur)).toBe("7♭");
        expect(getPitchInfo(activity, "alphabet", "F♯4", tur)).toBe("F♯");
        expect(getPitchInfo(activity, "scale degree", "F♯4", tur)).toBe("1♯");
    });

    it("handles invalid type", () => {
        expect(getPitchInfo(activity, "unknown type", "C4", tur)).toBe("__INVALID_INPUT__");
    });
});

describe("NOTESFLAT", () => {
    it("should contain 12 chromatic notes", () => {
        expect(NOTESFLAT.length).toBe(12);
    });

    it("should start with C and end with B", () => {
        expect(NOTESFLAT[0]).toBe("C");
        expect(NOTESFLAT[11]).toBe("B");
    });

    it("should contain flats for black keys", () => {
        expect(NOTESFLAT[1]).toContain("♭");
        expect(NOTESFLAT[3]).toContain("♭");
        expect(NOTESFLAT[6]).toContain("♭");
    });

    it("should have correct positions for natural notes", () => {
        expect(NOTESFLAT[0]).toBe("C");
        expect(NOTESFLAT[2]).toBe("D");
        expect(NOTESFLAT[4]).toBe("E");
        expect(NOTESFLAT[5]).toBe("F");
        expect(NOTESFLAT[7]).toBe("G");
        expect(NOTESFLAT[9]).toBe("A");
    });

    it("should be an array of strings", () => {
        expect(Array.isArray(NOTESFLAT)).toBe(true);
        NOTESFLAT.forEach(note => expect(typeof note).toBe("string"));
    });
});

describe("NOTESSHARP", () => {
    it("should contain 12 chromatic notes", () => {
        expect(NOTESSHARP.length).toBe(12);
    });
    it("should start with C and end with B", () => {
        expect(NOTESSHARP[0]).toBe("C");
        expect(NOTESSHARP[11]).toBe("B");
    });

    it("should contain sharps for black keys", () => {
        expect(NOTESSHARP[1]).toContain("♯");
        expect(NOTESSHARP[3]).toContain("♯");
        expect(NOTESSHARP[6]).toContain("♯");
    });

    it("should have correct positions for natural notes", () => {
        expect(NOTESSHARP[0]).toBe("C");
        expect(NOTESSHARP[2]).toBe("D");
        expect(NOTESSHARP[4]).toBe("E");
        expect(NOTESSHARP[5]).toBe("F");
        expect(NOTESSHARP[7]).toBe("G");
        expect(NOTESSHARP[9]).toBe("A");
    });

    it("should have same natural notes as NOTESFLAT", () => {
        [0, 2, 4, 5, 7, 9, 11].forEach(i => {
            expect(NOTESSHARP[i]).toBe(NOTESFLAT[i]);
        });
    });

    it("should be an array of strings", () => {
        expect(Array.isArray(NOTESSHARP)).toBe(true);
        NOTESSHARP.forEach(note => expect(typeof note).toBe("string"));
    });
});

describe("MUSICALMODES", () => {
    it("should contain major mode with correct intervals", () => {
        expect(MUSICALMODES["major"]).toEqual([2, 2, 1, 2, 2, 2, 1]);
    });

    it("should contain minor mode with correct intervals", () => {
        expect(MUSICALMODES["minor"]).toEqual([2, 1, 2, 2, 1, 2, 2]);
    });

    it("should have chromatic mode with 12 semitones", () => {
        expect(MUSICALMODES["chromatic"]).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
        expect(MUSICALMODES["chromatic"].length).toBe(12);
    });

    it("should have pentatonic modes with 5 notes", () => {
        expect(MUSICALMODES["major pentatonic"].length).toBe(5);
        expect(MUSICALMODES["minor pentatonic"].length).toBe(5);
    });

    it("should have all mode intervals sum to 12 semitones", () => {
        const sum = arr => arr.reduce((a, b) => a + b, 0);
        expect(sum(MUSICALMODES["major"])).toBe(12);
        expect(sum(MUSICALMODES["minor"])).toBe(12);
        expect(sum(MUSICALMODES["dorian"])).toBe(12);
        expect(sum(MUSICALMODES["whole tone"])).toBe(12);
        expect(sum(MUSICALMODES["augmented"])).toBe(12);
        expect(sum(MUSICALMODES["prometheus"])).toBe(12);
    });

    it("should contain custom mode for user definitions", () => {
        expect(MUSICALMODES["custom"]).toBeDefined();
        expect(Array.isArray(MUSICALMODES["custom"])).toBe(true);
    });

    it("should have ionian equivalent to major", () => {
        expect(MUSICALMODES["ionian"]).toEqual(MUSICALMODES["major"]);
    });

    it("should have aeolian equivalent to minor", () => {
        expect(MUSICALMODES["aeolian"]).toEqual(MUSICALMODES["minor"]);
    });
});
describe("getStepSizeDown", () => {
    it("should return the correct step size for D in C major going down", () => {
        const result = getStepSizeDown("C major", "D", 0, "equal");
        expect(result).toBe(-2);
    });

    it("falls back to the mode step for an invalid temperament", () => {
        // An invalid (custom, ratio-less) temperament is treated as an equal
        // division, so the step follows the mode (D -> C = 2 semitones down).
        const result = getStepSizeDown("C major", "D", 0, "invalid");
        expect(result).toBe(-2);
    });
});

describe("getStepSizeUp", () => {
    it("should return the correct step size for C in C major going up", () => {
        const result = getStepSizeUp("C major", "C", 0, "equal");
        expect(result).toBe(2);
    });

    it("falls back to the mode step for an invalid temperament", () => {
        // An invalid (custom, ratio-less) temperament is treated as an equal
        // division, so the step follows the mode (C -> D = 2 semitones up).
        const result = getStepSizeUp("C major", "C", 0, "invalid");
        expect(result).toBe(2);
    });
});

describe("_calculate_pitch_number", () => {
    it("should return the correct pitch number for common notes", () => {
        expect(_calculate_pitch_number("C", 4)).toBe(60);
        expect(_calculate_pitch_number("A", 4)).toBe(69);
        expect(_calculate_pitch_number("C", 5)).toBe(72);
    });

    it("should maintain enharmonic consistency", () => {
        expect(_calculate_pitch_number("C#", 4)).toBe(61);
        expect(_calculate_pitch_number("Db", 4)).toBe(61);
    });

    it("should return INVALIDPITCH for invalid input", () => {
        expect(_calculate_pitch_number("Invalid", 4)).toBe(global.INVALIDPITCH);
        expect(_calculate_pitch_number(null, 4)).toBe(global.INVALIDPITCH);
    });
});

describe("NOTESTEP", () => {
    it("should map all seven natural notes to their correct step values", () => {
        expect(NOTESTEP).toEqual({
            C: 1,
            D: 3,
            E: 5,
            F: 6,
            G: 8,
            A: 10,
            B: 12
        });
    });
});

describe("ACCIDENTALNAMES", () => {
    it("should contain all five accidental names with correct symbols", () => {
        expect(ACCIDENTALNAMES).toEqual([
            "double sharp \ud834\udd2a",
            "sharp \u266f",
            "natural \u266e",
            "flat \u266d",
            "double flat \ud834\udd2b"
        ]);
    });
});

describe("modeMapper branch coverage", () => {
    const cases = [
        ["C", "ionian", ["c", "major"]],
        ["C", "dorian", ["b" + FLAT, "major"]],
        ["F", "dorian", ["c", "minor"]],
        ["D" + FLAT, "dorian", ["e" + FLAT, "minor"]],
        ["C", "phrygian", ["a" + FLAT, "major"]],
        ["G", "phrygian", ["c", "minor"]],
        ["D" + FLAT, "phrygian", ["g" + FLAT, "minor"]],
        ["C", "lydian", ["g", "major"]],
        ["G" + SHARP, "lydian", ["c", "minor"]],
        ["B" + FLAT, "lydian", ["d", "minor"]],
        ["C", "mixolydian", ["f", "major"]],
        ["A" + SHARP, "mixolydian", ["c", "minor"]],
        ["B" + FLAT, "mixolydian", ["c", "minor"]],
        ["C", "locrian", ["d" + FLAT, "major"]],
        ["D", "locrian", ["c", "minor"]],
        ["E" + FLAT, "locrian", ["d" + FLAT, "minor"]],
        ["A", "aeolian", ["a", "minor"]],
        ["A", "natural minor", ["a", "minor"]],
        ["E", "major", ["e", "major"]]
    ];

    cases.forEach(([key, mode, expected]) => {
        it(`maps ${key} ${mode}`, () => {
            expect(modeMapper(key, mode)).toEqual(expected);
        });
    });
});

describe("getScaleAndHalfSteps extended modes", () => {
    it("builds solfege slots for chromatic modes with duplicate syllables sharpened", () => {
        const [scale, solfege, key, mode] = getScaleAndHalfSteps("C chromatic");

        expect(scale).toBe(NOTESFLAT);
        expect(key).toBe("C");
        expect(mode).toBe("chromatic");
        expect(solfege).toEqual([
            "do",
            "do" + SHARP,
            "re",
            "re" + SHARP,
            "mi",
            "fa",
            "fa" + SHARP,
            "sol",
            "sol" + SHARP,
            "la",
            "la" + SHARP,
            "ti"
        ]);
    });

    it("chooses non-duplicated solfege for pentatonic modes", () => {
        const [scale, solfege, key, mode] = getScaleAndHalfSteps("G major pentatonic");

        expect(scale).toBe(NOTESFLAT);
        expect(key).toBe("G");
        expect(mode).toBe("major pentatonic");
        expect(solfege.filter(Boolean)).toEqual(["do", "re", "mi", "sol", "la"]);
    });

    it("uses the flat pitch collection for flat keys", () => {
        const [scale, , key] = getScaleAndHalfSteps("B" + FLAT + " major");

        expect(scale).toBe(NOTESFLAT);
        expect(key).toBe("B" + FLAT);
    });
});

describe("getNote: a 12-step custom temperament is spelled as in 12 EDO", () => {
    // What the Temperament widget stores for a custom just intonation: the
    // black keys under flats (C D♭ D E♭ E F G♭ G A♭ A B♭ B).
    const ratios = [
        1,
        16 / 15,
        9 / 8,
        6 / 5,
        5 / 4,
        4 / 3,
        45 / 32,
        3 / 2,
        8 / 5,
        5 / 3,
        9 / 5,
        15 / 8
    ];

    beforeAll(() => {
        const entry = { pitchNumber: 12, octaveRatio: 2 };
        ratios.forEach((ratio, i) => {
            const pitch = frequencyToPitch(261.6255653005986 * ratio);
            entry[i] = [ratio, pitch[0], pitch[1]];
        });
        addTemperamentToDictionary("custom just", entry);
    });

    afterAll(() => {
        delete TEMPERAMENT["custom just"];
    });

    it("writes F♯ a step above E in G major, as 12 EDO does", () => {
        expect(getNote("E", 4, 2, "G major", false, null, null, "custom just")).toEqual([
            "F♯",
            4,
            0
        ]);
    });

    it.each(["C major", "G major", "F major", "E♭ major"])(
        "names every transposition in %s like 12 EDO",
        key => {
            for (const start of ["C", "E", "A"]) {
                for (let t = -12; t <= 12; t++) {
                    const custom = getNote(start, 4, t, key, false, null, null, "custom just");
                    const equal = getNote(start, 4, t, key, false, null, null, "equal");
                    expect(custom.slice(0, 2)).toEqual(equal.slice(0, 2));
                }
            }
        }
    );
});

describe("getNote: movable Do outside 12 EDO", () => {
    const movable = (syllable, key, temperament) =>
        getNote(syllable, 4, 0, key, true, null, () => {}, temperament)[0];

    it("plays the degree of the key's own scale, not its flat enharmonic", () => {
        // ti in G major came out G♭, a different pitch from F♯ in 19 EDO.
        expect(movable("ti", "G major", "equal19")).toBe("F♯");
        expect(movable("mi", "D major", "equal19")).toBe("F♯");
        expect(movable("ti", "D major", "equal19")).toBe("C♯");
        expect(movable("ti", "G major", "1/3 comma meantone")).toBe("F♯");
    });

    it("agrees with the scale Scalar Step walks in every EDO", () => {
        const syllables = ["do", "re", "mi", "fa", "sol", "la", "ti"];
        for (const [temperament, edo] of [
            ["equal19", 19],
            ["equal31", 31],
            ["1/4 comma meantone", 21]
        ]) {
            for (const key of [
                "G major",
                "D major",
                "E♭ major",
                "A major",
                "B♯ major",
                "F♭ major"
            ]) {
                expect(syllables.map(s => movable(s, key, temperament))).toEqual(
                    buildScale(key, edo)[0].slice(0, 7)
                );
            }
        }
    });

    it("plays F♭ major's degrees in 19 EDO, where F♭ is E♯ and not E", () => {
        // 19 EDO has no double flats, so F♭ major is spelled E♯ G♭ A♭ A♯ B♯ D♭ E♭.
        expect(movable("do", "F♭ major", "equal19")).toBe("E♯");
        expect(movable("mi", "F♭ major", "equal19")).toBe("A♭");
        expect(movable("ti", "F♭ major", "equal19")).toBe("E♭");
    });

    const movableNote = (syllable, key, temperament) =>
        getNote(syllable, 4, 0, key, true, null, () => {}, temperament).slice(0, 2);

    it("puts each degree in the octave its letter is in", () => {
        // 5 EDO has five pitches for seven syllables: fa lands on mi and ti on
        // la, so the scale closes on do. It used to carry on into the next
        // octave, which put sol on A and la and ti above the octave entirely.
        expect(movableNote("do", "C major", "equal5")).toEqual(["C", 4]);
        expect(movableNote("fa", "C major", "equal5")).toEqual(["E", 4]);
        expect(movableNote("sol", "C major", "equal5")).toEqual(["G", 4]);
        expect(movableNote("la", "C major", "equal5")).toEqual(["A", 4]);
        expect(movableNote("ti", "C major", "equal5")).toEqual(["A", 4]);
        // C♭ and B♯ are written in the octave of their letter, across the C.
        expect(movableNote("do", "C♭ major", "equal31")).toEqual(["C♭", 4]);
        expect(movableNote("re", "C♭ major", "equal31")).toEqual(["D♭", 4]);
        expect(movableNote("do", "B♯ major", "equal19")).toEqual(["B♯", 3]);
        expect(movableNote("re", "B♯ major", "equal19")).toEqual(["D♭", 4]);
        expect(movableNote("ti", "G major", "equal19")).toEqual(["F♯", 4]);
    });

    it("moves the key's own degree by the syllable's accidental", () => {
        // ti in G major is F♯, so ti♯ is F𝄪, which 19 EDO plays as G♭: one step
        // above ti, as in 12 EDO, not the G two steps above it.
        expect(movableNote("ti♯", "G major", "equal19")).toEqual(["G♭", 4]);
        expect(movableNote("ti♯", "D major", "equal19")).toEqual(["D♭", 5]);
        expect(movableNote("la♭", "B major", "equal19")).toEqual(["G", 4]);
        expect(movableNote("do♯", "B major", "equal19")).toEqual(["B♯", 3]);
        // 31 EDO has double flats, spelled ♭♭.
        expect(movableNote("la♭", "C♭ major", "equal31")).toEqual(["A♭♭", 4]);
        expect(movableNote("mi♯", "A minor", "equal31")).toEqual(["E♯", 4]);
    });

    it("keeps the old lookup where the scale isn't seven notes, and rests on a bad syllable", () => {
        // A pentatonic scale has no degree for every syllable, so the 12-EDO list is used.
        expect(movableNote("mi", "C major pentatonic", "equal19")).toEqual(["E", 4]);
        expect(movableNote("sol", "C major pentatonic", "equal19")).toEqual(["G", 4]);
        const errorMsg = jest.fn();
        expect(getNote("zz", 4, 0, "G major", true, null, errorMsg, "equal19")).toEqual([
            "R",
            "",
            0
        ]);
        expect(errorMsg).toHaveBeenCalled();
    });

    it("leaves 12 EDO alone", () => {
        expect(movable("ti", "G major", "equal")).toBe("F♯");
        expect(movable("mi", "E♭ major", "equal")).toBe("G");
    });
});

describe("getNote additional paths", () => {
    it("parses matrix-style note labels with embedded octave markup", () => {
        expect(getNote("mi<sub>5</sub>", 4, 0, "C major", false)).toEqual(["E", 5, 0]);
    });

    it("treats numeric string notes as pitch classes with accidental suffixes", () => {
        expect(getNote("1#", 4, 0, "C major", false)).toEqual(["D", 4, 0]);
        expect(getNote("1b", 4, 0, "C major", false)).toEqual(["C", 4, 0]);
    });
    it("normalizes negative pitch numbers across octave boundaries", () => {
        expect(getNote(-1, 4, 0, "C major", false)).toEqual(["B", 3, 0]);
        expect(getNote(-12, 4, 0, "C major", false)).toEqual(["C", 3, 0]);
        expect(getNote(-13, 4, 0, "C major", false)).toEqual(["B", 2, 0]);

        expect(getNote("-1", 4, 0, "C major", false)).toEqual(["B", 3, 0]);

        expect(getNote(-1, 4, 0, "G major", true)).toEqual(["F♯", 4, 0]);
        expect(getNote(-8, 4, 0, "G major", true)).toEqual(["B", 3, 0]);

        expect(getNote(-1, 4, 0, "C major", false, undefined, undefined, "equal19")).toEqual([
            "B♯",
            3,
            0
        ]);
    });
    it("normalizes positive pitch numbers across octave boundaries", () => {
        expect(getNote(1, 4, 0, "C major", false)).toEqual(["D♭", 4, 0]);
        expect(getNote(6, 4, 0, "C major", false)).toEqual(["G♭", 4, 0]);
        expect(getNote(11, 4, 0, "C major", false)).toEqual(["B", 4, 0]);
        expect(getNote(12, 4, 0, "C major", false)).toEqual(["C", 5, 0]);
        expect(getNote(13, 4, 0, "C major", false)).toEqual(["D♭", 5, 0]);
        expect(getNote(24, 4, 0, "C major", false)).toEqual(["C", 6, 0]);
        expect(getNote(25, 4, 0, "C major", false)).toEqual(["D♭", 6, 0]);

        expect(getNote("13", 4, 0, "C major", false)).toEqual(["D♭", 5, 0]);

        expect(getNote(5, 4, 0, "G major", true)).toEqual(["C", 5, 0]);
        expect(getNote(13, 4, 0, "G major", true)).toEqual(["G♯", 5, 0]);

        expect(getNote(19, 4, 0, "C major", false, undefined, undefined, "equal19")).toEqual([
            "C",
            5,
            0
        ]);
        expect(getNote(20, 4, 0, "C major", false, undefined, undefined, "equal19")).toEqual([
            "C♯",
            5,
            0
        ]);
    });
    it("returns rests before attempting pitch conversion", () => {
        expect(getNote("rest", 4, 7, "C major", false)).toEqual(["R", "", 0]);
        expect(getNote("r", 4, 7, "C major", false)).toEqual(["R", "", 0]);
    });

    it("keeps fractional transposition as cents", () => {
        expect(getNote("C", 4, 1.5, "C major", false)).toEqual(["C" + SHARP, 4, 50]);
        expect(getNote("C", 4, -1.25, "C major", false)).toEqual(["B", 3, -25]);
    });

    it("clamps octave output to the supported range", () => {
        expect(getNote("C", 0, 0, "C major", false)).toEqual(["C", 0, 0]);
        expect(getNote("C", -1, 0, "C major", false)).toEqual(["C", 0, 0]);
        expect(getNote("C", 11, 0, "C major", false)).toEqual(["C", 10, 0]);
        expect(getNote("C", NaN, 0, "C major", false)[1]).toBeNaN();
    });

    it("transposes down into octave 0 instead of jumping back up to octave 1", () => {
        const down = (note, octave, steps) =>
            getNote(note, octave, steps, "C major", false).slice(0, 2);
        expect(down("C", 1, -2)).toEqual(["A♯", 0]);
        expect(down("D", 1, -2)).toEqual(["C", 1]);
        expect(down("C", 2, -2)).toEqual(["A♯", 1]);
        expect(down("C", 1, -12)).toEqual(["C", 0]);
    });

    it("reports invalid solfege through the supplied error callback", () => {
        const errorMsg = jest.fn();

        expect(getNote("zz", 4, 0, "C major", false, undefined, errorMsg)).toEqual(["R", "", 0]);
        expect(errorMsg).toHaveBeenCalledWith(global.INVALIDPITCH, null);
    });

    it("maps movable solfege across modal rotations", () => {
        ["D dorian", "E phrygian", "F lydian", "G mixolydian", "A minor", "B locrian"].forEach(
            keySignature => {
                const note = getNote("do", 4, 0, keySignature, true);
                expect(note[0]).not.toBe("R");
                expect(note[2]).toBe(0);
            }
        );
    });

    it("resolves solfege notes in non-12 EDO temperaments", () => {
        expect(getNote("do", 4, 0, "C major", false, undefined, undefined, "equal19")).toEqual([
            "C",
            4,
            0
        ]);
        expect(getNote("re", 4, 0, "C major", false, undefined, undefined, "equal19")).toEqual([
            "D",
            4,
            0
        ]);
        expect(getNote("mi", 4, 0, "C major", false, undefined, undefined, "equal19")).toEqual([
            "E",
            4,
            0
        ]);
        expect(getNote("sol", 4, 0, "C major", false, undefined, undefined, "equal19")).toEqual([
            "G",
            4,
            0
        ]);
    });

    it("resolves solfege with accidentals in non-12 EDO temperaments", () => {
        expect(
            getNote("do" + SHARP, 4, 0, "C major", false, undefined, undefined, "equal19")
        ).toEqual(["C" + SHARP, 4, 0]);
        expect(
            getNote("re" + FLAT, 4, 0, "C major", false, undefined, undefined, "equal19")
        ).toEqual(["D" + FLAT, 4, 0]);
    });

    it("resolves movable solfege in non-12 EDO temperaments", () => {
        expect(getNote("do", 4, 0, "D major", true, undefined, undefined, "equal19")).toEqual([
            "D",
            4,
            0
        ]);
        expect(getNote("re", 4, 0, "D major", true, undefined, undefined, "equal19")).toEqual([
            "E",
            4,
            0
        ]);
    });

    it("reports invalid solfege in non-12 EDO temperaments through the error callback", () => {
        const errorMsg = jest.fn();

        expect(getNote("zz", 4, 0, "C major", false, undefined, errorMsg, "equal19")).toEqual([
            "R",
            "",
            0
        ]);
        expect(errorMsg).toHaveBeenCalledWith(global.INVALIDPITCH, null);
    });

    it("resolves C♭ and F♭ in non-12 EDO to the pitch the EDO gives them", () => {
        // In 19-EDO, C♭ tonic maps to B♯ (with octave - 1) and F♭ tonic maps to E♯
        expect(getNote("C♭", 4, 0, "C♭ major", false, undefined, undefined, "equal19")).toEqual([
            "B♯",
            3,
            0
        ]);
        expect(getNote("F♭", 4, 0, "F♭ major", false, undefined, undefined, "equal19")).toEqual([
            "E♯",
            4,
            0
        ]);

        // In any other key they are the same pitches too: 19-EDO F♭ is E♯ and C♭ is B♯,
        // a step from E and B (they used to fall back to 12-EDO B and E).
        expect(getNote("C♭", 4, 0, "G major", false, undefined, undefined, "equal19")).toEqual([
            "B♯",
            3,
            0
        ]);
        expect(getNote("F♭", 4, 0, "G major", false, undefined, undefined, "equal19")).toEqual([
            "E♯",
            4,
            0
        ]);

        // In 31-EDO, C♭ and F♭ are native EDO note names and resolve directly
        expect(getNote("C♭", 4, 0, "C♭ major", false, undefined, undefined, "equal31")).toEqual([
            "C♭",
            4,
            0
        ]);
        expect(getNote("F♭", 4, 0, "F♭ major", false, undefined, undefined, "equal31")).toEqual([
            "F♭",
            4,
            0
        ]);
    });

    it("uses key preference and direction to choose enharmonic spelling", () => {
        expect(getNote("B#", 4, 0, "C major", false)).toEqual(["C", 5, 0]);
        expect(getNote("B#", 4, 0, "G major", false, 1)).toEqual(["C", 5, 0]);
        expect(getNote("C" + FLAT, 4, 0, "F major", false, -1)).toEqual(["B", 3, 0]);
    });

    it("falls back to equal temperament when a custom temperament cannot resolve a note", () => {
        expect(getNote("C", 4, 0, "C major", false, undefined, undefined, "custom")).toEqual([
            "C",
            4,
            0
        ]);
    });

    it("resolves custom temperament notes with microtonal prefixes and cents", () => {
        TEMPERAMENT["custom"] = {
            pitchNumber: 12,
            0: [1, "vvC", 4],
            1: [1.88, "^B", 4]
        };
        try {
            expect(
                getNote("vvC(+0¢)", 4, 0, "C major", false, undefined, undefined, "custom")
            ).toEqual(["vvC", 4, 0]);
            expect(
                getNote("^B(+0¢)", 4, 0, "C major", false, undefined, undefined, "custom")
            ).toEqual(["^B", 4, 0]);
            expect(getNote("vvC", 4, 0, "C major", false, undefined, undefined, "custom")).toEqual([
                "vvC",
                4,
                0
            ]);
        } finally {
            delete TEMPERAMENT["custom"];
        }
    });

    it("moves the octave with a transposition across C in a custom temperament", () => {
        // Just intonation from A4, named as the Temperament widget names an
        // import: each step after the tuning passes C is in octave 5.
        const ratios = [
            1,
            16 / 15,
            9 / 8,
            6 / 5,
            5 / 4,
            4 / 3,
            45 / 32,
            3 / 2,
            8 / 5,
            5 / 3,
            9 / 5,
            15 / 8
        ];
        const names = ["A", "B♭", "B", "C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭"];
        const entry = { pitchNumber: 12, octaveRatio: 2 };
        ratios.forEach((ratio, i) => {
            entry["" + i] = [ratio, names[i], i < 3 ? 4 : 5];
        });
        TEMPERAMENT["justFromA"] = entry;
        // Name and octave only: a downward transposition reports -0 cents.
        const transpose = (note, octave, steps) =>
            getNote(note, octave, steps, "C major", false, undefined, undefined, "justFromA").slice(
                0,
                2
            );
        try {
            expect(transpose("A", 4, 3)).toEqual(["C", 5]);
            expect(transpose("B", 4, 3)).toEqual(["D", 5]);
            expect(transpose("D", 5, 3)).toEqual(["F", 5]);
            expect(transpose("A♭", 5, 1)).toEqual(["A", 5]);
            expect(transpose("C", 5, -1)).toEqual(["B", 4]);
            expect(transpose("A", 4, -2)).toEqual(["G", 4]);
            // No transposition leaves the octave alone.
            expect(transpose("C", 5, 0)).toEqual(["C", 5]);
        } finally {
            delete TEMPERAMENT["justFromA"];
        }
    });

    it("preserves accidentals for non-predefined temperament systems", () => {
        addTemperamentToDictionary("nonstrict", {
            pitchNumber: 12,
            interval: TEMPERAMENT.equal.interval
        });

        expect(getNote("do#", 4, 0, "C major", false, undefined, undefined, "nonstrict")).toEqual([
            "C" + SHARP,
            4,
            0
        ]);
        expect(getNote("C", 4, 2, "C major", false, undefined, undefined, "nonstrict")).toEqual([
            "D",
            4,
            0
        ]);
    });
});

describe("scaleDegreeToPitchMapping extended modes", () => {
    it("maps chromatic degrees through a seven-degree preference scale", () => {
        expect(scaleDegreeToPitchMapping("C chromatic", 2, false, null)).toBe("D");
        expect(scaleDegreeToPitchMapping("C chromatic", null, false, "F" + SHARP)).toEqual([
            "4",
            SHARP
        ]);
    });

    it("maps pentatonic degrees through the fallback major scale", () => {
        expect(scaleDegreeToPitchMapping("C major pentatonic", 4, false, null)).toBe("F");
        expect(scaleDegreeToPitchMapping("C major pentatonic", null, false, "B" + FLAT)).toEqual([
            "7",
            FLAT
        ]);
    });

    it("keeps degrees aligned when a tritone is skipped (minor blues)", () => {
        // C minor blues: C E♭ F G♭ G B♭; G♭ is a passing tone, not degree 5
        expect(
            [1, 2, 3, 4, 5, 6, 7].map(d =>
                scaleDegreeToPitchMapping("C minor blues", d, false, null)
            )
        ).toEqual(["C", "D", "E" + FLAT, "F", "G", "A", "B" + FLAT]);
    });

    it("maps each degree to its own note when two notes share a degree", () => {
        // Fibonacci C D♭ D E G: D♭ and D both fall on degree 2
        expect(
            [1, 2, 3, 4, 5, 6, 7].map(d => scaleDegreeToPitchMapping("C fibonacci", d, false, null))
        ).toEqual(["C", "D" + FLAT, "E", "F", "G", "A", "B"]);
        // Major blues C D E♭ E G A: E♭ and E both fall on degree 3
        expect(
            [1, 2, 3, 4, 5, 6, 7].map(d =>
                scaleDegreeToPitchMapping("C major blues", d, false, null)
            )
        ).toEqual(["C", "D", "E" + FLAT, "F", "G", "A", "B"]);
    });

    it("counts skipped degrees in the In mode (Sakura, #2050)", () => {
        // E In: E F A B C, so A and B are degrees 4 and 5
        expect(scaleDegreeToPitchMapping("E in", 4, false, null)).toBe("A");
        expect(scaleDegreeToPitchMapping("E in", 5, false, null)).toBe("B");
    });
});

describe("getSolfege movable do matches getNote", () => {
    it("matches the solfege that getNote resolves in E In", () => {
        const notes = ["E", "F", "A", "B", "C"];
        expect(notes.map(n => getSolfege(n, "E in", true, "equal"))).toEqual([
            "do",
            "re",
            "fa",
            "sol",
            "la"
        ]);
    });

    it("uses la as the tonic in aeolian, as getNote does (#2050)", () => {
        const notes = ["A", "B", "C", "D", "E", "F", "G"];
        expect(notes.map(n => getSolfege(n, "A aeolian", true, "equal"))).toEqual([
            "la",
            "ti",
            "do",
            "re",
            "mi",
            "fa",
            "sol"
        ]);
    });

    it("round-trips every note of the rotated church modes through getNote", () => {
        const modes = ["dorian", "phrygian", "lydian", "mixolydian", "aeolian", "locrian"];
        for (const mode of modes) {
            for (const key of ["C", "E", "G", "B" + FLAT]) {
                const keySignature = key + " " + mode;
                const scale = buildScale(keySignature)[0].slice(0, -1);
                for (const note of scale) {
                    const solfege = getSolfege(note, keySignature, true, "equal");
                    const [back] = getNote(solfege, 4, 0, keySignature, true, null, jest.fn());
                    expect(pitchToNumber(back, 4, keySignature) % 12).toBe(
                        pitchToNumber(note, 4, keySignature) % 12
                    );
                }
            }
        }
    });

    it("round-trips every pentatonic scale note through getNote", () => {
        for (const keySignature of ["C major pentatonic", "A minor pentatonic", "D hirajoshi"]) {
            const scale = buildScale(keySignature)[0].slice(0, -1);
            for (const note of scale) {
                const solfege = getSolfege(note, keySignature, true, "equal");
                const [back] = getNote(solfege, 4, 0, keySignature, true, null, jest.fn());
                expect(pitchToNumber(back, 4, keySignature) % 12).toBe(
                    pitchToNumber(note, 4, keySignature) % 12
                );
            }
        }
    });
});

describe("getNoteFromInterval edge intervals", () => {
    const cases = [
        ["C4", "diminished 2", ["D" + DOUBLEFLAT, 4]],
        ["C4", "down 4", ["F" + FLAT, 4]],
        ["C4", "down-diminished 5", ["G" + DOUBLEFLAT, 4]],
        ["C4", "up 4", ["F" + SHARP, 4]],
        ["C4", "up-augmented 4", ["F" + SHARP, 4]],
        ["C4", "augmented 1", ["C" + SHARP, 4]],
        ["C4", "augmented 8", ["C" + SHARP, 5]],
        ["C4", "up-major 3", ["E" + SHARP, 4]],
        ["C4", "down-minor 3", ["E" + DOUBLEFLAT, 4]],
        ["C4", "mid 3", ["E" + FLAT, 4]],
        ["C4", "chromatic semitone", ["C" + SHARP, 4]],
        ["C4", "whole tone", ["D", 4]],
        ["C4", "diminished octave", ["C" + FLAT, 5]],
        ["C4", "octave", ["C", 5]]
    ];

    cases.forEach(([pitch, interval, expected]) => {
        it(`finds ${interval} from ${pitch}`, () => {
            expect(getNoteFromInterval(pitch, interval)).toEqual(expected);
        });
    });

    it("spells a diminished 2nd on the next letter at the same pitch", () => {
        const cases = [
            ["C4", ["D" + DOUBLEFLAT, 4]],
            ["E4", ["F" + FLAT, 4]],
            ["B4", ["C" + FLAT, 5]],
            ["F" + SHARP + "4", ["G" + FLAT, 4]],
            ["E" + FLAT + "4", ["F" + DOUBLEFLAT, 4]],
            ["E" + DOUBLESHARP + "4", ["F" + SHARP, 4]],
            ["B" + SHARP + "4", ["C", 5]],
            ["A" + DOUBLESHARP + "4", ["B", 4]]
        ];
        for (const [root, expected] of cases) {
            const result = getNoteFromInterval(root, "diminished 2");
            expect(result).toEqual(expected);
            const [rootNote, rootOctave] = [root.slice(0, -1), Number(root.slice(-1))];
            expect(pitchToNumber(result[0], result[1], "C major")).toBe(
                pitchToNumber(rootNote, rootOctave, "C major")
            );
        }
    });

    it("spells a diminished 2nd the same way in 19 and 31 EDO", () => {
        for (const temperament of ["equal19", "equal31"]) {
            expect(getNoteFromInterval("C4", "diminished 2", temperament)).toEqual([
                "D" + DOUBLEFLAT,
                4
            ]);
        }
    });

    it("spells a diminished 2nd from a flatted root with a triple flat", () => {
        expect(getNoteFromInterval("C" + FLAT + "4", "diminished 2")).toEqual([
            "D" + DOUBLEFLAT + FLAT,
            4
        ]);
    });

    it("normalizes repeated and equivalent accidentals for diminished 2nds", () => {
        expect(getNoteFromInterval("E" + SHARP + SHARP + "4", "diminished 2")).toEqual([
            "F" + SHARP,
            4
        ]);
        expect(getNoteFromInterval("E##4", "diminished 2")).toEqual(["F" + SHARP, 4]);
        expect(getNoteFromInterval("Ex4", "diminished 2")).toEqual(["F" + SHARP, 4]);
        expect(getNoteFromInterval("E" + FLAT + FLAT + "4", "diminished 2")).toEqual([
            "F" + DOUBLEFLAT + FLAT,
            4
        ]);
        expect(getNoteFromInterval("C" + DOUBLEFLAT + FLAT + "4", "diminished 2")).toEqual([
            "D" + DOUBLEFLAT + FLAT + FLAT + FLAT,
            4
        ]);
    });

    it("handles B-to-C octave transitions at high and negative octave boundaries", () => {
        const highResult = getNoteFromInterval("B10", "diminished 2");
        expect(highResult).toEqual(["C" + FLAT, 11]);
        expect(pitchToNumber(highResult[0], highResult[1], "C major")).toBe(
            pitchToNumber("B", 10, "C major")
        );

        const lowResult = getNoteFromInterval("B-1", "diminished 2");
        expect(lowResult).toEqual(["C" + FLAT, 0]);
        expect(pitchToNumber(lowResult[0], lowResult[1], "C major")).toBe(
            pitchToNumber("B", -1, "C major")
        );

        expect(getNoteFromInterval("C10", "diminished 2")).toEqual(["D" + DOUBLEFLAT, 10]);
    });

    it.each(Object.keys(INTERVALVALUES))("spells %s from any root", interval => {
        for (const root of ["C4", "E" + FLAT + "4", "F" + SHARP + "4", "B4"]) {
            const [note, octave] = getNoteFromInterval(root, interval);
            expect(typeof note).toBe("string");
            expect(Number.isInteger(octave)).toBe(true);
        }
    });
});

describe("numberToPitch additional temperament paths", () => {
    it("handles negative equal-temperament pitch numbers", () => {
        expect(numberToPitch(-1)).toEqual(["A" + FLAT, 0]);
        expect(numberToPitch(-12)).toEqual(["A", -1]);
    });

    it("reports and falls back when a custom temperament is missing", () => {
        const activity = { errorMsg: jest.fn() };

        expect(numberToPitch(0, "missing temperament", "C4", 0, activity)).toEqual(["C", 4]);
        expect(activity.errorMsg).toHaveBeenCalled();
    });

    it("fills missing custom temperament pitch entries from equal intervals", () => {
        addTemperamentToDictionary("partial", {
            pitchNumber: 12,
            interval: TEMPERAMENT.equal.interval
        });

        expect(numberToPitch(2, "partial", "C4", 0)).toEqual(["D", 4]);
        expect(TEMPERAMENT.partial["2"]).toEqual(expect.arrayContaining(["D", 4]));
    });

    it("uses existing custom temperament entries with octave factors", () => {
        addTemperamentToDictionary("existing", {
            pitchNumber: 12,
            0: [1, "Sa", 3],
            interval: TEMPERAMENT.equal.interval
        });

        expect(numberToPitch(12, "existing", "C4", 0)).toEqual(["Sa", 4]);
    });
});

describe("normalization and pitch parsing extras", () => {
    it("normalizes Unicode accidental symbols to ASCII spellings", () => {
        expect(normalizeNoteAccidentals("C" + SHARP + " D" + FLAT + " E𝄪 F𝄫")).toBe("C# Db Ex Fbb");
    });

    it("applies pitch-number offsets and unusual accidental combinations", () => {
        expect(getPitchInfo("C#b4")).toEqual({
            name: "C",
            octave: 4,
            pitchNumber: 60
        });
        expect(getPitchInfo("C###4")).toEqual({
            name: null,
            octave: null,
            pitchNumber: global.INVALIDPITCH
        });
        expect(getPitchInfo({})).toBe(global.INVALIDPITCH);
        expect(_calculate_pitch_number("C", 4, 2)).toBe(58);
    });
});

describe("getSolfege with temperament", () => {
    it("should work with default 12-EDO (equal temperament)", () => {
        expect(getSolfege("C", "C major", true, "equal")).toBe("do");
        expect(getSolfege("F#", "G major", true, "equal")).toBe("ti");
    });

    it("should handle movable solfege in major and minor keys", () => {
        // C Major: C=do, D=re, E=mi, F=fa, G=sol, A=la, B=ti
        expect(getSolfege("C", "C major", true, "equal")).toBe("do");
        expect(getSolfege("D", "C major", true, "equal")).toBe("re");
        expect(getSolfege("E", "C major", true, "equal")).toBe("mi");
        // A minor (relative of C): A=la, B=ti, C=do, D=re, E=mi, F=fa, G=sol
        expect(getSolfege("A", "A minor", true, "equal")).toBe("la");
        expect(getSolfege("C", "A minor", true, "equal")).toBe("do");
    });

    it("should fall back to fixed-do when movable is false", () => {
        expect(getSolfege("C", "C major", false, "equal")).toBe("do");
        expect(getSolfege("A", "C major", false, "equal")).toBe("la");
    });

    it("should give EDO enharmonic flats the same movable solfege as their matching pitches", () => {
        expect(getSolfege("F♭", "C major", true, "equal19")).toBe("mi");
        expect(getSolfege("C♭", "C major", true, "equal19")).toBe("ti");
    });
});

describe("_getStepSize with temperament", () => {
    it("should work with equal temperament (12-EDO)", () => {
        expect(_getStepSize("C major", "C", "up", 0, "equal")).toBe(2);
        expect(_getStepSize("C major", "C", "down", 0, "equal")).toBe(-1);
    });

    it("should return correct step size for sharps and flats", () => {
        expect(_getStepSize("F# major", "F#", "up", 0, "equal")).toBe(2);
        expect(_getStepSize("G# major", "G#", "down", 0, "equal")).toBe(-1);
    });

    it("follows the mode for custom temperaments without ratios", () => {
        // A custom temperament with no ratio data is an equal division, so scalar
        // step follows the mode's degrees (C -> D = 2 up, C -> B = 1 down) instead
        // of returning the raw transposition.
        expect(_getStepSize("C major", "C", "up", 5, "custom")).toBe(2);
        expect(_getStepSize("C major", "C", "down", 3, "custom")).toBe(-1);
    });
});

describe("numberToPitch in an equally tempered custom temperament", () => {
    it("counts from step 0 without a starting pitch, and keeps stored names off the EDO", () => {
        const define = startHz => {
            const entry = { pitchNumber: 7, octaveRatio: 2 };
            for (let i = 0; i < 7; i++) {
                const pitch = frequencyToPitch(startHz * Math.pow(2, i / 7));
                entry[i] = [Math.pow(2, i / 7), pitch[0], pitch[1]];
            }
            addTemperamentToDictionary("even steps", entry);
        };
        try {
            define(261.6255653005986);
            // Scalar distance passes no starting pitch.
            expect(numberToPitch(39 + 2, "even steps", undefined, 39)).toEqual(["E", 4]);

            // Started on E♭, which 7 EDO doesn't name: the stored names are kept.
            define(311.1269837220809);
            expect(numberToPitch(39, "even steps", "E♭4", 39)).toEqual(["E♭", 4]);
        } finally {
            delete TEMPERAMENT["even steps"];
        }
    });

    it("names an equally tempered custom temperament's steps as getNote spells them", () => {
        // What the Temperament widget stores: each step under the nearest
        // 12-EDO name, which in 10 steps puts E on step 3.
        const define = (name, steps, startHz) => {
            const entry = { pitchNumber: steps, octaveRatio: 2 };
            for (let i = 0; i < steps; i++) {
                const pitch = frequencyToPitch(startHz * Math.pow(2, i / steps));
                entry[i] = [Math.pow(2, i / steps), pitch[0], pitch[1]];
            }
            addTemperamentToDictionary(name, entry);
        };
        try {
            for (const steps of [5, 7, 10]) {
                define("even steps", steps, 261.6255653005986);
                const names = generateNoteNames(steps);
                for (let i = -1; i <= steps; i++) {
                    const position = 4 * steps + i;
                    const index = ((position % steps) + steps) % steps;
                    const expected = [names[index], (position - index) / steps];
                    const pitch = numberToPitch(i + 39, "even steps", "C4", 39);
                    expect(pitch).toEqual(expected);
                    expect(
                        getNote(
                            pitch[0],
                            pitch[1],
                            0,
                            "C major",
                            false,
                            null,
                            null,
                            "even steps"
                        ).slice(0, 2)
                    ).toEqual(expected);
                }
            }

            define("even steps", 7, 293.6647679174076);
            expect(numberToPitch(39, "even steps", "D4", 39)).toEqual(["D", 4]);
            expect(numberToPitch(45, "even steps", "D4", 39)).toEqual(["C", 5]);
        } finally {
            delete TEMPERAMENT["even steps"];
        }
    });
});

describe("numberToPitch custom temperament fallback", () => {
    it("falls back to equal temperament for missing custom temperament entries", () => {
        addTemperamentToDictionary("test19", {
            pitchNumber: 19,
            interval: TEMPERAMENT.equal.interval
        });
        // Pitch 0 in 19-EDO = A (starting pitch)
        expect(numberToPitch(0, "test19", "A4", 0)).toEqual(["A", 4]);
        // Pitch 19 in 19-EDO = A in next octave
        expect(numberToPitch(19, "test19", "A4", 0)).toEqual(["A", 5]);
    });

    it("reports error and falls back when temperament is missing", () => {
        const activity = { errorMsg: jest.fn() };
        expect(numberToPitch(0, "nonexistent", "C4", 0, activity)).toEqual(["C", 4]);
        expect(activity.errorMsg).toHaveBeenCalled();
    });

    it("counts a pitch number below the starting pitch down into the octave below", () => {
        const ratios = [
            1,
            16 / 15,
            9 / 8,
            6 / 5,
            5 / 4,
            4 / 3,
            45 / 32,
            3 / 2,
            8 / 5,
            5 / 3,
            9 / 5,
            15 / 8
        ];
        const entry = { pitchNumber: 12, octaveRatio: 2 };
        ratios.forEach((ratio, i) => {
            const pitch = frequencyToPitch(261.6255653005986 * ratio);
            entry[i] = [ratio, pitch[0], pitch[1]];
        });
        addTemperamentToDictionary("custom just", entry);
        try {
            expect(numberToPitch(39 - 1, "custom just", "C4", 39)).toEqual(["B", 3]);
            expect(numberToPitch(39 - 2, "custom just", "C4", 39)).toEqual(["B♭", 3]);
            expect(numberToPitch(39 - 12, "custom just", "C4", 39)).toEqual(["C", 3]);
            expect(numberToPitch(39 - 13, "custom just", "C4", 39)).toEqual(["B", 2]);
        } finally {
            delete TEMPERAMENT["custom just"];
        }
    });
});

describe("actual drum lookup helpers", () => {
    const actualMusicUtils = jest.requireActual("../musicutils");

    beforeEach(() => {
        global.DRUMNAMES = [
            ["snare drum", "snare drum", "images/snaredrum.svg", "sn", "snare"],
            ["kick drum", "kick drum", "images/kick.svg", "bd", "kick"],
            ["floor tom", "floor tom", "images/floortom.svg", "tomfl", "tom"],
            ["キックドラム", "taiko", "images/tom.svg", "tomml", "taiko"]
        ];
    });

    it("finds drums by display name, synth name, and default value", () => {
        expect(actualMusicUtils.getDrumIndex("")).toBe(1);
        expect(actualMusicUtils.getDrumIndex("SNARE DRUM")).toBe(0);
        expect(actualMusicUtils.getDrumIndex("missing")).toBe(-1);
        expect(actualMusicUtils.getDrumName("floor tom")).toBe("floor tom");
        expect(actualMusicUtils.getDrumName("http://example.test/sample.wav")).toBeNull();
    });

    it("returns drum symbols with default and fallback handling", () => {
        expect(actualMusicUtils.getDrumSymbol("")).toBe("hh");
        expect(actualMusicUtils.getDrumSymbol("snare drum")).toBe("sn");
        expect(actualMusicUtils.getDrumSymbol("kick drum")).toBe("bd");
        expect(actualMusicUtils.getDrumSymbol("missing")).toBe("hh");
    });

    it("resolves the canonical name to the drum's own symbol when localized names differ", () => {
        // DRUMNAMES[3][0] is a localized label that does not equal "taiko";
        // the canonical DRUMNAMES[3][1] must still reach that row's symbol.
        expect(actualMusicUtils.getDrumSymbol("taiko")).toBe("tomml");
    });

    describe("_parse_pitch_string", () => {
        const _parse_pitch_string = actualMusicUtils._parse_pitch_string;
        const SHARP = actualMusicUtils.SHARP || "♯";
        const FLAT = actualMusicUtils.FLAT || "♭";
        const DOUBLESHARP = actualMusicUtils.DOUBLESHARP || "𝄪";
        const DOUBLEFLAT = actualMusicUtils.DOUBLEFLAT || "𝄫";

        it("should parse standard pitches without accidentals", () => {
            expect(_parse_pitch_string("C4")).toEqual(["C", 4]);
            expect(_parse_pitch_string("A10")).toEqual(["A", 10]);
        });

        it("should parse pitches with single accidentals", () => {
            expect(_parse_pitch_string("C#4")).toEqual(["C" + SHARP, 4]);
            expect(_parse_pitch_string("Bb-1")).toEqual(["B" + FLAT, -1]);
            expect(_parse_pitch_string("C" + SHARP + "4")).toEqual(["C" + SHARP, 4]);
            expect(_parse_pitch_string("C" + FLAT + "4")).toEqual(["C" + FLAT, 4]);
        });

        it("should parse double accidentals using unicode or text", () => {
            expect(_parse_pitch_string("F" + DOUBLESHARP + "5")).toEqual(["F" + DOUBLESHARP, 5]);
            expect(_parse_pitch_string("C" + DOUBLEFLAT + "4")).toEqual(["C" + DOUBLEFLAT, 4]);
            expect(_parse_pitch_string("Cx4")).toEqual(["C" + DOUBLESHARP, 4]);
        });

        it("should parse multiple accidentals that cancel out or combine", () => {
            expect(_parse_pitch_string("C#b4")).toEqual(["C", 4]);
            expect(_parse_pitch_string("D###4")).toEqual(["D" + SHARP + SHARP + SHARP, 4]);
            expect(_parse_pitch_string("Ebbb2")).toEqual(["E" + FLAT + FLAT + FLAT, 2]);
        });

        it("should fallback when regex fails to match", () => {
            expect(_parse_pitch_string("x")).toEqual(["x", 4]);
            expect(_parse_pitch_string("X#")).toEqual(["X" + SHARP, 4]);
        });

        it("should parse and normalize pitches when octave is omitted (#9430)", () => {
            expect(_parse_pitch_string("C")).toEqual(["C", 4]);
            expect(_parse_pitch_string("c")).toEqual(["C", 4]);
            expect(_parse_pitch_string("C#")).toEqual(["C" + SHARP, 4]);
            expect(_parse_pitch_string("Bb")).toEqual(["B" + FLAT, 4]);
            expect(_parse_pitch_string("Cx")).toEqual(["C" + DOUBLESHARP, 4]);
            expect(_parse_pitch_string("F" + DOUBLESHARP)).toEqual(["F" + DOUBLESHARP, 4]);
            expect(_parse_pitch_string("Bbb")).toEqual(["B" + DOUBLEFLAT, 4]);
            expect(_parse_pitch_string("C" + DOUBLEFLAT)).toEqual(["C" + DOUBLEFLAT, 4]);
            expect(_parse_pitch_string("C#b")).toEqual(["C", 4]);
        });

        it("should handle pitch strings with leading and trailing whitespace", () => {
            expect(_parse_pitch_string("  C4  ")).toEqual(["C", 4]);
            expect(_parse_pitch_string("\tCx\n")).toEqual(["C" + DOUBLESHARP, 4]);
            expect(_parse_pitch_string("   Bbb-1   ")).toEqual(["B" + DOUBLEFLAT, -1]);
            expect(_parse_pitch_string("  x  ")).toEqual(["x", 4]);
        });
    });
});

describe("_getStepSize freeze guard (non-12 EDO temperaments)", () => {
    const cases = [
        ["C major", "G#", "up", "equal17"],
        ["C major", "G#", "down", "equal17"],
        ["C major", "G#", "up", "equal19"],
        ["C major", "G#", "down", "equal19"],
        ["C major", "C", "up", "equal31"],
        ["C major", "F#", "up", "equal31"],
        ["F# major", "C", "up", "equal19"],
        ["F# major", "E#", "down", "equal19"],
        ["Bb major", "C", "down", "equal17"],
        ["Bb major", "G", "up", "equal31"]
    ];
    for (const [key, pitch, direction, temperament] of cases) {
        it(`returns number for ${temperament} ${key} ${pitch} ${direction}`, () => {
            const result = _getStepSize(key, pitch, direction, 0, temperament);
            expect(typeof result).toBe("number");
        });
    }
});

describe("pitchToNumber A reference for non-12 EDO", () => {
    it("A4 maps to 440 Hz for all EDOs", () => {
        const edos = [
            ["equal5", 5],
            ["equal7", 7],
            ["equal", 12],
            ["equal17", 17],
            ["equal19", 19],
            ["equal31", 31]
        ];
        for (const [temp, edo] of edos) {
            const freq = pitchToFrequency("A", 4, 0, "C major", temp);
            expect(freq).toBeCloseTo(440, 0);
        }
    });

    it("C4 is approximately 261-270 Hz for all EDOs", () => {
        const edos = [
            ["equal5", 5],
            ["equal7", 7],
            ["equal", 12],
            ["equal17", 17],
            ["equal19", 19],
            ["equal31", 31]
        ];
        for (const [temp, edo] of edos) {
            const freq = pitchToFrequency("C", 4, 0, "C major", temp);
            expect(freq).toBeGreaterThan(240);
            expect(freq).toBeLessThan(280);
        }
    });
});

describe("pitchToNumber reads solfege by its letter outside 12 EDO", () => {
    const temperaments = [
        "equal5",
        "equal7",
        "equal17",
        "equal19",
        "equal31",
        "1/3 comma meantone",
        "1/4 comma meantone"
    ];
    const pairs = [
        ["do", "C"],
        ["re", "D"],
        ["mi", "E"],
        ["fa", "F"],
        ["sol", "G"],
        ["la", "A"],
        ["ti", "B"],
        ["do" + SHARP, "C" + SHARP],
        ["mi" + FLAT, "E" + FLAT],
        ["sol" + SHARP, "G" + SHARP],
        ["ti" + FLAT, "B" + FLAT]
    ];

    it.each(temperaments)("counts each syllable as its letter in %s", temperament => {
        for (const [syllable, letter] of pairs) {
            for (const octave of [3, 4, 5]) {
                expect([
                    syllable,
                    octave,
                    pitchToNumber(syllable, octave, "C major", temperament)
                ]).toEqual([
                    syllable,
                    octave,
                    pitchToNumber(letter, octave, "C major", temperament)
                ]);
            }
        }
    });

    it("makes do 4 the same pitch number offset as C4 in 19 EDO", () => {
        // Set Pitch Number Offset takes the pitch number of its note: with do 4 it was
        // 67, five steps above C4, so pitch number 0 played E♭4.
        const offset = pitchToNumber("do", 4, "C major", "equal19");
        expect(offset).toBe(pitchToNumber("C", 4, "C major", "equal19"));
        expect(numberToPitch(offset, "equal19", "C4", offset).slice(0, 2)).toEqual(["C", 4]);
    });

    it("uses the key's spelling of the syllable, as 12 EDO does", () => {
        // A minor names mi as E♭; G♭ major spells fa as F, below its C♭.
        expect(pitchToNumber("mi", 4, "A minor", "equal19")).toBe(
            pitchToNumber("E" + FLAT, 4, "A minor", "equal19")
        );
        expect(pitchToNumber("mi", 4, "A minor", "equal")).toBe(
            pitchToNumber("E" + FLAT, 4, "A minor", "equal")
        );
        expect(pitchToNumber("fa", 4, "G" + FLAT + " major", "equal19")).toBe(
            pitchToNumber("F", 4, "G" + FLAT + " major", "equal19")
        );
    });

    it("leaves 12 EDO solfege as it was", () => {
        expect(pitchToNumber("do", 4, "C major", "equal")).toBe(39);
        expect(pitchToNumber("sol", 4, "C major", "equal")).toBe(46);
        expect(pitchToNumber("ti" + FLAT, 4, "C major", "equal")).toBe(49);
        expect(pitchToNumber("sol", 4, "C major", "just intonation")).toBe(46);
    });
});

describe("getNoteFromInterval with temperament parameter", () => {
    it("accepts temperament parameter and produces valid output for equal temperament", () => {
        // This tests that the third parameter is threaded through to underlying functions
        const result = getNoteFromInterval("C4", "major 2", "equal");
        expect(result).toBeDefined();
        expect(Array.isArray(result)).toBe(true);
        expect(result.length).toBeGreaterThanOrEqual(2);
    });
});

describe("numberToPitch uses noteLabels for non-EDO ratio temperaments", () => {
    it("uses 1/3 comma meantone noteLabels for pitch 0 (C)", () => {
        const result = numberToPitch(0, "1/3 comma meantone", "C4", 0);
        expect(result[0]).toBe("C");
        expect(result[1]).toBe(4);
    });

    it("uses 1/3 comma meantone noteLabels for pitch 3 (D)", () => {
        const result = numberToPitch(3, "1/3 comma meantone", "C4", 0);
        expect(result[0]).toBe("D");
        expect(result[1]).toBe(4);
    });

    it("uses 1/3 comma meantone noteLabels for pitch 6 (E)", () => {
        const result = numberToPitch(6, "1/3 comma meantone", "C4", 0);
        expect(result[0]).toBe("E");
        expect(result[1]).toBe(4);
    });

    it("uses 1/3 comma meantone noteLabels for pitch 18 (B♯)", () => {
        const result = numberToPitch(18, "1/3 comma meantone", "C4", 0);
        expect(result[0]).toBe("B" + SHARP);
        expect(result[1]).toBe(4);
    });

    it("uses 1/3 comma meantone noteLabels for pitch 19 (C, next octave)", () => {
        const result = numberToPitch(19, "1/3 comma meantone", "C4", 0);
        expect(result[0]).toBe("C");
        expect(result[1]).toBe(5);
    });
});

describe("pitchToFrequency uses 1/3 comma meantone ratios", () => {
    it("produces A4 ≈ 440 Hz", () => {
        const freq = pitchToFrequency("A", 4, 0, "C major", "1/3 comma meantone");
        expect(freq).toBeCloseTo(440, 0);
    });

    it("produces exact octave ratio (C5 = 2 × C4)", () => {
        const c4 = pitchToFrequency("C", 4, 0, "C major", "1/3 comma meantone");
        const c5 = pitchToFrequency("C", 5, 0, "C major", "1/3 comma meantone");
        expect(c5 / c4).toBeCloseTo(2.0, 4);
    });
});

describe("EDO octave boundary resolution", () => {
    it("resolves 19-EDO scale degrees 0–21 across the C4–C5 octave boundary", () => {
        const temper = "equal19";
        const c4pn = pitchToNumber("C", 4, "C major", temper);

        // Degree 0  → C4
        expect(numberToPitch(c4pn, temper)).toEqual(["C", 4]);
        expect(pitchToFrequency("C", 4, 0, "C major", temper)).toBeCloseTo(264.02, 1);

        // Degree 18 → B♯4 (last degree before octave completion)
        expect(numberToPitch(c4pn + 18, temper)).toEqual(["B" + SHARP, 4]);

        // Degree 19 → C5 (octave completion, N = EDO)
        expect(numberToPitch(c4pn + 19, temper)).toEqual(["C", 5]);
        expect(pitchToFrequency("C", 5, 0, "C major", temper)).toBeCloseTo(528.05, 1);

        // Verify exact octave ratio
        const c4freq = pitchToFrequency("C", 4, 0, "C major", temper);
        const c5freq = pitchToFrequency("C", 5, 0, "C major", temper);
        expect(c5freq / c4freq).toBeCloseTo(2.0, 4);

        // Degree 21 → D♭5 (first step into next octave)
        expect(numberToPitch(c4pn + 21, temper)).toEqual(["D" + FLAT, 5]);
        expect(pitchToFrequency("D" + FLAT, 5, 0, "C major", temper)).toBeCloseTo(568.01, 1);
    });

    it.each([
        ["equal", 12],
        ["equal17", 17],
        ["equal19", 19],
        ["equal31", 31]
    ])("resolves degree N = %s-EDO to C5 with exact octave ratio", (temper, edo) => {
        const c4pn = pitchToNumber("C", 4, "C major", temper);

        // Degree 0 → C4
        expect(numberToPitch(c4pn, temper)).toEqual(["C", 4]);

        // Degree N → C5 (octave completion)
        expect(numberToPitch(c4pn + edo, temper)).toEqual(["C", 5]);

        // Exact octave ratio: C5 = 2 × C4
        const c4freq = pitchToFrequency("C", 4, 0, "C major", temper);
        const c5freq = pitchToFrequency("C", 5, 0, "C major", temper);
        expect(c5freq / c4freq).toBeCloseTo(2.0, 4);
    });
});

describe("calcOctave with temperament", () => {
    it("defaults to 12-EDO threshold=3 when no temperament given", () => {
        // In 12-EDO, halfSteps threshold = round(12/4) = 3
        // G in octave 4 is 7 semitones from C → 7 > 3 → octave changes
        expect(calcOctave(4, "current", ["C4"], "G")).toBe(3);
    });

    it("uses EDO-aware threshold for 19-EDO (threshold=5)", () => {
        // In 19-EDO, threshold = round(19/4) = 5
        // G in 19-EDO is ~11 semitones from C in 12-EDO mapping → well above 5
        // but the comparison is in EDO step units, so behavior depends on getNumber values
        const result = calcOctave(4, "current", ["C4"], "G", "equal19");
        expect(typeof result).toBe("number");
    });

    it("uses EDO-aware threshold for 5-EDO (threshold=1)", () => {
        // In 5-EDO, threshold = round(5/4) = 1
        const result = calcOctave(4, "current", ["C4"], "G", "equal5");
        expect(typeof result).toBe("number");
    });

    it("preserves backward compatibility with numeric arg regardless of temperament", () => {
        expect(calcOctave(4, 5, null, "C", "equal19")).toBe(5);
        expect(calcOctave(4, 5, null, "C", "equal31")).toBe(5);
    });
});

describe("_getStepSize custom temperament with ratios", () => {
    beforeEach(() => {
        addTemperamentToDictionary("testWithRatios", {
            pitchNumber: 12,
            noteLabels: ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"],
            ratios: [
                1,
                16 / 15,
                9 / 8,
                6 / 5,
                5 / 4,
                4 / 3,
                45 / 32,
                3 / 2,
                8 / 5,
                5 / 3,
                9 / 5,
                15 / 8
            ]
        });
    });

    it("does NOT shortcut with return transposition for custom with ratios", () => {
        // The old behavior would return transposition=5 regardless of key/pitch
        // new behavior: falls through to actual step calculation
        const result = _getStepSize("C major", "C", "up", 5, "testWithRatios");
        // Should return the actual step (C→D in major = 2 semitones on paper)
        // For this custom temperament with ratios, it should not return 5
        expect(result).not.toBe(5);
    });

    it("follows the mode for custom temperament without ratios", () => {
        addTemperamentToDictionary("testNoRatios", {
            pitchNumber: 12
        });
        // Equal division: C -> D = 2 up, C -> B = -1 down.
        expect(_getStepSize("C major", "C", "up", 5, "testNoRatios")).toBe(2);
        expect(_getStepSize("C major", "C", "down", 3, "testNoRatios")).toBe(-1);
    });
});

describe("getStepSizeDown with custom temperament", () => {
    beforeEach(() => {
        addTemperamentToDictionary("testWithRatios19", {
            pitchNumber: 19,
            noteLabels: generateNoteNames(19),
            ratios: Array.from({ length: 19 }, (_, i) => Math.pow(2, i / 19))
        });
    });

    it("computes the real EDO-native step for a custom temperament with ratios (no shortcut)", () => {
        const result = getStepSizeDown("C major", "D", 5, "testWithRatios19");
        // The 19-EDO major scale has C -> D = 3 steps; the transposition
        // shortcut (5) must NOT be returned, and neither may the 12-EDO step (2).
        expect(result).not.toBe(-5);
        expect(result).toBe(-3);
    });

    it("steps natively across multiple scale degrees in the custom temperament", () => {
        // C# is NOT in the C major scale: the EDO-native fallback walk must
        // step down one 19-EDO position (C# -> C) and report -1, not the
        // proportional 12-EDO result (-2) produced by the PITCHES2 walk.
        const result = getStepSizeDown("C major", "C#", 5, "testWithRatios19");
        expect(result).toBe(-1);
    });
});

describe("mode pie menu shared helpers", () => {
    describe("getModeNamesForGroup", () => {
        it("returns the built-in group list untouched", () => {
            const modes = getModeNamesForGroup("7", []);
            expect(modes.length).toBe(12);
            expect(modes).toContain("ionian");
            expect(modes).toContain("aeolian");
        });

        it("pads the custom group to the fixed 12-slot layout and preserves caller sentinels", () => {
            const modes = getModeNamesForGroup("custom", ["+", "my mode", "other"]);
            expect(modes.length).toBe(12);
            expect(modes.slice(0, 3)).toEqual(["+", "my mode", "other"]);
            expect(modes.slice(3)).toEqual(new Array(9).fill(" "));
        });
    });

    describe("getModeLabel", () => {
        it("translates the major/ionian pair and leaves blank slots blank", () => {
            expect(getModeLabel("major")).toBe("major / ionian");
            expect(getModeLabel("ionian")).toBe("major / ionian");
            expect(getModeLabel(" ")).toBe(" ");
        });

        describe("with a non-identity translator", () => {
            // A translator whose output is visibly different from its input, so
            // a test only passes if getModeLabel actually routes the mode name
            // through _() rather than returning a hard-coded English label.
            const TRANSLATED = {
                "major": "translated-major",
                "ionian": "translated-ionian",
                "minor": "translated-minor",
                "aeolian": "translated-aeolian",
                "dorian": "translated-dorian",
                " ": "translated-space"
            };

            beforeEach(() => {
                global._.mockImplementation(str => TRANSLATED[str] ?? str);
            });
            afterEach(() => {
                global._.mockImplementation(str => str);
            });

            it("runs both halves of the major/ionian pair through the translator", () => {
                expect(getModeLabel("major")).toBe("translated-major / translated-ionian");
                expect(getModeLabel("ionian")).toBe("translated-major / translated-ionian");
            });

            it("runs both halves of the minor/aeolian pair through the translator", () => {
                expect(getModeLabel("minor")).toBe("translated-minor / translated-aeolian");
                expect(getModeLabel("aeolian")).toBe("translated-minor / translated-aeolian");
            });

            it("routes any other mode name through the translator", () => {
                expect(getModeLabel("dorian")).toBe("translated-dorian");
            });

            it("returns the single-space placeholder verbatim, bypassing the translator", () => {
                // Even though the translator maps " " to "translated-space",
                // getModeLabel must short-circuit the blank slot.
                expect(getModeLabel(" ")).toBe(" ");
            });
        });
    });

    describe("getModeNameFromLabel", () => {
        const modes = ["ionian", " ", "dorian", " ", "aeolian"];

        it("resolves the major/ionian label to major", () => {
            expect(getModeNameFromLabel("major / ionian", modes)).toBe("major");
        });

        it("falls back to the label itself when nothing matches", () => {
            expect(getModeNameFromLabel("unknown", modes)).toBe("unknown");
        });

        describe("with a non-identity translator", () => {
            const TRANSLATED = {
                major: "translated-major",
                ionian: "translated-ionian",
                minor: "translated-minor",
                aeolian: "translated-aeolian",
                dorian: "translated-dorian",
                phrygian: "translated-phrygian",
                lydian: "translated-lydian",
                mixolydian: "translated-mixolydian",
                locrian: "translated-locrian"
            };

            beforeEach(() => {
                global._.mockImplementation(str => TRANSLATED[str] ?? str);
            });
            afterEach(() => {
                global._.mockImplementation(str => str);
            });

            it("maps the translated major/ionian label back to major", () => {
                expect(getModeNameFromLabel("translated-major / translated-ionian", modes)).toBe(
                    "major"
                );
            });

            it("maps the translated minor/aeolian label back to aeolian", () => {
                expect(getModeNameFromLabel("translated-minor / translated-aeolian", modes)).toBe(
                    "aeolian"
                );
            });

            it("maps a plain translated label back to its canonical mode name", () => {
                expect(getModeNameFromLabel("translated-dorian", modes)).toBe("dorian");
            });

            it("round-trips every mode name through getModeLabel and back", () => {
                for (const mode of ["dorian", "phrygian", "lydian", "mixolydian", "locrian"]) {
                    expect(getModeNameFromLabel(getModeLabel(mode), modes.concat(mode))).toBe(mode);
                }
            });
        });
    });

    describe("getModeSliceColors", () => {
        it("maps blanks to the empty color and modes to the filled color", () => {
            const colors = getModeSliceColors([" ", "dorian", " "], {
                emptyColor: "empty",
                filledColor: "filled"
            });
            expect(colors).toEqual(["empty", "filled", "empty"]);
        });
    });

    describe("shared mode pie menu geometry", () => {
        it("scales the group title font with the wheel radius", () => {
            expect(getModeGroupTitleFont(200)).toBe("100 16px sans-serif");
            expect(getModeGroupTitleFont(600)).toBe("100 48px sans-serif");
        });
    });

    describe("getSavedCustomModes", () => {
        afterEach(() => {
            localStorage.clear();
        });

        it("parses saved modes and keeps only entries with a string name", () => {
            localStorage.setItem(
                "customModes",
                JSON.stringify([{ name: "my mode", pattern: [1, 2] }, { pattern: [1] }, null])
            );
            expect(getSavedCustomModes()).toEqual([{ name: "my mode", pattern: [1, 2] }]);
        });

        it("drops saved modes whose pattern isn't a list of positive whole steps", () => {
            localStorage.setItem(
                "customModes",
                JSON.stringify([
                    { name: "good", pattern: [2, 2, 3, 2, 3] },
                    { name: "zero step", pattern: [4, 3, 0, 3] },
                    { name: "fraction", pattern: [1.5, 10.5] },
                    { name: "empty", pattern: [] },
                    { name: "no pattern" }
                ])
            );
            expect(getSavedCustomModes()).toEqual([{ name: "good", pattern: [2, 2, 3, 2, 3] }]);
        });

        it("keeps a saved mode only when its steps add up to its own saved EDO", () => {
            localStorage.setItem(
                "customModes",
                JSON.stringify([
                    { name: "fits 12", pattern: [2, 2, 3, 2, 3], edo: 12 },
                    { name: "fits 19", pattern: [3, 3, 2, 3, 3, 3, 2], edo: 19 },
                    { name: "wrong sum", pattern: [2, 2, 3, 2, 3], edo: 19 },
                    { name: "bad edo", pattern: [2, 2, 3, 2, 3], edo: "12" }
                ])
            );
            expect(getSavedCustomModes().map(m => m.name)).toEqual(["fits 12", "fits 19"]);
        });

        it("returns an empty list for corrupt or non-array data", () => {
            localStorage.setItem("customModes", "{not json");
            expect(getSavedCustomModes()).toEqual([]);
            localStorage.setItem("customModes", JSON.stringify({ name: "not an array" }));
            expect(getSavedCustomModes()).toEqual([]);
        });
    });
});

describe("temperamentHasRatios / isEquallyTempered", () => {
    afterEach(() => {
        delete TEMPERAMENT["custom"];
        delete TEMPERAMENT["jiTest"];
        delete TEMPERAMENT["equalTest"];
    });

    it("temperamentHasRatios true for EDO ratios array", () => {
        TEMPERAMENT["equalTest"] = { isEDO: true, pitchNumber: 12, ratios: [1, 2] };
        expect(temperamentHasRatios("equalTest")).toBe(true);
    });

    it("temperamentHasRatios true for editor-saved numeric-key format", () => {
        TEMPERAMENT["custom"] = {
            pitchNumber: 12,
            0: [1, "C", 4],
            1: [Math.pow(2, 1 / 12), "C♯", 4]
        };
        expect(temperamentHasRatios("custom")).toBe(true);
    });

    it("temperamentHasRatios false when neither format is present", () => {
        TEMPERAMENT["custom"] = { pitchNumber: 12 };
        expect(temperamentHasRatios("custom")).toBe(false);
    });

    it("isEquallyTempered respects an explicit isEDO:false flag", () => {
        TEMPERAMENT["jiTest"] = {
            isEDO: false,
            pitchNumber: 12
        };
        expect(isEquallyTempered("jiTest")).toBe(false);
    });

    it("isEquallyTempered detects equal steps for unknown-flag custom temperament", () => {
        TEMPERAMENT["custom"] = {
            pitchNumber: 2,
            0: [1, "C", 4],
            1: [Math.pow(2, 1 / 2), "C♯", 4]
        };
        expect(isEquallyTempered("custom")).toBe(true);
    });

    it("isEquallyTempered false for non-equal intervals", () => {
        TEMPERAMENT["custom"] = {
            pitchNumber: 2,
            0: [1, "C", 4],
            1: [1.07, "C♯", 4] // far from 2^(1/2)
        };
        expect(isEquallyTempered("custom")).toBe(false);
    });
});

describe("non-EDO temperament helpers", () => {
    describe("isNonEDO", () => {
        it("is true for just intonation (ratios, unequal)", () => {
            expect(isNonEDO("just intonation")).toBe(true);
        });
        it("is false for equal temperament", () => {
            expect(isNonEDO("equal")).toBe(false);
        });
        it("is false for unknown or missing temperaments", () => {
            expect(isNonEDO("not-a-temperament")).toBe(false);
            expect(isNonEDO(undefined)).toBe(false);
        });
    });

    describe("getNonEDOModeSteps", () => {
        it("derives meantone-like integer steps from ratios for major", () => {
            // 5-limit JI major: cumulative semitones 0,2,4,5,7,9,11 map onto
            // the 12-entry ratio table at indices 0,2,4,5,7,9,11.
            const steps = getNonEDOModeSteps("major", "just intonation");
            expect(steps).toEqual([2, 2, 1, 2, 2, 2, 1]);
        });
        it("returns null for a temperament without usable ratios", () => {
            expect(getNonEDOModeSteps("major", "_no_ratios")).toBeNull();
        });

        it("derives the textbook 19-EDO major scale", () => {
            // In 19-EDO a whole tone is 3 steps and a diatonic semitone is 2,
            // so major is T T S T T T S = 3,3,2,3,3,3,2 and sums to the octave.
            const steps = getNonEDOModeSteps("major", "equal19");
            expect(steps).toEqual([3, 3, 2, 3, 3, 3, 2]);
            expect(steps.reduce((a, b) => a + b, 0)).toBe(19);
        });

        it("agrees with the other 19-note temperament", () => {
            // 1/3 comma meantone also divides the octave into 19 and computes
            // its steps from an independent ratio table, so the two must match.
            expect(getNonEDOModeSteps("major", "equal19")).toEqual(
                getNonEDOModeSteps("major", "1/3 comma meantone")
            );
        });
    });

    describe("temperament ratio tables", () => {
        const withRatios = () =>
            getTemperamentKeys()
                .map(key => [key, getTemperament(key)])
                .filter(([, t]) => t && Array.isArray(t.ratios) && t.pitchNumber);

        it("gives every temperament one ratio per pitch", () => {
            // equal19 shipped 15 ratios against a pitchNumber of 19, so anything
            // reading ratios[pitchNumber - 1] fell off the end. Check them all
            // rather than that one, so the next short table is caught here.
            const mismatched = withRatios()
                .filter(([, t]) => t.ratios.length !== t.pitchNumber)
                .map(
                    ([key, t]) => `${key}: ${t.ratios.length} ratios, pitchNumber ${t.pitchNumber}`
                );
            expect(mismatched).toEqual([]);
        });

        it("spaces every equal temperament evenly across the octave", () => {
            for (const [key, t] of withRatios()) {
                if (!t.isEDO) {
                    continue;
                }
                const expected = [...Array(t.pitchNumber).keys()].map(i =>
                    Math.pow(2, i / t.pitchNumber)
                );
                t.ratios.forEach((ratio, i) => {
                    expect(Number(ratio)).toBeCloseTo(expected[i], 10);
                });
            }
        });
    });
});

describe("generateNoteNames EDO length contract", () => {
    // The table must have exactly one entry per division of the octave.
    // Callers depend on this: transposition in getNote() derives octave
    // arithmetic from the EDO but wraps note names on the table length, so a
    // table longer than the EDO desynchronises the two and yields note names
    // outside the temperament.
    it.each([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 17, 19, 22, 24, 31, 41, 53, 256])(
        "returns exactly %i names for %i-EDO",
        edo => {
            expect(generateNoteNames(edo)).toHaveLength(edo);
        }
    );

    // EDO < 7 leaves at least one natural letter with no room. Before the fix
    // the letter was emitted regardless, so every one of these returned all
    // seven naturals.
    it.each([
        [1, ["C"]],
        [2, ["C", "D"]],
        [3, ["C", "D", "F"]],
        [4, ["C", "D", "F", "G"]],
        [6, ["C", "D", "E", "F", "G", "A"]]
    ])("returns the expected names for %i-EDO", (edo, expected) => {
        expect(generateNoteNames(edo)).toEqual(expected);
    });

    it("keeps 12-EDO exactly as the standard chromatic table", () => {
        expect(generateNoteNames(12)).toEqual([
            "C",
            "C" + SHARP,
            "D",
            "D" + SHARP,
            "E",
            "F",
            "F" + SHARP,
            "G",
            "G" + SHARP,
            "A",
            "A" + SHARP,
            "B"
        ]);
    });

    it("keeps the small special-cased tables unchanged", () => {
        expect(generateNoteNames(5)).toEqual(["C", "D", "E", "G", "A"]);
        expect(generateNoteNames(7)).toEqual(["C", "D", "E", "F", "G", "A", "B"]);
    });

    it.each([Infinity, NaN, 0, -1, 1.5, 257])(
        "falls back to the 12-EDO table for invalid EDO %p",
        edo => {
            expect(generateNoteNames(edo)).toEqual(generateNoteNames(12));
        }
    );

    it.each([0, -5, NaN, 1.5, Infinity])(
        "uses 12-EDO for invalid EDO %p when resolving fallback note positions",
        edo => {
            expect(getEdoNoteNamePosition("D♭", edo)).toBe(1);
        }
    );

    it("preserves valid 19-EDO lookup positions", () => {
        expect(getEdoNoteNamePosition("D♭", 19)).toBe(2);
    });

    it.each([3, 6, 12, 19, 31])("produces no duplicate names for %i-EDO", edo => {
        const names = generateNoteNames(edo);
        expect(new Set(names).size).toBe(names.length);
    });

    it("starts every table at C and returns cached results consistently", () => {
        for (const edo of [3, 6, 12, 19]) {
            expect(generateNoteNames(edo)[0]).toBe("C");
            expect(generateNoteNames(edo)).toEqual(generateNoteNames(edo));
        }
    });
});

// ---------------------------------------------------------------------------
// parseNoteString
// ---------------------------------------------------------------------------
describe("parseNoteString", () => {
    // ── Happy-path: regex fast-path ─────────────────────────────────────────
    it("returns an empty note and NaN octave for non-string input", () => {
        for (const value of [440, true, {}, ["C4"], null, undefined]) {
            expect(parseNoteString(value)).toEqual(["", NaN]);
        }
    });

    it("parses a plain Western note (C4)", () => {
        expect(parseNoteString("C4")).toEqual(["C", 4]);
    });

    it("parses every natural Western letter with a mid-range octave", () => {
        for (const letter of ["C", "D", "E", "F", "G", "A", "B"]) {
            const result = parseNoteString(`${letter}4`);
            expect(result).toEqual([letter, 4]);
        }
    });

    // ── Accidentals ─────────────────────────────────────────────────────────

    it("parses a sharp accidental (#)", () => {
        expect(parseNoteString("C#4")).toEqual(["C#", 4]);
    });

    it("parses a flat accidental (b)", () => {
        expect(parseNoteString("Db4")).toEqual(["Db", 4]);
    });

    it("parses the double-sharp ASCII alias (x)", () => {
        // e.g. E double-sharp is written 'Ex' in MusicBlocks
        expect(parseNoteString("Ex4")).toEqual(["Ex", 4]);
    });

    it("parses a double-flat ASCII alias (bb)", () => {
        expect(parseNoteString("Fbb4")).toEqual(["Fbb", 4]);
    });

    it("parses the Unicode sharp (♯)", () => {
        expect(parseNoteString("C♯4")).toEqual(["C♯", 4]);
    });

    it("parses the Unicode flat (♭)", () => {
        expect(parseNoteString("D♭4")).toEqual(["D♭", 4]);
    });

    it("parses the Unicode double-sharp (𝄪)", () => {
        expect(parseNoteString("E𝄪4")).toEqual(["E𝄪", 4]);
    });

    it("parses the Unicode double-flat (𝄫)", () => {
        expect(parseNoteString("F𝄫4")).toEqual(["F𝄫", 4]);
    });

    it("parses the Unicode natural sign (♮)", () => {
        expect(parseNoteString("C♮4")).toEqual(["C♮", 4]);
    });

    // ── Octave edge cases ────────────────────────────────────────────────────

    it("handles octave 0 (lowest standard piano octave)", () => {
        expect(parseNoteString("A0")).toEqual(["A", 0]);
    });

    it("handles octave 8", () => {
        expect(parseNoteString("C8")).toEqual(["C", 8]);
    });

    it("handles a multi-digit octave (C10) via the regex path", () => {
        // The legacy single-char fallback would return ["C1", 0] — wrong.
        // The regex path must handle this correctly.
        expect(parseNoteString("C#10")).toEqual(["C#", 10]);
    });

    it("handles a negative octave (C-1)", () => {
        // Sub-zero octaves appear in generated microtonal projects.
        expect(parseNoteString("C-1")).toEqual(["C", -1]);
    });

    it("handles a negative octave with accidental (Db-1)", () => {
        expect(parseNoteString("Db-1")).toEqual(["Db", -1]);
    });

    // ── Solfege note names ───────────────────────────────────────────────────

    it("parses 'do' (solfege)", () => {
        expect(parseNoteString("do4")).toEqual(["do", 4]);
    });

    it("parses 're' (solfege)", () => {
        expect(parseNoteString("re4")).toEqual(["re", 4]);
    });

    it("parses 'mi' (solfege)", () => {
        expect(parseNoteString("mi4")).toEqual(["mi", 4]);
    });

    it("parses 'fa' (solfege)", () => {
        expect(parseNoteString("fa4")).toEqual(["fa", 4]);
    });

    it("parses 'sol' (solfege)", () => {
        expect(parseNoteString("sol4")).toEqual(["sol", 4]);
    });

    it("parses 'la' (solfege)", () => {
        expect(parseNoteString("la4")).toEqual(["la", 4]);
    });

    it("parses 'ti' (solfege)", () => {
        expect(parseNoteString("ti4")).toEqual(["ti", 4]);
    });

    it("parses 'si' (solfege alias for 'ti')", () => {
        expect(parseNoteString("si4")).toEqual(["si", 4]);
    });

    it("parses 'ut' (historic solfege alias for 'do')", () => {
        expect(parseNoteString("ut4")).toEqual(["ut", 4]);
    });

    // ── Carnatic note names ──────────────────────────────────────────────────

    it("parses 'sa' (Carnatic)", () => {
        expect(parseNoteString("sa4")).toEqual(["sa", 4]);
    });

    it("parses 'ga' (Carnatic)", () => {
        expect(parseNoteString("ga4")).toEqual(["ga", 4]);
    });

    it("parses 'ma' (Carnatic)", () => {
        expect(parseNoteString("ma4")).toEqual(["ma", 4]);
    });

    it("parses 'pa' (Carnatic)", () => {
        expect(parseNoteString("pa4")).toEqual(["pa", 4]);
    });

    it("parses 'dha' (Carnatic)", () => {
        expect(parseNoteString("dha4")).toEqual(["dha", 4]);
    });

    it("parses 'ni' (Carnatic)", () => {
        expect(parseNoteString("ni4")).toEqual(["ni", 4]);
    });

    // ── Microtonal prefix stripping ──────────────────────────────────────────
    // NOTE: parseNoteString does NOT strip microtonal prefixes itself — that
    // is the responsibility of normalizeNoteAccidentals/stripMicrotonalPrefix
    // which callers invoke before parseNoteString. The regex's optional
    // leading [\^v]* group does match a leading ^ / v though, so this still
    // goes through the regex path, not the unparseable fallback below.

    it("parses a note with a leading microtonal prefix (^C4)", () => {
        const [name, oct] = parseNoteString("^C4");
        expect(oct).toBe(4);
        expect(name).toBe("^C");
    });

    // ── Unparseable input ─────────────────────────────────────────────────────
    // (#9045 removed the legacy last-character-as-octave guess: an input the
    // regex above doesn't recognize is returned unchanged with a NaN octave,
    // rather than silently chopping off what might not be an octave digit at
    // all. noteToPitchOctave/noteToFrequency below rely on this directly.)

    it("returns the whole string unchanged when it doesn't match the regex", () => {
        const [name, oct] = parseNoteString("?X5");
        expect(Number.isNaN(oct)).toBe(true);
        expect(name).toBe("?X5");
    });

    it("returns the whole string unchanged when the last char isn't a digit either", () => {
        const [name, oct] = parseNoteString("?XY");
        expect(Number.isNaN(oct)).toBe(true);
        expect(name).toBe("?XY");
    });

    // ── Empty / degenerate inputs ────────────────────────────────────────────

    it("handles an empty string without throwing", () => {
        const [name, oct] = parseNoteString("");
        expect(typeof name).toBe("string");
        expect(Number.isNaN(oct)).toBe(true);
    });

    it("handles a single-character string without throwing", () => {
        const [name, oct] = parseNoteString("C");
        expect(Number.isNaN(oct)).toBe(true);
        expect(name).toBe("C");
    });

    // ── Return type invariant ────────────────────────────────────────────────

    it("always returns a two-element array", () => {
        for (const input of ["C4", "do4", "sa4", "C#10", "C-1", "", "??"]) {
            const result = parseNoteString(input);
            expect(Array.isArray(result)).toBe(true);
            expect(result).toHaveLength(2);
        }
    });
});

// ---------------------------------------------------------------------------
// stripMicrotonalPrefix
// ---------------------------------------------------------------------------
describe("stripMicrotonalPrefix", () => {
    it("strips a single leading ^ (up-prefix)", () => {
        expect(stripMicrotonalPrefix("^C4")).toBe("C4");
    });

    it("strips a single leading v (down-prefix)", () => {
        expect(stripMicrotonalPrefix("vD4")).toBe("D4");
    });

    it("strips exactly two leading ^ characters", () => {
        expect(stripMicrotonalPrefix("^^C4")).toBe("C4");
    });

    it("strips exactly two leading v characters", () => {
        expect(stripMicrotonalPrefix("vvD4")).toBe("D4");
    });

    it("strips a mixed pair (^v)", () => {
        expect(stripMicrotonalPrefix("^vC4")).toBe("C4");
    });

    it("strips at most two — three carets leaves one behind", () => {
        // ^^^C4 → regex /^[v^]{1,2}/ removes the first two, leaving "^C4"
        expect(stripMicrotonalPrefix("^^^C4")).toBe("^C4");
    });

    it("does not strip anything from a plain note string", () => {
        expect(stripMicrotonalPrefix("C4")).toBe("C4");
    });

    it("does not alter a string starting with a letter", () => {
        expect(stripMicrotonalPrefix("Db4")).toBe("Db4");
    });

    it("returns an empty string unchanged", () => {
        expect(stripMicrotonalPrefix("")).toBe("");
    });

    it("returns a string of only carets with the first two removed", () => {
        // "^^^" → strips first 2, returns "^"
        expect(stripMicrotonalPrefix("^^^")).toBe("^");
    });
});
