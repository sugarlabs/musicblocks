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

const HarmonicExplorerWidget = require("../harmonicexplorer");

function createMockAudioController() {
    return {
        playPartial: jest.fn(() => Promise.resolve({ started: true, voiceCount: 1 })),
        playSeries: jest.fn(() => Promise.resolve({ started: true, voiceCount: 8 })),
        playArpeggio: jest.fn(() => Promise.resolve({ started: true, stepCount: 8 })),
        stop: jest.fn(),
        dispose: jest.fn()
    };
}

describe("HarmonicExplorerWidget (Phase 1.4)", () => {
    test("renders calm Starter-first 8-partial ladder with hidden Advanced panel", () => {
        const container = document.createElement("div");
        const audioCtrl = createMockAudioController();
        const widget = HarmonicExplorerWidget.createWidget(container, {
            audioController: audioCtrl
        });

        const rows = container.querySelectorAll(".harmonic-explorer__row");
        expect(rows).toHaveLength(8);
        expect(container.querySelector(".harmonic-explorer__advanced").hidden).toBe(true);

        // No raw HTML injection — textContent used everywhere
        expect(rows[2].querySelector(".harmonic-explorer__partial").textContent).toContain("3:2");
        expect(widget.getDissonancePartials().freqs).toHaveLength(8);

        widget.destroy();
    });

    test("wires Play, Sweep, Stop, Mute/Solo, and partial audition cleanly", () => {
        const container = document.createElement("div");
        const audioCtrl = createMockAudioController();
        const widget = HarmonicExplorerWidget.createWidget(container, {
            audioController: audioCtrl
        });

        const buttons = container.querySelectorAll(".harmonic-explorer__toolbar button");
        buttons[0].click(); // Play
        expect(audioCtrl.playSeries).toHaveBeenCalledTimes(1);

        buttons[1].click(); // Sweep
        expect(audioCtrl.playArpeggio).toHaveBeenCalledTimes(1);

        buttons[2].click(); // Stop
        expect(audioCtrl.stop).toHaveBeenCalledTimes(1);

        // Partial click
        container.querySelectorAll(".harmonic-explorer__partial")[0].click();
        expect(audioCtrl.playPartial).toHaveBeenCalledWith(261.63, { amplitude: 1 });

        // Mute toggle
        const firstRowToggles = container
            .querySelectorAll(".harmonic-explorer__row")[0]
            .querySelectorAll(".harmonic-explorer__toggle");
        firstRowToggles[0].click();
        expect(widget.getState().mutedIndices).toEqual([1]);

        // Solo toggle
        const secondRowToggles = container
            .querySelectorAll(".harmonic-explorer__row")[1]
            .querySelectorAll(".harmonic-explorer__toggle");
        secondRowToggles[1].click();
        expect(widget.getState().soloIndex).toBe(2);

        widget.destroy();
        expect(audioCtrl.dispose).toHaveBeenCalledTimes(1);
        expect(container.querySelector(".harmonic-explorer")).toBeNull();
        // Idempotent destroy
        widget.destroy();
        expect(audioCtrl.dispose).toHaveBeenCalledTimes(1);
    });

    test("switches to stretched-piano preset and saves exact frequencies stack", () => {
        const container = document.createElement("div");
        const onSaveStack = jest.fn();
        const widget = HarmonicExplorerWidget.createWidget(container, {
            audioController: createMockAudioController(),
            onSaveStack
        });

        const toolbarBtns = container.querySelectorAll(".harmonic-explorer__toolbar button");
        toolbarBtns[4].click(); // Advanced toggle
        expect(container.querySelector(".harmonic-explorer__advanced").hidden).toBe(false);

        const presetSelect = container.querySelector(".harmonic-explorer__select");
        presetSelect.value = "stretched-piano";
        presetSelect.dispatchEvent(new Event("change"));

        expect(widget.getState().preset).toBe("stretched-piano");
        expect(widget.getState().beta).toBe(1.005);
        // Stretched ratio must NOT display fabricated fraction "3:2"
        const thirdLabel = container.querySelectorAll(".harmonic-explorer__partial")[2].textContent;
        expect(thirdLabel).not.toContain("3:2");
        expect(thirdLabel).toContain("×");

        toolbarBtns[3].click(); // Save as Stack
        expect(onSaveStack).toHaveBeenCalledTimes(1);
        const [blocks, meta] = onSaveStack.mock.calls[0];
        expect(meta.exportSpec.mode).toBe("frequencies");
        expect(meta.roundTrip.ok).toBe(true);
        expect(blocks[0][1]).toBe("start");
        expect(blocks[0][4]).toHaveLength(3);

        widget.destroy();
    });

    test("validates container and recovers cleanly from out-of-range inputs", () => {
        expect(() => HarmonicExplorerWidget.createWidget(null)).toThrow(TypeError);

        const container = document.createElement("div");
        const widget = HarmonicExplorerWidget.createWidget(container, {
            audioController: createMockAudioController()
        });
        const inputs = container.querySelectorAll(".harmonic-explorer__input");
        inputs[0].value = "999";
        inputs[0].dispatchEvent(new Event("change"));
        expect(widget.getState().count).toBe(8);
        expect(container.querySelector(".harmonic-explorer__status").textContent).toBe(
            "Partial count out of range"
        );

        inputs[1].value = "9.9";
        inputs[1].dispatchEvent(new Event("change"));
        expect(widget.getState().beta).toBe(1);
        expect(container.querySelector(".harmonic-explorer__status").textContent).toBe(
            "Stretch factor out of range"
        );

        // Fixed ratio presets disable the partial count input
        const presetSelect = container.querySelector(".harmonic-explorer__select");
        presetSelect.value = "bell";
        presetSelect.dispatchEvent(new Event("change"));
        expect(inputs[0].disabled).toBe(true);

        presetSelect.value = "harmonic";
        presetSelect.dispatchEvent(new Event("change"));
        expect(inputs[0].disabled).toBe(false);

        widget.destroy();
    });

    test("does not invoke onSaveStack when no audible partials exist and cleans up window wrapper", () => {
        const container = document.createElement("div");
        const onSaveStack = jest.fn();
        const widget = HarmonicExplorerWidget.createWidget(container, {
            f0: 30000,
            audioController: createMockAudioController(),
            onSaveStack
        });

        const saveBtn = container.querySelectorAll(".harmonic-explorer__toolbar button")[3];
        saveBtn.click();
        expect(onSaveStack).not.toHaveBeenCalled();
        expect(container.querySelector(".harmonic-explorer__status").textContent).toBe(
            "No audible partials to export"
        );
        widget.destroy();

        const winObj = {
            content: document.createElement("div"),
            clear: jest.fn(),
            show: jest.fn(),
            destroy: jest.fn(),
            onclose: null
        };
        const origWidgetWindows = window.widgetWindows;
        window.widgetWindows = { windowFor: jest.fn(() => winObj) };
        try {
            const mockActivity = {
                logo: { synth: { inTemperament: "equal" }, insideHarmonicExplorer: true },
                blocks: { loadNewBlocks: jest.fn() }
            };
            const win = new HarmonicExplorerWidget.HarmonicExplorerWindow(mockActivity, {
                turtle: 0
            });
            mockActivity.logo.harmonicExplorerWidget = win;
            expect(winObj.show).toHaveBeenCalledTimes(1);
            winObj.onclose();
            expect(winObj.destroy).toHaveBeenCalledTimes(1);
            expect(mockActivity.logo.harmonicExplorerWidget).toBeNull();
            expect(mockActivity.logo.insideHarmonicExplorer).toBe(false);
        } finally {
            window.widgetWindows = origWidgetWindows;
        }
    });
});
