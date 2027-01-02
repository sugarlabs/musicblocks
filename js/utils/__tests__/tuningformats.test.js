/**
 * @license
 * MusicBlocks v3.8.0
 * Copyright (C) 2026 Walter Bender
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

const {
    parseSclFile,
    parseKbmFile,
    serializeKbmFile,
    resolveKbmFrequency,
    parseModeJson,
    parseTemperamentJson,
    EDO_MIN,
    EDO_MAX
} = require("../tuningformats");

describe("parseSclFile", () => {
    it("parses a .scl file with mixed ratios and cents", () => {
        const content = [
            "! meanquar.scl",
            "!",
            "1/4-comma meantone scale",
            "3",
            "76.04900",
            "5/4",
            "2/1"
        ].join("\n");

        const result = parseSclFile(content);
        expect(result.description).toBe("1/4-comma meantone scale");
        expect(result.pitchCount).toBe(3);
        expect(result.pitches[0].cents).toBeCloseTo(76.049, 1);
        expect(result.pitches[1].ratio).toBeCloseTo(1.25, 4);
    });

    it.each(["12", "0012"])("preserves the numeric description %s", description => {
        const content = ["! numeric.scl", description, "2", "700.0", "1200.0"].join("\n");

        const result = parseSclFile(content);
        expect(result.description).toBe(description);
        expect(result.pitchCount).toBe(2);
        expect(result.pitches.map(p => p.cents)).toEqual([700, 1200]);
        expect(result.pitches[1].ratio).toBe(2);
    });

    it.each(["", " \t "])("preserves an empty description line %j", description => {
        const content = ["! empty-description.scl", description, "2", "700.0", "1200.0"].join("\n");

        const result = parseSclFile(content);
        expect(result.description).toBe("");
        expect(result.pitchCount).toBe(2);
        expect(result.pitches.map(p => p.cents)).toEqual([700, 1200]);
    });

    it("parses a Scala file with CR-only line endings", () => {
        const content = ["! fifth.scl", "Fifth", "2", "3/2", "2/1"].join("\r");
        const result = parseSclFile(content);

        expect(result.description).toBe("Fifth");
        expect(result.pitches.map(p => p.ratio)).toEqual([1.5, 2]);
    });

    it("preserves a numeric description with comments, blank data lines and CRLF", () => {
        const content = [
            "! numeric.scl",
            " \t! header comment",
            "0012",
            "! between description and count",
            "",
            " 2 ",
            "! before pitches",
            "700.0 G",
            " \t ",
            "! between pitches",
            "1200.0 octave",
            "! after pitches",
            ""
        ].join("\r\n");

        const result = parseSclFile(content);
        expect(result.description).toBe("0012");
        expect(result.pitchCount).toBe(2);
        expect(result.pitches.map(p => p.cents)).toEqual([700, 1200]);
    });

    it.each(["12", ""])("rejects a missing pitch count after description %j", description => {
        const content = ["! missing-count.scl", description, "! no count"].join("\n");
        expect(() => parseSclFile(content)).toThrow("missing pitch count");
    });

    it.each(["abc", "2.0", "-1", "0", "501"])(
        "rejects the invalid pitch count %s after a numeric description",
        count => {
            const content = ["! invalid-count.scl", "12", count, "700.0", "1200.0"].join("\n");
            expect(() => parseSclFile(content)).toThrow("invalid pitch count");
        }
    );

    it("rejects missing pitches after a numeric description", () => {
        const content = ["! short.scl", "12", "2", "700.0"].join("\n");
        expect(() => parseSclFile(content)).toThrow("Invalid .scl file: expected 2 pitches, got 1");
    });

    it("rejects surplus pitches after a numeric description", () => {
        const content = ["! surplus.scl", "12", "2", "700.0", "1200.0", "1300.0"].join("\n");
        expect(() => parseSclFile(content)).toThrow(
            "Invalid .scl file: expected 2 pitches, got more"
        );
    });

    it("throws on empty content", () => {
        expect(() => parseSclFile("")).toThrow();
    });

    it.each([
        "1228800.0",
        "-1291200.0",
        "9".repeat(309),
        "9".repeat(309) + "/2",
        "1/" + "9".repeat(309),
        "9".repeat(309) + "/" + "9".repeat(309)
    ])("rejects a pitch that converts to a non-finite or zero ratio (%#)", pitch => {
        const content = ["Scale", "2", "3/2", pitch].join("\n");
        expect(() => parseSclFile(content)).toThrow("invalid ratio");
    });

    it("keeps representable ratios below unison", () => {
        const result = parseSclFile("Scale\n2\n-1200.0\n3/4");
        expect(result.pitches.map(p => p.ratio)).toEqual([0.5, 0.75]);
    });

    it("parses .scl with integer ratios", () => {
        const content = ["! test.scl", "!", "Test", "3", "3/2", "5/4", "2/1"].join("\n");
        const result = parseSclFile(content);
        expect(result.pitchCount).toBe(3);
        expect(result.pitches[0].ratio).toBeCloseTo(1.5, 4);
        expect(result.pitches[1].ratio).toBeCloseTo(1.25, 4);
    });

    it("parses .scl with cents values (decimals)", () => {
        const content = ["! cents.scl", "!", "Cents test", "2", "100.00", "200.00"].join("\n");
        const result = parseSclFile(content);
        expect(result.pitchCount).toBe(2);
        expect(result.pitches[0].cents).toBeCloseTo(100, 1);
        expect(result.pitches[1].cents).toBeCloseTo(200, 1);
    });

    it("rejects pitch count > 500", () => {
        const content = ["! big.scl", "!", "Big", "501", "100"].join("\n");
        expect(() => parseSclFile(content)).toThrow("invalid pitch count");
    });

    it("rejects non-numeric pitch count", () => {
        const content = ["! bad.scl", "!", "Bad", "abc"].join("\n");
        expect(() => parseSclFile(content)).toThrow("invalid pitch count");
    });

    it("treats a bare integer pitch as a ratio per the Scala spec", () => {
        const content = ["! oct.scl", "!", "Octave", "1", "2"].join("\n");
        const result = parseSclFile(content);
        expect(result.pitchCount).toBe(1);
        expect(result.pitches[0].ratio).toBeCloseTo(2, 10);
        expect(result.pitches[0].cents).toBeCloseTo(1200, 6);
    });

    it("ignores text after a valid pitch value per the Scala spec", () => {
        const content = [
            "! labels.scl",
            "!",
            "Labelled",
            "4",
            " 100.0 C#",
            " 5/4   E\\",
            "3/2\tG",
            "2 octave"
        ].join("\n");
        const result = parseSclFile(content);
        expect(result.pitchCount).toBe(4);
        expect(result.pitches[0].cents).toBeCloseTo(100, 6);
        expect(result.pitches[1].ratio).toBeCloseTo(1.25, 10);
        expect(result.pitches[2].ratio).toBeCloseTo(1.5, 10);
        expect(result.pitches[3].ratio).toBeCloseTo(2, 10);
    });

    it("skips comment lines between the pitch count and the pitch values", () => {
        const content = [
            "! meanquar.scl",
            "!",
            "1/4-comma meantone scale",
            " 3",
            "!",
            " 76.04900",
            "   ! an indented comment between pitches",
            " 5/4",
            " 2/1"
        ].join("\n");
        const result = parseSclFile(content);
        expect(result.pitchCount).toBe(3);
        expect(result.pitches).toHaveLength(3);
        expect(result.pitches[0].cents).toBeCloseTo(76.049, 3);
        expect(result.pitches[1].ratio).toBeCloseTo(1.25, 10);
        expect(result.pitches[2].ratio).toBeCloseTo(2, 10);
    });

    it("skips a comment line between the description and the pitch count", () => {
        const content = ["! note.scl", "Note", "! a comment", "2", "3/2", "2/1"].join("\n");
        const result = parseSclFile(content);
        expect(result.description).toBe("Note");
        expect(result.pitchCount).toBe(2);
        expect(result.pitches[0].ratio).toBeCloseTo(1.5, 10);
    });

    it("does not count a comment line as a pitch value", () => {
        const content = ["! short.scl", "!", "Short", "3", "100.0", "!", "2/1"].join("\n");
        expect(() => parseSclFile(content)).toThrow("Invalid .scl file: expected 3 pitches, got 2");
    });

    it("rejects a cents unit on a number without a decimal point", () => {
        const content = ["! unit.scl", "!", "Unit", "1", "2cents"].join("\n");
        expect(() => parseSclFile(content)).toThrow(
            "Invalid .scl file: invalid cents value: 2cents"
        );
    });

    it("still accepts a trailing cents unit", () => {
        const content = [
            "! unit.scl",
            "!",
            "Unit",
            "3",
            "100.0 cents",
            "200.0cents",
            "300.0cents D#"
        ].join("\n");
        const result = parseSclFile(content);
        expect(result.pitches[0].cents).toBeCloseTo(100, 6);
        expect(result.pitches[1].cents).toBeCloseTo(200, 6);
        expect(result.pitches[2].cents).toBeCloseTo(300, 6);
    });

    it("still rejects an invalid pitch value followed by text", () => {
        const content = ["! bad.scl", "!", "Bad", "1", "abc 100.0"].join("\n");
        expect(() => parseSclFile(content)).toThrow("invalid pitch value: abc");
    });

    it("still rejects a negative ratio followed by text", () => {
        const content = ["! neg.scl", "!", "Neg", "1", "-3/2 G"].join("\n");
        expect(() => parseSclFile(content)).toThrow("invalid ratio: -3/2");
    });
});

describe("parseModeJson", () => {
    it("round-trips exactly", () => {
        const pattern = [2, 2, 1, 2, 2, 2, 1];
        const json = JSON.stringify({ name: "major", edo: 12, pattern }, null, 2);
        const def = parseModeJson(json);
        expect(def).toEqual({ name: "major", edo: 12, pattern });
    });

    it("defaults name to empty string when missing", () => {
        const json = JSON.stringify({ edo: 12, pattern: [2, 2, 1, 2, 2, 2, 1] });
        const def = parseModeJson(json);
        expect(def.name).toBe("");
    });

    it("strict-rejects bad structure", () => {
        expect(() => parseModeJson("not json")).toThrow("Invalid JSON");
        expect(() =>
            parseModeJson(JSON.stringify({ name: "bad", edo: 12, pattern: [2, 2, 1] }, null, 2))
        ).toThrow("does not sum to edo");
        expect(() =>
            parseModeJson(JSON.stringify({ name: "bad", edo: 4, pattern: [2, 2] }, null, 2))
        ).toThrow("invalid edo");
        expect(() =>
            parseModeJson(JSON.stringify({ name: "bad", edo: 12, pattern: [2, 0, 10] }, null, 2))
        ).toThrow("invalid pattern");
    });

    it("rejects negative step values", () => {
        const json = JSON.stringify({ edo: 12, pattern: [-1, 13] });
        expect(() => parseModeJson(json)).toThrow("invalid pattern");
    });

    it("rejects array as root", () => {
        expect(() => parseModeJson(JSON.stringify([1, 2, 3]))).toThrow("expected an object");
    });
});

describe("parseTemperamentJson", () => {
    it("parses a valid temperament JSON with all fields", () => {
        const pitchNumber = 12;
        const ratios = Array.from({ length: 13 }, (_, i) => Math.pow(2, i / 12));
        const interval = [
            "perfect 1",
            "minor 2",
            "major 2",
            "minor 3",
            "major 3",
            "perfect 4",
            "augmented 4",
            "perfect 5",
            "minor 6",
            "major 6",
            "minor 7",
            "major 7",
            "perfect 8"
        ];
        const json = JSON.stringify(
            { name: "custom1", pitchNumber, referencePitch: "C4", interval, ratios },
            null,
            2
        );
        const def = parseTemperamentJson(json);
        expect(def).toEqual({
            name: "custom1",
            pitchNumber,
            referencePitch: "C4",
            interval,
            ratios
        });
    });

    it("rejects invalid JSON, ratios, and interval", () => {
        expect(() => parseTemperamentJson("not json")).toThrow("Invalid JSON file:");
        expect(() =>
            parseTemperamentJson(JSON.stringify({ pitchNumber: 12, ratios: [1, 2] }))
        ).toThrow("invalid ratios");
        const mk = ratios => JSON.stringify({ pitchNumber: 2, ratios });
        expect(() => parseTemperamentJson(mk([1, "1.25", 2]))).toThrow("invalid ratios");
        expect(() => parseTemperamentJson(mk([1, 0, 2]))).toThrow("invalid ratios");
        expect(() => parseTemperamentJson(mk([1, 1.5, 1.25]))).toThrow("invalid ratios");
        const base = { pitchNumber: 2, ratios: [1, 1.25, 2] };
        expect(() =>
            parseTemperamentJson(
                JSON.stringify({ ...base, interval: ["perfect 1", 2, "perfect 8"] })
            )
        ).toThrow("invalid interval");
        expect(() =>
            parseTemperamentJson(JSON.stringify({ ...base, interval: ["perfect 1", "perfect 8"] }))
        ).toThrow("invalid interval");
    });
});

describe("Scala .kbm support", () => {
    it("parses a 0-size linear .kbm file with comments and CRLF", () => {
        const content = [
            "! Linear A4=432Hz mapping",
            "0",
            "0",
            "127",
            "60",
            "69",
            "432.0",
            "12"
        ].join("\r\n");

        const kbm = parseKbmFile(content);
        expect(kbm).toEqual({
            mapSize: 0,
            firstMidiNote: 0,
            lastMidiNote: 127,
            middleNote: 60,
            referenceNote: 69,
            referenceFrequency: 432,
            formalOctave: 12,
            mapping: []
        });
    });

    it("parses an explicit mapping with unmapped 'x' keys and inline comments", () => {
        const content = [
            "! 7-note diatonic white-key mapping",
            "12",
            "21",
            "108",
            "60 C4",
            "69 A4",
            "440.0 Hz",
            "7",
            "0",
            "x",
            "1",
            "x",
            "2",
            "3",
            "x",
            "4",
            "x",
            "5",
            "x",
            "6"
        ].join("\n");

        const kbm = parseKbmFile(content);
        expect(kbm.mapSize).toBe(12);
        expect(kbm.formalOctave).toBe(7);
        expect(kbm.mapping).toEqual([0, null, 1, null, 2, 3, null, 4, null, 5, null, 6]);
    });

    it("rejects invalid .kbm files (empty, missing headers, inverted MIDI range, bad freq, wrong entry count)", () => {
        expect(() => parseKbmFile("")).toThrow("empty content");
        expect(() => parseKbmFile("0\n0\n127")).toThrow("at least 7 header lines");
        expect(() => parseKbmFile("0\n70\n60\n60\n69\n440\n12")).toThrow(
            "last MIDI note is less than first MIDI note"
        );
        expect(() => parseKbmFile("0\n0\n127\n60\n69\n-440\n12")).toThrow(
            "reference frequency must be positive"
        );
        expect(parseKbmFile("2\n0\n127\n60\n69\n440\n12\n0").mapping).toEqual([0, null]);
        expect(() => parseKbmFile("1\n0\n127\n60\n69\n440\n12\n0\n1")).toThrow(
            "expected 1 mapping entries, got more"
        );
        expect(() => parseKbmFile("1\n0\n127\n60\n69\n440\n12\nbad")).toThrow(
            "invalid mapping entry"
        );
    });

    it("serializes and round-trips .kbm definitions including unmapped keys", () => {
        const def = {
            mapSize: 4,
            firstMidiNote: 36,
            lastMidiNote: 96,
            middleNote: 60,
            referenceNote: 69,
            referenceFrequency: 415,
            formalOctave: 3,
            mapping: [0, null, 1, 2]
        };
        const text = serializeKbmFile(def, "Baroque 415Hz");
        expect(text).toContain("! Baroque 415Hz");
        expect(parseKbmFile(text)).toEqual(def);
    });

    it("resolves frequencies accurately for A4=432Hz and unmapped/out-of-range keys", () => {
        const scl = parseSclFile(
            [
                "12-EDO",
                "12",
                "100.0",
                "200.0",
                "300.0",
                "400.0",
                "500.0",
                "600.0",
                "700.0",
                "800.0",
                "900.0",
                "1000.0",
                "1100.0",
                "1200.0"
            ].join("\n")
        );
        const kbm = parseKbmFile("0\n21\n108\n60\n69\n432\n12");

        const a4 = resolveKbmFrequency(kbm, scl.pitches, 69);
        expect(a4.frequency).toBeCloseTo(432, 6);

        const c4 = resolveKbmFrequency(kbm, scl.pitches, 60);
        expect(c4.frequency).toBeCloseTo(432 * Math.pow(2, -9 / 12), 6);

        expect(resolveKbmFrequency(kbm, scl.pitches, 10)).toBeNull();

        const mappedKbm = parseKbmFile("2\n0\n127\n60\n60\n256\n1\n0\nx");
        expect(resolveKbmFrequency(mappedKbm, scl.pitches, 60).frequency).toBeCloseTo(256, 6);
        expect(resolveKbmFrequency(mappedKbm, scl.pitches, 61)).toBeNull();
    });

    it("pads omitted trailing unmapped keys with null per Scala .kbm spec", () => {
        const whiteKeysKbm = parseKbmFile(
            [
                "12",
                "0",
                "127",
                "60",
                "69",
                "440.0",
                "12",
                "0",
                "x",
                "2",
                "x",
                "4",
                "5",
                "x",
                "7",
                "x",
                "9"
            ].join("\n")
        );
        expect(whiteKeysKbm.mapping).toEqual([
            0,
            null,
            2,
            null,
            4,
            5,
            null,
            7,
            null,
            9,
            null,
            null
        ]);
    });

    it("steps through full scale without wrapping at formalOctave for linear (size 0) maps", () => {
        const nineteenEdoLines = ["19-EDO", "19"];
        for (let i = 1; i <= 19; i++) {
            nineteenEdoLines.push(((i * 1200) / 19).toFixed(6));
        }
        const scl19 = parseSclFile(nineteenEdoLines.join("\n"));
        const linearKbm = parseKbmFile("0\n0\n127\n60\n69\n432\n12");

        expect(resolveKbmFrequency(linearKbm, scl19.pitches, 69).degree).toBe(9);
        expect(resolveKbmFrequency(linearKbm, scl19.pitches, 69).frequency).toBeCloseTo(432, 6);
        expect(resolveKbmFrequency(linearKbm, scl19.pitches, 71).degree).toBe(11);
        expect(resolveKbmFrequency(linearKbm, scl19.pitches, 72).degree).toBe(12);
        expect(resolveKbmFrequency(linearKbm, scl19.pitches, 72).frequency).toBeCloseTo(
            432 * Math.pow(2, 3 / 19),
            4
        );
        expect(resolveKbmFrequency(linearKbm, scl19.pitches, 73).degree).toBe(13);
        expect(resolveKbmFrequency(linearKbm, scl19.pitches, 59).frequency).toBeCloseTo(
            432 * Math.pow(2, -10 / 19),
            4
        );
    });
});
