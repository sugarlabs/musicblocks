/**
 * @file The Score widget: each turtle's music on its own staff, drawn as it is
 *     performed, with a playhead that follows playback.
 *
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

/*
   global

   _, ABCJS, ensureABCJS, saveAbcOutput, announceToScreenReader, last, DEFAULTVOICE,
   getDrumSymbol
 */
/*
    Globals location
     - js/utils/utils.js
         _, announceToScreenReader, last
     - js/utils/abcLoader.js (loaded by index.html)
         ensureABCJS, which loads ABCJS
     - js/abc.js
         saveAbcOutput
     - js/utils/musicutils.js
         DEFAULTVOICE
     - js/utils/musicutils-lookups.js
         getDrumSymbol
*/
/* exported ScoreWidget */

/**
 * The turtles that staged any notes, in the order saveAbcOutput writes them as
 * voices t1, t2, ...
 * @param {Object.<string, Array>} staging - logo.notation.notationStaging
 * @returns {string[]} turtle ids
 */
const scoreVoiceTurtles = staging =>
    Object.keys(staging || {}).filter(
        t => Array.isArray(staging[t]) && staging[t].some(entry => Array.isArray(entry))
    );

/**
 * Whether a voice reads better on a bass staff: most of its pitched notes sit
 * below middle C.
 * @param {Array} staged - one turtle's notationStaging
 * @returns {boolean}
 */
const scoreVoiceIsLow = staged => {
    let low = 0;
    let pitched = 0;
    for (const entry of staged || []) {
        if (!Array.isArray(entry)) continue;
        const notes = Array.isArray(entry[0]) ? entry[0] : [entry[0]];
        for (const note of notes) {
            if (typeof note !== "string") continue;
            const octave = parseInt(note.slice(-1), 10);
            if (isNaN(octave)) continue;
            pitched += 1;
            if (octave < 4) low += 1;
        }
    }
    return pitched > 0 && low * 2 > pitched;
};

/**
 * Adds fields, such as a clef or a name, to the V: lines of the exporter's ABC.
 * @param {string} abc - output of saveAbcOutput
 * @param {string[]} fields - fields for voice t1, t2, ...; empty for none
 * @returns {string}
 */
const scoreWithVoiceFields = (abc, fields) =>
    fields.reduce(
        (text, field, i) =>
            field ? text.replace(`\nV:t${i + 1}\n`, `\nV:t${i + 1} ${field}\n`) : text,
        abc
    );

/**
 * The label over a turtle's staff: its name and instrument.
 * @param {string} turtleName
 * @param {string} instrument
 * @returns {string}
 */
const scoreVoiceLabel = (turtleName, instrument) =>
    instrument ? `${turtleName} · ${instrument}` : String(turtleName);

/**
 * Drops the title and composer the exporter writes for a saved file; a live
 * view of the project does not need them.
 * @param {string} abc - output of saveAbcOutput
 * @returns {string}
 */
const scoreWithoutTitles = abc => abc.replace(/^[TC]:.*\n/gm, "");

/**
 * How wide to lay out the single line of music, so notes keep their spacing
 * however many there are.
 * @param {number} noteCount - notes in the longest voice
 * @param {number} visibleWidth - the width the window shows at this zoom
 * @returns {number}
 */
const scoreStaffWidth = (noteCount, visibleWidth) =>
    Math.max(visibleWidth, 120 + noteCount * ScoreWidget.NOTE_SPACING);

/**
 * How far to scroll a box so that a span inside it is in view, keeping a margin.
 * @param {number} start - where the span starts, relative to the box's visible start
 * @param {number} end - where the span ends, relative to the box's visible start
 * @param {number} size - the box's visible size
 * @param {number} margin
 * @returns {number} the change in scroll position; 0 if the span is already in view
 */
const scoreScrollDelta = (start, end, size, margin) => {
    if (start < margin) return start - margin;
    if (end > size - margin) return Math.min(end - size + margin, start - margin);
    return 0;
};

/**
 * How long to wait before drawing again, given how long the last drawing took.
 * @param {number} lastDrawMs
 * @returns {number} milliseconds
 */
const scoreRenderDelay = lastDrawMs =>
    Math.max(ScoreWidget.RENDER_DELAY, ScoreWidget.RENDER_PAUSE * lastDrawMs);

/**
 * Where each drum sits on the drum staff, by its notation symbol (getDrumSymbol),
 * after common drum notation: kick low, snare in the middle, toms around it,
 * and cymbals and bells above with x note heads.
 */
const SCORE_DRUM_PLACES = {
    bd: "F4",
    tomfl: "A4",
    sn: "C5",
    tomml: "D5",
    tomh: "E5",
    rb: "F5",
    hh: "G5",
    cymca: "A5",
    cb: "B5",
    tri: "C6"
};
// How the exporter writes the places that get x note heads: F5 to C6.
const SCORE_DRUM_CROSSES = new Set(["f", "g", "a", "b", "c'"]);

/**
 * Whether a turtle played any pitches, not only rests and drums.
 * @param {Array} staged - one turtle's notationStaging
 * @returns {boolean}
 */
const scoreHasPitches = staged =>
    (staged || []).some(
        entry =>
            Array.isArray(entry) &&
            (Array.isArray(entry[0]) ? entry[0] : [entry[0]]).some(
                note => typeof note === "number" || (typeof note === "string" && !/^r$/i.test(note))
            )
    );

/**
 * How high a turtle played on average, in semitones (A4 is 57), to tell which
 * of two voices on a staff is the higher one.
 * @param {Array} staged - one turtle's notationStaging
 * @returns {number|null} null if it played no pitches
 */
const scorePitchHeight = staged => {
    const ALTER = { "♯": 1, "#": 1, "♭": -1, "b": -1, "𝄪": 2, "x": 2, "𝄫": -2 };
    const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    let total = 0;
    let count = 0;
    for (const entry of staged || []) {
        if (!Array.isArray(entry)) continue;
        for (const note of Array.isArray(entry[0]) ? entry[0] : [entry[0]]) {
            if (typeof note === "number" && note > 0) {
                total += 57 + 12 * Math.log2(note / 440);
                count += 1;
                continue;
            }
            const match = typeof note === "string" && note.match(/^([A-G])(\D*)(-?\d+)$/i);
            if (!match) continue;
            const alter = [...match[2]].reduce((sum, mark) => sum + (ALTER[mark] || 0), 0);
            total += 12 * Number(match[3]) + STEPS[match[1].toUpperCase()] + alter;
            count += 1;
        }
    }
    return count > 0 ? total / count : null;
};

/**
 * A turtle's drums as a voice of their own: every staged note keeps its timing,
 * with its drums as the pitches of their places on the drum staff, or a rest.
 * @param {Array} staged - one turtle's notationStaging
 * @param {function(string): string} symbolOf - drum name to symbol (getDrumSymbol)
 * @returns {Array|null} null if the turtle played no drums
 */
