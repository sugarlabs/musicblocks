/**
 * @copyright 2026 Dolly Chahar
 *
 * @license
 * This program is free software; you can redistribute it and/or modify it under the terms of the
 * The GNU Affero General Public License as published by the Free Software Foundation; either
 * version 3 of the License, or (at your option) any later version.
 *
 * You should have received a copy of the GNU Affero General Public License along with this
 * library; if not, write to the Free Software Foundation, 51 Franklin Street, Suite 500 Boston,
 * MA 02110-1335 USA.
 */

const {
    ScoreWidget,
    scoreActionValues,
    scoreVoiceTurtles,
    scoreVoiceIsLow,
    scoreWithVoiceFields,
    scoreVoiceLabel,
    scoreWithoutTitles,
    scoreStaffWidth,
    scoreScrollDelta,
    scoreRenderDelay,
    scoreHasPitches,
    scoreDrumStaging,
    scoreHiddenRests,
    scoreDrumHeads,
    scoreCompactAbc,
    scorePitchHeight,
    scoreSubVoices,
    scoreNestedVoices
} = require("../scorewidget.js");

const note = (pitch, duration = 4) => [[pitch], duration, 0, null, null, -1, false];

describe("scoreVoiceTurtles", () => {
    it("keeps only turtles that staged notes, in turtle order", () => {
        const staging = {
            0: ["meter", 4, 4, note("C4")],
            1: ["key", "C", "major"],
            2: [note("G3")]
        };
        expect(scoreVoiceTurtles(staging)).toEqual(["0", "2"]);
    });

    it("handles no staging", () => {
        expect(scoreVoiceTurtles(undefined)).toEqual([]);
    });
});

describe("scoreVoiceIsLow", () => {
    it("is true when most notes are below middle C", () => {
        expect(scoreVoiceIsLow([note("C3"), note("G3"), note("C4")])).toBe(true);
    });

    it("is false for a melody around middle C", () => {
        expect(scoreVoiceIsLow([note("C4"), note("G3"), note("E4")])).toBe(false);
    });

    it("ignores rests and markers", () => {
        expect(scoreVoiceIsLow(["tie", note("R"), note("R")])).toBe(false);
    });
});

describe("scoreWithVoiceFields", () => {
    it("adds a field to the named voices only", () => {
        const abc = "X:1\nV:t1\nK:C\nC4 |\nV:t2\nK:C\nC,8 |\n";
        expect(scoreWithVoiceFields(abc, ["", "clef=bass"])).toBe(
            "X:1\nV:t1\nK:C\nC4 |\nV:t2 clef=bass\nK:C\nC,8 |\n"
        );
    });
});

describe("scoreVoiceLabel", () => {
    it("names the turtle and its instrument", () => {
        expect(scoreVoiceLabel("Mr. Mouse", "guitar")).toBe("Mr. Mouse · guitar");
    });

    it("shows just the name without an instrument", () => {
        expect(scoreVoiceLabel("turtle 2", "")).toBe("turtle 2");
    });
});

describe("scoreWithoutTitles", () => {
    it("drops the title and composer and keeps the music", () => {
        const abc =
            "X:1\nT:Music Blocks composition\nC:Mr. Mouse\nL:1/16\nM:C\nV:t1\nK:C\nC4 E4 |\n";
        expect(scoreWithoutTitles(abc)).toBe("X:1\nL:1/16\nM:C\nV:t1\nK:C\nC4 E4 |\n");
    });
});

describe("scoreStaffWidth", () => {
    it("fills the window for a short piece", () => {
        expect(scoreStaffWidth(3, 700)).toBe(700);
    });

    it("grows with the notes for a long piece", () => {
        expect(scoreStaffWidth(100, 700)).toBe(120 + 100 * ScoreWidget.NOTE_SPACING);
    });
});

describe("scoreRenderDelay", () => {
    it("waits the usual moment after a quick drawing", () => {
        expect(scoreRenderDelay(0)).toBe(ScoreWidget.RENDER_DELAY);
        expect(scoreRenderDelay(20)).toBe(ScoreWidget.RENDER_DELAY);
    });

    it("waits longer after a slow drawing, so drawing does not hold up the music", () => {
        expect(scoreRenderDelay(400)).toBe(400 * ScoreWidget.RENDER_PAUSE);
    });

    it("paces the next drawing by how long the last one took", async () => {
        jest.useFakeTimers();
        try {
            const widget = Object.create(ScoreWidget.prototype);
            widget._renderTimer = null;
            widget._rendering = false;
            widget._renderAgain = false;
            widget._lastDrawMs = 0;
            widget._draw = () => {
                jest.advanceTimersByTime(400);
                return Promise.resolve();
            };
            await widget._render();
            expect(widget._lastDrawMs).toBe(400);

            widget._render = jest.fn();
            widget._scheduleRender();
            jest.advanceTimersByTime(400 * ScoreWidget.RENDER_PAUSE - 1);
            expect(widget._render).not.toHaveBeenCalled();
            jest.advanceTimersByTime(1);
            expect(widget._render).toHaveBeenCalledTimes(1);
        } finally {
            jest.useRealTimers();
        }
    });
});

