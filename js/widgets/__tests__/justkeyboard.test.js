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

/* global describe, test, expect, beforeEach, afterEach, jest */

const JustKeyboardWidget = require("../justkeyboard");

describe("JustKeyboardWidget", () => {
    let activity;
    let body;
    let widgetWindow;
    let synth;

    beforeEach(() => {
        jest.useFakeTimers();
        global._ = s => s;
        global.announceToScreenReader = jest.fn();
        global.DEFAULTVOICE = "electronic synth";
        global.PREVIEWVOLUME = 80;
        global.Singer = { masterVolume: [50] };
        global.last = arr => arr[arr.length - 1];

        body = document.createElement("div");
        widgetWindow = {
            clear: jest.fn(),
            show: jest.fn(),
            destroy: jest.fn(),
            sendToCenter: jest.fn(),
            onclose: null,
            getWidgetBody: jest.fn(() => body)
        };
        window.widgetWindows = {
            windowFor: jest.fn(() => widgetWindow)
        };

        synth = {
            _instrumentEpoch: 1,
            setMasterVolume: jest.fn(),
            createDefaultSynth: jest.fn(),
            loadSynth: jest.fn().mockResolvedValue(true),
            startSound: jest.fn(),
            stopSound: jest.fn(),
            trigger: jest.fn(),
            stop: jest.fn()
        };

        activity = {
            logo: { synth },
            blocks: { loadNewBlocks: jest.fn() },
            turtles: { ithTurtle: jest.fn(() => ({ singer: { keySignature: ["C", "major"] } })) },
            palettes: { dict: {} },
            refreshCanvas: jest.fn(),
            hideMsgs: jest.fn(),
            textMsg: jest.fn(),
            errorMsg: jest.fn()
        };
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    test("opens in calm Starter (3x3) mode by default and expands to Full Lattice (7x5)", () => {
        const widget = new JustKeyboardWidget(activity);

        expect(window.widgetWindows.windowFor).toHaveBeenCalledWith(
            expect.any(JustKeyboardWidget),
            "just keyboard",
            "just keyboard",
            true
        );

        const root = body.querySelector("#justLatticeContainer");
        expect(root.classList.contains("just-lattice-simple")).toBe(true);

        const grid = body.querySelector("#justLatticeGrid");
        expect(grid.getAttribute("role")).toBe("grid");

        let cells = body.querySelectorAll(".just-lattice-cell");
        expect(cells).toHaveLength(9);

        const focusable = Array.from(cells).filter(el => el.getAttribute("tabindex") === "0");
        expect(focusable).toHaveLength(1);
        expect(focusable[0].dataset.cellKey).toBe("0,0,0");

        const rootCell = body.querySelector(".just-lattice-cell-root");
        expect(rootCell).not.toBeNull();
        expect(rootCell.textContent).toContain("1/1");

        body.querySelector("#justLatticeModeFullBtn").click();
        expect(widget.advancedMode).toBe(true);
        expect(root.classList.contains("just-lattice-simple")).toBe(false);
        cells = body.querySelectorAll(".just-lattice-cell");
        expect(cells).toHaveLength(35);

        body.querySelector("#justLatticeModeStarterBtn").click();
        expect(widget.advancedMode).toBe(false);
        expect(body.querySelectorAll(".just-lattice-cell")).toHaveLength(9);

        body.querySelector("#justLatticeQuickTriadBtn").click();
        expect(widget.activePreset).toBe("major-triad");
    });

    test("supports 2D arrow-key spatial navigation and leaves boundary arrows unhandled", () => {
        const widget = new JustKeyboardWidget(activity, { advancedMode: true });
        const startCell = body.querySelector('.just-lattice-cell[data-cell-key="0,0,0"]');
        const focusSpy = jest.fn();
        body.querySelectorAll(".just-lattice-cell").forEach(btn => {
            btn.focus = focusSpy;
        });

        const rightEvt = new KeyboardEvent("keydown", {
            key: "ArrowRight",
            bubbles: true,
            cancelable: true
        });
        startCell.dispatchEvent(rightEvt);
        expect(rightEvt.defaultPrevented).toBe(true);
        expect(widget.focusedCol).toBe(4);
        expect(focusSpy).toHaveBeenCalled();

        // Top-left cell ArrowLeft hits boundary and must NOT call preventDefault()
        widget._moveFocusTo(0, 0, false);
        const topLeft = body.querySelector('.just-lattice-cell[data-row="0"][data-col="0"]');
        const edgeEvt = new KeyboardEvent("keydown", {
            key: "ArrowLeft",
            bubbles: true,
            cancelable: true
        });
        topLeft.dispatchEvent(edgeEvt);
        expect(edgeEvt.defaultPrevented).toBe(false);
    });

    test("sustains notes in Chord Hold (Latch) mode and updates live combined harmonic ratio", async () => {
        new JustKeyboardWidget(activity);
        const latchBtn = body.querySelector("#justLatticeLatchBtn");
        latchBtn.click();
        expect(latchBtn.getAttribute("aria-pressed")).toBe("true");

        const rootCell = body.querySelector('.just-lattice-cell[data-cell-key="0,0,0"]');
        const thirdCell = body.querySelector('.just-lattice-cell[data-cell-key="0,1,0"]');
        const fifthCell = body.querySelector('.just-lattice-cell[data-cell-key="1,0,0"]');

        rootCell.dispatchEvent(new Event("pointerdown"));
        await Promise.resolve();
        await Promise.resolve();
        thirdCell.dispatchEvent(new Event("pointerdown"));
        await Promise.resolve();
        await Promise.resolve();
        fifthCell.dispatchEvent(new Event("pointerdown"));
        await Promise.resolve();
        await Promise.resolve();

        expect(body.querySelector("#justLatticeInspector").textContent).toContain("4 : 5 : 6");

        // Silence button releases all active notes
        body.querySelector("#justLatticeSilenceBtn").click();
        expect(synth.stopSound).toHaveBeenCalledTimes(3);
    });

    test("switches root, base Hz, octave, 7-limit layer, and harmony presets", async () => {
        const widget = new JustKeyboardWidget(activity, { advancedMode: true });

        const rootSelect = body.querySelector("#justLatticeRootSelect");
        rootSelect.value = "A";
        rootSelect.dispatchEvent(new Event("change"));
        expect(widget.baseFreq).toBeCloseTo(440, 2);

        body.querySelector("#justLatticeOctaveUpBtn").click();
        expect(widget.octaveShift).toBe(1);
        expect(body.querySelector("#justLatticeOctaveLabel").textContent).toBe("Oct 5");

        const presetSelect = body.querySelector("#justLatticePresetSelect");
        presetSelect.value = "harmonic-seventh";
        presetSelect.dispatchEvent(new Event("change"));
        for (let i = 0; i < 6; i++) {
            await Promise.resolve();
        }
        expect(widget.septimalC).toBe(1);
        expect(synth.trigger).toHaveBeenCalledTimes(4);
    });

    test("records notes, exports rational hertz stack, and cleans up on Escape/close", async () => {
        const flushMicrotasks = async () => {
            for (let i = 0; i < 6; i++) {
                await Promise.resolve();
            }
        };

        const widget = new JustKeyboardWidget(activity, { advancedMode: true });
        body.querySelector("#justLatticeRecordBtn").click();

        const thirdCell = body.querySelector('.just-lattice-cell[data-cell-key="0,1,0"]');
        thirdCell.dispatchEvent(new Event("pointerdown"));
        await flushMicrotasks();

        expect(widget.recordedSteps).toHaveLength(1);
        expect(synth.startSound).toHaveBeenCalledTimes(1);

        // Escape releases currently held note but leaves the shared transport alone
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        expect(synth.stopSound).toHaveBeenCalledTimes(1);
        expect(synth.stop).not.toHaveBeenCalled();

        body.querySelector("#justLatticeSaveBtn").click();
        expect(activity.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);

        // Hold another note and close window to verify close releases voices and destroys window
        thirdCell.dispatchEvent(new Event("pointerdown"));
        await flushMicrotasks();
        widgetWindow.onclose();
        expect(synth.stopSound).toHaveBeenCalledTimes(2);
        expect(synth.stop).not.toHaveBeenCalled();
        expect(widgetWindow.destroy).toHaveBeenCalled();
    });

    test("labels a lattice started from a hertz value with the nearest root", () => {
        activity.logo._pendingJustBaseFreq = 440;
        const widget = new JustKeyboardWidget(activity, { advancedMode: true });
        expect(widget.baseFreq).toBe(440);
        expect(widget.rootName).toBe("A");
    });

    test("reads string singer.keySignature and releases held notes on cell blur / preset switch", async () => {
        const flushMicrotasks = async () => {
            for (let i = 0; i < 6; i++) {
                await Promise.resolve();
            }
        };
        activity.turtles.ithTurtle = jest.fn(() => ({
            singer: { keySignature: "G major" }
        }));

        const widget = new JustKeyboardWidget(activity, { advancedMode: true });
        expect(widget.rootName).toBe("G");
        expect(widget.baseFreq).toBeCloseTo(391.9954, 2);

        // Moving focus away (blur) releases non-latched notes so focus changes don't stick notes
        const cell = body.querySelector('.just-lattice-cell[data-cell-key="0,0,0"]');
        cell.dispatchEvent(new Event("pointerdown"));
        await flushMicrotasks();
        cell.dispatchEvent(new Event("blur"));
        expect(synth.stopSound).toHaveBeenCalledTimes(1);

        // Selecting Wolf vs Pure in G major shows G-relative note spellings in inspector even after latching
        body.querySelector("#justLatticeLatchBtn").click();
        cell.dispatchEvent(new Event("pointerdown"));
        await flushMicrotasks();
        body.querySelector('.just-lattice-cell[data-cell-key="0,1,0"]').dispatchEvent(
            new Event("pointerdown")
        );
        await flushMicrotasks();

        const presetSelect = body.querySelector("#justLatticePresetSelect");
        presetSelect.value = "wolf-vs-pure";
        presetSelect.dispatchEvent(new Event("change"));
        await flushMicrotasks();

        expect(body.querySelector("#justLatticeInspector").textContent).toContain("A→E- vs A-→E-");
        expect(widget.heldCells.size).toBe(0);

        body.querySelector("#justLatticeClearBtn").click();
        expect(widget.lastInspectedCell).toBeNull();
    });

    test("handles window/visibility/Escape listeners, root overrides, and syncFromTurtle", async () => {
        activity.logo._pendingJustBaseFreq = 440;
        activity.logo._pendingJustRoot = "F#";
        const widget = new JustKeyboardWidget(activity, { advancedMode: true });
        activity.logo.justKeyboard = widget;
        expect(widget.rootName).toBe("F#");
        expect(widget.baseFreq).toBe(440);

        const flushMicrotasks = async () => {
            for (let i = 0; i < 6; i++) {
                await Promise.resolve();
            }
        };

        // Blur and visibilitychange release unlatched voices
        const cell = body.querySelector('.just-lattice-cell[data-cell-key="0,0,0"]');
        cell.dispatchEvent(new Event("pointerdown"));
        await flushMicrotasks();
        window.dispatchEvent(new Event("blur"));
        expect(synth.stopSound).toHaveBeenCalledTimes(1);

        cell.dispatchEvent(new Event("pointerdown"));
        await flushMicrotasks();
        const origHiddenDesc = Object.getOwnPropertyDescriptor(document, "hidden");
        Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
        try {
            document.dispatchEvent(new Event("visibilitychange"));
            expect(synth.stopSound).toHaveBeenCalledTimes(2);
        } finally {
            if (origHiddenDesc) {
                Object.defineProperty(document, "hidden", origHiddenDesc);
            } else {
                delete document.hidden;
            }
        }

        // syncFromTurtle switches to pending root+octave and _syncControlsFromState adds unknown root options
        delete activity.logo._pendingJustBaseFreq;
        activity.logo._pendingJustRoot = "Gb";
        activity.logo._pendingJustOctave = 5;
        widget.syncFromTurtle(3);
        expect(widget.turtleIndex).toBe(3);
        expect(widget.rootName).toBe("Gb");
        expect(widget.octaveShift).toBe(1);
        expect(body.querySelector("#justLatticeRootSelect").value).toBe("Gb");
        widget.rootName = "F##";
        widget._syncControlsFromState();
        expect(body.querySelector("#justLatticeRootSelect").value).toBe("F##");

        // Escape stops sequence playback if active
        widget.audio.isPlaying = true;
        const stopSeqSpy = jest.spyOn(widget.audio, "stopSequence");
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
        expect(stopSeqSpy).toHaveBeenCalledTimes(1);

        // Save timer cleanup on window close resets logo.justKeyboard
        widget.recordedSteps = [
            { notes: [{ num: 1, den: 1, octaveShift: 0 }], durationDenominator: 4 }
        ];
        widget.saveToBlocks();
        widgetWindow.onclose();
        expect(activity.logo.justKeyboard).toBeNull();
    });

    test("covers startingPitch fallback, toolbar controls, latch toggling, playback, save fallbacks, and keyboard nav", async () => {
        const flushMicrotasks = async () => {
            for (let i = 0; i < 6; i++) {
                await Promise.resolve();
            }
        };
        activity.turtles.ithTurtle = jest.fn(() => null);
        activity.logo.synth.startingPitch = 440;
        const widget = new JustKeyboardWidget(activity, { advancedMode: true });
        expect(widget.baseFreq).toBe(440);

        // Frequency input valid + invalid
        const freqInput = body.querySelector("#justLatticeBaseFreqInput");
        freqInput.value = "432";
        freqInput.dispatchEvent(new Event("change"));
        expect(widget.baseFreq).toBe(432);
        freqInput.value = "not-a-number";
        freqInput.dispatchEvent(new Event("change"));
        expect(freqInput.value).toBe("432.00");

        // Octave buttons + Harmonic limit select
        body.querySelector("#justLatticeOctaveUpBtn").click();
        expect(widget.octaveShift).toBe(1);
        body.querySelector("#justLatticeOctaveDownBtn").click();
        expect(widget.octaveShift).toBe(0);

        const limitSelect = body.querySelector("#justLatticeLimitSelect");
        limitSelect.value = "1";
        limitSelect.dispatchEvent(new Event("change"));
        expect(widget.septimalC).toBe(1);

        // Pan controls
        body.querySelector("#justLatticePanLeftBtn").click();
        body.querySelector("#justLatticePanDownBtn").click();
        body.querySelector("#justLatticePanUpBtn").click();
        body.querySelector("#justLatticePanRightBtn").click();
        body.querySelector("#justLatticePanCenterBtn").click();
        expect(widget.centerA).toBe(0);
        expect(widget.centerB).toBe(0);

        // Empty/unknown presets
        widget.applyPreset("");
        widget.applyPreset("does-not-exist");

        // Empty recording play warns user
        const playBtn = body.querySelector("#justLatticePlayBtn");
        playBtn.click();
        expect(activity.errorMsg).toHaveBeenCalled();

        // Latch toggle on then off while recording
        body.querySelector("#justLatticeLatchBtn").click();
        body.querySelector("#justLatticeRecordBtn").click();
        const originCell = body.querySelector('.just-lattice-cell[data-cell-key="0,0,1"]');
        originCell.dispatchEvent(new Event("pointerdown"));
        await flushMicrotasks();
        expect(widget.heldCells.size).toBe(1);
        // Save fallback from heldCells while recordedSteps is empty
        widget.recordedSteps = [];
        expect(widget.saveToBlocks()).toBe(true);
        jest.advanceTimersByTime(1000);

        originCell.dispatchEvent(new Event("pointerdown"));
        expect(widget.heldCells.size).toBe(0);

        // Save fallback from activePreset
        widget.recordedSteps = [];
        widget.applyPreset("major-triad");
        expect(widget.saveToBlocks()).toBe(true);
        jest.advanceTimersByTime(1000);

        // Play recorded sequence through onStep -> stop early -> full onDone (with synth.trigger verified)
        body.querySelector("#justLatticeLatchBtn").click();
        const seqCell = widget.MathEngine.computeCell(0, 0, 1, { baseFreq: 432 });
        widget.recordedSteps = [
            {
                notes: [seqCell],
                freqs: [seqCell.freqHz],
                beats: 1,
                durationDenominator: 4
            }
        ];
        playBtn.click();
        expect(widget.audio.isPlaying).toBe(true);
        playBtn.click();
        expect(widget.audio.isPlaying).toBe(false);
        synth.trigger.mockClear();
        playBtn.click();
        jest.advanceTimersByTime(0);
        await flushMicrotasks();
        expect(synth.trigger).toHaveBeenCalledWith(
            0,
            seqCell.freqHz,
            expect.any(Number),
            "electronic synth",
            null,
            null,
            false,
            0
        );
        jest.advanceTimersByTime(1000);
        expect(widget.audio.isPlaying).toBe(false);

        // 2D keyboard navigation + Space/Enter + keyup + pointerup + scrollIntoView
        const centerBtn = body.querySelector('.just-lattice-cell[data-row="2"][data-col="3"]');
        body.querySelectorAll(".just-lattice-cell").forEach(btn => {
            btn.scrollIntoView = jest.fn();
        });
        centerBtn.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
        expect(widget.focusedRow).toBe(1);
        const movedCell = body.querySelector('.just-lattice-cell[data-row="1"][data-col="3"]');
        expect(movedCell.scrollIntoView).toHaveBeenCalled();
        movedCell.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
        expect(widget.focusedRow).toBe(2);

        const startsBeforeSpace = synth.startSound.mock.calls.length;
        const stopsBeforeSpace = synth.stopSound.mock.calls.length;
        centerBtn.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
        await flushMicrotasks();
        expect(synth.startSound).toHaveBeenCalledTimes(startsBeforeSpace + 1);
        expect(centerBtn.classList.contains("just-lattice-cell-active")).toBe(true);

        centerBtn.dispatchEvent(new KeyboardEvent("keyup", { key: " ", bubbles: true }));
        expect(synth.stopSound).toHaveBeenCalledTimes(stopsBeforeSpace + 1);
        expect(centerBtn.classList.contains("just-lattice-cell-active")).toBe(false);

        const rowBeforeUnrelated = widget.focusedRow;
        const colBeforeUnrelated = widget.focusedCol;
        centerBtn.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
        centerBtn.dispatchEvent(
            new KeyboardEvent("keydown", { key: "ArrowLeft", altKey: true, bubbles: true })
        );
        expect(widget.focusedRow).toBe(rowBeforeUnrelated);
        expect(widget.focusedCol).toBe(colBeforeUnrelated);
        expect(synth.startSound).toHaveBeenCalledTimes(startsBeforeSpace + 1);
        centerBtn.dispatchEvent(new Event("pointerup"));
    });

    test("moves 4:5:6 triad across the lattice by clicking tiles or shift arrows and exports moved triad", async () => {
        const flushMicrotasks = async () => {
            for (let i = 0; i < 6; i++) {
                await Promise.resolve();
            }
        };
        const widget = new JustKeyboardWidget(activity);

        const triadBtn = body.querySelector("#justLatticeQuickTriadBtn");
        triadBtn.click();
        await flushMicrotasks();

        expect(widget.triadMode).toBe(true);
        expect(triadBtn.getAttribute("aria-pressed")).toBe("true");
        expect(
            body.querySelector("#justLatticeContainer").classList.contains("just-lattice-triad-on")
        ).toBe(true);

        // Clicking 3/2 (1,0,0) in Triad mode moves the 4:5:6 triad onto G and auto-centers in 3x3
        body.querySelector('.just-lattice-cell[data-cell-key="1,0,0"]').dispatchEvent(
            new Event("pointerdown")
        );
        await flushMicrotasks();

        expect(widget.triadAnchor).toEqual({ a: 1, b: 0, c: 0 });
        expect(widget.centerA).toBe(1);
        expect(
            body.querySelector('.just-lattice-cell-preset[data-cell-key="1,0,0"]')
        ).not.toBeNull();
        expect(
            body.querySelector('.just-lattice-cell-preset[data-cell-key="1,1,0"]')
        ).not.toBeNull();
        expect(
            body.querySelector('.just-lattice-cell-preset[data-cell-key="2,0,0"]')
        ).not.toBeNull();

        // Arrow buttons shift the triad along major thirds / fifths
        body.querySelector("#justLatticeTriadUpBtn").click();
        await flushMicrotasks();
        expect(widget.triadAnchor).toEqual({ a: 1, b: 1, c: 0 });
        expect(widget.saveToBlocks()).toBe(true);
        expect(activity.blocks.loadNewBlocks).toHaveBeenCalled();

        // Toggling Triad button again returns to single-note mode
        triadBtn.click();
        expect(widget.triadMode).toBe(false);
        expect(triadBtn.getAttribute("aria-pressed")).toBe("false");
    });
});
