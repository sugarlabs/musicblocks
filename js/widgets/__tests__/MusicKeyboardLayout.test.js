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

global._ = x => x;
global.announceToScreenReader = jest.fn();
global.last = arr => arr[arr.length - 1];
Object.assign(global, require("../../utils/musicutils.js"));
global.debugLog = jest.fn();
global.PITCHES2 = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];
global.SOLFEGENAMES = ["do", "re", "mi", "fa", "sol", "la", "ti"];

const MusicKeyboardLayout = require("../MusicKeyboardLayout.js");
global.MusicKeyboardEditing = require("../MusicKeyboardEditing.js");
global.MusicKeyboardRendering = require("../MusicKeyboardRendering.js");
global.MusicKeyboardPlayback = require("../MusicKeyboardPlayback.js");
global.MusicKeyboardInput = require("../MusicKeyboardInput.js");
global.MusicKeyboardLayout = MusicKeyboardLayout;
global.MusicKeyboardSave = require("../MusicKeyboardSave.js");
const MusicKeyboard = require("../musickeyboard.js");

const names = list => list.map(note => note.noteName + String(note.noteOctave));

const makeKeyboard = (notes = []) => {
    const activity = {
        turtles: { ithTurtle: () => ({ singer: { keySignature: "C major" } }) },
        blocks: { blockList: Array.from({ length: 30 }, () => ({})) }
    };
    const keyboard = new MusicKeyboard(activity);
    keyboard.noteNames = notes.map(n => n[0]);
    keyboard.octaves = notes.map(n => n[1]);
    keyboard._rowBlocks = notes.map((n, i) => 10 + i);
    keyboard.instruments = notes.map(() => "electronic synth");
    return keyboard;
};