const scoreDrumStaging = (staged, symbolOf) => {
    let drummed = false;
    const voice = (staged || []).map(entry => {
        if (!Array.isArray(entry)) return entry;
        const drums = Array.isArray(entry[7]) ? entry[7] : [];
        const places = [
            ...new Set(drums.map(name => SCORE_DRUM_PLACES[symbolOf(name)] || SCORE_DRUM_PLACES.hh))
        ];
        if (places.length > 0) drummed = true;
        const copy = entry.slice();
        copy[0] = places.length > 0 ? places : ["R"];
        copy[7] = null;
        return copy;
    });
    return drummed ? voice : null;
};

/**
 * Rewrites the notes of one voice of ABC, leaving fields, comments, annotations,
 * decorations and inline fields as they are.
 * @param {string} text
 * @param {function(string, string, boolean): string} change - gets a note's
 *     accidental ("" for none), the note or "z" for a rest, and whether it is
 *     inside a chord; returns what to write instead
 * @returns {string}
 */
const scoreMapNotes = (text, change) =>
    text
        .split("\n")
        .map(line => {
            if (/^[A-Za-z]:|^%/.test(line)) return line;
            let inChord = false;
            return line.replace(
                /("[^"]*"|![^!]*!|\[[A-Za-z]:[^\]]*\])|(\[)|(\])|([=^_]*)([A-Ga-g][',]*|z)/g,
                (match, kept, open, close, accidental, note) => {
                    if (kept) return kept;
                    if (open) inChord = true;
                    if (close) inChord = false;
                    if (open || close) return match;
                    return change(accidental, note, inChord);
                }
            );
        })
        .join("\n");

/**
 * Hides a voice's rests: with several voices on a staff, their rests would pile up.
 * @param {string} text - one voice of ABC
 * @returns {string}
 */
const scoreHiddenRests = text =>
    scoreMapNotes(text, (accidental, note) => (note === "z" ? "x" : accidental + note));

/**
 * Gives cymbals and bells on the drum staff x note heads, and drops the
 * accidentals a key would put on the places. abcjs only styles a note head
 * inside a chord, so a lone one becomes a chord of one.
 * @param {string} text - one drum voice of ABC
 * @returns {string}
 */
const scoreDrumHeads = text =>
    scoreMapNotes(text, (accidental, note, inChord) => {
        if (!SCORE_DRUM_CROSSES.has(note)) return note;
        return inChord ? `!style=x!${note}` : `[!style=x!${note}]`;
    });

/**
 * The exporter's ABC as one compact score: a grand staff with every turtle's
 * pitches, each voice on the treble or the bass staff, then a drum staff with
 * every turtle's drums.
 * When voices share the treble or the bass staff, the highest one has its
 * stems up and the lowest one down; any between keep automatic stems.
 * @param {string} abc - saveAbcOutput's text
 * @param {string[]} kinds - "treble", "bass" or "drums" for voice t1, t2, ...
 * @param {Array<number|null>} [heights] - scorePitchHeight of voice t1, t2, ...
 * @returns {string}
 */
const scoreCompactAbc = (abc, kinds, heights = []) => {
    const at = abc.search(/^V:/m);
    if (at < 0) return abc;
    const head = abc.slice(0, at);
    const sections = abc.slice(at).split(/^(?=V:)/m);
    const ids = { treble: [], bass: [], drums: [] };
    kinds.forEach((kind, i) => ids[kind].push(`t${i + 1}`));
    const stems = {};
    for (const kind of ["treble", "bass"]) {
        const placed = ids[kind]
            .map(id => ({ id, height: heights[Number(id.slice(1)) - 1] }))
            .filter(voice => typeof voice.height === "number")
            .sort((a, b) => b.height - a.height);
        if (placed.length < 2) continue;
        const [high, next] = placed;
        const [low, above] = [...placed].reverse();
        if (high.height !== next.height) stems[high.id] = " stem=up";
        if (low.height !== above.height) stems[low.id] = " stem=down";
    }

    const voices = sections.map(section => {
        const id = section.match(/^V:(\S+)/)[1];
        const kind = kinds[Number(id.slice(1)) - 1];
        const shared = ids[kind].length > 1;
        let text = shared ? scoreHiddenRests(section) : section;
        if (kind === "drums") text = scoreDrumHeads(text);
        const clef = { bass: " clef=bass", drums: " clef=perc" }[kind] || "";
        return text.replace(/^V:\S+/, match => match + clef + (stems[id] || ""));
    });
    const staves = [];
    if (ids.treble.length + ids.bass.length > 0) {
        // A grand staff has both staves even if one half is empty.
        for (const [kind, id, clef] of [
            ["treble", "tT", ""],
            ["bass", "tB", " clef=bass"]
        ]) {
            if (ids[kind].length === 0) {
                ids[kind].push(id);
                voices.push(`V:${id}${clef}\nK:C\nx\n`);
            }
        }
        staves.push(`{(${ids.treble.join(" ")}) | (${ids.bass.join(" ")})}`);
    }
    if (ids.drums.length > 0) staves.push(`(${ids.drums.join(" ")})`);
    return `${head}%%score ${staves.join(" ")}\n${voices.join("")}`;
};

/**
 * Where each turtle action sits on the turtle staff and how its note head
 * looks, after the Turtle/Logo clef sketch: like percussion, the place is fixed
 * per action rather than a pitch. pos counts half-spaces down from the top
 * line, so 0 is the top line and 8 the bottom one.
 */
const SCORE_TURTLE_MARKS = {
    forward: { head: "up", pos: 0 },
    back: { head: "down", pos: 1 },
    left: { head: "left", pos: 2 },
    right: { head: "right", pos: 3 },
    setheading: { head: "circle", pos: 2 },
    setxy: { head: "xy", pos: 3 },
    penup: { head: "penup", pos: 7 },
    pendown: { head: "pendown", pos: 7 }
};

/**
 * The values a turtle action shows, such as the angle in a set heading.
 * @param {string} name - block name
 * @param {Array} args - the block's evaluated arguments
 * @returns {string[]}
 */
const scoreActionValues = (name, args) => {
    const count = name === "setxy" ? 2 : name === "penup" || name === "pendown" ? 0 : 1;
    return (args || []).slice(0, count).map(value => {
        const number = Number(value);
        return Number.isFinite(number) ? String(Math.round(number * 100) / 100) : String(value);
    });
};

// A note block inside a note block is staged after one of these, and sounds
// in that voice until "one voice" returns to the turtle's own.
const SCORE_VOICE_MARKERS = {
    "one voice": 0,
    "voice one": 1,
    "voice two": 2,
    "voice three": 3,
    "voice four": 4
};

/**
 * Which voice each staged note sounds in: 0 for the turtle's own, or the
 * voice a note nested in a note sounds in.
 * @param {Array} staged
 * @returns {number[]} one per staged note
 */
const scoreSubVoices = staged => {
    let voice = 0;
    const out = [];
    for (const entry of staged || []) {
        if (Array.isArray(entry)) {
            out.push(voice);
        } else if (typeof entry === "string" && entry in SCORE_VOICE_MARKERS) {
            voice = SCORE_VOICE_MARKERS[entry];
        }
    }
    return out;
};

/**
 * Puts the voices of notes nested in notes, such as [V:t1v1], on their
 * turtle's staff, after the voices already there. Left alone, abcjs gives
 * each of them a staff of its own, which moves every later turtle down.
 * @param {string} abc
 * @returns {{abc: string, nested: Object.<string, Object.<number, number>>}}
 *     the ABC, and for each turtle voice, where each of its nested voices is
 *     among the voices of its staff
 */
