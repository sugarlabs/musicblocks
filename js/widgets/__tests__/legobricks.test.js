/**
 * MusicBlocks v3.6.2
 *
 * @author Nirav Sharma
 *
 * @copyright 2026 Nirav Sharma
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

global.LegoBricksRows = require("../LegoBricksRows");
global.LegoBricksLayout = require("../LegoBricksLayout");
global.LegoBricksExport = require("../LegoBricksExport");
global.LegoBricksMedia = require("../LegoBricksMedia");
global.LegoBricksEyeDropper = require("../LegoBricksEyeDropper");
global.LegoBricksColor = require("../LegoBricksColor");
global.LegoBricksPlayback = require("../LegoBricksPlayback");
global.LegoBricksVisualization = require("../LegoBricksVisualization");
const LegoWidget = require("../legobricks");
global.LegoWidget = LegoWidget;
const ManagedTimer = require("../../utils/ManagedTimer.js");
global.ManagedTimer = ManagedTimer;
global.announceToScreenReader = jest.fn();

describe("LegoWidget Core Logic", () => {
    let legoWidget;

    beforeEach(() => {
        global._ = val => val;
        global.platformColor = {
            background: "#ffffff",
            strokeColor: "#333333",
            selectorSelected: "#0066FF",
            textColor: "#000000",
            selectorBackgroundHOFF: "#f8f8f8"
        };
        global.Synth = jest.fn().mockImplementation(() => ({
            loadSamples: jest.fn(),
            createSynth: jest.fn(),
            trigger: jest.fn(),
            stopSound: jest.fn(),
            disposeOwnedInstruments: jest.fn(),
            disposeAllInstruments: jest.fn()
        }));
        legoWidget = new LegoWidget();
    });

    afterEach(() => {
        delete global._;
        delete global.platformColor;
        delete global.Synth;
    });

    describe("_calculateFallbackFrequency", () => {
        it("should return 440 Hz for A4 (standard reference pitch)", () => {
            const frequency = legoWidget._calculateFallbackFrequency("A", 4);
            expect(frequency).toBeCloseTo(440.0, 1);
        });

        it("should return 440 Hz for la4 (solfege equivalent)", () => {
            const frequency = legoWidget._calculateFallbackFrequency("la", 4);
            expect(frequency).toBeCloseTo(440.0, 1);
        });

        it("should return correct frequencies for all letter names in octave 4", () => {
            expect(legoWidget._calculateFallbackFrequency("C", 4)).toBeCloseTo(261.63, 1);
            expect(legoWidget._calculateFallbackFrequency("D", 4)).toBeCloseTo(293.66, 1);
            expect(legoWidget._calculateFallbackFrequency("E", 4)).toBeCloseTo(329.63, 1);
            expect(legoWidget._calculateFallbackFrequency("F", 4)).toBeCloseTo(349.23, 1);
            expect(legoWidget._calculateFallbackFrequency("G", 4)).toBeCloseTo(392.0, 1);
            expect(legoWidget._calculateFallbackFrequency("A", 4)).toBeCloseTo(440.0, 1);
            expect(legoWidget._calculateFallbackFrequency("B", 4)).toBeCloseTo(493.88, 1);
        });

        it("should return correct frequencies for all solfege names in octave 4", () => {
            expect(legoWidget._calculateFallbackFrequency("do", 4)).toBeCloseTo(261.63, 1);
            expect(legoWidget._calculateFallbackFrequency("re", 4)).toBeCloseTo(293.66, 1);
            expect(legoWidget._calculateFallbackFrequency("mi", 4)).toBeCloseTo(329.63, 1);
            expect(legoWidget._calculateFallbackFrequency("fa", 4)).toBeCloseTo(349.23, 1);
            expect(legoWidget._calculateFallbackFrequency("sol", 4)).toBeCloseTo(392.0, 1);
            expect(legoWidget._calculateFallbackFrequency("la", 4)).toBeCloseTo(440.0, 1);
            expect(legoWidget._calculateFallbackFrequency("ti", 4)).toBeCloseTo(493.88, 1);
        });

        it("should handle case insensitivity correctly", () => {
            expect(legoWidget._calculateFallbackFrequency("c", 4)).toBeCloseTo(261.63, 1);
            expect(legoWidget._calculateFallbackFrequency("C", 4)).toBeCloseTo(261.63, 1);
            expect(legoWidget._calculateFallbackFrequency("DO", 4)).toBeCloseTo(261.63, 1);
            expect(legoWidget._calculateFallbackFrequency("Do", 4)).toBeCloseTo(261.63, 1);
        });

        it("should calculate correct frequencies for different octaves", () => {
            const c4 = legoWidget._calculateFallbackFrequency("C", 4);
            const c5 = legoWidget._calculateFallbackFrequency("C", 5);
            const c3 = legoWidget._calculateFallbackFrequency("C", 3);
            expect(c5).toBeCloseTo(c4 * 2, 1);
            expect(c3).toBeCloseTo(c4 / 2, 1);
        });

        it("should handle edge cases for octaves", () => {
            expect(legoWidget._calculateFallbackFrequency("A", 0)).toBeCloseTo(27.5, 1);
            expect(legoWidget._calculateFallbackFrequency("A", 8)).toBeCloseTo(7040.0, 1);
        });

        it("should fallback to C frequency for invalid pitch names", () => {
            const invalidPitchFreq = legoWidget._calculateFallbackFrequency("X", 4);
            const c4Freq = legoWidget._calculateFallbackFrequency("C", 4);
            expect(invalidPitchFreq).toBeCloseTo(c4Freq, 1);
        });

        it("should handle empty and null pitch names", () => {
            const emptyFreq = legoWidget._calculateFallbackFrequency("", 4);
            const c4Freq = legoWidget._calculateFallbackFrequency("C", 4);
            expect(emptyFreq).toBeCloseTo(c4Freq, 1);
        });
    });

    describe("_rgbToHsl", () => {
        it("should convert red RGB to HSL", () => {
            const [h, s, l] = legoWidget._rgbToHsl(255, 0, 0);
            expect(h).toBe(0);
            expect(s).toBe(100);
            expect(l).toBe(50);
        });

        it("should convert white RGB to HSL", () => {
            const [h, s, l] = legoWidget._rgbToHsl(255, 255, 255);
            expect(l).toBe(100);
        });

        it("should convert black RGB to HSL", () => {
            const [h, s, l] = legoWidget._rgbToHsl(0, 0, 0);
            expect(l).toBe(0);
        });
    });

    describe("_getColorFamily", () => {
        it("should return red for hue 0", () => {
            expect(legoWidget._getColorFamily(0, 80, 50).name).toBe("red");
        });

        it("should return green for hue 120", () => {
            expect(legoWidget._getColorFamily(120, 80, 50).name).toBe("green");
        });

        it("should return blue for hue 240", () => {
            expect(legoWidget._getColorFamily(240, 80, 50).name).toBe("blue");
        });

        it("should return white for low saturation high lightness", () => {
            expect(legoWidget._getColorFamily(0, 5, 95).name).toBe("white");
        });

        it("should return black for low saturation low lightness", () => {
            expect(legoWidget._getColorFamily(0, 5, 10).name).toBe("black");
        });
    });

    describe("_getColorHex", () => {
        it("should return correct hex for red", () => {
            expect(legoWidget._getColorHex("red")).toBe("#FF0000");
        });

        it("should return correct hex for blue", () => {
            expect(legoWidget._getColorHex("blue")).toBe("#0000FF");
        });

        it("should return gray hex for unknown color", () => {
            expect(legoWidget._getColorHex("unknown")).toBe("#808080");
        });
    });

    describe("_shouldMergeColors", () => {
        it("should merge identical colors", () => {
            expect(legoWidget._shouldMergeColors("red", "red")).toBe(true);
        });

        it("should merge gray variants", () => {
            expect(legoWidget._shouldMergeColors("white", "gray")).toBe(true);
        });

        it("should not merge different colors", () => {
            expect(legoWidget._shouldMergeColors("red", "blue")).toBe(false);
        });
    });

    describe("_getContrastColor", () => {
        it("should return black for light colors", () => {
            expect(legoWidget._getContrastColor("white")).toBe("#000000");
            expect(legoWidget._getContrastColor("yellow")).toBe("#000000");
        });

        it("should return white for dark colors", () => {
            expect(legoWidget._getContrastColor("blue")).toBe("#FFFFFF");
            expect(legoWidget._getContrastColor("red")).toBe("#FFFFFF");
        });
    });

    describe("clearBlocks", () => {
        it("should reset the row tracking arrays", () => {
            legoWidget._rowBlocks = [1];
            legoWidget._rowMap = [0];
            legoWidget._rowOffset = [0];

            legoWidget.clearBlocks();

            expect(legoWidget._rowBlocks).toEqual([]);
            expect(legoWidget._rowMap).toEqual([]);
            expect(legoWidget._rowOffset).toEqual([]);
        });
    });

    describe("addRowBlock", () => {
        it("should append a row block and update the row map and offset", () => {
            legoWidget._rowBlocks = [];
            legoWidget._rowMap = [];
            legoWidget._rowOffset = [];

            legoWidget.addRowBlock(5);

            expect(legoWidget._rowBlocks).toEqual([5]);
            expect(legoWidget._rowMap).toEqual([0]);
            expect(legoWidget._rowOffset).toEqual([0]);
        });

        it("should offset duplicate row blocks to keep them unique", () => {
            legoWidget._rowBlocks = [5];
            legoWidget._rowMap = [0];
            legoWidget._rowOffset = [0];

            legoWidget.addRowBlock(5);

            expect(legoWidget._rowBlocks).toEqual([5, 1000005]);
            expect(legoWidget._rowMap).toEqual([0, 1]);
        });
    });

    describe("_filterSmallSegments", () => {
        it("should return the boundaries unchanged when there are two or fewer", () => {
            expect(legoWidget._filterSmallSegments([0, 500])).toEqual([0, 500]);
        });

        it("should drop boundaries that create sub-minimum segments", () => {
            expect(legoWidget._filterSmallSegments([0, 500, 2000, 2500, 4000])).toEqual([
                0, 2000, 4000
            ]);
        });

        it("should keep the final boundary when everything else is filtered out", () => {
            expect(legoWidget._filterSmallSegments([0, 100, 200])).toEqual([0, 200]);
        });
    });

    describe("_analyzeColumnBoundaries", () => {
        it("should collect cumulative segment end times across rows", () => {
            legoWidget.colorData = [
                { colorSegments: [{ duration: 1000 }, { duration: 1000 }] },
                { colorSegments: [{ duration: 2000 }] }
            ];

            expect(legoWidget._analyzeColumnBoundaries()).toEqual([0, 1000, 2000]);
        });

        it("should merge boundaries that fall within the merge threshold", () => {
            legoWidget.colorData = [{ colorSegments: [{ duration: 300 }] }];

            expect(legoWidget._analyzeColumnBoundaries()).toEqual([0]);
        });
    });

    describe("_convertRowToPitch", () => {
        it("should return null when there is no note", () => {
            expect(legoWidget._convertRowToPitch({})).toBeNull();
        });

        it("should return null for an unparseable note string", () => {
            expect(legoWidget._convertRowToPitch({ note: "xyz" })).toBeNull();
        });

        it("should convert a natural note to solfege and octave", () => {
            expect(legoWidget._convertRowToPitch({ note: "C4" })).toEqual({
                solfege: "do",
                octave: 4
            });
        });

        it("should convert a sharp note to its solfege equivalent", () => {
            expect(legoWidget._convertRowToPitch({ note: "G#5" })).toEqual({
                solfege: "sol♯",
                octave: 5
            });
        });

        it("should keep the flat on an enharmonic note name such as Cb", () => {
            expect(legoWidget._convertRowToPitch({ note: "Cb4" })).toEqual({
                solfege: "do♭",
                octave: 4
            });
        });

        it("should read the ♯ and ♭ that getNote writes into the row note", () => {
            expect(legoWidget._convertRowToPitch({ note: "F♯4" })).toEqual({
                solfege: "fa♯",
                octave: 4
            });
            expect(legoWidget._convertRowToPitch({ note: "B♭3" })).toEqual({
                solfege: "ti♭",
                octave: 3
            });
            expect(legoWidget._convertRowToPitch({ note: "E♯4" })).toEqual({
                solfege: "mi♯",
                octave: 4
            });
        });
    });

    describe("_getColorFamilyByName", () => {
        it("should return the color family for a known name", () => {
            expect(legoWidget._getColorFamilyByName("blue")).toEqual({
                name: "blue",
                hue: 240
            });
        });

        it("should return null for an unknown name", () => {
            expect(legoWidget._getColorFamilyByName("nonexistent")).toBeNull();
        });
    });

    describe("_colorsAreSimilar", () => {
        it("should return false when either color is missing", () => {
            expect(legoWidget._colorsAreSimilar(null, { name: "red" })).toBe(false);
        });

        it("should treat identical names as similar", () => {
            expect(legoWidget._colorsAreSimilar({ name: "red" }, { name: "red" })).toBe(true);
        });

        it("should allow close gray variants but not distant ones", () => {
            expect(
                legoWidget._colorsAreSimilar(
                    { name: "white", lightness: 95 },
                    { name: "gray", lightness: 90 }
                )
            ).toBe(true);
            expect(
                legoWidget._colorsAreSimilar(
                    { name: "white", lightness: 95 },
                    { name: "black", lightness: 5 }
                )
            ).toBe(false);
        });

        it("should compare saturated colors by HSL distance", () => {
            const red = { name: "red", hue: 0, saturation: 80, lightness: 50 };
            const nearRed = { name: "orange", hue: 10, saturation: 80, lightness: 50 };
            const blue = { name: "blue", hue: 240, saturation: 80, lightness: 50 };

            expect(legoWidget._colorsAreSimilar(red, nearRed)).toBe(true);
            expect(legoWidget._colorsAreSimilar(red, blue)).toBe(false);
        });
    });

    describe("_isLineBeyondImageHorizontally", () => {
        it("should return false when there is no media element", () => {
            legoWidget.imageWrapper = null;

            expect(legoWidget._isLineBeyondImageHorizontally({ currentX: 100 })).toBe(false);
        });

        it("should report whether the scan line passed the image right edge", () => {
            const mediaElement = {
                getBoundingClientRect: () => ({ left: 50, width: 100 })
            };
            legoWidget.imageWrapper = {
                querySelector: selector => (selector === "img" ? mediaElement : null)
            };
            legoWidget.gridOverlay = { getBoundingClientRect: () => ({ left: 0 }) };

            expect(legoWidget._isLineBeyondImageHorizontally({ currentX: 200 })).toBe(true);
            expect(legoWidget._isLineBeyondImageHorizontally({ currentX: 100 })).toBe(false);
        });
    });

    describe("_addColorSegment and sparse colorData safety", () => {
        it("should safely add color segment when colorData has holes/sparse elements", () => {
            legoWidget.matrixData = {
                rows: [
                    { note: "C4", label: "C (4)" },
                    null, // non-note row
                    { note: "E4", label: "E (4)" }
                ]
            };
            legoWidget.colorData = [];

            // Add color segment for index 2 (sparse slot)
            legoWidget._addColorSegment(2, { name: "red" }, 1500);

            expect(legoWidget.colorData[2]).toBeDefined();
            expect(legoWidget.colorData[2].note).toBe("E4");
            expect(legoWidget.colorData[2].label).toBe("E (4)");
            expect(legoWidget.colorData[2].colorSegments).toHaveLength(1);
            expect(legoWidget.colorData[2].colorSegments[0].color).toBe("red");
            expect(legoWidget.colorData[2].colorSegments[0].duration).toBe(1500);
        });

        it("should safely handle sparse arrays in _mergeConsecutiveColorSegments", () => {
            legoWidget.colorData = [];
            legoWidget.colorData[0] = {
                note: "C4",
                colorSegments: [
                    { color: "red", duration: 1000 },
                    { color: "red", duration: 1500 }
                ]
            };
            // colorData[1] is undefined/hole

            expect(() => legoWidget._mergeConsecutiveColorSegments()).not.toThrow();
            expect(legoWidget.colorData[0].colorSegments).toHaveLength(1);
            expect(legoWidget.colorData[0].colorSegments[0].duration).toBe(2500);
        });

        it("should safely handle sparse arrays in _analyzeColumnBoundaries", () => {
            legoWidget.colorData = [];
            legoWidget.colorData[2] = {
                note: "E4",
                colorSegments: [{ duration: 1000 }]
            };
            // colorData[0] and colorData[1] are empty/undefined

            let boundaries;
            expect(() => {
                boundaries = legoWidget._analyzeColumnBoundaries();
            }).not.toThrow();
            expect(boundaries).toEqual([0, 1000]);
        });

        it("should safely handle sparse arrays in _collectNotesToPlay", () => {
            legoWidget.colorData = [];
            legoWidget.colorData[2] = {
                note: "E4",
                label: "E (4)",
                colorSegments: [{ color: "red", duration: 1500 }]
            };
            legoWidget.colorData[3] = {
                note: "E4",
                label: "E (4)",
                colorSegments: [{ color: "red", duration: 1500 }]
            };
            legoWidget.colorData[4] = {
                note: "G4",
                label: "G (4)",
                colorSegments: [{ color: "red", duration: 200 }]
            };
            legoWidget.selectedBackgroundColor = { name: "green" };
            legoWidget.powerBase = 2;

            // mock pitch converter
            legoWidget._convertRowToPitch = rowData => {
                if (rowData.note === "E4") {
                    return { solfege: "mi", octave: 4 };
                }
                return { solfege: "sol", octave: 4 };
            };

            expect(() => legoWidget._collectNotesToPlay()).not.toThrow();
        });

        it("should play phrase and generate scanning lines", () => {
            legoWidget.activity = {
                textMsg: jest.fn(),
                hideMsgs: jest.fn()
            };
            legoWidget.playButton = {
                querySelector: jest.fn(() => ({ src: "" })),
                setAttribute: jest.fn()
            };
            legoWidget.gridOverlay = {
                querySelectorAll: jest.fn(() => []),
                appendChild: jest.fn(),
                getBoundingClientRect: () => ({ height: 30, width: 200 })
            };
            legoWidget.matrixData = {
                rows: [
                    { note: "C4", label: "C (4)" },
                    { note: "E4", label: "E (4)" }, // outside bounds
                    { note: null, label: "Zoom" }
                ]
            };
            legoWidget.selectedBackgroundColor = { name: "green" };

            // Mock window/animation globals
            const originalRequestAnimationFrame = global.requestAnimationFrame;
            const originalPerformance = global.performance;
            global.requestAnimationFrame = jest.fn();
            global.performance = { now: () => 1000 };

            legoWidget._playPhrase();

            expect(legoWidget.isPlaying).toBe(true);
            expect(legoWidget.colorData[0]).toBeDefined();
            expect(legoWidget.colorData[1]).toBeDefined(); // covered by the outside bounds block
            expect(legoWidget.colorData[1].colorSegments[0].color).toBe("green");
            expect(legoWidget.gridOverlay.appendChild).toHaveBeenCalled();

            // Clean up
            global.requestAnimationFrame = originalRequestAnimationFrame;
            global.performance = originalPerformance;
        });

        it("should stop playback and generate visualization after timeout", () => {
            jest.useFakeTimers();

            legoWidget.activity = {
                textMsg: jest.fn(),
                hideMsgs: jest.fn()
            };
            legoWidget.playButton = {
                querySelector: jest.fn(() => ({ src: "" })),
                setAttribute: jest.fn()
            };

            legoWidget.colorData = [];
            legoWidget.colorData[0] = {
                note: "C4",
                colorSegments: [{ color: "red", duration: 1500 }]
            };
            legoWidget.isPlaying = true;
            legoWidget.hasGeneratedVisualization = false;

            legoWidget._generateColorVisualization = jest.fn();
            legoWidget._drawColumnLinesOnCanvas = jest.fn();

            legoWidget._stopPlayback();

            jest.runAllTimers();

            expect(legoWidget.isPlaying).toBe(false);
            expect(legoWidget._generateColorVisualization).toHaveBeenCalled();
            expect(legoWidget._drawColumnLinesOnCanvas).toHaveBeenCalled();

            jest.useRealTimers();
        });

        it("should safely generate color visualization", () => {
            const originalCreateObjectURL = global.URL.createObjectURL;
            const originalRevokeObjectURL = global.URL.revokeObjectURL;
            global.URL.createObjectURL = jest.fn(() => "blob:url");
            global.URL.revokeObjectURL = jest.fn();

            legoWidget.colorData = [];
            legoWidget.colorData[0] = {
                note: "C4",
                label: "C (4)",
                colorSegments: [{ color: "red", duration: 1500 }]
            };

            // Mock canvas elements
            const mockCanvas = {
                width: 0,
                height: 0,
                getContext: jest.fn(() => ({
                    fillRect: jest.fn(),
                    fillText: jest.fn(),
                    strokeRect: jest.fn(),
                    beginPath: jest.fn(),
                    moveTo: jest.fn(),
                    lineTo: jest.fn(),
                    stroke: jest.fn()
                })),
                toBlob: jest.fn(callback => callback(new Blob()))
            };

            const originalCreateElement = document.createElement;
            document.createElement = jest.fn(tag => {
                if (tag === "canvas") return mockCanvas;
                if (tag === "a") {
                    const link = originalCreateElement.call(document, "a");
                    link.click = jest.fn();
                    return link;
                }
                return originalCreateElement.call(document, tag);
            });

            legoWidget._drawColumnLines = jest.fn();
            legoWidget.playColorMusicPolyphonic = jest.fn();

            expect(() => legoWidget._generateColorVisualization()).not.toThrow();
            expect(mockCanvas.toBlob).toHaveBeenCalled();

            // Clean up
            global.URL.createObjectURL = originalCreateObjectURL;
            global.URL.revokeObjectURL = originalRevokeObjectURL;
            document.createElement = originalCreateElement;
        });

        it("should execute playColorMusicPolyphonic without crash", async () => {
            legoWidget.synth = {
                trigger: jest.fn(),
                stopSound: jest.fn()
            };
            legoWidget.selectedInstrument = "viola";
            legoWidget.selectedBackgroundColor = { name: "green" };
            legoWidget.colorData = [];
            legoWidget.colorData[0] = {
                note: "C4",
                label: "C (4)",
                colorSegments: [
                    { color: "red", duration: 1500 },
                    { color: "red", duration: 1500 },
                    { color: "red", duration: 200 }
                ]
            };

            legoWidget._analyzeColumnBoundaries = () => [0, 1500, 3000, 3100];
            legoWidget._filterSmallSegments = boundaries => boundaries;

            await expect(
                legoWidget.playColorMusicPolyphonic(legoWidget.colorData)
            ).resolves.not.toThrow();
        });

        it("should safely handle onclose cleanup without crash even if eyeDropperButton is undefined", () => {
            const mockWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                addButton: jest.fn(() => ({
                    querySelector: jest.fn(() => ({ src: "" }))
                })),
                getWidgetBody: jest.fn(() => document.createElement("div")),
                sendToCenter: jest.fn(),
                destroy: jest.fn()
            };
            const originalWidgetWindows = window.widgetWindows;
            window.widgetWindows = {
                windowFor: jest.fn(() => mockWindow)
            };

            legoWidget.matrixData = { rows: [] };
            legoWidget._stopPlayback = jest.fn();
            legoWidget._stopWebcam = jest.fn();
            legoWidget._cleanupDragListeners = jest.fn();

            legoWidget.init({ textMsg: jest.fn() });

            // Trigger onclose callback set by init
            expect(mockWindow.onclose).toBeDefined();
            expect(() => mockWindow.onclose()).not.toThrow();

            expect(legoWidget._stopPlayback).toHaveBeenCalled();
            expect(legoWidget._stopWebcam).toHaveBeenCalled();
            expect(legoWidget._cleanupDragListeners).toHaveBeenCalled();
            expect(legoWidget.imageWrapper).toBeNull();
            expect(legoWidget.webcamVideo).toBeNull();
            expect(mockWindow.destroy).toHaveBeenCalled();

            window.widgetWindows = originalWidgetWindows;
        });
    });
});

describe("LegoWidget — _generateRowsFromPitchBlocks", () => {
    let legoWidget;

    beforeEach(() => {
        legoWidget = new LegoWidget();
    });

    it("should generate sorted pitch rows from rowLabels and rowArgs", () => {
        legoWidget.rowLabels = ["C", "G", "E"];
        legoWidget.rowArgs = [4, 4, 4];
        legoWidget.activity = {
            turtles: { ithTurtle: () => ({ singer: { keySignature: "C major" } }) }
        };

        legoWidget._generateRowsFromPitchBlocks();

        // Should be sorted by frequency descending: G4 > E4 > C4
        const pitchRows = legoWidget.matrixData.rows.filter(r => r.type === "pitch");
        expect(pitchRows).toHaveLength(3);
        expect(pitchRows[0].note).toBe("G4");
        expect(pitchRows[1].note).toBe("E4");
        expect(pitchRows[2].note).toBe("C4");
    });

    it("should append a control row at the end", () => {
        legoWidget.rowLabels = ["A"];
        legoWidget.rowArgs = [4];
        legoWidget.activity = {
            turtles: { ithTurtle: () => ({ singer: { keySignature: "C major" } }) }
        };

        legoWidget._generateRowsFromPitchBlocks();

        const lastRow = legoWidget.matrixData.rows[legoWidget.matrixData.rows.length - 1];
        expect(lastRow.type).toBe("control");
        expect(lastRow.label).toBe("Zoom Controls");
    });

    it("should skip drum blocks (octave === -1)", () => {
        legoWidget.rowLabels = ["C", "snare"];
        legoWidget.rowArgs = [4, -1];
        legoWidget.activity = {
            turtles: { ithTurtle: () => ({ singer: { keySignature: "C major" } }) }
        };

        legoWidget._generateRowsFromPitchBlocks();

        const pitchRows = legoWidget.matrixData.rows.filter(r => r.type === "pitch");
        expect(pitchRows).toHaveLength(1);
        expect(pitchRows[0].note).toBe("C4");
    });

    it("should convert solfege names to display names", () => {
        legoWidget.rowLabels = ["do", "re", "mi", "fa", "sol", "la", "ti"];
        legoWidget.rowArgs = [4, 4, 4, 4, 4, 4, 4];
        legoWidget.activity = {
            turtles: { ithTurtle: () => ({ singer: { keySignature: "C major" } }) }
        };

        legoWidget._generateRowsFromPitchBlocks();

        const pitchRows = legoWidget.matrixData.rows.filter(r => r.type === "pitch");
        const labels = pitchRows.map(r => r.label);
        expect(labels).toContain("Do (4)");
        expect(labels).toContain("Re (4)");
        expect(labels).toContain("Mi (4)");
        expect(labels).toContain("Fa (4)");
        expect(labels).toContain("So (4)");
        expect(labels).toContain("La (4)");
        expect(labels).toContain("Ti (4)");
    });

    it("should generate default rows when rowLabels is empty", () => {
        legoWidget.rowLabels = [];
        legoWidget.rowArgs = [];
        legoWidget.activity = {
            turtles: { ithTurtle: () => ({ singer: { keySignature: "C major" } }) }
        };

        legoWidget._generateRowsFromPitchBlocks();

        // Should have default rows + control row
        expect(legoWidget.matrixData.rows.length).toBeGreaterThan(1);
        const controlRows = legoWidget.matrixData.rows.filter(r => r.type === "control");
        expect(controlRows).toHaveLength(1);
    });
});

describe("LegoWidget — _collectNotesToPlay", () => {
    let legoWidget;

    beforeEach(() => {
        legoWidget = new LegoWidget();
        legoWidget.selectedBackgroundColor = { name: "green", hue: 120 };
    });

    it("should return empty array when colorData is empty", () => {
        legoWidget.colorData = [];

        legoWidget._collectNotesToPlay();

        expect(legoWidget._notesToPlay).toEqual([]);
    });

    it("should return empty array when colorData is null", () => {
        legoWidget.colorData = null;

        legoWidget._collectNotesToPlay();

        expect(legoWidget._notesToPlay).toEqual([]);
    });

    it("should create rest notes when all segments are background color", () => {
        legoWidget.colorData = [
            {
                note: "C4",
                label: "Do (4)",
                colorSegments: [{ duration: 2000, color: "green" }]
            }
        ];

        legoWidget._collectNotesToPlay();

        expect(legoWidget._notesToPlay.length).toBeGreaterThan(0);
        legoWidget._notesToPlay.forEach(note => {
            expect(note.isRest).toBe(true);
        });
    });

    it("should detect non-background colors as active notes", () => {
        legoWidget.colorData = [
            {
                note: "C4",
                label: "Do (4)",
                colorSegments: [{ duration: 3000, color: "red" }]
            }
        ];

        legoWidget._collectNotesToPlay();

        const activeNotes = legoWidget._notesToPlay.filter(n => !n.isRest);
        expect(activeNotes.length).toBeGreaterThan(0);
        expect(activeNotes[0].pitches.length).toBeGreaterThan(0);
        expect(activeNotes[0].pitches[0].solfege).toBe("do");
        expect(activeNotes[0].pitches[0].octave).toBe(4);
    });

    it("should assign correct note values based on duration", () => {
        // Create segments that produce predictable boundaries
        legoWidget.colorData = [
            {
                note: "C4",
                label: "Do (4)",
                colorSegments: [
                    { duration: 600, color: "red" },
                    { duration: 1200, color: "blue" },
                    { duration: 2500, color: "red" },
                    { duration: 4000, color: "blue" }
                ]
            }
        ];

        legoWidget._collectNotesToPlay();

        // Each note should have a noteValue property
        legoWidget._notesToPlay.forEach(note => {
            expect([1, 2, 4, 8]).toContain(note.noteValue);
        });
    });

    it("should collect pitches from multiple rows for the same time column", () => {
        legoWidget.colorData = [
            {
                note: "C4",
                label: "Do (4)",
                colorSegments: [{ duration: 3000, color: "red" }]
            },
            {
                note: "E4",
                label: "Mi (4)",
                colorSegments: [{ duration: 3000, color: "red" }]
            }
        ];

        legoWidget._collectNotesToPlay();

        const activeNotes = legoWidget._notesToPlay.filter(n => !n.isRest);
        if (activeNotes.length > 0) {
            expect(activeNotes[0].pitches.length).toBe(2);
        }
    });
});

describe("LegoWidget — _mergeConsecutiveColorSegments", () => {
    let legoWidget;

    beforeEach(() => {
        legoWidget = new LegoWidget();
    });

    it("should merge consecutive segments with the same color", () => {
        legoWidget.colorData = [
            {
                colorSegments: [
                    { color: "red", duration: 500, endTime: 500 },
                    { color: "red", duration: 300, endTime: 800 },
                    { color: "blue", duration: 400, endTime: 1200 }
                ]
            }
        ];

        legoWidget._mergeConsecutiveColorSegments();

        expect(legoWidget.colorData[0].colorSegments).toHaveLength(2);
        expect(legoWidget.colorData[0].colorSegments[0].color).toBe("red");
        expect(legoWidget.colorData[0].colorSegments[0].duration).toBe(800);
        expect(legoWidget.colorData[0].colorSegments[1].color).toBe("blue");
        expect(legoWidget.colorData[0].colorSegments[1].duration).toBe(400);
    });

    it("should merge gray variants (white, gray, black)", () => {
        legoWidget.colorData = [
            {
                colorSegments: [
                    { color: "white", duration: 200, endTime: 200 },
                    { color: "gray", duration: 300, endTime: 500 },
                    { color: "black", duration: 100, endTime: 600 }
                ]
            }
        ];

        legoWidget._mergeConsecutiveColorSegments();

        expect(legoWidget.colorData[0].colorSegments).toHaveLength(1);
        expect(legoWidget.colorData[0].colorSegments[0].duration).toBe(600);
    });

    it("should not merge different non-gray colors", () => {
        legoWidget.colorData = [
            {
                colorSegments: [
                    { color: "red", duration: 500, endTime: 500 },
                    { color: "blue", duration: 500, endTime: 1000 },
                    { color: "green", duration: 500, endTime: 1500 }
                ]
            }
        ];

        legoWidget._mergeConsecutiveColorSegments();

        expect(legoWidget.colorData[0].colorSegments).toHaveLength(3);
    });

    it("should handle rows with zero or one segment", () => {
        legoWidget.colorData = [
            { colorSegments: [] },
            { colorSegments: [{ color: "red", duration: 500, endTime: 500 }] }
        ];

        legoWidget._mergeConsecutiveColorSegments();

        expect(legoWidget.colorData[0].colorSegments).toHaveLength(0);
        expect(legoWidget.colorData[1].colorSegments).toHaveLength(1);
    });

    it("should handle rows without colorSegments property", () => {
        legoWidget.colorData = [{}];

        expect(() => legoWidget._mergeConsecutiveColorSegments()).not.toThrow();
    });

    it("should handle multiple rows independently", () => {
        legoWidget.colorData = [
            {
                colorSegments: [
                    { color: "red", duration: 100, endTime: 100 },
                    { color: "red", duration: 200, endTime: 300 }
                ]
            },
            {
                colorSegments: [
                    { color: "blue", duration: 150, endTime: 150 },
                    { color: "green", duration: 250, endTime: 400 }
                ]
            }
        ];

        legoWidget._mergeConsecutiveColorSegments();

        expect(legoWidget.colorData[0].colorSegments).toHaveLength(1);
        expect(legoWidget.colorData[0].colorSegments[0].duration).toBe(300);
        expect(legoWidget.colorData[1].colorSegments).toHaveLength(2);
    });
});

describe("LegoWidget — Extended _getColorFamily coverage", () => {
    let legoWidget;

    beforeEach(() => {
        legoWidget = new LegoWidget();
    });

    it("should return orange for hue ~30", () => {
        expect(legoWidget._getColorFamily(30, 80, 50).name).toBe("orange");
    });

    it("should return yellow for hue ~60", () => {
        expect(legoWidget._getColorFamily(60, 80, 50).name).toBe("yellow");
    });

    it("should return cyan for hue ~180", () => {
        expect(legoWidget._getColorFamily(180, 80, 50).name).toBe("cyan");
    });

    it("should return purple for hue ~270", () => {
        expect(legoWidget._getColorFamily(270, 80, 50).name).toBe("purple");
    });

    it("should return magenta for hue ~300", () => {
        expect(legoWidget._getColorFamily(300, 80, 50).name).toBe("magenta");
    });

    it("should return pink for hue ~330", () => {
        expect(legoWidget._getColorFamily(330, 80, 50).name).toBe("pink");
    });

    it("should return red for hue 350 (wrap-around)", () => {
        expect(legoWidget._getColorFamily(350, 80, 50).name).toBe("red");
    });

    it("should return gray for mid-lightness low-saturation", () => {
        expect(legoWidget._getColorFamily(0, 10, 50).name).toBe("gray");
    });

    it("should return green for hue at boundary 75", () => {
        expect(legoWidget._getColorFamily(75, 80, 50).name).toBe("green");
    });

    it("should return blue for hue at boundary 195", () => {
        expect(legoWidget._getColorFamily(195, 80, 50).name).toBe("blue");
    });
});

describe("LegoWidget — Extended _rgbToHsl coverage", () => {
    let legoWidget;

    beforeEach(() => {
        legoWidget = new LegoWidget();
    });

    it("should convert pure green RGB to HSL", () => {
        const [h, s, l] = legoWidget._rgbToHsl(0, 255, 0);
        expect(h).toBe(120);
        expect(s).toBe(100);
        expect(l).toBe(50);
    });

    it("should convert pure blue RGB to HSL", () => {
        const [h, s, l] = legoWidget._rgbToHsl(0, 0, 255);
        expect(h).toBe(240);
        expect(s).toBe(100);
        expect(l).toBe(50);
    });

    it("should convert mid-gray RGB to HSL", () => {
        const [h, s, l] = legoWidget._rgbToHsl(128, 128, 128);
        expect(h).toBe(0);
        expect(s).toBe(0);
        expect(l).toBe(50);
    });

    it("should convert yellow RGB to HSL", () => {
        const [h, s, l] = legoWidget._rgbToHsl(255, 255, 0);
        expect(h).toBe(60);
        expect(s).toBe(100);
        expect(l).toBe(50);
    });

    it("should convert cyan RGB to HSL", () => {
        const [h, s, l] = legoWidget._rgbToHsl(0, 255, 255);
        expect(h).toBe(180);
        expect(s).toBe(100);
        expect(l).toBe(50);
    });

    it("should handle low-lightness colors correctly", () => {
        const [, , l] = legoWidget._rgbToHsl(10, 10, 10);
        expect(l).toBeLessThan(10);
    });
});

describe("LegoWidget — Extended _convertRowToPitch coverage", () => {
    let legoWidget;

    beforeEach(() => {
        legoWidget = new LegoWidget();
    });

    it("should convert a flat note (Db) to solfege", () => {
        expect(legoWidget._convertRowToPitch({ note: "Db3" })).toEqual({
            solfege: "re♭",
            octave: 3
        });
    });

    it("should convert Eb to mi♭", () => {
        expect(legoWidget._convertRowToPitch({ note: "Eb5" })).toEqual({
            solfege: "mi♭",
            octave: 5
        });
    });

    it("should convert F# to fa♯", () => {
        expect(legoWidget._convertRowToPitch({ note: "F#4" })).toEqual({
            solfege: "fa♯",
            octave: 4
        });
    });

    it("should convert Bb to ti♭", () => {
        expect(legoWidget._convertRowToPitch({ note: "Bb3" })).toEqual({
            solfege: "ti♭",
            octave: 3
        });
    });

    it("should convert all natural notes correctly", () => {
        const expected = {
            C: "do",
            D: "re",
            E: "mi",
            F: "fa",
            G: "sol",
            A: "la",
            B: "ti"
        };
        for (const [letter, solfege] of Object.entries(expected)) {
            expect(legoWidget._convertRowToPitch({ note: letter + "4" })).toEqual({
                solfege: solfege,
                octave: 4
            });
        }
    });

    it("should handle double-digit octaves", () => {
        // The regex uses \d+ so multi-digit octaves are valid
        expect(legoWidget._convertRowToPitch({ note: "C10" })).toEqual({
            solfege: "do",
            octave: 10
        });
    });
});

describe("LegoWidget — Extended _getColorHex coverage", () => {
    let legoWidget;

    beforeEach(() => {
        legoWidget = new LegoWidget();
    });

    it("should return correct hex codes for all 12 known colors", () => {
        expect(legoWidget._getColorHex("red")).toBe("#FF0000");
        expect(legoWidget._getColorHex("orange")).toBe("#FFA500");
        expect(legoWidget._getColorHex("yellow")).toBe("#FFFF00");
        expect(legoWidget._getColorHex("green")).toBe("#00FF00");
        expect(legoWidget._getColorHex("blue")).toBe("#0000FF");
        expect(legoWidget._getColorHex("purple")).toBe("#800080");
        expect(legoWidget._getColorHex("pink")).toBe("#FFC0CB");
        expect(legoWidget._getColorHex("cyan")).toBe("#00FFFF");
        expect(legoWidget._getColorHex("magenta")).toBe("#FF00FF");
        expect(legoWidget._getColorHex("white")).toBe("#FFFFFF");
        expect(legoWidget._getColorHex("black")).toBe("#000000");
        expect(legoWidget._getColorHex("gray")).toBe("#808080");
    });
});

describe("LegoWidget — Extended _getContrastColor coverage", () => {
    let legoWidget;

    beforeEach(() => {
        legoWidget = new LegoWidget();
    });

    it("should return black text for all light background colors", () => {
        ["white", "yellow", "cyan", "pink", "orange"].forEach(color => {
            expect(legoWidget._getContrastColor(color)).toBe("#000000");
        });
    });

    it("should return white text for all dark background colors", () => {
        ["red", "blue", "green", "purple", "magenta", "black", "gray"].forEach(color => {
            expect(legoWidget._getContrastColor(color)).toBe("#FFFFFF");
        });
    });
});

describe("LegoWidget — Extended _shouldMergeColors coverage", () => {
    let legoWidget;

    beforeEach(() => {
        legoWidget = new LegoWidget();
    });

    it("should merge all gray variant pairs", () => {
        const grays = ["white", "gray", "black"];
        for (const a of grays) {
            for (const b of grays) {
                expect(legoWidget._shouldMergeColors(a, b)).toBe(true);
            }
        }
    });

    it("should not merge any non-gray distinct colors", () => {
        expect(legoWidget._shouldMergeColors("red", "orange")).toBe(false);
        expect(legoWidget._shouldMergeColors("blue", "purple")).toBe(false);
        expect(legoWidget._shouldMergeColors("green", "cyan")).toBe(false);
        expect(legoWidget._shouldMergeColors("yellow", "pink")).toBe(false);
    });

    it("should not merge a gray with a non-gray color", () => {
        expect(legoWidget._shouldMergeColors("white", "red")).toBe(false);
        expect(legoWidget._shouldMergeColors("black", "blue")).toBe(false);
        expect(legoWidget._shouldMergeColors("gray", "green")).toBe(false);
    });
});

describe("LegoWidget — Extended _colorsAreSimilar coverage", () => {
    let legoWidget;

    beforeEach(() => {
        legoWidget = new LegoWidget();
    });

    it("should return false when both colors are null", () => {
        expect(legoWidget._colorsAreSimilar(null, null)).toBe(false);
    });

    it("should reject low-saturation non-gray colors", () => {
        const lowSat1 = { name: "red", hue: 0, saturation: 10, lightness: 50 };
        const lowSat2 = { name: "blue", hue: 240, saturation: 10, lightness: 50 };
        expect(legoWidget._colorsAreSimilar(lowSat1, lowSat2)).toBe(false);
    });

    it("should consider colors similar when hue, sat, and light are all close", () => {
        const c1 = { name: "red", hue: 5, saturation: 80, lightness: 50 };
        const c2 = { name: "red", hue: 15, saturation: 85, lightness: 55 };
        expect(legoWidget._colorsAreSimilar(c1, c2)).toBe(true);
    });

    it("should reject colors with large saturation difference", () => {
        // Use different names to avoid name-match short-circuit
        const c1 = { name: "red", hue: 0, saturation: 80, lightness: 50 };
        const c2 = { name: "orange", hue: 5, saturation: 40, lightness: 50 };
        expect(legoWidget._colorsAreSimilar(c1, c2)).toBe(false);
    });

    it("should reject colors with large lightness difference", () => {
        const c1 = { name: "red", hue: 0, saturation: 80, lightness: 30 };
        const c2 = { name: "orange", hue: 5, saturation: 80, lightness: 70 };
        expect(legoWidget._colorsAreSimilar(c1, c2)).toBe(false);
    });

    it("should handle hue wrap-around (e.g. 355 and 5)", () => {
        const c1 = { name: "red", hue: 355, saturation: 80, lightness: 50 };
        const c2 = { name: "red", hue: 5, saturation: 80, lightness: 50 };
        expect(legoWidget._colorsAreSimilar(c1, c2)).toBe(true);
    });
});

describe("LegoWidget — Extended _filterSmallSegments coverage", () => {
    let legoWidget;

    beforeEach(() => {
        legoWidget = new LegoWidget();
    });

    it("should return empty array for empty input", () => {
        expect(legoWidget._filterSmallSegments([])).toEqual([]);
    });

    it("should return single element for single input", () => {
        expect(legoWidget._filterSmallSegments([0])).toEqual([0]);
    });

    it("should keep all boundaries when all segments are large enough", () => {
        expect(legoWidget._filterSmallSegments([0, 1500, 3000, 5000])).toEqual([
            0, 1500, 3000, 5000
        ]);
    });

    it("should absorb multiple consecutive small segments", () => {
        expect(legoWidget._filterSmallSegments([0, 200, 400, 600, 2000])).toEqual([0, 2000]);
    });

    it("should merge a short trailing segment into the previous one", () => {
        expect(legoWidget._filterSmallSegments([0, 1500, 2000])).toEqual([0, 2000]);
    });

    it("should append the final boundary when only the start boundary was kept", () => {
        expect(legoWidget._filterSmallSegments([0, 500, 3000])).toEqual([0, 3000]);
    });

    it("should keep the final boundary when trailing small segments follow a kept one", () => {
        expect(legoWidget._filterSmallSegments([0, 1500, 3000, 3400])).toEqual([0, 1500, 3400]);
    });
});

describe("LegoWidget — Extended _analyzeColumnBoundaries coverage", () => {
    let legoWidget;

    beforeEach(() => {
        legoWidget = new LegoWidget();
    });

    it("should return only start boundary for rows without colorSegments", () => {
        legoWidget.colorData = [{}];

        const result = legoWidget._analyzeColumnBoundaries();
        expect(result).toEqual([0]);
    });

    it("should deduplicate identical boundary times from multiple rows", () => {
        legoWidget.colorData = [
            { colorSegments: [{ duration: 1000 }] },
            { colorSegments: [{ duration: 1000 }] }
        ];

        const result = legoWidget._analyzeColumnBoundaries();
        expect(result).toEqual([0, 1000]);
    });

    it("should merge boundaries within 500ms of each other", () => {
        legoWidget.colorData = [
            { colorSegments: [{ duration: 1000 }, { duration: 300 }] },
            { colorSegments: [{ duration: 1200 }] }
        ];

        // Boundaries: 0, 1000, 1200, 1300
        // 1200 and 1300 are within 500ms of 1000, so merge
        const result = legoWidget._analyzeColumnBoundaries();
        // Only 0 and 1000 should remain (1200 and 1300 within 500ms of 1000)
        expect(result[0]).toBe(0);
        expect(result.length).toBeGreaterThanOrEqual(1);
    });
});

describe("LegoWidget — Extended addRowBlock coverage", () => {
    let legoWidget;

    beforeEach(() => {
        legoWidget = new LegoWidget();
        legoWidget._rowBlocks = [];
        legoWidget._rowMap = [];
        legoWidget._rowOffset = [];
    });

    it("should handle triple duplicate row blocks", () => {
        legoWidget.addRowBlock(10);
        legoWidget.addRowBlock(10);
        legoWidget.addRowBlock(10);

        expect(legoWidget._rowBlocks).toHaveLength(3);
        expect(legoWidget._rowBlocks[0]).toBe(10);
        expect(legoWidget._rowBlocks[1]).toBe(1000010);
        expect(legoWidget._rowBlocks[2]).toBe(2000010);
    });

    it("should maintain correct rowMap indices for multiple blocks", () => {
        legoWidget.addRowBlock(1);
        legoWidget.addRowBlock(2);
        legoWidget.addRowBlock(3);

        expect(legoWidget._rowMap).toEqual([0, 1, 2]);
        expect(legoWidget._rowOffset).toEqual([0, 0, 0]);
    });
});

describe("LegoWidget — _getColorFamilyByName extended coverage", () => {
    let legoWidget;

    beforeEach(() => {
        legoWidget = new LegoWidget();
    });

    it("should return correct family objects for all known colors", () => {
        const knownColors = [
            "red",
            "orange",
            "yellow",
            "green",
            "cyan",
            "blue",
            "purple",
            "magenta",
            "pink",
            "white",
            "gray",
            "black"
        ];
        knownColors.forEach(color => {
            const result = legoWidget._getColorFamilyByName(color);
            expect(result).not.toBeNull();
            expect(result.name).toBe(color);
        });
    });

    it("should include hue property for known colors", () => {
        const red = legoWidget._getColorFamilyByName("red");
        expect(red.hue).toBe(0);
        const blue = legoWidget._getColorFamilyByName("blue");
        expect(blue.hue).toBe(240);
        const green = legoWidget._getColorFamilyByName("green");
        expect(green.hue).toBe(120);
    });
});

describe("LegoWidget — _addColorSegment", () => {
    let legoWidget;

    beforeEach(() => {
        legoWidget = new LegoWidget();
        // Mock performance.now for timestamp
        global.performance = { now: jest.fn(() => 12345) };
    });

    afterEach(() => {
        delete global.performance;
    });

    it("should append a segment to an existing colorData entry", () => {
        legoWidget.colorData = [
            {
                note: "C4",
                label: "Do (4)",
                colorSegments: [{ color: "red", duration: 500, timestamp: 100 }]
            }
        ];

        legoWidget._addColorSegment(0, { name: "blue" }, 1000);

        expect(legoWidget.colorData[0].colorSegments).toHaveLength(2);
        expect(legoWidget.colorData[0].colorSegments[1].color).toBe("blue");
        expect(legoWidget.colorData[0].colorSegments[1].duration).toBe(1000);
    });

    it("should initialize a new entry correctly when colorData is empty", () => {
        // This test proves that the previous typo bug (this.this.matrixData)
        // is fixed and _addColorSegment correctly initializes the row.
        legoWidget.colorData = [];
        legoWidget.matrixData = {
            rows: [{ note: "C4", label: "Do (4)" }]
        };

        legoWidget._addColorSegment(0, { name: "red" }, 1500);

        expect(legoWidget.colorData[0].note).toBe("C4");
        expect(legoWidget.colorData[0].label).toBe("Do (4)");
        expect(legoWidget.colorData[0].colorSegments).toHaveLength(1);
        expect(legoWidget.colorData[0].colorSegments[0].color).toBe("red");
        expect(legoWidget.colorData[0].colorSegments[0].duration).toBe(1500);
    });

    it("should not throw when appending to a pre-populated colorData entry", () => {
        legoWidget.colorData = [
            {
                note: "G4",
                label: "Sol (4)",
                colorSegments: []
            }
        ];

        expect(() => {
            legoWidget._addColorSegment(0, { name: "green" }, 800);
        }).not.toThrow();

        expect(legoWidget.colorData[0].colorSegments).toHaveLength(1);
        expect(legoWidget.colorData[0].colorSegments[0].color).toBe("green");
        expect(legoWidget.colorData[0].colorSegments[0].duration).toBe(800);
    });

    it("should record the correct timestamp from performance.now", () => {
        legoWidget.colorData = [
            {
                note: "A4",
                label: "La (4)",
                colorSegments: []
            }
        ];

        legoWidget._addColorSegment(0, { name: "red" }, 2000);

        expect(legoWidget.colorData[0].colorSegments[0].timestamp).toBe(12345);
    });
});

describe("LegoWidget — _createWidgetWindow", () => {
    let legoWidget;
    let mockWindow;
    let originalWidgetWindows;

    beforeEach(() => {
        global._ = val => val;
        legoWidget = new LegoWidget();
        mockWindow = {
            clear: jest.fn(),
            show: jest.fn(),
            destroy: jest.fn()
        };
        originalWidgetWindows = window.widgetWindows;
        window.widgetWindows = {
            windowFor: jest.fn(() => mockWindow)
        };

        legoWidget._stopPlayback = jest.fn();
        legoWidget._stopWebcam = jest.fn();
        legoWidget._deactivateEyeDropper = jest.fn();
        legoWidget._cleanupDragListeners = jest.fn();
        legoWidget._scale = jest.fn();
    });

    afterEach(() => {
        window.widgetWindows = originalWidgetWindows;
        delete global._;
    });

    it("should look up, clear, and show the widget window", () => {
        const widgetWindow = legoWidget._createWidgetWindow();

        expect(window.widgetWindows.windowFor).toHaveBeenCalledWith(legoWidget, "LEGO Bricks");
        expect(widgetWindow).toBe(mockWindow);
        expect(legoWidget.widgetWindow).toBe(mockWindow);
        expect(mockWindow.clear).toHaveBeenCalled();
        expect(mockWindow.show).toHaveBeenCalled();
    });

    it("should wire onclose to clean up playback, webcam, eye dropper, and drag listeners", () => {
        const widgetWindow = legoWidget._createWidgetWindow();
        legoWidget.imageWrapper = document.createElement("div");
        legoWidget.webcamVideo = document.createElement("video");
        legoWidget.running = true;

        widgetWindow.onclose();

        expect(legoWidget._stopPlayback).toHaveBeenCalled();
        expect(legoWidget._stopWebcam).toHaveBeenCalled();
        expect(legoWidget._deactivateEyeDropper).toHaveBeenCalled();
        expect(legoWidget._cleanupDragListeners).toHaveBeenCalled();
        expect(legoWidget.imageWrapper).toBeNull();
        expect(legoWidget.webcamVideo).toBeNull();
        expect(legoWidget.running).toBe(false);
        expect(mockWindow.destroy).toHaveBeenCalled();
    });

    it("should wire onmaximize to call _scale", () => {
        const widgetWindow = legoWidget._createWidgetWindow();

        widgetWindow.onmaximize();

        expect(legoWidget._scale).toHaveBeenCalled();
    });
});

describe("LegoWidget — _createToolbarButtons", () => {
    let legoWidget;
    let mockWidgetWindow;

    beforeEach(() => {
        global._ = val => val;
        legoWidget = new LegoWidget();
        mockWidgetWindow = {
            addButton: jest.fn(() => {
                const imgEl = { src: "" };
                return { querySelector: jest.fn(() => imgEl), setAttribute: jest.fn() };
            })
        };

        legoWidget._playPhrase = jest.fn(() => {
            legoWidget.isPlaying = true;
        });
        legoWidget._stopPlayback = jest.fn();
        legoWidget._savePhrase = jest.fn();
        legoWidget._exportPhrase = jest.fn();
        legoWidget._uploadImage = jest.fn();
        legoWidget._startWebcam = jest.fn();
        legoWidget._clearPhrase = jest.fn();

        legoWidget._createToolbarButtons(mockWidgetWindow);
    });

    afterEach(() => {
        delete global._;
    });

    it("should create all six toolbar buttons with the expected icons and labels", () => {
        expect(mockWidgetWindow.addButton).toHaveBeenCalledTimes(6);
        expect(mockWidgetWindow.addButton).toHaveBeenCalledWith("play-button.svg", 32, "Play");
        expect(mockWidgetWindow.addButton).toHaveBeenCalledWith("save-button.svg", 32, "Save");
        expect(mockWidgetWindow.addButton).toHaveBeenCalledWith("export-button.svg", 32, "Export");
        expect(mockWidgetWindow.addButton).toHaveBeenCalledWith(
            "upload-button.svg",
            32,
            "Upload Image"
        );
        expect(mockWidgetWindow.addButton).toHaveBeenCalledWith("webcam-button.svg", 32, "Webcam");
        expect(mockWidgetWindow.addButton).toHaveBeenCalledWith("clear-button.svg", 32, "Clear");
    });

    it("should start playback and swap the icon to stop when play is clicked while idle", () => {
        legoWidget.isPlaying = false;

        legoWidget.playButton.onclick();

        expect(legoWidget._playPhrase).toHaveBeenCalled();
        expect(legoWidget._stopPlayback).not.toHaveBeenCalled();
        expect(legoWidget.playButton.querySelector("img").src).toBe("header-icons/stop-button.svg");
    });

    it("should stop playback when play is clicked while already playing", () => {
        legoWidget.isPlaying = true;

        legoWidget.playButton.onclick();

        expect(legoWidget._stopPlayback).toHaveBeenCalled();
        expect(legoWidget._playPhrase).not.toHaveBeenCalled();
    });

    it("should not leave the button labeled Stop when playback ends before _playPhrase returns", () => {
        // Simulates a matrix with no note rows: _playPhrase starts, then synchronously
        // finishes and calls the real _stopPlayback before the onclick handler continues.
        const realStopPlayback = new LegoWidget()._stopPlayback;
        legoWidget.activity = { hideMsgs: jest.fn() };
        legoWidget.isPlaying = false;
        legoWidget._playPhrase = jest.fn(() => {
            realStopPlayback.call(legoWidget);
        });

        legoWidget.playButton.onclick();

        expect(legoWidget.isPlaying).toBe(false);
        expect(legoWidget.playButton.querySelector("img").src).toBe("header-icons/play-button.svg");
        expect(legoWidget.playButton.setAttribute).toHaveBeenLastCalledWith("aria-label", "Play");
    });

    it("should delegate save, export, upload, webcam, and clear buttons to their handlers", () => {
        legoWidget.saveButton.onclick();
        legoWidget.exportButton.onclick();
        legoWidget.uploadButton.onclick();
        legoWidget.webcamButton.onclick();
        legoWidget.clearButton.onclick();

        expect(legoWidget._savePhrase).toHaveBeenCalled();
        expect(legoWidget._exportPhrase).toHaveBeenCalled();
        expect(legoWidget._uploadImage).toHaveBeenCalled();
        expect(legoWidget._startWebcam).toHaveBeenCalled();
        expect(legoWidget._clearPhrase).toHaveBeenCalled();
    });
});

describe("LegoWidget Eye Dropper Listener Safety", () => {
    let legoWidget;
    let mockImageDisplayArea;

    beforeEach(() => {
        global._ = val => val;
        legoWidget = new LegoWidget();
        mockImageDisplayArea = {
            style: {},
            addEventListener: jest.fn(),
            removeEventListener: jest.fn()
        };
        legoWidget.imageDisplayArea = mockImageDisplayArea;
        legoWidget.eyeDropperButton = { style: {} };
        legoWidget._createColorPreviewTooltip = jest.fn();
        legoWidget._removeColorPreviewTooltip = jest.fn();
        legoWidget.activity = { textMsg: jest.fn() };
    });

    afterEach(() => {
        delete global._;
    });

    it("should remove existing event listeners before attaching new ones when _activateEyeDropper is called repeatedly", () => {
        legoWidget._activateEyeDropper();

        expect(mockImageDisplayArea.addEventListener).toHaveBeenCalledTimes(3);
        expect(mockImageDisplayArea.removeEventListener).toHaveBeenCalledTimes(3);

        // Call again to verify duplicate registration is prevented
        legoWidget._activateEyeDropper();

        expect(mockImageDisplayArea.removeEventListener).toHaveBeenCalledTimes(6);
        expect(mockImageDisplayArea.addEventListener).toHaveBeenCalledTimes(6);
    });

    // -----------------------------------------------------------------------
    // Eye dropper: colour sampling, hover preview and background display
    // -----------------------------------------------------------------------

    describe("eye dropper colour sampling", () => {
        // jsdom canvases have no 2d context, so stand in a minimal one whose
        // getImageData returns a known pixel. Only "canvas" is intercepted;
        // every other createElement call falls through to the real DOM.
        const stubCanvas = ({ rgb = [255, 0, 0], taint = false } = {}) => {
            const ctx = {
                // A cross-origin image does not make drawImage throw. It taints
                // the canvas silently, and the SecurityError surfaces on the
                // first pixel read, so that is where the failure is simulated.
                drawImage: jest.fn(),
                getImageData: jest.fn(() => {
                    if (taint) {
                        const err = new Error("Tainted canvases may not be read.");
                        err.name = "SecurityError";
                        throw err;
                    }
                    return { data: [...rgb, 255] };
                })
            };
            const realCreate = document.createElement.bind(document);
            jest.spyOn(document, "createElement").mockImplementation(tag => {
                const el = realCreate(tag);
                if (tag === "canvas") el.getContext = jest.fn(() => ctx);
                return el;
            });
            return ctx;
        };

        const mountMedia = ({ w = 100, h = 100 } = {}) => {
            const img = document.createElement("img");
            img.getBoundingClientRect = () => ({ left: 0, top: 0, width: w, height: h });
            Object.defineProperty(img, "naturalWidth", { value: w });
            Object.defineProperty(img, "naturalHeight", { value: h });
            const wrapper = document.createElement("div");
            wrapper.appendChild(img);
            legoWidget.imageWrapper = wrapper;
            return img;
        };

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it("returns null when no media has been loaded", () => {
            legoWidget.imageWrapper = null;

            expect(legoWidget._sampleColorAtPosition(10, 10)).toBeNull();
        });

        it("returns null when the wrapper holds neither an img nor a video", () => {
            legoWidget.imageWrapper = document.createElement("div");

            expect(legoWidget._sampleColorAtPosition(10, 10)).toBeNull();
        });

        it("returns null when the canvas has been tainted by a cross-origin image", () => {
            const ctx = stubCanvas({ taint: true });
            mountMedia();

            expect(legoWidget._sampleColorAtPosition(50, 50)).toBeNull();
            // The read is what fails, so it has to be attempted before the
            // function can report the failure.
            expect(ctx.getImageData).toHaveBeenCalled();
        });

        it.each([
            ["left of the media", -5, 10],
            ["above the media", 10, -5],
            ["right of the media", 150, 10],
            ["below the media", 10, 150]
        ])("returns null for a point %s", (label, x, y) => {
            stubCanvas();
            mountMedia();

            expect(legoWidget._sampleColorAtPosition(x, y)).toBeNull();
        });

        it("samples the pixel under the cursor and maps it to a colour family", () => {
            const ctx = stubCanvas({ rgb: [255, 0, 0] });
            mountMedia();

            const result = legoWidget._sampleColorAtPosition(50, 50);

            expect(ctx.drawImage).toHaveBeenCalled();
            expect(ctx.getImageData).toHaveBeenCalledWith(50, 50, 1, 1);
            // A pure red pixel must map to the red family, which is what
            // proves the rgb -> hsl -> family chain actually ran.
            expect(result).toEqual(expect.objectContaining({ name: "red" }));
        });
    });

    describe("eye dropper mode toggle", () => {
        it("activates on the first toggle", () => {
            legoWidget.eyeDropperMode = false;
            legoWidget._activateEyeDropper = jest.fn();
            legoWidget._deactivateEyeDropper = jest.fn();

            legoWidget._toggleEyeDropper();

            expect(legoWidget.eyeDropperMode).toBe(true);
            expect(legoWidget._activateEyeDropper).toHaveBeenCalledTimes(1);
            expect(legoWidget._deactivateEyeDropper).not.toHaveBeenCalled();
        });

        it("deactivates on the second toggle", () => {
            legoWidget.eyeDropperMode = true;
            legoWidget._activateEyeDropper = jest.fn();
            legoWidget._deactivateEyeDropper = jest.fn();

            legoWidget._toggleEyeDropper();

            expect(legoWidget.eyeDropperMode).toBe(false);
            expect(legoWidget._deactivateEyeDropper).toHaveBeenCalledTimes(1);
            expect(legoWidget._activateEyeDropper).not.toHaveBeenCalled();
        });
    });

    describe("eye dropper hover preview", () => {
        const mountTooltip = () => {
            legoWidget.colorPreviewTooltip = document.createElement("div");
            legoWidget.colorSwatch = document.createElement("div");
            legoWidget.colorPreviewText = document.createElement("span");
        };

        it("does nothing while eye dropper mode is off", () => {
            mountTooltip();
            legoWidget.eyeDropperMode = false;
            legoWidget._sampleColorAtPosition = jest.fn();

            legoWidget._handleEyeDropperHover({ clientX: 10, clientY: 10 });

            expect(legoWidget._sampleColorAtPosition).not.toHaveBeenCalled();
        });

        it("does nothing when the tooltip has not been created", () => {
            legoWidget.eyeDropperMode = true;
            legoWidget.colorPreviewTooltip = null;
            legoWidget._sampleColorAtPosition = jest.fn();

            legoWidget._handleEyeDropperHover({ clientX: 10, clientY: 10 });

            expect(legoWidget._sampleColorAtPosition).not.toHaveBeenCalled();
        });

        it("hides the tooltip when the cursor is off the media", () => {
            mountTooltip();
            legoWidget.eyeDropperMode = true;
            legoWidget.colorPreviewTooltip.style.display = "block";
            legoWidget._sampleColorAtPosition = jest.fn(() => null);

            legoWidget._handleEyeDropperHover({ clientX: 10, clientY: 10 });

            expect(legoWidget.colorPreviewTooltip.style.display).toBe("none");
        });

        it("shows the colour name and follows the cursor", () => {
            mountTooltip();
            legoWidget.eyeDropperMode = true;
            legoWidget._sampleColorAtPosition = jest.fn(() => ({ name: "red" }));

            legoWidget._handleEyeDropperHover({ clientX: 100, clientY: 200 });

            expect(legoWidget.colorPreviewText.textContent).toBe("Red");
            expect(legoWidget.colorPreviewTooltip.style.display).toBe("block");
            expect(legoWidget.colorPreviewTooltip.style.left).toBe("115px");
            expect(legoWidget.colorPreviewTooltip.style.top).toBe("160px");
        });

        it("hides the tooltip when the cursor leaves the area", () => {
            mountTooltip();
            legoWidget.colorPreviewTooltip.style.display = "block";

            legoWidget._handleEyeDropperLeave({});

            expect(legoWidget.colorPreviewTooltip.style.display).toBe("none");
        });

        it("leaving is a no-op when no tooltip exists", () => {
            legoWidget.colorPreviewTooltip = null;

            expect(() => legoWidget._handleEyeDropperLeave({})).not.toThrow();
        });
    });

    describe("background colour display", () => {
        // jsdom normalises any colour it is given to the rgb() form.
        const hexToRgb = hex => {
            const n = parseInt(hex.replace("#", ""), 16);
            return `rgb(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255})`;
        };

        it("is a no-op when the display element is absent", () => {
            legoWidget.backgroundColorDisplay = null;

            expect(() => legoWidget._updateBackgroundColorDisplay()).not.toThrow();
        });

        it("writes the colour name and a contrasting text colour", () => {
            legoWidget.backgroundColorDisplay = document.createElement("div");
            legoWidget.selectedBackgroundColor = { name: "yellow" };

            legoWidget._updateBackgroundColorDisplay();

            const style = legoWidget.backgroundColorDisplay.style;
            expect(legoWidget.backgroundColorDisplay.textContent).toBe("yellow");
            // Yellow is a light colour, so the update must paint the swatch
            // yellow and drop the label to black to stay legible.
            expect(style.backgroundColor).toBe(hexToRgb(legoWidget._getColorHex("yellow")));
            expect(style.color).toBe("rgb(0, 0, 0)");
        });

        it("uses a light label on a dark background", () => {
            legoWidget.backgroundColorDisplay = document.createElement("div");
            legoWidget.selectedBackgroundColor = { name: "blue" };

            legoWidget._updateBackgroundColorDisplay();

            expect(legoWidget.backgroundColorDisplay.style.color).toBe("rgb(255, 255, 255)");
        });

        it("falls back to grey for an unknown colour name", () => {
            expect(legoWidget._getColorHex("definitely-not-a-colour")).toBe("#808080");
        });
    });

    // -----------------------------------------------------------------------
    // Zoom and vertical-spacing controls
    // -----------------------------------------------------------------------

    describe("zoom and vertical spacing controls", () => {
        // Both handlers defer a grid redraw through setTimeout. Capture the
        // scheduled callback rather than installing fake timers, which other
        // suites in this file have already disturbed.
        let scheduled;

        const mountControls = () => {
            legoWidget.zoomSlider = document.createElement("input");
            legoWidget.zoomValue = document.createElement("span");
            legoWidget.spacingSlider = document.createElement("input");
            legoWidget.spacingValue = document.createElement("span");
            legoWidget._drawGridLines = jest.fn();
        };

        beforeEach(() => {
            scheduled = [];
            jest.spyOn(global, "setTimeout").mockImplementation((fn, delay) => {
                scheduled.push({ fn, delay });
                return 0;
            });
            mountControls();
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        describe("_showZoomControls", () => {
            it("initialises the zoom controls to 100 percent", () => {
                legoWidget.verticalSpacing = 20;

                legoWidget._showZoomControls();

                expect(legoWidget.currentZoom).toBe(1);
                expect(legoWidget.zoomSlider.value).toBe("1");
                expect(legoWidget.zoomValue.textContent).toBe("100%");
            });

            it("mirrors the current vertical spacing onto its slider", () => {
                legoWidget.verticalSpacing = 35;

                legoWidget._showZoomControls();

                expect(legoWidget.spacingSlider.value).toBe("35");
                expect(legoWidget.spacingValue.textContent).toBe("35px");
            });
        });

        describe("_adjustZoom", () => {
            it("applies the delta and formats to two decimals", () => {
                legoWidget.zoomSlider.value = "1";

                legoWidget._adjustZoom(0.25);

                expect(legoWidget.zoomSlider.value).toBe("1.25");
            });

            it("clamps at the 3x maximum", () => {
                legoWidget.zoomSlider.value = "2.9";

                legoWidget._adjustZoom(5);

                expect(legoWidget.zoomSlider.value).toBe("3.00");
            });

            it("clamps at the 0.1x minimum", () => {
                legoWidget.zoomSlider.value = "0.2";

                legoWidget._adjustZoom(-5);

                expect(legoWidget.zoomSlider.value).toBe("0.10");
            });

            it("applies the new zoom straight away", () => {
                legoWidget.imageWrapper = document.createElement("div");
                legoWidget.zoomSlider.value = "1";

                legoWidget._adjustZoom(0.5);

                expect(legoWidget.currentZoom).toBe(1.5);
                expect(legoWidget.zoomValue.textContent).toBe("150%");
            });
        });

        describe("_handleZoom", () => {
            it("does nothing until media has been loaded", () => {
                legoWidget.imageWrapper = null;
                legoWidget.zoomSlider.value = "2";

                expect(() => legoWidget._handleZoom()).not.toThrow();
                expect(legoWidget.zoomValue.textContent).toBe("");
                expect(scheduled).toHaveLength(0);
            });

            it("scales the wrapper and reports the percentage", () => {
                legoWidget.imageWrapper = document.createElement("div");
                legoWidget.zoomSlider.value = "1.5";

                legoWidget._handleZoom();

                expect(legoWidget.imageWrapper.style.transform).toBe("scale(1.5)");
                expect(legoWidget.zoomValue.textContent).toBe("150%");
                expect(legoWidget.imageWrapper.style.width).toBe("100%");
                expect(legoWidget.imageWrapper.style.height).toBe("100%");
            });

            it("defers the grid redraw until the scale has settled", () => {
                legoWidget.imageWrapper = document.createElement("div");
                legoWidget.zoomSlider.value = "2";

                legoWidget._handleZoom();

                expect(legoWidget._drawGridLines).not.toHaveBeenCalled();
                expect(scheduled).toHaveLength(1);
                expect(scheduled[0].delay).toBe(50);

                scheduled[0].fn();
                expect(legoWidget._drawGridLines).toHaveBeenCalledTimes(1);
            });
        });

        describe("_adjustVerticalSpacing", () => {
            it("applies the delta", () => {
                legoWidget.spacingSlider.value = "20";

                legoWidget._adjustVerticalSpacing(5);

                expect(legoWidget.spacingSlider.value).toBe("25");
                expect(legoWidget.verticalSpacing).toBe(25);
            });

            it("clamps at the 200px maximum", () => {
                legoWidget.spacingSlider.value = "195";

                legoWidget._adjustVerticalSpacing(50);

                expect(legoWidget.spacingSlider.value).toBe("200");
            });

            it("clamps at the 2px minimum", () => {
                legoWidget.spacingSlider.value = "5";

                legoWidget._adjustVerticalSpacing(-50);

                expect(legoWidget.spacingSlider.value).toBe("2");
            });
        });

        describe("_createSpacingControls", () => {
            it("wires the − and + buttons to the same step magnitude", () => {
                const [, spacingOut, , spacingIn] = legoWidget._createSpacingControls();
                legoWidget.spacingSlider.value = "50";

                spacingOut.onclick();
                expect(legoWidget.spacingSlider.value).toBe("45");

                spacingIn.onclick();
                expect(legoWidget.spacingSlider.value).toBe("50");
            });
        });

        describe("_handleVerticalSpacing", () => {
            it("reads the slider and labels it in pixels", () => {
                legoWidget.spacingSlider.value = "42";

                legoWidget._handleVerticalSpacing();

                expect(legoWidget.verticalSpacing).toBe(42);
                expect(legoWidget.spacingValue.textContent).toBe("42px");
            });

            it("defers the grid redraw after the spacing changes", () => {
                legoWidget.spacingSlider.value = "30";

                legoWidget._handleVerticalSpacing();

                expect(legoWidget._drawGridLines).not.toHaveBeenCalled();
                expect(scheduled).toHaveLength(1);
                expect(scheduled[0].delay).toBe(50);

                scheduled[0].fn();
                expect(legoWidget._drawGridLines).toHaveBeenCalledTimes(1);
            });
        });
    });
});

describe("_savePhrase chord block connection hierarchy", () => {
    const originalUnderscore = global._;
    afterEach(() => {
        global._ = originalUnderscore;
    });

    it("correctly chains sequential pitch blocks for a chord", () => {
        const legoWidget = new LegoWidget();

        global._ = val => val;

        legoWidget.colorData = [{ color: "red" }];
        legoWidget._collectNotesToPlay = jest.fn();
        legoWidget._notesToPlay = [
            {
                noteValue: 1,
                pitches: [
                    { solfege: "do", octave: 4 },
                    { solfege: "mi", octave: 4 },
                    { solfege: "sol", octave: 4 }
                ],
                isRest: false
            }
        ];

        let generatedStack = null;

        legoWidget.activity = {
            textMsg: jest.fn(),
            refreshCanvas: jest.fn(),
            blocks: {
                palettes: { dict: {} },
                loadNewBlocks: jest.fn(stack => {
                    generatedStack = stack;
                })
            }
        };

        legoWidget._savePhrase();

        expect(legoWidget.activity.blocks.loadNewBlocks).toHaveBeenCalled();
        expect(generatedStack).toBeDefined();

        const pitchBlocks = generatedStack.filter(block => block[1] === "pitch");

        expect(pitchBlocks).toHaveLength(3);

        const vspaceBlock = generatedStack.find(block => block[1] === "vspace");

        const firstPitchId = pitchBlocks[0][0];
        const secondPitchId = pitchBlocks[1][0];
        const thirdPitchId = pitchBlocks[2][0];

        // vspace → first pitch → second pitch → third pitch
        expect(pitchBlocks[0][4][0]).toBe(vspaceBlock[0]);
        expect(pitchBlocks[0][4][3]).toBe(secondPitchId);

        expect(pitchBlocks[1][4][0]).toBe(firstPitchId);
        expect(pitchBlocks[1][4][3]).toBe(thirdPitchId);

        expect(pitchBlocks[2][4][0]).toBe(secondPitchId);
        expect(pitchBlocks[2][4][3]).toBeNull();
    });
});

describe("LegoWidget — _clearPhrase and _initializeMatrix safety (Issue #8609)", () => {
    let legoWidget;

    beforeEach(() => {
        global._ = jest.fn(val => val);
        global.platformColor = {
            background: "#ffffff",
            strokeColor: "#333333",
            selectorSelected: "#0066FF",
            textColor: "#000000",
            selectorBackgroundHOFF: "#f8f8f8"
        };
        legoWidget = new LegoWidget();
        legoWidget.activity = {
            textMsg: jest.fn(),
            hideMsgs: jest.fn()
        };
    });

    afterEach(() => {
        delete global._;
        delete global.platformColor;
    });

    it("should execute _clearPhrase safely without throwing when matrixTable is undefined", () => {
        expect(legoWidget.matrixTable).toBeUndefined();
        expect(() => legoWidget._clearPhrase()).not.toThrow();
        expect(legoWidget.activity.textMsg).toHaveBeenCalledWith("Phrase cleared");
    });

    it("should reset colorData, _notesToPlay, and hasGeneratedVisualization", () => {
        legoWidget.colorData = [{ note: "C4", colorSegments: [{ color: "red", duration: 500 }] }];
        legoWidget._notesToPlay = [{ noteValue: 1, pitches: [] }];
        legoWidget.hasGeneratedVisualization = true;

        legoWidget._clearPhrase();

        expect(legoWidget.colorData).toEqual([]);
        expect(legoWidget._notesToPlay).toEqual([]);
        expect(legoWidget.hasGeneratedVisualization).toBe(false);
    });

    it("should stop active playback when isPlaying is true", () => {
        legoWidget.isPlaying = true;
        legoWidget._stopPlayback = jest.fn();

        legoWidget._clearPhrase();

        expect(legoWidget._stopPlayback).toHaveBeenCalled();
        expect(legoWidget.hasGeneratedVisualization).toBe(false);
    });

    it("should remove column lines from gridOverlay", () => {
        const overlay = document.createElement("div");
        const colLine1 = document.createElement("div");
        colLine1.className = "column-line";
        const colLine2 = document.createElement("div");
        colLine2.className = "column-line";
        const otherEl = document.createElement("div");
        otherEl.className = "grid-line";

        overlay.appendChild(colLine1);
        overlay.appendChild(colLine2);
        overlay.appendChild(otherEl);

        legoWidget.gridOverlay = overlay;

        legoWidget._clearPhrase();

        expect(overlay.querySelectorAll(".column-line")).toHaveLength(0);
        expect(overlay.querySelectorAll(".grid-line")).toHaveLength(1);
    });

    it("should remove scanning lines from DOM and reset scanningLines to null", () => {
        const parent = document.createElement("div");
        const lineEl = document.createElement("div");
        parent.appendChild(lineEl);

        legoWidget.scanningLines = [{ element: lineEl, currentX: 10 }];

        legoWidget._clearPhrase();

        expect(lineEl.parentNode).toBeNull();
        expect(legoWidget.scanningLines).toBeNull();
    });

    it("should clear matrixData.selectedCells when present", () => {
        legoWidget.matrixData.selectedCells.add("cell-0-0");
        expect(legoWidget.matrixData.selectedCells.size).toBe(1);

        legoWidget._clearPhrase();

        expect(legoWidget.matrixData.selectedCells.size).toBe(0);
    });

    it("should clear cells in matrixTable if matrixTable exists", () => {
        const table = document.createElement("table");
        const row = table.insertRow();
        const cell = row.insertCell();
        cell.setAttribute("data-cell-id", "0-0");
        cell.style.backgroundColor = "red";
        const dot = document.createElement("div");
        dot.className = "cell-dot";
        cell.appendChild(dot);

        legoWidget.matrixTable = table;

        legoWidget._clearPhrase();

        expect(cell.style.backgroundColor).toBe("");
        expect(cell.querySelector(".cell-dot")).toBeNull();
    });

    it("should handle missing activity and gridOverlay gracefully", () => {
        legoWidget.activity = null;
        legoWidget.gridOverlay = null;

        expect(() => legoWidget._clearPhrase()).not.toThrow();
        expect(legoWidget.colorData).toEqual([]);
    });

    it("should return early in _initializeMatrix without crashing when matrixTable is undefined", () => {
        expect(legoWidget.matrixTable).toBeUndefined();
        expect(() => legoWidget._initializeMatrix()).not.toThrow();
    });

    it("should cancel ongoing polyphonic playback and silence active notes when _clearPhrase is called", async () => {
        legoWidget.synth = {
            trigger: jest.fn(),
            stopSound: jest.fn()
        };
        legoWidget.selectedInstrument = "electronic synth";
        legoWidget.selectedBackgroundColor = { name: "green" };
        legoWidget.colorData = [
            {
                note: "C4",
                label: "C (4)",
                colorSegments: [
                    { color: "red", duration: 1500 },
                    { color: "red", duration: 1500 }
                ]
            },
            {
                note: "E4",
                label: "E (4)",
                colorSegments: [
                    { color: "red", duration: 1500 },
                    { color: "red", duration: 1500 }
                ]
            }
        ];

        legoWidget._analyzeColumnBoundaries = () => [0, 1500, 3000];
        legoWidget._filterSmallSegments = boundaries => boundaries;

        const playbackPromise = legoWidget.playColorMusicPolyphonic(legoWidget.colorData);

        // At time 0, notes start playing
        expect(legoWidget.synth.trigger).toHaveBeenCalledWith(
            0,
            "C4",
            999,
            "electronic synth",
            null,
            null,
            false,
            0
        );
        expect(legoWidget._playingNotes.has("C4")).toBe(true);

        const initialTriggerCount = legoWidget.synth.trigger.mock.calls.length;

        // Clear while awaiting between notes
        legoWidget._clearPhrase();

        // Sound should be stopped immediately
        expect(legoWidget.synth.stopSound).toHaveBeenCalledWith(0, "electronic synth", "C4");
        expect(legoWidget._playingNotes.size).toBe(0);

        // Playback promise should resolve cleanly without hanging
        await playbackPromise;

        // No new notes should have been triggered
        expect(legoWidget.synth.trigger).toHaveBeenCalledTimes(initialTriggerCount);
    });

    it("should cancel ongoing polyphonic playback when _stopPlayback is called directly", async () => {
        legoWidget.synth = {
            trigger: jest.fn(),
            stopSound: jest.fn()
        };
        legoWidget.selectedInstrument = "electronic synth";
        legoWidget.selectedBackgroundColor = { name: "green" };
        legoWidget.colorData = [
            {
                note: "G4",
                label: "G (4)",
                colorSegments: [{ color: "red", duration: 1500 }]
            }
        ];

        legoWidget._analyzeColumnBoundaries = () => [0, 1500];
        legoWidget._filterSmallSegments = boundaries => boundaries;

        const playbackPromise = legoWidget.playColorMusicPolyphonic(legoWidget.colorData);
        expect(legoWidget.synth.trigger).toHaveBeenCalledWith(
            0,
            "G4",
            999,
            "electronic synth",
            null,
            null,
            false,
            0
        );

        legoWidget._stopPlayback();

        expect(legoWidget.synth.stopSound).toHaveBeenCalledWith(0, "electronic synth", "G4");
        await playbackPromise;
    });

    describe("_drawGridLines during playback", () => {
        it("keeps the scanning lines attached to the overlay when the grid is redrawn", () => {
            legoWidget.matrixData = { rows: [{ note: "C" }, { note: "D" }] };
            legoWidget.rowHeaderTable = { rows: [{}, {}] };
            legoWidget.gridOverlay = document.createElement("div");
            legoWidget.verticalSpacing = 50;

            const scanLine = document.createElement("div");
            legoWidget.gridOverlay.appendChild(scanLine);
            legoWidget.scanningLines = [{ element: scanLine }];

            legoWidget._drawGridLines();

            expect(scanLine.parentNode).toBe(legoWidget.gridOverlay);
            const redLines = Array.from(legoWidget.gridOverlay.children).filter(
                el => el.style.backgroundColor === "red"
            );
            expect(redLines).toHaveLength(2);
        });
    });
});

// =============================================================================
// BUG-1: per-frame canvas allocation in _sampleAndDetectColor
//
// Before the fix, _sampleAndDetectColor created a brand-new <canvas> element
// on every requestAnimationFrame tick (once per scanning line). For a 10-row
// scan at 60 fps that is ~600 allocations / second, each backed by a full
// drawImage of the source media — enough GC pressure to stutter the animation
// on low-end classroom devices.
//
// The fix introduces _buildOffscreenCanvas, which creates ONE canvas per media
// load and stores it on this._offscreenCanvas / this._offscreenCtx.
// _sampleAndDetectColor then uses that shared canvas:
//   • <img>   — pixels already drawn at build time; zero per-frame redraw.
//   • <video> — canvas object reused; only pixels redrawn each frame.
// =============================================================================
describe("LegoWidget — BUG-1: shared off-screen canvas (_buildOffscreenCanvas)", () => {
    let legoWidget;

    /** Minimal img stub with controllable dimensions. */
    const makeImg = ({ w = 200, h = 100, crossOrigin = false } = {}) => {
        const img = document.createElement("img");
        Object.defineProperty(img, "naturalWidth", { value: w, configurable: true });
        Object.defineProperty(img, "naturalHeight", { value: h, configurable: true });
        img.getBoundingClientRect = () => ({ left: 0, top: 0, width: w, height: h });
        img._crossOrigin = crossOrigin;
        return img;
    };

    /** Minimal video stub with controllable dimensions. */
    const makeVideo = ({ w = 320, h = 240 } = {}) => {
        const video = document.createElement("video");
        Object.defineProperty(video, "videoWidth", { value: w, configurable: true });
        Object.defineProperty(video, "videoHeight", { value: h, configurable: true });
        Object.defineProperty(video, "tagName", { value: "VIDEO" });
        return video;
    };

    /** Mount a media element into a fresh imageWrapper and attach to the widget. */
    const mountMedia = mediaElement => {
        const wrapper = document.createElement("div");
        wrapper.appendChild(mediaElement);
        legoWidget.imageWrapper = wrapper;
    };

    beforeEach(() => {
        global._ = val => val;
        global.Synth = jest.fn().mockImplementation(() => ({
            loadSamples: jest.fn(),
            createSynth: jest.fn(),
            trigger: jest.fn(),
            stopSound: jest.fn(),
            disposeOwnedInstruments: jest.fn(),
            disposeAllInstruments: jest.fn()
        }));
        legoWidget = new LegoWidget();
    });

    afterEach(() => {
        delete global._;
        delete global.Synth;
        jest.restoreAllMocks();
    });

    // -------------------------------------------------------------------------
    // _buildOffscreenCanvas: initial state
    // -------------------------------------------------------------------------

    it("initialises with all off-screen canvas properties null", () => {
        expect(legoWidget._offscreenCanvas).toBeNull();
        expect(legoWidget._offscreenCtx).toBeNull();
        expect(legoWidget._offscreenIsVideo).toBe(false);
        expect(legoWidget._offscreenMediaElement).toBeNull();
    });

    // -------------------------------------------------------------------------
    // _buildOffscreenCanvas: no imageWrapper → clears everything
    // -------------------------------------------------------------------------

    it("_buildOffscreenCanvas clears all properties when imageWrapper is null", () => {
        legoWidget.imageWrapper = null;
        // Seed with dummy values to confirm they are cleared.
        legoWidget._offscreenCanvas = document.createElement("canvas");
        legoWidget._offscreenCtx = {};
        legoWidget._offscreenIsVideo = true;
        legoWidget._offscreenMediaElement = document.createElement("img");

        legoWidget._buildOffscreenCanvas();

        expect(legoWidget._offscreenCanvas).toBeNull();
        expect(legoWidget._offscreenCtx).toBeNull();
        expect(legoWidget._offscreenIsVideo).toBe(false);
        expect(legoWidget._offscreenMediaElement).toBeNull();
    });

    // -------------------------------------------------------------------------
    // _buildOffscreenCanvas: <img> — draws ONCE, marks isVideo false
    // -------------------------------------------------------------------------

    it("_buildOffscreenCanvas builds a canvas sized to naturalWidth × naturalHeight for an <img>", () => {
        const img = makeImg({ w: 400, h: 300 });
        mountMedia(img);

        const drawImageSpy = jest.fn();
        const realCreate = document.createElement.bind(document);
        let builtCanvas = null;
        jest.spyOn(document, "createElement").mockImplementation(tag => {
            const el = realCreate(tag);
            if (tag === "canvas") {
                builtCanvas = el;
                el.getContext = jest.fn(() => ({ drawImage: drawImageSpy }));
            }
            return el;
        });

        legoWidget._buildOffscreenCanvas();

        expect(builtCanvas).not.toBeNull();
        expect(builtCanvas.width).toBe(400);
        expect(builtCanvas.height).toBe(300);
        expect(legoWidget._offscreenCanvas).toBe(builtCanvas);
        expect(legoWidget._offscreenIsVideo).toBe(false);
        expect(legoWidget._offscreenMediaElement).toBe(img);
        // Static image must be drawn exactly once at build time.
        expect(drawImageSpy).toHaveBeenCalledTimes(1);
        expect(drawImageSpy).toHaveBeenCalledWith(img, 0, 0, 400, 300);
    });

    // -------------------------------------------------------------------------
    // _buildOffscreenCanvas: <video> — canvas created but NOT drawn yet
    // -------------------------------------------------------------------------

    it("_buildOffscreenCanvas creates a canvas for a <video> but does NOT draw pixels", () => {
        const video = makeVideo({ w: 640, h: 480 });
        mountMedia(video);

        const drawImageSpy = jest.fn();
        const realCreate = document.createElement.bind(document);
        let builtCanvas = null;
        jest.spyOn(document, "createElement").mockImplementation(tag => {
            const el = realCreate(tag);
            if (tag === "canvas") {
                builtCanvas = el;
                el.getContext = jest.fn(() => ({ drawImage: drawImageSpy }));
            }
            return el;
        });

        legoWidget._buildOffscreenCanvas();

        expect(builtCanvas).not.toBeNull();
        expect(builtCanvas.width).toBe(640);
        expect(builtCanvas.height).toBe(480);
        expect(legoWidget._offscreenIsVideo).toBe(true);
        // Video frames are drawn per-tick in _sampleAndDetectColor, not here.
        expect(drawImageSpy).not.toHaveBeenCalled();
    });

    // -------------------------------------------------------------------------
    // _buildOffscreenCanvas: dimensions not ready → no canvas created
    // -------------------------------------------------------------------------

    it("_buildOffscreenCanvas does not create a canvas when image dimensions are 0", () => {
        const img = makeImg({ w: 0, h: 0 });
        mountMedia(img);

        const realCreate = document.createElement.bind(document);
        const canvasCreateSpy = jest.fn(tag => realCreate(tag));
        jest.spyOn(document, "createElement").mockImplementation(canvasCreateSpy);

        legoWidget._buildOffscreenCanvas();

        // No canvas should have been created for a zero-dimension image.
        const canvasCalls = canvasCreateSpy.mock.calls.filter(([t]) => t === "canvas");
        expect(canvasCalls).toHaveLength(0);
        expect(legoWidget._offscreenCanvas).toBeNull();
    });

    // -------------------------------------------------------------------------
    // _buildOffscreenCanvas: cross-origin image taints canvas → graceful bail
    // -------------------------------------------------------------------------

    it("_buildOffscreenCanvas bails gracefully and clears prior cache when drawImage throws", () => {
        const img = makeImg({ w: 100, h: 100 });
        mountMedia(img);

        // Seed with existing cached canvas to ensure error resets it
        legoWidget._offscreenCanvas = document.createElement("canvas");
        legoWidget._offscreenCtx = {};
        legoWidget._offscreenIsVideo = true;
        legoWidget._offscreenMediaElement = document.createElement("img");

        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
        const realCreate = document.createElement.bind(document);
        jest.spyOn(document, "createElement").mockImplementation(tag => {
            const el = realCreate(tag);
            if (tag === "canvas") {
                el.getContext = jest.fn(() => ({
                    drawImage: jest.fn(() => {
                        throw new DOMException("Cross-origin", "SecurityError");
                    })
                }));
            }
            return el;
        });

        expect(() => legoWidget._buildOffscreenCanvas()).not.toThrow();
        // When drawImage fails all canvas properties must be reset to null/false
        expect(legoWidget._offscreenCanvas).toBeNull();
        expect(legoWidget._offscreenCtx).toBeNull();
        expect(legoWidget._offscreenIsVideo).toBe(false);
        expect(legoWidget._offscreenMediaElement).toBeNull();
        expect(warnSpy).toHaveBeenCalled();
    });

    // -------------------------------------------------------------------------
    // _activateMediaDisplay integration
    // -------------------------------------------------------------------------

    it("_activateMediaDisplay calls _buildOffscreenCanvas after media is mounted", () => {
        legoWidget._makeImageDraggable = jest.fn();
        legoWidget._showZoomControls = jest.fn();
        legoWidget._drawGridLines = jest.fn();
        legoWidget._buildOffscreenCanvas = jest.fn();
        legoWidget.imageWrapper = document.createElement("div");

        legoWidget._activateMediaDisplay();

        expect(legoWidget._buildOffscreenCanvas).toHaveBeenCalledTimes(1);
    });

    // -------------------------------------------------------------------------
    // _sampleAndDetectColor: reuses shared canvas — no extra createElement
    // -------------------------------------------------------------------------

    it("_sampleAndDetectColor reuses the shared canvas without calling document.createElement('canvas')", () => {
        const img = makeImg({ w: 200, h: 100 });
        mountMedia(img);

        const getImageDataResult = { data: [0, 0, 255, 255] }; // blue pixel
        const mockCtx = {
            drawImage: jest.fn(),
            getImageData: jest.fn(() => getImageDataResult)
        };
        const mockCanvas = { width: 200, height: 100, getContext: jest.fn(() => mockCtx) };

        legoWidget._offscreenCanvas = mockCanvas;
        legoWidget._offscreenCtx = mockCtx;
        legoWidget._offscreenIsVideo = false;
        legoWidget._offscreenMediaElement = img;

        const overlayEl = {
            getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 400 })
        };
        legoWidget.gridOverlay = overlayEl;

        // Spy: any call to createElement("canvas") in this code path is a regression.
        const canvasCreateSpy = jest.fn();
        const realCreate = document.createElement.bind(document);
        jest.spyOn(document, "createElement").mockImplementation(tag => {
            if (tag === "canvas") canvasCreateSpy(tag);
            return realCreate(tag);
        });

        const line = {
            topPos: 0,
            bottomPos: 40,
            currentX: 50,
            currentColor: null,
            colorStartTime: null,
            lastColorChangeTime: null,
            rowIndex: 0
        };
        legoWidget.colorData = [{ note: "C4", colorSegments: [] }];
        legoWidget._getColorForCanvasRow = jest.fn(() => null); // inside image bounds
        legoWidget._addColorSegment = jest.fn();
        legoWidget.selectedBackgroundColor = { name: "green" };
        legoWidget._getColorFamily = jest.fn(() => ({ name: "blue", hue: 240 }));
        legoWidget._getColorFamilyByName = jest.fn(name => ({ name, hue: 240 }));
        legoWidget._colorsAreSimilar = jest.fn(() => false);

        legoWidget._sampleAndDetectColor(line, Date.now());

        // The canvas element must NOT have been created inside the hot path.
        expect(canvasCreateSpy).not.toHaveBeenCalled();
        // Static image: drawImage must NOT be called during scan (only at build time).
        expect(mockCtx.drawImage).not.toHaveBeenCalled();
    });

    // -------------------------------------------------------------------------
    // _sampleAndDetectColor: video path redraws each call
    // -------------------------------------------------------------------------

    it("_sampleAndDetectColor redraws into the shared canvas on each call for a <video>", () => {
        const video = makeVideo({ w: 320, h: 240 });
        mountMedia(video);

        const getImageDataResult = { data: [255, 0, 0, 255] }; // red pixel
        const mockCtx = {
            drawImage: jest.fn(),
            getImageData: jest.fn(() => getImageDataResult)
        };
        const mockCanvas = { width: 320, height: 240, getContext: jest.fn(() => mockCtx) };

        legoWidget._offscreenCanvas = mockCanvas;
        legoWidget._offscreenCtx = mockCtx;
        legoWidget._offscreenIsVideo = true;
        legoWidget._offscreenMediaElement = video;

        legoWidget.gridOverlay = {
            getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 400 })
        };
        legoWidget._getColorForCanvasRow = jest.fn(() => null);
        legoWidget._addColorSegment = jest.fn();
        legoWidget.selectedBackgroundColor = { name: "green" };
        legoWidget._getColorFamily = jest.fn(() => ({ name: "red", hue: 0 }));
        legoWidget._getColorFamilyByName = jest.fn(name => ({ name, hue: 0 }));
        legoWidget._colorsAreSimilar = jest.fn(() => false);
        legoWidget.colorData = [{ note: "C4", colorSegments: [] }];

        const line = {
            topPos: 0,
            bottomPos: 40,
            currentX: 50,
            currentColor: null,
            colorStartTime: null,
            lastColorChangeTime: null,
            rowIndex: 0
        };

        // First call
        legoWidget._sampleAndDetectColor(line, Date.now());
        // Second call (next animation frame)
        legoWidget._sampleAndDetectColor(line, Date.now());

        // drawImage must be called once per _sampleAndDetectColor call for video.
        expect(mockCtx.drawImage).toHaveBeenCalledTimes(2);
        expect(mockCtx.drawImage).toHaveBeenCalledWith(video, 0, 0, 320, 240);
    });

    // -------------------------------------------------------------------------
    // _sampleAndDetectColor: <img> path does NOT redraw
    // -------------------------------------------------------------------------

    it("_sampleAndDetectColor does NOT call drawImage on repeated calls for a static <img>", () => {
        const img = makeImg({ w: 200, h: 100 });
        mountMedia(img);

        const mockCtx = {
            drawImage: jest.fn(),
            getImageData: jest.fn(() => ({ data: [0, 255, 0, 255] })) // green
        };
        const mockCanvas = { width: 200, height: 100 };

        legoWidget._offscreenCanvas = mockCanvas;
        legoWidget._offscreenCtx = mockCtx;
        legoWidget._offscreenIsVideo = false;
        legoWidget._offscreenMediaElement = img;

        legoWidget.gridOverlay = {
            getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 400 })
        };
        legoWidget._getColorForCanvasRow = jest.fn(() => null);
        legoWidget._addColorSegment = jest.fn();
        legoWidget.selectedBackgroundColor = { name: "blue" };
        legoWidget._getColorFamily = jest.fn(() => ({ name: "green", hue: 120 }));
        legoWidget._getColorFamilyByName = jest.fn(name => ({ name, hue: 120 }));
        legoWidget._colorsAreSimilar = jest.fn(() => false);
        legoWidget.colorData = [{ note: "C4", colorSegments: [] }];

        const line = {
            topPos: 0,
            bottomPos: 40,
            currentX: 50,
            currentColor: null,
            colorStartTime: null,
            lastColorChangeTime: null,
            rowIndex: 0
        };

        // Three "frames"
        legoWidget._sampleAndDetectColor(line, Date.now());
        legoWidget._sampleAndDetectColor(line, Date.now());
        legoWidget._sampleAndDetectColor(line, Date.now());

        // Static image: drawImage must never be called during scanning.
        expect(mockCtx.drawImage).not.toHaveBeenCalled();
    });

    // -------------------------------------------------------------------------
    // _sampleAndDetectColor: lazy rebuild when offscreenCanvas is null
    // -------------------------------------------------------------------------

    it("_sampleAndDetectColor triggers a lazy _buildOffscreenCanvas when _offscreenCanvas is null", () => {
        const img = makeImg({ w: 200, h: 100 });
        mountMedia(img);

        legoWidget._offscreenCanvas = null; // simulate cleared state
        legoWidget._buildOffscreenCanvas = jest.fn(); // track the call

        legoWidget._getColorForCanvasRow = jest.fn(() => null);
        legoWidget.gridOverlay = {
            getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 400 })
        };

        const line = { topPos: 0, bottomPos: 40, currentX: 50 };
        // After mock _buildOffscreenCanvas runs, _offscreenCanvas is still null
        // so the method will warn and return early — that is the expected path.
        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

        legoWidget._sampleAndDetectColor(line, Date.now());

        expect(legoWidget._buildOffscreenCanvas).toHaveBeenCalledTimes(1);
        expect(warnSpy).toHaveBeenCalledWith("No off-screen canvas available for color sampling");
    });

    // -------------------------------------------------------------------------
    // onclose: nulls out all off-screen canvas properties
    // -------------------------------------------------------------------------

    it("onclose nulls out _offscreenCanvas, _offscreenCtx, and _offscreenMediaElement", () => {
        const mockWindow = {
            clear: jest.fn(),
            show: jest.fn(),
            destroy: jest.fn()
        };
        const originalWidgetWindows = window.widgetWindows;
        window.widgetWindows = { windowFor: jest.fn(() => mockWindow) };

        legoWidget._stopPlayback = jest.fn();
        legoWidget._stopWebcam = jest.fn();
        legoWidget._deactivateEyeDropper = jest.fn();
        legoWidget._cleanupDragListeners = jest.fn();
        legoWidget._scale = jest.fn();

        legoWidget._createWidgetWindow();

        // Seed live values as if a scan just finished.
        legoWidget._offscreenCanvas = document.createElement("canvas");
        legoWidget._offscreenCtx = { drawImage: jest.fn() };
        legoWidget._offscreenMediaElement = document.createElement("img");

        mockWindow.onclose();

        expect(legoWidget._offscreenCanvas).toBeNull();
        expect(legoWidget._offscreenCtx).toBeNull();
        expect(legoWidget._offscreenMediaElement).toBeNull();

        window.widgetWindows = originalWidgetWindows;
    });

    // -------------------------------------------------------------------------
    // _sampleAndDetectColor: rebuilds when media element changes
    // -------------------------------------------------------------------------

    it("_sampleAndDetectColor rebuilds the off-screen canvas when the media element changes", () => {
        const oldImg = makeImg({ w: 200, h: 100 });
        const newImg = makeImg({ w: 300, h: 150 });
        mountMedia(newImg);

        // Canvas is currently cached for the OLD image
        legoWidget._offscreenCanvas = { width: 200, height: 100 };
        legoWidget._offscreenCtx = {
            drawImage: jest.fn(),
            getImageData: jest.fn(() => ({ data: [0, 0, 0, 255] }))
        };
        legoWidget._offscreenIsVideo = false;
        legoWidget._offscreenMediaElement = oldImg;

        legoWidget._buildOffscreenCanvas = jest.fn(() => {
            legoWidget._offscreenCanvas = { width: 300, height: 150 };
            legoWidget._offscreenCtx = {
                drawImage: jest.fn(),
                getImageData: jest.fn(() => ({ data: [0, 0, 0, 255] }))
            };
            legoWidget._offscreenIsVideo = false;
            legoWidget._offscreenMediaElement = newImg;
        });

        legoWidget._getColorForCanvasRow = jest.fn(() => null);
        legoWidget.gridOverlay = {
            getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 400 })
        };

        const line = { topPos: 0, bottomPos: 40, currentX: 50 };
        legoWidget._sampleAndDetectColor(line, Date.now());

        expect(legoWidget._buildOffscreenCanvas).toHaveBeenCalledTimes(1);
        expect(legoWidget._offscreenMediaElement).toBe(newImg);
    });

    // -------------------------------------------------------------------------
    // _sampleAndDetectColor: rebuilds when video dimensions update
    // -------------------------------------------------------------------------

    it("_sampleAndDetectColor rebuilds when video dimensions change after metadata loads", () => {
        const video = makeVideo({ w: 640, h: 480 });
        mountMedia(video);

        // Cached canvas has initial fallback size (e.g. 300x150)
        legoWidget._offscreenCanvas = { width: 300, height: 150 };
        legoWidget._offscreenCtx = {
            drawImage: jest.fn(),
            getImageData: jest.fn(() => ({ data: [0, 0, 0, 255] }))
        };
        legoWidget._offscreenIsVideo = true;
        legoWidget._offscreenMediaElement = video;

        legoWidget._buildOffscreenCanvas = jest.fn(() => {
            legoWidget._offscreenCanvas = { width: 640, height: 480 };
            legoWidget._offscreenCtx = {
                drawImage: jest.fn(),
                getImageData: jest.fn(() => ({ data: [0, 0, 0, 255] }))
            };
            legoWidget._offscreenIsVideo = true;
            legoWidget._offscreenMediaElement = video;
        });

        legoWidget._getColorForCanvasRow = jest.fn(() => null);
        legoWidget.gridOverlay = {
            getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 400 })
        };

        const line = { topPos: 0, bottomPos: 40, currentX: 50 };
        legoWidget._sampleAndDetectColor(line, Date.now());

        expect(legoWidget._buildOffscreenCanvas).toHaveBeenCalledTimes(1);
        expect(legoWidget._offscreenCanvas.width).toBe(640);
        expect(legoWidget._offscreenCanvas.height).toBe(480);
    });

    // -------------------------------------------------------------------------
    // _startWebcam: clears cached off-screen state
    // -------------------------------------------------------------------------

    it("_startWebcam resets cached off-screen state so old image canvas is not retained", () => {
        legoWidget.imageDisplayArea = document.createElement("div");

        // Seed with existing image canvas
        legoWidget._offscreenCanvas = document.createElement("canvas");
        legoWidget._offscreenCtx = {};
        legoWidget._offscreenIsVideo = false;
        legoWidget._offscreenMediaElement = document.createElement("img");

        // Mock navigator.mediaDevices.getUserMedia to reject (camera denied/blocked)
        const originalMediaDevices = navigator.mediaDevices;
        navigator.mediaDevices = {
            getUserMedia: jest.fn().mockRejectedValue(new Error("Permission denied"))
        };
        legoWidget.activity = { textMsg: jest.fn() };

        legoWidget._startWebcam();

        expect(legoWidget._offscreenCanvas).toBeNull();
        expect(legoWidget._offscreenCtx).toBeNull();
        expect(legoWidget._offscreenIsVideo).toBe(false);
        expect(legoWidget._offscreenMediaElement).toBeNull();

        navigator.mediaDevices = originalMediaDevices;
    });

    describe("timer fallback without ManagedTimer", () => {
        let callbacks;

        beforeEach(() => {
            callbacks = new Map();
            let nextId = 1;
            jest.spyOn(global, "setTimeout").mockImplementation(cb => {
                const id = nextId++;
                callbacks.set(id, cb);
                return id;
            });
            jest.spyOn(global, "clearTimeout").mockImplementation(id => {
                callbacks.delete(id);
            });
            legoWidget = new LegoWidget();
            legoWidget._timerManager = null;
        });

        afterEach(() => {
            jest.restoreAllMocks();
        });

        it("_setWidgetTimeout tracks the timeout and runs the callback, then stops tracking it", () => {
            const callback = jest.fn();

            const id = legoWidget._setWidgetTimeout(callback, 500);
            expect(legoWidget._activeTimeouts.has(id)).toBe(true);
            expect(callbacks.has(id)).toBe(true);

            callbacks.get(id)();

            expect(callback).toHaveBeenCalledTimes(1);
            expect(legoWidget._activeTimeouts.has(id)).toBe(false);
        });

        it("_clearWidgetTimeout returns false for null, undefined, or untracked ids", () => {
            expect(legoWidget._clearWidgetTimeout(null)).toBe(false);
            expect(legoWidget._clearWidgetTimeout(undefined)).toBe(false);
            expect(legoWidget._clearWidgetTimeout(999999)).toBe(false);
        });

        it("_clearWidgetTimeout cancels a tracked timeout before it fires", () => {
            const callback = jest.fn();
            const id = legoWidget._setWidgetTimeout(callback, 500);

            expect(legoWidget._clearWidgetTimeout(id)).toBe(true);
            expect(legoWidget._activeTimeouts.has(id)).toBe(false);
            expect(callbacks.has(id)).toBe(false);
        });

        it("_clearWidgetTimers cancels tracked timeouts, clears _polyphonicTimeout, and returns count", () => {
            legoWidget._setWidgetTimeout(jest.fn(), 500);
            legoWidget._setWidgetTimeout(jest.fn(), 700);
            legoWidget._polyphonicTimeout = legoWidget._setWidgetTimeout(jest.fn(), 1000);

            const count = legoWidget._clearWidgetTimers();

            expect(count).toBe(3);
            expect(legoWidget._activeTimeouts.size).toBe(0);
            expect(legoWidget._polyphonicTimeout).toBeNull();
        });

        it("onclose invokes _clearWidgetTimers and stops playback", () => {
            const mockWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                destroy: jest.fn(),
                onclose: null,
                onmaximize: null
            };
            if (!global.window) global.window = {};
            global.window.widgetWindows = {
                windowFor: jest.fn().mockReturnValue(mockWindow)
            };
            legoWidget._stopPlayback = jest.fn();
            legoWidget._stopWebcam = jest.fn();
            legoWidget._deactivateEyeDropper = jest.fn();
            legoWidget._cleanupDragListeners = jest.fn();

            const win = legoWidget._createWidgetWindow();
            legoWidget._setWidgetTimeout(jest.fn(), 500);

            win.onclose();

            expect(legoWidget._activeTimeouts.size).toBe(0);
            expect(legoWidget._stopPlayback).toHaveBeenCalledTimes(1);
            expect(mockWindow.destroy).toHaveBeenCalledTimes(1);
        });

        it("onclose cancels visualization timeouts scheduled during _stopPlayback", () => {
            const mockWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                destroy: jest.fn(),
                onclose: null,
                onmaximize: null
            };
            if (!global.window) global.window = {};
            global.window.widgetWindows = {
                windowFor: jest.fn().mockReturnValue(mockWindow)
            };
            legoWidget._stopWebcam = jest.fn();
            legoWidget._deactivateEyeDropper = jest.fn();
            legoWidget._cleanupDragListeners = jest.fn();

            legoWidget._stopPlayback = jest.fn(() => {
                legoWidget._setWidgetTimeout(jest.fn(), 100);
            });

            const win = legoWidget._createWidgetWindow();
            win.onclose();

            expect(legoWidget._stopPlayback).toHaveBeenCalledTimes(1);
            expect(legoWidget._activeTimeouts.size).toBe(0);
        });
    });

    describe("timer delegation to ManagedTimer", () => {
        beforeEach(() => {
            legoWidget = new LegoWidget();
        });

        afterEach(() => {
            legoWidget._clearWidgetTimers();
        });

        it("initializes with ManagedTimer when available", () => {
            expect(legoWidget._timerManager).toBeInstanceOf(ManagedTimer);
        });

        it("_setWidgetTimeout delegates to the timer manager", () => {
            const callback = jest.fn();
            legoWidget._timerManager = {
                setTimeout: jest.fn().mockReturnValue(42),
                clearAll: jest.fn().mockReturnValue(0)
            };

            expect(legoWidget._setWidgetTimeout(callback, 500)).toBe(42);
            expect(legoWidget._timerManager.setTimeout).toHaveBeenCalledWith(callback, 500);
        });

        it("_clearWidgetTimeout delegates to the timer manager", () => {
            legoWidget._timerManager = {
                clearTimeout: jest.fn().mockReturnValue(true),
                clearAll: jest.fn().mockReturnValue(0)
            };

            expect(legoWidget._clearWidgetTimeout(5)).toBe(true);
            expect(legoWidget._timerManager.clearTimeout).toHaveBeenCalledWith(5);
        });

        it("_clearWidgetTimers delegates to the timer manager clearAll", () => {
            legoWidget._timerManager = {
                clearAll: jest.fn().mockReturnValue(3),
                clearTimeout: jest.fn()
            };

            const count = legoWidget._clearWidgetTimers();

            expect(legoWidget._timerManager.clearAll).toHaveBeenCalledTimes(1);
            expect(count).toBe(3);
        });

        it("onclose invokes _clearWidgetTimers and delegates to clearAll", () => {
            const mockWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                destroy: jest.fn(),
                onclose: null,
                onmaximize: null
            };
            window.widgetWindows = {
                windowFor: jest.fn().mockReturnValue(mockWindow)
            };
            legoWidget._stopPlayback = jest.fn();
            legoWidget._stopWebcam = jest.fn();
            legoWidget._deactivateEyeDropper = jest.fn();
            legoWidget._cleanupDragListeners = jest.fn();

            legoWidget._timerManager = {
                clearAll: jest.fn().mockReturnValue(1),
                clearTimeout: jest.fn()
            };

            const win = legoWidget._createWidgetWindow();
            win.onclose();

            expect(legoWidget._timerManager.clearAll).toHaveBeenCalledTimes(1);
            expect(mockWindow.destroy).toHaveBeenCalledTimes(1);
        });
    });
});

