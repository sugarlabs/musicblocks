/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2024 Diwangshu Kakoty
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

const { interpColor, getMunsellColor, getcolor, searchColors } = require("../munsell");

global.createjs = {
    Graphics: {
        getRGB: (r, g, b, a) => {
            return `rgba(${r}, ${g}, ${b}, ${a})`;
        }
    }
};

describe("munsell", () => {
    describe("interpColor", () => {
        it("should interpolate between two colors", () => {
            expect(
                interpColor("#ff0000", "#0000ff", 0.5) // red and blue
            ).toBe("rgba(127, 0, 127, 1)"); // purple
            expect(interpColor("#00ff00", "#000000", 0.75)).toBe("rgba(0, 191, 0, 1)");
        });

        it("should return the first color if p = 1", () => {
            expect(interpColor("#123456", "#abcdef", 1)).toBe("#123456");
        });

        it("should return the second color if p = 0", () => {
            expect(interpColor("#123456", "#abcdef", 0)).toBe("#abcdef");
        });

        it("should handle undefined colors gracefully", () => {
            expect(interpColor(undefined, "#123456", 0.5)).toBe("rgba(18, 52, 86, 1)");
            expect(interpColor("#123456", undefined, 0.5)).toBe("rgba(18, 52, 86, 1)");
        });

        it("should return null when both colors are undefined or null", () => {
            expect(interpColor(undefined, undefined, 0.5)).toBeNull();
            expect(interpColor(null, null, 0.5)).toBeNull();
            expect(interpColor(undefined, null, 0.5)).toBeNull();
            expect(interpColor(null, undefined, 0.5)).toBeNull();
            expect(interpColor(undefined, undefined, 0)).toBeNull();
            expect(interpColor(undefined, undefined, 1)).toBeNull();
            expect(interpColor(null, null, 0)).toBeNull();
            expect(interpColor(null, null, 1)).toBeNull();
        });

        it("should handle null color inputs gracefully", () => {
            expect(interpColor(null, "#ff0000", 0.5)).toBe("rgba(255, 0, 0, 1)");
            expect(interpColor("#00ff00", null, 0.5)).toBe("rgba(0, 255, 0, 1)");
            expect(interpColor(null, "#ff0000", 0)).toBe("#ff0000");
            expect(interpColor(null, "#ff0000", 1)).toBe("#ff0000");
            expect(interpColor("#00ff00", null, 0)).toBe("#00ff00");
            expect(interpColor("#00ff00", null, 1)).toBe("#00ff00");
            expect(interpColor(undefined, "#ff0000", 0)).toBe("#ff0000");
            expect(interpColor(undefined, "#ff0000", 1)).toBe("#ff0000");
            expect(interpColor("#00ff00", undefined, 0)).toBe("#00ff00");
            expect(interpColor("#00ff00", undefined, 1)).toBe("#00ff00");
        });
    });

    describe("getMunsellColor", () => {
        it("should return the correct Munsell color", () => {
            const color = getMunsellColor(50, 50, 50);
            expect(color).toMatch(/^#[0-9a-fA-F]{6}$/); // Ensure valid hex color format
        });

        it("should handle edge cases for hue, value, and chroma", () => {
            expect(getMunsellColor(0, 0, 0)).toBeDefined();
            expect(getMunsellColor(100, 100, 100)).toBeDefined();
            expect(getMunsellColor(-10, -10, -10)).toBeDefined();
            expect(getMunsellColor(110, 110, 110)).toBeDefined();
        });

        it("should clamp values between 100 and 110 to v=10 without reading the next hue", () => {
            expect(getMunsellColor(0, 100, 0)).toBe("#ffffff");
            expect(getMunsellColor(0, 105, 0)).toBe("#ffffff");
            expect(getMunsellColor(10, 105, 50)).toBe("#ffffff");
            expect(getMunsellColor(0, 109.9, 0)).toBe("#ffffff");
            expect(getMunsellColor(97.5, 105, 0)).toBe("#ffffff");
            expect(getMunsellColor(0, 110, 0)).toBe("#ffffff");
        });

        it("should still interpolate values strictly below 100", () => {
            expect(getMunsellColor(0, 95, 0)).not.toBe("#ffffff");
            expect(getMunsellColor(0, 95, 0)).toMatch(/^rgba\(/);
        });
    });

    describe("getcolor", () => {
        it("should return a valid array for a given color value", () => {
            const color = getcolor(50);
            expect(Array.isArray(color)).toBe(true);
            expect(color.length).toBe(3);
            expect(typeof color[0]).toBe("number");
            expect(typeof color[1]).toBe("number");
            expect(color[2]).toMatch(/^#[0-9a-fA-F]{6}$/); // Ensure RGB component is a valid hex color
        });

        it("should handle edge cases for color value", () => {
            expect(getcolor(0)).toBeDefined();
            expect(getcolor(-10)).toBeDefined();
            expect(getcolor(110)).toBeDefined();
        });

        it("should fall back to color 0 for non-numeric or non-finite inputs", () => {
            const fallback = getcolor(0);
            for (const invalid of [
                NaN,
                Infinity,
                -Infinity,
                undefined,
                null,
                "abc",
                "50",
                "",
                true,
                {},
                [],
                Symbol("color")
            ]) {
                expect(getcolor(invalid)).toEqual(fallback);
            }
        });

        it("should wrap negative and huge finite values without hanging", () => {
            expect(getcolor(-10)).toEqual(getcolor(90));
            expect(getcolor(-100)).toEqual(getcolor(0));
            expect(getcolor(-1e12)).toEqual(getcolor(0));
            expect(getcolor(-1e20)).toEqual(getcolor(0));
        });
    });

    describe("searchColors", () => {
        it("should return a color value between 0 and 100", () => {
            const color = searchColors(128, 128, 128);
            expect(color).toBeGreaterThanOrEqual(0);
            expect(color).toBeLessThanOrEqual(100);
        });

        // getcolor() returns "#rrggbb" only when the interpolation lands
        // exactly on a table entry, and "rgba(...)" otherwise, so a nearest
        // match may legitimately be in either form.
        const COLOR_STRING = /^(#[0-9a-fA-F]{6}|rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+.*\))$/;

        it("should find the nearest color for black", () => {
            const color = searchColors(0, 0, 0);
            const nearestColor = getcolor(color);
            expect(nearestColor[2]).toMatch(COLOR_STRING);
        });

        it("should identify a close match for a RGB value", () => {
            const color = searchColors(100, 150, 200);
            const nearestColor = getcolor(color);
            expect(nearestColor[2]).toMatch(COLOR_STRING);
        });

        it("should consider every candidate, not only the hex-formatted ones", () => {
            // Only 20 of the 100 candidates serialize as "#rrggbb"; the rest
            // are "rgba(...)". Feeding a candidate's own RGB back in must
            // return that candidate.
            const rgbaCandidates = [];
            for (let i = 0; i < 100; i++) {
                const value = getcolor(i)[2];
                const match = value.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/);
                if (match) {
                    rgbaCandidates.push([i, Number(match[1]), Number(match[2]), Number(match[3])]);
                }
            }

            expect(rgbaCandidates.length).toBeGreaterThan(0);

            for (const [index, r, g, b] of rgbaCandidates) {
                expect(searchColors(r, g, b)).toBe(index);
            }
        });

        it("should round-trip a hex-formatted candidate too", () => {
            const value = getcolor(0)[2];
            expect(value).toMatch(/^#[0-9a-fA-F]{6}$/);
            const r = parseInt(value.slice(1, 3), 16);
            const g = parseInt(value.slice(3, 5), 16);
            const b = parseInt(value.slice(5, 7), 16);
            expect(searchColors(r, g, b)).toBe(0);
        });
    });
});

describe("interpColor edge cases", () => {
    /**
     * Extended tests for color interpolation edge cases.
     */
    it("should handle mid-point interpolation correctly", () => {
        const result = interpColor("#000000", "#ffffff", 0.5);
        expect(result).toBe("rgba(127, 127, 127, 1)");
    });

    it("should return first color for p = 1", () => {
        expect(interpColor("#ff0000", "#00ff00", 1)).toBe("#ff0000");
    });

    it("should return second color for p = 0", () => {
        expect(interpColor("#ff0000", "#00ff00", 0)).toBe("#00ff00");
    });

    it("should interpolate red channel correctly", () => {
        const result = interpColor("#ff0000", "#000000", 0.5);
        expect(result).toBe("rgba(127, 0, 0, 1)");
    });

    it("should interpolate green channel correctly", () => {
        const result = interpColor("#00ff00", "#000000", 0.5);
        expect(result).toBe("rgba(0, 127, 0, 1)");
    });

    it("should interpolate blue channel correctly", () => {
        const result = interpColor("#0000ff", "#000000", 0.5);
        expect(result).toBe("rgba(0, 0, 127, 1)");
    });

    it("should handle grayscale interpolation", () => {
        const result = interpColor("#808080", "#404040", 0.5);
        expect(result).toBe("rgba(96, 96, 96, 1)");
    });

    it("should handle interpolation with p close to 0", () => {
        const result = interpColor("#ffffff", "#000000", 0.1);
        expect(result).toBe("rgba(25, 25, 25, 1)");
    });

    it("should handle interpolation with p close to 1", () => {
        const result = interpColor("#ffffff", "#000000", 0.9);
        expect(result).toBe("rgba(229, 229, 229, 1)");
    });

    it("should use second color when first is undefined", () => {
        const result = interpColor(undefined, "#ff0000", 0.5);
        expect(result).toBe("rgba(255, 0, 0, 1)");
    });

    it("should use first color when second is undefined", () => {
        const result = interpColor("#00ff00", undefined, 0.5);
        expect(result).toBe("rgba(0, 255, 0, 1)");
    });
});

describe("getMunsellColor edge cases", () => {
    /**
     * Extended tests for Munsell color retrieval edge cases.
     */
    it("should handle zero values for all parameters", () => {
        const color = getMunsellColor(0, 0, 0);
        expect(color).toMatch(/^(#[0-9a-fA-F]{6}|rgba\(\d+, \d+, \d+, \d+\.?\d*\))$/);
    });

    it("should handle maximum values for all parameters", () => {
        const color = getMunsellColor(100, 100, 100);
        expect(color).toBeDefined();
    });

    it("should handle negative hue by wrapping", () => {
        const color = getMunsellColor(-10, 50, 50);
        expect(color).toBeDefined();
    });

    it("should handle hue values above 100", () => {
        const color = getMunsellColor(150, 50, 50);
        expect(color).toBeDefined();
    });

    it("should return at once for -Infinity and very large negative hues", () => {
        // These used to loop forever adding 40 to the hue.
        expect(getMunsellColor(-Infinity, 50, 50)).toBeUndefined();
        // ...the same as Infinity and NaN, which never looped.
        expect(getMunsellColor(Infinity, 50, 50)).toBeUndefined();
        expect(getMunsellColor(NaN, 50, 50)).toBeUndefined();
        expect(getMunsellColor(-1e20, 50, 50)).toBeDefined();
        // -1e12 / 2.5 is a whole number of turns of the 40 hues, so it is hue 0.
        expect(getMunsellColor(-1e12, 50, 50)).toBe(getMunsellColor(0, 50, 50));
    });

    it("should wrap negative hues to the same colour as before", () => {
        expect(getMunsellColor(-10, 50, 50)).toBe(getMunsellColor(90, 50, 50));
        expect(getMunsellColor(-100, 30, 70)).toBe(getMunsellColor(0, 30, 70));
        expect(getMunsellColor(-2.5, 50, 50)).toBe(getMunsellColor(97.5, 50, 50));
    });

    it("should handle mid-range values", () => {
        const color = getMunsellColor(50, 50, 50);
        expect(color).toMatch(/^(#[0-9a-fA-F]{6}|rgba\(\d+, \d+, \d+, \d+\.?\d*\))$/);
    });

    it("should handle value at boundary 10", () => {
        const color = getMunsellColor(50, 10, 50);
        expect(color).toBeDefined();
    });

    it("should handle chroma at boundary 0", () => {
        const color = getMunsellColor(50, 50, 0);
        expect(color).toBeDefined();
    });
});
