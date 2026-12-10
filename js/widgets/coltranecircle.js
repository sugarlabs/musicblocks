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
        this._staticKey = "";
        this._legendKey = "";
        this._svgUid = ++ColtraneCircle._nextUid;
        this._rafId = null;
        this._timeoutId = null;
        this._sampleId = null;
        this._previewTimerId = null;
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

        const clearButton = widgetWindow.addButton(
            "erase-button.svg",
            ColtraneCircle.ICONSIZE,
            _("Clear")
        );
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
            "  0% { opacity: 0.72; transform: scale(1); }",
            "  100% { opacity: 0; transform: scale(1.9); }",
            "}",
            ".windowFrame.coltrane-window-frame {",
            "  border: 1px solid #c5bba9 !important;",
            "  background-color: #f1ebe0 !important;",
            "  box-shadow: 0 14px 36px rgba(28, 25, 23, 0.16) !important;",
            "}",
            ".windowFrame.coltrane-window-frame > .wfTopBar {",
            "  background-color: #e4dccb !important;",
            "  border-bottom: 1px solid #c5bba9 !important;",
            "}",
            ".windowFrame.coltrane-window-frame > .wfTopBar .wftTitle {",
            "  font-family: Georgia, 'Times New Roman', serif;",
            "  letter-spacing: 0.08em;",
            "  color: #292524 !important;",
            "}",
            ".windowFrame.coltrane-window-frame .wfbToolbar {",
            "  background: transparent !important;",
            "  gap: 4px;",
            "  padding: 4px;",
            "}",
            ".windowFrame.coltrane-window-frame .wfbtItem {",
            "  background-color: #e9e2d3 !important;",
            "  border: 1px solid #c5bba9 !important;",
            "  border-radius: 6px !important;",
            "  transition: background-color 0.15s ease, border-color 0.15s ease;",
            "}",
            ".windowFrame.coltrane-window-frame .wfbtItem:hover {",
            "  background-color: #dfd4be !important;",
            "  border-color: #b45309 !important;",
            "}",
            "body.dark .windowFrame.coltrane-window-frame {",
            "  border: 1px solid rgba(148, 163, 184, 0.28) !important;",
            "  background-color: #0d1526 !important;",
            "  box-shadow: 0 18px 42px rgba(0, 0, 0, 0.55) !important;",
            "}",
            "body.dark .windowFrame.coltrane-window-frame > .wfTopBar {",
            "  background-color: #131d35 !important;",
            "  border-bottom: 1px solid rgba(148, 163, 184, 0.22) !important;",
            "}",
            "body.dark .windowFrame.coltrane-window-frame > .wfTopBar .wftTitle {",
            "  color: #e2e8f0 !important;",
            "}",
            "body.dark .windowFrame.coltrane-window-frame .wfbtItem {",
            "  background-color: #17233d !important;",
            "  border: 1px solid rgba(148, 163, 184, 0.28) !important;",
            "}",
            "body.dark .windowFrame.coltrane-window-frame .wfbtItem:hover {",
            "  background-color: #1e293b !important;",
            "  border-color: #38bdf8 !important;",
            "}",
            'body.dark .windowFrame.coltrane-window-frame .wfbtItem img[src*="circle.svg"] {',
            "  filter: invert(0.88);",
            "}",
            ".coltrane-svg { display: block; width: 100%; height: 100%; user-select: none; }",
            ".coltrane-node { cursor: pointer; }",
            ".coltrane-node:hover .coltrane-node-rim { stroke-width: 2.2; }",
            ".coltrane-axis-stamp { cursor: pointer; }",
            ".coltrane-ripple { pointer-events: none; transform-box: fill-box; transform-origin: center; animation: coltrane-ripple 0.75s ease-out forwards; }"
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
            ["coltrane", _("Tone Circle")],
            ["fifths", _("Fifths")],
            ["chromatic", _("Chromatic")]
        ];
        for (const [key, text] of layoutLabels) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "coltrane-layout-btn";
            btn.dataset.layout = key;
            btn.textContent = text;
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
            button.addEventListener("click", () => this.playPitchClass(pc));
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
        this.layout = ColtraneMath.ORDERS[layout] ? layout : "coltrane";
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
    }

    /** Forgets the trails, for a new run or the Clear button. */
    reset() {
        this._watchUntil = Date.now() + ColtraneCircle.IDLE_MS;
        this._trails.clear();
        this._seen.clear();
        this._held.clear();
        this._pending = [];
        this._sounding = [];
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
        }
    }

    /**
     * Plays a pitch class in octave 4, restoring prior volume if idle so active
     * playback mix is never left at preview gain.
     * @param {number} pc
     */
    playPitchClass(pc) {
        const synth = this.activity?.logo?.synth;
        if (!synth) return;
        const name = ColtraneMath.NAMES[pc].replace("♯", "#").replace("♭", "b");
        try {
            if (!synth.tone) synth.newTone();
            const tur = this.activity.turtles.ithTurtle(0);
            if (!tur.singer.instrumentNames.includes(DEFAULTVOICE)) {
                synth.createDefaultSynth(0);
                synth.loadSynth(0, DEFAULTVOICE);
            }
            const playing = this._isRunning();
            const prevMasterDb =
                typeof Tone !== "undefined" ? Tone.Destination?.volume?.value : undefined;
            const prevVoiceDb =
                typeof instruments !== "undefined"
                    ? instruments[0]?.[DEFAULTVOICE]?.volume?.value
                    : undefined;
            if (!playing) {
                synth.setMasterVolume(PREVIEWVOLUME);
                synth.setVolume(0, DEFAULTVOICE, PREVIEWVOLUME);
            }
            synth.trigger(0, name + "4", 1 / 8, DEFAULTVOICE, null, null);
            if (!playing && (prevMasterDb !== undefined || prevVoiceDb !== undefined)) {
                if (this._previewTimerId !== null) clearTimeout(this._previewTimerId);
                this._previewTimerId = setTimeout(() => {
                    this._previewTimerId = null;
                    if (
                        prevMasterDb !== undefined &&
                        typeof Tone !== "undefined" &&
                        Tone.Destination?.volume
                    ) {
                        Tone.Destination.volume.rampTo(prevMasterDb, 0.02);
                    }
                    if (
                        prevVoiceDb !== undefined &&
                        typeof instruments !== "undefined" &&
                        instruments[0]?.[DEFAULTVOICE]?.volume &&
                        typeof Tone !== "undefined"
                    ) {
                        const voiceVol = instruments[0][DEFAULTVOICE].volume;
                        if (typeof voiceVol.rampTo === "function")
                            voiceVol.rampTo(prevVoiceDb, 0.02);
                        else voiceVol.value = prevVoiceDb;
                    }
                }, 200);
            }
        } catch (e) {
            // A preview that cannot play is not worth interrupting the user for.
        }
    }

    /** Stops drawing and lets the window go. */
    close() {
        this.closed = true;
        this._cancelFrame();
        if (this._previewTimerId !== null) {
            clearTimeout(this._previewTimerId);
            this._previewTimerId = null;
        }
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
        const now = Date.now();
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

    /** @private */
    _setInfo(text) {
        if (text === this._info) return;
        this._info = text;
        this._infoLine.textContent = text;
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
        this._size = Math.max(240, Math.floor(available || ColtraneCircle.SIZE));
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
                this.playPitchClass(pc);
                return;
            }
        }
    }

    /** @private Updates hover highlight state and optional harmonic idle hint. */
    _setHover(pc, axis = null) {
        if (this._hoverPc === pc && this._hoverAxis === axis) return;
        this._hoverPc = pc;
        this._hoverAxis = axis;
        if (!this._info) {
            if (axis !== null) {
                const axisLabel = axis === 0 ? "1" : axis === 4 ? "2" : "5";
                const triad = [axis, ColtraneMath.mod12(axis + 4), ColtraneMath.mod12(axis + 8)]
                    .map(n => ColtraneMath.NAMES[n])
                    .join(", ");
                this._infoLine.textContent = _("Axis") + " [" + axisLabel + "] — " + triad;
            } else if (pc !== null) {
                const m3 = [pc, ColtraneMath.mod12(pc + 4), ColtraneMath.mod12(pc + 8)]
                    .map(n => ColtraneMath.NAMES[n])
                    .join(", ");
                const p4 = ColtraneMath.NAMES[ColtraneMath.mod12(pc + 5)];
                const p5 = ColtraneMath.NAMES[ColtraneMath.mod12(pc + 7)];
                this._infoLine.textContent =
                    ColtraneMath.NAMES[pc] + " — M3: " + m3 + " · P5: " + p4 + " / " + p5;
            } else {
                this._infoLine.textContent = "";
            }
        }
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

    /** @private Builds theme-aware colors for the manuscript dial and observatory overlays. */
    _buildPalette() {
        const text = this._themeColor("--color-text-primary", "#222");
        const background = this._themeColor("--color-bg-primary", "#fff");
        const border = this._themeColor("--color-border-primary", "#999");
        const isDark = this._isDarkColor(background);
        return {
            text,
            background,
            surface: isDark ? "#0b1120" : "#faf7ef",
            surfaceEdge: isDark ? "#060913" : "#efe8d8",
            ink: isDark ? "#e2e8f0" : "#1f2421",
            border,
            isDark,
            accentWarm: isDark ? "#f59e0b" : "#b45309",
            accentCool: isDark ? "#38bdf8" : "#1d4ed8",
            webTeal: isDark ? "#2dd4bf" : "#0f766e",
            dialTintInner: isDark ? "rgba(56, 189, 248, 0.1)" : "rgba(180, 83, 9, 0.045)",
            dialTintOuter: isDark ? "rgba(6, 9, 19, 0)" : "rgba(239, 232, 216, 0)"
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

    /** @private Draws the radial manuscript gradients, compass ticks, dual orbital tracks, and axes. */
    _renderStatic(half, pal) {
        const key = [this.layout, this.showAxes, this._size, pal.isDark, pal.ink].join("|");
        if (key === this._staticKey) return;
        this._staticKey = key;

        this._defs.replaceChildren();
        this._backdropGroup.replaceChildren();
        this._webGroup.replaceChildren();

        const paperId = "coltrane-paper-" + this._svgUid;
        const glowId = "coltrane-glow-" + this._svgUid;
        const paperGrad = this._svgEl(
            "radialGradient",
            { id: paperId, cx: "50%", cy: "50%", r: "60%" },
            this._defs
        );
        this._svgEl("stop", { "offset": "0%", "stop-color": pal.surface }, paperGrad);
        this._svgEl("stop", { "offset": "100%", "stop-color": pal.surfaceEdge }, paperGrad);

        const glowGrad = this._svgEl(
            "radialGradient",
            { id: glowId, cx: "50%", cy: "50%", r: "50%" },
            this._defs
        );
        this._svgEl("stop", { "offset": "0%", "stop-color": pal.dialTintInner }, glowGrad);
        this._svgEl("stop", { "offset": "100%", "stop-color": pal.dialTintOuter }, glowGrad);

        // Background manuscript/observatory plate & bezel.
        const bezelR = this._size * 0.46;
        this._svgEl(
            "rect",
            { x: 0, y: 0, width: this._size, height: this._size, fill: "url(#" + paperId + ")" },
            this._backdropGroup
        );
        this._svgEl(
            "circle",
            { cx: half, cy: half, r: bezelR, fill: "url(#" + glowId + ")" },
            this._backdropGroup
        );
        for (const [rFactor, opacity, width] of [
            [0.46, pal.isDark ? 0.38 : 0.34, 1],
            [0.446, pal.isDark ? 0.2 : 0.18, 0.75],
            [0.122, pal.isDark ? 0.24 : 0.22, 0.85],
            [0.098, pal.isDark ? 0.18 : 0.16, 0.7]
        ]) {
            this._svgEl(
                "circle",
                {
                    "cx": half,
                    "cy": half,
                    "r": this._size * rFactor,
                    "fill": "none",
                    "stroke": pal.border,
                    "stroke-width": width,
                    "stroke-opacity": opacity
                },
                this._backdropGroup
            );
        }

        // 60-division graduated compass scale.
        for (let tick = 0; tick < 60; tick++) {
            const ang = (tick * 2 * Math.PI) / 60;
            const isMajor = tick % 5 === 0;
            const innerTick = bezelR - (isMajor ? this._size * 0.018 : this._size * 0.009);
            this._svgEl(
                "line",
                {
                    "x1": half + innerTick * Math.sin(ang),
                    "y1": half - innerTick * Math.cos(ang),
                    "x2": half + bezelR * Math.sin(ang),
                    "y2": half - bezelR * Math.cos(ang),
                    "stroke": pal.border,
                    "stroke-width": isMajor ? 1.15 : 0.7,
                    "stroke-opacity": isMajor ? 0.5 : 0.22
                },
                this._backdropGroup
            );
        }

        // Dual concentric orbital tracks framing each ring.
        const bandOffsets = this.layout === "coltrane" ? [0.4, 0.26] : [0.4];
        for (const r of bandOffsets) {
            this._svgEl(
                "circle",
                {
                    "cx": half,
                    "cy": half,
                    "r": this._size * r,
                    "fill": "none",
                    "stroke": pal.border,
                    "stroke-width": 0.9,
                    "stroke-opacity": pal.isDark ? 0.38 : 0.34
                },
                this._webGroup
            );
            for (const rail of [-0.044, 0.044]) {
                this._svgEl(
                    "circle",
                    {
                        "cx": half,
                        "cy": half,
                        "r": this._size * (r + rail),
                        "fill": "none",
                        "stroke": pal.border,
                        "stroke-width": 0.65,
                        "stroke-opacity": pal.isDark ? 0.16 : 0.14
                    },
                    this._webGroup
                );
            }
        }

        if (!this.showAxes) return;

        // 12 tritone + half-step starburst diameters radiating through the hub.
        const order = ColtraneMath.ORDERS[this.layout] || ColtraneMath.ORDERS.coltrane;
        const outerR = this._size * 0.442;
        for (let i = 0; i < 6; i++) {
            const ang = (i * 2 * Math.PI) / ColtraneMath.PITCH_CLASSES;
            this._svgEl(
                "line",
                {
                    "x1": half - outerR * Math.sin(ang),
                    "y1": half + outerR * Math.cos(ang),
                    "x2": half + outerR * Math.sin(ang),
                    "y2": half - outerR * Math.cos(ang),
                    "stroke": pal.border,
                    "stroke-width": 0.8,
                    "stroke-opacity": pal.isDark ? 0.24 : 0.2
                },
                this._webGroup
            );
        }
        for (let i = 0; i < 12; i++) {
            const ang = ((i + 0.5) * Math.PI) / ColtraneMath.PITCH_CLASSES;
            this._svgEl(
                "line",
                {
                    "x1": half - outerR * Math.sin(ang),
                    "y1": half + outerR * Math.cos(ang),
                    "x2": half + outerR * Math.sin(ang),
                    "y2": half - outerR * Math.cos(ang),
                    "stroke": pal.border,
                    "stroke-width": 0.6,
                    "stroke-opacity": pal.isDark ? 0.11 : 0.1
                },
                this._webGroup
            );
        }

        if (this.layout === "coltrane") {
            // Dashed whole-tone hexagons + helical fifths weave + axis triangles.
            for (const pcs of [
                [0, 2, 4, 6, 8, 10],
                [1, 3, 5, 7, 9, 11]
            ]) {
                this._svgEl(
                    "polygon",
                    {
                        "points": this._pointsAttr(pcs),
                        "fill": "none",
                        "stroke": pal.border,
                        "stroke-width": 0.9,
                        "stroke-opacity": pal.isDark ? 0.28 : 0.24,
                        "stroke-dasharray": "3 4"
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
                    "stroke-width": 1.05,
                    "stroke-opacity": pal.isDark ? 0.34 : 0.28
                },
                this._webGroup
            );
            for (let k = 0; k < 6; k++) {
                const a = this._point(k);
                const b = this._point(ColtraneMath.mod12(k + 5));
                this._svgEl(
                    "line",
                    {
                        "x1": a.x,
                        "y1": a.y,
                        "x2": b.x,
                        "y2": b.y,
                        "stroke": pal.border,
                        "stroke-width": 0.65,
                        "stroke-opacity": pal.isDark ? 0.14 : 0.12
                    },
                    this._webGroup
                );
            }
            for (const [pcs, stroke, width, opacity] of [
                [[0, 4, 8], pal.accentWarm, 1.25, pal.isDark ? 0.42 : 0.35],
                [[11, 7, 3], pal.accentCool, 1.05, pal.isDark ? 0.3 : 0.24]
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

            // Inner-arc scale numerals (1..7) nested strictly between axes C and E.
            const arcFont = Math.max(7, Math.round(this._size * 0.018));
            const arcR = this._size * 0.182;
            for (let step = 1; step <= 7; step++) {
                const ang = 0.36 + ((step - 1) * (Math.PI * 0.42)) / 6;
                const txt = this._svgEl(
                    "text",
                    {
                        "x": half + arcR * Math.sin(ang),
                        "y": half - arcR * Math.cos(ang),
                        "fill": pal.ink,
                        "fill-opacity": pal.isDark ? 0.38 : 0.42,
                        "font-size": arcFont,
                        "font-family": 'Georgia, "Times New Roman", serif',
                        "text-anchor": "middle",
                        "dominant-baseline": "central"
                    },
                    this._webGroup
                );
                txt.textContent = String(step);
            }

            // Interactive boxed Giant Steps [1], [2], [5] axis stamps with leader ticks.
            const numeralR = this._size * 0.472;
            const microFont = Math.max(8, Math.round(this._size * 0.023));
            const halfBox = microFont * 0.72;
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
                        "x2": half + this._size * 0.445 * sin,
                        "y2": half - this._size * 0.445 * cos,
                        "stroke": pal.accentWarm,
                        "stroke-width": 1,
                        "stroke-opacity": pal.isDark ? 0.65 : 0.7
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
                        "rx": 2,
                        "fill": pal.surface,
                        "fill-opacity": 0.94,
                        "stroke": pal.accentWarm,
                        "stroke-width": 1,
                        "stroke-opacity": pal.isDark ? 0.78 : 0.82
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
                        "font-weight": "600",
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
                        "stroke-opacity": pal.isDark ? 0.3 : 0.25,
                        "stroke-dasharray": "3 4"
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
                    "stroke-width": 1.15,
                    "stroke-opacity": pal.isDark ? 0.36 : 0.3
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
                    "stroke-width": 0.85,
                    "stroke-opacity": pal.isDark ? 0.28 : 0.24
                },
                this._webGroup
            );
            this._svgEl(
                "polygon",
                {
                    "points": this._pointsAttr([0, 3, 6, 9]),
                    "fill": "none",
                    "stroke": pal.accentCool,
                    "stroke-width": 0.9,
                    "stroke-opacity": pal.isDark ? 0.28 : 0.24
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
        const { ink, surface, border } = pal;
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
                if (!lit.has(pc)) {
                    lit.set(pc, {
                        color: group.color,
                        muted: group.muted,
                        name: group.names[i]
                    });
                }
            });
        }

        // Pitch-class double-ring medallions + onset ripples.
        this._nodesGroup.replaceChildren();
        const fontSize = Math.max(11, Math.round(this._size * 0.036));
        const nextLitPcs = new Set(lit.keys());
        for (let pc = 0; pc < ColtraneMath.PITCH_CLASSES; pc++) {
            const p = this._point(pc);
            const on = lit.get(pc);
            const nodeR = on ? p.r * 1.12 : p.r;
            if (on && !on.muted && !this._prevLitPcs.has(pc)) {
                this._spawnPulse(p, nodeR, on.color);
            }

            const nodeGroup = this._svgEl(
                "g",
                { "class": "coltrane-node", "data-pc": pc },
                this._nodesGroup
            );
            if (on) {
                this._svgEl(
                    "circle",
                    {
                        "cx": p.x,
                        "cy": p.y,
                        "r": p.r * 1.44,
                        "fill": on.color,
                        "fill-opacity": on.muted ? 0.1 : 0.2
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
                    "fill-opacity": on?.muted ? 0.65 : 0.94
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
                        "fill-opacity": on.muted ? 0.14 : 0.24
                    },
                    nodeGroup
                );
            }

            const isPole = this.showAxes && this.layout === "coltrane" && pc % 4 === 0;
            const rimStroke =
                this._focusPc === pc ? ink : on ? on.color : isPole ? pal.accentWarm : border;
            this._svgEl(
                "circle",
                {
                    "cx": p.x,
                    "cy": p.y,
                    "r": nodeR,
                    "fill": "none",
                    "stroke": rimStroke,
                    "stroke-width": this._focusPc === pc ? 2.8 : on ? 2.2 : 1.15,
                    "stroke-opacity": on?.muted ? 0.55 : 1,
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
                        "r": nodeR * 0.82,
                        "fill": "none",
                        "stroke": on ? on.color : pal.accentWarm,
                        "stroke-width": 0.75,
                        "stroke-opacity": on ? 0.48 : 0.38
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
                    "font-weight": "600",
                    "font-family": 'Georgia, "Times New Roman", serif',
                    "text-anchor": "middle",
                    "dominant-baseline": "central"
                },
                nodeGroup
            );
            label.textContent = on ? on.name : ColtraneMath.NAMES[pc];

            nodeGroup.addEventListener("pointerenter", () => this._setHover(pc, null));
            nodeGroup.addEventListener("pointerleave", () => this._setHover(null, null));
            nodeGroup.addEventListener("click", () => this.playPitchClass(pc));
        }
        this._prevLitPcs = nextLitPcs;

        // Center symmetric-set medallion inside the inner rosette.
        this._hubGroup.replaceChildren();
        const shape = ColtraneMath.symmetricSet(this._sounding.flatMap(s => s.pitchClasses));
        if (shape) {
            const hubR = this._size * 0.122;
            const hubFont = Math.max(9, Math.round(fontSize * 0.8));
            this._svgEl(
                "circle",
                {
                    "cx": half,
                    "cy": half,
                    "r": hubR,
                    "fill": surface,
                    "fill-opacity": pal.isDark ? 0.94 : 0.96,
                    "stroke": pal.accentWarm,
                    "stroke-width": 1,
                    "stroke-opacity": pal.isDark ? 0.55 : 0.5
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
            hubText.textContent = ColtraneCircle.label(shape.name);
        }
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = ColtraneCircle;
}