const scoreNestedVoices = abc => {
    const subs = {};
    for (const [, id, n] of abc.matchAll(/\[V:(t\d+)v(\d+)\]/g)) {
        (subs[id] = subs[id] || new Set()).add(Number(n));
    }
    const nested = {};
    if (Object.keys(subs).length === 0) return { abc, nested };

    const lines = abc.split("\n");
    let at = lines.findIndex(line => line.startsWith("%%score "));
    if (at === -1) {
        const ids = lines
            .filter(line => /^V:t\d+(\s|$)/.test(line))
            .map(line => line.slice(2).split(/\s/)[0]);
        at = lines.findIndex(line => line.startsWith("V:"));
        lines.splice(at, 0, "%%score " + ids.map(id => `(${id})`).join(" "));
    }
    lines[at] = lines[at].replace(/\(([^)]*)\)/g, (_group, inner) => {
        const ids = inner.split(/\s+/).filter(Boolean);
        const added = [];
        for (const id of ids) {
            for (const n of [...(subs[id] || [])].sort((a, b) => a - b)) {
                nested[id] = nested[id] || {};
                nested[id][n] = ids.length + added.length;
                added.push(`${id}v${n}`);
            }
        }
        return `(${ids.concat(added).join(" ")})`;
    });
    return { abc: lines.join("\n"), nested };
};

/**
 * Which voice each character of the ABC text is in, from its V: lines and
 * inline [V:] switches. abcjs keeps each note's place in the text, but may move
 * a voice to another staff index when it comes back from a nested note.
 * @param {string} abc
 * @returns {function(number): (string|null)} the voice id at a character
 */
const scoreVoiceAt = abc => {
    const marks = [];
    for (const m of abc.matchAll(/^V:(\S+)|\[V:([^\]\s]+)/gm)) {
        marks.push({ at: m.index, id: m[1] || m[2] });
    }
    return char => {
        let id = null;
        for (const mark of marks) {
            if (mark.at > char) break;
            id = mark.id;
        }
        return id;
    };
};

const SVG_NS = "http://www.w3.org/2000/svg";

/**
 * @param {string} tag
 * @param {Object.<string, (string|number)>} attributes
 * @returns {SVGElement}
 */
const scoreSvg = (tag, attributes) => {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
    return el;
};

class ScoreWidget {
    static ICONSIZE = 32;
    static MINWIDTH = 760;
    static NOTE_SPACING = 34;
    static COLOR = "#2196F3";
    static ZOOMS = [0.6, 0.8, 1, 1.25, 1.5, 2, 2.5];
    static DEFAULT_ZOOM = 4;
    static RENDER_DELAY = 100;
    // A big score takes long to draw; between drawings, wait this many times as
    // long, so drawing never holds up the music.
    static RENDER_PAUSE = 3;
    // Room under a turtle's music for its turtle staff, in abcjs spacing units.
    static TURTLE_ROOM = 44;
    // In the compact view each turtle has a color, in turtle order.
    static TURTLE_COLORS = [
        "#1E88E5",
        "#E53935",
        "#43A047",
        "#8E24AA",
        "#FB8C00",
        "#00897B",
        "#D81B60",
        "#6D4C41",
        "#3949AB",
        "#7CB342"
    ];
    // The glow around the notes sounding now, in the compact view.
    static PLAYING_GLOW = "drop-shadow(0 0 2px #FFC400) drop-shadow(0 0 2px #FFC400)";

    /**
     * @param {object} activity
     */
    constructor(activity) {
        this.activity = activity;
        this.logo = activity.logo;

        // turtle id -> SVG element groups of its drawn notes, in staging order
        this._notesByTurtle = {};
        // turtle id -> how many staged notes the current run has played
        this._played = {};
        // turtle id -> the staging array those notes were counted in
        this._playedStaging = {};
        // turtle id -> [from, to): the staged notes sounding now
        this._current = {};
        // turtle id -> { staged, list }: the actions of the run whose staging
        // array is `staged`, each with the index of the note it belongs to
        this._actions = {};
        // turtle id -> note index -> SVG groups of that note's actions
        this._actionMarks = {};
        // turtle id -> its color in the compact view
        this._colors = {};
        this._lastTurtle = null;
        this._follow = true;
        // All turtles on one grand staff, one drum staff and one turtle staff,
        // or each turtle on its own staff.
        this._compact = true;
        // Whether the compact view gives each turtle its own color, or is black.
        this._colored = true;
        this._zoom = ScoreWidget.DEFAULT_ZOOM;
        this._renderTimer = null;
        this._lastDrawMs = 0;
        this._rendering = false;
        this._renderAgain = false;
        this._closed = false;

        this.widgetWindow = window.widgetWindows.windowFor(this, "score", "score");
        this.widgetWindow.clear();
        this.widgetWindow.show();
        announceToScreenReader(_("Score opened"));

        this.widgetWindow.onclose = () => {
            this._closed = true;
            this._renderAgain = false;
            clearTimeout(this._renderTimer);
            if (this.logo.scoreWidget === this) {
                this.logo.scoreWidget = null;
            }
            announceToScreenReader(_("Score closed"));
            this.widgetWindow.destroy();
        };

        this.widgetWindow.addButton("play-button.svg", ScoreWidget.ICONSIZE, _("Play")).onclick =
            () => this._play();
        this.widgetWindow.addButton("stop-button.svg", ScoreWidget.ICONSIZE, _("Stop")).onclick =
            () => this.activity._doHardStopButton();
        this._followButton = this.widgetWindow.addButton(
            "scroll-lock-button.svg",
            ScoreWidget.ICONSIZE,
            _("Stop following the playhead")
        );
        this._followButton.onclick = () => this._toggleFollow();
        this.widgetWindow.addButton(
            "bigger-button.svg",
            ScoreWidget.ICONSIZE,
            _("Zoom in")
        ).onclick = () => this._setZoom(this._zoom + 1);
        this.widgetWindow.addButton(
            "smaller-button.svg",
            ScoreWidget.ICONSIZE,
            _("Zoom out")
        ).onclick = () => this._setZoom(this._zoom - 1);
        this.widgetWindow.addButton(
            "expand-button.svg",
            ScoreWidget.ICONSIZE,
            _("Show each turtle on its own staff")
        ).onclick = () => this._toggleCompact();
        this.widgetWindow.addButton(
            "palette-button.svg",
            ScoreWidget.ICONSIZE,
            _("Show the score in black and white")
        ).onclick = () => this._toggleColors();

        this._paper = document.createElement("div");
        this._paper.style.background = "#fff";
        // abcjs draws in the inherited text color, which is pale in widget windows.
        this._paper.style.color = "#000";
        this._paper.style.padding = "8px";
        this._paper.style.boxSizing = "border-box";
        this._paper.style.width = ScoreWidget.MINWIDTH + "px";
        this._paper.style.maxWidth = "80vw";
        this._paper.style.maxHeight = "60vh";
        // Fill the window down to the bottom of the toolbar, not just the staves.
        this._paper.style.height = "100%";
        this._paper.style.overflow = "auto";
        this._paper.addEventListener("scroll", () => this._shadePinnedClefs());
        // The turtle labels stay at the left edge while the music scrolls under them.
        this._labels = document.createElement("div");
        this._labels.style.position = "sticky";
        this._labels.style.left = "0";
        this._labels.style.height = "0";
        this._labels.style.zIndex = "1";
        this._paper.appendChild(this._labels);
        // In the compact view, which color is which turtle.
        this._legend = document.createElement("div");
        this._legend.style.position = "sticky";
        this._legend.style.left = "0";
        this._legend.style.display = "flex";
        this._legend.style.flexWrap = "wrap";
        this._legend.style.gap = "2px 12px";
        this._legend.style.font = "bold 12px sans-serif";
        this._legend.style.padding = "2px 6px";
        this._legend.style.boxSizing = "border-box";
        this._paper.appendChild(this._legend);
        // abcjs restyles the element it draws into, so it gets one of its own.
        this._sheet = document.createElement("div");
        this._paper.appendChild(this._sheet);
        const body = this.widgetWindow.getWidgetBody();
        body.appendChild(this._paper);

        this.widgetWindow.sendToCenter();
        // Widget windows have a minimum height; fill all of it, not just the
        // height of the toolbar.
        const frame = this.widgetWindow.getWidgetFrame();
        const room = frame.getBoundingClientRect().bottom - body.getBoundingClientRect().top;
        this._paper.style.minHeight = Math.max(0, Math.floor(room)) + "px";
        // Notes played while the widget loaded have sounded already.
        const staging = this.logo.notation.notationStaging || {};
        for (const [t, staged] of Object.entries(staging)) {
            if (!Array.isArray(staged)) continue;
            this._playedStaging[t] = staged;
            this._played[t] = staged.filter(Array.isArray).length;
        }
        this._addPendingMoves();
        this._render();
    }