describe("scoreScrollDelta", () => {
    it("does not scroll when the playhead is in view", () => {
        expect(scoreScrollDelta(300, 302, 900, 300)).toBe(0);
    });

    it("scrolls forward to keep the playhead a margin from the end", () => {
        expect(scoreScrollDelta(800, 802, 900, 300)).toBe(202);
    });

    it("scrolls back to show a playhead before the start", () => {
        expect(scoreScrollDelta(-300, -240, 400, 20)).toBe(-320);
    });

    it("keeps the start of a span taller than the box in view", () => {
        expect(scoreScrollDelta(100, 700, 400, 20)).toBe(80);
    });
});

describe("ScoreWidget playback", () => {
    const element = () => document.createElementNS("http://www.w3.org/2000/svg", "path");

    const makeWidget = (staging, noteCount) => {
        const widget = Object.create(ScoreWidget.prototype);
        widget.logo = { notation: { notationStaging: staging } };
        widget._played = {};
        widget._playedStaging = {};
        widget._current = {};
        widget._actions = {};
        widget._actionMarks = {};
        widget._lastTurtle = null;
        widget._svg = null;
        widget._scheduleRender = jest.fn();
        widget._notesByTurtle = {
            0: Array.from({ length: noteCount }, () => [element()])
        };
        return widget;
    };

    // What a fresh drawing shows after the notes played so far.
    const litAfterDraw = widget => {
        widget._notesByTurtle[0] = widget._notesByTurtle[0].map(() => [element()]);
        widget._showCurrent();
        return widget._notesByTurtle[0]
            .map((els, i) => (els[0].classList.contains("score-playing") ? i : -1))
            .filter(i => i >= 0);
    };

    it("shows the note the turtle just staged, and only that one", () => {
        const staging = { 0: ["meter", 4, 4] };
        const widget = makeWidget(staging, 3);

        staging[0].push(note("C4"));
        widget.notePlayed(0);
        expect(litAfterDraw(widget)).toEqual([0]);

        staging[0].push("tie", note("D4"));
        widget.notePlayed(0);
        expect(litAfterDraw(widget)).toEqual([1]);
        expect(widget._scheduleRender).toHaveBeenCalledTimes(2);
    });

    it("lights the note that sounds, not the ones staged after it", () => {
        const staging = { 0: [note("C4")] };
        const widget = makeWidget(staging, 3);
        // C4 was staged and scheduled; D4 and E4 were staged before C4 sounded.
        staging[0].push(note("D4"), note("E4"));
        widget.notePlayed(0, staging[0], 1);
        expect(litAfterDraw(widget)).toEqual([0]);
    });

    it("ignores a note that sounds after its run was restarted", () => {
        const old = [note("C4")];
        const staging = { 0: [note("G4")] };
        const widget = makeWidget(staging, 1);
        widget.notePlayed(0, old, 1);
        expect(widget._current).toEqual({});
        expect(widget._scheduleRender).not.toHaveBeenCalled();
    });

    it("shows every piece of a note split at a barline", () => {
        const staging = { 0: [note("C4")] };
        const widget = makeWidget(staging, 3);
        widget.notePlayed(0);

        staging[0].push(note("E4"), "tie", note("E4"));
        widget.notePlayed(0);
        expect(litAfterDraw(widget)).toEqual([1, 2]);
    });

    it("wraps around a forever loop drawn as one pass", () => {
        const staging = { 0: [] };
        const widget = makeWidget(staging, 2);
        for (let i = 0; i < 3; i++) {
            staging[0].push(note("C4"));
            widget.notePlayed(0);
        }
        expect(litAfterDraw(widget)).toEqual([0]);
    });

    it("starts again from the first note on a new run", () => {
        const staging = { 0: [note("C4"), note("D4"), note("E4")] };
        const widget = makeWidget(staging, 4);
        widget.notePlayed(0);

        // The new run's first note is split at a barline into two pieces.
        staging[0] = [note("C4"), "tie", note("C4")];
        widget.notePlayed(0);
        expect(litAfterDraw(widget)).toEqual([0, 1]);
    });

    it("starts from the first piece when a new run's first note is split", () => {
        const staging = { 0: [note("C4")] };
        const widget = makeWidget(staging, 3);
        widget.notePlayed(0);

        staging[0] = [note("C4"), "tie", note("C4")];
        widget.notePlayed(0);
        expect(litAfterDraw(widget)).toEqual([0, 1]);
    });

    it("ignores a turtle with nothing staged", () => {
        const widget = makeWidget({}, 1);
        widget.notePlayed(1);
        expect(widget._scheduleRender).not.toHaveBeenCalled();
    });

    it("plays like the main Play button", () => {
        const widget = makeWidget({}, 1);
        widget.activity = { _doFastButton: jest.fn() };
        widget.logo.runLogoCommands = jest.fn();
        widget._play();
        expect(widget.activity._doFastButton).toHaveBeenCalled();
        expect(widget.logo.runLogoCommands).not.toHaveBeenCalled();
    });

    it("names what the Follow button will do next", () => {
        const widget = makeWidget({}, 1);
        widget._follow = true;
        widget._playhead = null;
        widget.widgetWindow = { modifyButton: jest.fn() };
        const label = () => widget.widgetWindow.modifyButton.mock.calls.at(-1)[3];

        widget._toggleFollow();
        expect(label()).toBe("Follow the playhead");
        widget._toggleFollow();
        expect(label()).toBe("Stop following the playhead");
    });
});

describe("scoreActionValues", () => {
    it("keeps the one value of a move or turn, rounded", () => {
        expect(scoreActionValues("forward", [100])).toEqual(["100"]);
        expect(scoreActionValues("right", [33.3333])).toEqual(["33.33"]);
    });

    it("keeps both values of set xy and none of pen up", () => {
        expect(scoreActionValues("setxy", [-120, 60])).toEqual(["-120", "60"]);
        expect(scoreActionValues("penup", [])).toEqual([]);
    });
});

