/**
 * MusicBlocks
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

global._ = str => str;
global.announceToScreenReader = jest.fn();
global.DEFAULTVOICE = "electronic synth";
global.PREVIEWVOLUME = 80;
global.ColtraneMath = require("../ColtraneMath");

const ColtraneCircle = require("../coltranecircle");

const A4 = 440;
const hz = pc => A4 * Math.pow(2, (pc - 9) / 12);

function mockWindow() {
    const frame = document.createElement("div");
    const body = document.createElement("div");
    const buttons = [];
    return {
        frame,
        buttons,
        clear: jest.fn(),
        show: jest.fn(),
        addButton: jest.fn((icon, size, label) => {
            const button = document.createElement("div");
            button.dataset.icon = icon;
            button.title = label;
            buttons.push(button);
            return button;
        }),
        getWidgetFrame: () => frame,
        getWidgetBody: () => body,
        isMaximized: () => false,
        destroy: jest.fn()
    };
}

/** A mouse whose singer reports the given sounds, as turtle-singer records them. */
function mouse(sounds, extra = {}) {
    return {
        running: true,
        singer: {
            previousTurtleTime: sounds.length ? sounds[sounds.length - 1].start : 0,
            pitchStatus: sounds,
            instrumentNames: []
        },
        ...extra
    };
}

const toFrequency = note => {
    const names = { "C4": hz(0), "E4": hz(4), "G4": hz(7), "G#4": hz(8), "Ab4": hz(8) };
    if (!(note in names)) throw new Error("not a pitch");
    return names[note];
};

describe("ColtraneCircle.readSounds", () => {
    const now = 10000;
    const sound = (notes, start, startsAt = now - 100, endsAt = now + 100) => ({
        notes,
        start,
        startsAt,
        endsAt
    });

    it("reports what is sounding, by pitch class and cents", () => {
        const seen = new Map();
        const { sounding, scheduled } = ColtraneCircle.readSounds(
            [mouse([sound(["C4", "E4", "G4"], 2)])],
            now,
            toFrequency,
            seen
        );
        expect(sounding).toEqual([
            {
                mouse: 0,
                pitchClasses: [0, 4, 7],
                cents: [0, 0, 0],
                names: ["C", "E", "G"],
                muted: false,
                endsAt: now + 100
            }
        ]);
        expect(scheduled).toEqual([{ mouse: 0, pitchClasses: [0, 4, 7], startsAt: now - 100 }]);
        expect(seen.get(0)).toBe(2);
    });

    it("reports a note once, however many frames see it", () => {
        const seen = new Map();
        const mice = [mouse([sound(["C4"], 1)])];
        expect(ColtraneCircle.readSounds(mice, now, toFrequency, seen).scheduled).toHaveLength(1);
        expect(ColtraneCircle.readSounds(mice, now, toFrequency, seen).scheduled).toHaveLength(0);
    });

    it("reports a scheduled note before it starts, without lighting it", () => {
        const { sounding, scheduled } = ColtraneCircle.readSounds(
            [mouse([sound(["E4"], 3, now + 300, now + 600)])],
            now,
            toFrequency,
            new Map()
        );
        expect(sounding).toEqual([]);
        expect(scheduled).toEqual([{ mouse: 0, pitchClasses: [4], startsAt: now + 300 }]);
    });

    it("drops notes that ended, rests, drums, trashed and silent mice", () => {
        const ended = mouse([sound(["C4"], 1, now - 500, now - ColtraneCircle.GRACE - 1)]);
        const rest = mouse([sound(["C4"], 1)]);
        rest.singer.previousTurtleTime = 2; // a rest moved the turtle time on
        const drum = mouse([sound(["snare drum"], 1)]);
        const trashed = mouse([sound(["C4"], 1)], { inTrash: true, running: false });
        const silent = { singer: { pitchStatus: null } };
        const { sounding, scheduled } = ColtraneCircle.readSounds(
            [ended, rest, drum, trashed, silent, undefined],
            now,
            toFrequency,
            new Map()
        );
        expect(sounding).toEqual([]);
        // The note that ended still belongs in the trail.
        expect(scheduled).toEqual([{ mouse: 0, pitchClasses: [0], startsAt: now - 500 }]);
    });

    it("bridges the gap the scheduler leaves between two notes", () => {
        const next = sound(["E4"], 2, now + ColtraneCircle.GRACE - 10, now + 500);
        const { sounding } = ColtraneCircle.readSounds(
            [mouse([next])],
            now,
            toFrequency,
            new Map()
        );
        expect(sounding.map(s => s.pitchClasses)).toEqual([[4]]);
    });

    it("hears the notes in the clamp, played by a mouse in the trash", () => {
        const { sounding } = ColtraneCircle.readSounds(
            [mouse([sound(["G4"], 1)], { inTrash: true, running: true })],
            now,
            toFrequency,
            new Map()
        );
        expect(sounding.map(s => s.pitchClasses)).toEqual([[7]]);
    });

    it("forgets nothing but the last start of each mouse", () => {
        const seen = new Map();
        for (let start = 1; start <= 500; start++) {
            ColtraneCircle.readSounds([mouse([sound(["C4"], start)])], now, toFrequency, seen);
        }
        expect(seen.size).toBe(1);
    });

    it("uses frequencies as they are and keeps microtonal offsets", () => {
        const { sounding } = ColtraneCircle.readSounds(
            [mouse([sound([hz(7) * Math.pow(2, 20 / 1200)], 1)], { muted: true })],
            now,
            toFrequency,
            new Map()
        );
        expect(sounding).toEqual([
            {
                mouse: 0,
                pitchClasses: [7],
                cents: [20],
                names: ["G"],
                muted: true,
                endsAt: now + 100
            }
        ]);
    });

    it("keys notes by mouse, so two mice at the same time are both kept", () => {
        const { scheduled } = ColtraneCircle.readSounds(
            [mouse([sound(["C4"], 1)]), mouse([sound(["G4"], 1)])],
            now,
            toFrequency,
            new Map()
        );
        expect(scheduled.map(s => s.mouse)).toEqual([0, 1]);
    });
});

