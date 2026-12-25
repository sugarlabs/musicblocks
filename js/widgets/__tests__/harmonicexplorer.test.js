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
        // inputs[0] = Fundamental (Hz), inputs[1] = Partials, inputs[2] = Stretch β
        inputs[0].value = "99999";
        inputs[0].dispatchEvent(new Event("change"));
        expect(widget.getState().f0).toBe(261.63);
        expect(container.querySelector(".harmonic-explorer__status").textContent).toBe(
            "Fundamental must be between 20 and 4000 Hz"
        );
        inputs[0].value = "440";
        inputs[0].dispatchEvent(new Event("change"));
        expect(widget.getState().f0).toBe(440);

        inputs[1].value = "999";
        inputs[1].dispatchEvent(new Event("change"));
        expect(widget.getState().count).toBe(8);
        expect(container.querySelector(".harmonic-explorer__status").textContent).toBe(
            "Partial count out of range"
        );

        inputs[2].value = "9.9";
        inputs[2].dispatchEvent(new Event("change"));
        expect(widget.getState().beta).toBe(1);
        expect(container.querySelector(".harmonic-explorer__status").textContent).toBe(
            "Stretch factor out of range"
        );

        // Fixed ratio presets disable the partial count input
        const presetSelect = container.querySelector(".harmonic-explorer__select");
        presetSelect.value = "bell";
        presetSelect.dispatchEvent(new Event("change"));
        expect(inputs[1].disabled).toBe(true);

        presetSelect.value = "harmonic";
        presetSelect.dispatchEvent(new Event("change"));
        expect(inputs[1].disabled).toBe(false);

        widget.destroy();
    });

    test("does not invoke onSaveStack when no audible partials exist, handles save errors, and uses getWidgetBody()", () => {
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

        const throwContainer = document.createElement("div");
        const throwWidget = HarmonicExplorerWidget.createWidget(throwContainer, {
            audioController: createMockAudioController(),
            onSaveStack: () => {
                throw new Error("canvas load failed");
            }
        });
        throwContainer.querySelectorAll(".harmonic-explorer__toolbar button")[3].click();
        expect(throwContainer.querySelector(".harmonic-explorer__status").textContent).toBe(
            "Could not save stack"
        );
        throwWidget.destroy();

        const bodyEl = document.createElement("div");
        const winObj = {
            getWidgetBody: jest.fn(() => bodyEl),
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
            expect(winObj.getWidgetBody).toHaveBeenCalledTimes(1);
            expect(bodyEl.querySelector(".harmonic-explorer")).not.toBeNull();
            expect(winObj.show).toHaveBeenCalledTimes(1);
            win.syncFromLogo();
            winObj.onclose();
            expect(winObj.destroy).toHaveBeenCalledTimes(1);
            expect(mockActivity.logo.harmonicExplorerWidget).toBeNull();
            expect(mockActivity.logo.insideHarmonicExplorer).toBe(false);
        } finally {
            window.widgetWindows = origWidgetWindows;
        }
    });

    test("displays active temperament label and exports only active solo/unmuted partials", () => {
        const container = document.createElement("div");
        const onSaveStack = jest.fn();
        const widget = HarmonicExplorerWidget.createWidget(container, {
            f0: 220,
            count: 4,
            temperament: 19,
            audioController: createMockAudioController(),
            onSaveStack
        });

        expect(container.querySelector(".harmonic-explorer__temperament").textContent).toBe(
            "Cents vs: 19-EDO"
        );
        widget.setTemperament(12, "equal");
        expect(container.querySelector(".harmonic-explorer__temperament").textContent).toBe(
            "Cents vs: equal"
        );

        container
            .querySelectorAll(".harmonic-explorer__row")[0]
            .querySelectorAll("button")[1]
            .click(); // Mute #1
        const saveBtn = container.querySelectorAll(".harmonic-explorer__toolbar button")[3];
        saveBtn.click();
        expect(onSaveStack).toHaveBeenCalledTimes(1);
        expect(
            HarmonicExplorerSave.extractFrequenciesFromStack(onSaveStack.mock.calls[0][0])
        ).toEqual([440, 660, 880]);

        // Re-query after render() rebuilt row nodes, then Solo #3
        container
            .querySelectorAll(".harmonic-explorer__row")[2]
            .querySelectorAll("button")[2]
            .click();
        saveBtn.click();
        expect(onSaveStack).toHaveBeenCalledTimes(2);
        const savedFreqs = HarmonicExplorerSave.extractFrequenciesFromStack(
            onSaveStack.mock.calls[1][0]
        );
        expect(savedFreqs).toEqual([660]);
        widget.destroy();
    });

    test("resets stale soloIndex and mutedIndices when count shrinks, filters getDissonancePartials, and uses audio Nyquist", () => {
        const container = document.createElement("div");
        const onSaveStack = jest.fn();
        const audioCtrl = {
            ...createMockAudioController(),
            getNyquistHz: () => 24000
        };
        const widget = HarmonicExplorerWidget.createWidget(container, {
            f0: 2800,
            count: 8,
            showAdvanced: true,
            audioController: audioCtrl,
            onSaveStack
        });

        // At 48 kHz (24000 Hz Nyquist), 2800 * 8 = 22400 Hz stays audible in ladder & export
        const rows8 = container.querySelectorAll(".harmonic-explorer__row");
        expect(rows8[7].querySelector(".harmonic-explorer__partial").disabled).toBe(false);

        // Solo partial #8, then shrink count to 4 -> soloIndex must reset to null
        rows8[7].querySelectorAll("button")[2].click();
        expect(widget.getState().soloIndex).toBe(8);

        const countInput = container.querySelector('input[aria-label="Partials"]');
        countInput.value = "4";
        countInput.dispatchEvent(new Event("change"));
        expect(widget.getState().soloIndex).toBeNull();
        expect(container.querySelectorAll(".harmonic-explorer__row")).toHaveLength(4);

        const saveBtn = container.querySelectorAll(".harmonic-explorer__toolbar button")[3];
        saveBtn.click();
        expect(onSaveStack).toHaveBeenCalledTimes(1);
        expect(
            HarmonicExplorerSave.extractFrequenciesFromStack(onSaveStack.mock.calls[0][0])
        ).toEqual([2800, 5600, 8400, 11200]);

        // Mute #2 and Solo #3 -> getDissonancePartials honors active filter by default
        container
            .querySelectorAll(".harmonic-explorer__row")[1]
            .querySelectorAll("button")[1]
            .click();
        expect(widget.getDissonancePartials().freqs).toEqual([2800, 8400, 11200]);
        expect(widget.getDissonancePartials({ includeMuted: true }).freqs).toEqual([
            2800, 5600, 8400, 11200
        ]);

        container
            .querySelectorAll(".harmonic-explorer__row")[2]
            .querySelectorAll("button")[2]
            .click();
        expect(widget.getDissonancePartials().freqs).toEqual([8400]);

        widget.destroy();
    });

    test("refreshes series when Save as Stack or getDissonancePartials runs while resume is pending", async () => {
        const container = document.createElement("div");
        const onSaveStack = jest.fn();
        let activeNyquist = 22050;
        let resolveResume;
        const audioCtrl = {
            ...createMockAudioController(),
            getNyquistHz: () => activeNyquist,
            playSeries: jest.fn(() => {
                activeNyquist = 24000;
                return new Promise(resolve => {
                    resolveResume = resolve;
                });
            })
        };

        const widget = HarmonicExplorerWidget.createWidget(container, {
            f0: 2800,
            count: 8,
            audioController: audioCtrl,
            onSaveStack
        });

        // Before playback, default 22050 Hz ceiling marks 2800 * 8 = 22400 Hz inaudible
        expect(widget.getDissonancePartials().freqs).toHaveLength(7);

        const toolbarBtns = container.querySelectorAll(".harmonic-explorer__toolbar button");
        toolbarBtns[0].click(); // Play creates 48 kHz context; resume() still pending

        // Save as Stack before resume() resolves must refresh to 24000 Hz and export all 8
        toolbarBtns[3].click();
        expect(onSaveStack).toHaveBeenCalledTimes(1);
        expect(
            HarmonicExplorerSave.extractFrequenciesFromStack(onSaveStack.mock.calls[0][0])
        ).toHaveLength(8);
        expect(widget.getDissonancePartials().freqs).toHaveLength(8);
        expect(
            container.querySelectorAll(".harmonic-explorer__row")[7].querySelector("button")
                .disabled
        ).toBe(false);

        // Also cover getDissonancePartials refreshing on a Nyquist shift before Save
        activeNyquist = 22050;
        expect(widget.getDissonancePartials().freqs).toHaveLength(7);

        // And verify async resume completion refreshes via _syncNyquistAfterAudio
        activeNyquist = 24000;
        resolveResume({ started: true, voiceCount: 8 });
        await Promise.resolve();
        expect(
            container.querySelectorAll(".harmonic-explorer__row")[7].querySelector("button")
                .disabled
        ).toBe(false);

        widget.destroy();
    });
});
