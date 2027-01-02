/**
 * @file TemperamentUI.test.js
 * @description Unit tests for TemperamentUI module (PR #8815).
 *
 * @license
 * This program is free software; you can redistribute it and/or
 * modify it under the terms of the GNU Affero General Public
 * License as published by the Free Software Foundation; either
 * version 3 of the License, or (at your option) any later version.
 *
 * You should have received a copy of the GNU Affero General Public
 * License along with this library; if not, write to the Free
 * Software Foundation, 51 Franklin Street, Suite 500 Boston,
 * MA 02110-1335 USA.
 */

const fs = require("fs");
const path = require("path");
const ManagedTimer = require("../../utils/ManagedTimer");
global.ManagedTimer = ManagedTimer;

const TemperamentUI = require("../TemperamentUI");
const TemperamentWidget = require("../temperament");

describe("TemperamentUI module", () => {
    let mockTW;
    const styles = document.createElement("style");
    beforeAll(() => {
        styles.textContent = fs.readFileSync(
            path.resolve(__dirname, "../../../css/activities.css"),
            "utf8"
        );
        document.head.appendChild(styles);
    });
    afterAll(() => styles.remove());

    let capturedWheelnavInstances = [];

    const createMockElement = id => ({
        id: id,
        innerHTML: "",
        textContent: "",
        value: "1",
        appendChild: jest.fn(),
        setAttribute: jest.fn(),
        style: {},
        width: 100,
        height: 100,
        dataset: { message: "1" },
        append: jest.fn(),
        remove: jest.fn(),
        getElementsByTagName: jest.fn(() => [createMockElement("img")]),
        addEventListener: jest.fn(),
        getContext: jest.fn(() => ({
            beginPath: jest.fn(),
            arc: jest.fn(),
            fill: jest.fn(),
            stroke: jest.fn(),
            clearRect: jest.fn(),
            fillText: jest.fn(),
            setLineDash: jest.fn(),
            moveTo: jest.fn(),
            lineTo: jest.fn(),
            lineWidth: 0,
            fillStyle: "",
            strokeStyle: ""
        })),
        getBoundingClientRect: jest.fn(() => ({ left: 0, top: 0 })),
        parentElement: { clientWidth: 400, clientHeight: 500 },
        children: []
    });

    const createMockWheelnav = (divId, p2, p3, p4) => {
        const wheel = {
            divId: divId,
            wheelRadius: 0,
            navItemsEnabled: true,
            navAngle: 0,
            navItemsContinuous: false,
            navItemsCentered: false,
            slicePathFunction: null,
            slicePathCustom: {
                menuRadius: 0,
                titleRadius: 0,
                minRadiusPercent: 0,
                maxRadiusPercent: 0
            },
            sliceSelectedPathCustom: null,
            sliceInitPathCustom: null,
            navItemCount: 0,
            navItems: Array.from({ length: 60 }, () => ({
                fillAttr: "",
                sliceHoverAttr: {},
                slicePathAttr: {},
                sliceSelectedAttr: {},
                titleAttr: { font: "" },
                titleSelectedAttr: { font: "" },
                sliceAngle: 0,
                menuRadius: 0
            })),
            initWheelArgs: null,
            initWheel: jest.fn(labels => {
                wheel.initWheelArgs = labels ? [...labels] : [];
                wheel.navItemCount = labels.length;
                wheel.navItems = labels.map(title => ({
                    title: title,
                    fillAttr: "",
                    sliceHoverAttr: {},
                    slicePathAttr: {},
                    sliceSelectedAttr: {},
                    titleAttr: { font: "" },
                    titleSelectedAttr: { font: "" },
                    sliceAngle: 0,
                    menuRadius: 0
                }));
            }),
            createWheel: jest.fn(),
            refreshWheel: jest.fn(),
            removeWheel: jest.fn()
        };
        wheel.sliceSelectedPathCustom = wheel.slicePathCustom;
        wheel.sliceInitPathCustom = wheel.slicePathCustom;
        capturedWheelnavInstances.push(wheel);
        return wheel;
    };

    beforeEach(() => {
        capturedWheelnavInstances = [];
        document.body.innerHTML = `
            <div id="userEdit"></div>
            <div id="temperamentTableDiv"></div>
            <div id="wheelDiv2"></div>
            <div id="wheelDiv3"></div>
            <div id="wheelDiv4"></div>
        `;
        global._ = jest.fn(str => str);
        global.announceToScreenReader = jest.fn();
        global.platformColor = {
            selectorBackground: "#e0e0e0",
            selectorBackgroundHOVER: "#eee",
            labelColor: "#ddd",
            strokeColor: "#003300"
        };
        global.ratioToWheelAngle = jest.fn((ratio, powerBase) => {
            return 270 + 360 * (Math.log10(ratio) / Math.log10(powerBase || 2));
        });
        global.frequencyToPitch = jest.fn(() => ["C", 4, 0]);
        global.Singer = { defaultBPMFactor: 1, masterVolume: [1] };
        global.slicePath = jest.fn(() => ({
            MenuSliceWithoutLine: jest.fn(),
            MenuSliceCustomization: jest.fn(() => ({ menuRadius: 0, titleRadius: 0 })),
            DonutSlice: jest.fn(),
            DonutSliceCustomization: jest.fn(() => ({ minRadiusPercent: 0, maxRadiusPercent: 0 }))
        }));
        global.wheelnav = jest.fn((divId, p2, p3, p4) => createMockWheelnav(divId, p2, p3, p4));

        global.isCustomTemperament = jest.fn(name => name === "custom");
        global.getTemperamentsList = jest.fn(() => [["Equal (12EDO)", "equal"]]);
        global.getTemperament = jest.fn(() => ({
            interval: ["unison", "octave"],
            pitchNumber: 2,
            unison: 1,
            octave: 2,
            0: 1,
            1: 2,
            noteLabels: ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "G#", "A", "Bb", "B"]
        }));
        global.buildScale = jest.fn(() => [["C"], []]);
        global.getTemperamentRatio = jest.fn(() => 1);
        global.rationalToFraction = jest.fn(() => [1, 1]);
        global.parseNoteString = jest.fn(() => ["C", 4]);
        global.getNoteFromInterval = jest.fn(() => ["C", 4]);
        global._stripCents = jest.fn(s => s);
        global.normalizeNoteAccidentals = jest.fn(s => s);
        global.last = arr => arr[arr.length - 1];

        global.docById = jest.fn(id => {
            const el = document.getElementById(id);
            if (id === "octaveIn" || id === "ratioIn" || id === "startNote") {
                return el;
            }
            return el || createMockElement(id);
        });

        mockTW = {
            activity: {
                errorMsg: jest.fn(),
                textMsg: jest.fn(),
                blocks: {
                    loadNewBlocks: jest.fn()
                },
                logo: {
                    synth: {
                        setMasterVolume: jest.fn(),
                        stop: jest.fn(),
                        trigger: jest.fn(),
                        startingPitch: "C4",
                        _getFrequency: jest.fn(() => 440)
                    },
                    resetSynth: jest.fn(),
                    setUserTemperament: jest.fn()
                }
            },
            _logo: {
                synth: {
                    setMasterVolume: jest.fn(),
                    stop: jest.fn(),
                    trigger: jest.fn(),
                    startingPitch: "C4",
                    _getFrequency: jest.fn(() => 440)
                },
                resetSynth: jest.fn(),
                setUserTemperament: jest.fn()
            },
            inTemperament: "equal",
            ratios: [1, 1.5, 2],
            frequencies: [440, 660, 880],
            cents: [0, 702, 1200],
            notes: [
                ["C", 4],
                ["G", 4],
                ["C", 5]
            ],
            intervals: ["", "", ""],
            ratiosNotesPair: [],
            pitchNumber: 3,
            powerBase: 2,
            typeOfEdit: null,
            editMode: null,
            tempRatios: [],
            tempRatios1: [],
            _playAllRunning: false,
            _playAllTimer: null,
            _lastPlaybackIndex: 0,
            _clearWidgetTimeout: jest.fn(),
            _visualizerView: jest.fn(),
            checkTemperament: jest.fn(),
            equalEdit: jest.fn(),
            ratioEdit: jest.fn(),
            arbitraryEdit: jest.fn(),
            octaveSpaceEdit: jest.fn(),
            createMainWheel: jest.fn((r, p) => TemperamentUI.createMainWheel(mockTW, r, p)),
            _createInnerWheel: jest.fn(),
            _createOuterWheel: jest.fn(),
            _refreshInnerWheel: jest.fn(),
            temperamentTableDiv: document.getElementById("temperamentTableDiv"),
            MAX_DIVISIONS: 57,
            MESSAGE_DURATION_MS: 3000,
            overDivisionCap: jest.fn(() => false),
            ratioToCents: jest.fn((r, b) => (1200 * Math.log(r)) / Math.log(b)),
            trustedKey: jest.fn(t => t),
            computeFrequencies: jest.fn((ratios, base, count) => {
                const out = [];
                for (let i = 0; i < count; i++) {
                    out.push((ratios[i] * base).toFixed(2));
                }
                return out;
            })
        };
    });

    test("exports expected methods as a plain object literal", () => {
        expect(typeof TemperamentUI).toBe("object");
        expect(typeof TemperamentUI.createMainWheel).toBe("function");
        expect(typeof TemperamentUI.createInnerWheel).toBe("function");
        expect(typeof TemperamentUI.createOuterWheel).toBe("function");
        expect(typeof TemperamentUI.arbitraryEditSlider).toBe("function");
        expect(typeof TemperamentUI.refreshInnerWheel).toBe("function");
        expect(typeof TemperamentUI.edit).toBe("function");
        expect(typeof TemperamentUI.equalEdit).toBe("function");
        expect(typeof TemperamentUI.ratioEdit).toBe("function");
        expect(typeof TemperamentUI.arbitraryEdit).toBe("function");
        expect(typeof TemperamentUI.octaveSpaceEdit).toBe("function");
        expect(typeof TemperamentUI._removeWheelIfPresent).toBe("function");
    });

    test("_removeWheelIfPresent hides element and removes wheel when container exists", () => {
        const mockWheel = { removeWheel: jest.fn() };
        const wheelDiv = { style: {} };
        global.docById = jest.fn(id => (id === "wheelDiv2" ? wheelDiv : null));
        TemperamentUI._removeWheelIfPresent("wheelDiv2", mockWheel);
        expect(wheelDiv.style.display).toBe("none");
        expect(mockWheel.removeWheel).toHaveBeenCalled();
    });

    test("_removeWheelIfPresent leaves wheel alone when container element does not exist", () => {
        const mockWheel = { removeWheel: jest.fn() };
        global.docById = jest.fn(() => null);
        TemperamentUI._removeWheelIfPresent("nonExistentDiv", mockWheel);
        expect(mockWheel.removeWheel).not.toHaveBeenCalled();
    });

    test("_removeWheelIfPresent does not throw when wheel instance is null or undefined", () => {
        const wheelDiv = { style: {} };
        global.docById = jest.fn(id => (id === "wheelDiv2" ? wheelDiv : null));
        expect(() => {
            TemperamentUI._removeWheelIfPresent("wheelDiv2", null);
            TemperamentUI._removeWheelIfPresent("wheelDiv2", undefined);
        }).not.toThrow();
        expect(wheelDiv.style.display).toBe("none");
    });

    test("equalEdit sets editMode to equal", () => {
        TemperamentUI.equalEdit(mockTW);
        expect(mockTW.editMode).toBe("equal");
        expect(typeof mockTW.performEqualEdit).toBe("function");
    });

    test("ratioEdit sets editMode to ratio", () => {
        TemperamentUI.ratioEdit(mockTW);
        expect(mockTW.editMode).toBe("ratio");
    });

    test("arbitraryEdit sets editMode to arbitrary", () => {
        TemperamentUI.arbitraryEdit(mockTW);
        expect(mockTW.editMode).toBe("arbitrary");
        expect(typeof mockTW._createInnerWheel).toBe("function");
        expect(typeof mockTW._createOuterWheel).toBe("function");
    });

    test("octaveSpaceEdit sets editMode to octave", () => {
        TemperamentUI.octaveSpaceEdit(mockTW);
        expect(mockTW.editMode).toBe("octave");
    });

    test.each([
        ["equalEdit", "octaveIn", "from pitch number"],
        ["equalEdit", "octaveOut", "to pitch number"],
        ["equalEdit", "divisions", "number of divisions"],
        ["ratioEdit", "ratioIn", "ratio numerator"],
        ["ratioEdit", "ratioOut", "ratio denominator"],
        ["ratioEdit", "recursion", "recursion"],
        ["octaveSpaceEdit", "startNote", "octave space numerator"],
        ["octaveSpaceEdit", "endNote", "octave space denominator"]
    ])("%s gives the %s input an accessible name", (edit, id, name) => {
        TemperamentUI[edit](mockTW);
        const input = document.getElementById(id);
        expect(input.getAttribute("aria-label")).toBe(name);
        expect(global._).toHaveBeenCalledWith(name);
    });

    test("edit resets editMode and builds table menu", () => {
        const spyEqual = jest.spyOn(TemperamentUI, "equalEdit").mockImplementation(() => {});
        mockTW.editMode = "equal";
        TemperamentUI.edit(mockTW);
        expect(spyEqual).toHaveBeenCalled();
        spyEqual.mockRestore();
    });

    test("createMainWheel creates and initializes wheelnav on tw.notesCircle", () => {
        TemperamentUI.createMainWheel(mockTW, [1, 2], 2);
        expect(mockTW.notesCircle).toBeDefined();
        expect(mockTW.notesCircle.initWheel).toHaveBeenCalledWith(["0", "1"]);
        expect(mockTW.notesCircle.slicePathCustom.menuRadius).toBeGreaterThan(0);
        // [1, 2] is a degenerate full-octave fixture: no proportional widths,
        // so the wheel keeps its equal-slice default (mock init value 0).
        expect(mockTW.notesCircle.navItems[0].sliceAngle).toBe(0);
        expect(mockTW.notesCircle.createWheel).toHaveBeenCalled();
    });

    test("createInnerWheel creates inner wheel on tw.wheel1", () => {
        TemperamentUI.createInnerWheel(mockTW, [1, 2], 2);
        expect(mockTW.wheel1).toBeDefined();
        expect(mockTW.wheel1.initWheel).toHaveBeenCalledWith(["0", "1"]);
        expect(mockTW.wheel1.slicePathCustom.menuRadius).toBeGreaterThan(0);
        expect(mockTW.wheel1.navItems[0].sliceAngle).toBe(0);
        expect(mockTW.wheel1.createWheel).toHaveBeenCalled();
    });

    test("createInnerWheel uses supplied pitchNumber instead of tw.pitchNumber for geometry calculations", () => {
        mockTW.pitchNumber = 12;
        const suppliedPitches = 7;
        const ratios = [1.0, 1.15, 1.3, 1.45, 1.6, 1.75, 1.98];
        TemperamentUI.createInnerWheel(mockTW, ratios, suppliedPitches);

        const expectedFallbackMenuRadius = (2 * Math.PI * 128) / suppliedPitches / 6;
        expect(mockTW.wheel1.slicePathCustom.menuRadius).toBeCloseTo(expectedFallbackMenuRadius, 4);
    });

    test("createOuterWheel creates outer wheel on tw.wheel", () => {
        TemperamentUI.createOuterWheel(mockTW, [1, 2], 2);
        expect(mockTW.wheel).toBeDefined();
        expect(mockTW.wheel.initWheel).toHaveBeenCalledWith(["|", "|"]);
        expect(mockTW.wheel.navItems[0].sliceAngle).toBe(0);
        expect(mockTW.wheel.createWheel).toHaveBeenCalled();
    });

    describe("edit view and mode switching", () => {
        test("edit stops playback if running", () => {
            mockTW._playAllRunning = true;
            mockTW._playAllTimer = 123;
            TemperamentUI.edit(mockTW);
            expect(mockTW._clearWidgetTimeout).toHaveBeenCalledWith(123);
            expect(mockTW._playAllRunning).toBe(false);
            expect(mockTW._playAllTimer).toBeNull();
        });

        test("edit stops a running playAll and clears ManagedTimer timers", () => {
            jest.useFakeTimers();
            try {
                global.window.widgetWindows = {
                    windowFor: jest.fn(() => ({
                        clear: jest.fn(),
                        show: jest.fn(),
                        getWidgetBody: jest.fn(() => ({ append: jest.fn(), style: {} })),
                        addButton: jest.fn(() => ({
                            onclick: null,
                            getElementsByTagName: () => [{}]
                        })),
                        sendToCenter: jest.fn()
                    }))
                };

                const widget = new TemperamentWidget();
                widget.inTemperament = "equal";
                widget.scale = ["C", "Major"];
                widget.init(mockTW.activity);

                // Start playback
                widget.playAll();
                expect(widget._playAllRunning).toBe(true);

                // Call TemperamentUI.edit
                TemperamentUI.edit(widget);

                // Playback must be stopped
                expect(widget._playAllRunning).toBe(false);
                expect(widget._playAllTimer).toBeNull();
                expect(widget._logo.synth.stop).toHaveBeenCalled();

                // No timers must remain in ManagedTimer
                expect(widget._timerManager.clearAll()).toBe(0);
            } finally {
                jest.useRealTimers();
            }
        });

        test("edit clears _vizToolbar handlers if toolbar exists", () => {
            mockTW._vizToolbar = {
                playAllBtn2: { onclick: jest.fn() },
                addPitchAfterBtn: { onclick: jest.fn() },
                addPitchBeforeBtn: { onclick: jest.fn() },
                removePitchBtn: { onclick: jest.fn() }
            };
            TemperamentUI.edit(mockTW);
            expect(mockTW._vizToolbar.playAllBtn2.onclick).toBeNull();
            expect(mockTW._vizToolbar.addPitchAfterBtn.onclick).toBeNull();
            expect(mockTW._vizToolbar.addPitchBeforeBtn.onclick).toBeNull();
            expect(mockTW._vizToolbar.removePitchBtn.onclick).toBeNull();
        });

        test("edit() hides and removes the circle-of-notes wheel when it is on screen", () => {
            const wheelDiv = { style: {} };
            global.docById = jest.fn(id => (id === "wheelDiv2" ? wheelDiv : createMockElement(id)));
            mockTW.notesCircle = { removeWheel: jest.fn() };

            TemperamentUI.edit(mockTW);

            expect(wheelDiv.style.display).toBe("none");
            expect(mockTW.notesCircle.removeWheel).toHaveBeenCalled();
        });

        test("edit() leaves the wheel alone when it is not on screen", () => {
            global.docById = jest.fn(id => (id === "wheelDiv2" ? null : createMockElement(id)));
            mockTW.notesCircle = { removeWheel: jest.fn() };

            TemperamentUI.edit(mockTW);

            expect(mockTW.notesCircle.removeWheel).not.toHaveBeenCalled();
        });

        test("the action pair keeps its layout and handlers after switching tabs", () => {
            document.getElementById("userEdit").remove();
            global.docById = id => document.getElementById(id);
            TemperamentUI.edit(mockTW);
            const tabs = mockTW.temperamentTableDiv.querySelectorAll(".editMenus");
            const checkPair = () => {
                const preview = document.getElementById("preview");
                const done = document.getElementById("done_");
                expect(getComputedStyle(preview).cssFloat).toBe("left");
                expect(getComputedStyle(done).cssFloat).toBe("right");
                expect(getComputedStyle(preview).height).toBe(getComputedStyle(done).height);
            };

            tabs[1].click();
            checkPair();
            document.getElementById("ratioIn").value = "5";
            document.getElementById("ratioOut").value = "4";
            document.getElementById("preview").click();
            checkPair();
            expect(document.getElementById("preview").textContent).toBe(_("back"));
            document.getElementById("preview").click();
            expect(document.getElementById("ratioIn")).not.toBeNull();
            tabs[0].click();
            checkPair();
            document.getElementById("divisions").value = "7";
            document.getElementById("done_").click();
            expect(mockTW.pitchNumber).toBe(7);
            expect(mockTW._visualizerView).toHaveBeenCalledTimes(1);
        });

        test("Equal commits the current divisions after switching to Ratio and back", () => {
            document.getElementById("userEdit").remove();
            global.docById = id => document.getElementById(id);
            TemperamentUI.edit(mockTW);
            const tabs = mockTW.temperamentTableDiv.querySelectorAll(".editMenus");
            document.getElementById("divisions").value = "7";

            tabs[1].click();
            expect(document.getElementById("ratioIn")).not.toBeNull();
            tabs[0].click();
            document.getElementById("divisions").value = "4";
            document.getElementById("done_").click();

            expect(mockTW.activity.errorMsg).not.toHaveBeenCalled();
            expect(mockTW.pitchNumber).toBe(4);
            expect(mockTW.ratios[2]).toBeCloseTo(Math.sqrt(2));
            expect(mockTW._visualizerView).toHaveBeenCalledTimes(1);
        });

        test("edit menu tabs switch between equal, ratio, arbitrary, and octave modes", () => {
            const spyEqual = jest.spyOn(TemperamentUI, "equalEdit");
            const spyRatio = jest.spyOn(TemperamentUI, "ratioEdit");
            const spyArbitrary = jest.spyOn(TemperamentUI, "arbitraryEdit");
            const spyOctave = jest.spyOn(TemperamentUI, "octaveSpaceEdit");

            TemperamentUI.edit(mockTW);
            const menuItems = document.querySelectorAll(".editMenus");
            expect(menuItems.length).toBe(4);

            menuItems[1].onclick();
            expect(spyRatio).toHaveBeenCalled();

            menuItems[2].onclick();
            expect(spyArbitrary).toHaveBeenCalled();

            menuItems[3].onclick();
            expect(spyOctave).toHaveBeenCalled();

            menuItems[0].onclick();
            expect(spyEqual).toHaveBeenCalledTimes(2);

            spyEqual.mockRestore();
            spyRatio.mockRestore();
            spyArbitrary.mockRestore();
            spyOctave.mockRestore();
        });
    });

    describe("incomplete edit panels", () => {
        beforeEach(() => {
            global.docById = id => document.getElementById(id);
        });

        test.each([
            ["equalEdit", "octaveOut"],
            ["equalEdit", "divisions"],
            ["ratioEdit", "ratioOut"],
            ["ratioEdit", "recursion"],
            ["octaveSpaceEdit", "endNote"]
        ])("%s ignores Done without %s", (edit, field) => {
            TemperamentUI[edit](mockTW);
            document.getElementById(field).remove();
            const button = edit === "octaveSpaceEdit" ? "divAppend" : "done_";
            document.getElementById(button).click();

            expect(mockTW.activity.errorMsg).not.toHaveBeenCalled();
            expect(mockTW.checkTemperament).not.toHaveBeenCalled();
            expect(mockTW._visualizerView).not.toHaveBeenCalled();
        });

        test.each(["equalEdit", "ratioEdit", "arbitraryEdit", "octaveSpaceEdit"])(
            "%s leaves the tuning alone when the panel is already gone",
            edit => {
                const ratios = mockTW.ratios.slice();
                const frequencies = mockTW.frequencies.slice();
                const { editMode, pitchNumber } = mockTW;
                document.getElementById("userEdit").remove();

                expect(() => TemperamentUI[edit](mockTW)).not.toThrow();
                expect(mockTW).toMatchObject({ editMode, pitchNumber, ratios, frequencies });
                expect(global.wheelnav).not.toHaveBeenCalled();
            }
        );

        test.each([0, 1])(
            "switching tabs during preview on tab %i keeps the new form active",
            from => {
                document.getElementById("userEdit").remove();
                TemperamentUI.edit(mockTW);
                const tabs = mockTW.temperamentTableDiv.querySelectorAll(".editMenus");
                tabs[from].click();
                const createWheel = TemperamentUI.createMainWheel;
                const render = jest
                    .spyOn(TemperamentUI, "createMainWheel")
                    .mockImplementationOnce((...args) => {
                        createWheel(...args);
                        tabs[1 - from].click();
                    });
                try {
                    document.getElementById("preview").click();
                    expect(render).toHaveBeenCalledTimes(1);
                } finally {
                    render.mockRestore();
                }
                expect(document.querySelector("#userEdit #wheelDiv2")).toBeNull();
                expect(mockTW.eqTempPitchNumber).toBeUndefined();
                expect(mockTW.NEqTempPitchNumber).toBeUndefined();
                expect(mockTW.checkTemperament).not.toHaveBeenCalled();
                expect(mockTW.ratios).toEqual([1, 1.5, 2]);
                if (from === 0) {
                    document.getElementById("ratioIn").value = "5";
                    document.getElementById("ratioOut").value = "4";
                } else {
                    document.getElementById("divisions").value = "4";
                }
                document.getElementById("done_").click();
                if (from === 0) {
                    expect(mockTW.ratios).toEqual([1, 1.25, 1.5, 2]);
                } else {
                    expect(mockTW.ratios[2]).toBeCloseTo(Math.sqrt(2));
                }
                expect(mockTW._visualizerView).toHaveBeenCalledTimes(1);
            }
        );

        test.each(["equalEdit", "ratioEdit"])(
            "%s recovers after losing its preview panel",
            edit => {
                TemperamentUI[edit](mockTW);
                const panel = document.getElementById("userEdit");
                if (edit === "equalEdit") {
                    document.getElementById("divisions").value = "7";
                } else {
                    document.getElementById("ratioIn").value = "4";
                    document.getElementById("ratioOut").value = "3";
                }
                const createWheel = TemperamentUI.createMainWheel;
                const render = jest
                    .spyOn(TemperamentUI, "createMainWheel")
                    .mockImplementationOnce((...args) => {
                        createWheel(...args);
                        panel.remove();
                    });
                try {
                    document.getElementById("preview").click();
                    expect(render).toHaveBeenCalled();
                    expect(panel.querySelector("#divAppend")).toBeNull();
                    expect(mockTW.eqTempPitchNumber).toBeUndefined();
                    expect(mockTW.NEqTempPitchNumber).toBeUndefined();
                    expect(mockTW.checkTemperament).not.toHaveBeenCalled();
                } finally {
                    render.mockRestore();
                }

                TemperamentUI.edit(mockTW);
                if (edit === "ratioEdit") {
                    mockTW.temperamentTableDiv.querySelectorAll(".editMenus")[1].click();
                    document.getElementById("ratioIn").value = "5";
                    document.getElementById("ratioOut").value = "4";
                } else {
                    document.getElementById("divisions").value = "4";
                }
                expect(mockTW.ratios).toEqual([1, 1.5, 2]);
                expect(mockTW.frequencies).toEqual([440, 660, 880]);
                expect(mockTW.pitchNumber).toBe(3);
                expect(mockTW._visualizerView).not.toHaveBeenCalled();

                document.getElementById("done_").click();

                expect(mockTW.activity.errorMsg).not.toHaveBeenCalled();
                if (edit === "ratioEdit") {
                    expect(mockTW.ratios).toEqual([1, 1.25, 1.5, 2]);
                    expect(mockTW.pitchNumber).toBe(3);
                    expect(mockTW.frequencies).toEqual(["440.00", "550.00", "660.00"]);
                } else {
                    expect(mockTW.pitchNumber).toBe(4);
                    expect(mockTW.ratios[2]).toBeCloseTo(Math.sqrt(2));
                }
                expect(mockTW.checkTemperament).toHaveBeenCalledTimes(1);
                expect(mockTW._visualizerView).toHaveBeenCalledTimes(1);
            }
        );

        test("an unavailable action bar stops preview before callbacks are installed", () => {
            TemperamentUI.equalEdit(mockTW);
            global.docById = id => (id === "divAppend" ? null : document.getElementById(id));
            mockTW.performEqualEdit({ target: { textContent: "preview" } });

            expect(mockTW.eqTempPitchNumber).toBeUndefined();
            expect(document.getElementById("done_").onclick).toBeNull();
            expect(mockTW._visualizerView).not.toHaveBeenCalled();
        });

        test.each([
            ["equalEdit", "preview"],
            ["equalEdit", "done_"],
            ["ratioEdit", "preview"],
            ["ratioEdit", "done_"]
        ])("%s stops when %s cannot be found during preview", (edit, missing) => {
            TemperamentUI[edit](mockTW);
            global.docById = id => (id === missing ? null : document.getElementById(id));
            expect(() => document.getElementById("preview").click()).not.toThrow();
            expect(mockTW.eqTempPitchNumber).toBeUndefined();
            expect(mockTW.NEqTempPitchNumber).toBeUndefined();
            expect(mockTW.checkTemperament).not.toHaveBeenCalled();
            expect(mockTW._visualizerView).not.toHaveBeenCalled();
        });

        test.each(["frequencySlider", "frequencydiv"])(
            "ignores a slider update without %s",
            missing => {
                const other = document.createElement("input");
                other.id = missing === "frequencySlider" ? "frequencydiv" : "frequencySlider";
                document.body.appendChild(other);
                TemperamentUI.refreshInnerWheel(mockTW);
                expect(mockTW._logo.synth.trigger).not.toHaveBeenCalled();
            }
        );

        test.each([
            ["createMainWheel", "wheelDiv2"],
            ["createOuterWheel", "wheelDiv3"],
            ["createInnerWheel", "wheelDiv4"]
        ])("%s skips a removed wheel container", (create, id) => {
            document.getElementById(id).remove();
            TemperamentUI[create](mockTW);
            expect(global.wheelnav).not.toHaveBeenCalled();
        });
    });

    describe("wheel creation edge cases", () => {
        test("createMainWheel falls back to widget ratios and pitchNumber if omitted", () => {
            TemperamentUI.createMainWheel(mockTW);
            expect(mockTW.notesCircle).toBeDefined();
            expect(mockTW.notesCircle.initWheel).toHaveBeenCalledWith(["0", "1", "2"]);
        });

        test("createInnerWheel removes previous wheel if wheel1 exists", () => {
            const oldWheel = { removeWheel: jest.fn() };
            mockTW.wheel1 = oldWheel;
            TemperamentUI.createInnerWheel(mockTW);
            expect(oldWheel.removeWheel).toHaveBeenCalled();
        });

        test("createInnerWheel binds oninput to frequencySlider if present", () => {
            const spyRefresh = jest
                .spyOn(TemperamentUI, "refreshInnerWheel")
                .mockImplementation(() => {});
            const slider = document.createElement("input");
            slider.id = "frequencySlider";
            document.body.appendChild(slider);

            TemperamentUI.createInnerWheel(mockTW);
            expect(typeof slider.oninput).toBe("function");
            slider.oninput();
            expect(spyRefresh).toHaveBeenCalled();
            spyRefresh.mockRestore();
        });

        test("createOuterWheel removes previous wheel if wheel exists", () => {
            const oldWheel = { removeWheel: jest.fn() };
            mockTW.wheel = oldWheel;
            TemperamentUI.createOuterWheel(mockTW);
            expect(oldWheel.removeWheel).toHaveBeenCalled();
        });

        test("createOuterWheel mouseover on wheelDiv3 triggers arbitraryEditSlider", () => {
            const spySlider = jest
                .spyOn(TemperamentUI, "arbitraryEditSlider")
                .mockImplementation(() => {});
            TemperamentUI.createOuterWheel(mockTW, [1, 2], 2);
            const wheelDiv3 = document.getElementById("wheelDiv3");
            const mouseEvent = new MouseEvent("mouseover");
            wheelDiv3.dispatchEvent(mouseEvent);
            expect(spySlider).toHaveBeenCalled();
            spySlider.mockRestore();
        });
    });

    describe("equalEdit calculations and callbacks", () => {
        test("performEqualEdit returns early if octaveIn DOM element is missing", () => {
            TemperamentUI.equalEdit(mockTW);
            document.getElementById("octaveIn").remove();
            mockTW.performEqualEdit({ target: { textContent: "done" } });
            expect(mockTW.activity.errorMsg).not.toHaveBeenCalled();
            expect(mockTW.checkTemperament).not.toHaveBeenCalled();
            expect(mockTW._visualizerView).not.toHaveBeenCalled();
            expect(mockTW.typeOfEdit).toBeNull();
        });

        test("performEqualEdit shows error when divisions input is invalid or non-positive", () => {
            TemperamentUI.equalEdit(mockTW);
            document.getElementById("divisions").value = "0";
            mockTW.performEqualEdit({ target: { textContent: "done" } });
            expect(mockTW.activity.errorMsg).toHaveBeenCalledWith(
                "Please enter a valid number of divisions."
            );

            document.getElementById("divisions").value = "invalid";
            mockTW.performEqualEdit({ target: { textContent: "done" } });
            expect(mockTW.activity.errorMsg).toHaveBeenCalledTimes(2);
        });

        test("performEqualEdit returns early if overDivisionCap is exceeded", () => {
            TemperamentUI.equalEdit(mockTW);
            mockTW.overDivisionCap.mockReturnValueOnce(true);
            document.getElementById("divisions").value = "60";
            mockTW.performEqualEdit({ target: { textContent: "done" } });
            expect(mockTW.tempRatios).toEqual([]);
        });

        test("performEqualEdit computes equal intervals and commits on done", () => {
            TemperamentUI.equalEdit(mockTW);
            document.getElementById("octaveIn").value = "0";
            document.getElementById("octaveOut").value = "0";
            document.getElementById("divisions").value = "4";

            mockTW.performEqualEdit({ target: { textContent: "done" } });
            expect(mockTW.typeOfEdit).toBe("equal");
            expect(mockTW.divisions).toBe(4);
            expect(mockTW.pitchNumber).toBe(4);
            expect(mockTW.ratios.length).toBe(4);
            expect(mockTW.checkTemperament).toHaveBeenCalled();
            expect(mockTW._visualizerView).toHaveBeenCalled();
        });

        test("performEqualEdit computes unequal divisions when pitchNumber1 !== pitchNumber2", () => {
            mockTW.ratios = [1, 1.25, 1.5, 2];
            mockTW.pitchNumber = 4;
            TemperamentUI.equalEdit(mockTW);
            document.getElementById("octaveIn").value = "0";
            document.getElementById("octaveOut").value = "2";
            document.getElementById("divisions").value = "3";

            mockTW.performEqualEdit({ target: { textContent: "done" } });
            expect(mockTW.typeOfEdit).toBe("nonequal");
            expect(mockTW.checkTemperament).toHaveBeenCalled();
            expect(mockTW._visualizerView).toHaveBeenCalled();
        });

        test("performEqualEdit renders preview and handles preview done/back callbacks", () => {
            const spyMainWheel = jest.spyOn(TemperamentUI, "createMainWheel");
            const spyEqualEdit = jest.spyOn(TemperamentUI, "equalEdit");

            let stateAtVisualizerCall = null;
            mockTW._visualizerView = jest.fn(() => {
                stateAtVisualizerCall = {
                    eqTempPitchNumber: mockTW.eqTempPitchNumber,
                    eqTempHzs: mockTW.eqTempHzs ? [...mockTW.eqTempHzs] : null
                };
            });

            TemperamentUI.equalEdit(mockTW);
            document.getElementById("divisions").value = "3";

            // Click Preview
            mockTW.performEqualEdit({ target: { textContent: "preview" } });
            expect(spyMainWheel).toHaveBeenCalled();
            expect(mockTW.eqTempPitchNumber).toBe(3);
            expect(mockTW.eqTempHzs).toBeDefined();

            // Click Done on preview: asserts both are reset BEFORE _visualizerView ran
            document.getElementById("done_").onclick();
            expect(stateAtVisualizerCall).not.toBeNull();
            expect(stateAtVisualizerCall.eqTempPitchNumber).toBeNull();
            expect(stateAtVisualizerCall.eqTempHzs).toEqual([]);
            expect(mockTW.eqTempPitchNumber).toBeNull();
            expect(mockTW.eqTempHzs).toEqual([]);
            expect(mockTW._visualizerView).toHaveBeenCalled();

            // Test back/preview toggle
            mockTW.eqTempPitchNumber = 3;
            mockTW.eqTempHzs = [440];
            document.getElementById("preview").onclick();
            expect(spyEqualEdit).toHaveBeenCalled();
            expect(mockTW.eqTempPitchNumber).toBeNull();
            expect(mockTW.eqTempHzs).toEqual([]);

            spyMainWheel.mockRestore();
            spyEqualEdit.mockRestore();
        });

        test("equalEdit divAppend uses the pointer cursor", () => {
            TemperamentUI.equalEdit(mockTW);
            const divAppend = document.getElementById("divAppend");
            expect(getComputedStyle(divAppend).cursor).toBe("pointer");
        });

        test("equalEdit builds a preview/done pair offset by -80px", () => {
            TemperamentUI.equalEdit(mockTW);

            const divAppend = document.getElementById("divAppend");
            expect(getComputedStyle(divAppend).marginLeft).toBe("-80px");
            expect(getComputedStyle(divAppend).height).toBe("32px");
            expect(getComputedStyle(divAppend).marginTop).toBe("40px");

            const previewBtn = document.getElementById("preview");
            const doneBtn = document.getElementById("done_");

            expect(previewBtn).not.toBeNull();
            expect(previewBtn.textContent).toBe("preview");
            expect(getComputedStyle(previewBtn).marginLeft).toBe("3px");
            expect(getComputedStyle(previewBtn).width).toBe("215px");
            expect(getComputedStyle(previewBtn).height).toBe("30px");
            expect(["#e0e0e0", "rgb(224, 224, 224)"]).toContain(previewBtn.style.backgroundColor);

            expect(doneBtn).not.toBeNull();
            expect(doneBtn.textContent).toBe("done");
            expect(getComputedStyle(doneBtn).marginRight).toBe("3px");
            expect(getComputedStyle(doneBtn).width).toBe("205px");
            expect(getComputedStyle(doneBtn).height).toBe("30px");
            expect(["#e0e0e0", "rgb(224, 224, 224)"]).toContain(doneBtn.style.backgroundColor);

            const children = Array.from(divAppend.children);
            expect(children.find(c => c.id === "preview").textContent).toBe("preview");
            expect(children.find(c => c.id === "done_").textContent).toBe("done");
        });

        test("previewing an equal-division edit colors every nav item and refreshes the wheel", () => {
            const spyMainWheel = jest.spyOn(TemperamentUI, "createMainWheel");
            TemperamentUI.equalEdit(mockTW);
            document.getElementById("divisions").value = "2";

            mockTW.performEqualEdit({ target: { textContent: "preview" } });

            expect(spyMainWheel).toHaveBeenCalled();
            expect(mockTW.notesCircle).toBeDefined();
            for (let i = 0; i < 2; i++) {
                const item = mockTW.notesCircle.navItems[i];
                expect(item.fillAttr).toBe(global.platformColor.selectorBackground);
                expect(item.sliceHoverAttr.fill).toBe(global.platformColor.selectorBackground);
                expect(item.slicePathAttr.fill).toBe(global.platformColor.selectorBackground);
                expect(item.sliceSelectedAttr.fill).toBe(global.platformColor.selectorBackground);
            }
            expect(mockTW.notesCircle.refreshWheel).toHaveBeenCalled();

            const previewBtn = document.getElementById("preview");
            const doneBtn = document.getElementById("done_");
            expect(previewBtn.textContent).toBe("back");
            expect(getComputedStyle(previewBtn).marginLeft).toBe("80px");
            expect(doneBtn.textContent).toBe("done");

            spyMainWheel.mockRestore();
        });

        const useTwelveEdo = () => {
            mockTW.ratios = [];
            mockTW.frequencies = [];
            for (let i = 0; i <= 12; i++) {
                mockTW.ratios.push(Math.pow(2, i / 12));
                mockTW.frequencies.push((261.63 * Math.pow(2, i / 12)).toFixed(2));
            }
            mockTW.pitchNumber = 12;
        };

        test("partial Equal preview keeps its inset at the 57-pitch boundary", () => {
            useTwelveEdo();
            TemperamentUI.equalEdit(mockTW);
            document.getElementById("octaveIn").value = "0";
            document.getElementById("octaveOut").value = "1";
            document.getElementById("divisions").value = "46";
            document.getElementById("preview").click();
            expect(mockTW.eqTempPitchNumber).toBe(57);
            expect(mockTW.eqTempHzs).toHaveLength(57);
            expect(document.getElementById("preview").style.marginLeft).toBe("80px");
        });

        const runEqualEdit = (from, to, divisions) => {
            TemperamentUI.equalEdit(mockTW);
            document.getElementById("octaveIn").value = from;
            document.getElementById("octaveOut").value = to;
            document.getElementById("divisions").value = divisions;
            mockTW.performEqualEdit({ target: { textContent: "done" } });
        };

        test("one Equal division anchors the Arbitrary outer wheel at 270 degrees", () => {
            runEqualEdit("0", "0", "1");
            expect(mockTW.ratios).toEqual([1]);

            TemperamentUI.arbitraryEdit(mockTW);

            expect(mockTW.wheel.navItemCount).toBe(1);
            expect(mockTW.wheel.navAngle).toBe(270);
        });

        test("performEqualEdit gives the same ratios when the pitch range is reversed", () => {
            useTwelveEdo();
            runEqualEdit("0", "4", "2");
            const forward = mockTW.ratios.slice();
            const forwardPitchNumber = mockTW.pitchNumber;

            useTwelveEdo();
            runEqualEdit("4", "0", "2");

            expect(mockTW.activity.errorMsg).not.toHaveBeenCalled();
            expect(mockTW.pitchNumber).toBe(forwardPitchNumber);
            expect(mockTW.ratios).toEqual(forward);
            for (let i = 1; i < mockTW.ratios.length; i++) {
                expect(mockTW.ratios[i]).toBeGreaterThan(mockTW.ratios[i - 1]);
            }
        });

        test.each([
            ["0", "20"],
            ["-1", "4"],
            ["a", "4"],
            ["0", "2.5"],
            ["", "4"],
            ["0", "  "]
        ])("performEqualEdit rejects the pitch range %s to %s", (from, to) => {
            useTwelveEdo();
            const ratios = mockTW.ratios.slice();
            runEqualEdit(from, to, "2");

            expect(mockTW.activity.errorMsg).toHaveBeenCalledWith(
                "Please enter pitch numbers between 0 and 12."
            );
            expect(mockTW.ratios).toEqual(ratios);
            expect(mockTW.pitchNumber).toBe(12);
            expect(mockTW._visualizerView).not.toHaveBeenCalled();
        });
        test("performEqualEdit passes resulting total pitch count to overDivisionCap", () => {
            useTwelveEdo();
            mockTW.overDivisionCap = jest.fn((_activity, count) => count > 57);
            const originalRatios = mockTW.ratios.slice();

            runEqualEdit("0", "1", "47");

            expect(mockTW.overDivisionCap).toHaveBeenCalledWith(mockTW.activity, 58);
            expect(mockTW.pitchNumber).toBe(12);
            expect(mockTW.ratios).toEqual(originalRatios);
            expect(mockTW._visualizerView).not.toHaveBeenCalled();
        });
        test("performEqualEdit excludes trailing octave when pitchNumber includes it", () => {
            useTwelveEdo();
            mockTW.pitchNumber = 13;
            mockTW.overDivisionCap = jest.fn((_activity, count) => count > 57);

            runEqualEdit("0", "1", "46");

            expect(mockTW.overDivisionCap).toHaveBeenCalledWith(mockTW.activity, 57);
            expect(mockTW.pitchNumber).toBe(57);
            expect(mockTW.ratios).toHaveLength(58);
        });

        test("performEqualEdit preserves range math when ratios omit trailing octave", () => {
            mockTW.ratios = Array.from({ length: 12 }, (_, i) => Math.pow(2, i / 12));
            mockTW.frequencies = mockTW.ratios.map(r => (261.63 * r).toFixed(2));
            mockTW.pitchNumber = 12;
            mockTW.overDivisionCap = jest.fn((_activity, count) => count > 57);

            runEqualEdit("0", "1", "46");

            expect(mockTW.overDivisionCap).toHaveBeenCalledWith(mockTW.activity, 57);
            expect(mockTW.pitchNumber).toBe(57);
            expect(mockTW.ratios).toHaveLength(57);
        });
        test("arbitraryEdit then Equal 0 to 1 with 46 divisions allows 57 pitches", () => {
            useTwelveEdo();
            mockTW.overDivisionCap = jest.fn((_activity, count) => count > 57);
            TemperamentUI.arbitraryEdit(mockTW);
            document.getElementById("divAppend").onclick();
            expect(mockTW.pitchNumber).toBe(12);
            expect(mockTW.ratios).toHaveLength(13);
            expect(mockTW.frequencies).toHaveLength(12);

            runEqualEdit("0", "1", "46");

            expect(mockTW.activity.errorMsg).not.toHaveBeenCalled();
            expect(mockTW.pitchNumber).toBe(57);
            expect(mockTW.ratios).toHaveLength(58);
        });

        test("performEqualEdit does not treat a near-octave pitch as a trailing octave", () => {
            mockTW.ratios = [1, 1.9999995];
            mockTW.frequencies = [440, 879.99978];
            mockTW.pitchNumber = 2;
            mockTW.overDivisionCap = jest.fn((_activity, count) => count > 57);

            runEqualEdit("0", "1", "57");

            expect(mockTW.overDivisionCap).toHaveBeenCalledWith(mockTW.activity, 58);
            expect(mockTW.pitchNumber).toBe(2);
            expect(mockTW._visualizerView).not.toHaveBeenCalled();
        });
    });

    describe("ratioEdit calculations and callbacks", () => {
        test("ratioEdit divAppend uses the pointer cursor", () => {
            TemperamentUI.ratioEdit(mockTW);
            const divAppend = document.getElementById("divAppend");
            expect(getComputedStyle(divAppend).cursor).toBe("pointer");
        });

        test("Ratio Back restores the preview button margin", () => {
            TemperamentUI.ratioEdit(mockTW);
            document.getElementById("ratioIn").value = "3";
            document.getElementById("ratioOut").value = "2";
            document.getElementById("preview").click();

            const back = document.getElementById("preview");
            expect(getComputedStyle(back).marginLeft).toBe("100px");
            back.click();

            const preview = document.getElementById("preview");
            expect(preview.textContent).toBe("preview");
            expect(getComputedStyle(preview).marginLeft).toBe("3px");
        });

        test("ratioEdit builds a preview/done pair offset by -100px", () => {
            TemperamentUI.ratioEdit(mockTW);

            const divAppend = document.getElementById("divAppend");
            expect(getComputedStyle(divAppend).marginLeft).toBe("-100px");
            expect(getComputedStyle(divAppend).height).toBe("32px");
            expect(getComputedStyle(divAppend).marginTop).toBe("40px");

            const previewBtn = document.getElementById("preview");
            const doneBtn = document.getElementById("done_");

            expect(previewBtn).not.toBeNull();
            expect(previewBtn.textContent).toBe("preview");
            expect(getComputedStyle(previewBtn).marginLeft).toBe("3px");
            expect(getComputedStyle(previewBtn).width).toBe("215px");
            expect(getComputedStyle(previewBtn).height).toBe("30px");
            expect(["#e0e0e0", "rgb(224, 224, 224)"]).toContain(previewBtn.style.backgroundColor);

            expect(doneBtn).not.toBeNull();
            expect(doneBtn.textContent).toBe("done");
            expect(getComputedStyle(doneBtn).marginRight).toBe("3px");
            expect(getComputedStyle(doneBtn).width).toBe("205px");
            expect(getComputedStyle(doneBtn).height).toBe("30px");
            expect(["#e0e0e0", "rgb(224, 224, 224)"]).toContain(doneBtn.style.backgroundColor);

            const children = Array.from(divAppend.children);
            expect(children.find(c => c.id === "preview").textContent).toBe("preview");
            expect(children.find(c => c.id === "done_").textContent).toBe("done");
        });

        test("ratioEdit returns early if ratioIn is missing", () => {
            TemperamentUI.ratioEdit(mockTW);
            document.getElementById("ratioIn").remove();
            const divAppend = document.getElementById("divAppend");
            divAppend.onclick({ target: { textContent: "done" } });
            expect(mockTW.checkTemperament).not.toHaveBeenCalled();
            expect(mockTW._visualizerView).not.toHaveBeenCalled();
        });

        test("ratioEdit rejects an invalid ratio like 1:54 without corrupting state", () => {
            mockTW.ratios = [1, 2];
            mockTW.frequencies = [440, 880];
            mockTW.powerBase = 2;
            mockTW.checkTemperament = jest.fn();

            TemperamentUI.ratioEdit(mockTW);
            document.getElementById("ratioIn").value = "1";
            document.getElementById("ratioOut").value = "54";
            document.getElementById("recursion").value = "1";

            const divAppend = document.getElementById("divAppend");
            divAppend.onclick({ target: { textContent: "done" } });

            expect(mockTW.activity.errorMsg).toHaveBeenCalledWith(
                "Please enter a valid ratio (e.g. 3:2) within the octave space."
            );
            expect(mockTW.ratios).toEqual([1, 2]);
            expect(mockTW.frequencies).toEqual([440, 880]);
            expect(mockTW.checkTemperament).not.toHaveBeenCalled();
            expect(mockTW._visualizerView).not.toHaveBeenCalled();
        });

        test("ratioEdit inserts folded ratios in ascending order", () => {
            mockTW.ratios = [1, 2];
            mockTW.frequencies = [440, 880];
            mockTW.powerBase = 2;
            TemperamentUI.ratioEdit(mockTW);
            document.getElementById("ratioIn").value = "3";
            document.getElementById("ratioOut").value = "2";
            document.getElementById("recursion").value = "2";

            const divAppend = document.getElementById("divAppend");
            divAppend.onclick({ target: { textContent: _("done") } });

            expect(mockTW.activity.errorMsg).not.toHaveBeenCalled();
            expect(mockTW.ratios).toEqual([1, 1.125, 1.5, 2]);
            expect(mockTW.typeOfEdit).toBe("nonequal");
            expect(mockTW.checkTemperament).toHaveBeenCalled();
            expect(mockTW._visualizerView).toHaveBeenCalled();
        });

        test("ratioEdit does not duplicate an existing ratio", () => {
            mockTW.ratios = [1, 1.5, 2];
            mockTW.frequencies = [440, 660, 880];
            mockTW.powerBase = 2;
            TemperamentUI.ratioEdit(mockTW);
            document.getElementById("ratioIn").value = "3";
            document.getElementById("ratioOut").value = "2";
            document.getElementById("recursion").value = "1";

            const divAppend = document.getElementById("divAppend");
            divAppend.onclick({ target: { textContent: _("done") } });

            expect(mockTW.activity.errorMsg).not.toHaveBeenCalled();
            expect(mockTW.ratios).toEqual([1, 1.5, 2]);
        });

        const runRatioEdit = (input, output, recursion) => {
            TemperamentUI.ratioEdit(mockTW);
            document.getElementById("ratioIn").value = input;
            document.getElementById("ratioOut").value = output;
            document.getElementById("recursion").value = recursion;
            document.getElementById("divAppend").onclick({ target: { textContent: "done" } });
        };

        test("ratioEdit folds a ratio below 1 up into the octave", () => {
            mockTW.ratios = [1, 1.5, 2];
            mockTW.frequencies = [440, 660, 880];
            mockTW.powerBase = 2;
            runRatioEdit("2", "3", "1");

            expect(mockTW.activity.errorMsg).not.toHaveBeenCalled();
            expect(mockTW.ratios[0]).toBe(1);
            expect(mockTW.ratios.length).toBe(4);
            expect(mockTW.ratios[1]).toBeCloseTo(4 / 3, 10);
        });

        test("ratioEdit folds by the octave space, not by 2", () => {
            mockTW.ratios = [1, 3];
            mockTW.frequencies = [100, 300];
            mockTW.powerBase = 3;
            runRatioEdit("5", "2", "2");

            expect(mockTW.ratios.length).toBe(4);
            expect(mockTW.ratios[1]).toBeCloseTo(6.25 / 3, 10);
            expect(mockTW.ratios[2]).toBeCloseTo(2.5, 10);
            expect(mockTW.ratios[3]).toBe(3);
        });

        test("ratioEdit keeps a ratio above the last listed pitch", () => {
            mockTW.ratios = [1, 1.5];
            mockTW.frequencies = [440, 660];
            mockTW.powerBase = 2;
            runRatioEdit("7", "4", "1");

            expect(mockTW.ratios).toEqual([1, 1.5, 1.75]);
        });

        test.each(["0", "57", "1.5", "abc", "", "1000000000"])(
            "ratioEdit rejects the recursion %p",
            recursion => {
                mockTW.ratios = [1, 1.5, 2];
                mockTW.frequencies = [440, 660, 880];
                mockTW.powerBase = 2;
                runRatioEdit("2", "3", recursion);

                expect(mockTW.activity.errorMsg).toHaveBeenCalledWith(
                    "Please enter a recursion between 1 and 56."
                );
                expect(mockTW.ratios).toEqual([1, 1.5, 2]);
                expect(mockTW._visualizerView).not.toHaveBeenCalled();
            }
        );

        test("ratioEdit rejects a ratio that overflows instead of looping forever", () => {
            mockTW.ratios = [1, 1e300];
            mockTW.frequencies = [1, 1e300];
            mockTW.powerBase = 1e300;
            runRatioEdit("1e299", "1", "2");

            expect(mockTW.activity.errorMsg).toHaveBeenCalledWith(
                "Please enter a valid ratio (e.g. 3:2) within the octave space."
            );
            expect(mockTW.ratios).toEqual([1, 1e300]);
            expect(mockTW._visualizerView).not.toHaveBeenCalled();
        });

        test("ratioEdit handles overDivisionCap", () => {
            TemperamentUI.ratioEdit(mockTW);
            mockTW.overDivisionCap.mockReturnValueOnce(true);
            document.getElementById("ratioIn").value = "3";
            document.getElementById("ratioOut").value = "2";
            document.getElementById("recursion").value = "1";

            const divAppend = document.getElementById("divAppend");
            divAppend.onclick({ target: { textContent: "done" } });
            expect(mockTW._visualizerView).not.toHaveBeenCalled();
        });

        test.each(["done", "preview"])("ratio edit excludes the closing octave via %s", action => {
            mockTW.typeOfEdit = "equal";
            mockTW.ratios = [1, 2];
            mockTW.frequencies = [440, 880];
            TemperamentUI.ratioEdit(mockTW);
            document.getElementById("ratioIn").value = "3";
            document.getElementById("ratioOut").value = "2";
            document.getElementById("recursion").value = "1";
            document.getElementById("divAppend").onclick({ target: { textContent: action } });
            if (action === "preview") {
                expect(mockTW.ratios).toEqual([1, 2]);
                expect(mockTW.NEqTempPitchNumber).toBe(2);
                expect(mockTW.NEqTempHzs).toEqual(["440.00", "660.00"]);
                document.getElementById("done_").onclick();
                expect(mockTW.NEqTempPitchNumber).toBeNull();
                expect(mockTW.NEqTempHzs).toEqual([]);
            }

            expect(mockTW.typeOfEdit).toBe("nonequal");
            expect(mockTW.ratios).toEqual([1, 1.5, 2]);
            expect(mockTW.ratios).not.toBe(mockTW.tempRatios);
            expect(mockTW.overDivisionCap).toHaveBeenCalledWith(mockTW.activity, 2);
            expect(mockTW.pitchNumber).toBe(2);
            expect(mockTW.frequencies).toEqual(["440.00", "660.00"]);
            expect(mockTW.cents).toHaveLength(2);
            expect(mockTW.cents[1]).toBeCloseTo(701.955);
            expect(mockTW.notes).toHaveLength(2);
            expect(mockTW.intervals).toHaveLength(2);
            expect(mockTW.ratiosNotesPair).toEqual([
                [1, mockTW.notes[0]],
                [1.5, mockTW.notes[1]]
            ]);
            expect(mockTW.checkTemperament).toHaveBeenLastCalledWith(["1.00", "1.50", "2.00"]);
            expect(mockTW._visualizerView).toHaveBeenCalledTimes(1);
        });

        test.each(["done", "preview"])(
            "ratio %s retains the pitch just below the octave",
            action => {
                mockTW.ratios = [1, 1.9999995];
                TemperamentUI.ratioEdit(mockTW);
                document.getElementById("ratioIn").value = "3";
                document.getElementById("ratioOut").value = "2";
                document.getElementById(action === "done" ? "done_" : "preview").click();
                if (action === "preview") document.getElementById("done_").click();
                expect(mockTW.ratios).toEqual([1, 1.5, 1.9999995]);
                expect(mockTW.pitchNumber).toBe(3);
                expect(mockTW.frequencies).toHaveLength(3);
                expect(mockTW.ratiosNotesPair[2][0]).toBe(1.9999995);
            }
        );

        test.each(["done", "preview"])(
            "ratio %s accepts 57 pitches plus a closing octave",
            action => {
                mockTW.ratios = Array.from({ length: 57 }, (_, i) => Math.pow(2, i / 56));
                mockTW.pitchNumber = 56;
                mockTW.overDivisionCap = jest.fn((_activity, count) => count > 57);
                TemperamentUI.ratioEdit(mockTW);
                document.getElementById("ratioIn").value = "3";
                document.getElementById("ratioOut").value = "2";
                if (action === "preview") {
                    document.getElementById("preview").click();
                    expect(mockTW.NEqTempPitchNumber).toBe(57);
                }
                document.getElementById("done_").click();
                expect(mockTW.pitchNumber).toBe(57);
                expect(mockTW.ratios).toHaveLength(58);
                expect(mockTW.frequencies).toHaveLength(57);
                expect(mockTW.cents).toHaveLength(57);
                expect(mockTW.ratiosNotesPair).toHaveLength(57);
            }
        );

        test("Back clears the ratio preview and reopens the form without committing", () => {
            mockTW.ratios = [1, 2];
            mockTW.frequencies = [440, 880];
            mockTW.pitchNumber = 2;
            mockTW.inTemperament = "equal";
            mockTW.typeOfEdit = "equal";
            mockTW.checkTemperament.mockImplementation(() => {
                mockTW.inTemperament = "custom";
            });
            TemperamentUI.ratioEdit(mockTW);
            document.getElementById("ratioIn").value = "3";
            document.getElementById("ratioOut").value = "2";
            document.getElementById("preview").click();

            const back = document.getElementById("preview");
            expect(back.textContent).toBe("back");
            expect(mockTW.NEqTempPitchNumber).toBe(2);
            expect(mockTW.NEqTempHzs).toEqual(["440.00", "660.00"]);
            back.click();

            expect(mockTW.inTemperament).toBe("equal");
            expect(mockTW.typeOfEdit).toBe("equal");
            expect(document.getElementById("ratioIn")).not.toBeNull();
            expect(document.getElementById("preview").textContent).toBe("preview");
            expect(mockTW.NEqTempPitchNumber).toBeNull();
            expect(mockTW.NEqTempHzs).toEqual([]);
            expect(mockTW.ratios).toEqual([1, 2]);
            expect(mockTW.frequencies).toEqual([440, 880]);
            expect(mockTW.pitchNumber).toBe(2);
            expect(mockTW._visualizerView).not.toHaveBeenCalled();
        });
    });

    describe("arbitraryEdit, slider, and refreshInnerWheel", () => {
        test("Arbitrary Done rebuilds playable pitch metadata before rendering", () => {
            TemperamentUI.arbitraryEdit(mockTW);
            mockTW.tempRatios1 = [1, 1.5, 2];
            mockTW.cents = [0, 400, 1200];
            mockTW.notes = [
                ["A", 4],
                ["C#", 5],
                ["A", 5]
            ];
            mockTW.intervals = ["P1", "M3", "P8"];
            mockTW.ratiosNotesPair = [[1], [1.25], [2]];
            global.frequencyToPitch.mockImplementation(hz => (hz === 440 ? ["A", 4] : ["E", 5]));
            mockTW._visualizerView.mockImplementation(() => {
                expect(mockTW.cents).toEqual([0, expect.closeTo(701.955, 3)]);
                expect(mockTW.notes).toEqual([
                    ["A", 4],
                    ["E", 5]
                ]);
                expect(mockTW.intervals).toEqual(["", ""]);
                expect(mockTW.ratiosNotesPair).toEqual([
                    [1, ["A", 4]],
                    [1.5, ["E", 5]]
                ]);
            });

            document.getElementById("divAppend").onclick();
            expect(mockTW._visualizerView).toHaveBeenCalledTimes(1);
        });

        test("arbitraryEdit done button commits tempRatios1 and redraws visualizer", () => {
            TemperamentUI.arbitraryEdit(mockTW);
            mockTW.tempRatios1 = [1, 1.33, 1.66, 2];
            const divAppend = document.getElementById("divAppend");
            divAppend.onclick();

            expect(mockTW.ratios).toEqual([1, 1.33, 1.66, 2]);
            expect(mockTW.ratios).not.toBe(mockTW.tempRatios1);
            expect(mockTW.pitchNumber).toBe(3);
            expect(mockTW.frequencies).toEqual(["440.00", "585.20", "730.40"]);
            expect(mockTW.ratiosNotesPair[2]).toEqual([1.66, mockTW.notes[2]]);
            expect(mockTW.typeOfEdit).toBe("nonequal");
            expect(mockTW.checkTemperament).toHaveBeenCalled();
            expect(mockTW._visualizerView).toHaveBeenCalled();
        });

        test.each([
            [1, 1, "440.00"],
            [3, 2, "660.00"]
        ])(
            "Ratio %i:%i leaves the final Arbitrary interval editable",
            (numerator, denominator, min) => {
                mockTW.ratios = [1, 2];
                mockTW.frequencies = [440, 880];
                TemperamentUI.ratioEdit(mockTW);
                document.getElementById("ratioIn").value = String(numerator);
                document.getElementById("ratioOut").value = String(denominator);
                document.getElementById("done_").click();
                TemperamentUI.arbitraryEdit(mockTW);
                const index = mockTW.pitchNumber - 1;
                const event = {
                    target: { parentNode: { id: "wheelnav-wheelDiv3-title-" + index } }
                };
                TemperamentUI.arbitraryEditSlider(
                    mockTW,
                    event,
                    [],
                    mockTW.ratios,
                    mockTW.pitchNumber
                );
                const slider = document.getElementById("frequencySlider");
                expect(slider.min).toBe(min);
                expect(slider.max).toBe("880.00");
                expect(Number.isFinite(mockTW.wheel.navAngle)).toBe(true);
            }
        );

        const openSlider = index => {
            const id = "wheelnav-wheelDiv3-title-" + index;
            TemperamentUI.arbitraryEditSlider(
                mockTW,
                { target: { parentNode: { id } } },
                [],
                mockTW.ratios,
                mockTW.pitchNumber
            );
            return document.getElementById("frequencySlider");
        };

        const commitFinalFrequency = (frequency, maximum = "880.00") => {
            TemperamentUI.arbitraryEdit(mockTW);
            const slider = openSlider(mockTW.pitchNumber - 1);
            expect(slider.max).toBe(maximum);
            slider.value = String(frequency);
            expect(slider.validity.stepMismatch).toBe(false);
            slider.dispatchEvent(new Event("input"));
            document.getElementById("done").click();
            document.getElementById("divAppend").click();
        };

        test.each([
            [2, 770, "880.00", 1.75],
            [3, 990, "1320.00", 2.25]
        ])(
            "Arbitrary uses the next pitch and the period %i as slider bounds",
            (period, hz, max, ratio) => {
                mockTW.powerBase = period;
                mockTW.ratios = [1, 1.5];
                mockTW.pitchNumber = 2;
                mockTW.frequencies = ["440.00", "660.00"];
                TemperamentUI.arbitraryEdit(mockTW);
                expect(openSlider(0).max).toBe("660.00");
                commitFinalFrequency(hz, max);
                expect(mockTW.ratios).toEqual([1, 1.5, ratio]);
                expect(mockTW.pitchNumber).toBe(3);
            }
        );

        test("Arbitrary names its frequency slider", () => {
            mockTW.ratios = [1, 1.5];
            mockTW.pitchNumber = 2;
            mockTW.frequencies = ["440.00", "660.00"];
            TemperamentUI.arbitraryEdit(mockTW);
            expect(openSlider(0).getAttribute("aria-label")).toBe("frequency");
        });

        const selectFinalFrequency = (divisions, frequency) => {
            mockTW.overDivisionCap.mockImplementation((_activity, count) => count > 57);
            TemperamentUI.equalEdit(mockTW);
            document.getElementById("divisions").value = String(divisions);
            document.getElementById("done_").click();
            const original = mockTW.ratios.slice();
            expect(original).toHaveLength(divisions);
            mockTW.overDivisionCap.mockClear();
            commitFinalFrequency(frequency);
            return original;
        };

        test.each([true, false])(
            "Arbitrary preserves the near-octave pitch at 880 Hz (stored octave: %s)",
            storedOctave => {
                const playable = [1, 1.5, 1.9999995];
                mockTW.ratios = storedOctave ? [...playable, 2] : playable.slice();
                mockTW.pitchNumber = playable.length;

                commitFinalFrequency(880);

                expect(mockTW.ratios).toEqual([...playable, 2]);
                expect(mockTW.pitchNumber).toBe(3);
            }
        );

        test.each([
            [1.999995, "880.00"],
            [1.999987, "879.99"]
        ])("Arbitrary retains the exact period %f at a rounded slider maximum", (period, max) => {
            mockTW.powerBase = period;
            mockTW.ratios = [1, 1.5];
            mockTW.pitchNumber = 2;

            commitFinalFrequency(max, max);

            expect(mockTW.ratios).toEqual([1, 1.5, period]);
            expect(mockTW.pitchNumber).toBe(2);
            expect(mockTW.frequencies).toEqual(["440.00", "660.00"]);
        });

        test.each([
            [1.5, 1.5000005, "max"],
            [1.5000112, 1.5000116, "max"],
            [1.5000112, 1.5000116, "min"]
        ])("Arbitrary keeps pitches %f and %f at the %s endpoint", (lower, upper, end) => {
            const ratios = [1, lower, upper, 2];
            mockTW.ratios = ratios.slice();
            mockTW.pitchNumber = 3;
            TemperamentUI.arbitraryEdit(mockTW);
            const slider = openSlider(1);
            slider.value = slider[end];
            slider.dispatchEvent(new Event("input"));
            document.getElementById("done").click();
            document.getElementById("divAppend").click();

            expect(mockTW.ratios).toEqual(ratios);
        });

        test.each(["Equal", "Ratio preview"])(
            "untouched Arbitrary popup keeps the committed ratios after %s",
            previous => {
                const original = [1, 1.5, 2];
                mockTW.ratios = original.slice();
                mockTW.pitchNumber = 2;
                TemperamentUI.edit(mockTW);
                const tabs = document.querySelectorAll("#menu td");
                if (previous === "Ratio preview") {
                    tabs[1].click();
                    document.getElementById("ratioIn").value = "4";
                    document.getElementById("ratioOut").value = "3";
                    document.getElementById("preview").click();
                    expect(mockTW.tempRatios).toContain(4 / 3);
                }

                tabs[2].click();
                openSlider(0);
                document.getElementById("done").click();
                document.getElementById("divAppend").click();

                expect(mockTW.ratios).toEqual(original);
                expect(mockTW.pitchNumber).toBe(2);
                expect(mockTW.frequencies).toEqual(["440.00", "660.00"]);
            }
        );

        test("Arbitrary final interval retains 660 Hz through both Done actions", () => {
            expect(selectFinalFrequency(1, 660)).toEqual([1]);
            expect(mockTW.ratios).toEqual([1, 1.5]);
            expect(mockTW.pitchNumber).toBe(2);
            expect(mockTW.frequencies).toEqual(["440.00", "660.00"]);
        });

        test("Arbitrary final interval rejects a 58th playable pitch", () => {
            const original = selectFinalFrequency(57, 875);
            expect(mockTW.overDivisionCap).toHaveBeenCalledWith(mockTW.activity, 58);
            expect(mockTW._logo.synth.trigger).not.toHaveBeenCalled();
            expect(mockTW.ratios).toEqual(original);
            expect(mockTW.pitchNumber).toBe(57);
        });

        test("a rejected 58th pitch restores the slider and label to the accepted pitch", () => {
            mockTW.ratios = Array.from({ length: 57 }, (_, i) => 2 ** (i / 57));
            mockTW.pitchNumber = 57;
            mockTW.frequencies = mockTW.computeFrequencies(mockTW.ratios, 440, 57);
            mockTW.overDivisionCap.mockImplementation((_activity, count) => count > 57);
            TemperamentUI.arbitraryEdit(mockTW);
            const slider = openSlider(56);
            const label = document.getElementById("frequencydiv");
            const initial = slider.value;
            slider.value = "875";
            slider.dispatchEvent(new Event("input"));

            expect(mockTW.overDivisionCap).toHaveBeenCalledWith(mockTW.activity, 58);
            expect(slider.value).toBe(initial);
            expect(label.textContent).toBe(mockTW.frequencies[56]);
        });

        test("Arbitrary final interval allows the exact closing octave at the cap", () => {
            const original = selectFinalFrequency(57, 880);
            expect(mockTW.ratios).toEqual([...original, 2]);
            expect(mockTW.pitchNumber).toBe(57);
            expect(mockTW.frequencies).toHaveLength(57);
        });

        test("arbitraryEditSlider creates popup on title hover and wires controls", () => {
            const spyRefresh = jest
                .spyOn(TemperamentUI, "refreshInnerWheel")
                .mockImplementation(() => {});
            const spyOuter = jest
                .spyOn(TemperamentUI, "createOuterWheel")
                .mockImplementation(() => {});
            const spyInner = jest
                .spyOn(TemperamentUI, "createInnerWheel")
                .mockImplementation(() => {});

            const event = {
                target: {
                    parentNode: { id: "wheelnav-wheelDiv3-title-0" }
                }
            };
            TemperamentUI.arbitraryEditSlider(mockTW, event, [270], [1, 1.5, 2], 3);

            const slider = document.getElementById("frequencySlider");
            expect(slider).not.toBeNull();
            expect(getComputedStyle(document.getElementById("noteInfo1")).width).toBe("180px");

            slider.oninput();
            expect(spyRefresh).toHaveBeenCalled();

            mockTW.tempRatios = [1, 1.4, 2];
            document.getElementById("done").onclick();
            expect(mockTW.tempRatios1).toEqual([1, 1.4, 2]);
            expect(spyOuter).toHaveBeenCalled();
            expect(spyOuter.mock.calls[0][2]).toBe(2); // tempRatios1 was [1, 1.4, 2]
            mockTW.tempRatios1 = [1, 1.5, 2];
            document.getElementById("close").onclick();
            expect(mockTW.tempRatios).toEqual([1, 1.5, 2]);
            expect(spyInner).toHaveBeenCalled();
            expect(spyInner.mock.calls[0][2]).toBe(2);
            expect(document.getElementById("noteInfo1")).toBeNull();

            spyRefresh.mockRestore();
            spyOuter.mockRestore();
            spyInner.mockRestore();
        });

        test("refreshInnerWheel inserts ratio, triggers synth, and updates inner wheel", () => {
            const spyInner = jest
                .spyOn(TemperamentUI, "createInnerWheel")
                .mockImplementation(() => {});
            const slider = document.createElement("input");
            slider.id = "frequencySlider";
            slider.value = "550";
            document.body.appendChild(slider);

            const freqDiv = document.createElement("div");
            freqDiv.id = "frequencydiv";
            document.body.appendChild(freqDiv);

            mockTW.tempRatios1 = [1, 1.5, 2];
            TemperamentUI.refreshInnerWheel(mockTW);

            expect(mockTW._logo.synth.trigger).toHaveBeenCalled();
            expect(spyInner).toHaveBeenCalled();
            expect(mockTW.tempRatios.length).toBe(4);
            spyInner.mockRestore();
        });

        test("refreshInnerWheel replaces existing ratio when diff is negligible", () => {
            const spyInner = jest
                .spyOn(TemperamentUI, "createInnerWheel")
                .mockImplementation(() => {});
            const slider = document.createElement("input");
            slider.id = "frequencySlider";
            slider.value = "660";
            document.body.appendChild(slider);

            const freqDiv = document.createElement("div");
            freqDiv.id = "frequencydiv";
            document.body.appendChild(freqDiv);

            mockTW.tempRatios1 = [1, 1.5, 2];
            TemperamentUI.refreshInnerWheel(mockTW);

            expect(spyInner).toHaveBeenCalled();
            expect(mockTW.tempRatios.length).toBe(3);
            expect(mockTW.tempRatios[1]).toBe(1.5);
            spyInner.mockRestore();
        });

        test("refreshInnerWheel redraws accepted pitches after rejecting a slider preview", () => {
            const spyInner = jest
                .spyOn(TemperamentUI, "createInnerWheel")
                .mockImplementation(() => {});
            const slider = document.createElement("input");
            slider.id = "frequencySlider";
            slider.value = "660";
            document.body.appendChild(slider);

            const freqDiv = document.createElement("div");
            freqDiv.id = "frequencydiv";
            document.body.appendChild(freqDiv);

            const accepted = [1, 1.5000005, 2];
            mockTW.tempRatios1 = accepted.slice();
            mockTW.overDivisionCap.mockImplementation((_activity, count) => count > 2);
            TemperamentUI.refreshInnerWheel(mockTW);
            expect(spyInner).toHaveBeenLastCalledWith(mockTW, [1, 1.5, 2], 2);

            slider.value = "500";
            TemperamentUI.refreshInnerWheel(mockTW);

            expect(mockTW.tempRatios).toEqual(accepted);
            expect(spyInner).toHaveBeenLastCalledWith(mockTW, accepted, 2);
            expect(mockTW._logo.synth.trigger).toHaveBeenCalledTimes(1);
            spyInner.mockRestore();
        });

        test("arbitraryEdit divAppend uses the pointer cursor", () => {
            TemperamentUI.arbitraryEdit(mockTW);
            const divAppend = document.getElementById("divAppend");
            expect(getComputedStyle(divAppend).cursor).toBe("pointer");
        });
    });

    describe("octaveSpaceEdit calculations and warning", () => {
        test("octaveSpaceEdit done button warns on non-standard octave ratio and rescales", () => {
            TemperamentUI.octaveSpaceEdit(mockTW);
            document.getElementById("startNote").value = "3";
            document.getElementById("endNote").value = "1";

            const divAppend = document.getElementById("divAppend");
            divAppend.onclick();

            expect(mockTW.activity.textMsg).toHaveBeenCalledWith(
                "The octave ratio has changed. This changes temperament significantly.",
                3000
            );
            expect(mockTW.powerBase).toBe(3);
            expect(mockTW.octaveChanged).toBe(true);
            expect(mockTW.typeOfEdit).toBe("nonequal");
            expect(mockTW.checkTemperament).toHaveBeenCalled();
            expect(mockTW._visualizerView).toHaveBeenCalled();
        });

        test("octaveSpaceEdit done button does not warn when ratio is 2", () => {
            TemperamentUI.octaveSpaceEdit(mockTW);
            document.getElementById("startNote").value = "2";
            document.getElementById("endNote").value = "1";

            const divAppend = document.getElementById("divAppend");
            divAppend.onclick();

            expect(mockTW.activity.textMsg).not.toHaveBeenCalled();
            expect(mockTW.powerBase).toBe(2);
            expect(mockTW.octaveChanged).toBeUndefined();
            expect(mockTW._visualizerView).toHaveBeenCalled();
        });

        test.each([
            ["3", "0"],
            ["x", "1"],
            ["1", "2"],
            ["1", "1"],
            ["-4", "-2"],
            ["-3", "-1"],
            ["4", "-2"],
            ["-4", "2"]
        ])("octaveSpaceEdit rejects the octave ratio %s:%s", (start, end) => {
            const ratios = mockTW.ratios.slice();
            const frequencies = mockTW.frequencies.slice();
            TemperamentUI.octaveSpaceEdit(mockTW);
            document.getElementById("startNote").value = start;
            document.getElementById("endNote").value = end;

            document.getElementById("divAppend").onclick();

            expect(mockTW.activity.errorMsg).toHaveBeenCalledWith(
                "Please enter an octave ratio greater than 1 (e.g. 2:1)."
            );
            expect(mockTW.powerBase).toBe(2);
            expect(mockTW.ratios).toEqual(ratios);
            expect(mockTW.frequencies).toEqual(frequencies);
            expect(mockTW._visualizerView).not.toHaveBeenCalled();
        });

        test("octaveSpaceEdit divAppend uses the pointer cursor", () => {
            TemperamentUI.octaveSpaceEdit(mockTW);
            const divAppend = document.getElementById("divAppend");
            expect(getComputedStyle(divAppend).cursor).toBe("pointer");
        });

        test("octaveSpaceEdit null-guard: safely handles missing startNote input element", () => {
            TemperamentUI.octaveSpaceEdit(mockTW);
            document.getElementById("startNote").remove();
            const divAppend = document.getElementById("divAppend");
            expect(() => {
                divAppend.onclick();
            }).not.toThrow();
            expect(mockTW._visualizerView).not.toHaveBeenCalled();
        });
    });

    describe("proportional slice geometry", () => {
        test("outer tick wheel gets proportional widths", () => {
            mockTW.ratios = [1, 1.5, 1.75, 2];
            mockTW.pitchNumber = 3;
            mockTW.powerBase = 2;

            TemperamentUI.arbitraryEdit(mockTW);

            expect(mockTW.wheel.navItemsContinuous).toBe(true);
            const widths = mockTW.wheel.navItems.map(item => item.sliceAngle);
            expect(widths.reduce((sum, w) => sum + w, 0)).toBeCloseTo(360, 6);
            expect(widths).toEqual([
                expect.closeTo(210.5865, 3),
                expect.closeTo(80.0613, 3),
                expect.closeTo(69.3522, 3)
            ]);
        });

        test("non-positive widths keep the equal-slice default", () => {
            mockTW.ratios = [1, 1.75, 1.5, 2];
            mockTW.pitchNumber = 3;
            mockTW.powerBase = 2;

            TemperamentUI.arbitraryEdit(mockTW);

            expect(mockTW.wheel.navItemsContinuous).toBe(false);
            expect(mockTW.wheel.navItems.map(item => item.sliceAngle)).toEqual([0, 0, 0]);
        });
    });

    describe("Proportional wheel geometry", () => {
        function getWheelSnapshot(wheelInstance, count) {
            return {
                divId: wheelInstance.divId,
                navAngle: wheelInstance.navAngle,
                initWheelArgs: wheelInstance.initWheelArgs,
                menuRadius: wheelInstance.slicePathCustom
                    ? wheelInstance.slicePathCustom.menuRadius
                    : undefined,
                sliceAngles: wheelInstance.navItems
                    .slice(0, count)
                    .map(item => Number(item.sliceAngle.toFixed(6)))
            };
        }

        test("Case 1: 12 equal pitches pins proportional widths", () => {
            const ratios = Array.from({ length: 12 }, (_, i) => Math.pow(2, i / 12));
            const tw = { pitchNumber: 12, ratios, powerBase: 2 };

            // 1. createMainWheel
            capturedWheelnavInstances = [];
            TemperamentUI.createMainWheel(tw, ratios, 12);
            const mainSnap = getWheelSnapshot(
                capturedWheelnavInstances[capturedWheelnavInstances.length - 1],
                12
            );
            expect(mainSnap.navAngle).toBe(270);
            expect(mainSnap.menuRadius).toBeCloseTo(26.17993877991494, 6);
            expect(mainSnap.initWheelArgs).toEqual([
                "0",
                "1",
                "2",
                "3",
                "4",
                "5",
                "6",
                "7",
                "8",
                "9",
                "10",
                "11"
            ]);
            expect(mainSnap.sliceAngles).toEqual(Array(12).fill(30));

            // 2. createInnerWheel (radius 128)
            capturedWheelnavInstances = [];
            TemperamentUI.createInnerWheel(tw, ratios, 12);
            const innerSnap = getWheelSnapshot(
                capturedWheelnavInstances[capturedWheelnavInstances.length - 1],
                12
            );
            expect(innerSnap.navAngle).toBe(270);
            expect(innerSnap.menuRadius).toBeCloseTo(22.340214425527417, 6);
            expect(innerSnap.initWheelArgs).toEqual([
                "0",
                "1",
                "2",
                "3",
                "4",
                "5",
                "6",
                "7",
                "8",
                "9",
                "10",
                "11"
            ]);
            expect(innerSnap.sliceAngles).toEqual(Array(12).fill(30));

            // 3. createOuterWheel
            capturedWheelnavInstances = [];
            TemperamentUI.createOuterWheel(tw, ratios, 12);
            const outerSnap = getWheelSnapshot(
                capturedWheelnavInstances[capturedWheelnavInstances.length - 1],
                12
            );
            expect(outerSnap.navAngle).toBe(285);
            expect(outerSnap.initWheelArgs).toEqual(Array(12).fill("|"));
            expect(outerSnap.sliceAngles.slice(0, 11)).toEqual(Array(11).fill(30));
        });

        test("Case 2: 7 pitches pins proportional widths", () => {
            const ratios = [1, 9 / 8, 5 / 4, 4 / 3, 3 / 2, 5 / 3, 15 / 8];
            const tw = { pitchNumber: 7, ratios, powerBase: 2 };

            // 1. createMainWheel
            capturedWheelnavInstances = [];
            TemperamentUI.createMainWheel(tw, ratios, 7);
            const mainSnap = getWheelSnapshot(
                capturedWheelnavInstances[capturedWheelnavInstances.length - 1],
                7
            );
            expect(mainSnap.navAngle).toBeCloseTo(300.58650025961623, 6);
            expect(mainSnap.menuRadius).toBeCloseTo(28.559933214452663, 6);
            expect(mainSnap.initWheelArgs).toEqual(["0", "1", "2", "3", "4", "5", "6"]);
            expect(mainSnap.sliceAngles).toEqual([
                61.173001, 54.721114, 33.519386, 61.173001, 54.721114, 61.173001, 33.519386
            ]);

            // 2. createInnerWheel (radius 128)
            capturedWheelnavInstances = [];
            TemperamentUI.createInnerWheel(tw, ratios, 7);
            const innerSnap = getWheelSnapshot(
                capturedWheelnavInstances[capturedWheelnavInstances.length - 1],
                7
            );
            expect(innerSnap.navAngle).toBeCloseTo(300.58650025961623, 6);
            expect(innerSnap.menuRadius).toBeCloseTo(24.371143009666273, 6);
            expect(innerSnap.initWheelArgs).toEqual(["0", "1", "2", "3", "4", "5", "6"]);
            expect(innerSnap.sliceAngles).toEqual([
                61.173001, 54.721114, 33.519386, 61.173001, 54.721114, 61.173001, 33.519386
            ]);

            // 3. createOuterWheel
            capturedWheelnavInstances = [];
            TemperamentUI.createOuterWheel(tw, ratios, 7);
            const outerSnap = getWheelSnapshot(
                capturedWheelnavInstances[capturedWheelnavInstances.length - 1],
                7
            );
            const firstInterval = 360 * Math.log2(ratios[1] / ratios[0]);
            for (const ring of [mainSnap, innerSnap, outerSnap]) {
                expect(ring.sliceAngles[0]).toBeCloseTo(firstInterval, 6);
                expect(ring.navAngle - ring.sliceAngles[0] / 2).toBeCloseTo(270, 6);
            }
            expect(outerSnap.navAngle).toBeCloseTo(300.58650025961623, 6);
            expect(outerSnap.initWheelArgs).toEqual(["|", "|", "|", "|", "|", "|", "|"]);
            expect(outerSnap.sliceAngles.slice(0, 6)).toEqual([
                61.173001, 54.721114, 33.519386, 61.173001, 54.721114, 61.173001
            ]);
        });

        test("Case 3: Clustered set with gap < 11 deg pins proportional widths", () => {
            const ratios = [1.0, 1.15, 1.3, 1.45, 1.6, 1.75, 1.98];
            const tw = { pitchNumber: 7, ratios, powerBase: 2 };

            // 1. createMainWheel
            capturedWheelnavInstances = [];
            TemperamentUI.createMainWheel(tw, ratios, 7);
            const mainSnap = getWheelSnapshot(
                capturedWheelnavInstances[capturedWheelnavInstances.length - 1],
                7
            );
            expect(mainSnap.navAngle).toBeCloseTo(306.29409501053703, 6);
            expect(mainSnap.menuRadius).toBeCloseTo(22.439947525641376, 6);
            expect(mainSnap.initWheelArgs).toEqual(["0", "1", "2", "3", "4", "5", "6"]);
            expect(mainSnap.sliceAngles).toEqual([
                72.58819, 63.675994, 56.71486, 51.126842, 46.541886, 64.132383, 5.219845
            ]);

            // 2. createInnerWheel (radius 128)
            capturedWheelnavInstances = [];
            TemperamentUI.createInnerWheel(tw, ratios, 7);
            const innerSnap = getWheelSnapshot(
                capturedWheelnavInstances[capturedWheelnavInstances.length - 1],
                7
            );
            expect(innerSnap.navAngle).toBeCloseTo(306.29409501053703, 6);
            expect(innerSnap.menuRadius).toBeCloseTo(19.148755221880645, 6);
            expect(innerSnap.initWheelArgs).toEqual(["0", "1", "2", "3", "4", "5", "6"]);
            expect(innerSnap.sliceAngles).toEqual([
                72.58819, 63.675994, 56.71486, 51.126842, 46.541886, 64.132383, 5.219845
            ]);

            // 3. createOuterWheel
            capturedWheelnavInstances = [];
            TemperamentUI.createOuterWheel(tw, ratios, 7);
            const outerSnap = getWheelSnapshot(
                capturedWheelnavInstances[capturedWheelnavInstances.length - 1],
                7
            );
            expect(outerSnap.navAngle).toBeCloseTo(306.29409501053703, 6);
            expect(outerSnap.initWheelArgs).toEqual(["|", "|", "|", "|", "|", "|", "|"]);
            expect(outerSnap.sliceAngles.slice(0, 6)).toEqual([
                72.58819, 63.675994, 56.71486, 51.126842, 46.541886, 64.132383
            ]);
        });

        test("Case 4: Supplied pitchNumber different (tw=12, supplied=7) pins proportional widths", () => {
            const ratios = [1.0, 1.15, 1.3, 1.45, 1.6, 1.75, 1.98];
            const tw = { pitchNumber: 12, ratios, powerBase: 2 };

            // 1. createMainWheel pins proportional widths
            capturedWheelnavInstances = [];
            TemperamentUI.createMainWheel(tw, ratios, 7);
            const mainSnap = getWheelSnapshot(
                capturedWheelnavInstances[capturedWheelnavInstances.length - 1],
                7
            );
            expect(mainSnap.menuRadius).toBeCloseTo(22.439947525641376, 6);
            expect(mainSnap.sliceAngles).toEqual([
                72.58819, 63.675994, 56.71486, 51.126842, 46.541886, 64.132383, 5.219845
            ]);

            // 2. createOuterWheel pins proportional widths
            capturedWheelnavInstances = [];
            TemperamentUI.createOuterWheel(tw, ratios, 7);
            const outerSnap = getWheelSnapshot(
                capturedWheelnavInstances[capturedWheelnavInstances.length - 1],
                7
            );
            expect(outerSnap.navAngle).toBeCloseTo(306.29409501053703, 6);
            expect(outerSnap.sliceAngles.slice(0, 6)).toEqual([
                72.58819, 63.675994, 56.71486, 51.126842, 46.541886, 64.132383
            ]);

            // 3. createInnerWheel:
            // Master computed buggy menuRadius = 24.371143009666273:
            //   - Missed wrap-around gap < 11 deg because loop index condition checked i === tw.pitchNumber - 1 (11) instead of supplied pitchNumber - 1 (6)
            //   - When clamped, used tw.pitchNumber instead of supplied pitchNumber
            //   - Fell back to (2 * Math.PI * 128) / 33 = 24.371143009666273
            // Refactored correctly computes menuRadius = 19.148755221880645:
            //   - Detects wrap-around gap 5.22 deg < 11 deg using supplied pitchNumber 7
            //   - Computes (2 * Math.PI * 128) / 7 / 6 = 19.148755221880645
            capturedWheelnavInstances = [];
            TemperamentUI.createInnerWheel(tw, ratios, 7);
            const innerSnap = getWheelSnapshot(
                capturedWheelnavInstances[capturedWheelnavInstances.length - 1],
                7
            );

            // Angles, labels, and navAngle stay aligned with the other rings:
            expect(innerSnap.navAngle).toBeCloseTo(306.29409501053703, 6);
            expect(innerSnap.initWheelArgs).toEqual(["0", "1", "2", "3", "4", "5", "6"]);
            expect(innerSnap.sliceAngles).toEqual([
                72.58819, 63.675994, 56.71486, 51.126842, 46.541886, 64.132383, 5.219845
            ]);

            // Intended fix assertion:
            const expectedFixedMenuRadius = (2 * Math.PI * 128) / 7 / 6;
            expect(innerSnap.menuRadius).toBeCloseTo(expectedFixedMenuRadius, 6);
            expect(innerSnap.menuRadius).not.toBeCloseTo(24.371143009666273, 4);
        });
    });
});
