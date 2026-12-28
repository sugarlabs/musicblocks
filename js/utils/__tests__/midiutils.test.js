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

const MidiUtils = require("../midiutils");

const createPort = (id, type, state = "connected") => {
    const listeners = {};
    return {
        id,
        name: `Device ${id}`,
        type,
        state,
        send: jest.fn(),
        addEventListener: jest.fn((event, callback) => {
            if (!listeners[event]) listeners[event] = [];
            listeners[event].push(callback);
        }),
        removeEventListener: jest.fn((event, callback) => {
            if (!listeners[event]) return;
            listeners[event] = listeners[event].filter(entry => entry !== callback);
        }),
        emit(event, payload) {
            (listeners[event] || []).slice().forEach(callback => callback(payload));
        }
    };
};

const createAccess = () => {
    const listeners = {};
    return {
        inputs: new Map(),
        outputs: new Map(),
        addEventListener: jest.fn((event, callback) => {
            if (!listeners[event]) listeners[event] = [];
            listeners[event].push(callback);
        }),
        removeEventListener: jest.fn((event, callback) => {
            if (!listeners[event]) return;
            listeners[event] = listeners[event].filter(entry => entry !== callback);
        }),
        emitState(port) {
            (listeners.statechange || []).slice().forEach(callback => callback({ port }));
        }
    };
};