describe("MusicKeyboardLayout", () => {
    test("is declared as a lazy dependency and installs methods on real keyboards", () => {
        const deps = MusicKeyboard.dependencies;
        expect(deps).toContain("widgets/MusicKeyboardLayout");
        expect(deps[deps.length - 1]).toBe("widgets/musickeyboard");

        const install = jest.spyOn(MusicKeyboardLayout, "install");
        const keyboard = makeKeyboard();
        expect(install).toHaveBeenCalledTimes(1);
        expect(install.mock.contexts[0]).toBe(keyboard);
        expect(typeof keyboard._createKeyboardContainers).toBe("function");
        expect(typeof keyboard._keysLayout).toBe("function");
        expect(typeof keyboard.init).toBe("function");
    });

    test("installs independent methods on each instance", () => {
        const first = {};
        const second = {};
        MusicKeyboardLayout.install.call(first, { fillChromaticGaps: list => list });
        MusicKeyboardLayout.install.call(second, { fillChromaticGaps: list => list });
        expect(first._keysLayout).not.toBe(second._keysLayout);

        Object.assign(first, { noteNames: [], octaves: [], _rowBlocks: [], instruments: [] });
        expect(first._keysLayout()).toEqual([]);
        expect(first.layout).toEqual([]);
        expect(second.layout).toBeUndefined();
    });

    test("creates the containers, binds listeners, and draws keyboard before table", () => {
        const body = document.createElement("div");
        document.body.appendChild(body);
        const keyboard = makeKeyboard([["do", 4]]);
        keyboard.widgetWindow = { getWidgetBody: () => body, takeFocus: jest.fn() };
        const order = [];
        keyboard._createKeyboard = jest.fn(() => order.push("keyboard"));
        keyboard._createTable = jest.fn(() => order.push("table"));

        keyboard._createKeyboardContainers();

        expect(Array.from(body.children)).toEqual([keyboard.keyboardDiv, keyboard.keyTable]);
        expect(keyboard.keyboardDiv.id).toBe("mkbKeyboardDiv");
        expect(body.style.height).toBe("550px");
        expect(body.style.width).toBe("1000px");
        expect(order).toEqual(["keyboard", "table"]);

        for (const type of ["wheel", "DOMMouseScroll"]) {
            const listener = jest.fn();
            body.addEventListener(type, listener);
            for (const element of [keyboard.keyboardDiv, keyboard.keyTable]) {
                element.dispatchEvent(new Event(type, { bubbles: true }));
            }
            expect(listener).not.toHaveBeenCalled();
            keyboard.keyboardDiv.removeEventListener(type, keyboard._stopPropagationHandler);
            keyboard.keyboardDiv.dispatchEvent(new Event(type, { bubbles: true }));
            expect(listener).toHaveBeenCalledTimes(1);
        }

        const other = makeKeyboard();
        other.widgetWindow = {
            getWidgetBody: () => document.createElement("div"),
            takeFocus: jest.fn()
        };
        other._createKeyboard = jest.fn();
        other._createTable = jest.fn();
        other._createKeyboardContainers();
        keyboard.keyboardDiv.dispatchEvent(new Event("pointerdown"));
        expect(keyboard.widgetWindow.takeFocus).toHaveBeenCalledTimes(1);
        expect(other.widgetWindow.takeFocus).not.toHaveBeenCalled();
        body.remove();
    });

    test("sorts pitches, fills chromatic gaps, and preserves original note names", () => {
        const keyboard = makeKeyboard([
            ["mi", 4],
            ["do", 4]
        ]);
        const result = keyboard._keysLayout();
        expect(names(result)).toEqual([
            "C4",
            "C♯4",
            "D4",
            "D♯4",
            "E4",
            "F4",
            "F♯4",
            "G4",
            "G♯4",
            "A4",
            "A♯4",
            "B4",
            "C5"
        ]);
        expect(keyboard.layout[0]).toMatchObject({
            noteName: "do",
            noteOctave: 4,
            blockNumber: 11
        });
        expect(keyboard.layout[4]).toMatchObject({
            noteName: "mi",
            noteOctave: 4,
            blockNumber: 10
        });
        expect(keyboard.layout[1].blockNumber).toBeGreaterThan(100000);
        expect(keyboard.remove).toEqual([]);
    });

    test("schedules removal of a duplicate existing pitch block after 200 ms", () => {
        const keyboard = makeKeyboard([
            ["do", 4],
            ["do", 4],
            ["re", 4]
        ]);
        const timer = jest.spyOn(keyboard, "_setWidgetTimeout").mockImplementation(() => 1);
        keyboard._removePitchBlock = jest.fn();

        keyboard._keysLayout();

        expect(keyboard.remove).toEqual([11]);
        expect(keyboard.layout.filter(n => n.noteName === "do")).toHaveLength(1);
        expect(timer).toHaveBeenCalledTimes(1);
        expect(timer.mock.calls[0][1]).toBe(200);
        expect(keyboard._removePitchBlock).not.toHaveBeenCalled();
        timer.mock.calls[0][0]();
        expect(keyboard._removePitchBlock).toHaveBeenCalledWith(11);
    });

    test("does not remove a duplicate that has no corresponding block", () => {
        const keyboard = makeKeyboard([
            ["do", 4],
            ["do", 4],
            ["re", 4],
            ["re", 4]
        ]);
        keyboard._rowBlocks = [-2, null, 12, 99];
        const timer = jest.spyOn(keyboard, "_setWidgetTimeout");
        keyboard._keysLayout();
        expect(keyboard.remove).toEqual([]);
        expect(timer).not.toHaveBeenCalled();
    });

    test("keeps duplicate drums and puts hertz rows after other notes", () => {
        const keyboard = makeKeyboard([
            ["hertz", 440],
            ["drum", "snare"],
            ["do", 4],
            ["drum", "snare"],
            ["hertz", 220]
        ]);
        const result = keyboard._keysLayout();
        expect(result.filter(n => n.noteName === "drum")).toHaveLength(2);
        expect(result.slice(1, 3).map(n => n.noteName)).toEqual(["drum", "drum"]);
        expect(result.slice(-2).map(n => [n.noteName, n.noteOctave])).toEqual([
            ["hertz", 220],
            ["hertz", 440]
        ]);
        expect(keyboard.remove).toEqual([]);
    });

    test("handles hertz-only and drum-only layouts without pitch padding", () => {
        const keyboard = makeKeyboard([
            ["hertz", 440],
            ["drum", "snare"]
        ]);
        expect(keyboard._keysLayout().map(n => n.noteName)).toEqual(["drum", "hertz"]);
        expect(
            makeKeyboard([["hertz", 440]])
                ._keysLayout()
                .map(n => n.noteName)
        ).toEqual(["hertz"]);
    });

    test("uses the keyboard's own turtle key signature when present", () => {
        const keyboard = makeKeyboard([["sol", 4]]);
        keyboard.turtle = { singer: { keySignature: "G major" } };
        const spy = jest.spyOn(global, "noteToFrequency");
        keyboard._keysLayout();
        expect(spy).toHaveBeenCalledWith("G4", "G major");
    });

    test("preserves SPN octave crossing for B#, Cb, and ti## in layout frequencies", () => {
        const keyboard = makeKeyboard([
            ["Cb", 4],
            ["B#", 4],
            ["ti##", 4]
        ]);
        const result = keyboard._keysLayout();
        // Cb4 -> B3, B#4 -> C5, ti##4 -> C♯5 (and fillChromaticGaps pads from C3 to C6)
        const resultNames = names(result);
        expect(resultNames[0]).toBe("C3");
        expect(resultNames).toContain("B3");
        expect(resultNames).toContain("C5");
        expect(resultNames).toContain("C♯5");
        expect(resultNames[resultNames.length - 1]).toBe("C6");
        expect(resultNames.indexOf("B4")).toBeLessThan(resultNames.indexOf("C5"));
        expect(keyboard.layout.find(n => n.noteName === "Cb")).toMatchObject({
            noteName: "Cb",
            noteOctave: 4,
            blockNumber: 10
        });
        expect(keyboard.layout.find(n => n.noteName === "B#")).toMatchObject({
            noteName: "B#",
            noteOctave: 4,
            blockNumber: 11
        });
        expect(keyboard.layout.find(n => n.noteName === "ti##")).toMatchObject({
            noteName: "ti##",
            noteOctave: 4,
            blockNumber: 12
        });
    });
});