    /**
     * Adds the moves logo kept for this run while the widget was loading.
     */
    _addPendingMoves() {
        const pending = this.logo.scorePendingMoves || [];
        this.logo.scorePendingMoves = [];
        for (const move of pending) {
            // A move of an earlier run belongs to staging that is gone.
            if (this.logo.notation.notationStaging[move.turtle] !== move.staged) continue;
            this.turtleAction(move.turtle, move.name, move.args, move.inNote, move.upTo);
        }
    }

    _play() {
        // The same as the main Play button, which waits for blocks still loading.
        this.activity._doFastButton();
    }

    _toggleFollow() {
        this._follow = !this._follow;
        this.widgetWindow.modifyButton(
            2,
            this._follow ? "scroll-lock-button.svg" : "scroll-unlock-button.svg",
            ScoreWidget.ICONSIZE,
            this._follow ? _("Stop following the playhead") : _("Follow the playhead")
        );
        if (this._follow && this._playhead) this._scrollTo(this._playhead);
    }

    _toggleCompact() {
        this._compact = !this._compact;
        this.widgetWindow.modifyButton(
            5,
            this._compact ? "expand-button.svg" : "collapse-button.svg",
            ScoreWidget.ICONSIZE,
            this._compact
                ? _("Show each turtle on its own staff")
                : _("Show all turtles on one grand staff")
        );
        this._render();
    }

    _toggleColors() {
        this._colored = !this._colored;
        this.widgetWindow.modifyButton(
            6,
            "palette-button.svg",
            ScoreWidget.ICONSIZE,
            this._colored
                ? _("Show the score in black and white")
                : _("Show each turtle in its own color")
        );
        this._render();
    }

    _setZoom(index) {
        const zoom = Math.max(0, Math.min(ScoreWidget.ZOOMS.length - 1, index));
        if (zoom === this._zoom) return;
        this._zoom = zoom;
        this._render();
    }

    /**
     * Called by the singer as a turtle's note sounds in a normal run.
     * @param {number} turtle
     * @param {Array} [staged] - the turtle's staging when the note was staged
     * @param {number} [counted] - how many notes were staged then
     */
    notePlayed(turtle, staged = this.logo.notation.notationStaging[turtle], counted) {
        if (!Array.isArray(staged)) return;
        // A note that sounds after its run was restarted.
        if (staged !== this.logo.notation.notationStaging[turtle]) return;

        if (counted === undefined) counted = staged.filter(Array.isArray).length;
        // Staging is a new array on every run.
        if (this._playedStaging[turtle] !== staged) {
            this._playedStaging[turtle] = staged;
            this._played[turtle] = 0;
        }
        // A note across a barline stages as tied pieces; they all sound now.
        const from = Math.min(this._played[turtle] || 0, counted - 1);
        this._played[turtle] = counted;
        this._current[turtle] = [from, counted];
        this._lastTurtle = String(turtle);
        this._scheduleRender();
    }

    /**
     * Called by logo as a turtle runs a block in a normal run. Turtle actions
     * belong to the next note the turtle plays: inside a note block they take
     * that note's time; outside one they take none and are drawn like grace
     * notes just before it.
     * @param {number} turtle
     * @param {string} name - block name
     * @param {Array} args - the block's evaluated arguments
     * @param {boolean} inNote - whether the block is inside a note block
     * @param {number} [upTo] - how much was staged when it ran, if not now
     */
    turtleAction(turtle, name, args, inNote, upTo) {
        if (!(name in SCORE_TURTLE_MARKS)) return;
        const staged = this.logo.notation.notationStaging[turtle];
        if (!Array.isArray(staged)) return;
        const before = upTo === undefined ? staged : staged.slice(0, upTo);
        // Staging is a new array on every run.
        if (!this._actions[turtle] || this._actions[turtle].staged !== staged) {
            this._actions[turtle] = { staged, list: [] };
        }
        this._actions[turtle].list.push({
            index: before.filter(Array.isArray).length,
            name,
            values: scoreActionValues(name, args),
            inNote: Boolean(inNote)
        });
        this._scheduleRender();
    }

    /**
     * The current run's actions for a turtle.
     * @param {string} turtle
     * @returns {Array}
     */
    _actionsOf(turtle) {
        const actions = this._actions[turtle];
        const staged = this.logo.notation.notationStaging[turtle];
        return actions && actions.staged === staged ? actions.list : [];
    }

    _scheduleRender() {
        if (this._renderTimer !== null) return;
        // Drawing waits a moment so a burst of notes is drawn once, off the
        // singer's path.
        this._renderTimer = setTimeout(() => {
            this._renderTimer = null;
            this._render();
        }, scoreRenderDelay(this._lastDrawMs));
    }

    /**
     * Draws everything staged so far, one line per turtle.
     * @returns {Promise<void>}
     */
    async _render() {
        if (this._closed) return;
        if (this._rendering) {
            this._renderAgain = true;
            return;
        }
        this._rendering = true;
        const started = Date.now();
        try {
            await this._draw();
        } catch (e) {
            console.error("Error drawing the score: ", e);
        } finally {
            this._lastDrawMs = Date.now() - started;
            this._rendering = false;
        }
        if (this._renderAgain) {
            this._renderAgain = false;
            this._render();
        }
    }

