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

/*
   global

   _, ColtraneMath, FILLCOLORS, DEFAULTVOICE, PREVIEWVOLUME, Tone, instruments, announceToScreenReader
 */
/*
    Globals location
     - js/widgets/ColtraneMath.js
         ColtraneMath
     - js/artwork.js
         FILLCOLORS
     - js/utils/musicutils-constants.js
         DEFAULTVOICE
     - js/logoconstants.js
         PREVIEWVOLUME
     - js/utils/utils.js
         _, announceToScreenReader
*/
/* exported ColtraneCircle */

/**
 * @file coltranecircle.js
 * @description The Coltrane circle widget: shows the pitch classes the mice
 * play on a circle while the project runs. Each note lights up as it sounds,
 * consecutive notes of a mouse are joined by a fading line, and the notes
 * sounding together form a polygon, so intervals become shapes. The circle
 * can be laid out chromatically, as the circle of fifths, or as in John
 * Coltrane's tone circle (two rings, each a whole-tone scale).
 *
 * It only reads the pitches the singer already records for the Status widget
 * (singer.pitchStatus), so it does not change how a project runs.
 */
class ColtraneCircle {
    /** AMD module dependencies for lazy loading. */
    static dependencies = ["widgets/ColtraneMath", "widgets/coltranecircle"];

    static ICONSIZE = 32;

    /** Side of the canvas, in CSS pixels, before the window is maximized. */
    static SIZE = 420;

    /** Lines kept in a mouse's trail. */
    static TRAIL = 12;

    /**
     * Milliseconds a note counts as sounding before it starts and after it
     * ends, as in the Status widget, so the gap the scheduler leaves between
     * two notes does not make the display (and screen readers) flicker.
     */
    static GRACE = 100;

    /**
     * How often the notes are read while music plays. Reading them only when a
     * frame is drawn would miss notes whenever the browser draws fewer frames
     * (a hidden or covered page, power saving).
     */
    static SAMPLE_MS = 20;

    /** Redraw interval when nothing is playing or the page is hidden. */
    static IDLE_MS = 1000;

    /** Colours for mice when the artwork palette is not loaded (tests). */
    static FALLBACK_COLORS = ["#ed001d", "#007ac9", "#00843c", "#fb5f00", "#b500e3"];

    static SVG_NS = "http://www.w3.org/2000/svg";

    static _nextUid = 0;

    // Pitch classes relative to the starting note, so Walk always begins on it.
    // From B, Giant Steps gives B, D, G, B♭, E♭, F♯, B.
    static PRESETS = {
        trail: { label: "Recorded / Axis", pcs: [0, 4, 8, 0] },
        giantSteps: { label: "Giant Steps", pcs: [0, 3, 8, 11, 4, 7, 0] },
        fifths: { label: "Circle of Fifths", pcs: [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5, 0] },
        axis: { label: "Coltrane Triad Axis", pcs: [0, 4, 8, 0] }
    };

    static WALK_MS = 450;