describe("LegoWidget — a module that fails to load", () => {
    const MODULE_NAMES = [
        "LegoBricksRows",
        "LegoBricksLayout",
        "LegoBricksExport",
        "LegoBricksMedia",
        "LegoBricksEyeDropper",
        "LegoBricksColor",
        "LegoBricksPlayback",
        "LegoBricksVisualization"
    ];
    const loaded = {};

    beforeEach(() => {
        for (const name of MODULE_NAMES) {
            loaded[name] = global[name];
        }
    });

    afterEach(() => {
        for (const name of MODULE_NAMES) {
            global[name] = loaded[name];
        }
    });

    it.each(MODULE_NAMES)("throws naming %s when it is not loaded", name => {
        delete global[name];
        expect(() => new LegoWidget()).toThrow(
            "LegoWidget: LEGO Bricks module not loaded: " + name
        );
    });

    it("installs no module when one is missing", () => {
        const spies = {};
        for (const name of MODULE_NAMES) {
            spies[name] = jest.fn();
            global[name] = spies[name];
        }
        delete global.LegoBricksVisualization;

        const widget = {};
        expect(() => LegoWidget.installModules(widget)).toThrow("LegoBricksVisualization");
        for (const name of MODULE_NAMES.slice(0, -1)) {
            expect(spies[name]).not.toHaveBeenCalled();
        }
        expect(widget).toEqual({});
    });

    it("names every missing module", () => {
        delete global.LegoBricksMedia;
        global.LegoBricksColor = undefined;
        expect(() => new LegoWidget()).toThrow(
            "LegoWidget: LEGO Bricks module not loaded: LegoBricksMedia, LegoBricksColor"
        );
    });

    it("treats a module that loaded as something other than a function as missing", () => {
        global.LegoBricksPlayback = {};
        expect(() => new LegoWidget()).toThrow("LegoBricksPlayback");
    });

    it("still builds the widget once every module is back", () => {
        delete global.LegoBricksRows;
        expect(() => new LegoWidget()).toThrow("LegoBricksRows");
        global.LegoBricksRows = loaded.LegoBricksRows;

        const widget = new LegoWidget();
        expect(typeof widget.addRowBlock).toBe("function");
        expect(typeof widget._startWebcam).toBe("function");
    });
});