    async _draw() {
        const staging = this.logo.notation.notationStaging;
        const turtles = scoreVoiceTurtles(staging);
        if (turtles.length === 0) {
            this._svg = null;
            this._playhead = null;
            this._notesByTurtle = {};
            this._labels.replaceChildren();
            this._legend.replaceChildren();
            this._sheet.textContent = _("Press Play to see the score here.");
            return;
        }

        const labels = turtles.map((t, voice) => {
            const turtle = this.activity.turtles.ithTurtle(Number(t));
            const instruments = turtle && turtle.singer && turtle.singer.instrumentNames;
            const instrument =
                Array.isArray(instruments) && instruments.length > 0
                    ? last(instruments)
                    : DEFAULTVOICE;
            // A turtle is named after its start block until the user renames it.
            const named = turtle && turtle.name && turtle.name !== "start";
            const name = named ? turtle.name : `${_("turtle")} ${voice + 1}`;
            return scoreVoiceLabel(name, _(instrument));
        });
        this._colors = {};
        if (this._colored) {
            turtles.forEach((t, voice) => {
                const colors = ScoreWidget.TURTLE_COLORS;
                this._colors[t] = colors[voice % colors.length];
            });
        }

        const moving = turtles.map(t => this._actionsOf(t).length > 0);
        const turtleRoom = moving.some(Boolean) ? ScoreWidget.TURTLE_ROOM : 0;
        // Which staff and which voice on it each turtle's notes are drawn in.
        let voices;
        let abc;
        if (this._compact) {
            // One grand staff for every turtle's pitches, one drum staff for
            // every turtle's drums, and one turtle staff under them.
            const parts = {};
            const kinds = [];
            const heights = [];
            const placed = [];
            for (const t of turtles) {
                // A turtle that only rests still needs its time, for its moves.
                const onlyRests =
                    !scoreDrumStaging(staging[t], getDrumSymbol) && staging[t].some(Array.isArray);
                if (!scoreHasPitches(staging[t]) && !onlyRests) continue;
                parts[t] = staging[t];
                kinds.push(scoreVoiceIsLow(staging[t]) ? "bass" : "treble");
                heights.push(scorePitchHeight(staging[t]));
                placed.push(t);
            }
            for (const t of turtles) {
                const drums = scoreDrumStaging(staging[t], getDrumSymbol);
                if (!drums) continue;
                // Not a number, so the exporter writes it after the turtles.
                parts[`${t}~drums`] = drums;
                kinds.push("drums");
                heights.push(null);
                placed.push(t);
            }
            const grand = kinds.some(kind => kind !== "drums");
            const staffOf = { treble: 0, bass: 1, drums: grand ? 2 : 0 };
            const seen = { treble: 0, bass: 0, drums: 0 };
            voices = kinds.map((kind, i) => ({
                turtle: placed[i],
                staff: staffOf[kind],
                voice: seen[kind]++,
                id: `t${i + 1}`,
                staged: kind === "drums" ? parts[`${placed[i]}~drums`] : parts[placed[i]]
            }));
            abc =
                "%%continueall\n" +
                scoreCompactAbc(scoreWithoutTitles(this._exportAbc(parts)), kinds, heights);
            this._labels.replaceChildren();
            if (this._colored) {
                this._showLegend(turtles, labels);
            } else {
                this._legend.replaceChildren();
            }
        } else {
            // One unbroken line per turtle, which scrolls sideways, with room above
            // each staff for its label and below it for a turtle staff.
            // A turtle that only plays drums gets a drum staff; the exporter
            // would write its hits as rests.
            const parts = {};
            const drumOnly = turtles.map(t => {
                const drums = scoreDrumStaging(staging[t], getDrumSymbol);
                const only = Boolean(drums) && !scoreHasPitches(staging[t]);
                parts[t] = only ? drums : staging[t];
                return only;
            });
            const fields = turtles.map((t, i) => {
                if (drumOnly[i]) return "clef=perc";
                return scoreVoiceIsLow(staging[t]) ? "clef=bass" : "";
            });
            voices = turtles.map((t, i) => ({
                turtle: t,
                staff: i,
                voice: 0,
                id: `t${i + 1}`,
                staged: parts[t]
            }));
            const lanes = scoreWithVoiceFields(scoreWithoutTitles(this._exportAbc(parts)), fields)
                .split(/^(?=V:)/m)
                .map(section => {
                    const id = section.match(/^V:t(\d+)/);
                    return id && drumOnly[Number(id[1]) - 1] ? scoreDrumHeads(section) : section;
                })
                .join("");
            abc = `%%continueall\n%%sysstaffsep ${56 + turtleRoom}\n` + lanes;
            this._legend.replaceChildren();
        }

        const grouped = scoreNestedVoices(abc);
        abc = grouped.abc;
        for (const voice of voices) voice.nested = grouped.nested[voice.id] || {};

        const scale = ScoreWidget.ZOOMS[this._zoom];
        // Moves that take no time are drawn between notes, so they need room too.
        const longest = Math.max(
            ...turtles.map(
                t =>
                    staging[t].filter(Array.isArray).length +
                    3 * this._actionsOf(t).filter(a => !a.inNote).length
            )
        );
        await ensureABCJS();
        // The window may have been closed while abcjs loaded.
        if (this._closed) return;
        // Emptying the sheet scrolls the window back to the start; keep the reader's place.
        const scrolled = this._paper.scrollLeft;
        this._sheet.textContent = "";
        const tune = ABCJS.renderAbc(this._sheet, abc, {
            add_classes: true,
            scale,
            // The compact view's legend sits above the music, not in it.
            paddingtop: this._compact ? 8 : 24,
            // _fitHeight makes room for whatever is drawn under the music.
            paddingbottom: 16,
            staffwidth: scoreStaffWidth(longest, (this._paper.clientWidth - 40) / scale)
        })[0];

        this._svg = this._sheet.querySelector("svg");
        // abcjs clips its element to the window; let it be as wide as the music so
        // the window scrolls sideways instead.
        this._sheet.style.width = this._sheet.scrollWidth + "px";
        this._paper.scrollLeft = scrolled;
        if (!this._compact) this._placeLabels(labels);
        this._playhead = null;
        this._collectNotes(tune, voices, abc);

        this._actionMarks = {};
        // Measure every staff before adding any turtle staff: each addition makes
        // the next measurement lay out the whole score again.
        if (this._compact) {
            const box = this._bottomStaffBox();
            const xs = {};
            for (const [voice, t] of turtles.entries()) {
                if (moving[voice] && box) xs[t] = this._noteXs(t);
            }
            if (box && Object.keys(xs).length > 0) {
                const { group, yOf, gap } = this._turtleStaff(box);
                for (const t of Object.keys(xs)) {
                    this._drawTurtleMarks(t, group, box, xs[t], yOf, gap, this._colors[t]);
                }
                this._svg.appendChild(group);
            }
        } else {
            const measured = turtles.map((t, voice) =>
                moving[voice] ? this._measureStaff(t, voice) : null
            );
            turtles.forEach((t, voice) => {
                if (measured[voice]) {
                    this._svg.appendChild(this._drawTurtleStaff(t, measured[voice]));
                }
            });
        }
        this._fitHeight(scale);
        this._pinClefs();
        this._showCurrent();
    }