    /**
     * The name of a note as the project spells it, without the octave: "G#4"
     * gives "G♯", so a G♯ is not shown as A♭. Null for a frequency.
     * @param {string|number} note
     * @returns {string|null}
     */
    static spelling(note) {
        const match = typeof note === "string" && /^([A-G])([#b♯♭x𝄪𝄫]*)-?\d+$/u.exec(note);
        if (!match) return null;
        const accidentals = { "#": "♯", "b": "♭", "x": "𝄪" };
        return match[1] + [...match[2]].map(a => accidentals[a] || a).join("");
    }

    /**
     * The pitched sounds the mice are playing now, and the notes that were
     * scheduled since `seen` was last updated. Notes are scheduled a little
     * ahead of time and a short note can be replaced by the next one before it
     * starts, so new notes are reported as soon as they appear, with the time
     * they start. Pure, so it can be tested without a canvas.
     * @param {Array} turtleList - The mice (activity.turtles.turtleList).
     * @param {number} now - The time, in ms (Date.now()).
     * @param {Function} toFrequency - Note name → frequency in hertz.
     * @param {Map<number, number>} seen - The start, in turtle time, of the last
     *     note reported for each mouse; updated with the new ones.
     * @returns {{sounding: Array, scheduled: Array}} The sounds playing now
     *     ({mouse, pitchClasses, cents, names, muted, endsAt}) and the new notes
     *     ({mouse, pitchClasses, startsAt}).
     */
    static readSounds(turtleList, now, toFrequency, seen) {
        const sounding = [];
        const scheduled = [];
        (turtleList || []).forEach((tur, mouse) => {
            const singer = tur?.singer;
            // A mouse in the trash only plays notes put in the clamp of this block.
            if (!singer?.pitchStatus || (tur.inTrash && !tur.running)) {
                return;
            }
            for (const sound of singer.pitchStatus) {
                // As in the Status widget: a rest or a drum moves previousTurtleTime
                // past the last pitched notes, so they are no longer sounding.
                if (sound.start !== singer.previousTurtleTime) {
                    continue;
                }
                const pitchClasses = [];
                const cents = [];
                const names = [];
                for (const note of sound.notes || []) {
                    let hertz = null;
                    try {
                        hertz = typeof note === "number" ? note : toFrequency(note);
                    } catch (e) {
                        hertz = null;
                    }
                    const pc = ColtraneMath.frequencyToPitchClass(hertz);
                    if (pc !== null) {
                        pitchClasses.push(pc.pitchClass);
                        cents.push(pc.cents);
                        names.push(
                            ColtraneCircle.spelling(note) || ColtraneMath.NAMES[pc.pitchClass]
                        );
                    }
                }
                if (pitchClasses.length === 0) {
                    continue;
                }
                // Notes nested in a note share its start; the first one moves the trail.
                if (seen.get(mouse) !== sound.start) {
                    seen.set(mouse, sound.start);
                    scheduled.push({ mouse, pitchClasses, startsAt: sound.startsAt });
                }
                const grace = ColtraneCircle.GRACE;
                if (now >= sound.startsAt - grace && now <= sound.endsAt + grace) {
                    sounding.push({
                        mouse,
                        pitchClasses,
                        cents,
                        names,
                        muted: !!tur.muted,
                        endsAt: sound.endsAt
                    });
                }
            }
        });
        return { sounding, scheduled };
    }

    /**
     * The translated name of a shape, interval or direction from ColtraneMath.
     * The names are spelled out here so that they reach the translation files.
     * @param {string} name - The English name.
     * @returns {string}
     */
    static label(name) {
        const labels = {
            "tritone": _("tritone"),
            "augmented triad": _("augmented triad"),
            "diminished seventh": _("diminished seventh"),
            "whole-tone scale": _("whole-tone scale"),
            "chromatic scale": _("chromatic scale"),
            "unison": _("unison"),
            "minor second": _("minor second"),
            "major second": _("major second"),
            "minor third": _("minor third"),
            "major third": _("major third"),
            "perfect fourth": _("perfect fourth"),
            "up": _("up"),
            "down": _("down")
        };
        return labels[name] || name;
    }

    /**
     * How the legend names a mouse: numbered as in the Status widget, with its
     * name if it was given one (every mouse is called "start" until then).
     * @param {Array} turtleList
     * @param {number} mouse - Index in turtleList.
     * @returns {string}
     */
    static mouseLabel(turtleList, mouse) {
        const tur = turtleList[mouse];
        if (tur?.inTrash) {
            // Only notes in the clamp of the Coltrane circle block are played so.
            return _("coltrane circle");
        }
        const number = turtleList.slice(0, mouse + 1).filter(t => t && !t.inTrash).length;
        const label = _("mouse") + " " + number;
        const name = tur?.name;
        return name && name !== _("start") && name !== "start" ? label + " (" + name + ")" : label;
    }

    /**
     * The sentence the info line (and screen readers) give for the notes
     * sounding now and the last step of a single melody.
     * @param {Array<{pitchClasses: number[], cents: number[], names: string[]}>} sounding
     * @param {{semitones: number, name: string, direction: string}|null} step
     * @returns {string}
     */
    static describe(sounding, step) {
        if (sounding.length === 0) {
            return "";
        }
        const names = [];
        const all = [];
        for (const sound of sounding) {
            sound.pitchClasses.forEach((pc, i) => {
                const cents = sound.cents[i];
                const label =
                    (sound.names?.[i] || ColtraneMath.NAMES[pc]) +
                    (cents ? " (" + (cents > 0 ? "+" : "") + cents + "¢)" : "");
                if (!names.includes(label)) names.push(label);
                all.push(pc);
            });
        }
        let text = _("Now playing") + ": " + names.join(", ");
        const shape = ColtraneMath.symmetricSet(all);
        if (shape) {
            text += " — " + ColtraneCircle.label(shape.name);
        }
        if (step && step.semitones > 0) {
            text +=
                " — " +
                ColtraneCircle.label(step.name) +
                (step.direction ? " " + ColtraneCircle.label(step.direction) : "");
        }
        return text;
    }

    /**
     * @param {object} activity
     * @param {Map<object, number>} [early] - The pitchStatus entries the mice
     *     played while the widget was loading, each with its mouse, in order.
     */
    constructor(activity, early) {
        this.activity = activity;
        this.layout = "coltrane";
        this.showAxes = true;
        this._trails = new Map();
        this._seen = new Map();
        this._held = new Map();
        this._pending = [];
        this._sounding = [];
        this._lastStep = null;
        this._info = "";
        this._focusPc = null;
        this._hoverPc = null;
        this._hoverAxis = null;
        this._prevLitPcs = new Set();
        this._pendingOnsets = [];
        this._clickedSeq = [];
        this._selectedPreset = "trail";
        this._startPc = 0;
        this._walkSeq = [];
        this._walkMeta = null;
        this._walkMode = null;
        this._walkStep = -1;
        this._walkPc = null;
        this._walkInfo = "";
        this._walkTimerId = null;
        this._staticKey = "";
        this._legendKey = "";
        this._svgUid = ++ColtraneCircle._nextUid;
        this._rafId = null;
        this._timeoutId = null;
        this._sampleId = null;
        this._previewTimerId = null;
        this._previewRestore = null;
        // The block runs (and opens or clears this) a moment before the mice
        // start, so keep reading the notes for a while even if none is running yet.
        this._watchUntil = Date.now() + ColtraneCircle.IDLE_MS;
        this.closed = false;
        this._size = ColtraneCircle.SIZE;

        this._draw = this._draw.bind(this);
        this._onVisibility = this._onVisibility.bind(this);
        document.addEventListener("visibilitychange", this._onVisibility);

        const widgetWindow = window.widgetWindows.windowFor(this, "coltrane circle");
        this.widgetWindow = widgetWindow;
        widgetWindow.clear();
        widgetWindow.show();
        widgetWindow.onclose = () => this.close();
        widgetWindow.onmaximize = () => this._resize();
        widgetWindow.onresize = () => this._resize();

        this._layoutButton = widgetWindow.addButton(
            "circle.svg",
            ColtraneCircle.ICONSIZE,
            _("Change the layout")
        );
        this._layoutButton.title = _("Change the layout");
        this._layoutButton.onclick = () => this.setLayout(ColtraneMath.nextLayout(this.layout));

        this._walkButton = widgetWindow.addButton(
            "play-button.svg",
            ColtraneCircle.ICONSIZE,
            _("Walk sequence from starting note (click any note on the circle to pick start)")
        );
        this._walkButton.id = "coltraneWalkBtn";
        this._walkButton.setAttribute("aria-pressed", "false");
        this._walkButton.onclick = () => this.toggleWalk();

        this._playAllButton = widgetWindow.addButton(
            "media-playlist-repeat.svg",
            ColtraneCircle.ICONSIZE,
            _("Play all: cycle through fifths around the circle")
        );
        this._playAllButton.id = "coltranePlayAllBtn";
        this._playAllButton.setAttribute("aria-pressed", "false");
        this._playAllButton.onclick = () => this.togglePlayAll();

        this._saveStackButton = widgetWindow.addButton(
            "save-blocks-button.svg",
            ColtraneCircle.ICONSIZE,
            _("Save active sequence as a Coltrane Circle block stack")
        );
        this._saveStackButton.id = "coltraneSaveStackBtn";
        this._saveStackButton.onclick = () => this.saveAsStack();

        this._exportSvgButton = widgetWindow.addButton(
            "save-svg.svg",
            ColtraneCircle.ICONSIZE,
            _("Save Coltrane Circle diagram as SVG")
        );
        this._exportSvgButton.id = "coltraneExportSvgBtn";
        this._exportSvgButton.onclick = () => this.exportSvg();

        const clearButton = widgetWindow.addButton(
            "erase-button.svg",
            ColtraneCircle.ICONSIZE,
            _("Clear trails and reset")
        );
        clearButton.title = _("Clear trails and reset");
        clearButton.onclick = () => this.reset();

        this._buildBody(widgetWindow.getWidgetBody());
        this.setLayout(this.layout);
        if (typeof widgetWindow.sendToCenter === "function") {
            widgetWindow.sendToCenter();
        }
        announceToScreenReader(_("Coltrane circle opened"));
        // Before the notes sounding now, so that each note is taken once, in order.
        this._catchUp(early);
        this._draw();
    }

    /** @private Injects scoped styles for the Coltrane frame, SVG nodes, and onset ripples. */
    _ensureStyles() {
        if (typeof document === "undefined" || !document.head) return;
        if (document.getElementById("coltrane-widget-styles")) return;
        const style = document.createElement("style");
        style.id = "coltrane-widget-styles";
        style.textContent = [
            "@keyframes coltrane-ripple {",
            "  0% { opacity: 0.78; transform: scale(1); }",
            "  100% { opacity: 0; transform: scale(1.75); }",
            "}",
            ".windowFrame.coltrane-window-frame {",
            "  border: 1px solid var(--color-border-primary, #d1d5db) !important;",
            "  background-color: var(--color-bg-secondary, #f3f4f6) !important;",
            "  box-shadow: var(--shadow-lg, 0 10px 25px rgba(0, 0, 0, 0.14)) !important;",
            "}",
            ".windowFrame.coltrane-window-frame > .wfTopBar {",
            "  background-color: var(--color-bg-tertiary, #e5e7eb) !important;",
            "  border-bottom: 1px solid var(--color-border-primary, #d1d5db) !important;",
            "}",
            ".windowFrame.coltrane-window-frame > .wfTopBar .wftTitle {",
            "  letter-spacing: 0.08em;",
            "  color: var(--color-text-primary, #1f2937) !important;",
            "}",
            ".windowFrame.coltrane-window-frame .wfbToolbar {",
            "  background: transparent !important;",
            "  gap: 4px;",
            "  padding: 4px;",
            "}",
            ".windowFrame.coltrane-window-frame .wfbtItem {",
            "  background-color: var(--color-bg-primary, #ffffff) !important;",
            "  border: 1px solid var(--color-border-primary, #d1d5db) !important;",
            "  border-radius: 6px !important;",
            "  transition: background-color 0.15s ease, border-color 0.15s ease;",
            "}",
            ".windowFrame.coltrane-window-frame .wfbtItem:hover {",
            "  background-color: var(--color-bg-tertiary, #e5e7eb) !important;",
            "  border-color: var(--color-brand-primary, #3b82f6) !important;",
            "}",
            ".windowFrame.coltrane-window-frame .wfbtItem.coltrane-tb-active {",
            "  background-color: rgba(14, 116, 144, 0.16) !important;",
            "  border-color: #0e7490 !important;",
            "}",
            'body:not(.dark) .windowFrame.coltrane-window-frame .wfbtItem img[src*="media-playlist-repeat.svg"],',
            'body:not(.dark) .windowFrame.coltrane-window-frame .wfbtItem img[src*="save-blocks-button.svg"],',
            'body:not(.dark) .windowFrame.coltrane-window-frame .wfbtItem img[src*="erase-button.svg"] {',
            "  filter: invert(0.85);",
            "}",
            "body.dark .windowFrame.coltrane-window-frame {",
            "  border: 1px solid var(--color-border-primary, #4b5563) !important;",
            "  background-color: var(--color-bg-secondary, #1f2937) !important;",
            "}",
            "body.dark .windowFrame.coltrane-window-frame > .wfTopBar {",
            "  background-color: var(--color-bg-primary, #111827) !important;",
            "  border-bottom: 1px solid var(--color-border-secondary, #374151) !important;",
            "}",
            "body.dark .windowFrame.coltrane-window-frame > .wfTopBar .wftTitle {",
            "  color: var(--color-text-primary, #f9fafb) !important;",
            "}",
            "body.dark .windowFrame.coltrane-window-frame .wfbtItem {",
            "  background-color: var(--color-bg-primary, #111827) !important;",
            "  border: 1px solid var(--color-border-primary, #4b5563) !important;",
            "}",
            "body.dark .windowFrame.coltrane-window-frame .wfbtItem:hover {",
            "  background-color: var(--color-bg-tertiary, #374151) !important;",
            "  border-color: var(--color-brand-primary, #60a5fa) !important;",
            "}",
            "body.dark .windowFrame.coltrane-window-frame .wfbtItem.coltrane-tb-active {",
            "  background-color: rgba(56, 189, 248, 0.22) !important;",
            "  border-color: #38bdf8 !important;",
            "}",
            'body.dark .windowFrame.coltrane-window-frame .wfbtItem img[src*="circle.svg"],',
            'body.dark .windowFrame.coltrane-window-frame .wfbtItem img[src*="save-svg.svg"] {',
            "  filter: invert(0.9);",
            "}",
            ".coltrane-svg { display: block; width: 100%; height: 100%; user-select: none; }",
            ".coltrane-node { cursor: pointer; }",
            ".coltrane-node:hover .coltrane-node-rim { stroke-width: 2.2; }",
            ".coltrane-axis-stamp { cursor: pointer; }",
            ".coltrane-ripple { pointer-events: none; transform-box: fill-box; transform-origin: center; animation: coltrane-ripple 0.7s ease-out forwards; }"
        ].join("\n");
        document.head.appendChild(style);
    }

    /** @private Creates an SVG element cleanly with attributes. */
    _svgEl(tag, attrs = {}, parent = null) {
        const el = document.createElementNS(ColtraneCircle.SVG_NS, tag);
        for (const [k, v] of Object.entries(attrs)) {
            if (v !== undefined && v !== null) el.setAttribute(k, String(v));
        }
        if (parent) parent.appendChild(el);
        return el;
    }

    /**
     * @private
     * @param {HTMLElement} body
     */
    _buildBody(body) {
        this._ensureStyles();
        if (typeof this.widgetWindow.getWidgetFrame === "function") {
            this.widgetWindow.getWidgetFrame()?.classList?.add("coltrane-window-frame");
        }

        this._title = document.createElement("div");
        this._title.className = "coltrane-title";
        Object.assign(this._title.style, {
            fontFamily: 'Georgia, "Times New Roman", serif',
            fontWeight: "600",
            letterSpacing: "0.015em",
            padding: "6px 10px 3px",
            textAlign: "center",
            fontSize: "0.98em",
            color: "var(--color-text-primary, #222)"
        });
        body.appendChild(this._title);

        this._toolbar = document.createElement("div");
        this._toolbar.className = "coltrane-toolbar";
        Object.assign(this._toolbar.style, {
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            alignItems: "center",
            gap: "6px",
            padding: "2px 10px 7px"
        });
        const segGroup = document.createElement("div");
        segGroup.className = "coltrane-seg-group";
        Object.assign(segGroup.style, {
            display: "inline-flex",
            gap: "3px",
            padding: "2px",
            borderRadius: "8px",
            border: "1px solid var(--color-border-primary, rgba(148, 163, 184, 0.35))"
        });
        this._layoutButtons = new Map();
        const layoutLabels = [
            ["coltrane", _("Tone Circle"), _("Coltrane whole-tone double circle")],
            ["fifths", _("Fifths"), _("Circle of fifths")],
            ["chromatic", _("Chromatic"), _("Chromatic twelve-tone circle")]
        ];
        for (const [key, text, tip] of layoutLabels) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "coltrane-layout-btn";
            btn.dataset.layout = key;
            btn.textContent = text;
            btn.title = tip;
            Object.assign(btn.style, {
                fontSize: "11px",
                fontWeight: "600",
                letterSpacing: "0.02em",
                padding: "3px 9px",
                borderRadius: "6px",
                border: "1px solid transparent",
                cursor: "pointer"
            });
            btn.addEventListener("click", () => this.setLayout(key));
            this._layoutButtons.set(key, btn);
            segGroup.appendChild(btn);
        }
        this._toolbar.appendChild(segGroup);

        this._axesToggle = document.createElement("button");
        this._axesToggle.type = "button";
        this._axesToggle.id = "coltraneAxesToggle";
        this._axesToggle.className = "coltrane-axes-btn";
        this._axesToggle.textContent = _("Axes & Web");
        this._axesToggle.title = _("Show or hide Coltrane symmetry axes");
        this._axesToggle.setAttribute("aria-pressed", "true");
        Object.assign(this._axesToggle.style, {
            fontSize: "11px",
            fontWeight: "600",
            letterSpacing: "0.02em",
            padding: "4px 10px",
            borderRadius: "7px",
            border: "1px solid var(--color-border-primary, #999)",
            cursor: "pointer"
        });
        this._axesToggle.addEventListener("click", () => this.toggleAxes());
        this._toolbar.appendChild(this._axesToggle);

        this._presetSelect = document.createElement("select");
        this._presetSelect.id = "coltranePresetSelect";
        this._presetSelect.className = "coltrane-preset-select browser-default";
        this._presetSelect.setAttribute("aria-label", _("Sequence preset"));
        this._presetSelect.title = _("Choose a sequence preset to walk or export");
        Object.assign(this._presetSelect.style, {
            display: "inline-block",
            width: "auto",
            height: "auto",
            margin: "0",
            fontSize: "11px",
            fontWeight: "600",
            padding: "3px 6px",
            borderRadius: "7px",
            border: "1px solid var(--color-border-primary, #999)",
            cursor: "pointer"
        });
        for (const [key, preset] of Object.entries(ColtraneCircle.PRESETS)) {
            const opt = document.createElement("option");
            opt.value = key;
            opt.textContent = _(preset.label);
            this._presetSelect.appendChild(opt);
        }
        this._presetSelect.addEventListener("change", () => {
            this._selectedPreset = this._presetSelect.value;
            if (this._walkTimerId !== null) {
                this.stopWalk();
            }
        });
        this._toolbar.appendChild(this._presetSelect);

        this._startSelect = document.createElement("select");
        this._startSelect.id = "coltraneStartSelect";
        this._startSelect.className = "coltrane-start-select browser-default";
        this._startSelect.setAttribute("aria-label", _("Starting note"));
        this._startSelect.title = _(
            "Choose starting note for Walk and Play All (or click any note on the circle)"
        );
        Object.assign(this._startSelect.style, {
            display: "inline-block",
            width: "auto",
            height: "auto",
            margin: "0",
            fontSize: "11px",
            fontWeight: "600",
            padding: "3px 6px",
            borderRadius: "7px",
            border: "1px solid var(--color-border-primary, #999)",
            cursor: "pointer"
        });
        for (let pc = 0; pc < ColtraneMath.PITCH_CLASSES; pc++) {
            const opt = document.createElement("option");
            opt.value = String(pc);
            opt.textContent = _("Start") + ": " + ColtraneMath.NAMES[pc];
            this._startSelect.appendChild(opt);
        }
        this._startSelect.addEventListener("change", () => {
            this.setStartPc(Number(this._startSelect.value));
        });
        this._toolbar.appendChild(this._startSelect);

        body.appendChild(this._toolbar);

        this._svg = this._svgEl("svg", {
            class: "coltrane-svg",
            role: "img",
            viewBox: "0 0 " + this._size + " " + this._size
        });
        this._svg.addEventListener("click", event => this._onSvgClick(event));
        this._defs = this._svgEl("defs", {}, this._svg);
        this._backdropGroup = this._svgEl("g", { class: "coltrane-backdrop" }, this._svg);
        this._webGroup = this._svgEl("g", { class: "coltrane-web" }, this._svg);
        this._hoverGroup = this._svgEl("g", { class: "coltrane-hover" }, this._svg);
        this._trailsGroup = this._svgEl("g", { class: "coltrane-trails" }, this._svg);
        this._polyGroup = this._svgEl("g", { class: "coltrane-polygons" }, this._svg);
        this._pulsesGroup = this._svgEl("g", { class: "coltrane-pulses" }, this._svg);
        this._nodesGroup = this._svgEl("g", { class: "coltrane-nodes" }, this._svg);
        this._hubGroup = this._svgEl("g", { class: "coltrane-hub" }, this._svg);

        // The holder sets the responsive square bounding box for the SVG stage.
        this._canvasHolder = document.createElement("div");
        Object.assign(this._canvasHolder.style, {
            margin: "0 auto",
            borderRadius: "10px",
            overflow: "hidden",
            border: "1px solid var(--color-border-primary, rgba(148, 163, 184, 0.35))"
        });
        this._canvasHolder.appendChild(this._svg);
        body.appendChild(this._canvasHolder);

        // One real button per note, for the keyboard and screen readers; the
        // canvas shows which one has the focus.
        this._noteButtons = document.createElement("div");
        // Hidden from sight but not from screen readers or the keyboard.
        Object.assign(this._noteButtons.style, {
            position: "absolute",
            width: "1px",
            height: "1px",
            overflow: "hidden",
            clip: "rect(0 0 0 0)",
            clipPath: "inset(50%)",
            whiteSpace: "nowrap"
        });
        for (let pc = 0; pc < ColtraneMath.PITCH_CLASSES; pc++) {
            const button = document.createElement("button");
            button.type = "button";
            button.dataset.pc = String(pc);
            button.textContent = _("Play") + " " + ColtraneMath.NAMES[pc];
            button.addEventListener("click", () =>
                this.playPitchClass(pc, { record: true, setStart: true })
            );
            button.addEventListener("focus", () => {
                this._focusPc = pc;
                this._render();
            });
            button.addEventListener("blur", () => {
                if (this._focusPc === pc) this._focusPc = null;
                this._render();
            });
            this._noteButtons.appendChild(button);
        }
        body.appendChild(this._noteButtons);

        this._infoLine = document.createElement("div");
        this._infoLine.className = "coltrane-info";
        Object.assign(this._infoLine.style, {
            minHeight: "1.5em",
            padding: "5px 8px 3px",
            fontSize: "12.5px",
            lineHeight: "1.35",
            textAlign: "center",
            color: "var(--color-text-primary, #222)"
        });
        this._infoLine.setAttribute("aria-live", "polite");
        body.appendChild(this._infoLine);

        this._legend = document.createElement("div");
        this._legend.className = "coltrane-legend";
        Object.assign(this._legend.style, {
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: "12px",
            padding: "0 8px 8px",
            color: "var(--color-text-secondary, #555)"
        });
        body.appendChild(this._legend);

        this._resize();
    }

    /**
     * Switches the layout and redraws.
     * @param {string} layout - "coltrane", "fifths" or "chromatic".
     */
    setLayout(layout) {
        const nextLayout = ColtraneMath.ORDERS[layout] ? layout : "coltrane";
        if (nextLayout !== this.layout) {
            this._pulsesGroup?.replaceChildren();
        }
        this.layout = nextLayout;
        const titles = {
            coltrane: _("Coltrane tone circle (two whole-tone rings)"),
            fifths: _("Circle of fifths"),
            chromatic: _("Chromatic circle")
        };
        this._title.textContent = titles[this.layout];
        this._svg.setAttribute("aria-label", titles[this.layout]);
        // Keep the note buttons in the order they are drawn, clockwise from the top.
        const order = ColtraneMath.ORDERS[this.layout];
        const buttons = [...this._noteButtons.children];
        for (const pc of order) {
            this._noteButtons.appendChild(buttons.find(b => b.dataset.pc === String(pc)));
        }
        this._syncToolbarState();
        this._render();
    }

    /**
     * Toggles the geometric harmonic lattice / Coltrane axis overlays.
     * @param {boolean} [force]
     * @returns {boolean}
     */
    toggleAxes(force) {
        this.showAxes = typeof force === "boolean" ? force : !this.showAxes;
        this._syncToolbarState();
        this._render();
        return this.showAxes;
    }

    /** @private Updates an icon toolbar button's image, tooltip, and active state. */
    _updateToolbarButton(btn, iconFile, tooltip, active) {
        if (!btn) return;
        btn.title = tooltip;
        btn.setAttribute("aria-label", tooltip);
        btn.setAttribute("aria-pressed", active ? "true" : "false");
        btn.dataset.icon = iconFile;
        btn.classList?.toggle("coltrane-tb-active", !!active);
        const img = btn.querySelector("img");
        if (img) {
            img.src = "header-icons/" + iconFile;
            img.title = tooltip;
            img.alt = tooltip;
        }
    }

    /** @private Syncs segmented layout tabs and geometry toggle appearance. */
    _syncToolbarState() {
        const pal = this._buildPalette();
        if (this._layoutButtons) {
            for (const [key, btn] of this._layoutButtons) {
                const active = key === this.layout;
                btn.setAttribute("aria-pressed", active ? "true" : "false");
                btn.style.backgroundColor = active
                    ? pal.isDark
                        ? "rgba(56, 189, 248, 0.2)"
                        : pal.ink
                    : "transparent";
                btn.style.color = active ? (pal.isDark ? pal.accentCool : pal.surface) : pal.text;
                btn.style.borderColor = active
                    ? pal.isDark
                        ? pal.accentCool
                        : pal.ink
                    : "transparent";
            }
        }
        if (this._axesToggle) {
            this._axesToggle.setAttribute("aria-pressed", this.showAxes ? "true" : "false");
            this._axesToggle.style.backgroundColor = this.showAxes
                ? pal.isDark
                    ? "rgba(245, 158, 11, 0.16)"
                    : "rgba(180, 83, 9, 0.12)"
                : "transparent";
            this._axesToggle.style.color = this.showAxes ? pal.accentWarm : pal.text;
            this._axesToggle.style.borderColor = this.showAxes ? pal.accentWarm : pal.border;
        }
        for (const sel of [this._presetSelect, this._startSelect]) {
            if (!sel) continue;
            sel.style.backgroundColor = pal.surface;
            sel.style.color = pal.text;
            sel.style.borderColor = pal.border;
        }
        if (this._startSelect) {
            this._startSelect.value = String(this._startPc);
        }
        const walkActive = this._walkTimerId !== null && this._walkMode === "walk";
        this._updateToolbarButton(
            this._walkButton,
            walkActive ? "stop-button.svg" : "play-button.svg",
            walkActive
                ? _("Stop sequence walk")
                : _(
                      "Walk selected sequence from the starting note (click any note on the circle to pick start)"
                  ),
            walkActive
        );
        const playAllActive = this._walkTimerId !== null && this._walkMode === "all";
        this._updateToolbarButton(
            this._playAllButton,
            playAllActive ? "stop-button.svg" : "media-playlist-repeat.svg",
            playAllActive
                ? _("Stop Play All cycle")
                : _("Play all: cycle through fifths around the circle"),
            playAllActive
        );
    }

    /** Sets the starting pitch class for Walk and Play All. */
    setStartPc(pc) {
        const nextPc = ColtraneMath.mod12(pc);
        if (this._startPc === nextPc && this._startSelect?.value === String(nextPc)) {
            return nextPc;
        }
        this._startPc = nextPc;
        if (this._startSelect) {
            this._startSelect.value = String(nextPc);
        }
        if (this._walkTimerId !== null) {
            this.stopWalk();
        } else if (!this.closed) {
            this._render();
        }
        return nextPc;
    }

    /** Forgets the trails, for a new run or the Clear button. */
    reset() {
        this.stopWalk();
        this._watchUntil = Date.now() + ColtraneCircle.IDLE_MS;
        this._trails.clear();
        this._clickedSeq = [];
        this._startPc = 0;
        if (this._startSelect) this._startSelect.value = "0";
        this._seen.clear();
        this._held.clear();
        this._pending = [];
        this._sounding = [];
        this._pendingOnsets = [];
        this._prevLitPcs = new Set();
        this._lastStep = null;
        this._pulsesGroup?.replaceChildren();
        this._setInfo("");
        if (!this.closed) {
            this._cancelFrame();
            this._draw();
        }
    }

    /**
     * @private Adds the notes the mice played while the widget was loading.
     * @param {Map<object, number>} [sounds] - Each pitchStatus entry seen, with its mouse.
     */
    _catchUp(sounds) {
        const synth = this.activity?.logo?.synth;
        const turtles = this.activity?.turtles?.turtleList || [];
        for (const [sound, mouse] of sounds || []) {
            const turtleList = [];
            turtleList[mouse] = {
                running: true,
                singer: { pitchStatus: [sound], previousTurtleTime: sound.start }
            };
            const { scheduled } = ColtraneCircle.readSounds(
                turtleList,
                0,
                note => synth.getFrequency(note, synth.changeInTemperament),
                this._seen
            );
            this._pending.push(...scheduled);
            if (!turtles[mouse]?.muted) {
                const color = this._mouseColor(mouse);
                for (const item of scheduled) {
                    for (const pc of item.pitchClasses) {
                        this._pendingOnsets.push({ pc, color });
                    }
                }
            }
        }
    }

    /** @private Restores or clears pre-preview output gain without clobbering active runs. */
    _restorePreviewGain(applyGain = true) {
        if (this._previewTimerId !== null) {
            clearTimeout(this._previewTimerId);
            this._previewTimerId = null;
        }
        const snapshot = this._previewRestore;
        if (!snapshot) return;
        this._previewRestore = null;
        if (!applyGain) return;
        if (this._isRunning() || this.activity?.logo?.runGeneration !== snapshot.runGeneration) {
            return;
        }
        try {
            if (
                snapshot.masterDb !== undefined &&
                typeof Tone !== "undefined" &&
                Tone.Destination?.volume
            ) {
                Tone.Destination.volume.rampTo(snapshot.masterDb, 0.02);
            }
            if (
                snapshot.voiceDb !== undefined &&
                typeof instruments !== "undefined" &&
                instruments[0]?.[DEFAULTVOICE]?.volume &&
                typeof Tone !== "undefined"
            ) {
                const voiceVol = instruments[0][DEFAULTVOICE].volume;
                if (typeof voiceVol.rampTo === "function") voiceVol.rampTo(snapshot.voiceDb, 0.02);
                else voiceVol.value = snapshot.voiceDb;
            }
        } catch (e) {
            // Audio context may already be disposed on close.
        }
    }

    /**
     * Plays a pitch class in octave 4, restoring prior volume if idle so active
     * playback mix is never left at preview gain.
     * @param {number} pc
     * @param {{record?: boolean}} [options]
     */
    playPitchClass(pc, options = {}) {
        const modPc = ColtraneMath.mod12(pc);
        if (options.setStart && !this._isRunning()) {
            this._startPc = modPc;
            if (this._startSelect) this._startSelect.value = String(modPc);
        }
        if (options.record && !this._isRunning()) {
            this._clickedSeq.push(modPc);
            while (this._clickedSeq.length > ColtraneCircle.TRAIL + 1) {
                this._clickedSeq.shift();
            }
            this._pendingOnsets.push({ pc: modPc, color: this._buildPalette().accentCool });
            this._render();
        }
        const synth = this.activity?.logo?.synth;
        if (!synth) return;
        const name = ColtraneMath.NAMES[modPc].replace("♯", "#").replace("♭", "b");
        try {
            if (!synth.tone) synth.newTone();
            const tur = this.activity.turtles.ithTurtle(0);
            if (!tur.singer.instrumentNames.includes(DEFAULTVOICE)) {
                synth.createDefaultSynth(0);
                synth.loadSynth(0, DEFAULTVOICE);
            }
            const playing = this._isRunning();
            if (!playing && this._previewRestore === null) {
                const masterDb =
                    typeof Tone !== "undefined" ? Tone.Destination?.volume?.value : undefined;
                const voiceDb =
                    typeof instruments !== "undefined"
                        ? instruments[0]?.[DEFAULTVOICE]?.volume?.value
                        : undefined;
                if (masterDb !== undefined || voiceDb !== undefined) {
                    this._previewRestore = {
                        masterDb,
                        voiceDb,
                        runGeneration: this.activity?.logo?.runGeneration
                    };
                }
            }
            if (!playing) {
                synth.setMasterVolume(PREVIEWVOLUME);
                synth.setVolume(0, DEFAULTVOICE, PREVIEWVOLUME);
            }
            synth.trigger(0, name + "4", 1 / 8, DEFAULTVOICE, null, null);
            if (!playing && this._previewRestore !== null) {
                if (this._previewTimerId !== null) clearTimeout(this._previewTimerId);
                this._previewTimerId = setTimeout(() => this._restorePreviewGain(true), 200);
            }
        } catch (e) {
            // A preview that cannot play is not worth interrupting the user for.
        }
    }

    /** Rotates a cyclic pitch trail to begin at startPc if present, else returns null. */
    _rotateTrailToStart(trail, startPc) {
        if (!Array.isArray(trail) || trail.length === 0) return null;
        const closed =
            trail.length > 1 &&
            ColtraneMath.mod12(trail[0]) === ColtraneMath.mod12(trail[trail.length - 1]);
        const body = closed ? trail.slice(0, -1) : trail;
        const idx = body.findIndex(p => ColtraneMath.mod12(p) === startPc);
        if (idx === -1) return null;
        const rotated = [...body.slice(idx), ...body.slice(0, idx)];
        if (closed) rotated.push(rotated[0]);
        return rotated;
    }

    /** Returns the active pitch-class sequence for Walk and Save Stack. */
    _getActiveSequence() {
        const startPc = this._startPc || 0;
        const presetKey = this._selectedPreset || "trail";
        if (presetKey !== "trail" && ColtraneCircle.PRESETS[presetKey]) {
            return ColtraneCircle.PRESETS[presetKey].pcs.map(p => ColtraneMath.mod12(p + startPc));
        }
        for (const trail of this._trails.values()) {
            if (trail.length > 0) {
                const rotated = this._rotateTrailToStart(trail, startPc);
                if (rotated) return rotated;
                return ColtraneCircle.PRESETS.axis.pcs.map(p => ColtraneMath.mod12(p + startPc));
            }
        }
        if (this._clickedSeq.length > 1) {
            const rotated = this._rotateTrailToStart(this._clickedSeq, startPc);
            if (rotated) return rotated;
        }
        return ColtraneCircle.PRESETS.axis.pcs.map(p => ColtraneMath.mod12(p + startPc));
    }

    /** Toggles stepping & playing through the active pitch-class sequence. */
    toggleWalk() {
        if (this._walkTimerId !== null && this._walkMode === "walk") {
            this.stopWalk();
            return true;
        }
        return this.walkSequence();
    }

    /** Toggles cycling all 12 fifths with their Coltrane M3 triads around the circle. */
    togglePlayAll() {
        if (this._walkTimerId !== null && this._walkMode === "all") {
            this.stopWalk();
            return true;
        }
        return this.walkAllFifths();
    }

    /** Cycles through all 12 keys along the circle of fifths, starting from _startPc. */
    walkAllFifths() {
        const startPc = this._startPc || 0;
        const seq = [];
        const meta = [];
        for (let k = 0; k < ColtraneMath.PITCH_CLASSES; k++) {
            const root = ColtraneMath.mod12(startPc + k * 7);
            const triad = [root, ColtraneMath.mod12(root + 4), ColtraneMath.mod12(root + 8)];
            for (const pc of triad) {
                seq.push(pc);
                meta.push({ fifthIndex: k + 1, root });
            }
        }
        return this.walkSequence(seq, { mode: "all", meta });
    }

    /** Walks step-by-step through a sequence, lighting nodes and playing pitches. */
    walkSequence(sequence, options = {}) {
        this.stopWalk();
        if (this.closed) return false;
        if (this._isRunning() && typeof this.activity?.logo?.doStopTurtles === "function") {
            this.activity.logo.doStopTurtles();
        }
        const seq =
            Array.isArray(sequence) && sequence.length > 0
                ? [...sequence]
                : this._getActiveSequence();
        if (seq.length === 0) return false;
        this._walkMode = options.mode === "all" ? "all" : "walk";
        this._walkMeta = Array.isArray(options.meta) ? options.meta : null;
        this._walkSeq = seq;
        this._walkStep = -1;
        const advance = () => {
            if (this.closed || this._isRunning()) {
                this.stopWalk();
                return;
            }
            this._walkStep += 1;
            if (this._walkStep >= this._walkSeq.length) {
                this.stopWalk();
                return;
            }
            const pc = ColtraneMath.mod12(this._walkSeq[this._walkStep]);
            const prevPc =
                this._walkStep > 0 ? ColtraneMath.mod12(this._walkSeq[this._walkStep - 1]) : null;
            this._walkPc = pc;
            const stepInterval = prevPc !== null ? ColtraneMath.intervalClass(prevPc, pc) : null;
            const intervalSuffix =
                stepInterval && stepInterval.semitones > 0
                    ? " — " + ColtraneCircle.label(stepInterval.name)
                    : "";
            const stepMeta = this._walkMeta?.[this._walkStep];
            const prefix =
                this._walkMode === "all" && stepMeta
                    ? _("Play All") +
                      " (" +
                      _("Fifth") +
                      " " +
                      stepMeta.fifthIndex +
                      "/12: " +
                      ColtraneMath.NAMES[stepMeta.root] +
                      ") · "
                    : _("Walk") + " ";
            this._walkInfo =
                prefix +
                (this._walkStep + 1) +
                "/" +
                this._walkSeq.length +
                ": " +
                ColtraneMath.NAMES[pc] +
                intervalSuffix;
            this._pendingOnsets.push({ pc, color: this._buildPalette().accentCool });
            this.playPitchClass(pc);
            this._syncInfoLine();
            this._render();
        };
        advance();
        if (!this.closed && this._walkSeq.length > 1) {
            this._walkTimerId = setInterval(advance, ColtraneCircle.WALK_MS);
            this._syncToolbarState();
        } else {
            this._walkMode = null;
            this._walkMeta = null;
            this._walkTimerId = null;
        }
        return true;
    }

    /** Stops an in-progress sequence walk and restores idle display state. */
    stopWalk() {
        if (this._walkTimerId !== null) {
            clearInterval(this._walkTimerId);
            this._walkTimerId = null;
        }
        this._walkMode = null;
        this._walkMeta = null;
        this._walkSeq = [];
        this._walkStep = -1;
        this._walkPc = null;
        this._walkInfo = "";
        this._syncToolbarState();
        this._syncInfoLine();
        if (!this.closed) this._render();
    }

    /** Exports the active Coltrane sequence as a runnable `coltranecircle` clamp stack. */
    saveAsStack() {
        const blocks = this.activity?.blocks;
        if (!blocks || typeof blocks.loadNewBlocks !== "function") return null;
        const seq = this._getActiveSequence();
        const newStack = [[0, "coltranecircle", 150, 150, [null, 1, null]]];
        let prevId = 0;
        let prevConnIdx = 1;
        for (const rawPc of seq) {
            const pc = ColtraneMath.mod12(rawPc);
            const noteStr = ColtraneMath.NAMES[pc].replace("♯", "#").replace("♭", "b");
            const noteId = newStack.length;
            const durId = noteId + 1;
            const numId = noteId + 2;
            const denId = noteId + 3;
            const pitchId = noteId + 4;
            const nameId = noteId + 5;
            const octId = noteId + 6;
            const endId = noteId + 7;
            newStack.push([noteId, ["newnote", {}], 0, 0, [prevId, durId, pitchId, endId]]);
            newStack.push([durId, ["divide", {}], 0, 0, [noteId, numId, denId]]);
            newStack.push([numId, ["number", { value: 1 }], 0, 0, [durId]]);
            newStack.push([denId, ["number", { value: 4 }], 0, 0, [durId]]);
            newStack.push([pitchId, ["pitch", {}], 0, 0, [noteId, nameId, octId, null]]);
            newStack.push([nameId, ["notename", { value: noteStr }], 0, 0, [pitchId]]);
            newStack.push([octId, ["number", { value: 4 }], 0, 0, [pitchId]]);
            newStack.push([endId, ["hidden", {}], 0, 0, [noteId, null]]);
            newStack[prevId][4][prevConnIdx] = noteId;
            prevId = endId;
            prevConnIdx = 1;
        }
        const outerEndId = newStack.length;
        newStack.push([outerEndId, "hiddennoflow", 0, 0, [0, null]]);
        newStack[0][4][2] = outerEndId;
        blocks.loadNewBlocks(newStack);
        this.activity?.textMsg?.(_("Coltrane sequence stack added to workspace."), 3000);
        return newStack;
    }

    /** Downloads the current Coltrane Circle SVG diagram. */
    exportSvg() {
        if (!this._svg) return null;
        const markup = this._svg.outerHTML || "";
        if (!markup || typeof document === "undefined" || typeof Blob === "undefined") {
            return markup;
        }
        const urlObj = typeof URL !== "undefined" && URL.createObjectURL ? URL : null;
        if (!urlObj) return markup;
        const blob = new Blob([markup], { type: "image/svg+xml;charset=utf-8" });
        const href = urlObj.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = href;
        link.download = "coltrane-circle-" + this.layout + ".svg";
        document.body?.appendChild(link);
        link.click();
        link.remove();
        if (typeof urlObj.revokeObjectURL === "function") urlObj.revokeObjectURL(href);
        return markup;
    }

    /** Stops drawing and lets the window go. */
    close() {
        this.closed = true;
        this.stopWalk();
        this._cancelFrame();
        this._restorePreviewGain(true);
        document.removeEventListener("visibilitychange", this._onVisibility);
        this.widgetWindow.destroy();
    }

    /* ---------------- Drawing loop ---------------- */

    /** @private */
    _cancelFrame() {
        if (this._rafId !== null) {
            cancelAnimationFrame(this._rafId);
            this._rafId = null;
        }
        if (this._timeoutId !== null) {
            clearTimeout(this._timeoutId);
            this._timeoutId = null;
        }
        this._stopSampling();
    }

    /** @private Whether music is playing or a note is still to be shown. */
    _isBusy() {
        return (
            this._isRunning() ||
            this._sounding.length > 0 ||
            this._pending.length > 0 ||
            Date.now() < this._watchUntil
        );
    }

    /** @private Reads the notes every SAMPLE_MS until the music stops. */
    _startSampling() {
        if (this._sampleId !== null) return;
        this._sampleId = setInterval(() => {
            this._update();
            if (!this._isBusy()) this._stopSampling();
        }, ColtraneCircle.SAMPLE_MS);
    }

    /** @private */
    _stopSampling() {
        if (this._sampleId !== null) {
            clearInterval(this._sampleId);
            this._sampleId = null;
        }
    }

    /** @private */
    _onVisibility() {
        if (this.closed) return;
        this._cancelFrame();
        this._draw();
    }

    /** @private Whether any mouse is running. */
    _isRunning() {
        const logo = this.activity?.logo;
        if (!logo || logo.stopTurtle) return false;
        return (this.activity.turtles?.turtleList || []).some(tur => tur?.running);
    }

    /** @private One frame: read the mice, then draw; every frame while music plays. */
    _draw() {
        this._rafId = null;
        this._timeoutId = null;
        if (this.closed) return;
        this._update();
        this._render();
        const busy = this._isBusy();
        if (busy) this._startSampling();
        if (busy && document.visibilityState !== "hidden") {
            this._rafId = requestAnimationFrame(this._draw);
        } else {
            this._timeoutId = setTimeout(this._draw, ColtraneCircle.IDLE_MS);
        }
    }

    /** @private Reads the sounds and extends the trails. */
    _update() {
        const logo = this.activity?.logo;
        const synth = logo?.synth;
        const turtles = this.activity?.turtles?.turtleList || [];
        const now = Date.now();
        if (this._isRunning()) {
            this._restorePreviewGain(false);
        }
        let sounding = [];
        if (logo?.stopTurtle) {
            this._pending = [];
            this._held.clear();
        } else {
            const read = ColtraneCircle.readSounds(
                this.activity?.turtles?.turtleList,
                now,
                note => synth.getFrequency(note, synth.changeInTemperament),
                this._seen
            );
            sounding = read.sounding;
            // The scheduler drops a note from pitchStatus as soon as it schedules
            // the next one, which may be a while before that one starts; until
            // then the mouse is still playing the note it dropped.
            const live = new Set(sounding.map(sound => sound.mouse));
            for (const [mouse, sounds] of this._held) {
                if (live.has(mouse)) continue;
                const still = sounds.filter(sound => now <= sound.endsAt + ColtraneCircle.GRACE);
                if (still.length > 0) sounding.push(...still);
                else this._held.delete(mouse);
            }
            for (const mouse of live) {
                this._held.set(
                    mouse,
                    sounding.filter(sound => sound.mouse === mouse)
                );
            }
            sounding.sort((p, q) => p.mouse - q.mouse);
            this._pending.push(...read.scheduled);
            this._pending.sort((p, q) => p.startsAt - q.startsAt);
        }
        while (this._pending.length > 0 && this._pending[0].startsAt <= now) {
            const { mouse, pitchClasses } = this._pending.shift();
            if (!turtles[mouse]?.muted) {
                const color = this._mouseColor(mouse);
                for (const pc of pitchClasses) {
                    this._pendingOnsets.push({ pc, color });
                }
            }
            const trail = this._trails.get(mouse) || [];
            const last = trail[trail.length - 1];
            if (last !== undefined) {
                this._lastStep = ColtraneMath.intervalClass(last, pitchClasses[0]);
            }
            trail.push(pitchClasses[0]);
            while (trail.length > ColtraneCircle.TRAIL + 1) trail.shift();
            this._trails.set(mouse, trail);
        }
        this._sounding = sounding;
        // Steps only make sense for one melody.
        const step = sounding.length === 1 && this._trails.size === 1 ? this._lastStep : null;
        this._setInfo(ColtraneCircle.describe(sounding, step));
        this._updateLegend();
    }

    /** @private Computes the current hover hint text for axis or pitch-class nodes. */
    _hoverHintText() {
        if (this._hoverAxis !== null) {
            const axis = this._hoverAxis;
            const axisLabel = axis === 0 ? "1" : axis === 4 ? "2" : "5";
            const triad = [axis, ColtraneMath.mod12(axis + 4), ColtraneMath.mod12(axis + 8)]
                .map(n => ColtraneMath.NAMES[n])
                .join(", ");
            return _("Axis") + " [" + axisLabel + "] — " + triad;
        }
        if (this._hoverPc !== null) {
            const pc = this._hoverPc;
            const m3 = [pc, ColtraneMath.mod12(pc + 4), ColtraneMath.mod12(pc + 8)]
                .map(n => ColtraneMath.NAMES[n])
                .join(", ");
            const p4 = ColtraneMath.NAMES[ColtraneMath.mod12(pc + 5)];
            const p5 = ColtraneMath.NAMES[ColtraneMath.mod12(pc + 7)];
            return ColtraneMath.NAMES[pc] + " — M3: " + m3 + " · P5: " + p4 + " / " + p5;
        }
        return "";
    }

    /** @private Updates the info line preserving playback > walk > hover hint priority. */
    _syncInfoLine() {
        if (!this._infoLine) return;
        this._infoLine.textContent = this._walkInfo || this._info || this._hoverHintText();
    }

    /** @private */
    _setInfo(text) {
        if (text === this._info) {
            if (!text) this._syncInfoLine();
            return;
        }
        this._info = text;
        this._syncInfoLine();
    }

    /** @private The mice heard so far, each in its colour. */
    _updateLegend() {
        const turtles = this.activity?.turtles?.turtleList || [];
        const mice = [...this._trails.keys()].sort((a, b) => a - b);
        const labels = mice.map(
            m =>
                ColtraneCircle.mouseLabel(turtles, m) +
                (turtles[m]?.muted ? " (" + _("muted") + ")" : "")
        );
        const key = mice.join(",") + "|" + labels.join("|");
        if (key === this._legendKey) return;
        this._legendKey = key;
        this._legend.replaceChildren();
        mice.forEach((mouse, i) => {
            const item = document.createElement("span");
            item.className = "coltrane-legend-item";
            const swatch = document.createElement("span");
            swatch.className = "coltrane-swatch";
            Object.assign(swatch.style, {
                display: "inline-block",
                width: "12px",
                height: "12px",
                borderRadius: "50%",
                marginRight: "4px",
                verticalAlign: "middle"
            });
            swatch.style.backgroundColor = this._mouseColor(mouse);
            item.appendChild(swatch);
            item.appendChild(document.createTextNode(labels[i]));
            this._legend.appendChild(item);
        });
    }

    /** @private */
    _mouseColor(mouse) {
        const palette =
            typeof FILLCOLORS !== "undefined" && Array.isArray(FILLCOLORS)
                ? FILLCOLORS
                : ColtraneCircle.FALLBACK_COLORS;
        return palette[mouse % palette.length];
    }

    /** @private A theme colour (CSS variable), with a fallback outside the browser. */
    _themeColor(name, fallback) {
        if (typeof getComputedStyle === "undefined" || !document.body) return fallback;
        return getComputedStyle(document.body).getPropertyValue(name).trim() || fallback;
    }

    /** @private Fits the SVG dial cleanly inside the widget body. */
    _resize() {
        const body = this.widgetWindow.getWidgetBody();
        const maximized = this.widgetWindow.isMaximized && this.widgetWindow.isMaximized();
        // On a small screen, leave room for the window's buttons and its text.
        let available = Math.min(
            ColtraneCircle.SIZE,
            window.innerWidth - 100,
            window.innerHeight - 220
        );
        if (maximized) {
            // The body is only as tall as what it holds, so measure the room left
            // in the viewport below the window's top, less the title, info and legend.
            const others = body.scrollHeight - this._canvasHolder.offsetHeight;
            const height = window.innerHeight - body.getBoundingClientRect().top - others - 16;
            available = Math.min(body.clientWidth - 16, height);
        }
        const nextSize = Math.max(240, Math.floor(available || ColtraneCircle.SIZE));
        if (nextSize !== this._size) {
            this._pulsesGroup?.replaceChildren();
        }
        this._size = nextSize;
        this._canvasHolder.style.width = this._size + "px";
        this._canvasHolder.style.height = this._size + "px";
        this._svg?.setAttribute("viewBox", "0 0 " + this._size + " " + this._size);
        this._staticKey = "";
        this._render();
    }

    /**
     * @private Where a pitch class is drawn, in CSS pixels.
     * @returns {{x: number, y: number, r: number}}
     */
    _point(pc) {
        const { angle, ring } = ColtraneMath.position(pc, this.layout);
        const half = this._size / 2;
        const radius = this._size * (ring === "inner" ? 0.26 : 0.4);
        return {
            x: half + radius * Math.sin(angle),
            y: half - radius * Math.cos(angle),
            r: Math.max(12, this._size * 0.045)
        };
    }

    /** @private Handles SVG click fallback when clicking within a node's hit radius. */
    _onSvgClick(event) {
        if (event.target?.closest?.(".coltrane-node")) return;
        const rect = this._svg.getBoundingClientRect();
        const x = ((event.clientX - rect.left) * this._size) / (rect.width || this._size);
        const y = ((event.clientY - rect.top) * this._size) / (rect.height || this._size);
        for (let pc = 0; pc < ColtraneMath.PITCH_CLASSES; pc++) {
            const p = this._point(pc);
            if (Math.hypot(x - p.x, y - p.y) <= p.r * 1.3) {
                this.playPitchClass(pc, { record: true });
                return;
            }
        }
    }

    /** @private Updates hover highlight state and optional harmonic idle hint. */
    _setHover(pc, axis = null) {
        if (this._hoverPc === pc && this._hoverAxis === axis) return;
        this._hoverPc = pc;
        this._hoverAxis = axis;
        this._syncInfoLine();
        this._renderHover(this._buildPalette());
    }

    /** @private Checks whether a CSS color string represents a dark background. */
    _isDarkColor(color) {
        if (typeof color !== "string") return false;
        const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
        let r, g, b;
        if (hex) {
            const digits = hex[1];
            const full =
                digits.length === 3
                    ? digits[0] + digits[0] + digits[1] + digits[1] + digits[2] + digits[2]
                    : digits;
            r = parseInt(full.slice(0, 2), 16);
            g = parseInt(full.slice(2, 4), 16);
            b = parseInt(full.slice(4, 6), 16);
        } else {
            const rgb = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(color);
            if (!rgb) return false;
            r = Number(rgb[1]);
            g = Number(rgb[2]);
            b = Number(rgb[3]);
        }
        return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
    }

    /** @private Builds theme-matched colors directly from Music Blocks' design tokens. */
    _buildPalette() {
        const text = this._themeColor("--color-text-primary", "#1f2937");
        const background = this._themeColor("--color-bg-primary", "#ffffff");
        const border = this._themeColor("--color-border-primary", "#d1d5db");
        const isDark = this._isDarkColor(background);
        return {
            text,
            background,
            surface: background,
            ink: text,
            border,
            lineStrong: isDark ? "#cbd5e1" : "#1f2937",
            lineMuted: isDark ? "#475569" : "#9ca3af",
            isDark,
            accentWarm: isDark ? "#f59e0b" : "#b45309",
            accentCool: isDark ? "#60a5fa" : "#2563eb",
            webTeal: isDark ? "#2dd4bf" : "#0f766e"
        };
    }

    /** @private Builds SVG polyline/polygon points string for an array of pitch classes. */
    _pointsAttr(pcs) {
        return pcs
            .map(pc => {
                const pt = this._point(pc);
                return pt.x.toFixed(2) + "," + pt.y.toFixed(2);
            })
            .join(" ");
    }

    /** @private Renders Coltrane's architectural 36-ray starburst, concentric bands, and oval weave. */
    _renderStatic(half, pal) {
        const key = [this.layout, this.showAxes, this._size, pal.isDark, pal.ink, pal.surface].join(
            "|"
        );
        if (key === this._staticKey) return;
        this._staticKey = key;

        this._defs.replaceChildren();
        this._backdropGroup.replaceChildren();
        this._webGroup.replaceChildren();

        // Clean flat theme surface (matches Music Blocks canvas with zero decorative AI gradients).
        this._svgEl(
            "rect",
            { x: 0, y: 0, width: this._size, height: this._size, fill: pal.surface },
            this._backdropGroup
        );

        // Outer compass frame + 60 fine degree ticks.
        const outerBezelR = this._size * 0.462;
        const innerHubR = this._size * 0.21;
        this._svgEl(
            "circle",
            {
                "cx": half,
                "cy": half,
                "r": outerBezelR,
                "fill": "none",
                "stroke": pal.lineStrong,
                "stroke-width": 1.15,
                "stroke-opacity": 0.6
            },
            this._backdropGroup
        );
        this._svgEl(
            "circle",
            {
                "cx": half,
                "cy": half,
                "r": this._size * 0.452,
                "fill": "none",
                "stroke": pal.lineMuted,
                "stroke-width": 0.6,
                "stroke-opacity": 0.45
            },
            this._backdropGroup
        );

        for (let tick = 0; tick < 60; tick++) {
            const ang = (tick * 2 * Math.PI) / 60;
            const isMajor = tick % 5 === 0;
            const tickIn = outerBezelR - (isMajor ? this._size * 0.018 : this._size * 0.008);
            this._svgEl(
                "line",
                {
                    "x1": half + tickIn * Math.sin(ang),
                    "y1": half - tickIn * Math.cos(ang),
                    "x2": half + outerBezelR * Math.sin(ang),
                    "y2": half - outerBezelR * Math.cos(ang),
                    "stroke": pal.lineStrong,
                    "stroke-width": isMajor ? 1.1 : 0.65,
                    "stroke-opacity": isMajor ? 0.55 : 0.28
                },
                this._backdropGroup
            );
        }

        // Clean ring orbital boundaries.
        const trackRadii = this.layout === "coltrane" ? [0.4, 0.33, 0.26, 0.21] : [0.4, 0.345];
        for (const r of trackRadii) {
            const isMain = r === 0.4 || r === 0.26;
            this._svgEl(
                "circle",
                {
                    "cx": half,
                    "cy": half,
                    "r": this._size * r,
                    "fill": "none",
                    "stroke": isMain ? pal.lineStrong : pal.lineMuted,
                    "stroke-width": isMain ? 1 : 0.7,
                    "stroke-opacity": isMain ? 0.48 : 0.32
                },
                this._webGroup
            );
        }

        if (!this.showAxes) return;

        // Signature Coltrane Starburst: 36 crisp straight diameters converging through the center!
        const rayOuter = this.layout === "coltrane" ? this._size * 0.445 : this._size * 0.4;
        for (let i = 0; i < 36; i++) {
            const ang = (i * Math.PI) / 36;
            const isPrimary = i % 3 === 0;
            const isMajorThird = i % 12 === 0;
            this._svgEl(
                "line",
                {
                    "x1": half - rayOuter * Math.sin(ang),
                    "y1": half + rayOuter * Math.cos(ang),
                    "x2": half + rayOuter * Math.sin(ang),
                    "y2": half - rayOuter * Math.cos(ang),
                    "stroke": isMajorThird
                        ? pal.accentWarm
                        : isPrimary
                          ? pal.lineStrong
                          : pal.lineMuted,
                    "stroke-width": isMajorThird ? 1.15 : isPrimary ? 0.75 : 0.5,
                    "stroke-opacity": isMajorThird
                        ? pal.isDark
                            ? 0.55
                            : 0.48
                        : isPrimary
                          ? pal.isDark
                              ? 0.26
                              : 0.22
                          : pal.isDark
                            ? 0.14
                            : 0.12
                },
                this._webGroup
            );
        }

        // Exposed focal pinpoint where all 36 rays intersect.
        this._svgEl(
            "circle",
            { "cx": half, "cy": half, "r": 2.2, "fill": pal.accentWarm, "fill-opacity": 0.85 },
            this._webGroup
        );

        const order = ColtraneMath.ORDERS[this.layout] || ColtraneMath.ORDERS.coltrane;
        if (this.layout === "coltrane") {
            // Interlocking elliptical fifths loops framing pairs around the orbital band (#1238).
            const midBandR = this._size * 0.33;
            const loopRx = this._size * 0.042;
            const loopRy = this._size * 0.118;
            for (let i = 0; i < 12; i++) {
                const deg = i * 30 + 15;
                const ang = (deg * Math.PI) / 180;
                const ex = half + midBandR * Math.sin(ang);
                const ey = half - midBandR * Math.cos(ang);
                this._svgEl(
                    "ellipse",
                    {
                        "cx": ex.toFixed(2),
                        "cy": ey.toFixed(2),
                        "rx": loopRx.toFixed(2),
                        "ry": loopRy.toFixed(2),
                        "transform":
                            "rotate(" + deg + " " + ex.toFixed(2) + " " + ey.toFixed(2) + ")",
                        "fill": "none",
                        "stroke": pal.lineStrong,
                        "stroke-width": 0.7,
                        "stroke-opacity": pal.isDark ? 0.28 : 0.25
                    },
                    this._webGroup
                );
            }

            // Whole-tone hexagons + helical fifths link + Major-Third axis triangles.
            for (const pcs of [
                [0, 2, 4, 6, 8, 10],
                [1, 3, 5, 7, 9, 11]
            ]) {
                this._svgEl(
                    "polygon",
                    {
                        "points": this._pointsAttr(pcs),
                        "fill": "none",
                        "stroke": pal.lineMuted,
                        "stroke-width": 0.9,
                        "stroke-opacity": 0.36,
                        "stroke-dasharray": "3 3"
                    },
                    this._webGroup
                );
            }
            this._svgEl(
                "polygon",
                {
                    "points": this._pointsAttr(order),
                    "fill": "none",
                    "stroke": pal.webTeal,
                    "stroke-width": 1.15,
                    "stroke-opacity": pal.isDark ? 0.48 : 0.42
                },
                this._webGroup
            );
            for (const [pcs, stroke, width, opacity] of [
                [[0, 4, 8], pal.accentWarm, 1.35, pal.isDark ? 0.55 : 0.48],
                [[11, 7, 3], pal.accentCool, 1.05, pal.isDark ? 0.35 : 0.3]
            ]) {
                this._svgEl(
                    "polygon",
                    {
                        "points": this._pointsAttr(pcs),
                        "fill": "none",
                        stroke,
                        "stroke-width": width,
                        "stroke-opacity": opacity
                    },
                    this._webGroup
                );
            }

            // Symmetric Coltrane scale-step palindrome (7..1..7) along the upper-right inner arc.
            const stepSeq = ["7", "6", "5", "4", "3", "2", "1", "2", "3", "4", "5", "6", "7"];
            const arcFont = Math.max(7, Math.round(this._size * 0.017));
            const arcR = innerHubR - this._size * 0.022;
            for (let k = 0; k < stepSeq.length; k++) {
                const ang = 0.08 + (k * (Math.PI * 0.62)) / (stepSeq.length - 1);
                const txt = this._svgEl(
                    "text",
                    {
                        "x": half + arcR * Math.sin(ang),
                        "y": half - arcR * Math.cos(ang),
                        "fill": pal.lineStrong,
                        "fill-opacity": 0.54,
                        "font-size": arcFont,
                        "font-weight": "600",
                        "font-family": 'Georgia, "Times New Roman", serif',
                        "text-anchor": "middle",
                        "dominant-baseline": "central"
                    },
                    this._webGroup
                );
                txt.textContent = stepSeq[k];
            }

            // Boxed Giant Steps [1], [2], [5] anchors with crisp inward arrow pointers.
            const numeralR = this._size * 0.474;
            const microFont = Math.max(8, Math.round(this._size * 0.023));
            const halfBox = microFont * 0.7;
            for (const [pc, marker] of [
                [0, "1"],
                [4, "2"],
                [8, "5"]
            ]) {
                const { angle } = ColtraneMath.position(pc, this.layout);
                const sin = Math.sin(angle);
                const cos = Math.cos(angle);
                const mx = half + numeralR * sin;
                const my = half - numeralR * cos;
                const tipR = this._size * 0.443;
                const tx = half + tipR * sin;
                const ty = half - tipR * cos;
                const stamp = this._svgEl(
                    "g",
                    { "class": "coltrane-axis-stamp", "data-axis": pc },
                    this._webGroup
                );
                this._svgEl(
                    "line",
                    {
                        "x1": half + (numeralR - halfBox) * sin,
                        "y1": half - (numeralR - halfBox) * cos,
                        "x2": tx,
                        "y2": ty,
                        "stroke": pal.accentWarm,
                        "stroke-width": 1.25
                    },
                    stamp
                );
                const headLen = 4;
                const wing = 2.6;
                const hx1 = tx + headLen * sin + wing * cos;
                const hy1 = ty - headLen * cos + wing * sin;
                const hx2 = tx + headLen * sin - wing * cos;
                const hy2 = ty - headLen * cos - wing * sin;
                this._svgEl(
                    "polygon",
                    {
                        points:
                            tx.toFixed(1) +
                            "," +
                            ty.toFixed(1) +
                            " " +
                            hx1.toFixed(1) +
                            "," +
                            hy1.toFixed(1) +
                            " " +
                            hx2.toFixed(1) +
                            "," +
                            hy2.toFixed(1),
                        fill: pal.accentWarm
                    },
                    stamp
                );
                this._svgEl(
                    "rect",
                    {
                        "x": mx - halfBox,
                        "y": my - halfBox,
                        "width": halfBox * 2,
                        "height": halfBox * 2,
                        "rx": 1.5,
                        "fill": pal.surface,
                        "stroke": pal.accentWarm,
                        "stroke-width": 1.25
                    },
                    stamp
                );
                const label = this._svgEl(
                    "text",
                    {
                        "x": mx,
                        "y": my,
                        "fill": pal.accentWarm,
                        "font-size": microFont,
                        "font-weight": "700",
                        "font-family": 'Georgia, "Times New Roman", serif',
                        "text-anchor": "middle",
                        "dominant-baseline": "central"
                    },
                    stamp
                );
                label.textContent = marker;
                stamp.addEventListener("pointerenter", () => this._setHover(pc, pc));
                stamp.addEventListener("pointerleave", () => this._setHover(null, null));
                stamp.addEventListener("click", e => {
                    e.stopPropagation();
                    this.playPitchClass(pc);
                });
            }
        } else if (this.layout === "fifths") {
            for (const pcs of [
                [0, 2, 4, 6, 8, 10],
                [1, 3, 5, 7, 9, 11]
            ]) {
                this._svgEl(
                    "polygon",
                    {
                        "points": this._pointsAttr(pcs),
                        "fill": "none",
                        "stroke": pal.webTeal,
                        "stroke-width": 0.95,
                        "stroke-opacity": pal.isDark ? 0.38 : 0.34,
                        "stroke-dasharray": "3 3"
                    },
                    this._webGroup
                );
            }
            this._svgEl(
                "polygon",
                {
                    "points": this._pointsAttr([0, 4, 8]),
                    "fill": "none",
                    "stroke": pal.accentWarm,
                    "stroke-width": 1.2,
                    "stroke-opacity": pal.isDark ? 0.45 : 0.4
                },
                this._webGroup
            );
        } else {
            const fifthsStar = Array.from({ length: 12 }, (_, k) => ColtraneMath.mod12(k * 7));
            this._svgEl(
                "polygon",
                {
                    "points": this._pointsAttr(fifthsStar),
                    "fill": "none",
                    "stroke": pal.webTeal,
                    "stroke-width": 0.9,
                    "stroke-opacity": pal.isDark ? 0.38 : 0.34
                },
                this._webGroup
            );
            this._svgEl(
                "polygon",
                {
                    "points": this._pointsAttr([0, 3, 6, 9]),
                    "fill": "none",
                    "stroke": pal.accentCool,
                    "stroke-width": 0.95,
                    "stroke-opacity": pal.isDark ? 0.35 : 0.3
                },
                this._webGroup
            );
        }
    }

    /** @private Illuminates the major-third triad and fifth neighbors for a hovered pitch/axis. */
    _renderHover(pal) {
        this._hoverGroup.replaceChildren();
        const target = this._hoverAxis !== null ? this._hoverAxis : this._hoverPc;
        if (target === null) return;

        const m3 = [target, ColtraneMath.mod12(target + 4), ColtraneMath.mod12(target + 8)];
        this._svgEl(
            "polygon",
            {
                "points": this._pointsAttr(m3),
                "fill": pal.accentWarm,
                "fill-opacity": pal.isDark ? 0.08 : 0.06,
                "stroke": pal.accentWarm,
                "stroke-width": 1.8,
                "stroke-opacity": 0.85
            },
            this._hoverGroup
        );
        const origin = this._point(target);
        for (const offset of [5, 7]) {
            const nb = this._point(ColtraneMath.mod12(target + offset));
            this._svgEl(
                "line",
                {
                    "x1": origin.x,
                    "y1": origin.y,
                    "x2": nb.x,
                    "y2": nb.y,
                    "stroke": pal.accentCool,
                    "stroke-width": 1.35,
                    "stroke-opacity": 0.72,
                    "stroke-dasharray": "4 3"
                },
                this._hoverGroup
            );
        }
    }

    /** @private Draws smooth calligraphic Bézier melodic trails with directional chevron ticks. */
    _renderTrails(half) {
        this._trailsGroup.replaceChildren();
        for (const [mouse, trail] of this._trails) {
            const color = this._mouseColor(mouse);
            for (let i = 1; i < trail.length; i++) {
                const a = this._point(trail[i - 1]);
                const b = this._point(trail[i]);
                const alpha = 0.2 + (0.76 * i) / (trail.length - 1);
                const mx = (a.x + b.x) / 2;
                const my = (a.y + b.y) / 2;
                const dx = b.x - a.x;
                const dy = b.y - a.y;
                const dist = Math.hypot(dx, dy) || 1;
                const cx = mx * 0.72 + half * 0.28 - (dy / dist) * (this._size * 0.032);
                const cy = my * 0.72 + half * 0.28 + (dx / dist) * (this._size * 0.032);
                const d =
                    "M " +
                    a.x.toFixed(2) +
                    " " +
                    a.y.toFixed(2) +
                    " Q " +
                    cx.toFixed(2) +
                    " " +
                    cy.toFixed(2) +
                    " " +
                    b.x.toFixed(2) +
                    " " +
                    b.y.toFixed(2);
                for (const [width, weight] of [
                    [4.5, 0.14],
                    [1.8, 0.95]
                ]) {
                    this._svgEl(
                        "path",
                        {
                            d,
                            "fill": "none",
                            "stroke": color,
                            "stroke-width": width,
                            "stroke-opacity": (alpha * weight).toFixed(3),
                            "stroke-linecap": "round"
                        },
                        this._trailsGroup
                    );
                }
            }
        }
    }

    /** @private Groups sounding entries by mouse so multi-note chords form a single polygon. */
    _groupSoundingByMouse() {
        const byMouse = new Map();
        for (const sound of this._sounding) {
            let group = byMouse.get(sound.mouse);
            if (!group) {
                group = {
                    mouse: sound.mouse,
                    color: this._mouseColor(sound.mouse),
                    muted: Boolean(sound.muted),
                    pitchClasses: [],
                    names: []
                };
                byMouse.set(sound.mouse, group);
            } else {
                group.muted = group.muted && Boolean(sound.muted);
            }
            sound.pitchClasses.forEach((pc, idx) => {
                group.pitchClasses.push(pc);
                group.names.push(sound.names?.[idx] || ColtraneMath.NAMES[pc]);
            });
        }
        return byMouse;
    }

    /** @private Emits an expanding SVG ripple ring when a pitch class starts sounding. */
    _spawnPulse(p, nodeR, color) {
        if (!this._pulsesGroup) return;
        while (this._pulsesGroup.childNodes.length >= 24) {
            this._pulsesGroup.removeChild(this._pulsesGroup.firstChild);
        }
        const ripple = this._svgEl(
            "circle",
            {
                "cx": p.x,
                "cy": p.y,
                "r": nodeR,
                "fill": "none",
                "stroke": color,
                "stroke-width": 1.6,
                "class": "coltrane-ripple"
            },
            this._pulsesGroup
        );
        ripple.addEventListener("animationend", () => ripple.remove());
    }

    /** @private */
    _render() {
        if (!this._svg) return;
        const pal = this._buildPalette();
        const { ink, surface } = pal;
        const half = this._size / 2;

        this._renderStatic(half, pal);
        this._renderHover(pal);
        this._renderTrails(half);

        // Polygons grouped per mouse so simultaneous records merge into one chord shape.
        this._polyGroup.replaceChildren();
        const lit = new Map();
        for (const group of this._groupSoundingByMouse().values()) {
            const pcs = ColtraneMath.distinct(group.pitchClasses).sort(
                (p, q) =>
                    ColtraneMath.position(p, this.layout).index -
                    ColtraneMath.position(q, this.layout).index
            );
            if (pcs.length >= 2) {
                this._svgEl(
                    "polygon",
                    {
                        "points": this._pointsAttr(pcs),
                        "fill": group.color,
                        "fill-opacity": group.muted ? 0.1 : 0.18,
                        "stroke": group.color,
                        "stroke-width": 1.75,
                        "stroke-opacity": group.muted ? 0.35 : 0.85,
                        "stroke-linejoin": "round"
                    },
                    this._polyGroup
                );
            }
            group.pitchClasses.forEach((pc, i) => {
                const existing = lit.get(pc);
                if (!existing || (existing.muted && !group.muted)) {
                    lit.set(pc, {
                        color: group.color,
                        muted: group.muted,
                        name: group.names[i]
                    });
                }
            });
        }
        if (this._walkPc !== null && !lit.has(this._walkPc)) {
            lit.set(this._walkPc, {
                color: pal.accentCool,
                muted: false,
                name: ColtraneMath.NAMES[this._walkPc]
            });
        }

        // Pitch-class double-ring medallions + onset ripples.
        this._nodesGroup.replaceChildren();
        const fontSize = Math.max(11, Math.round(this._size * 0.036));
        const nextLitPcs = new Set(lit.keys());
        const emittedOnsets = new Set();
        for (const onset of this._pendingOnsets) {
            const op = this._point(onset.pc);
            this._spawnPulse(op, op.r * 1.12, onset.color || pal.accentCool);
            emittedOnsets.add(onset.pc);
        }
        this._pendingOnsets = [];
        for (let pc = 0; pc < ColtraneMath.PITCH_CLASSES; pc++) {
            const p = this._point(pc);
            const on = lit.get(pc);
            const nodeR = on ? p.r * 1.12 : p.r;
            if (on && !on.muted && !this._prevLitPcs.has(pc) && !emittedOnsets.has(pc)) {
                this._spawnPulse(p, nodeR, on.color);
            }

            const nodeGroup = this._svgEl(
                "g",
                { "class": "coltrane-node", "data-pc": pc },
                this._nodesGroup
            );
            const nodeTitle = this._svgEl("title", {}, nodeGroup);
            nodeTitle.textContent =
                ColtraneMath.NAMES[pc] + " — " + _("Click to play and set as starting note");
            if (this._startPc === pc && !this._isRunning()) {
                this._svgEl(
                    "circle",
                    {
                        "cx": p.x,
                        "cy": p.y,
                        "r": nodeR + 4,
                        "fill": "none",
                        "stroke": pal.accentCool,
                        "stroke-width": 1.5,
                        "stroke-dasharray": "3 2.5",
                        "stroke-opacity": 0.85,
                        "class": "coltrane-start-ring"
                    },
                    nodeGroup
                );
            }
            this._svgEl(
                "circle",
                {
                    "cx": p.x,
                    "cy": p.y,
                    "r": nodeR,
                    "fill": surface,
                    "fill-opacity": on?.muted ? 0.72 : 0.96
                },
                nodeGroup
            );
            if (on) {
                this._svgEl(
                    "circle",
                    {
                        "cx": p.x,
                        "cy": p.y,
                        "r": nodeR,
                        "fill": on.color,
                        "fill-opacity": on.muted ? 0.14 : 0.22
                    },
                    nodeGroup
                );
            }

            const isPole = this.showAxes && this.layout === "coltrane" && pc % 4 === 0;
            const isInnerTone = this.layout === "coltrane" && pc % 2 === 0;
            const rimStroke =
                this._focusPc === pc
                    ? ink
                    : on
                      ? on.color
                      : isPole
                        ? pal.accentWarm
                        : pal.lineStrong;
            this._svgEl(
                "circle",
                {
                    "cx": p.x,
                    "cy": p.y,
                    "r": nodeR,
                    "fill": "none",
                    "stroke": rimStroke,
                    "stroke-width": this._focusPc === pc ? 2.6 : on ? 2.3 : isInnerTone ? 1.3 : 1,
                    "stroke-opacity": on?.muted ? 0.55 : on || isPole ? 1 : 0.72,
                    "class": "coltrane-node-rim"
                },
                nodeGroup
            );
            if (on || isPole) {
                this._svgEl(
                    "circle",
                    {
                        "cx": p.x,
                        "cy": p.y,
                        "r": nodeR * 0.78,
                        "fill": "none",
                        "stroke": on ? on.color : pal.accentWarm,
                        "stroke-width": 0.75,
                        "stroke-opacity": on ? 0.52 : 0.4
                    },
                    nodeGroup
                );
            }
            const label = this._svgEl(
                "text",
                {
                    "x": p.x,
                    "y": p.y,
                    "fill": ink,
                    "fill-opacity": on?.muted ? 0.65 : 1,
                    "font-size": fontSize,
                    "font-weight": on ? "700" : "600",
                    "font-family": 'Georgia, "Times New Roman", serif',
                    "text-anchor": "middle",
                    "dominant-baseline": "central"
                },
                nodeGroup
            );
            label.textContent = on ? on.name : ColtraneMath.NAMES[pc];

            nodeGroup.addEventListener("pointerenter", () => this._setHover(pc, null));
            nodeGroup.addEventListener("pointerleave", () => this._setHover(null, null));
            nodeGroup.addEventListener("click", () =>
                this.playPitchClass(pc, { record: true, setStart: true })
            );
        }
        this._prevLitPcs = nextLitPcs;

        // Compact pill badge for equal divisions so the 36-ray starburst vortex stays visible!
        this._hubGroup.replaceChildren();
        const shape = ColtraneMath.symmetricSet(this._sounding.flatMap(s => s.pitchClasses));
        if (shape) {
            const labelText = ColtraneCircle.label(shape.name);
            const hubFont = Math.max(9, Math.round(fontSize * 0.78));
            const pillH = Math.round(hubFont * 1.9);
            const pillW = Math.max(54, Math.round(labelText.length * hubFont * 0.58 + 18));
            this._svgEl(
                "rect",
                {
                    "x": half - pillW / 2,
                    "y": half - pillH / 2,
                    "width": pillW,
                    "height": pillH,
                    "rx": pillH / 2,
                    "fill": surface,
                    "fill-opacity": pal.isDark ? 0.88 : 0.92,
                    "stroke": pal.accentWarm,
                    "stroke-width": 1.15
                },
                this._hubGroup
            );
            const hubText = this._svgEl(
                "text",
                {
                    "x": half,
                    "y": half,
                    "fill": ink,
                    "font-size": hubFont,
                    "font-style": "italic",
                    "font-weight": "600",
                    "font-family": 'Georgia, "Times New Roman", serif',
                    "text-anchor": "middle",
                    "dominant-baseline": "central"
                },
                this._hubGroup
            );
            hubText.textContent = labelText;
        }
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = ColtraneCircle;
}