describe("ColtraneCircle.spelling", () => {
    it("keeps the spelling the project uses", () => {
        expect(ColtraneCircle.spelling("G#4")).toBe("G♯");
        expect(ColtraneCircle.spelling("Ab4")).toBe("A♭");
        expect(ColtraneCircle.spelling("Bbb3")).toBe("B♭♭");
        expect(ColtraneCircle.spelling("Fx5")).toBe("F𝄪");
        expect(ColtraneCircle.spelling("E♯4")).toBe("E♯");
        expect(ColtraneCircle.spelling("C-1")).toBe("C");
    });

    it("has no spelling for frequencies and other values", () => {
        expect(ColtraneCircle.spelling(440)).toBeNull();
        expect(ColtraneCircle.spelling("snare drum")).toBeNull();
        expect(ColtraneCircle.spelling("H4")).toBeNull();
    });

    it("names G♯ and A♭ as written, on the same node", () => {
        const read = notes =>
            ColtraneCircle.readSounds(
                [mouse([{ notes, start: 1, startsAt: 0, endsAt: 10 }])],
                5,
                toFrequency,
                new Map()
            ).sounding[0];
        expect(read(["G#4"])).toMatchObject({ pitchClasses: [8], names: ["G♯"] });
        expect(read(["Ab4"])).toMatchObject({ pitchClasses: [8], names: ["A♭"] });
    });
});

describe("ColtraneCircle.mouseLabel", () => {
    it("numbers the mice as the Status widget does, with any name they were given", () => {
        const mice = [
            { name: "start", inTrash: true },
            { name: "start" },
            { name: "Bass" },
            undefined,
            { name: "" }
        ];
        expect(ColtraneCircle.mouseLabel(mice, 1)).toBe("mouse 1");
        expect(ColtraneCircle.mouseLabel(mice, 2)).toBe("mouse 2 (Bass)");
        expect(ColtraneCircle.mouseLabel(mice, 4)).toBe("mouse 3");
        expect(ColtraneCircle.mouseLabel(mice, 0)).toBe("coltrane circle");
    });
});

