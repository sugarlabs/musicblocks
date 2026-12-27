/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2014-2026 Walter Bender
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { TextEncoder } = require("util");

global.TextEncoder = TextEncoder;
global._ = jest.fn(str => str);
global.window = { btoa: str => Buffer.from(str, "binary").toString("base64") };

const rhythm = require("../musicutils-rhythm");
const constants = require("../musicutils-constants");
const musicutils = require("../musicutils");

const readSource = name => fs.readFileSync(path.join(__dirname, "..", name), "utf8");

describe("musicutils-rhythm", () => {
    it("reduces a fraction to its lowest terms", () => {
        // toFraction and isInt used to live here too; they moved to utils-logic.js
        // (see js/utils/__tests__/utils-logic.test.js) since they are pure math with no
        // MusicBlocks-specific meaning, unlike reducedFraction's HTML/NSYMBOLS display.
        expect(rhythm.reducedFraction(4, 8)).toContain("2");
        expect(rhythm.reducedFraction(3, 9)).toContain("3");
    });

    it("handles decimal inputs without floating-point modulo drift", () => {
        expect(rhythm.reducedFraction(0.1, 0.3)).toBe("1<br>&mdash;<br>3<br><br>");
        expect(rhythm.reducedFraction(0.5, 1)).toBe(
            "1<br>&mdash;<br>2<br>" + constants.NSYMBOLS[2]
        );
        expect(rhythm.reducedFraction(1.5, 2.5)).toBe("3<br>&mdash;<br>5<br><br>");
        expect(rhythm.reducedFraction(0.3, 1)).toBe("3<br>&mdash;<br>10<br><br>");
        expect(rhythm.reducedFraction(0, 0.5)).toBe("0<br>&mdash;<br>1<br><br>");
        expect(rhythm.reducedFraction(0.5, 0)).toBe("1<br>&mdash;<br>0<br><br>");
        expect(rhythm.reducedFraction(-0.5, 1)).toBe("1<br>&mdash;<br>-2<br><br>");
    });

    it("falls back instead of crashing on a non-finite or zero note-value pair", () => {
        // The Euclid loop inside reducedFraction never terminates on a NaN
        // operand, so Phrase Maker / Rhythm Ruler renders hit a RangeError.
        expect(() => rhythm.reducedFraction(3, NaN)).not.toThrow();
        expect(() => rhythm.reducedFraction(NaN, 2)).not.toThrow();
        expect(() => rhythm.reducedFraction(Infinity, 2)).not.toThrow();
        expect(() => rhythm.reducedFraction(2, Infinity)).not.toThrow();
        expect(rhythm.reducedFraction(3, NaN)).toBe("0<br>&mdash;<br>1<br><br>");
        expect(rhythm.reducedFraction(Infinity, 2)).toBe("0<br>&mdash;<br>1<br><br>");
        expect(rhythm.reducedFraction(2, Infinity)).toBe("0<br>&mdash;<br>1<br><br>");
        expect(rhythm.reducedFraction(0, 0)).toBe("0<br>&mdash;<br>1<br><br>");
        expect(rhythm.calcNoteValueToDisplay(NaN, 2)).not.toContain("NaN");
        expect(rhythm.calcNoteValueToDisplay(2, NaN)).not.toContain("NaN");
        expect(rhythm.calcNoteValueToDisplay(0, 0)).not.toContain("NaN");
        // Ordinary values are unchanged.
        expect(rhythm.reducedFraction(4, 8)).toContain("2");
        expect(rhythm.calcNoteValueToDisplay(4, 2)).toContain("2");
    });

    it("ignores floating-point noise in a duration", () => {
        expect(rhythm.durationToNoteValue(6.0000000000001)).toEqual([1, 0, [3, 2], 4]);
        expect(rhythm.durationToNoteValue(1.5000000000001)).toEqual([1, 0, [3, 0.5], 1]);
        expect(rhythm.durationToNoteValue(4.0000000000001)).toEqual([4, 0, null]);
    });

    it("returns a safe quarter-note fallback for non-positive or non-finite durations", () => {
        for (const invalid of [0, -6, NaN, Infinity, -Infinity, null, undefined, "4"]) {
            expect(rhythm.durationToNoteValue(invalid)).toEqual([4, 0, null]);
        }
    });

    describe("plainUnwritableTuplets", () => {
        beforeAll(() => {
            global.NOTATIONDURATION = 1;
            global.NOTATIONDOTCOUNT = 2;
            global.NOTATIONTUPLETVALUE = 3;
        });

        const row = duration => {
            const [noteValue, dotCount, tuplet, roundDown] = rhythm.durationToNoteValue(duration);
            return [["G4"], noteValue, dotCount, tuplet, roundDown, -1, false, null];
        };
        const plain = (duration, maxCount = 32) =>
            rhythm.plainUnwritableTuplets([row(duration)], maxCount)[0];

        it("uses the nearest note value, not the one below", () => {
            expect(plain(2.006018054162).slice(1, 4)).toEqual([2, 0, null]);
            expect(plain(1.994017946161).slice(1, 4)).toEqual([2, 0, null]);
        });

        it("uses a dotted note when that is nearest", () => {
            expect(plain(2.7).slice(1, 4)).toEqual([4, 1, null]);
        });

        it("writes a note of two whole notes as a breve", () => {
            expect(plain(0.5).slice(1, 4)).toEqual([0.5, 0, null]);
        });

        it("replaces a tuplet above the exporter's limit", () => {
            expect(plain(625, 32).slice(1, 4)).toEqual([128, 0, null]);
            expect(plain(9, 9)[3]).toEqual([9, 1]);
            expect(plain(11, 9)[3]).toBeNull();
            expect(plain(11, 32)[3]).toEqual([11, 1]);
            expect(plain(33, 32)[3]).toBeNull();
        });

        it("keeps whole tuplets and everything else as they are", () => {
            const staging = [row(1.5), row(3), row(6), row(4), "meter", 4, 4];
            expect(rhythm.plainUnwritableTuplets(staging, 9)).toEqual(staging);
        });

        it("does not change the staging it is given, which mxml.js also reads", () => {
            const staging = [row(2.7)];
            const tuplet = staging[0][3];
            rhythm.plainUnwritableTuplets(staging, 9);
            expect(staging[0][3]).toBe(tuplet);
        });
    });

    it("converts durations to note values and rhythm-block factors", () => {
        expect(rhythm.durationToNoteValue(0.25)).toEqual([1, 0, [0.5, 0.5], 1]);
        expect(rhythm.durationToNoteValue(0.75)).toEqual([1, 0, [1.5, 0.5], 1]);
        expect(rhythm.convertFactor(0.25)).toBe("4");
        expect(rhythm.convertFactor(0.125)).toBe("8");
        expect(rhythm.convertFactor(4)).toBeNull();
    });

    it("builds the display string for a note's numerator and denominator", () => {
        expect(rhythm.calcNoteValueToDisplay(4, 0)).toContain("0");
        expect(rhythm.calcNoteValueToDisplay(4, 0)).toContain("1");
        expect(rhythm.calcNoteValueToDisplay(4, 1)).toContain("1");
        expect(rhythm.calcNoteValueToDisplay(4, 1)).toContain("4");
    });

    describe("calcNoteValueToDisplay dotted notes", () => {
        // The symbol and its dots describe the whole fraction shown beside them:
        // a dotted quarter lasts 3/8, a double-dotted half 7/8.
        const { NSYMBOLS } = require("../musicutils-constants");
        const WHOLE = NSYMBOLS[1];
        const HALF = NSYMBOLS[2];
        const QUARTER = NSYMBOLS[4];
        const EIGHTH = NSYMBOLS[8];
        const SIXTEENTH = NSYMBOLS[16];
        const shown = (num, den, symbol) => num + "<br>&mdash;<br>" + den + "<br>" + symbol;

        it("marks a duration that is exactly a dotted note", () => {
            expect(rhythm.calcNoteValueToDisplay(8, 3)).toBe(shown(3, 8, QUARTER + "."));
            expect(rhythm.calcNoteValueToDisplay(4, 3)).toBe(shown(3, 4, HALF + "."));
            expect(rhythm.calcNoteValueToDisplay(16, 3)).toBe(shown(3, 16, EIGHTH + "."));
        });

        it("marks a duration that is exactly a double-dotted note", () => {
            expect(rhythm.calcNoteValueToDisplay(16, 7)).toBe(shown(7, 16, QUARTER + ".."));
            expect(rhythm.calcNoteValueToDisplay(4, 7)).toBe(shown(7, 4, WHOLE + ".."));
        });

        it("prefers two dots over a truncated one-dot match", () => {
            // 7/8 is a double-dotted half. Truncating 8/7 * 1.5 to 1 labelled it a
            // dotted whole note, which lasts 3/2.
            expect(rhythm.calcNoteValueToDisplay(8, 7)).toBe(shown(7, 8, HALF + ".."));
        });

        it("counts the notes of a duration that is not a dotted note", () => {
            // Neither 5/8 nor 9/16 is a dotted note: 8/5 * 1.5 and 16/9 * 1.5 only
            // truncate to a half note, whose dotted value is 3/4. The plain fraction
            // names the note it counts, so 5/8 is five eighth notes.
            expect(rhythm.calcNoteValueToDisplay(8, 5)).toBe(shown(5, 8, EIGHTH));
            expect(rhythm.calcNoteValueToDisplay(16, 9)).toBe(shown(9, 16, SIXTEENTH));
            // A denominator with no note symbol gets none.
            expect(rhythm.calcNoteValueToDisplay(5, 4)).toBe("4<br>&mdash;<br>5<br><br>");
        });

        it("reduces a note value that arrives as a float", () => {
            // The note block and the tie in both widgets divide to get the note
            // value, so the widgets call this with (float, 1). reducedFraction
            // cannot reduce a float: its Euclid loop needs whole numbers.
            expect(rhythm.calcNoteValueToDisplay(1 / 0.625, 1)).toBe(shown(5, 8, EIGHTH));
            expect(rhythm.calcNoteValueToDisplay(1 / (0.25 + 0.125), 1)).toBe(
                shown(3, 8, QUARTER + ".")
            );
            expect(rhythm.calcNoteValueToDisplay(1 / 0.875, 1)).toBe(shown(7, 8, HALF + ".."));
        });

        it("reduces the note values from the bug report", () => {
            // A note of value 3. The float note value used to give a 16 digit ratio.
            expect(rhythm.calcNoteValueToDisplay(1 / 3, 1)).toBe(shown(3, 1, WHOLE));
            // Fifteen thirty-seconds tied together, which is not a dotted note.
            expect(rhythm.calcNoteValueToDisplay(32 / 15, 1)).toBe("15<br>&mdash;<br>32<br><br>");
            // A tuplet of five sixteenths. 16/5 * 1.5 truncates to a quarter note,
            // whose dotted value is 3/8, so this used to be marked as dotted.
            expect(rhythm.calcNoteValueToDisplay(16, 5)).toBe(shown(5, 16, SIXTEENTH));
        });
    });

    describe("getMeasurePosition", () => {
        const singer = overrides => ({
            pickup: 0,
            beatsPerMeasure: 4,
            noteValuePerBeat: 4,
            meterAnchor: null,
            ...overrides
        });

        it("counts beats and measures from the start without a meter change", () => {
            expect(rhythm.getMeasurePosition(singer(), 0)).toEqual({
                beat: 1,
                measure: 1,
                timeLeftInMeasure: 1,
                beats: 0
            });
            expect(rhythm.getMeasurePosition(singer(), 1.25)).toEqual({
                beat: 2,
                measure: 2,
                timeLeftInMeasure: 0.75,
                beats: 5
            });
        });

        it("reports the time left until the pickup ends", () => {
            expect(rhythm.getMeasurePosition(singer({ pickup: 0.25 }), 0)).toEqual({
                beat: 0,
                measure: 0,
                timeLeftInMeasure: 0.25,
                beats: 0
            });
            expect(rhythm.getMeasurePosition(singer({ pickup: 0.25 }), 0.25)).toEqual({
                beat: 1,
                measure: 1,
                timeLeftInMeasure: 1,
                beats: 0
            });
        });

        it("starts the first measure right after a pickup that has no exact float", () => {
            // A quarter note after a triplet eighth starts at 1/3 - 1/4, a hair under 1/12.
            expect(1 / 3 - 1 / 4).toBeLessThan(1 / 12);
            expect(rhythm.getMeasurePosition(singer({ pickup: 1 / 12 }), 1 / 3 - 1 / 4)).toEqual({
                beat: 1,
                measure: 1,
                timeLeftInMeasure: 1,
                beats: 0
            });
        });

        it("takes a moment just short of the pickup's end as its end", () => {
            const position = rhythm.getMeasurePosition(singer({ pickup: 1 / 12 }), 1 / 12 - 5e-10);
            expect(position).toEqual({ beat: 1, measure: 1, timeLeftInMeasure: 1, beats: 0 });
        });

        it("counts from the latest meter change", () => {
            // Three beats of 3/4, then 4/4 from measure 2.
            const s = singer({ meterAnchor: { wholeNotes: 0.75, measures: 1, beats: 3 } });
            expect(rhythm.getMeasurePosition(s, 0.75)).toEqual({
                beat: 1,
                measure: 2,
                timeLeftInMeasure: 1,
                beats: 3
            });
            // Three beats of 3/4 plus five of 4/4.
            expect(rhythm.getMeasurePosition(s, 2)).toEqual({
                beat: 2,
                measure: 3,
                timeLeftInMeasure: 0.75,
                beats: 8
            });
        });

        it("does not read float error as a sliver of a beat", () => {
            const position = rhythm.getMeasurePosition(singer(), 0.7 + 0.1 + 0.2);
            expect(position.beat).toBe(1);
            expect(position.measure).toBe(2);
            expect(position.timeLeftInMeasure).toBe(1);
        });
    });

    describe("getMeterAnchor", () => {
        const singer = (notesPlayed, overrides) => ({
            notesPlayed,
            pickup: 0,
            beatsPerMeasure: 3,
            noteValuePerBeat: 4,
            meterAnchor: null,
            ...overrides
        });

        it("anchors a change on a barline after the measures before it", () => {
            expect(rhythm.getMeterAnchor(singer([3, 4]))).toEqual({
                wholeNotes: 0.75,
                measures: 1,
                beats: 3
            });
        });

        it("counts a measure the change cuts short", () => {
            expect(rhythm.getMeterAnchor(singer([1, 4]))).toEqual({
                wholeNotes: 0.25,
                measures: 1,
                beats: 1
            });
        });

        it("builds on an earlier meter change", () => {
            const s = singer([7, 4], {
                beatsPerMeasure: 4,
                meterAnchor: { wholeNotes: 0.75, measures: 1, beats: 3 }
            });
            // Three beats of 3/4 plus four of 4/4.
            expect(rhythm.getMeterAnchor(s)).toEqual({ wholeNotes: 1.75, measures: 2, beats: 7 });
        });

        it("counts beats in each meter's own beat value", () => {
            // Four quarter-note beats of 4/4, then 6/8 from 1.0: 0.375 more is three eighths.
            const s = singer([11, 8], {
                beatsPerMeasure: 6,
                noteValuePerBeat: 8,
                meterAnchor: { wholeNotes: 1, measures: 1, beats: 4 }
            });
            expect(rhythm.getMeasurePosition(s, 11 / 8).beats).toBe(7);
        });

        it("does not anchor before the pickup ends", () => {
            expect(rhythm.getMeterAnchor(singer([0, 1]))).toBeNull();
            expect(rhythm.getMeterAnchor(singer([1, 4], { pickup: 0.25 }))).toBeNull();
        });
    });

    describe("saveMeterState / restoreMeterState", () => {
        it("puts back the meter, pickup, anchor and default strong beats", () => {
            const anchor = { wholeNotes: 0.75, measures: 1 };
            const singer = {
                beatsPerMeasure: 4,
                noteValuePerBeat: 4,
                pickup: 0,
                meterAnchor: anchor,
                beatList: [1, 3],
                defaultStrongBeats: true,
                notesPlayed: [1, 1]
            };
            const saved = rhythm.saveMeterState(singer);

            Object.assign(singer, {
                beatsPerMeasure: 6,
                noteValuePerBeat: 8,
                pickup: 0.125,
                meterAnchor: { wholeNotes: 2, measures: 3 },
                defaultStrongBeats: false,
                notesPlayed: [2, 1]
            });
            singer.beatList.push(4);
            rhythm.restoreMeterState(singer, saved);

            expect(singer).toEqual({
                beatsPerMeasure: 4,
                noteValuePerBeat: 4,
                pickup: 0,
                meterAnchor: anchor,
                beatList: [1, 3],
                defaultStrongBeats: true,
                notesPlayed: [2, 1]
            });
            // The saved copy survives another restore.
            singer.beatList.push(5);
            rhythm.restoreMeterState(singer, saved);
            expect(singer.beatList).toEqual([1, 3]);
        });
    });

    it("is still reachable through musicutils.js for callers that require it", () => {
        for (const name of Object.keys(rhythm)) {
            if (name === "MusicUtilsRhythm") continue;
            expect(musicutils[name]).toBe(rhythm[name]);
        }
    });

    it("exports every function the file declares", () => {
        const source = readSource("musicutils-rhythm.js");
        const declared = [...source.matchAll(/^var (\w+) =/gm)]
            .map(match => match[1])
            .filter(name => name !== "MusicUtilsRhythm");
        expect(Object.keys(rhythm).sort()).toEqual(declared.sort());
    });

    it("does not define anything that musicutils.js also defines", () => {
        const remaining = readSource("musicutils.js");
        for (const name of Object.keys(rhythm)) {
            expect(remaining).not.toMatch(new RegExp(`^(const|let|var|function) ${name}\\b`, "m"));
        }
    });

    describe("loaded as classic scripts, the way the browser does", () => {
        const order = [
            "utils-logic.js",
            "musicutils-constants.js",
            "musicutils-i18n.js",
            "musicutils-temperament.js",
            "musicutils-pitch.js",
            "musicutils-lookups.js",
            "musicutils-rhythm.js",
            "musicutils-solfege.js",
            "musicutils-modewheel.js",
            "musicutils-modecore.js",
            "musicutils-pitchscale.js",
            "musicutils-buildscale.js",
            "musicutils-pitchinfo.js",
            "musicutils.js"
        ];
        const load = files => {
            const sandbox = {
                TextEncoder,
                _: value => value,
                DRUMNAMES: [],
                NOISENAMES: [],
                VOICENAMES: [],
                CUSTOMSAMPLES: [],
                isUnsafeObjectKey: () => false,
                localStorage: { getItem: () => null },
                window: { btoa: value => Buffer.from(value, "binary").toString("base64") }
            };
            vm.createContext(sandbox);
            files.forEach(file => vm.runInContext(readSource(file), sandbox, { filename: file }));
            return sandbox;
        };

        it("loads between the lookups module and musicutils.js without errors", () => {
            expect(() => load(order)).not.toThrow();
        });

        it("leaves every function visible as a bare global", () => {
            const sandbox = load(order);
            for (const name of Object.keys(rhythm)) {
                if (name === "MusicUtilsRhythm") continue;
                expect(vm.runInContext(`typeof ${name}`, sandbox)).toBe("function");
            }
        });

        it("publishes the module object for the RequireJS shim", () => {
            const sandbox = load(order);
            expect(sandbox.window.MusicUtilsRhythm.reducedFraction(4, 8)).toContain("2");
        });
    });
});