describe("ScoreWidget turtle actions", () => {
    const makeWidget = staging => {
        const widget = Object.create(ScoreWidget.prototype);
        widget.logo = { notation: { notationStaging: staging } };
        widget._actions = {};
        widget._actionMarks = {};
        widget._played = {};
        widget._playedStaging = {};
        widget._current = {};
        widget._notesByTurtle = {};
        widget._scheduleRender = jest.fn();
        return widget;
    };
    const summary = (widget, turtle) =>
        widget
            ._actionsOf(turtle)
            .map(a => `${a.index}${a.inNote ? ":" : "~"}${a.name} ${a.values.join(",")}`);

    it("ties each move to the note it is played with", () => {
        // Markers such as the meter are staged too, but are not notes.
        const staging = { 0: ["meter", 4, 4] };
        const widget = makeWidget(staging);

        // pen down before any note, then a forward inside the first note
        widget.turtleAction(0, "pendown", [], false);
        widget.turtleAction(0, "forward", [100], true);
        staging[0].push(note("C4"));
        // a set heading between notes, then a right turn inside the second
        widget.turtleAction(0, "setheading", [180], false);
        widget.turtleAction(0, "right", [90], true);
        staging[0].push("tie", note("D4"));

        expect(summary(widget, 0)).toEqual([
            "0~pendown ",
            "0:forward 100",
            "1~setheading 180",
            "1:right 90"
        ]);
        expect(widget._scheduleRender).toHaveBeenCalled();
    });

    it("adds the moves of this run kept while it was loading, at their notes", () => {
        const old = [note("C4")];
        const staging = { 0: ["meter", 4, 4, note("C4")], 1: [] };
        const widget = makeWidget(staging);
        widget.logo.scorePendingMoves = [
            // Before the first note, though a note was staged since.
            { turtle: 0, name: "forward", args: [100], inNote: true, staged: staging[0], upTo: 3 },
            { turtle: 0, name: "right", args: [90], inNote: false, staged: staging[0], upTo: 4 },
            // From an earlier run's staging.
            { turtle: 1, name: "back", args: [50], inNote: true, staged: old, upTo: 0 }
        ];

        widget._addPendingMoves();
        expect(summary(widget, 0)).toEqual(["0:forward 100", "1~right 90"]);
        expect(summary(widget, 1)).toEqual([]);
        expect(widget.logo.scorePendingMoves).toEqual([]);
    });

    it("ignores blocks that are not on the turtle staff", () => {
        const widget = makeWidget({ 0: [] });
        widget.turtleAction(0, "setcolor", [50], true);
        widget.turtleAction(0, "print", ["hi"], false);
        expect(summary(widget, 0)).toEqual([]);
    });

    it("forgets the last run's moves when a new run starts", () => {
        const staging = { 0: [] };
        const widget = makeWidget(staging);
        widget.turtleAction(0, "forward", [100], true);
        staging[0].push(note("C4"));

        // Each run stages into a new array.
        staging[0] = [];
        expect(summary(widget, 0)).toEqual([]);
        widget.turtleAction(0, "back", [50], true);
        expect(summary(widget, 0)).toEqual(["0:back 50"]);
    });

    it("lights a note's moves with the note", () => {
        const staging = { 0: [note("C4")] };
        const widget = makeWidget(staging);
        const mark = document.createElementNS("http://www.w3.org/2000/svg", "g");
        const other = document.createElementNS("http://www.w3.org/2000/svg", "g");
        widget._notesByTurtle = {
            0: [[document.createElementNS("http://www.w3.org/2000/svg", "path")], []]
        };
        widget._actionMarks = { 0: { 0: [mark], 1: [other] } };
        widget.notePlayed(0);
        widget._showCurrent();
        expect(mark.classList.contains("score-playing")).toBe(true);
        expect(other.classList.contains("score-playing")).toBe(false);
    });
});

describe("ScoreWidget pinned clefs", () => {
    it("shades their edge only once the music has scrolled under them", () => {
        const widget = Object.create(ScoreWidget.prototype);
        widget._paper = document.createElement("div");
        widget._labels = document.createElement("div");
        const pin = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        pin.setAttribute("class", "score-pinned-clefs");
        widget._labels.appendChild(pin);

        widget._shadePinnedClefs();
        expect(pin.style.boxShadow).toBe("none");

        widget._paper.scrollLeft = 120;
        widget._shadePinnedClefs();
        expect(pin.style.boxShadow).not.toBe("none");
    });
});