describe("ColtraneCircle.describe", () => {
    it("is empty when nothing sounds", () => {
        expect(ColtraneCircle.describe([], null)).toBe("");
    });

    it("names the notes, an equal division and the last step", () => {
        const text = ColtraneCircle.describe([{ pitchClasses: [0, 4, 8], cents: [0, 0, 0] }], {
            semitones: 4,
            name: "major third",
            direction: "up"
        });
        expect(text).toBe("Now playing: C, E, A♭ — augmented triad — major third up");
    });

    it("shows cents for microtonal notes and lists a shared note once", () => {
        const text = ColtraneCircle.describe(
            [
                { pitchClasses: [6], cents: [-14] },
                { pitchClasses: [0, 6], cents: [0, -14] }
            ],
            null
        );
        expect(text).toBe("Now playing: F♯ (-14¢), C — tritone");
    });

    it("leaves out a unison step", () => {
        const text = ColtraneCircle.describe([{ pitchClasses: [2], cents: [0] }], {
            semitones: 0,
            name: "unison",
            direction: ""
        });
        expect(text).toBe("Now playing: D");
    });
});

describe("ColtraneCircle widget", () => {
    let win;
    let activity;
    let turtleList;
    let widget;
    let now;

    beforeEach(() => {
        jest.useFakeTimers();
        now = 50000;
        jest.spyOn(Date, "now").mockImplementation(() => now);
        global.requestAnimationFrame = jest.fn(() => 7);
        global.cancelAnimationFrame = jest.fn();
        win = mockWindow();
        window.widgetWindows = { windowFor: jest.fn(() => win) };
        turtleList = [];
        activity = {
            logo: {
                stopTurtle: false,
                synth: {
                    tone: {},
                    getFrequency: jest.fn(note => toFrequency(note)),
                    changeInTemperament: false,
                    createDefaultSynth: jest.fn(),
                    loadSynth: jest.fn(),
                    setMasterVolume: jest.fn(),
                    setVolume: jest.fn(),
                    trigger: jest.fn()
                }
            },
            turtles: {
                turtleList,
                ithTurtle: i => turtleList[i]
            }
        };
        widget = new ColtraneCircle(activity);
    });

    afterEach(() => {
        widget.close();
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    const body = () => win.getWidgetBody();
    const noteButtons = () => [...body().querySelectorAll("button[data-pc]")];
    const labels = () => [...widget._svg.querySelectorAll("text")].map(el => el.textContent);

    /** Plays a note on a mouse: schedules it, then lets time reach its start. */
    const play = (m, note, start, offset = 0) => {
        turtleList[m] = turtleList[m] || mouse([]);
        const singer = turtleList[m].singer;
        singer.previousTurtleTime = start;
        singer.pitchStatus = [
            { notes: [note], start, startsAt: now + offset, endsAt: now + offset + 400 }
        ];
    };
    const frame = () => {
        widget._draw();
    };

    it("opens a titled window with toolbar icon buttons", () => {
        expect(window.widgetWindows.windowFor).toHaveBeenCalledWith(widget, "coltrane circle");
        expect(win.buttons.map(b => b.dataset.icon)).toEqual([
            "circle.svg",
            "play-button.svg",
            "media-playlist-repeat.svg",
            "save-blocks-button.svg",
            "save-svg.svg",
            "erase-button.svg"
        ]);
        expect(body().querySelector(".coltrane-title").textContent).toBe(
            "Coltrane tone circle (two whole-tone rings)"
        );
        expect(body().querySelector(".coltrane-info").getAttribute("aria-live")).toBe("polite");
        expect(global.announceToScreenReader).toHaveBeenCalledWith("Coltrane circle opened");
    });

    it("keeps the note buttons out of sight but in the page", () => {
        expect(noteButtons()).toHaveLength(12);
        const holder = noteButtons()[0].parentElement;
        expect(holder.style.position).toBe("absolute");
        expect(holder.style.width).toBe("1px");
        expect(holder.style.overflow).toBe("hidden");
    });

    it("draws all twelve notes", () => {
        frame();
        expect(labels()).toEqual(expect.arrayContaining(ColtraneMath.NAMES));
    });

    it("cycles the layouts and keeps the note buttons in drawing order", () => {
        const order = () => noteButtons().map(b => Number(b.dataset.pc));
        expect(order()).toEqual(ColtraneMath.ORDERS.coltrane);
        win.buttons[0].onclick();
        expect(widget.layout).toBe("fifths");
        expect(body().querySelector(".coltrane-title").textContent).toBe("Circle of fifths");
        win.buttons[0].onclick();
        expect(widget.layout).toBe("chromatic");
        expect(order()).toEqual(ColtraneMath.ORDERS.chromatic);
        win.buttons[0].onclick();
        expect(widget.layout).toBe("coltrane");
        expect(noteButtons()).toHaveLength(12);
    });

    it("puts the inner ring inside the outer one in the Coltrane layout only", () => {
        const radius = pc => {
            const p = widget._point(pc);
            return Math.hypot(p.x - widget._size / 2, p.y - widget._size / 2);
        };
        expect(radius(0)).toBeLessThan(radius(7));
        widget.setLayout("fifths");
        expect(radius(0)).toBeCloseTo(radius(7));
    });

    it("labels a lit node with the spelling being played", () => {
        turtleList[0] = mouse([{ notes: ["G#4"], start: 1, startsAt: now, endsAt: now + 500 }]);
        frame();
        expect(labels()).toContain("G♯");
        expect(labels()).not.toContain("A♭");
        expect(body().querySelector(".coltrane-info").textContent).toBe("Now playing: G♯");
    });

    it("lights the sounding chord and names it", () => {
        turtleList[0] = mouse([
            { notes: ["C4", "E4", "G4"], start: 1, startsAt: now, endsAt: now + 500 }
        ]);
        frame();
        expect(body().querySelector(".coltrane-info").textContent).toBe("Now playing: C, E, G");
        expect(widget._polyGroup.querySelectorAll("polygon")).toHaveLength(1);
    });

    it("names an equal division of the octave in the centre", () => {
        turtleList[0] = mouse([
            { notes: [hz(0), hz(6)], start: 1, startsAt: now, endsAt: now + 9 }
        ]);
        frame();
        const centre = [...widget._hubGroup.querySelectorAll("text")].find(
            el => el.textContent === "tritone"
        );
        expect(centre).toBeDefined();
        expect(Number(centre.getAttribute("x"))).toBeCloseTo(widget._size / 2);
        expect(Number(centre.getAttribute("y"))).toBeCloseTo(widget._size / 2);
    });

    it("follows a melody, step by step, and gives the last interval", () => {
        play(0, "C4", 1);
        frame();
        now += 500;
        play(0, "E4", 2);
        frame();
        expect(widget._trails.get(0)).toEqual([0, 4]);
        expect(body().querySelector(".coltrane-info").textContent).toBe(
            "Now playing: E — major third up"
        );
    });

    it("keeps showing a note the scheduler dropped until it ends", () => {
        play(0, "C4", 1);
        frame();
        // The next note is scheduled well ahead: C leaves pitchStatus at once.
        play(0, "E4", 2, 400);
        now += 200;
        frame();
        expect(body().querySelector(".coltrane-info").textContent).toBe("Now playing: C");
        now += 250;
        frame();
        expect(body().querySelector(".coltrane-info").textContent).toBe(
            "Now playing: E — major third up"
        );
    });

    it("does not show a dropped note past its end", () => {
        play(0, "C4", 1);
        frame();
        play(0, "E4", 2, 2000);
        now += 400 + ColtraneCircle.GRACE + 1;
        frame();
        expect(body().querySelector(".coltrane-info").textContent).toBe("");
    });

    it("adds a note scheduled ahead only when it starts", () => {
        play(0, "G4", 1, 200);
        frame();
        expect(widget._trails.size).toBe(0);
        // The next note replaces it in pitchStatus before it starts...
        play(0, "C4", 2, 600);
        frame();
        now += 200;
        frame();
        // ...but it is not lost.
        expect(widget._trails.get(0)).toEqual([7]);
        now += 400;
        frame();
        expect(widget._trails.get(0)).toEqual([7, 0]);
    });

    it("keeps the last notes of each mouse, in its own colour", () => {
        for (let i = 0; i < ColtraneCircle.TRAIL + 5; i++) {
            play(0, i % 2 ? "C4" : "G4", i + 1);
            play(1, "E4", i + 1);
            frame();
            now += 500;
        }
        expect(widget._trails.get(0)).toHaveLength(ColtraneCircle.TRAIL + 1);
        expect(widget._trails.get(1)).toHaveLength(ColtraneCircle.TRAIL + 1);
        const legend = body().querySelectorAll(".coltrane-legend-item");
        expect(legend).toHaveLength(2);
        expect(legend[0].firstChild.style.backgroundColor).not.toBe(
            legend[1].firstChild.style.backgroundColor
        );
    });

    it("marks a muted mouse in the legend", () => {
        play(0, "C4", 1);
        turtleList[0].muted = true;
        turtleList[0].name = "Bass";
        frame();
        expect(body().querySelector(".coltrane-legend").textContent).toBe("mouse 1 (Bass) (muted)");
    });

    it("takes the notes played while it was loading first, each once", () => {
        widget.close();
        const early = new Map([
            [{ notes: ["C4"], start: 1, startsAt: now - 900, endsAt: now - 600 }, 1],
            [{ notes: ["E4"], start: 2, startsAt: now - 600, endsAt: now - 300 }, 1],
            [{ notes: ["G4"], start: 2, startsAt: now - 600, endsAt: now - 300 }, 1],
            [{ notes: ["G4"], start: 3, startsAt: now - 300, endsAt: now + 100 }, 1]
        ]);
        // The last of them is still sounding when the widget opens.
        turtleList[1] = mouse([...early.keys()].slice(3));
        widget = new ColtraneCircle(activity, early);
        frame();
        frame();
        // A note nested in another (the second G) shares its start: one step.
        expect(widget._trails.get(1)).toEqual([0, 4, 7]);
    });

    it("shows nothing as sounding once the project is stopped", () => {
        play(0, "C4", 1);
        frame();
        activity.logo.stopTurtle = true;
        frame();
        expect(body().querySelector(".coltrane-info").textContent).toBe("");
        expect(widget._trails.get(0)).toEqual([0]);
    });

    it("clears the trails with the clear button, keeping only the note sounding now", () => {
        play(0, "C4", 1);
        frame();
        now += 500;
        play(0, "E4", 2);
        frame();
        const clearBtn = win.buttons.find(b => b.dataset.icon === "erase-button.svg");
        clearBtn.onclick();
        expect(widget._trails.get(0)).toEqual([4]);
        turtleList[0].singer.pitchStatus = [];
        clearBtn.onclick();
        expect(widget._trails.size).toBe(0);
        expect(body().querySelector(".coltrane-info").textContent).toBe("");
    });

    it("draws fast while music plays and slowly when idle", () => {
        play(0, "C4", 1);
        global.requestAnimationFrame.mockClear();
        frame();
        expect(global.requestAnimationFrame).toHaveBeenCalledTimes(1);
        turtleList[0].running = false;
        now += 1000;
        global.requestAnimationFrame.mockClear();
        frame();
        expect(global.requestAnimationFrame).not.toHaveBeenCalled();
        expect(jest.getTimerCount()).toBeGreaterThan(0);
    });

    it("reads every note even when the browser draws few frames", () => {
        play(0, "C4", 1);
        frame(); // the last frame for a while: the sampler takes over
        const notes = ["E4", "G4", "C4", "E4", "G4"];
        notes.forEach((note, i) => {
            now += 150;
            play(0, note, i + 2);
            jest.advanceTimersByTime(ColtraneCircle.SAMPLE_MS);
        });
        expect(widget._trails.get(0)).toEqual([0, 4, 7, 0, 4, 7]);
    });

    it("stops reading the notes once the music has stopped", () => {
        play(0, "C4", 1);
        frame();
        expect(widget._sampleId).not.toBeNull();
        turtleList[0].running = false;
        now += 1000;
        jest.advanceTimersByTime(ColtraneCircle.SAMPLE_MS);
        expect(widget._sampleId).toBeNull();
    });

    it("watches for the first notes of a new run before any mouse is running", () => {
        now += 5000;
        jest.advanceTimersByTime(5000); // idle
        widget.reset(); // the block runs; the mice start a little later
        expect(widget._sampleId).not.toBeNull();
        now += 250;
        jest.advanceTimersByTime(240);
        play(0, "C4", 1);
        now += 20;
        jest.advanceTimersByTime(ColtraneCircle.SAMPLE_MS);
        expect(widget._trails.get(0)).toEqual([0]);
    });

    it("fits the circle on a small screen", () => {
        const { innerWidth, innerHeight } = window;
        try {
            window.innerWidth = 360;
            window.innerHeight = 640;
            widget._resize();
            expect(widget._size).toBe(260);
            expect(widget._canvasHolder.style.width).toBe("260px");
            window.innerWidth = 1400;
            window.innerHeight = 1000;
            widget._resize();
            expect(widget._size).toBe(ColtraneCircle.SIZE);
        } finally {
            window.innerWidth = innerWidth;
            window.innerHeight = innerHeight;
        }
    });

    it("plays a note from its button, with ASCII accidentals", () => {
        turtleList[0] = mouse([]);
        noteButtons()
            .find(b => b.dataset.pc === "1")
            .click();
        const synth = activity.logo.synth;
        expect(synth.loadSynth).toHaveBeenCalledWith(0, DEFAULTVOICE);
        expect(synth.trigger).toHaveBeenCalledWith(0, "C#4", 1 / 8, DEFAULTVOICE, null, null);
    });

    it("plays the note clicked on the SVG dial", () => {
        turtleList[0] = mouse([]);
        widget._svg.getBoundingClientRect = () => ({
            left: 0,
            top: 0,
            width: widget._size,
            height: widget._size
        });
        const p = widget._point(10);
        widget._svg.dispatchEvent(new MouseEvent("click", { clientX: p.x, clientY: p.y }));
        expect(activity.logo.synth.trigger).toHaveBeenCalledWith(
            0,
            "Bb4",
            1 / 8,
            DEFAULTVOICE,
            null,
            null
        );
    });

    it("shows the focused note button on the SVG dial", () => {
        const button = noteButtons()[0];
        button.dispatchEvent(new Event("focus"));
        expect(widget._focusPc).toBe(Number(button.dataset.pc));
        button.dispatchEvent(new Event("blur"));
        expect(widget._focusPc).toBeNull();
    });

    it("stops drawing and releases the window when closed", () => {
        widget.close();
        expect(win.destroy).toHaveBeenCalled();
        expect(jest.getTimerCount()).toBe(0);
        global.requestAnimationFrame.mockClear();
        widget._draw();
        document.dispatchEvent(new Event("visibilitychange"));
        expect(global.requestAnimationFrame).not.toHaveBeenCalled();
        expect(jest.getTimerCount()).toBe(0);
    });

    it("renders vector mandala layers, onset pulses, hover constellations, and layout tabs", () => {
        const fifthsPill = body().querySelector('.coltrane-layout-btn[data-layout="fifths"]');
        const axesBtn = body().querySelector("#coltraneAxesToggle");
        expect(fifthsPill).not.toBeNull();
        expect(axesBtn.getAttribute("aria-pressed")).toBe("true");
        expect(win.buttons[0].title).toBe("Change the layout");
        expect(win.frame.classList.contains("coltrane-window-frame")).toBe(true);
        expect(widget._webGroup.querySelectorAll("ellipse")).toHaveLength(12);
        expect(widget._webGroup.querySelectorAll("line")).toHaveLength(39);
        expect(widget._webGroup.querySelectorAll("[stroke-dasharray]")).toHaveLength(2);
        expect(widget._webGroup.querySelectorAll(".coltrane-axis-stamp")).toHaveLength(3);

        play(0, "C4", 1);
        frame();
        expect(widget._pulsesGroup.querySelectorAll(".coltrane-ripple")).toHaveLength(1);
        now += 400;
        play(0, "E4", 2);
        frame();
        expect(
            [...widget._trailsGroup.querySelectorAll("path")].some(p =>
                p.getAttribute("d").includes(" Q ")
            )
        ).toBe(true);

        fifthsPill.click();
        expect(widget.layout).toBe("fifths");
        expect(fifthsPill.getAttribute("aria-pressed")).toBe("true");

        axesBtn.click();
        expect(widget.showAxes).toBe(false);
        expect(axesBtn.getAttribute("aria-pressed")).toBe("false");
        expect(widget._webGroup.querySelectorAll("[stroke-dasharray]")).toHaveLength(0);

        widget.setLayout("chromatic");
        widget.toggleAxes(true);
        expect(widget._webGroup.querySelectorAll("polygon")).toHaveLength(2);
        expect(widget._isDarkColor("#1e1e1e")).toBe(true);
        expect(widget._isDarkColor("rgb(245, 245, 245)")).toBe(false);

        turtleList[0].running = false;
        now += 1000;
        frame();
        const nodeC = widget._nodesGroup.querySelector('.coltrane-node[data-pc="0"]');
        nodeC.dispatchEvent(new Event("pointerenter"));
        expect(widget._hoverGroup.querySelectorAll("polygon")).toHaveLength(1);
        expect(body().querySelector(".coltrane-info").textContent).toContain("M3: C, E, A♭");
        nodeC.dispatchEvent(new Event("pointerleave"));
        expect(widget._hoverGroup.children).toHaveLength(0);

        const axis2 = widget._webGroup.querySelector('.coltrane-axis-stamp[data-axis="4"]');
        expect(axis2).toBeNull(); // axes only in coltrane layout
        widget.setLayout("coltrane");
        widget._webGroup
            .querySelector('.coltrane-axis-stamp[data-axis="4"]')
            .dispatchEvent(new Event("pointerenter"));
        expect(body().querySelector(".coltrane-info").textContent).toContain("Axis [2]");
        widget._setHover(null, null);
    });

    it("combines multiple sounding entries for one mouse into a single polygon", () => {
        turtleList[0] = mouse([
            { notes: ["C4"], start: 2, startsAt: now, endsAt: now + 500 },
            { notes: ["E4", "G#4"], start: 2, startsAt: now, endsAt: now + 500 }
        ]);
        frame();
        expect(widget._polyGroup.querySelectorAll("polygon")).toHaveLength(1);
        expect(
            widget._polyGroup.querySelector("polygon").getAttribute("points").split(" ")
        ).toHaveLength(3);
    });

    it("preserves playback mix during run and restores idle gain after preview, rapid clicks, close, and new runs", () => {
        turtleList[0] = mouse([]);
        widget.playPitchClass(0);
        expect(activity.logo.synth.setMasterVolume).not.toHaveBeenCalled();

        turtleList[0].running = false;
        activity.logo.runGeneration = 1;
        const masterVol = {
            value: -6,
            rampTo: jest.fn(v => {
                masterVol.value = v;
            })
        };
        const voiceVol = {
            value: -10,
            rampTo: jest.fn(v => {
                voiceVol.value = v;
            })
        };
        activity.logo.synth.setMasterVolume = jest.fn(v => {
            masterVol.value = v;
        });
        activity.logo.synth.setVolume = jest.fn((_t, _v, db) => {
            voiceVol.value = db;
        });
        global.Tone = { Destination: { volume: masterVol } };
        global.instruments = [{ [DEFAULTVOICE]: { volume: voiceVol } }];
        try {
            // Rapid double click keeps initial pre-preview gain rather than snapshotting PREVIEWVOLUME.
            widget.playPitchClass(4);
            jest.advanceTimersByTime(100);
            widget.playPitchClass(7);
            jest.advanceTimersByTime(200);
            expect(masterVol.value).toBe(-6);
            expect(voiceVol.value).toBe(-10);

            // Closing mid-preview restores initial gain immediately.
            widget.playPitchClass(0);
            expect(masterVol.value).toBe(PREVIEWVOLUME);
            widget.close();
            expect(masterVol.value).toBe(-6);
            expect(voiceVol.value).toBe(-10);

            // If a new run starts before preview timer fires, timer must not overwrite the new run's mix.
            widget.closed = false;
            widget.playPitchClass(4);
            activity.logo.runGeneration = 2;
            masterVol.value = -2;
            jest.advanceTimersByTime(200);
            expect(masterVol.value).toBe(-2);
        } finally {
            delete global.Tone;
            delete global.instruments;
        }
    });

    it("restores hovered axis hint after playback finishes", () => {
        play(0, "C4", 1);
        frame();
        widget._setHover(null, 4);
        expect(body().querySelector(".coltrane-info").textContent).toBe("Now playing: C");

        turtleList[0] = mouse([]);
        now += 400 + ColtraneCircle.GRACE + 1;
        frame();
        expect(body().querySelector(".coltrane-info").textContent).toContain("Axis [2]");
    });

    it("prefers audible mice over muted mice on shared pitch classes and clears ripples on layout change", () => {
        turtleList[0] = {
            ...mouse([{ notes: ["C4"], start: 1, startsAt: now, endsAt: now + 300 }]),
            muted: true
        };
        turtleList[1] = mouse([{ notes: ["C4"], start: 1, startsAt: now, endsAt: now + 300 }]);
        frame();
        expect(widget._pulsesGroup.querySelectorAll(".coltrane-ripple")).toHaveLength(1);
        widget.setLayout("fifths");
        expect(widget._pulsesGroup.querySelectorAll(".coltrane-ripple")).toHaveLength(0);
    });

    it("triggers distinct onset ripples for consecutive same-pitch notes across grace overlap", () => {
        play(0, "C4", 1);
        frame();
        expect(widget._pulsesGroup.querySelectorAll(".coltrane-ripple")).toHaveLength(1);
        play(0, "C4", 2);
        frame();
        expect(widget._pulsesGroup.querySelectorAll(".coltrane-ripple")).toHaveLength(2);
    });

    it("starts every preset on the chosen starting note", () => {
        for (const key of Object.keys(ColtraneCircle.PRESETS)) {
            if (key === "trail") continue;
            for (let pc = 0; pc < 12; pc++) {
                widget._selectedPreset = key;
                widget.setStartPc(pc);
                const seq = widget._getActiveSequence();
                expect(seq[0]).toBe(pc);
                expect(seq).toEqual(ColtraneCircle.PRESETS[key].pcs.map(p => (p + pc) % 12));
            }
        }
        widget._selectedPreset = "giantSteps";
        widget.setStartPc(11);
        expect(widget._getActiveSequence()).toEqual([11, 2, 7, 10, 3, 6, 11]);
    });

    it("exposes toolbar icon buttons with tooltips, selectable starting note, Play All fifths cycle, and stack/SVG export", () => {
        activity.blocks = { loadNewBlocks: jest.fn() };
        activity.textMsg = jest.fn();
        const toolbarBtn = id => widget.widgetWindow.buttons.find(b => b.id === id);

        expect(toolbarBtn("coltraneWalkBtn").title).toBeTruthy();
        expect(toolbarBtn("coltranePlayAllBtn").title).toBeTruthy();
        expect(toolbarBtn("coltraneSaveStackBtn").title).toBeTruthy();
        expect(toolbarBtn("coltraneExportSvgBtn").title).toBeTruthy();

        // Picking G (7) rotates presets & trails cleanly and updates the visual start ring
        widget.playPitchClass(7, { record: true, setStart: true });
        expect(body().querySelector("#coltraneStartSelect").value).toBe("7");
        const gNode = widget._nodesGroup.querySelector('.coltrane-node[data-pc="7"]');
        expect(gNode.querySelector(".coltrane-start-ring")).not.toBeNull();

        widget.walkSequence([0, 4, 8]);
        expect(toolbarBtn("coltraneWalkBtn").getAttribute("aria-pressed")).toBe("true");
        expect(body().querySelector(".coltrane-info").textContent).toContain("Walk 1/3: C");
        jest.advanceTimersByTime(ColtraneCircle.WALK_MS);
        expect(body().querySelector(".coltrane-info").textContent).toContain("Walk 2/3: E");
        widget.stopWalk();
        expect(toolbarBtn("coltraneWalkBtn").getAttribute("aria-pressed")).toBe("false");

        // Play All cycles through all 12 fifths starting from the chosen root (G -> D -> ...)
        widget.togglePlayAll();
        expect(toolbarBtn("coltranePlayAllBtn").getAttribute("aria-pressed")).toBe("true");
        expect(body().querySelector(".coltrane-info").textContent).toContain(
            "Play All (Fifth 1/12: G)"
        );
        jest.advanceTimersByTime(ColtraneCircle.WALK_MS * 3);
        expect(body().querySelector(".coltrane-info").textContent).toContain(
            "Play All (Fifth 2/12: D)"
        );
        widget.togglePlayAll();
        expect(toolbarBtn("coltranePlayAllBtn").getAttribute("aria-pressed")).toBe("false");

        const stack = widget.saveAsStack();
        expect(stack[0][1]).toBe("coltranecircle");
        expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith(stack);
        expect(widget.exportSvg()).toContain("<svg");
    });
});