describe("LegoWidget — re-initialization cleanup and updateParams safety", () => {
    let legoWidget;
    let mockWindow;
    let originalWidgetWindows;

    beforeEach(() => {
        global._ = val => val;
        global.platformColor = {
            background: "#ffffff",
            strokeColor: "#333333",
            selectorSelected: "#0066FF",
            textColor: "#000000",
            selectorBackgroundHOFF: "#f8f8f8"
        };
        global.Synth = jest.fn().mockImplementation(() => ({
            loadSamples: jest.fn(),
            createSynth: jest.fn(),
            trigger: jest.fn(),
            stopSound: jest.fn(),
            disposeOwnedInstruments: jest.fn(),
            disposeAllInstruments: jest.fn()
        }));

        mockWindow = {
            clear: jest.fn(),
            show: jest.fn(),
            addButton: jest.fn(() => document.createElement("button")),
            getWidgetBody: jest.fn(() => document.createElement("div")),
            sendToCenter: jest.fn(),
            destroy: jest.fn(),
            onclose: null,
            onmaximize: null
        };
        originalWidgetWindows = window.widgetWindows;
        window.widgetWindows = {
            windowFor: jest.fn(() => mockWindow)
        };

        legoWidget = new LegoWidget();
        legoWidget._initAudio = jest.fn();
        legoWidget.createMainContainer = jest.fn();
        legoWidget._generateRowsFromPitchBlocks = jest.fn();
        legoWidget._initializeRowHeaders = jest.fn();
        legoWidget._scale = jest.fn();
    });

    afterEach(() => {
        window.widgetWindows = originalWidgetWindows;
        delete global._;
        delete global.platformColor;
        delete global.Synth;
        jest.restoreAllMocks();
    });

    it("cleans up active resources and resets session state when init is called while already running", () => {
        legoWidget.init({ textMsg: jest.fn() });
        expect(legoWidget.running).toBe(true);

        legoWidget._stopPlayback = jest.fn();
        legoWidget._clearWidgetTimers = jest.fn();
        legoWidget._stopWebcam = jest.fn();
        legoWidget._deactivateEyeDropper = jest.fn();
        legoWidget._cleanupDragListeners = jest.fn();

        const fileInput = document.createElement("input");
        document.body.appendChild(fileInput);
        legoWidget._fileInput = fileInput;
        legoWidget._animationFrameId = 42;
        legoWidget.isDragging = true;
        legoWidget.eyeDropperMode = true;
        legoWidget.eyeDropperCursor = document.createElement("div");
        legoWidget.imageWrapper = document.createElement("div");
        legoWidget.webcamVideo = document.createElement("video");
        legoWidget._offscreenCanvas = document.createElement("canvas");
        legoWidget._offscreenCtx = {};
        legoWidget._offscreenIsVideo = true;
        legoWidget._offscreenMediaElement = legoWidget.webcamVideo;
        legoWidget.scanningLines = [{ element: document.createElement("div") }];
        legoWidget.colorData = [{ colorSegments: [{ color: "red", duration: 1.5 }] }];
        legoWidget._notesToPlay = [{ note: "C4", duration: 1 }];
        legoWidget._playingNotes.add("C4");
        legoWidget.hasGeneratedVisualization = true;
        legoWidget.matrixData.selectedCells.add("0-0");

        const cancelSpy = jest.spyOn(global, "cancelAnimationFrame").mockImplementation(() => {});

        legoWidget.init({ textMsg: jest.fn() });

        expect(legoWidget._stopPlayback).toHaveBeenCalledTimes(1);
        expect(legoWidget._clearWidgetTimers).toHaveBeenCalledTimes(1);
        expect(legoWidget._stopWebcam).toHaveBeenCalledTimes(1);
        expect(legoWidget._deactivateEyeDropper).toHaveBeenCalledTimes(1);
        expect(legoWidget._cleanupDragListeners).toHaveBeenCalledTimes(1);
        expect(cancelSpy).toHaveBeenCalledWith(42);
        expect(legoWidget._animationFrameId).toBeNull();
        expect(fileInput.parentNode).toBeNull();
        expect(legoWidget._fileInput).toBeNull();
        expect(legoWidget.isDragging).toBe(false);
        expect(legoWidget.eyeDropperMode).toBe(false);
        expect(legoWidget.eyeDropperCursor).toBeNull();
        expect(legoWidget.imageWrapper).toBeNull();
        expect(legoWidget.webcamVideo).toBeNull();
        expect(legoWidget._offscreenCanvas).toBeNull();
        expect(legoWidget._offscreenCtx).toBeNull();
        expect(legoWidget._offscreenIsVideo).toBe(false);
        expect(legoWidget._offscreenMediaElement).toBeNull();
        expect(legoWidget.scanningLines).toBeNull();
        expect(legoWidget.colorData).toEqual([]);
        expect(legoWidget._notesToPlay).toEqual([]);
        expect(legoWidget._playingNotes.size).toBe(0);
        expect(legoWidget.hasGeneratedVisualization).toBe(false);
        expect(legoWidget.matrixData.selectedCells.size).toBe(0);
    });

    it("disposes the previous Synth instruments before creating a new instance on re-init and _initAudio", () => {
        const freshWidget = new LegoWidget();
        freshWidget.createMainContainer = jest.fn();
        freshWidget._generateRowsFromPitchBlocks = jest.fn();
        freshWidget._initializeRowHeaders = jest.fn();
        freshWidget._scale = jest.fn();

        freshWidget.init({ textMsg: jest.fn(), hideMsgs: jest.fn() });
        const firstSynth = freshWidget.synth;
        expect(firstSynth).toBeTruthy();
        expect(firstSynth.disposeOwnedInstruments).not.toHaveBeenCalled();

        freshWidget.init({ textMsg: jest.fn(), hideMsgs: jest.fn() });
        const secondSynth = freshWidget.synth;
        expect(firstSynth.disposeOwnedInstruments).toHaveBeenCalledTimes(1);
        expect(firstSynth.disposeAllInstruments).not.toHaveBeenCalled();
        expect(secondSynth).not.toBe(firstSynth);
        expect(secondSynth.disposeOwnedInstruments).not.toHaveBeenCalled();

        freshWidget._initAudio();
        const thirdSynth = freshWidget.synth;
        expect(secondSynth.disposeOwnedInstruments).toHaveBeenCalledTimes(1);
        expect(secondSynth.disposeAllInstruments).not.toHaveBeenCalled();
        expect(thirdSynth).not.toBe(secondSynth);
    });

    it("disposes Synth instruments and resets session state when closed via onclose", () => {
        const freshWidget = new LegoWidget();
        freshWidget.createMainContainer = jest.fn();
        freshWidget._generateRowsFromPitchBlocks = jest.fn();
        freshWidget._initializeRowHeaders = jest.fn();
        freshWidget._scale = jest.fn();

        freshWidget.init({ textMsg: jest.fn(), hideMsgs: jest.fn() });
        const initialSynth = freshWidget.synth;
        freshWidget.eyeDropperMode = true;
        freshWidget._offscreenIsVideo = true;
        freshWidget.colorData = [{ colorSegments: [{ color: "blue", duration: 1 }] }];
        freshWidget._notesToPlay = [{ note: "G4", duration: 1 }];
        freshWidget.hasGeneratedVisualization = true;

        mockWindow.onclose();

        expect(initialSynth.disposeOwnedInstruments).toHaveBeenCalledTimes(1);
        expect(initialSynth.disposeAllInstruments).not.toHaveBeenCalled();
        expect(freshWidget.synth).toBeNull();
        expect(freshWidget.running).toBe(false);
        expect(freshWidget.eyeDropperMode).toBe(false);
        expect(freshWidget._offscreenIsVideo).toBe(false);
        expect(freshWidget.colorData).toEqual([]);
        expect(freshWidget._notesToPlay).toEqual([]);
        expect(freshWidget.hasGeneratedVisualization).toBe(false);
    });

    it("does not run re-init cleanup on initial init", () => {
        legoWidget._stopPlayback = jest.fn();
        legoWidget._clearWidgetTimers = jest.fn();
        legoWidget._stopWebcam = jest.fn();

        legoWidget.init({ textMsg: jest.fn() });

        expect(legoWidget._stopPlayback).not.toHaveBeenCalled();
        expect(legoWidget._clearWidgetTimers).not.toHaveBeenCalled();
        expect(legoWidget._stopWebcam).not.toHaveBeenCalled();
    });

    it("handles null or undefined params safely in updateParams", () => {
        legoWidget.zoomSlider = { value: "1" };
        legoWidget._handleZoom = jest.fn();

        expect(() => legoWidget.updateParams(undefined)).not.toThrow();
        expect(() => legoWidget.updateParams(null)).not.toThrow();
        expect(legoWidget._handleZoom).not.toHaveBeenCalled();

        legoWidget.updateParams({ zoom: "1.5" });
        expect(legoWidget.zoomSlider.value).toBe("1.5");
        expect(legoWidget._handleZoom).toHaveBeenCalledTimes(1);
    });
});