    /**
     * Makes the drawing as tall as everything in it, turtle staves included.
     * abcjs zooms with a CSS transform but sizes its element to the unzoomed
     * drawing, which would cut off the bottom of a zoomed score.
     * @param {number} scale - the zoom
     */
    _fitHeight(scale) {
        if (typeof this._svg.getBBox !== "function") return;
        const drawn = this._svg.getBBox();
        const height = drawn.y + drawn.height + 16;
        this._svg.setAttribute("height", height);
        this._sheet.style.height = height * scale + "px";
    }

    /**
     * Runs the ABC exporter on the given staging. saveAbcOutput also stores its
     * text on logo for the exporters; this view must leave that, the staging and
     * the exporter's per-turtle text as they were.
     * @param {Object.<string, Array>} parts - staging to export, by turtle id
     * @returns {string}
     */
    _exportAbc(parts) {
        const notation = this.logo.notation;
        const staging = notation.notationStaging;
        const savedOutput = this.logo.notationOutput;
        const savedWarnings = this.logo.abcExportWarnings;
        const notes = this.logo.notationNotes;
        const savedNotes = notes ? { ...notes } : null;
        // Setting the staging drops text that is waiting for the run's next note.
        const savedMarkup = notation._markup;
        notation.notationStaging = parts;
        try {
            return saveAbcOutput(this.activity);
        } finally {
            notation.notationStaging = staging;
            notation._markup = savedMarkup;
            this.logo.notationOutput = savedOutput;
            this.logo.abcExportWarnings = savedWarnings;
            if (savedNotes) {
                for (const key of Object.keys(notes)) {
                    if (!(key in savedNotes)) delete notes[key];
                }
                Object.assign(notes, savedNotes);
            }
        }
    }

    /**
     * Finds each turtle's drawn notes in abcjs's layout. A turtle can have notes
     * in two voices, its pitches and its drums; both belong to the same staged note.
     * Notes nested in notes are in voices of their own on the turtle's staff.
     * @param {object} tune - from ABCJS.renderAbc
     * @param {Array<{turtle: string, id: string, staged: Array,
     *     nested: Object.<number, number>}>} voices
     * @param {string} abc - the ABC that was drawn
     */
    _collectNotes(tune, voices, abc) {
        this._notesByTurtle = {};
        // turtle id -> per note, where abcjs placed it, for notes with nothing drawn
        this._placedXs = {};
        // Each voice's notes, in the order they are written.
        const voiceAt = scoreVoiceAt(abc);
        const written = {};
        for (const line of tune.lines) {
            for (const drawn of line.staff || []) {
                for (const els of drawn.voices || []) {
                    for (const el of els) {
                        if (el.el_type !== "note") continue;
                        const id = voiceAt(el.startChar);
                        (written[id] = written[id] || []).push(el);
                    }
                }
            }
        }
        const drawnIn = id =>
            (written[id] || [])
                .sort((a, b) => a.startChar - b.startChar)
                .map(el => ({
                    els: (el.abselem && el.abselem.elemset) || [],
                    x: el.abselem && typeof el.abselem.x === "number" ? el.abselem.x : null
                }));
        for (const { turtle, id, staged, nested = {} } of voices) {
            const byVoice = { 0: drawnIn(id) };
            for (const n of Object.keys(nested)) byVoice[n] = drawnIn(`${id}v${n}`);
            // Put them back in staged order. Without staging, there is just the one voice.
            const order = staged ? scoreSubVoices(staged) : byVoice[0].map(() => 0);
            const next = {};
            const notes = [];
            const xs = [];
            for (const n of order) {
                const i = next[n] || 0;
                next[n] = i + 1;
                const placed = (byVoice[n] || [])[i];
                notes.push(placed ? placed.els : []);
                xs.push(placed ? placed.x : null);
            }
            const had = this._notesByTurtle[turtle];
            const hadXs = this._placedXs[turtle];
            if (had) {
                const count = Math.max(had.length, notes.length);
                this._notesByTurtle[turtle] = Array.from({ length: count }, (_unused, i) =>
                    (had[i] || []).concat(notes[i] || [])
                );
                this._placedXs[turtle] = Array.from(
                    { length: count },
                    (_unused, i) => hadXs[i] ?? xs[i] ?? null
                );
            } else {
                this._notesByTurtle[turtle] = notes;
                this._placedXs[turtle] = xs;
            }
        }
        if (!this._compact) return;
        for (const [turtle, notes] of Object.entries(this._notesByTurtle)) {
            if (!this._colors[turtle]) continue;
            for (const els of notes) {
                for (const el of els) el.setAttribute("fill", this._colors[turtle]);
            }
        }
    }

    /**
     * Where each of a turtle's notes starts: its first drawn element, or where
     * abcjs placed a note with nothing drawn, such as a hidden rest.
     * @param {string} turtle
     * @returns {Array<number|null>}
     */
    _noteXs(turtle) {
        const placed = (this._placedXs && this._placedXs[turtle]) || [];
        return (this._notesByTurtle[turtle] || []).map((els, i) => {
            const el = els[0];
            if (el && typeof el.getBBox === "function") return el.getBBox().x;
            return placed[i] ?? null;
        });
    }

    /**
     * The lowest staff of the score, which the compact view's turtle staff goes under.
     * @returns {object|null} its bounding box
     */
    _bottomStaffBox() {
        let bottom = null;
        for (const staff of this._svg.querySelectorAll(".abcjs-staff")) {
            if (typeof staff.getBBox !== "function") continue;
            const box = staff.getBBox();
            if (!bottom || box.y > bottom.y) bottom = box;
        }
        return bottom;
    }

    /**
     * In the compact view: which color is which turtle.
     * @param {string[]} turtles
     * @param {string[]} labels
     */
    _showLegend(turtles, labels) {
        this._legend.style.width = this._paper.clientWidth - 16 + "px";
        this._legend.replaceChildren(
            ...turtles.map((t, voice) => {
                const entry = document.createElement("span");
                entry.style.color = this._colors[t];
                entry.style.whiteSpace = "nowrap";
                entry.textContent = "● " + labels[voice];
                return entry;
            })
        );
    }

    /**
     * Keeps the clefs in view while the music scrolls: a copy of the start of
     * each staff, up to just past its clef, stays at the left edge under the labels.
     */
    _pinClefs() {
        const old = this._labels.querySelector(".score-pinned-clefs");
        if (old) old.remove();
        const clefs = [
            ...this._svg.querySelectorAll(".abcjs-clef"),
            ...this._svg.querySelectorAll(".score-turtle-clef")
        ];
        if (clefs.length === 0 || typeof this._svg.getBBox !== "function") return;

        const right = Math.max(...clefs.map(clef => clef.getBBox().x + clef.getBBox().width));
        const size = this._svg.getBoundingClientRect();
        // abcjs zooms with a CSS transform, so its width and height are in drawing units.
        const unitsWide = Number(this._svg.getAttribute("width")) || size.width;
        const unitsHigh = Number(this._svg.getAttribute("height")) || size.height;
        const pxPerUnit = size.width / unitsWide;
        const width = right + 4;

        const pin = scoreSvg("svg", {
            class: "score-pinned-clefs",
            width: width * pxPerUnit,
            height: size.height,
            viewBox: `0 0 ${width} ${unitsHigh}`
        });
        pin.style.position = "absolute";
        pin.style.left = "0";
        pin.style.top = "0";
        pin.style.background = "#fff";
        pin.style.color = "#000";
        // Staff lines and clefs only; the notes and moves stay in the music.
        for (const el of this._svg.querySelectorAll(
            ".abcjs-staff, .abcjs-clef, .abcjs-brace, .score-turtle-lines, .score-turtle-clef"
        )) {
            pin.appendChild(el.cloneNode(true));
        }
        this._labels.prepend(pin);

        // Lay the copy exactly over the real staves. Sideways it can only be
        // measured before the music scrolls; after that the copy sits at the edge.
        const placed = pin.getBoundingClientRect();
        if (this._paper.scrollLeft === 0) this._pinLeft = size.left - placed.left;
        pin.style.left = (this._pinLeft || 0) + "px";
        pin.style.top = size.top - placed.top + "px";
        this._shadePinnedClefs();
    }

