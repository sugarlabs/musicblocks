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

const { SVG } = require("../blockfactory");
const { platformColor } = require("../utils/platformstyle");
global.platformColor = platformColor;
global.deepClone = value => {
    if (typeof structuredClone === "function") {
        return structuredClone(value);
    }
    return JSON.parse(JSON.stringify(value));
};

jest.mock("../utils/platformstyle", () => ({
    platformColor: { header: "#FFFFFF" }
}));

describe("SVG Class", () => {
    let svg;

    beforeEach(() => {
        svg = new SVG();
        SVG.prototype._calc_porch_params = jest.fn();
    });

    describe("Constructor", () => {
        it("should initialize with default values", () => {
            expect(svg._x).toBe(0);
            expect(svg._y).toBe(0);
            expect(svg._width).toBe(0);
            expect(svg._height).toBe(0);
            expect(svg._scale).toBe(1);
            expect(svg._fill).toBe("fill_color");
            expect(svg._stroke).toBe("stroke_color");
        });
    });

    describe("Attribute Methods", () => {
        it("should set font size correctly", () => {
            svg.setFontSize(14);
            expect(svg._fontSize).toBe(14);
        });

        it("should set label offset correctly", () => {
            svg.setLabelOffset(5);
            expect(svg._labelOffset).toBe(5);
        });

        it("should enable or disable drawing innies", () => {
            svg.setDrawInniess(false);
            expect(svg._draw_inniess).toBe(false);
        });

        it("should return width and height", () => {
            expect(svg.getWidth()).toBe(0);
            expect(svg.getHeight()).toBe(0);
        });

        it("should clear docks", () => {
            svg.docks = [[10, 20]];
            svg.clearDocks();
            expect(svg.docks).toEqual([]);
        });

        it("should set scale", () => {
            svg.setScale(2);
            expect(svg._scale).toBe(2);
        });

        it("should set orientation", () => {
            svg.setOrientation(45);
            expect(svg._orientation).toBe(45);
        });

        it("should set clamp count", () => {
            svg.setClampCount(3);
            expect(svg._clampCount).toBe(3);
            expect(svg._clampSlots.length).toBe(3);
        });

        it("should set clamp slots", () => {
            svg.setClampSlots(1, 5);
            expect(svg._clampSlots[1]).toBe(5);
        });

        it("should set expand dimensions", () => {
            svg.setExpand(100, 50, 30, 20);
            expect(svg._expandX).toBe(100);
            expect(svg._expandY).toBe(50);
            expect(svg._expandX2).toBe(30);
            expect(svg._expandY2).toBe(20);
        });

        it("should set stroke width", () => {
            svg.setstrokeWidth(2);
            expect(svg._strokeWidth).toBe(2);
        });

        it("should set colors", () => {
            svg.setColors(["red", "blue"]);
            expect(svg._fill).toBe("red");
            expect(svg._stroke).toBe("blue");
        });

        it("should set fill color", () => {
            svg.setFillColor("green");
            expect(svg._fill).toBe("green");
        });

        it("should set stroke color", () => {
            svg.setStrokeColor("black");
            expect(svg._stroke).toBe("black");
        });

        it("should set innies", () => {
            svg.setInnies([true, false, true]);
            expect(svg._innies).toEqual([true, false, true]);
        });

        it("should set outie", () => {
            svg.setOutie(true);
            expect(svg._outie).toBe(true);
        });

        it("should set slot", () => {
            svg.setSlot(false);
            expect(svg._slot).toBe(false);
            expect(svg._cap).toBe(false);
        });

        it("should set cap", () => {
            svg.setCap(true);
            expect(svg._cap).toBe(true);
            expect(svg._slot).toBe(false);
        });

        it("should set tab", () => {
            svg.setTab(true);
            expect(svg._tab).toBe(true);
            expect(svg._tail).toBe(false);
        });

        it("should set tail", () => {
            svg.setTail(true);
            expect(svg._tail).toBe(true);
            expect(svg._tab).toBe(false);
        });

        it("should set porch", () => {
            svg.setPorch(true);
            expect(svg._porch).toBe(true);
        });

        it("should set boolean", () => {
            svg.setBoolean(true);
            expect(svg._bool).toBe(true);
        });

        it("should set else", () => {
            svg.setElse(true);
            expect(svg._else).toBe(true);
        });

        it("should set arm", () => {
            svg.setArm(true);
            expect(svg._arm).toBe(true);
        });
    });

    describe("SVG Block Generation Methods", () => {
        it("should generate basic block SVG", () => {
            const svgString = svg.basicBlock();
            expect(svgString).toContain("<svg");
            expect(svgString).toContain("</svg>");
        });

        it("should generate basic box SVG", () => {
            const svgString = svg.basicBox();
            expect(svgString).toContain("<svg");
            expect(svgString).toContain("</svg>");
        });

        it("should generate boolean and-or block SVG", () => {
            const svgString = svg.booleanAndOr();
            expect(svgString).toContain("<svg");
            expect(svgString).toContain("</svg>");
        });

        it("should generate boolean not block SVG", () => {
            const svgString = svg.booleanNot(false);
            expect(svgString).toContain("<svg");
            expect(svgString).toContain("</svg>");
        });

        it("should increase boolean output height when bottom expansion is applied", () => {
            const getBooleanOutputHeight = (expandY2, notnot) => {
                const blockSvg = new SVG();
                blockSvg.setExpand(60, 0, 0, expandY2);
                blockSvg.booleanNot(notnot);
                return blockSvg.getHeight();
            };

            for (const notnot of [false, true]) {
                const heightWithoutExpansion = getBooleanOutputHeight(0, notnot);
                const heightWithExpansion = getBooleanOutputHeight(4, notnot);

                expect(heightWithExpansion).toBe(heightWithoutExpansion + 4);
            }
        });

        it("should generate boolean compare block SVG", () => {
            const svgString = svg.booleanCompare();
            expect(svgString).toContain("<svg");
            expect(svgString).toContain("</svg>");
        });

        it("should generate basic clamp block SVG", () => {
            const svgString = svg.basicClamp();
            expect(svgString).toContain("<svg");
            expect(svgString).toContain("</svg>");
        });

        it("should generate arg clamp block SVG", () => {
            const svgString = svg.argClamp();
            expect(svgString).toContain("<svg");
            expect(svgString).toContain("</svg>");
        });

        it("should generate until clamp block SVG", () => {
            const svgString = svg.untilClamp();
            expect(svgString).toContain("<svg");
            expect(svgString).toContain("</svg>");
        });

        it("should generate status block SVG", () => {
            const svgString = svg.statusBlock();
            expect(svgString).toContain("<svg");
            expect(svgString).toContain("</svg>");
        });
    });

    // -----------------------------------------------------------------------
    // Cache key completeness
    //
    // basicClamp() memoises its SVG against a key built from the properties
    // that change the drawing. A property that alters the output but is absent
    // from the key makes the first variant rendered win for every later one.
    // -----------------------------------------------------------------------

    describe("basicClamp cache key", () => {
        /** A clamp with the given porch setting, everything else equal. */
        const clampWithPorch = porch => {
            const s = new SVG();
            s.setInnies([true, true]);
            if (porch) {
                s.setPorch(true);
            }
            return s.basicClamp();
        };

        it("draws a porched clamp differently from an unporched one", () => {
            // _style() at line 1547 emits a porch only when this._porch is set,
            // so the two must not be byte-identical whichever order they are
            // generated in.
            jest.resetModules();
            const porched = clampWithPorch(true);
            const plain = clampWithPorch(false);

            expect(porched).not.toBe(plain);
        });

        it("does not serve an unporched clamp from a porched cache entry", () => {
            jest.resetModules();
            const porchedFirst = clampWithPorch(true);
            const plainSecond = clampWithPorch(false);

            expect(plainSecond).not.toBe(porchedFirst);
        });

        it("keeps memoising when the porch setting is unchanged", () => {
            // The fix must not defeat the cache for identical inputs.
            jest.resetModules();
            const first = clampWithPorch(true);
            const second = clampWithPorch(true);

            expect(second).toBe(first);
        });
    });

    // __svgCache survives between tests, so each one draws at its own scale.
    describe("label offset and font size in the cache keys", () => {
        const draw = (method, scale, configure) => {
            const s = new SVG();
            s.setScale(scale);
            s.setInnies([true]);
            configure(s);
            return s[method]();
        };

        const clampLabelX = (scale, offset) => {
            const drawing = draw("basicClamp", scale, s => s.setLabelOffset(offset));
            return Number(drawing.match(/<tspan x="([^"]+)"/)[1]);
        };

        const blockFontSize = (scale, size) => {
            const drawing = draw("basicBlock", scale, s => s.setFontSize(size));
            return Number(drawing.match(/font-size:([\d.]+)px/)[1]);
        };

        it("moves a clamp label when the offset grows from 0 to 15", () => {
            const before = clampLabelX(1.61, 0);
            const after = clampLabelX(1.61, 15);

            expect(after - before).toBe(15);
        });

        it("moves a clamp label back when the offset shrinks from 15 to 0", () => {
            const after = clampLabelX(1.62, 15);
            const before = clampLabelX(1.62, 0);

            expect(after - before).toBe(15);
        });

        it("draws each block at its font size, 10 then 14", () => {
            expect(blockFontSize(1.63, 10)).toBe(10);
            expect(blockFontSize(1.63, 14)).toBe(14);
        });

        it("draws each block at its font size, 14 then 10", () => {
            expect(blockFontSize(1.64, 14)).toBe(14);
            expect(blockFontSize(1.64, 10)).toBe(10);
        });
    });

    describe("whole-pixel construction at every block scale", () => {
        it("rounds docks to the nearest pixel, snapping only float error at a half", () => {
            const s = new SVG();
            s.setScale(1.25);
            expect(s._dockPx(39.4)).toBe(49); // 49.25, e.g. a boolean dock after a 3-unit step
            expect(s._dockPx(16.4)).toBe(21); // 20.5
            expect(s._dockPx(16.4 - 1e-12)).toBe(21); // 20.4999...: float error, not a real offset
        });

        // Blocks only fit together if every block is a whole number of clamp rows
        // tall; at 1.5 they used to drift half a pixel per block.
        const build = (scale, draw) => {
            const s = new SVG();
            s.setScale(scale);
            draw(s);
            return s;
        };
        const span = (s, from, to) => s.docks.at(to)[1] - s.docks.at(from)[1];
        const clamp = (scale, rows) =>
            build(scale, s => {
                s.setInnies([true]);
                s.setClampSlots(0, rows);
                s.basicClamp();
            });

        [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 3].forEach(scale => {
            it(`keeps blocks a whole number of rows tall at scale ${scale}`, () => {
                const row = span(clamp(scale, 2), 0, -1) - span(clamp(scale, 1), 0, -1);
                const flow = innies =>
                    span(
                        build(scale, s => {
                            s.setInnies(innies);
                            s.basicBlock();
                        }),
                        0,
                        -1
                    );

                expect(Number.isInteger(row)).toBe(true);
                expect(flow([])).toBe(row);
                expect(flow([true])).toBe(row);
                expect(flow([true, true])).toBe(2 * row);
                // An expanded block (e.g. setxy with a tall argument) grows by whole rows.
                const grown = (h, h2) =>
                    span(
                        build(scale, s => {
                            s.setInnies([true, true]);
                            s.setExpand(30, h, 0, h2);
                            s.basicBlock();
                        }),
                        0,
                        -1
                    );
                expect(grown(42, 0)).toBe(4 * row);
                expect(grown(21, 21)).toBe(4 * row);
                // A clamp's inside holds one row, then its arm.
                expect(span(clamp(scale, 1), -2, -1)).toBe(2 * row);
            });
        });
    });

    describe("Dock Coordinate Rounding (Regression Tests)", () => {
        const BLOCKSCALES = [
            0.5, 0.75, 1.0, 1.25, 1.5, 1.75, 2.0, 2.25, 2.5, 2.75, 3.0, 3.25, 3.5, 3.75, 4.0
        ];

        BLOCKSCALES.forEach(scale => {
            it(`should round all dock coordinates to integers at scale ${scale} for booleanCompare`, () => {
                svg.setScale(scale);
                svg.booleanCompare();

                expect(svg.docks.length).toBeGreaterThan(0);
                svg.docks.forEach(dock => {
                    expect(Number.isInteger(dock[0])).toBe(true);
                    expect(Number.isInteger(dock[1])).toBe(true);
                });
            });

            it(`should round all dock coordinates to integers at scale ${scale} for booleanAndOr`, () => {
                svg.setScale(scale);
                svg.booleanAndOr();

                expect(svg.docks.length).toBeGreaterThan(0);
                svg.docks.forEach(dock => {
                    expect(Number.isInteger(dock[0])).toBe(true);
                    expect(Number.isInteger(dock[1])).toBe(true);
                });
            });

            it(`should round all dock coordinates to integers at scale ${scale} for booleanNot`, () => {
                svg.setScale(scale);
                svg.booleanNot(false);

                expect(svg.docks.length).toBeGreaterThan(0);
                svg.docks.forEach(dock => {
                    expect(Number.isInteger(dock[0])).toBe(true);
                    expect(Number.isInteger(dock[1])).toBe(true);
                });
            });
        });

        it("should explicitly prevent fractional dock coordinates at scale 2.25 for booleanCompare", () => {
            svg.setScale(2.25);
            svg.booleanCompare();

            // Expected integers matching our local patched build: [[1, 57], [116, 28], [116, 75]]
            // Verify that none of them match the unrounded pattern (like x.125 or y.375)
            expect(svg.docks).toEqual([
                [1, 57],
                [116, 28],
                [116, 75]
            ]);
        });
    });

    describe("Slot and Tail Coordinate Rounding", () => {
        it("should round dock coordinates correctly in _doSlot when _cap is true", () => {
            svg.setScale(2.25);
            svg.setSlot(false);
            svg.setCap(true);
            svg.clearDocks();
            svg._doSlot();
            expect(svg.docks.length).toBe(1);
            expect(Number.isInteger(svg.docks[0][0])).toBe(true);
            expect(Number.isInteger(svg.docks[0][1])).toBe(true);
        });

        it("should round dock coordinates correctly in _doTail when _tail is true", () => {
            svg.setScale(2.25);
            svg.setTab(false);
            svg.setTail(true);
            svg.clearDocks();
            svg._doTail();
            expect(svg.docks.length).toBe(1);
            expect(Number.isInteger(svg.docks[0][0])).toBe(true);
            expect(Number.isInteger(svg.docks[0][1])).toBe(true);
        });
    });

    describe("block label vertical position with slot expansion", () => {
        const getBlockLabelY = svgString => {
            const match = svgString.match(/<tspan[^>]*\by="([^"]+)"[^>]*>block_label<\/tspan>/);
            return match ? Number(match[1]) : null;
        };

        it("basicBlock shifts label with _expandY but does not move with _expandY2", () => {
            const getLabelY = (ey1, ey2) => {
                const s = new SVG();
                s.setInnies([true, true]);
                s.setExpand(30, ey1, 0, ey2);
                return getBlockLabelY(s.basicBlock());
            };

            const y00 = getLabelY(0, 0);
            const y01 = getLabelY(0, 20);
            const y10 = getLabelY(20, 0);
            const y11 = getLabelY(20, 20);

            expect(y00).not.toBeNull();
            // _expandY2 does not move the label:
            expect(y01).toBe(y00);
            expect(y11).toBe(y10);
            // _expandY shifts the label down proportionally to center across expanded slot 0:
            expect(y10).toBe(y00 + 10);
        });

        it("booleanCompare shifts label with _expandY but does not move with _expandY2", () => {
            const getLabelY = (ey1, ey2) => {
                const s = new SVG();
                s.setInnies([true, true]);
                s.setExpand(10, ey1, 0, ey2);
                return getBlockLabelY(s.booleanCompare());
            };

            const y00 = getLabelY(0, 0);
            const y01 = getLabelY(0, 20);
            const y10 = getLabelY(20, 0);
            const y11 = getLabelY(20, 20);

            expect(y00).not.toBeNull();
            // _expandY2 does not move the label:
            expect(y01).toBe(y00);
            expect(y11).toBe(y10);
            // _expandY shifts the label down proportionally:
            expect(y10).toBe(y00 + 10);
        });

        it("booleanAndOr shifts label vertically with _expandY and is not shifted by _expandY2", () => {
            const s1 = new SVG();
            s1.setExpand(10, 0, 0, 0);
            const y1 = getBlockLabelY(s1.booleanAndOr());

            const s2 = new SVG();
            s2.setExpand(10, 20, 0, 0);
            const y2 = getBlockLabelY(s2.booleanAndOr());

            const s3 = new SVG();
            s3.setExpand(10, 0, 0, 20);
            const y3 = getBlockLabelY(s3.booleanAndOr());

            expect(y1).not.toBeNull();
            expect(y2).toBe(y1 + 10);
            expect(y3).toBe(y1);
        });

        it("booleanNot keeps block label y position constant when _expandY2 expands", () => {
            const s1 = new SVG();
            s1.setExpand(10, 0, 0, 0);
            const y1 = getBlockLabelY(s1.booleanNot(false));

            const s2 = new SVG();
            s2.setExpand(10, 0, 0, 20);
            const y2 = getBlockLabelY(s2.booleanNot(false));

            expect(y1).not.toBeNull();
            expect(y2).toBe(y1);
        });

        it("asserts that odd-innies case (nInnies = 3) still applies its ty -= 2 * fontSize adjustment", () => {
            const sThree = new SVG();
            sThree.setInnies([true, true, true]);
            sThree.setExpand(30, 0, 0, 0);
            const yThree = getBlockLabelY(sThree.basicBlock());

            const unadjustedTy =
                (sThree._height - (sThree._expandY2 || 0) * sThree._scale) / 2 +
                sThree._fontSize / (5 / sThree._scale);
            const expectedAdjustedY = Math.floor(
                (unadjustedTy - 2 * sThree._fontSize) / sThree._scale + 0.5
            );
            const expectedUnadjustedY = Math.floor(unadjustedTy / sThree._scale + 0.5);

            expect(yThree).toBe(expectedAdjustedY);
            expect(yThree).not.toBe(expectedUnadjustedY);

            // Verify _expandY2 does not drift the label when nInnies = 3
            const sThreeExpandedY2 = new SVG();
            sThreeExpandedY2.setInnies([true, true, true]);
            sThreeExpandedY2.setExpand(30, 0, 0, 20);
            const yThreeExpandedY2 = getBlockLabelY(sThreeExpandedY2.basicBlock());
            expect(yThreeExpandedY2).toBe(yThree);
        });

        it("regression test: label y does not increase when expandY2 increases", () => {
            const sUnexpanded = new SVG();
            sUnexpanded.setInnies([true, true]);
            sUnexpanded.setExpand(30, 0, 0, 0);
            const yUnexpanded = getBlockLabelY(sUnexpanded.basicBlock());

            const sSlot2Expanded = new SVG();
            sSlot2Expanded.setInnies([true, true]);
            sSlot2Expanded.setExpand(30, 0, 0, 20);
            const ySlot2Expanded = getBlockLabelY(sSlot2Expanded.basicBlock());

            expect(ySlot2Expanded).toBe(yUnexpanded);
        });
    });
});