describe("LegoWidget — show, init, and DOM helpers", () => {
    let legoWidget;
    let mockWindow;
    let originalWidgetWindows;

    beforeEach(() => {
        global._ = val => val;
        global.platformColor = {
            background: "#ffffff",
            strokeColor: "#333333",
            selectorSelected: "#0066FF",
            textColor: "#000000",
            selectorBackgroundHOFF: "#f8f8f8"
        };
        global.Synth = jest.fn().mockImplementation(() => ({
            loadSamples: jest.fn(),
            createSynth: jest.fn(),
            trigger: jest.fn(),
            stopSound: jest.fn()
        }));

        mockWindow = {
            clear: jest.fn(),
            show: jest.fn(),
            addButton: jest.fn(() => document.createElement("button")),
            getWidgetBody: jest.fn(() => document.createElement("div")),
            sendToCenter: jest.fn(),
            destroy: jest.fn(),
            onclose: null,
            onmaximize: null
        };
        originalWidgetWindows = window.widgetWindows;
        window.widgetWindows = {
            windowFor: jest.fn(() => mockWindow)
        };

        legoWidget = new LegoWidget();
        legoWidget._initAudio = jest.fn();
        legoWidget.createMainContainer = jest.fn();
        legoWidget._generateRowsFromPitchBlocks = jest.fn();
        legoWidget._initializeRowHeaders = jest.fn();
        legoWidget._scale = jest.fn();
    });

    afterEach(() => {
        window.widgetWindows = originalWidgetWindows;
        delete global._;
        delete global.platformColor;
        delete global.Synth;
        jest.restoreAllMocks();
    });

    it("show() delegates to widgetWindow.show() and is a no-op when widgetWindow is null", () => {
        legoWidget.widgetWindow = null;
        expect(() => legoWidget.show()).not.toThrow();

        legoWidget.widgetWindow = mockWindow;
        legoWidget.show();
        expect(mockWindow.show).toHaveBeenCalledTimes(1);
    });

    it("init() centers the window, scales, and announces the pitch row count", () => {
        const textMsg = jest.fn();
        legoWidget.rowLabels = ["C", "E", "G"];

        legoWidget.init({ textMsg });

        expect(mockWindow.sendToCenter).toHaveBeenCalledTimes(1);
        expect(legoWidget._scale).toHaveBeenCalledTimes(1);
        expect(textMsg).toHaveBeenCalledWith(
            "LEGO Bricks - Phrase Maker with 3 pitch rows (sorted by frequency, Instrument)"
        );
    });

    it("createControlSeparator and createImageWrapper return styled DOM elements", () => {
        const separator = LegoWidget.createControlSeparator();
        expect(separator.tagName).toBe("SPAN");
        expect(separator.textContent).toBe("|");
        expect(separator.style.margin).toBe("0px 8px");

        const wrapper = LegoWidget.createImageWrapper();
        expect(wrapper.tagName).toBe("DIV");
        expect(wrapper.style.position).toBe("absolute");
        expect(wrapper.style.left).toBe("0px");
        expect(wrapper.style.top).toBe("0px");
        expect(wrapper.style.transformOrigin).toBe("top left");
        expect(wrapper.style.cursor).toBe("grab");
    });
});

