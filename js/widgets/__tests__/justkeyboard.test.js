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

    test("initializes ARIA grid lattice, roving tabindex, and center 1/1 root cell", () => {
        new JustKeyboardWidget(activity);

        expect(window.widgetWindows.windowFor).toHaveBeenCalledWith(
            expect.any(JustKeyboardWidget),
            "just keyboard",
            "just keyboard",
            true
        );

        const grid = body.querySelector("#justLatticeGrid");
        expect(grid.getAttribute("role")).toBe("grid");

        const cells = body.querySelectorAll(".just-lattice-cell");
        expect(cells).toHaveLength(35);

        const focusable = Array.from(cells).filter(el => el.getAttribute("tabindex") === "0");
        expect(focusable).toHaveLength(1);
        expect(focusable[0].dataset.cellKey).toBe("0,0,0");

        const rootCell = body.querySelector(".just-lattice-cell-root");
        expect(rootCell).not.toBeNull();
        expect(rootCell.textContent).toContain("1/1");
    });

    test("supports 2D arrow-key spatial navigation and leaves boundary arrows unhandled", () => {
        const widget = new JustKeyboardWidget(activity);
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
        const widget = new JustKeyboardWidget(activity);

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

        const widget = new JustKeyboardWidget(activity);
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
        const widget = new JustKeyboardWidget(activity);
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

        const widget = new JustKeyboardWidget(activity);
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
});
