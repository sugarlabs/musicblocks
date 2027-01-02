// Copyright (c) 2026 Music Blocks contributors
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global describe, test, expect, beforeEach, jest */

const JustLatticeSave = require("../JustLatticeSave");

describe("JustLatticeSave", () => {
    beforeEach(() => {
        global._ = s => s;
    });

    test("applyOctaveToRatio shifts octaves and reduces integer fractions", () => {
        expect(JustLatticeSave.applyOctaveToRatio(3, 2, 1)).toEqual({ num: 3, den: 1 });
        expect(JustLatticeSave.applyOctaveToRatio(3, 2, -1)).toEqual({ num: 3, den: 4 });
        expect(JustLatticeSave.applyOctaveToRatio(1, 1, 0)).toEqual({ num: 1, den: 1 });
    });

    test("buildBlockStack generates rational hertz expressions inside newnote clamps", () => {
        const stack = JustLatticeSave.buildBlockStack(
            [
                {
                    notes: [
                        { num: 1, den: 1, octaveShift: 0 },
                        { num: 5, den: 4, octaveShift: 0 },
                        { num: 3, den: 2, octaveShift: 0 }
                    ],
                    durationDenominator: 4
                }
            ],
            261.63
        );

        const names = stack.map(entry => entry[1][0]);
        expect(names[0]).toBe("start");
        expect(names.filter(n => n === "newnote")).toHaveLength(1);
        expect(names.filter(n => n === "hertz")).toHaveLength(3);

        // Chained hertz blocks inside the single chord note clamp
        const hertzEntries = stack.filter(entry => entry[1][0] === "hertz");
        expect(hertzEntries[0][4][2]).toBe(hertzEntries[1][0]);
        expect(hertzEntries[1][4][2]).toBe(hertzEntries[2][0]);
        expect(hertzEntries[2][4][2]).toBeNull();
    });

    test("exportToCanvas reports friendly error when empty and loads stack when non-empty", () => {
        const loadNewBlocks = jest.fn();
        const hideMenu = jest.fn();
        const widget = {
            blocks: { loadNewBlocks },
            activity: {
                palettes: { dict: { widgets: { hideMenu } } },
                refreshCanvas: jest.fn()
            },
            textMsg: jest.fn(),
            errorMsg: jest.fn()
        };

        expect(JustLatticeSave.exportToCanvas(widget, [], 261.63)).toBe(false);
        expect(widget.errorMsg).toHaveBeenCalled();

        const ok = JustLatticeSave.exportToCanvas(
            widget,
            [{ notes: [{ num: 7, den: 4, octaveShift: 0 }], durationDenominator: 4 }],
            261.63
        );
        expect(ok).toBe(true);
        expect(hideMenu).toHaveBeenCalledWith(true);
        expect(loadNewBlocks).toHaveBeenCalledTimes(1);
        expect(widget.textMsg).toHaveBeenCalled();
    });

    test("preserves 4-decimal baseFreq precision and per-note modulated baseFreq", () => {
        const stack = JustLatticeSave.buildBlockStack(
            [
                {
                    notes: [{ num: 1, den: 1, octaveShift: 0, baseFreq: 261.6256 }],
                    durationDenominator: 4
                },
                {
                    notes: [{ num: 3, den: 2, octaveShift: 0, baseFreq: 391.9954 }],
                    durationDenominator: 4
                }
            ],
            261.6256
        );

        const baseNums = stack
            .filter(entry => entry[1][0] === "number" && entry[1][1].value > 100)
            .map(entry => entry[1][1].value);
        expect(baseNums).toEqual([261.6256, 391.9954]);
    });

    test("skips empty steps in buildBlockStack and fails safely when blocks engine is missing", () => {
        const stack = JustLatticeSave.buildBlockStack(
            [
                null,
                { notes: [] },
                { notes: [{ num: 3, den: 2, octaveShift: 0 }], durationDenominator: 4 }
            ],
            261.63
        );
        expect(stack.length).toBeGreaterThan(1);

        const errorMsg = jest.fn();
        expect(JustLatticeSave.exportToCanvas({ errorMsg }, [], 261.63)).toBe(false);
        expect(errorMsg).toHaveBeenCalled();
    });
});