    /**
     * Once the music has scrolled under the pinned clefs, covers the window's
     * padding beside them and shades their edge.
     */
    _shadePinnedClefs() {
        const pin = this._labels.querySelector(".score-pinned-clefs");
        if (!pin) return;
        pin.style.boxShadow =
            this._paper.scrollLeft > 0
                ? "-8px 0 0 #fff, 3px 0 4px -2px rgba(0, 0, 0, 0.25)"
                : "none";
    }

    /**
     * Where a turtle's music staff and each of its notes sit in the drawing.
     * @param {string} turtle
     * @param {number} voice
     * @returns {{box: Object, xs: Array<number|null>}|null}
     */
    _measureStaff(turtle, voice) {
        const music = this._svg.querySelector(`.abcjs-staff.abcjs-v${voice}`);
        if (!music || typeof music.getBBox !== "function") return null;
        return { box: music.getBBox(), xs: this._noteXs(turtle) };
    }

    /**
     * Draws a turtle's actions on a five-line turtle staff under its music.
     * @param {string} turtle
     * @param {{box: Object, xs: Array<number|null>}} measured - from _measureStaff
     * @returns {SVGGElement}
     */
    _drawTurtleStaff(turtle, { box, xs }) {
        const { group, yOf, gap } = this._turtleStaff(box);
        this._drawTurtleMarks(turtle, group, box, xs, yOf, gap, null);
        return group;
    }

    /**
     * An empty five-line turtle staff, with its clef, under a staff of music.
     * @param {object} box - the music staff's bounding box
     * @returns {{group: SVGGElement, yOf: function(number): number, gap: number}}
     */
    _turtleStaff(box) {
        const gap = box.height / 4;
        // Leave room under the music for low notes on ledger lines.
        const top = box.y + box.height + gap * 5;
        const yOf = pos => top + (pos * gap) / 2;

        const group = scoreSvg("g", { class: "score-turtle-staff" });
        const lines = scoreSvg("g", { class: "score-turtle-lines" });
        group.appendChild(lines);
        for (let line = 0; line < 5; line++) {
            lines.appendChild(
                scoreSvg("line", {
                    "x1": box.x,
                    "x2": box.x + box.width,
                    "y1": yOf(line * 2),
                    "y2": yOf(line * 2),
                    "stroke": "#000",
                    "stroke-width": 0.7
                })
            );
        }
        group.appendChild(this._turtleClef(box.x + gap * 1.8, yOf(4), gap));
        return { group, yOf, gap };
    }

    /**
     * Draws a turtle's actions on a turtle staff, each at its note.
     * @param {string} turtle
     * @param {SVGGElement} group - the turtle staff
     * @param {object} box - the bounding box of the music staff above it
     * @param {Array<number|null>} xs - where each of the turtle's notes starts
     * @param {function(number): number} yOf - staff position to y
     * @param {number} gap - distance between staff lines
     * @param {string|null} color - the turtle's color, or null for black
     */
    _drawTurtleMarks(turtle, group, box, xs, yOf, gap, color) {
        const count = xs.length;
        const xOf = i => (i < count ? xs[i] : null);
        const lastX = count > 0 ? xOf(count - 1) : box.x + gap * 6;

        // Actions grouped by the note they belong to.
        const byNote = new Map();
        for (const action of this._actionsOf(turtle)) {
            const index = Math.min(action.index, count);
            if (!byNote.has(index)) byNote.set(index, []);
            byNote.get(index).push(action);
        }
        const marks = {};
        for (const [index, actions] of byNote) {
            const noteX = index < count ? xOf(index) : lastX + gap * 5;
            if (noteX === null) continue;
            const during = actions.filter(a => a.inNote);
            // Actions outside a note take no time, like grace notes before it.
            const before = actions.filter(a => !a.inNote);
            const drawn = [];
            // Spread them between the previous note's moves (or the clef) and this note.
            const prevX = index > 0 ? xOf(index - 1) : null;
            const start = prevX === null ? box.x + gap * 4 : prevX + gap * 3;
            const end = noteX - gap * 0.5;
            const step = Math.min(gap * 3, (end - start) / before.length);
            before.forEach((action, k) => {
                const x = end - step * (before.length - k);
                drawn.push(this._turtleMark(action, x, yOf, gap, 0.65));
            });
            during.forEach((action, k) => {
                drawn.push(this._turtleMark(action, noteX + gap * 3 * k, yOf, gap, 1));
            });
            for (const mark of drawn) {
                if (color) {
                    mark.setAttribute("fill", color);
                    mark.setAttribute("stroke", color);
                }
                group.appendChild(mark);
            }
            marks[index] = drawn;
        }
        this._actionMarks[turtle] = marks;
    }