describe("compact view", () => {
    const drumNote = (drums, duration = 4) => [["R"], duration, 0, null, null, -1, false, drums];
    const symbols = { "kick drum": "bd", "snare drum": "sn", "hi hat": "hh", "crash": "cymca" };
    // A drum with no place of its own gets a symbol the drum staff does not know.
    const symbolOf = name => symbols[name] || "unplaced";

    describe("scoreHasPitches", () => {
        it("is false for a turtle that only rested and drummed", () => {
            expect(scoreHasPitches(["meter", 4, 4, note("R"), drumNote(["kick drum"])])).toBe(
                false
            );
        });

        it("is true for a pitch or a frequency", () => {
            expect(scoreHasPitches([note("R"), note("C4")])).toBe(true);
            expect(scoreHasPitches([[[440], 4, 0, null, null, -1, false, null]])).toBe(true);
        });
    });

    describe("scorePitchHeight", () => {
        it("averages pitches in semitones, with accidentals and frequencies", () => {
            expect(scorePitchHeight([note("A4")])).toBe(57);
            expect(scorePitchHeight([note("C4"), note("E4")])).toBe(50);
            expect(scorePitchHeight([note("F♯4"), note("Bb3")])).toBe((54 + 46) / 2);
            expect(scorePitchHeight([note("F♯4")])).toBe(54);
            expect(scorePitchHeight([note("Bb3")])).toBe(46);
            expect(scorePitchHeight([[[880], 4, 0, null, null, -1, false, null]])).toBe(69);
        });

        it("skips rests and markers, and is null with no pitches", () => {
            expect(scorePitchHeight(["meter", 4, 4, note("R"), note("G4")])).toBe(55);
            expect(scorePitchHeight([note("R")])).toBeNull();
        });
    });

    describe("scoreDrumStaging", () => {
        it("puts each drum at its place and keeps every note's timing", () => {
            const staged = [
                "meter",
                4,
                4,
                drumNote(["kick drum"]),
                "tie",
                drumNote(["hi hat", "snare drum"], 8),
                note("C4")
            ];
            expect(scoreDrumStaging(staged, symbolOf)).toEqual([
                "meter",
                4,
                4,
                [["F4"], 4, 0, null, null, -1, false, null],
                "tie",
                [["G5", "C5"], 8, 0, null, null, -1, false, null],
                [["R"], 4, 0, null, null, -1, false, null]
            ]);
        });

        it("draws an unknown drum where a hi-hat goes, once per note", () => {
            const staged = [drumNote(["mystery", "hi hat"])];
            expect(scoreDrumStaging(staged, symbolOf)[0][0]).toEqual(["G5"]);
        });

        it("is null for a turtle that played no drums", () => {
            expect(scoreDrumStaging([note("C4"), note("R")], symbolOf)).toBeNull();
        });
    });

    describe("scoreHiddenRests", () => {
        it("hides rests and keeps notes, accidentals, fields and annotations", () => {
            expect(scoreHiddenRests('V:t1\nK:G\nz4 ^F4 "z" [CE]2 z2 | !p!z4\n')).toBe(
                'V:t1\nK:G\nx4 ^F4 "z" [CE]2 x2 | !p!x4\n'
            );
        });
    });

    describe("scoreDrumHeads", () => {
        it("gives cymbals x heads, in a chord of one if alone, and drops accidentals", () => {
            expect(scoreDrumHeads("V:t3\nK:G\n=F4 [c^f]4 ^f4 c'2- c'2 z4 |\n")).toBe(
                "V:t3\nK:G\nF4 [c!style=x!f]4 [!style=x!f]4 [!style=x!c']2- [!style=x!c']2 z4 |\n"
            );
        });
    });

    describe("scoreCompactAbc", () => {
        const abc =
            "X:1\nL:1/16\nM:C\nV:t1\nK:C\nG4 z4 |\nV:t2\nK:C\nC,4 z4 |\nV:t3\nK:C\nF4 g4 |\n";

        it("puts pitches on a grand staff and drums on a drum staff", () => {
            const out = scoreCompactAbc(abc, ["treble", "bass", "drums"]);
            expect(out).toContain("%%score {(t1) | (t2)} (t3)\n");
            expect(out).toContain("V:t2 clef=bass\n");
            expect(out).toContain("V:t3 clef=perc\nK:C\nF4 [!style=x!g]4 |\n");
            // Alone on its staff, a voice keeps its rests.
            expect(out).toContain("V:t1\nK:C\nG4 z4 |\n");
        });

        it("hides the rests of voices that share a staff, and keeps an empty half", () => {
            const out = scoreCompactAbc(abc, ["treble", "treble", "drums"]);
            expect(out).toContain("%%score {(t1 t2) | (tB)} (t3)\n");
            expect(out).toContain("V:t1\nK:C\nG4 x4 |\n");
            expect(out).toContain("V:tB clef=bass\nK:C\nx\n");
        });

        it("points the higher voice's stems up and the lower's down on a shared staff", () => {
            const out = scoreCompactAbc(abc, ["treble", "treble", "drums"], [55, 67, null]);
            expect(out).toContain("V:t1 stem=down\n");
            expect(out).toContain("V:t2 stem=up\n");
            expect(out).toContain("V:t3 clef=perc\n");
        });

        it("leaves stems alone for a voice alone on its staff", () => {
            expect(scoreCompactAbc(abc, ["treble", "bass", "drums"], [67, 43, null])).not.toContain(
                "stem="
            );
        });

        it("points only the highest and lowest of three voices on a staff", () => {
            const three = abc + "V:t4\nK:C\nc4 |\n";
            const out = scoreCompactAbc(
                three,
                ["treble", "treble", "drums", "treble"],
                [60, 72, null, 67]
            );
            expect(out).toContain("V:t1 stem=down\n");
            expect(out).toContain("V:t2 stem=up\n");
            expect(out).toContain("V:t4\n");
        });

        it("leaves a voice's stems alone when it ties for highest or lowest", () => {
            const three = abc + "V:t4\nK:C\nc4 |\n";
            const out = scoreCompactAbc(
                three,
                ["treble", "treble", "drums", "treble"],
                [60, 72, null, 72]
            );
            expect(out).toContain("V:t1 stem=down\n");
            expect(out).not.toContain("stem=up");
            const low = scoreCompactAbc(
                three,
                ["treble", "treble", "drums", "treble"],
                [60, 72, null, 60]
            );
            expect(low).toContain("V:t2 stem=up\n");
            expect(low).not.toContain("stem=down");
        });

        it("has no grand staff when every turtle only drummed", () => {
            const out = scoreCompactAbc(abc, ["drums", "drums", "drums"]);
            expect(out).toContain("%%score (t1 t2 t3)\n");
            expect(out).not.toContain("{");
        });
    });

    describe("ScoreWidget", () => {
        const element = () => document.createElementNS("http://www.w3.org/2000/svg", "path");

        it("gives a turtle's pitch and drum of the same note one place", () => {
            const widget = Object.create(ScoreWidget.prototype);
            widget._compact = true;
            widget._colors = { 0: "#E53935" };
            const pitch = element();
            const kick = element();
            const tune = {
                lines: [
                    {
                        staff: [
                            {
                                voices: [
                                    [
                                        {
                                            el_type: "note",
                                            startChar: 5,
                                            abselem: { elemset: [pitch], x: 10 }
                                        },
                                        { el_type: "bar" },
                                        {
                                            el_type: "note",
                                            startChar: 7,
                                            abselem: { elemset: [], x: 40 }
                                        }
                                    ]
                                ]
                            },
                            {
                                voices: [
                                    [
                                        {
                                            el_type: "note",
                                            startChar: 15,
                                            abselem: { elemset: [], x: 12 }
                                        },
                                        {
                                            el_type: "note",
                                            startChar: 17,
                                            abselem: { elemset: [kick], x: 42 }
                                        }
                                    ]
                                ]
                            }
                        ]
                    }
                ]
            };
            widget._collectNotes(
                tune,
                [
                    { turtle: "0", id: "t1" },
                    { turtle: "0", id: "t2" }
                ],
                "V:t1\nC | z\nV:t2\nz B"
            );
            expect(widget._notesByTurtle[0]).toEqual([[pitch], [kick]]);
            expect(widget._placedXs[0]).toEqual([10, 40]);
            expect(pitch.getAttribute("fill")).toBe("#E53935");
            expect(kick.getAttribute("fill")).toBe("#E53935");
        });

        it("leaves the notes black when the score is in black and white", () => {
            const widget = Object.create(ScoreWidget.prototype);
            widget._compact = true;
            widget._colors = {};
            const pitch = element();
            const tune = {
                lines: [
                    {
                        staff: [
                            {
                                voices: [
                                    [
                                        {
                                            el_type: "note",
                                            startChar: 5,
                                            abselem: { elemset: [pitch], x: 10 }
                                        }
                                    ]
                                ]
                            }
                        ]
                    }
                ]
            };
            widget._collectNotes(tune, [{ turtle: "0", id: "t1" }], "V:t1\nC");
            expect(widget._notesByTurtle[0]).toEqual([[pitch]]);
            expect(pitch.hasAttribute("fill")).toBe(false);
        });

        it("switches between colors and black and white, naming what a click does", () => {
            const widget = Object.create(ScoreWidget.prototype);
            widget._colored = true;
            widget._render = jest.fn();
            widget.widgetWindow = { modifyButton: jest.fn() };
            const label = () => widget.widgetWindow.modifyButton.mock.calls.at(-1)[3];

            widget._toggleColors();
            expect(widget._colored).toBe(false);
            expect(label()).toBe("Show each turtle in its own color");
            widget._toggleColors();
            expect(widget._colored).toBe(true);
            expect(label()).toBe("Show the score in black and white");
            expect(widget._render).toHaveBeenCalledTimes(2);
        });

        it("lends the exporter other staging and puts everything back", () => {
            const real = { 0: [note("C4")] };
            const logo = {
                notation: { notationStaging: real },
                notationOutput: "saved",
                abcExportWarnings: ["kept"],
                notationNotes: { 0: "C4 |" }
            };
            const seen = [];
            global.saveAbcOutput = () => {
                seen.push(Object.keys(logo.notation.notationStaging));
                logo.notationNotes["0~drums"] = "F4 |";
                logo.notationNotes[0] = "changed";
                logo.notationOutput = "exported";
                logo.abcExportWarnings = [];
                return "exported";
            };
            try {
                const widget = Object.create(ScoreWidget.prototype);
                widget.logo = logo;
                const parts = { "0": real[0], "0~drums": [note("F4")] };
                expect(widget._exportAbc(parts)).toBe("exported");
                expect(seen).toEqual([["0", "0~drums"]]);
                expect(logo.notation.notationStaging).toBe(real);
                expect(logo.notationOutput).toBe("saved");
                expect(logo.abcExportWarnings).toEqual(["kept"]);
                expect(logo.notationNotes).toEqual({ 0: "C4 |" });
            } finally {
                delete global.saveAbcOutput;
            }
        });

        it("keeps the text a Print block left waiting for the run's next note", () => {
            const real = { 0: [note("C4")] };
            // Like Notation: setting the staging drops text that waits for a note.
            const notation = {
                _notationStaging: real,
                _markup: { 0: "hello" },
                get notationStaging() {
                    return this._notationStaging;
                },
                set notationStaging(staging) {
                    this._notationStaging = staging;
                    this._markup = {};
                }
            };
            global.saveAbcOutput = () => "exported";
            try {
                const widget = Object.create(ScoreWidget.prototype);
                widget.logo = { notation, notationNotes: {} };
                widget._exportAbc({ 0: real[0] });
                expect(notation.notationStaging).toBe(real);
                expect(notation._markup).toEqual({ 0: "hello" });
            } finally {
                delete global.saveAbcOutput;
            }
        });

        it("makes the drawing as tall as everything in it, at the zoom", () => {
            const widget = Object.create(ScoreWidget.prototype);
            widget._svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
            widget._svg.getBBox = () => ({ x: 0, y: 24, width: 500, height: 200 });
            widget._sheet = document.createElement("div");
            widget._fitHeight(1.5);
            expect(widget._svg.getAttribute("height")).toBe("240");
            expect(widget._sheet.style.height).toBe("360px");
        });

        it("makes the notes sounding now glow, keeping the turtle's color", () => {
            const widget = Object.create(ScoreWidget.prototype);
            const el = element();
            el.setAttribute("fill", "#E53935");
            widget._compact = true;
            widget._light(el, false);
            expect(el.classList.contains("score-playing")).toBe(true);
            expect(el.style.filter).not.toBe("");
            expect(el.getAttribute("fill")).toBe("#E53935");

            widget._compact = false;
            const lane = element();
            widget._light(lane, false);
            expect(lane.getAttribute("fill")).toBe(ScoreWidget.COLOR);
            expect(lane.style.filter).toBe("");
        });
    });
});