describe("MidiUtils", () => {
    let access;
    let activity;
    let midi;
    let indicator;
    let originalRequestMIDIAccess;

    beforeAll(() => {
        originalRequestMIDIAccess = Object.getOwnPropertyDescriptor(navigator, "requestMIDIAccess");
        global.getCurrentEDO = jest.fn(() => 12);
        global.generateNoteNames = jest.fn(() => [
            "C",
            "C♯",
            "D",
            "D♯",
            "E",
            "F",
            "F♯",
            "G",
            "G♯",
            "A",
            "A♯",
            "B"
        ]);
    });

    afterAll(() => {
        if (originalRequestMIDIAccess) {
            Object.defineProperty(navigator, "requestMIDIAccess", originalRequestMIDIAccess);
        } else {
            delete navigator.requestMIDIAccess;
        }
        delete global.getCurrentEDO;
        delete global.generateNoteNames;
    });

    beforeEach(() => {
        access = createAccess();
        navigator.requestMIDIAccess = jest.fn(() => Promise.resolve(access));
        indicator = null;
        activity = {
            stage: { dispatchEvent: jest.fn() },
            logo: { synth: { inTemperament: "equal" } },
            refreshCanvas: jest.fn()
        };
        midi = new MidiUtils(activity);
    });

    afterEach(() => {
        if (indicator && indicator.parentNode) indicator.parentNode.removeChild(indicator);
        jest.useRealTimers();
    });

    describe("parsing", () => {
        it("parses note-on messages with pitch, velocity, and channel", () => {
            const parsed = MidiUtils.parseMIDIMessage([0x90, 60, 100]);

            expect(parsed).toMatchObject({
                type: "noteon",
                messageType: "noteon",
                command: 0x90,
                status: 0x90,
                channel: 1,
                noteNumber: 60,
                note: "C4",
                pitch: "C4",
                noteName: "C",
                octave: 4,
                velocity: 100
            });
            expect(parsed.raw).toEqual([0x90, 60, 100]);
        });

        it("parses note-off, including velocity-zero note-on", () => {
            const noteOff = MidiUtils.parseMIDIMessage({ data: [0x82, 62, 64] });
            expect(noteOff).toMatchObject({
                type: "noteoff",
                channel: 3,
                noteNumber: 62,
                pitch: "D4",
                velocity: 64,
                releaseVelocity: 64
            });

            const zeroVelocity = MidiUtils.parseMIDIMessage([0x91, 69, 0]);
            expect(zeroVelocity).toMatchObject({
                type: "noteoff",
                channel: 2,
                noteNumber: 69,
                pitch: "A4",
                velocity: 0
            });
        });

        it("parses control change messages", () => {
            const parsed = MidiUtils.parseMIDIMessage([0xb5, 7, 127]);

            expect(parsed).toMatchObject({
                type: "cc",
                messageType: "cc",
                channel: 6,
                controller: 7,
                cc: 7,
                value: 127,
                ccValue: 127
            });
        });

        it("ignores unsupported or malformed messages", () => {
            expect(MidiUtils.parseMIDIMessage([0xc0, 1])).toBeNull();
            expect(MidiUtils.parseMIDIMessage([0xe0, 1, 2])).toBeNull();
            expect(MidiUtils.parseMIDIMessage(null)).toBeNull();
        });

        it("converts between pitch names and MIDI note numbers", () => {
            expect(MidiUtils.pitchToMIDINumber("C4")).toBe(60);
            expect(MidiUtils.pitchToMIDINumber("c#4")).toBe(61);
            expect(MidiUtils.pitchToMIDINumber("D♭4")).toBe(61);
            expect(MidiUtils.pitchToMIDINumber("sol4")).toBe(67);
            expect(MidiUtils.pitchToMIDINumber(72)).toBe(72);
            expect(MidiUtils.pitchToMIDINumber("not-a-note")).toBeNull();
            expect(MidiUtils.pitchToMIDINumber({})).toBeNull();
            expect(MidiUtils.noteNumberToPitch(60)).toBe("C4");
            expect(MidiUtils.noteNumberToPitch(61)).toBe("C♯4");
            expect(MidiUtils.noteNumberToPitch("bad")).toBe("C4");
            expect(midi.noteNumberToPitch(69)).toBe("A4");
            expect(midi.pitchToMIDINumber("A4")).toBe(69);
        });

        it("uses the instance temperament when parsing", () => {
            activity.logo.synth.inTemperament = "equal";
            expect(midi.parseMIDIMessage([0x90, 60, 90]).pitch).toBe("C4");
            expect(midi.parseMessage([0x90, 60, 90]).pitch).toBe("C4");
        });

        it("rejects short, non-finite, and non-data messages and clamps raw bytes", () => {
            expect(MidiUtils.parseMIDIMessage([0x90])).toBeNull();
            expect(MidiUtils.parseMIDIMessage({})).toBeNull();
            expect(MidiUtils.parseMIDIMessage(["x", 60, 100])).toBeNull();

            const clamped = MidiUtils.parseMIDIMessage([0x90, 999, 999]);
            expect(clamped).toMatchObject({
                type: "noteon",
                noteNumber: 127,
                note: "G9",
                octave: 9,
                velocity: 127
            });
        });

        it("covers accidental and solfege pitch conversions and fallback names", () => {
            expect(MidiUtils.pitchToMIDINumber("F♯4")).toBe(66);
            expect(MidiUtils.pitchToMIDINumber("Gb4")).toBe(66);
            expect(MidiUtils.pitchToMIDINumber("do#4")).toBe(61);
            expect(MidiUtils.pitchToMIDINumber("reb4")).toBe(61);
            expect(MidiUtils.pitchToMIDINumber(200)).toBe(127);
            expect(MidiUtils.pitchToMIDINumber(-5)).toBe(0);
            expect(MidiUtils.pitchToMIDINumber("")).toBeNull();
            expect(MidiUtils.pitchToMIDINumber(null)).toBeNull();

            const savedEDO = global.getCurrentEDO;
            const savedNames = global.generateNoteNames;
            try {
                global.getCurrentEDO = () => {
                    throw new Error("edo unavailable");
                };
                expect(MidiUtils.noteNumberToPitch(60)).toBe("C4");

                global.getCurrentEDO = () => 0;
                global.generateNoteNames = () => {
                    throw new Error("names unavailable");
                };
                expect(MidiUtils.noteNumberToPitch(61)).toBe("C♯4");

                global.getCurrentEDO = () => 12;
                global.generateNoteNames = () => [];
                expect(MidiUtils.noteNumberToPitch(62)).toBe("D4");

                global.generateNoteNames = () => ["X"];
                expect(MidiUtils.noteNumberToPitch(61)).toBe("X4");
            } finally {
                global.getCurrentEDO = savedEDO;
                global.generateNoteNames = savedNames;
            }
        });
    });

    describe("MIDI access and device lifecycle", () => {
        it("requests MIDI access and attaches connected ports", async () => {
            const input = createPort("in-1", "input");
            const output = createPort("out-1", "output");
            access.inputs.set(input.id, input);
            access.outputs.set(output.id, output);

            await expect(midi.requestAccess()).resolves.toBe(access);

            expect(navigator.requestMIDIAccess).toHaveBeenCalledWith();
            expect(midi.available).toBe(true);
            expect(midi.midiAccess).toBe(access);
            expect(access.addEventListener).toHaveBeenCalledWith(
                "statechange",
                midi._accessStateHandler
            );
            expect(input.addEventListener).toHaveBeenCalledWith(
                "midimessage",
                expect.any(Function)
            );
            expect(midi.activeInputs).toEqual([input]);
            expect(midi.activeOutputs).toEqual([output]);
            expect(midi.getInputs()).toEqual([input]);
            expect(midi.getOutputs()).toEqual([output]);
            expect(midi.getDevices()).toEqual([input, output]);
            expect(midi.activeDeviceListCurrent).toEqual([input, output]);
            expect(midi.activeDevices).toEqual({ inputs: [input], outputs: [output] });
        });

        it("handles connect and disconnect state events", async () => {
            await midi.requestAccess();
            const stateCallback = jest.fn();
            midi.addStateChangeListener(stateCallback);

            const input = createPort("in-2", "input");
            access.emitState(input);
            expect(midi.activeInputs).toEqual([input]);
            expect(stateCallback).toHaveBeenLastCalledWith(
                expect.objectContaining({ connected: true, port: input })
            );

            const output = createPort("out-2", "output");
            access.emitState(output);
            expect(midi.activeOutputs).toEqual([output]);
            expect(midi.activeDeviceList).toEqual([input, output]);

            input.state = "disconnected";
            access.emitState(input);
            expect(midi.activeInputs).toEqual([]);
            expect(midi.activeDeviceList).toEqual([output]);
            expect(input.removeEventListener).toHaveBeenCalledWith(
                "midimessage",
                expect.any(Function)
            );
            expect(stateCallback).toHaveBeenLastCalledWith(
                expect.objectContaining({ connected: false, port: input })
            );

            output.state = "disconnected";
            access.emitState(output);
            expect(midi.activeOutputs).toEqual([]);
            expect(midi.activeDeviceList).toEqual([]);
        });

        it("falls back to syncing port maps when a state event has no port", async () => {
            await midi.requestAccess();
            const input = createPort("in-3", "input");
            access.inputs.set(input.id, input);

            midi.handleStateChange({});
            expect(midi.activeInputs).toEqual([input]);

            access.inputs.delete(input.id);
            midi.refreshDevices();
            expect(midi.activeInputs).toEqual([]);
        });

        it("resolves null and clears the request cache when access is unavailable or denied", async () => {
            delete navigator.requestMIDIAccess;
            await expect(midi.requestAccess()).resolves.toBeNull();
            expect(midi.available).toBe(false);

            navigator.requestMIDIAccess = jest.fn(() => Promise.reject(new Error("denied")));
            await expect(midi.requestAccess()).resolves.toBeNull();
            expect(midi.available).toBe(false);
            expect(midi._requestPromise).toBeNull();
            expect(navigator.requestMIDIAccess).toHaveBeenCalledTimes(1);
        });

        it("handles synchronous request errors, falsy access, and legacy access objects", async () => {
            navigator.requestMIDIAccess = jest.fn(() => {
                throw new Error("blocked");
            });
            await expect(midi.requestAccess()).resolves.toBeNull();
            expect(midi._requestPromise).toBeNull();

            navigator.requestMIDIAccess = jest.fn(() => Promise.resolve(null));
            await expect(midi.requestAccess()).resolves.toBeNull();
            expect(midi.available).toBe(false);

            const legacyInput = {
                id: "legacy-in",
                type: "input",
                state: "connected",
                onmidimessage: null
            };
            const namedInput = {
                name: "Named Input",
                type: "input",
                state: "connected",
                onmidimessage: null
            };
            const namedOutput = { name: "Named Output", type: "output", state: "connected" };
            const legacyAccess = {
                inputs: [legacyInput, namedInput],
                outputs: { out: namedOutput },
                onstatechange: null
            };
            navigator.requestMIDIAccess = jest.fn(() => Promise.resolve(legacyAccess));

            await expect(midi.requestAccess()).resolves.toBe(legacyAccess);
            expect(legacyAccess.onstatechange).toBe(midi._accessStateHandler);
            expect(legacyInput.onmidimessage).toEqual(expect.any(Function));
            expect(namedInput.onmidimessage).toEqual(expect.any(Function));
            expect(midi.activeInputs).toEqual([legacyInput, namedInput]);
            expect(midi.activeOutputs).toEqual([namedOutput]);

            midi.dispose();
            expect(legacyAccess.onstatechange).toBeNull();
            expect(legacyInput.onmidimessage).toBeNull();
            expect(midi.activeInputs).toEqual([]);
        });

        it("handles missing access and non-standard port collections", () => {
            expect(() => midi.syncDevices()).not.toThrow();
            expect(midi.activeDeviceList).toEqual([]);

            const disconnected = { id: "gone", state: "disconnected" };
            const input = {
                name: "By Name",
                type: "input",
                state: "connected",
                onmidimessage: null
            };
            midi.midiAccess = {
                inputs: [input, disconnected, null],
                outputs: { out: { type: "output", state: "connected" } }
            };
            midi.syncDevices();
            expect(midi.activeInputs).toEqual([input]);
            expect(midi.outputs.has("port-0")).toBe(true);

            midi.midiAccess = { inputs: "invalid", outputs: null };
            midi.syncDevices();
            expect(midi.activeInputs).toEqual([]);
            expect(midi.activeOutputs).toEqual([]);
        });

        it("handles legacy state events and unknown payloads", async () => {
            await midi.requestAccess();
            const stateCallback = jest.fn();
            const throwingStateCallback = jest.fn(() => {
                throw new Error("state listener failed");
            });
            midi.addStateChangeListener(throwingStateCallback);
            midi.addStateChangeListener(stateCallback);

            const legacyInput = createPort("legacy-state-in", "input");
            midi.handleStateChange({ port: { state: "connected" }, input: legacyInput });
            expect(midi.activeInputs).toContain(legacyInput);
            expect(stateCallback).toHaveBeenLastCalledWith(
                expect.objectContaining({ connected: true })
            );

            const legacyOutput = createPort("legacy-state-out", "output");
            midi.handleStateChange({ port: { state: "connected" }, output: legacyOutput });
            expect(midi.activeOutputs).toContain(legacyOutput);

            midi.handleStateChange({ port: { state: "closed" }, output: legacyOutput });
            expect(midi.activeOutputs).not.toContain(legacyOutput);

            midi.handleStateChange({ port: { state: "disconnected" }, input: legacyInput });
            expect(midi.activeInputs).not.toContain(legacyInput);
            expect(stateCallback).toHaveBeenLastCalledWith(
                expect.objectContaining({ connected: false })
            );

            midi.handleStateChange({ type: "input", port: { state: "connected" } });
            midi.handleStateChange({ port: { state: "connected", type: "mystery" } });
            expect(() => midi.removeStateChangeListener(stateCallback)).not.toThrow();
            expect(midi.handleStateChange({ port: null })).toBeUndefined();
        });

        it("supports CC aliases and listener removal by callback", () => {
            const ccListener = jest.fn();
            const key = midi.addControlChangeListener(ccListener);
            expect(typeof key).toBe("string");
            midi.handleMidiMessage([0xb0, 7, 1]);
            expect(ccListener).toHaveBeenCalledTimes(1);

            midi.removeCCListener(ccListener);
            midi.handleMidiMessage([0xb0, 7, 2]);
            expect(ccListener).toHaveBeenCalledTimes(1);

            const anotherCCListener = jest.fn();
            const anotherKey = midi.addCCListener(anotherCCListener, "cc-key-2");
            expect(anotherKey).toBe("cc-key-2");
            midi.removeControlChangeListener(anotherCCListener);
            midi.handleMidiMessage([0xb0, 7, 3]);
            expect(anotherCCListener).not.toHaveBeenCalled();

            const anonymousKey = midi.addNoteListener(jest.fn());
            expect(anonymousKey).toMatch(/^note-/);
            const invalidCCKey = midi.addCCListener(null);
            midi.handleMidiMessage([0xb0, 7, 4]);
            expect(invalidCCKey).toMatch(/^cc-/);
        });

        it("handles stage dispatch failures and missing translation helpers", () => {
            activity.stage = {
                dispatchEvent: jest.fn(() => {
                    throw new Error("stage unavailable");
                })
            };
            const listener = jest.fn();
            midi.addNoteListener(listener);
            expect(() => midi.handleMidiMessage([0x90, 60, 100])).not.toThrow();
            expect(listener).toHaveBeenCalledTimes(1);

            const savedTranslate = global._;
            try {
                global._ = undefined;
                expect(midi._t("MIDI")).toBe("MIDI");
            } finally {
                global._ = savedTranslate;
            }
        });

        it("ignores invalid state listener registrations", () => {
            expect(() => midi.addStateChangeListener(null)).not.toThrow();
        });

        it("notifies listeners for incoming note and CC messages on a port", async () => {
            const input = createPort("in-4", "input");
            access.inputs.set(input.id, input);
            await midi.requestAccess();

            const noteListener = jest.fn();
            const ccListener = jest.fn();
            const key = midi.addNoteListener(noteListener, "note-key");
            midi.addCCListener(ccListener, "cc-key");

            input.emit("midimessage", { data: [0x90, 60, 100] });
            expect(noteListener).toHaveBeenCalledTimes(1);
            expect(noteListener.mock.calls[0][0]).toMatchObject({
                type: MidiUtils.NOTE_EVENT,
                eventType: "noteon",
                pitch: "C4",
                velocity: 100,
                channel: 1,
                input
            });
            expect(activity.stage.dispatchEvent).toHaveBeenCalledWith(
                expect.objectContaining({ eventType: "noteon" })
            );
            expect(midi.lastNote).toBe("C4");
            expect(midi.lastPitch).toBe("C4");
            expect(midi.lastVelocity).toBe(100);
            expect(midi.lastNoteNumber).toBe(60);
            expect(key).toBe("note-key");

            input.emit("midimessage", { data: [0x90, 64, 90] });
            expect(midi.lastPitch).toBe("E4");
            expect(midi.lastVelocity).toBe(90);

            input.emit("midimessage", { data: [0x80, 64, 0] });
            expect(midi.lastPitch).toBe("E4");
            expect(midi.lastVelocity).toBe(90);
            expect(noteListener).toHaveBeenLastCalledWith(
                expect.objectContaining({ eventType: "noteoff", isNoteOff: true })
            );

            input.emit("midimessage", { data: [0xb0, 7, 127] });
            expect(ccListener).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: MidiUtils.CC_EVENT,
                    controller: 7,
                    value: 127
                })
            );
            expect(midi.lastController).toBe(7);
            expect(midi.lastCC).toBe(7);
            expect(midi.lastCCValue).toBe(127);

            expect(midi.handleMidiMessage([0xe0, 1, 2])).toBeNull();

            midi.onMidiMessage([0x90, 60, 80]);
            expect(noteListener).toHaveBeenCalledTimes(4);

            midi.removeNoteListener(key);
            midi.removeControlChangeListener("cc-key");
            input.emit("midimessage", { data: [0x90, 60, 80] });
            input.emit("midimessage", { data: [0xb0, 7, 0] });
            expect(noteListener).toHaveBeenCalledTimes(4);
            expect(ccListener).toHaveBeenCalledTimes(1);
        });

        it("isolates listener errors so other listeners still receive events", () => {
            const broken = jest.fn(() => {
                throw new Error("boom");
            });
            const healthy = jest.fn();
            midi.addNoteListener(broken, "broken");
            midi.addNoteListener(healthy, "healthy");

            midi.handleMidiMessage([0x90, 60, 100]);
            expect(healthy).toHaveBeenCalledTimes(1);

            midi.removeNoteListener(broken);
            midi.removeNoteListener(healthy);
            midi.handleMidiMessage([0x90, 60, 100]);
            expect(healthy).toHaveBeenCalledTimes(1);
        });
    });

    describe("MIDI output", () => {
        it("sends note-on and delayed note-off messages with clamping", async () => {
            jest.useFakeTimers();
            const output = createPort("out-1", "output");
            access.outputs.set(output.id, output);
            await midi.requestAccess();

            expect(midi.sendNote("C4", 0.5, 2, 100)).toBe(true);
            expect(output.send).toHaveBeenNthCalledWith(1, [0x91, 60, 100]);

            jest.advanceTimersByTime(500);
            expect(output.send).toHaveBeenNthCalledWith(2, [0x81, 60, 0]);

            expect(midi.sendMidiNote(64, 0, 20, 200)).toBe(true);
            expect(output.send).toHaveBeenNthCalledWith(3, [0x9f, 64, 127]);
            jest.advanceTimersByTime(0);
            expect(output.send).toHaveBeenNthCalledWith(4, [0x8f, 64, 0]);

            expect(midi.sendCC(7, 127, 1)).toBe(true);
            expect(output.send).toHaveBeenNthCalledWith(5, [0xb0, 7, 127]);

            output.send.mockImplementationOnce(() => {
                throw new Error("port closed");
            });
            expect(midi.sendNote("C4", 1)).toBe(false);
            output.send.mockImplementationOnce(() => {
                throw new Error("port closed");
            });
            expect(midi.sendCC(7, 127)).toBe(false);
        });

        it("returns false when no output port is available", () => {
            expect(midi.sendNote("C4")).toBe(false);
            expect(midi.sendCC(1, 2)).toBe(false);
        });

        it("finds fallback output ports and rejects ports without send", () => {
            const output = createPort("out-fallback", "output");
            midi.midiAccess = { outputs: [output] };
            expect(midi.sendNote("C4", 0)).toBe(true);
            expect(output.send).toHaveBeenCalledWith([0x90, 60, 127]);

            midi.midiAccess = { outputs: [{ id: "no-send" }] };
            expect(midi.sendNote("C4")).toBe(false);
            expect(midi.sendCC(1, 2)).toBe(false);
        });

        it("clamps invalid values and tolerates note-off send failures", async () => {
            jest.useFakeTimers();
            const output = createPort("out-clamp", "output");
            access.outputs.set(output.id, output);
            await midi.requestAccess();

            output.send
                .mockImplementationOnce(() => {})
                .mockImplementationOnce(() => {
                    throw new Error("disconnected before note off");
                });
            expect(midi.sendNote({}, "bad", "bad", "bad")).toBe(true);
            expect(output.send).toHaveBeenNthCalledWith(1, [0x90, 60, 127]);
            expect(() => jest.advanceTimersByTime(0)).not.toThrow();

            expect(midi.sendCC("bad", "bad", "bad")).toBe(true);
            expect(output.send).toHaveBeenLastCalledWith([0xb0, 0, 0]);
        });
    });

    describe("capture mode and toolbar indicator", () => {
        beforeEach(() => {
            indicator = document.createElement("a");
            indicator.id = "midi-indicator";
            document.body.appendChild(indicator);
        });

        it("updates the toolbar indicator and toggles capture on click", async () => {
            const input = createPort("in-5", "input");
            access.inputs.set(input.id, input);
            await midi.init();

            expect(indicator.classList.contains("connected")).toBe(true);
            expect(indicator.classList.contains("midi-connected")).toBe(true);
            expect(indicator.getAttribute("aria-label")).toBe("MIDI device connected");

            indicator.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true }));
            expect(midi.captureMode).toBe(false);

            indicator.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
            expect(midi.captureMode).toBe(true);
            expect(indicator.classList.contains("capturing")).toBe(true);
            expect(indicator.getAttribute("aria-pressed")).toBe("true");

            indicator.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true }));
            expect(midi.captureMode).toBe(false);

            indicator.click();
            expect(midi.captureMode).toBe(true);
            expect(midi.isCaptureMode()).toBe(true);
            expect(indicator.classList.contains("capturing")).toBe(true);
            expect(indicator.getAttribute("aria-pressed")).toBe("true");

            indicator.click();
            expect(midi.captureMode).toBe(false);
            expect(indicator.classList.contains("capturing")).toBe(false);
            expect(indicator.getAttribute("aria-pressed")).toBe("false");
        });

        it("captures only note-on events through a custom callback", async () => {
            const input = createPort("in-6", "input");
            access.inputs.set(input.id, input);
            await midi.requestAccess();

            const capture = jest.fn();
            expect(midi.startCapture(capture)).toBe(true);
            input.emit("midimessage", { data: [0x90, 60, 100] });
            input.emit("midimessage", { data: [0x80, 60, 0] });
            input.emit("midimessage", { data: [0xb0, 7, 40] });

            expect(capture).toHaveBeenCalledTimes(1);
            expect(capture.mock.calls[0][0]).toMatchObject({
                eventType: "noteon",
                pitch: "C4",
                velocity: 100
            });
            expect(midi.stopCapture()).toBe(false);
            expect(midi.captureMode).toBe(false);
            expect(midi.toggleCapture()).toBe(true);
            expect(midi.toggleCapture()).toBe(false);
        });

        it("builds and appends captured note stacks to the active stack", async () => {
            const input = createPort("in-7", "input");
            access.inputs.set(input.id, input);
            await midi.requestAccess();

            const blocks = {
                blockList: [
                    { name: "start", connections: [null, 1, null] },
                    {
                        name: "newnote",
                        connections: [0, null, null, null],
                        container: { x: 200, y: 120 }
                    }
                ],
                activeBlock: 1,
                _loadInProgress: false,
                loadNewBlocks: jest.fn(stack => {
                    const base = blocks.blockList.length;
                    stack.forEach(line => {
                        const connections = line[4].map(connection =>
                            typeof connection === "number" ? connection + base : connection
                        );
                        blocks.blockList.push({
                            name: line[1],
                            connections,
                            container: { x: 0, y: 0 }
                        });
                    });
                }),
                adjustDocks: jest.fn()
            };
            activity.blocks = blocks;

            expect(midi._pitchNameToSolfege("C♯")).toBe("do♯");
            expect(midi._pitchNameToSolfege("not-a-note")).toBe("do");
            expect(midi._pitchNameToSolfege("D♭")).toBe("re♭");

            midi.startCapture();
            input.emit("midimessage", { data: [0x90, 73, 80] });

            expect(blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
            const stack = blocks.loadNewBlocks.mock.calls[0][0];
            expect(stack).toHaveLength(9);
            expect(stack[0][1]).toBe("newnote");
            expect(stack[6][1]).toEqual(["solfege", { value: "do♯" }]);
            expect(stack[7][1]).toEqual(["number", { value: 5 }]);
            expect(blocks.blockList[1].connections[3]).toBe(2);
            expect(blocks.blockList[2].connections[0]).toBe(1);
            expect(blocks.adjustDocks).toHaveBeenCalledWith(0, true);
            expect(activity.refreshCanvas).toHaveBeenCalled();
        });

        it("creates standalone captured notes when no active stack is selected", () => {
            const blocks = {
                blockList: [],
                activeBlock: null,
                _loadInProgress: false,
                loadNewBlocks: jest.fn(stack => {
                    stack.forEach(line => {
                        blocks.blockList.push({
                            name: line[1],
                            connections: line[4].slice(),
                            container: { x: 0, y: 0 }
                        });
                    });
                })
            };
            activity.blocks = blocks;

            midi._appendCapturedNote({ noteName: "E", octave: 4, noteNumber: 64 });
            expect(blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
            expect(blocks.loadNewBlocks.mock.calls[0][0][0][2]).toBe(100);
        });

        it("converts pitch names to solfege and handles empty capture anchors", () => {
            expect(midi._pitchNameToSolfege("F#")).toBe("fa♯");
            expect(midi._pitchNameToSolfege("Eb")).toBe("mi♭");
            expect(midi._pitchNameToSolfege("G")).toBe("sol");
            expect(midi._pitchNameToSolfege("")).toBe("do");

            const blocks = {
                blockList: [{ name: "start", connections: [null, null, null] }],
                activeBlock: 0,
                _loadInProgress: false,
                loadNewBlocks: jest.fn(stack => {
                    const base = blocks.blockList.length;
                    stack.forEach(line => {
                        const connections = line[4].map(connection =>
                            typeof connection === "number" ? connection + base : connection
                        );
                        blocks.blockList.push({
                            name: line[1],
                            connections,
                            container: { x: 0, y: 0 }
                        });
                    });
                }),
                refreshCanvas: jest.fn()
            };
            activity.blocks = blocks;
            activity.refreshCanvas = undefined;

            midi._appendCapturedNote({ noteName: "C", octave: 4, noteNumber: 60 });
            expect(blocks.blockList[0].connections[1]).toBe(1);
            expect(blocks.blockList[1].connections[0]).toBe(0);
            expect(blocks.refreshCanvas).toHaveBeenCalled();
        });

        it("walks deeper tail blocks and tolerates capture failures", () => {
            const blocks = {
                blockList: [
                    { name: "start", connections: [null, 1, null] },
                    { name: "forward", connections: [0, null, 2] },
                    { name: "forward", connections: [1, null, null] }
                ],
                activeBlock: 2,
                _loadInProgress: false,
                loadNewBlocks: jest.fn(stack => {
                    const base = blocks.blockList.length;
                    stack.forEach(line => {
                        const connections = line[4].map(connection =>
                            typeof connection === "number" ? connection + base : connection
                        );
                        blocks.blockList.push({
                            name: line[1],
                            connections,
                            container: { x: 0, y: 0 }
                        });
                    });
                }),
                adjustDocks: jest.fn(() => {
                    throw new Error("layout failed");
                })
            };
            activity.blocks = blocks;

            midi._appendCapturedNote({ noteName: "C", octave: 4, noteNumber: 60 });
            expect(blocks.blockList[2].connections[2]).toBe(3);
            expect(blocks.blockList[3].connections[0]).toBe(2);

            blocks.loadNewBlocks.mockImplementationOnce(() => {
                throw new Error("load failed");
            });
            expect(() =>
                midi._appendCapturedNote({ noteName: "D", octave: 4, noteNumber: 62 })
            ).not.toThrow();

            activity.blocks = null;
            expect(() => midi._appendCapturedNote({ noteName: "E", octave: 4 })).not.toThrow();

            activity.blocks = { blockList: [], activeBlock: null };
            expect(() => midi._appendCapturedNote({ noteName: "E", octave: 4 })).not.toThrow();

            activity.blocks = {
                blockList: [{ name: "start", connections: [null, null, null] }],
                activeBlock: 0,
                _loadInProgress: true,
                loadNewBlocks: jest.fn()
            };
            expect(() => midi._appendCapturedNote({ noteName: "E", octave: 4 })).not.toThrow();
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalled();
        });

        it("updates a minimal indicator element without classList or setAttribute", () => {
            const minimalIndicator = { title: "" };
            midi._indicatorElement = minimalIndicator;
            midi.startCapture();
            expect(minimalIndicator.title).toBe("Recording MIDI notes into the active stack");

            midi.stopCapture();
            expect(minimalIndicator.title).toBe("No MIDI device connected");
        });

        it("releases listeners and pending note timers on dispose", async () => {
            jest.useFakeTimers();
            const input = createPort("in-8", "input");
            const output = createPort("out-8", "output");
            access.inputs.set(input.id, input);
            access.outputs.set(output.id, output);
            await midi.requestAccess();
            midi.startCapture();

            midi.sendNote("C4", 2);
            expect(midi._noteTimers.size).toBe(1);

            midi.dispose();
            expect(input.removeEventListener).toHaveBeenCalledWith(
                "midimessage",
                expect.any(Function)
            );
            expect(access.removeEventListener).toHaveBeenCalledWith(
                "statechange",
                midi._accessStateHandler
            );
            expect(midi._noteTimers.size).toBe(0);
            expect(midi.activeDeviceList).toEqual([]);
            jest.advanceTimersByTime(2000);
            expect(output.send).toHaveBeenCalledTimes(1);
        });
    });
});
