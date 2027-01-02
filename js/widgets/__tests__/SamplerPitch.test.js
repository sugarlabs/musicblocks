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

const SamplerPitch = require("../SamplerPitch.js");

const METHODS = [
    "_usePitch",
    "_useAccidental",
    "_useOctave",
    "_parseSamplePitch",
    "_calculateFrequency",
    "_updateSamplePitchValues",
    "setTimbre",
    "getPitchName"
];
const DEPS = {
    EXPORTACCIDENTALNAMES: ["𝄫", "♭", "", "♯", "𝄪"],
    ACCIDENTALNAMES: ["𝄫", "♭", "♮", "♯", "𝄪"],
    SOLFEGENAMES: ["do", "re", "mi", "fa", "sol", "la", "ti", "do"],
    PITCHNAMES: ["C", "D", "E", "F", "G", "A", "B"],
    MAJORSCALE: [0, 2, 4, 5, 7, 9, 11]
};

const makeWidget = (deps = DEPS) => {
    const widget = {};
    SamplerPitch.install.call(widget, deps);
    return widget;
};

describe("SamplerPitch", () => {
    test("install adds exactly the methods moved out of SampleWidget", () => {
        expect(Object.keys(makeWidget()).sort()).toEqual([...METHODS].sort());
    });

    test("each widget gets its own methods", () => {
        const first = makeWidget();
        const second = makeWidget();
        for (const name of METHODS) {
            expect(typeof first[name]).toBe("function");
            expect(first[name]).not.toBe(second[name]);
        }
    });

    beforeEach(() => {
        global.SHARP = "♯";
        global.FLAT = "♭";
        global.DOUBLESHARP = "𝄪";
        global.DOUBLEFLAT = "𝄫";
    });

    test("_usePitch, _useAccidental and _useOctave set the pitch centres", () => {
        const widget = makeWidget();
        widget._usePitch("la");
        widget._useAccidental("♯");
        widget._useOctave("5");
        expect([widget.pitchCenter, widget.accidentalCenter, widget.octaveCenter]).toEqual([
            5, 3, 5
        ]);
    });

    test("unknown names fall back to do and natural", () => {
        const widget = makeWidget();
        widget._usePitch("xx");
        widget._useAccidental("?");
        expect(widget.pitchCenter).toBe(0);
        expect(widget.accidentalCenter).toBe(2);
    });

    test("uses the constructor's solfege list, not a global one", () => {
        const widget = makeWidget({ ...DEPS, SOLFEGENAMES: ["la", "do"] });
        widget._usePitch("la");
        expect(widget.pitchCenter).toBe(0);
    });

    test("_calculateFrequency gives 440 Hz for A4 and 261 Hz for C4", () => {
        const widget = makeWidget();
        Object.assign(widget, { pitchCenter: 5, accidentalCenter: 2, octaveCenter: 4 });
        expect(widget._calculateFrequency()).toBe(440);
        Object.assign(widget, { pitchCenter: 0 });
        expect(widget._calculateFrequency()).toBe(261);
    });

    test("_calculateFrequency guards out-of-bounds pitchCenter and invalid EDO", () => {
        const widget = makeWidget();
        Object.assign(widget, { pitchCenter: -1, accidentalCenter: 2, octaveCenter: 4 });
        expect(widget._calculateFrequency()).toBe(261);
        Object.assign(widget, { pitchCenter: 99, accidentalCenter: NaN, octaveCenter: Infinity });
        expect(widget._calculateFrequency(0)).toBe(16);
        expect(widget._calculateFrequency(NaN)).toBe(16);
    });

    test("_parseSamplePitch reads the pitch, accidental and octave back", () => {
        const widget = makeWidget();
        Object.assign(widget, { samplePitch: "sol♭", sampleOctave: 3 });
        widget._parseSamplePitch();
        expect([widget.pitchCenter, widget.accidentalCenter, widget.octaveCenter]).toEqual([
            4, 1, 3
        ]);
    });

    test("_parseSamplePitch converts numeric-string sampleOctave before _calculateFrequency", () => {
        const widget = makeWidget();
        Object.assign(widget, { samplePitch: "la", sampleOctave: "4" });
        widget._parseSamplePitch();
        expect(widget.octaveCenter).toBe(4);
        expect(widget._calculateFrequency()).toBe(440);
    });

    test("_calculateFrequency converts numeric-string octaveCenter and falls back on invalid strings", () => {
        const widget = makeWidget();
        Object.assign(widget, { pitchCenter: 5, accidentalCenter: 2, octaveCenter: "4" });
        expect(widget._calculateFrequency()).toBe(440);

        Object.assign(widget, { pitchCenter: 0, accidentalCenter: 2 });
        for (const bad of ["", "   ", "abc"]) {
            widget.octaveCenter = bad;
            expect(widget._calculateFrequency()).toBe(16);
        }
    });

    test.each(["", "   ", "abc"])(
        "_parseSamplePitch handles non-numeric sampleOctave %p without NaN frequency",
        badOctave => {
            const widget = makeWidget();
            Object.assign(widget, { samplePitch: "do", sampleOctave: badOctave });
            widget._parseSamplePitch();
            expect(widget.octaveCenter).toBe(4);
            expect(widget._calculateFrequency()).toBe(261);
        }
    );

    test("_calculateFrequency falls back to 440 when extreme octave overflows to Infinity", () => {
        const widget = makeWidget();
        Object.assign(widget, { pitchCenter: 5, accidentalCenter: 2, octaveCenter: 1024 });
        expect(widget._calculateFrequency()).toBe(440);
    });

    test("_updateSamplePitchValues and getPitchName write the chosen pitch", () => {
        const widget = makeWidget();
        Object.assign(widget, {
            pitchCenter: 4,
            accidentalCenter: 3,
            octaveCenter: 4,
            pitchBtn: {},
            frequencyDisplay: {}
        });

        widget._updateSamplePitchValues();
        expect([widget.samplePitch, widget.sampleOctave]).toEqual(["sol♯", "4"]);

        expect(widget.getPitchName()).toBe("G♯4");
        expect(widget.pitchBtn.value).toBe("G♯4");
        expect(widget.frequencyDisplay.textContent).toBe("415 Hz");
    });

    test("_useOctave falls back to octave 4 for invalid or non-finite inputs", () => {
        const widget = makeWidget();
        for (const bad of [
            "",
            "   ",
            "abc",
            "3abc",
            null,
            undefined,
            NaN,
            Infinity,
            -Infinity,
            {}
        ]) {
            widget._useOctave(bad);
            expect(widget.octaveCenter).toBe(4);
        }
        widget._useOctave("0");
        expect(widget.octaveCenter).toBe(0);
        widget._useOctave("-1");
        expect(widget.octaveCenter).toBe(-1);
        widget._useOctave("5");
        expect(widget.octaveCenter).toBe(5);
        widget._useOctave(3);
        expect(widget.octaveCenter).toBe(3);
        widget._useOctave("3.9");
        expect(widget.octaveCenter).toBe(3);
        widget._useOctave("-1.9");
        expect(widget.octaveCenter).toBe(-1);
    });

    test("_parseSamplePitch guards non-string/unknown pitch and invalid octave", () => {
        const widget = makeWidget();
        Object.assign(widget, { samplePitch: null, sampleOctave: "abc" });
        expect(() => widget._parseSamplePitch()).not.toThrow();
        expect([widget.pitchCenter, widget.accidentalCenter, widget.octaveCenter]).toEqual([
            0, 2, 4
        ]);

        Object.assign(widget, { samplePitch: "xx", sampleOctave: undefined });
        widget._parseSamplePitch();
        expect([widget.pitchCenter, widget.accidentalCenter, widget.octaveCenter]).toEqual([
            0, 2, 4
        ]);

        Object.assign(widget, { samplePitch: "re", sampleOctave: "3" });
        widget._parseSamplePitch();
        expect([widget.pitchCenter, widget.accidentalCenter, widget.octaveCenter]).toEqual([
            1, 2, 3
        ]);
    });

    test("_parseSamplePitch with undefined sampleOctave keeps _updateSamplePitchValues and getPitchName safe", () => {
        const widget = makeWidget();
        Object.assign(widget, {
            samplePitch: "do",
            sampleOctave: undefined,
            pitchBtn: {},
            frequencyDisplay: {}
        });

        expect(() => widget._parseSamplePitch()).not.toThrow();
        expect(widget.octaveCenter).toBe(4);
        expect(() => widget._updateSamplePitchValues()).not.toThrow();
        expect(widget.sampleOctave).toBe("4");
        expect(() => widget.getPitchName()).not.toThrow();
        expect(widget.pitchName).toBe("C4");
        expect(widget.frequencyDisplay.textContent).toBe("261 Hz");
    });

    test("_calculateFrequency guards underflow, overflow, and invalid state", () => {
        const widget = makeWidget();
        Object.assign(widget, { pitchCenter: -1, accidentalCenter: 2, octaveCenter: 4 });
        expect(widget._calculateFrequency()).toBe(261);

        Object.assign(widget, { pitchCenter: 99, accidentalCenter: NaN, octaveCenter: Infinity });
        expect(widget._calculateFrequency()).toBe(16);

        // Overflow to Infinity and underflow to 0 must both fall back to 440 Hz.
        Object.assign(widget, { pitchCenter: 5, accidentalCenter: 2, octaveCenter: 10000 });
        expect(widget._calculateFrequency()).toBe(440);
        Object.assign(widget, { pitchCenter: 5, accidentalCenter: 2, octaveCenter: -10000 });
        expect(widget._calculateFrequency()).toBe(440);

        Object.assign(widget, { pitchCenter: 5, accidentalCenter: 99, octaveCenter: 4 });
        expect(widget._calculateFrequency()).toBe(440);

        Object.assign(widget, { pitchCenter: 5, accidentalCenter: 2, octaveCenter: 4 });
        expect(widget._calculateFrequency(-12)).toBe(440);
        expect(widget._calculateFrequency(Infinity)).toBe(440);
        expect(widget._calculateFrequency(NaN)).toBe(440);
    });

    test("getPitchName never throws or emits undefined/NaN for invalid centers", () => {
        const widget = makeWidget();
        Object.assign(widget, {
            pitchCenter: -1,
            accidentalCenter: 99,
            octaveCenter: null,
            pitchBtn: {},
            frequencyDisplay: {}
        });

        expect(widget.getPitchName()).toBe("C0");
        expect(widget.pitchBtn.value).toBe("C0");
        expect(widget.frequencyDisplay.textContent).toBe("16 Hz");

        Object.assign(widget, {
            pitchCenter: NaN,
            accidentalCenter: undefined,
            octaveCenter: NaN
        });
        expect(widget.getPitchName()).toBe("C0");
        expect(widget.frequencyDisplay.textContent).toBe("16 Hz");

        // Overflow/underflow fallback aligns the displayed pitch name with 440 Hz (A4).
        for (const extremeOctave of [10000, -10000]) {
            Object.assign(widget, {
                pitchCenter: 5,
                accidentalCenter: 2,
                octaveCenter: extremeOctave
            });
            expect(widget.getPitchName()).toBe("A4");
            expect(widget.pitchBtn.value).toBe("A4");
            expect(widget.frequencyDisplay.textContent).toBe("440 Hz");
        }

        // Ordinary A4 still displays A4 / 440 Hz.
        Object.assign(widget, { pitchCenter: 5, accidentalCenter: 2, octaveCenter: 4 });
        expect(widget.getPitchName()).toBe("A4");
        expect(widget.frequencyDisplay.textContent).toBe("440 Hz");
    });

    test("_parseSamplePitch and getPitchName normalize fractional and scientific-notation octaves", () => {
        const widget = makeWidget();
        Object.assign(widget, {
            samplePitch: "do",
            sampleOctave: "3.5",
            pitchBtn: {},
            frequencyDisplay: {}
        });
        widget._parseSamplePitch();
        expect(widget.octaveCenter).toBe(3);
        expect(widget.getPitchName()).toBe("C3");

        widget.sampleOctave = "1e1";
        widget._parseSamplePitch();
        expect(widget.octaveCenter).toBe(10);
        expect(widget.getPitchName()).toBe("C10");

        widget.octaveCenter = "3.5";
        expect(widget.getPitchName()).toBe("C3");
    });
});