describe("notes nested in notes", () => {
    // How a half note C4 with a quarter note E4 inside it is staged.
    const staged = [
        note("G4"),
        "voice two",
        note("E4"),
        "voice one",
        note("C4", 2),
        "one voice",
        note("D4"),
        note("F4")
    ];

    it("knows which voice each staged note sounds in", () => {
        expect(scoreSubVoices(staged)).toEqual([0, 2, 1, 0, 0]);
        expect(scoreSubVoices(undefined)).toEqual([]);
    });

    it("puts nested voices on their turtle's staff, after its voices", () => {
        const body = "V:t1\nK:C\nG4 [V:t1v2]E4 [V:t1v1]C8 [V:t1]D4 F4\nV:t2\nK:C\nC,16\n";
        const lanes = scoreNestedVoices("X:1\n" + body);
        expect(lanes.abc).toBe("X:1\n%%score (t1 t1v1 t1v2) (t2)\n" + body);
        expect(lanes.nested).toEqual({ t1: { 1: 1, 2: 2 } });

        const shared = scoreNestedVoices("X:1\n%%score {(t1 t2) | (tB)}\n" + body);
        expect(shared.abc).toContain("%%score {(t1 t2 t1v1 t1v2) | (tB)}\n");
        expect(shared.nested).toEqual({ t1: { 1: 2, 2: 3 } });
    });

    it("leaves a score with no nested notes alone", () => {
        const abc = "X:1\nV:t1\nK:C\nC4\n";
        expect(scoreNestedVoices(abc)).toEqual({ abc, nested: {} });
    });

    it("finds each staged note in the voice it sounds in", () => {
        const abc = "V:t1\nG4 [V:t1v2]E4 [V:t1v1]C8 [V:t1]D4 | F4";
        // Each note is found by where it is written in the ABC.
        const drawn = (name, written = name) => ({
            el_type: "note",
            startChar: abc.indexOf(written),
            abselem: { elemset: [name], x: name.length }
        });
        const tune = {
            lines: [
                {
                    staff: [
                        {
                            voices: [
                                [drawn("G4"), { el_type: "bar" }, drawn("D4")],
                                [drawn("C4", "C8")],
                                [drawn("E4")]
                            ]
                        }
                    ]
                },
                { staff: [{ voices: [[drawn("F4")]] }] }
            ]
        };
        const widget = Object.create(ScoreWidget.prototype);
        widget._compact = false;
        widget._colors = {};
        widget._collectNotes(
            tune,
            [{ turtle: "1", id: "t1", staged, nested: { 1: 1, 2: 2 } }],
            abc
        );
        expect(widget._notesByTurtle["1"]).toEqual([["G4"], ["E4"], ["C4"], ["D4"], ["F4"]]);
    });
});