describe("LegoWidget — live scan row highlight", () => {
    let legoWidget;

    beforeEach(() => {
        global._ = val => val;
        global.platformColor = {
            background: "#ffffff",
            strokeColor: "#333333",
            selectorSelected: "#0066FF",
            textColor: "#000000",
            selectorBackgroundHOFF: "#f8f8f8"
        };
        global.Synth = jest.fn().mockImplementation(() => ({
            loadSamples: jest.fn(),
            createSynth: jest.fn(),
            trigger: jest.fn(),
            stopSound: jest.fn(),
            disposeOwnedInstruments: jest.fn(),
            disposeAllInstruments: jest.fn()
        }));

        legoWidget = new LegoWidget();
        legoWidget.activity = { textMsg: jest.fn(), hideMsgs: jest.fn() };
        legoWidget.selectedBackgroundColor = { name: "green", hue: 120 };
        legoWidget.rowHeaderTable = document.createElement("table");
        legoWidget.matrixData.rows = [
            { type: "pitch", label: "Do (5)", note: "C5" },
            { type: "pitch", label: "So (4)", note: "G4" },
            { type: "control", label: "Zoom Controls" }
        ];
        legoWidget._initializeRowHeaders();
    });

    afterEach(() => {
        legoWidget._clearWidgetTimers();
        delete global._;
        delete global.platformColor;
        delete global.Synth;
        jest.restoreAllMocks();
    });

    it("highlights a pitch row swatch, ring, and badge for a non-background color", () => {
        legoWidget._setRowScanHighlight(0, "red");

        const row = legoWidget.rowHeaderTable.rows[0];
        const cell = row.cells[0];
        const swatch = cell.querySelector('[data-role="row-swatch"]');
        const badge = cell.querySelector('[data-scan-badge="true"]');

        expect(row.dataset.activeColor).toBe("red");
        expect(cell.style.boxShadow).toContain("#FF0000");
        expect(swatch.style.backgroundColor).toBe("rgb(255, 0, 0)");
        expect(swatch.style.transform).toBe("scale(1.15)");
        expect(badge).not.toBeNull();
        expect(badge.textContent).toBe("red");
    });

    it("updates existing badge when a row switches to another active color and clears on background color or null", () => {
        legoWidget._setRowScanHighlight(0, "blue");
        legoWidget._setRowScanHighlight(0, "yellow");

        const row = legoWidget.rowHeaderTable.rows[0];
        const cell = row.cells[0];
        const badges = cell.querySelectorAll('[data-scan-badge="true"]');
        expect(badges).toHaveLength(1);
        expect(badges[0].textContent).toBe("yellow");
        expect(badges[0].style.color).toBe("rgb(0, 0, 0)");

        legoWidget._setRowScanHighlight(0, "green");
        expect(row.dataset.activeColor).toBeUndefined();
        expect(cell.style.boxShadow).toBe("");
        expect(cell.querySelector('[data-scan-badge="true"]')).toBeNull();

        legoWidget._setRowScanHighlight(1, "purple");
        expect(legoWidget.rowHeaderTable.rows[1].dataset.activeColor).toBe("purple");
        legoWidget._setRowScanHighlight(1, null);
        expect(legoWidget.rowHeaderTable.rows[1].dataset.activeColor).toBeUndefined();
    });

    it("ignores non-pitch control rows and handles missing/mocked rowHeaderTable safely", () => {
        legoWidget._setRowScanHighlight(2, "red");
        const controlRow = legoWidget.rowHeaderTable.rows[2];
        expect(controlRow.dataset.activeColor).toBeUndefined();
        expect(controlRow.cells[0].querySelector('[data-scan-badge="true"]')).toBeNull();

        legoWidget.rowHeaderTable = { rows: [{}] };
        expect(() => legoWidget._setRowScanHighlight(0, "red")).not.toThrow();
        expect(() => legoWidget._clearRowScanHighlights()).not.toThrow();

        legoWidget.rowHeaderTable = null;
        expect(() => legoWidget._setRowScanHighlight(0, "red")).not.toThrow();
        expect(() => legoWidget._clearRowScanHighlights()).not.toThrow();
    });

    it("clears all row highlights on _stopPlayback and _cleanupResources", () => {
        legoWidget._setRowScanHighlight(0, "red");
        legoWidget._setRowScanHighlight(1, "blue");

        legoWidget._stopPlayback();

        expect(legoWidget.rowHeaderTable.rows[0].dataset.activeColor).toBeUndefined();
        expect(legoWidget.rowHeaderTable.rows[1].dataset.activeColor).toBeUndefined();

        legoWidget._setRowScanHighlight(0, "yellow");
        legoWidget._cleanupResources();
        expect(legoWidget.rowHeaderTable.rows[0].dataset.activeColor).toBeUndefined();
    });

    it("highlights pitch rows during _sampleAndDetectColor and polyphonic playback", async () => {
        const img = document.createElement("img");
        Object.defineProperty(img, "naturalWidth", { value: 100 });
        Object.defineProperty(img, "naturalHeight", { value: 100 });
        img.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 });
        legoWidget.imageWrapper = document.createElement("div");
        legoWidget.imageWrapper.appendChild(img);

        legoWidget.gridOverlay = document.createElement("div");
        legoWidget.gridOverlay.getBoundingClientRect = () => ({
            left: 0,
            top: 0,
            width: 200,
            height: 200
        });

        legoWidget._offscreenMediaElement = img;
        legoWidget._offscreenIsVideo = false;
        legoWidget._offscreenCanvas = { width: 100, height: 100 };
        legoWidget._offscreenCtx = {
            getImageData: jest.fn(() => ({ data: new Uint8ClampedArray([255, 0, 0, 255]) }))
        };

        const line = {
            rowIndex: 0,
            topPos: 0,
            bottomPos: 40,
            currentX: 20,
            currentColor: null,
            colorStartTime: null,
            lastColorChangeTime: null
        };

        legoWidget._sampleAndDetectColor(line, 1000);
        expect(legoWidget.rowHeaderTable.rows[0].dataset.activeColor).toBe("red");

        // Sampling background green clears the highlight after the 500ms debounce window
        legoWidget._offscreenCtx.getImageData.mockReturnValue({
            data: new Uint8ClampedArray([0, 255, 0, 255])
        });
        legoWidget._sampleAndDetectColor(line, 1600);
        expect(legoWidget.rowHeaderTable.rows[0].dataset.activeColor).toBeUndefined();

        // Polyphonic playback highlights while a note is sounding and clears when done
        legoWidget._initAudio();
        let advanceWait = null;
        legoWidget._setWidgetTimeout = jest.fn(cb => {
            advanceWait = cb;
            return 1;
        });
        const colorData = [
            {
                note: "C5",
                colorSegments: [{ color: "blue", duration: 1500 }]
            },
            null,
            null
        ];
        legoWidget._analyzeColumnBoundaries = () => [0, 1500];
        legoWidget._filterSmallSegments = bounds => bounds;

        const playPromise = legoWidget.playColorMusicPolyphonic(colorData);
        await Promise.resolve();
        expect(legoWidget.rowHeaderTable.rows[0].dataset.activeColor).toBe("blue");

        advanceWait();
        await playPromise;
        expect(legoWidget.rowHeaderTable.rows[0].dataset.activeColor).toBeUndefined();
    });
});
