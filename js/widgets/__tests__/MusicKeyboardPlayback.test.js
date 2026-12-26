/**
 * MusicBlocks
 *
 * @copyright 2026 Music Blocks Contributors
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

global._ = text => text;
global.SHARP = "♯";
global.FLAT = "♭";
global.platformColor = { selectorBackground: "lightblue" };

const MusicKeyboardPlayback = require("../MusicKeyboardPlayback.js");

const PLAYBACK_METHODS = [
    "stopMetronome",
    "_updatePlayButtonIcon",
    "_resetKeyColor",
    "_scheduleKeyColorResets",
    "playAll",
    "playOne",
    "_playChord"
];

const column = (notes, duration, objIds = notes.map((_, i) => "whiteRow" + i)) => ({
    noteOctave: notes,
    objId: objIds,
    duration: notes.map(() => duration),
    voice: notes.map(() => "piano"),
    blockNumber: notes.map(() => null)
});

const makeKeyboard = (getSelectedNotes = () => []) => {
    const keyboard = {
        bpm: 120,
        keyboardShown: true,
        playingNow: false,
        playButton: document.createElement("div"),
        _chordTimeouts: [],
        activity: { logo: { synth: { trigger: jest.fn() } } },
        _mkbEl: id => document.getElementById(id),
        _setWidgetTimeout: (callback, delay) => setTimeout(callback, delay),
        _clearWidgetTimeout: id => clearTimeout(id),
        _setWidgetInterval: (callback, delay) => setInterval(callback, delay),
        _clearWidgetInterval: jest.fn(id => clearInterval(id)),
        _clearPlaybackTimers: jest.fn(),
        _createKeyboard: jest.fn(),
        _createTable: jest.fn(),
        _updateWidgetWindowSize: jest.fn()
    };
    MusicKeyboardPlayback.install.call(keyboard, { ICONSIZE: 32, getSelectedNotes });
    return keyboard;
};

const drawKeys = count => {
    document.body.replaceChildren();
    for (let i = 0; i < count; i++) {
        const key = document.createElement("td");
        key.id = "whiteRow" + i;
        document.body.append(key);
    }
};

describe("MusicKeyboardPlayback", () => {
    test.each([
        [[0.5], 0.5],
        [[0.5, null], 0.5],
        [[0.5, 0], 0]
    ])("preserves duration fallback and zero for %p", (durations, second) => {
        const keyboard = makeKeyboard();
        keyboard._playChord(["C4", "E4"], durations, ["piano", "piano"]);
        jest.advanceTimersByTime(1);
        expect(
            keyboard.activity.logo.synth.trigger.mock.calls.map(call => [call[1], call[2]])
        ).toEqual([
            ["C4", 0.5],
            ["E4", second]
        ]);
    });
    beforeEach(() => {
        jest.useFakeTimers();
        drawKeys(3);
    });

    afterEach(() => {
        jest.useRealTimers();
        document.body.replaceChildren();
    });

    test("install adds the playback methods to the keyboard", () => {
        const keyboard = makeKeyboard();

        for (const name of PLAYBACK_METHODS) {
            expect(typeof keyboard[name]).toBe("function");
        }
    });

    test("each keyboard gets its own methods", () => {
        const first = makeKeyboard();
        const second = makeKeyboard();

        for (const name of PLAYBACK_METHODS) {
            expect(first[name]).not.toBe(second[name]);
        }
    });

    test("playAll does nothing when nothing was recorded", () => {
        const keyboard = makeKeyboard();

        keyboard.playAll();

        expect(keyboard.playingNow).toBe(false);
        expect(keyboard.activity.logo.synth.trigger).not.toHaveBeenCalled();
    });

    test("playAll reads selectedNotes when it runs, not when it was installed", () => {
        // processSelected, Clear and close replace the list instead of changing it.
        let selectedNotes = [];
        const keyboard = makeKeyboard(() => selectedNotes);
        selectedNotes = [column(["C4"], 1 / 4)];

        keyboard.playAll();
        jest.advanceTimersByTime(1);

        expect(keyboard.activity.logo.synth.trigger).toHaveBeenCalledWith(
            0,
            "C4",
            0.5,
            "piano",
            null,
            null
        );
    });

    test("preserves independent chord durations in the first and later columns", () => {
        const first = column(["C4", "E4"], 1 / 4);
        first.duration = [1 / 4, 1 / 2];
        const second = column(["D4", "E4"], 1 / 4, ["whiteRow1", "whiteRow2"]);
        second.duration = [1 / 2, 1 / 4];
        const keyboard = makeKeyboard(() => [first, second]);
        keyboard.playAll();
        jest.advanceTimersByTime(1002);
        expect(
            keyboard.activity.logo.synth.trigger.mock.calls.map(call => [call[1], call[2]])
        ).toEqual([
            ["C4", 0.5],
            ["E4", 1],
            ["D4", 1],
            ["E4", 0.5]
        ]);
    });

    describe("highlighting the keys of a chord with unequal durations", () => {
        const unevenChord = (notes, durations, objIds) => ({
            ...column(notes, 1 / 4, objIds),
            duration: durations
        });
        const color = id => document.getElementById(id).style.backgroundColor;
        const addBlackKey = () => {
            const key = document.createElement("td");
            key.id = "blackRow0";
            document.body.append(key);
        };

        // At 120 bpm a quarter note lasts 500 ms and a half note 1000 ms.
        test("each key of the first chord goes back to its color when its own tone ends", () => {
            addBlackKey();
            const chord = unevenChord(
                ["C4", "C♯4", "E4"],
                [1 / 8, 1 / 4, 1 / 2],
                ["whiteRow0", "blackRow0", "whiteRow1"]
            );
            const keyboard = makeKeyboard(() => [chord]);

            keyboard.playAll();
            jest.advanceTimersByTime(249);
            expect(color("whiteRow0")).toBe("lightgrey");
            jest.advanceTimersByTime(1);
            expect(color("whiteRow0")).toBe("white");
            expect(color("blackRow0")).toBe("lightgrey");

            jest.advanceTimersByTime(250);
            expect(color("blackRow0")).toBe("black");
            expect(color("whiteRow1")).toBe("lightgrey");

            jest.advanceTimersByTime(499);
            expect(color("whiteRow1")).toBe("lightgrey");
            expect(keyboard._createKeyboard).not.toHaveBeenCalled();
            jest.advanceTimersByTime(1);
            expect(keyboard._createKeyboard).toHaveBeenCalledTimes(1);
        });

        test("each key of a later chord goes back to its color when its own tone ends", () => {
            const keyboard = makeKeyboard(() => [
                column(["C4"], 1 / 4),
                unevenChord(["D4", "E4"], [1 / 2, 1 / 4], ["whiteRow1", "whiteRow2"])
            ]);

            keyboard.playAll();
            jest.advanceTimersByTime(999);
            expect(color("whiteRow2")).toBe("lightgrey");
            jest.advanceTimersByTime(1);
            expect(color("whiteRow2")).toBe("white");
            expect(color("whiteRow1")).toBe("lightgrey");
        });

        test.each([
            ["first", [1 / 8, 1 / 4, 1 / 2]],
            ["last", [1 / 4, 1 / 8, 1 / 2]]
        ])(
            "a key played by two tones, the shorter one %s, stays lit for the longer one",
            (_order, durations) => {
                const keyboard = makeKeyboard(() => [
                    unevenChord(["C4", "C4", "E4"], durations, [
                        "whiteRow0",
                        "whiteRow0",
                        "whiteRow1"
                    ])
                ]);

                keyboard.playAll();
                jest.advanceTimersByTime(499);
                expect(color("whiteRow0")).toBe("lightgrey");
                jest.advanceTimersByTime(1);
                expect(color("whiteRow0")).toBe("white");
            }
        );

        test("a key repeated in the next column is lit again for that column", () => {
            // 500 ms and 500.2 ms: both timers fire in the same millisecond.
            const chord = unevenChord(["C4", "E4"], [0.25, 0.2501]);
            const keyboard = makeKeyboard(() => [chord, chord, column(["C4"], 1 / 4)]);

            keyboard.playAll();
            jest.advanceTimersByTime(500);
            expect(color("whiteRow0")).toBe("lightgrey");
            jest.advanceTimersByTime(500);
            expect(color("whiteRow0")).toBe("lightgrey");
        });

        test("plays a chord that starts with a rest, which has no key, without throwing", () => {
            const keyboard = makeKeyboard(() => [
                unevenChord(["R", "C4"], [1 / 4, 1 / 2], [null, "whiteRow0"])
            ]);

            keyboard.playAll();
            expect(() => jest.advanceTimersByTime(1000)).not.toThrow();
            expect(keyboard.playingNow).toBe(false);
        });

        test("resets a key when the chord also has a longer rest", () => {
            const keyboard = makeKeyboard(() => [
                unevenChord(["C4", "R"], [1 / 4, 1 / 2], ["whiteRow0", null])
            ]);

            keyboard.playAll();
            jest.advanceTimersByTime(499);
            expect(color("whiteRow0")).toBe("lightgrey");
            jest.advanceTimersByTime(1);
            expect(color("whiteRow0")).toBe("white");
        });

        test("leaves a key the user is holding alone when its tone ends", () => {
            const keyboard = makeKeyboard(() => [unevenChord(["C4", "E4"], [1 / 4, 1 / 2])]);

            keyboard.playAll();
            document.getElementById("whiteRow0").style.backgroundColor = "orange";
            jest.advanceTimersByTime(999);
            expect(color("whiteRow0")).toBe("orange");
        });

        test("skips keys that are gone when their tone ends", () => {
            const keyboard = makeKeyboard(() => [unevenChord(["C4", "E4"], [1 / 4, 1 / 2])]);

            keyboard.playAll();
            document.body.replaceChildren();

            expect(() => jest.advanceTimersByTime(1000)).not.toThrow();
            expect(keyboard.playingNow).toBe(false);
        });
    });

    test("plays each column for its note value at the tempo", () => {
        const selectedNotes = [
            column(["C4"], 1 / 4),
            column(["D4", "E4"], 1 / 2, ["whiteRow1", "whiteRow2"])
        ];
        const keyboard = makeKeyboard(() => selectedNotes);
        const { trigger } = keyboard.activity.logo.synth;

        keyboard.playAll();
        jest.advanceTimersByTime(1);
        expect(trigger.mock.calls.map(call => call[1])).toEqual(["C4"]);
        expect(document.getElementById("whiteRow0").style.backgroundColor).toBe("lightgrey");

        // A quarter note at 120 bpm lasts half a second.
        jest.advanceTimersByTime(498);
        expect(trigger).toHaveBeenCalledTimes(1);
        jest.advanceTimersByTime(2);
        expect(trigger.mock.calls.map(call => [call[1], call[2]])).toEqual([
            ["C4", 0.5],
            ["D4", 1],
            ["E4", 1]
        ]);
        expect(document.getElementById("whiteRow0").style.backgroundColor).toBe("white");
        expect(document.getElementById("whiteRow2").style.backgroundColor).toBe("lightgrey");

        // After the half note the keyboard is drawn again and Play comes back.
        jest.advanceTimersByTime(1000);
        expect(keyboard.playingNow).toBe(false);
        expect(keyboard._createKeyboard).toHaveBeenCalled();
        expect(keyboard.playButton.querySelector("img").alt).toBe("Play");
    });

    test("the playOne timer reads selectedNotes when it fires", () => {
        let selectedNotes = [column(["C4"], 1 / 4), column(["D4"], 1 / 4)];
        const keyboard = makeKeyboard(() => selectedNotes);

        keyboard.playAll();
        // Clear empties the list while the first note is still playing.
        selectedNotes = [];
        jest.advanceTimersByTime(600);

        expect(keyboard.activity.logo.synth.trigger.mock.calls.map(call => call[1])).toEqual([
            "C4"
        ]);
        expect(keyboard.playingNow).toBe(false);
    });

    test("pressing Play again stops playback", () => {
        const selectedNotes = [column(["C4"], 1 / 4), column(["D4"], 1 / 4)];
        const keyboard = makeKeyboard(() => selectedNotes);

        keyboard.playAll();
        expect(keyboard.playButton.querySelector("img").alt).toBe("Stop");
        keyboard.playAll();
        jest.advanceTimersByTime(2000);

        expect(keyboard.playingNow).toBe(false);
        expect(keyboard.playButton.querySelector("img").alt).toBe("Play");
        expect(keyboard.activity.logo.synth.trigger.mock.calls.map(call => call[1])).toEqual([
            "C4"
        ]);
    });

    test("_playChord skips rests and plays every note of a chord", () => {
        const keyboard = makeKeyboard();
        const { trigger } = keyboard.activity.logo.synth;

        keyboard._playChord(["R"], [0.5], [undefined]);
        keyboard._playChord(["C4", "E4", "G4"], [0.5, 0.5, 0.5], ["piano", "piano", "piano"]);
        jest.advanceTimersByTime(1);

        expect(trigger.mock.calls.map(call => call[1])).toEqual(["C4", "E4", "G4"]);
        expect(keyboard._chordTimeouts).toHaveLength(3);
    });

    test("_playChord writes sharps and flats the way the synth reads them", () => {
        const selectedNotes = [column(["C♯4", "E♭4"], 1 / 4)];
        const keyboard = makeKeyboard(() => selectedNotes);

        keyboard.playAll();
        jest.advanceTimersByTime(1);

        expect(keyboard.activity.logo.synth.trigger.mock.calls.map(call => call[1])).toEqual([
            "C#4",
            "Eb4"
        ]);
    });

    test("stopMetronome stops the ticks and the countdown", () => {
        const keyboard = makeKeyboard();
        const countdown = document.createElement("div");
        countdown.id = "countdownContainer";
        document.body.append(countdown);
        keyboard.tickButton = { style: { removeProperty: jest.fn() } };
        keyboard.tick = true;
        keyboard.metronomeON = true;
        keyboard.loopTick = { stop: jest.fn() };
        keyboard.metronomeInterval = keyboard._setWidgetInterval(() => {}, 1000);

        keyboard.stopMetronome();

        expect(keyboard.loopTick.stop).toHaveBeenCalled();
        expect(keyboard._clearWidgetInterval).toHaveBeenCalled();
        expect(keyboard.metronomeInterval).toBeNull();
        expect(keyboard.tick).toBe(false);
        expect(keyboard.metronomeON).toBe(false);
        expect(keyboard.tickButton.style.removeProperty).toHaveBeenCalledWith("background");
        expect(document.getElementById("countdownContainer")).toBeNull();
    });

    test("_updatePlayButtonIcon shows the injected icon size", () => {
        const keyboard = makeKeyboard();

        keyboard._updatePlayButtonIcon(keyboard.playButton, true);

        const img = keyboard.playButton.querySelector("img");
        expect(img.src).toContain("stop-button.svg");
        expect(img.width).toBe(32);
    });

    test("_updatePlayButtonIcon updates the button's own accessible name, not just the icon's tooltip", () => {
        const keyboard = makeKeyboard();

        keyboard._updatePlayButtonIcon(keyboard.playButton, true);
        expect(keyboard.playButton.getAttribute("aria-label")).toBe("Stop");

        keyboard._updatePlayButtonIcon(keyboard.playButton, false);
        expect(keyboard.playButton.getAttribute("aria-label")).toBe("Play");
    });

    test("playOne skips missing key elements when octave changes mid-playback", () => {
        const selectedNotes = [
            column(["C4", "C♯4"], 1 / 4, ["whiteRow0", "blackRow0"]),
            column(["D4"], 1 / 4, ["whiteRow1"])
        ];
        const keyboard = makeKeyboard(() => selectedNotes);

        keyboard.playAll();
        jest.advanceTimersByTime(1);
        expect(keyboard.activity.logo.synth.trigger.mock.calls.map(call => call[1])).toEqual([
            "C4",
            "C#4"
        ]);

        // Simulate octave switch removing all previous key elements from the DOM mid-playback.
        document.body.replaceChildren();

        expect(() => {
            jest.advanceTimersByTime(500);
        }).not.toThrow();

        expect(keyboard.activity.logo.synth.trigger.mock.calls.map(call => call[1])).toEqual([
            "C4",
            "C#4",
            "D4"
        ]);

        jest.advanceTimersByTime(500);
        expect(keyboard.playingNow).toBe(false);
        expect(keyboard._createKeyboard).toHaveBeenCalled();
    });

    test("playAll and playOne skip missing table cells when view toggles mid-playback", () => {
        const selectedNotes = [
            column(["C4"], 1 / 4, ["whiteRow0"]),
            column(["D4"], 1 / 4, ["whiteRow1"])
        ];
        const keyboard = makeKeyboard(() => selectedNotes);
        keyboard.keyboardShown = false;

        expect(() => {
            keyboard.playAll();
        }).not.toThrow();
        jest.advanceTimersByTime(1);

        expect(() => {
            jest.advanceTimersByTime(500);
        }).not.toThrow();

        expect(keyboard.activity.logo.synth.trigger.mock.calls.map(call => call[1])).toEqual([
            "C4",
            "D4"
        ]);

        jest.advanceTimersByTime(500);
        expect(keyboard.playingNow).toBe(false);
        expect(keyboard._createTable).toHaveBeenCalled();
    });
});