    /**
     * The turtle clef: a small turtle seen from above, head up.
     */
    _turtleClef(x, y, gap) {
        const clef = scoreSvg("g", { class: "score-turtle-clef", fill: "#000", stroke: "#000" });
        clef.appendChild(scoreSvg("ellipse", { cx: x, cy: y, rx: gap * 1.1, ry: gap * 1.5 }));
        clef.appendChild(scoreSvg("circle", { cx: x, cy: y - gap * 2, r: gap * 0.5 }));
        for (const [dx, dy] of [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1]
        ]) {
            clef.appendChild(
                scoreSvg("line", {
                    "x1": x + dx * gap * 0.8,
                    "y1": y + dy * gap * 0.9,
                    "x2": x + dx * gap * 1.6,
                    "y2": y + dy * gap * 1.5,
                    "stroke-width": gap * 0.35,
                    "stroke-linecap": "round"
                })
            );
        }
        return clef;
    }

    /**
     * One turtle action as a note on the turtle staff.
     * @param {object} action - { name, values }
     * @param {number} x - left edge of the note head
     * @param {function(number): number} yOf - staff position to y
     * @param {number} gap - distance between staff lines
     * @param {number} size - 1 for a normal note, smaller for one that takes no time
     * @returns {SVGElement}
     */
    _turtleMark(action, x, yOf, gap, size) {
        const { head, pos } = SCORE_TURTLE_MARKS[action.name];
        const g = gap * size;
        const y = yOf(pos);
        const cx = x + g;
        const mark = scoreSvg("g", { class: "score-turtle-action", fill: "#000", stroke: "#000" });
        const title = scoreSvg("title", {});
        title.textContent = [action.name, ...action.values].join(" ");
        mark.appendChild(title);

        const stem = () =>
            mark.appendChild(
                scoreSvg("line", {
                    "x1": cx + g * 0.9,
                    "y1": y,
                    "x2": cx + g * 0.9,
                    "y2": y - g * 3.5,
                    "stroke-width": 0.8
                })
            );
        const text = (value, tx, ty, fontSize) => {
            const label = scoreSvg("text", {
                "x": tx,
                "y": ty,
                "font-size": fontSize,
                "font-family": "sans-serif",
                "text-anchor": "middle",
                "dominant-baseline": "central",
                "stroke": "none"
            });
            label.textContent = value;
            mark.appendChild(label);
        };
        const r = g * 0.9;
        const arrows = {
            up: [
                [cx, y - r],
                [cx + r, y + r * 0.7],
                [cx - r, y + r * 0.7]
            ],
            down: [
                [cx, y + r],
                [cx + r, y - r * 0.7],
                [cx - r, y - r * 0.7]
            ],
            left: [
                [cx - r, y],
                [cx + r * 0.7, y - r],
                [cx + r * 0.7, y + r]
            ],
            right: [
                [cx + r, y],
                [cx - r * 0.7, y - r],
                [cx - r * 0.7, y + r]
            ]
        };

        if (head in arrows) {
            mark.appendChild(
                scoreSvg("polygon", { points: arrows[head].map(p => p.join(",")).join(" ") })
            );
            stem();
        } else if (head === "circle") {
            // Big enough for a three-digit angle, as the sketch notes.
            const radius = g * 1.5;
            mark.appendChild(
                scoreSvg("circle", {
                    "cx": cx + radius - g,
                    "cy": y,
                    "r": radius,
                    "fill": "#fff",
                    "stroke-width": 0.9
                })
            );
            text(action.values[0] || "", cx + radius - g, y, g * 1.15);
        } else if (head === "xy") {
            const radius = g * 1.15;
            action.values.forEach((value, k) => {
                const cy = y + k * radius * 2.1;
                mark.appendChild(
                    scoreSvg("circle", { cx, cy, "r": radius, "fill": "#fff", "stroke-width": 0.9 })
                );
                text(value, cx, cy, g * 0.95);
            });
        } else {
            // Pen up or down: a pencil with an arrow beside it.
            const up = head === "penup";
            mark.appendChild(
                scoreSvg("polygon", {
                    "points": [
                        [cx - g * 0.5, y - g * 1.6],
                        [cx + g * 0.5, y - g * 1.6],
                        [cx + g * 0.5, y + g * 0.4],
                        [cx, y + g * 1.2],
                        [cx - g * 0.5, y + g * 0.4]
                    ]
                        .map(p => p.join(","))
                        .join(" "),
                    "fill": "#fff",
                    "stroke-width": 0.9
                })
            );
            const ax = cx + g * 1.4;
            const [from, to] = up ? [y + g, y - g * 1.6] : [y - g * 1.6, y + g];
            mark.appendChild(
                scoreSvg("line", { "x1": ax, "y1": from, "x2": ax, "y2": to, "stroke-width": 0.9 })
            );
            const tip = up ? -1 : 1;
            mark.appendChild(
                scoreSvg("polygon", {
                    points: [
                        [ax, to + tip * g * 0.2],
                        [ax - g * 0.45, to - tip * g * 0.5],
                        [ax + g * 0.45, to - tip * g * 0.5]
                    ]
                        .map(p => p.join(","))
                        .join(" ")
                })
            );
        }
        return mark;
    }

    /**
     * Puts each turtle's label just above its staff.
     * @param {string[]} labels - one per voice, in voice order
     */
    _placeLabels(labels) {
        const sheetTop = this._sheet.getBoundingClientRect().top;
        this._labels.replaceChildren(
            ...labels.map((text, voice) => {
                const label = document.createElement("div");
                label.textContent = text;
                label.style.position = "absolute";
                label.style.left = "0";
                label.style.whiteSpace = "nowrap";
                label.style.font = "bold 12px sans-serif";
                label.style.padding = "1px 6px";
                label.style.borderRadius = "4px";
                label.style.background = "rgba(255, 255, 255, 0.9)";
                label.style.color = ScoreWidget.COLOR;
                const staff = this._svg.querySelector(`.abcjs-staff.abcjs-v${voice}`);
                const top = staff ? staff.getBoundingClientRect().top - sheetTop : 0;
                label.style.top = Math.max(0, top - 20) + "px";
                return label;
            })
        );
    }

    /**
     * Colors the notes sounding now and puts the playhead at the latest one.
     */
    _showCurrent() {
        let anchor = null;
        // The latest turtle may be on a hidden rest; then any sounding note will do.
        let fallback = null;
        for (const t of Object.keys(this._current)) {
            const notes = this._notesByTurtle[t];
            if (!notes || notes.length === 0) continue;
            const [from, to] = this._current[t];
            for (let i = from; i < to; i++) {
                // A forever loop is drawn as one pass.
                for (const el of notes[i % notes.length]) {
                    this._light(el, false);
                    if (t === this._lastTurtle && anchor === null) anchor = el;
                    if (fallback === null) fallback = el;
                }
                // The turtle's moves for this note light with it.
                for (const mark of (this._actionMarks[t] || {})[i] || []) {
                    this._light(mark, true);
                }
            }
        }
        if (anchor || fallback) this._drawPlayhead(anchor || fallback);
    }

    /**
     * Marks a note, or a turtle's move, as sounding now. In the compact view the
     * colors tell the turtles apart, so it glows; otherwise it turns blue.
     * @param {SVGElement} el
     * @param {boolean} outlined - whether its outline changes color too
     */
    _light(el, outlined) {
        el.classList.add("score-playing");
        if (this._compact) {
            el.style.filter = ScoreWidget.PLAYING_GLOW;
            return;
        }
        el.setAttribute("fill", ScoreWidget.COLOR);
        if (outlined) el.setAttribute("stroke", ScoreWidget.COLOR);
    }

    _drawPlayhead(el) {
        if (!this._svg || typeof el.getBBox !== "function") return;
        const x = el.getBBox().x - 4;
        const music = this._svg.getBBox();
        const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
        // Blue is a turtle's color in the compact view.
        line.setAttribute("stroke", this._compact ? "#444" : ScoreWidget.COLOR);
        line.setAttribute("stroke-width", "2");
        line.setAttribute("x1", x);
        line.setAttribute("x2", x);
        line.setAttribute("y1", music.y);
        line.setAttribute("y2", music.y + music.height);
        this._svg.appendChild(line);
        this._playhead = line;
        if (this._follow) this._scrollTo(line);
    }

    _scrollTo(line) {
        const paper = this._paper.getBoundingClientRect();
        const head = line.getBoundingClientRect();
        // Keep the playhead a third of the way in, so the coming notes show.
        this._paper.scrollLeft += scoreScrollDelta(
            head.left - paper.left,
            head.right - paper.left,
            this._paper.clientWidth,
            this._paper.clientWidth / 3
        );
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        ScoreWidget,
        SCORE_TURTLE_MARKS,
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
    };
}