describe("ScoreWidget in a window", () => {
    const GLOBALS = [
        "_",
        "ABCJS",
        "ensureABCJS",
        "saveAbcOutput",
        "announceToScreenReader",
        "last",
        "DEFAULTVOICE",
        "getDrumSymbol",
        "frequencyToPitch",
        "toFraction",
        "plainUnwritableTuplets",
        "NOTATIONNOTE",
        "NOTATIONDURATION",
        "NOTATIONDOTCOUNT",
        "NOTATIONTUPLETVALUE",
        "NOTATIONROUNDDOWN",
        "NOTATIONINSIDECHORD",
        "NOTATIONSTACCATO"
    ];
    const saved = {};
    let savedBBox;
    let savedWindows;

    beforeAll(() => {
        for (const name of GLOBALS) saved[name] = global[name];
        Object.assign(global, require("../../logoconstants"));
        global.NOTATIONINSIDECHORD = 5;
        global._ = text => text;
        global.last = list => list[list.length - 1];
        global.DEFAULTVOICE = "electronic synth";
        global.announceToScreenReader = jest.fn();
        global.ensureABCJS = () => Promise.resolve();
        global.getDrumSymbol = name => ({ "snare drum": "sn", "kick drum": "bd" })[name];
        global.frequencyToPitch = jest.fn(() => ["A", "4"]);
        global.toFraction = jest.fn(() => [1, 1]);
        global.plainUnwritableTuplets =
            require("../../utils/musicutils-rhythm").plainUnwritableTuplets;
        global.saveAbcOutput = require("../../abc").saveAbcOutput;
        global.ABCJS = require("abcjs");
        // jsdom lays nothing out, so every drawn element is a small box.
        savedBBox = window.SVGElement.prototype.getBBox;
        window.SVGElement.prototype.getBBox = () => ({ x: 10, y: 20, width: 30, height: 40 });
        savedWindows = window.widgetWindows;
    });

    afterAll(() => {
        for (const name of GLOBALS) global[name] = saved[name];
        window.SVGElement.prototype.getBBox = savedBBox;
        window.widgetWindows = savedWindows;
    });

    const fakeWindow = () => {
        const frame = document.createElement("div");
        const body = document.createElement("div");
        frame.appendChild(body);
        document.body.appendChild(frame);
        const buttons = [];
        return {
            buttons,
            clear: jest.fn(),
            show: jest.fn(),
            sendToCenter: jest.fn(),
            destroy: jest.fn(() => frame.remove()),
            getWidgetBody: () => body,
            getWidgetFrame: () => frame,
            modifyButton: jest.fn((index, icon, size, label) => {
                buttons[index].title = label;
            }),
            addButton: (icon, size, label) => {
                const button = document.createElement("div");
                button.title = label;
                buttons.push(button);
                return button;
            }
        };
    };

    const open = staging => {
        const win = fakeWindow();
        window.widgetWindows = { windowFor: () => win };
        const activity = {
            logo: {
                notation: { notationStaging: staging, notationDrumStaging: {} },
                notationOutput: "",
                notationNotes: {},
                scorePendingMoves: [],
                scoreWidget: null
            },
            turtles: {
                ithTurtle: () => ({
                    name: "start",
                    singer: { instrumentNames: ["piano"], keySignature: "C major" }
                })
            },
            _doFastButton: jest.fn(),
            _doHardStopButton: jest.fn()
        };
        const widget = new ScoreWidget(activity);
        activity.logo.scoreWidget = widget;
        return { widget, win, activity };
    };

    // Draws, after any drawing already under way, and waits for every redraw.
    const draw = async widget => {
        const idle = async () => {
            for (let i = 0; widget._rendering; i++) {
                if (i > 200) throw new Error("still drawing");
                await new Promise(resolve => setTimeout(resolve, 0));
            }
        };
        await idle();
        clearTimeout(widget._renderTimer);
        widget._renderTimer = null;
        await widget._render();
        await idle();
    };

    const round = () => ({
        0: [note("C4"), note("D4"), note("E4"), note("C4")],
        1: [note("R"), note("C3"), note("D3"), note("E3")]
    });

    it("opens with its buttons and asks to press Play before any notes", async () => {
        const { widget, win, activity } = open({});
        await draw(widget);
        expect(win.buttons).toHaveLength(7);
        expect(widget._sheet.textContent).toBe("Press Play to see the score here.");

        win.buttons[0].onclick();
        expect(activity._doFastButton).toHaveBeenCalled();
        win.buttons[1].onclick();
        expect(activity._doHardStopButton).toHaveBeenCalled();
        win.onclose();
    });

    it("draws every turtle on one grand staff, each in its color", async () => {
        const { widget, win } = open(round());
        await draw(widget);
        expect(widget._svg).not.toBeNull();
        expect(widget._notesByTurtle[0]).toHaveLength(4);
        expect(widget._notesByTurtle[1]).toHaveLength(4);
        expect(widget._legend.textContent).toContain("turtle 1");
        const head = widget._notesByTurtle[0][1][0];
        expect(head.getAttribute("fill")).toBe(ScoreWidget.TURTLE_COLORS[0]);
        win.onclose();
    });

    it("lights the notes sounding now and draws the playhead", async () => {
        const staging = round();
        const { widget, win } = open(staging);
        widget.notePlayed(0, staging[0], 2);
        await draw(widget);
        expect(widget._svg.querySelectorAll(".score-playing").length).toBeGreaterThan(0);
        expect(widget._playhead).not.toBeNull();
        win.onclose();
    });

    it("draws each turtle on its own staff, with its label, and in black and white", async () => {
        const { widget, win } = open(round());
        win.buttons[5].onclick();
        await draw(widget);
        expect(widget._compact).toBe(false);
        expect(win.buttons[5].title).toBe("Show all turtles on one grand staff");
        expect(widget._labels.textContent).toContain("turtle 2");

        win.buttons[5].onclick();
        win.buttons[6].onclick();
        await draw(widget);
        expect(widget._legend.textContent).toBe("");
        expect(widget._notesByTurtle[0][1][0].getAttribute("fill")).not.toBe(
            ScoreWidget.TURTLE_COLORS[0]
        );
        win.onclose();
    });

    it("finds a bass voice's notes after it comes back from a nested note", async () => {
        // abcjs draws the bass notes after the nested note on a line of their own.
        const bass = [
            note("C3"),
            "voice two",
            note("E3"),
            "voice one",
            note("C3", 2),
            "one voice",
            note("D3"),
            note("F3")
        ];
        const { widget, win } = open({ 0: [note("C5"), note("D5"), note("E5")], 1: bass });
        await draw(widget);
        const drawn = widget._notesByTurtle[1];
        expect(drawn).toHaveLength(5);
        for (const els of drawn) expect(els.length).toBeGreaterThan(0);
        const melody = new Set(widget._notesByTurtle[0].flat());
        expect(drawn.flat().some(el => melody.has(el))).toBe(false);
        for (const els of drawn) {
            expect(els[0].getAttribute("fill")).toBe(ScoreWidget.TURTLE_COLORS[1]);
        }
        win.onclose();
    });

    it("draws drums on a drum staff", async () => {
        const drum = [["R"], 4, 0, null, null, -1, false, ["snare drum"]];
        const { widget, win } = open({ 0: [note("C4"), note("D4")], 1: [drum, drum] });
        await draw(widget);
        expect(widget._notesByTurtle[1]).toHaveLength(2);
        expect(widget._svg.querySelectorAll(".abcjs-staff").length).toBeGreaterThan(2);
        win.onclose();
    });

    it("draws a drum turtle's hits on a drum staff when each turtle has its own", async () => {
        const drum = [["R"], 4, 0, null, null, -1, false, ["snare drum"]];
        const rest = [["R"], 4, 0, null, null, -1, false, null];
        const { widget, win } = open({ 0: [note("C4"), note("D4")], 1: [drum, rest, drum] });
        const drawn = jest.spyOn(global.ABCJS, "renderAbc");
        win.buttons[5].onclick();
        await draw(widget);
        const abc = drawn.mock.calls.at(-1)[1];
        const drums = abc.slice(abc.indexOf("V:t2"));
        expect(drums).toMatch(/^V:t2 clef=perc/);
        expect(drums.match(/z/g)).toHaveLength(1);
        const hits = widget._notesByTurtle[1];
        expect(hits).toHaveLength(3);
        const isRest = els => els.some(el => /abcjs-rest/.test(el.getAttribute("class")));
        expect(hits.map(isRest)).toEqual([false, true, false]);
        drawn.mockRestore();
        win.onclose();
    });

    it("draws a turtle's moves on the turtle staff, in both views", async () => {
        const staging = { 0: [note("C4")] };
        const { widget, win } = open(staging);
        // Moves come before the note they belong to is staged.
        widget.turtleAction(0, "forward", [100], true);
        widget.turtleAction(0, "right", [90], false);
        staging[0].push(note("D4"));
        await draw(widget);
        expect(widget._svg.querySelector(".score-turtle-lines")).not.toBeNull();

        win.buttons[5].onclick();
        await draw(widget);
        expect(widget._svg.querySelector(".score-turtle-lines")).not.toBeNull();
        win.onclose();
    });

    it("zooms in and out within its sizes", async () => {
        const { widget, win } = open(round());
        const start = widget._zoom;
        win.buttons[3].onclick();
        expect(widget._zoom).toBe(start + 1);
        win.buttons[4].onclick();
        win.buttons[4].onclick();
        expect(widget._zoom).toBe(start - 1);
        for (let i = 0; i < 10; i++) win.buttons[4].onclick();
        expect(widget._zoom).toBe(0);
        await draw(widget);
        win.onclose();
    });

    it("stops following the playhead and follows it again", () => {
        const { win, widget } = open(round());
        win.buttons[2].onclick();
        expect(widget._follow).toBe(false);
        expect(win.buttons[2].title).toBe("Follow the playhead");
        win.buttons[2].onclick();
        expect(widget._follow).toBe(true);
        win.onclose();
    });

    it("does not light again the notes played while it loaded", async () => {
        const staging = round();
        const { widget, win } = open(staging);
        staging[0].push(note("G4"));
        widget.notePlayed(0, staging[0], 5);
        await draw(widget);
        const lit = widget._notesByTurtle[0].map(els =>
            els.some(el => el.classList.contains("score-playing"))
        );
        expect(lit).toEqual([false, false, false, false, true]);
        win.onclose();
    });

    it("does not draw again when closed while a redraw waits", async () => {
        let loaded;
        global.ensureABCJS = () => new Promise(resolve => (loaded = resolve));
        try {
            const { widget, win } = open(round());
            await Promise.resolve();
            const exported = jest.spyOn(widget, "_exportAbc");
            const legend = jest.spyOn(widget, "_showLegend");
            widget._render();
            expect(widget._renderAgain).toBe(true);
            win.onclose();
            expect(widget._renderAgain).toBe(false);
            loaded();
            for (let i = 0; i < 20; i++) await new Promise(resolve => setTimeout(resolve, 0));
            expect(exported).not.toHaveBeenCalled();
            expect(legend).not.toHaveBeenCalled();
            expect(widget._rendering).toBe(false);

            await widget._render();
            expect(exported).not.toHaveBeenCalled();
        } finally {
            global.ensureABCJS = () => Promise.resolve();
        }
    });

    it("lets go of logo when closed", () => {
        const { win, activity } = open(round());
        win.onclose();
        expect(activity.logo.scoreWidget).toBeNull();
        expect(win.destroy).toHaveBeenCalled();
    });

    it("draws nothing if closed while abcjs loads", async () => {
        let loaded;
        global.ensureABCJS = () => new Promise(resolve => (loaded = resolve));
        try {
            const { widget, win } = open(round());
            const drawing = widget._render();
            win.onclose();
            loaded();
            await drawing;
            expect(widget._svg).toBeUndefined();
            expect(widget._sheet.querySelector("svg")).toBeNull();
        } finally {
            global.ensureABCJS = () => Promise.resolve();
        }
    });
});
