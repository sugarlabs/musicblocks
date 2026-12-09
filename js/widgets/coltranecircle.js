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

   _, ColtraneMath, FILLCOLORS, DEFAULTVOICE, PREVIEWVOLUME, announceToScreenReader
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
        this._legendKey = "";
        this._rafId = null;
        this._timeoutId = null;
        this._sampleId = null;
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

    /**
     * @private
     * @param {HTMLElement} body
     */
    _buildBody(body) {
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
            gap: "5px",
            padding: "2px 10px 7px"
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
                padding: "3px 10px",
                borderRadius: "6px",
                border: "1px solid var(--color-border-primary, #999)",
                cursor: "pointer"
            });
            btn.addEventListener("click", () => this.setLayout(key));
            this._layoutButtons.set(key, btn);
            this._toolbar.appendChild(btn);
        }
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
            padding: "3px 10px",
            borderRadius: "6px",
            border: "1px solid var(--color-border-primary, #999)",
            cursor: "pointer"
        });
        this._axesToggle.addEventListener("click", () => this.toggleAxes());
        this._toolbar.appendChild(this._axesToggle);
        body.appendChild(this._toolbar);

        this._canvas = document.createElement("canvas");
        this._canvas.className = "coltrane-canvas";
        Object.assign(this._canvas.style, { display: "block", cursor: "pointer" });
        this._canvas.setAttribute("role", "img");
        this._canvas.addEventListener("click", event => this._onCanvasClick(event));
        // The app's style sheet makes every canvas fill its parent, so the size
        // is given to this holder.
        this._canvasHolder = document.createElement("div");
        Object.assign(this._canvasHolder.style, {
            margin: "0 auto",
            borderRadius: "10px",
            overflow: "hidden",
            border: "1px solid var(--color-border-primary, rgba(148, 163, 184, 0.35))"
        });
        this._canvasHolder.appendChild(this._canvas);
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
        this._canvas.setAttribute("aria-label", titles[this.layout]);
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

    /** @private Syncs segmented layout pills and geometry toggle appearance. */
    _syncToolbarState() {
        const pal = this._buildPalette();
        if (this._layoutButtons) {
            for (const [key, btn] of this._layoutButtons) {
                const active = key === this.layout;
                btn.setAttribute("aria-pressed", active ? "true" : "false");
                btn.style.backgroundColor = active
                    ? pal.isDark
                        ? "rgba(56, 189, 248, 0.18)"
                        : pal.ink
                    : "transparent";
                btn.style.color = active ? (pal.isDark ? pal.accentCool : pal.surface) : pal.text;
                btn.style.borderColor = active
                    ? pal.isDark
                        ? pal.accentCool
                        : pal.ink
                    : pal.border;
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
        this._lastStep = null;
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
     * Plays a pitch class in octave 4, as the pie menus preview a note.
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
            synth.setMasterVolume(PREVIEWVOLUME);
            synth.setVolume(0, DEFAULTVOICE, PREVIEWVOLUME);
            synth.trigger(0, name + "4", 1 / 8, DEFAULTVOICE, null, null);
        } catch (e) {
            // A preview that cannot play is not worth interrupting the user for.
        }
    }

    /** Stops drawing and lets the window go. */
    close() {
        this.closed = true;
        this._cancelFrame();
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

    /** @private Fits the canvas to the window. */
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
        const ratio = window.devicePixelRatio || 1;
        this._canvasHolder.style.width = this._size + "px";
        this._canvasHolder.style.height = this._size + "px";
        this._canvas.width = Math.round(this._size * ratio);
        this._canvas.height = Math.round(this._size * ratio);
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

    /** @private */
    _onCanvasClick(event) {
        const rect = this._canvas.getBoundingClientRect();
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

    /** @private Connects an array of pitch classes into a polygonal path. */
    _strokePitchSequence(ctx, pcs, close = true) {
        if (!pcs || pcs.length === 0) return;
        ctx.beginPath();
        pcs.forEach((pc, idx) => {
            const pt = this._point(pc);
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
        });
        if (close) ctx.closePath();
        ctx.stroke();
    }

    /** @private Draws a centered square frame without relying on Canvas2D rect/strokeRect helpers. */
    _pathSquare(ctx, cx, cy, halfSide) {
        ctx.beginPath();
        ctx.moveTo(cx - halfSide, cy - halfSide);
        ctx.lineTo(cx + halfSide, cy - halfSide);
        ctx.lineTo(cx + halfSide, cy + halfSide);
        ctx.lineTo(cx - halfSide, cy + halfSide);
        ctx.closePath();
    }

    /** @private Draws the radial manuscript bezel, fine degree ticks, and center astrolabe rosette. */
    _drawDialBackdrop(ctx, half, pal) {
        const bezelR = this._size * 0.46;
        if (typeof ctx.createRadialGradient === "function") {
            const paperGrad = ctx.createRadialGradient(half, half, 0, half, half, half * 1.15);
            paperGrad.addColorStop(0, pal.surface);
            paperGrad.addColorStop(1, pal.surfaceEdge);
            ctx.fillStyle = paperGrad;
            ctx.fillRect(0, 0, this._size, this._size);

            const glowGrad = ctx.createRadialGradient(
                half,
                half,
                this._size * 0.03,
                half,
                half,
                bezelR
            );
            glowGrad.addColorStop(0, pal.dialTintInner);
            glowGrad.addColorStop(1, pal.dialTintOuter);
            ctx.fillStyle = glowGrad;
            ctx.beginPath();
            ctx.arc(half, half, bezelR, 0, 2 * Math.PI);
            ctx.fill();
        } else {
            ctx.fillStyle = pal.surface;
            ctx.fillRect(0, 0, this._size, this._size);
        }

        // Double engraved astrolabe bezel + center rosette.
        ctx.strokeStyle = pal.border;
        ctx.globalAlpha = pal.isDark ? 0.36 : 0.32;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(half, half, bezelR, 0, 2 * Math.PI);
        ctx.stroke();

        ctx.globalAlpha = pal.isDark ? 0.2 : 0.18;
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        ctx.arc(half, half, this._size * 0.446, 0, 2 * Math.PI);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(half, half, this._size * 0.118, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(half, half, this._size * 0.098, 0, 2 * Math.PI);
        ctx.stroke();

        for (let tick = 0; tick < 60; tick++) {
            const ang = (tick * 2 * Math.PI) / 60;
            const isMajor = tick % 5 === 0;
            const innerTick = bezelR - (isMajor ? this._size * 0.018 : this._size * 0.009);
            ctx.globalAlpha = isMajor ? 0.5 : 0.22;
            ctx.lineWidth = isMajor ? 1.15 : 0.7;
            ctx.beginPath();
            ctx.moveTo(half + innerTick * Math.sin(ang), half - innerTick * Math.cos(ang));
            ctx.lineTo(half + bezelR * Math.sin(ang), half - bezelR * Math.cos(ang));
            ctx.stroke();
        }
        ctx.globalAlpha = 1;
    }

    /** @private Draws dual orbital tracks, starburst spokes, fifths web, and boxed [1]/[2]/[5] stamps. */
    _drawGeometryWeb(ctx, half, pal) {
        // Dual concentric orbital tracks framing each whole-tone or circle band.
        const bandOffsets = this.layout === "coltrane" ? [0.4, 0.26] : [0.4];
        ctx.strokeStyle = pal.border;
        for (const r of bandOffsets) {
            ctx.globalAlpha = pal.isDark ? 0.38 : 0.34;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.arc(half, half, this._size * r, 0, 2 * Math.PI);
            ctx.stroke();

            ctx.globalAlpha = pal.isDark ? 0.16 : 0.14;
            ctx.lineWidth = 0.65;
            for (const rail of [-0.044, 0.044]) {
                ctx.beginPath();
                ctx.arc(half, half, this._size * (r + rail), 0, 2 * Math.PI);
                ctx.stroke();
            }
        }

        if (!this.showAxes) {
            ctx.globalAlpha = 1;
            return;
        }

        // Dense starburst compass: 12 radial spokes crossing the center + faint hub crosshairs.
        const order = ColtraneMath.ORDERS[this.layout] || ColtraneMath.ORDERS.coltrane;
        const outerR = this._size * 0.442;
        ctx.strokeStyle = pal.border;
        ctx.lineWidth = 0.8;
        ctx.globalAlpha = pal.isDark ? 0.24 : 0.2;
        for (let i = 0; i < 6; i++) {
            const ang = (i * 2 * Math.PI) / ColtraneMath.PITCH_CLASSES;
            ctx.beginPath();
            ctx.moveTo(half - outerR * Math.sin(ang), half + outerR * Math.cos(ang));
            ctx.lineTo(half + outerR * Math.sin(ang), half - outerR * Math.cos(ang));
            ctx.stroke();
        }
        // Offset minor-half-step harmonic spokes echoing Coltrane's radiating ink lines.
        ctx.globalAlpha = pal.isDark ? 0.11 : 0.1;
        ctx.lineWidth = 0.6;
        for (let i = 0; i < 12; i++) {
            const ang = ((i + 0.5) * Math.PI) / ColtraneMath.PITCH_CLASSES;
            ctx.beginPath();
            ctx.moveTo(half - outerR * Math.sin(ang), half + outerR * Math.cos(ang));
            ctx.lineTo(half + outerR * Math.sin(ang), half - outerR * Math.cos(ang));
            ctx.stroke();
        }

        if (this.layout === "coltrane") {
            // Dashed whole-tone hexagons linking inner and outer scales.
            if (typeof ctx.setLineDash === "function") ctx.setLineDash([3, 4]);
            ctx.strokeStyle = pal.border;
            ctx.lineWidth = 0.9;
            ctx.globalAlpha = pal.isDark ? 0.28 : 0.24;
            this._strokePitchSequence(ctx, [0, 2, 4, 6, 8, 10], true);
            this._strokePitchSequence(ctx, [1, 3, 5, 7, 9, 11], true);
            if (typeof ctx.setLineDash === "function") ctx.setLineDash([]);

            // Interlocking helical fifths/fourths weave between the two rings.
            ctx.strokeStyle = pal.webTeal;
            ctx.lineWidth = 1.05;
            ctx.globalAlpha = pal.isDark ? 0.34 : 0.28;
            this._strokePitchSequence(ctx, order, true);

            // Faint tritone/harmonic web chords crossing the inner space.
            ctx.strokeStyle = pal.border;
            ctx.lineWidth = 0.65;
            ctx.globalAlpha = pal.isDark ? 0.14 : 0.12;
            for (let k = 0; k < 6; k++) {
                this._strokePitchSequence(ctx, [k, ColtraneMath.mod12(k + 5)], false);
            }

            // Coltrane Changes / Major-Thirds tonic axis triangles (C-E-Ab and B-G-Eb).
            ctx.strokeStyle = pal.accentWarm;
            ctx.lineWidth = 1.25;
            ctx.globalAlpha = pal.isDark ? 0.42 : 0.35;
            this._strokePitchSequence(ctx, [0, 4, 8], true);

            ctx.strokeStyle = pal.accentCool;
            ctx.lineWidth = 1.05;
            ctx.globalAlpha = pal.isDark ? 0.3 : 0.24;
            this._strokePitchSequence(ctx, [11, 7, 3], true);

            // Etched harmonic scale numerals nested neatly between axes [1] and [2] (1..7).
            const arcFont = Math.max(7, Math.round(this._size * 0.019));
            ctx.font = arcFont + 'px Georgia, "Times New Roman", serif';
            ctx.fillStyle = pal.ink;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.globalAlpha = pal.isDark ? 0.36 : 0.4;
            const arcR = this._size * 0.205;
            for (let step = 1; step <= 7; step++) {
                const ang = ((step - 0.35) * Math.PI) / 11;
                ctx.fillText(
                    String(step),
                    half + arcR * Math.sin(ang),
                    half - arcR * Math.cos(ang)
                );
            }

            // Iconic Giant Steps square-framed [1], [2], [5] axis stamps with inward leaders.
            const axisMarkers = [
                [0, "1"],
                [4, "2"],
                [8, "5"]
            ];
            const numeralR = this._size * 0.472;
            const microFont = Math.max(8, Math.round(this._size * 0.023));
            const halfBox = microFont * 0.72;
            ctx.font = "600 " + microFont + 'px Georgia, "Times New Roman", serif';
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            for (const [pc, marker] of axisMarkers) {
                const { angle } = ColtraneMath.position(pc, this.layout);
                const sin = Math.sin(angle);
                const cos = Math.cos(angle);
                const mx = half + numeralR * sin;
                const my = half - numeralR * cos;

                // Leader tick connecting square stamp to outer bezel.
                ctx.globalAlpha = pal.isDark ? 0.65 : 0.7;
                ctx.strokeStyle = pal.accentWarm;
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(half + (numeralR - halfBox) * sin, half - (numeralR - halfBox) * cos);
                ctx.lineTo(half + this._size * 0.445 * sin, half - this._size * 0.445 * cos);
                ctx.stroke();

                this._pathSquare(ctx, mx, my, halfBox);
                ctx.globalAlpha = pal.isDark ? 0.92 : 0.96;
                ctx.fillStyle = pal.surface;
                ctx.fill();
                ctx.globalAlpha = pal.isDark ? 0.75 : 0.8;
                ctx.strokeStyle = pal.accentWarm;
                ctx.lineWidth = 1;
                ctx.stroke();

                ctx.globalAlpha = pal.isDark ? 0.95 : 0.92;
                ctx.fillStyle = pal.accentWarm;
                ctx.fillText(marker, mx, my);
            }
        } else if (this.layout === "fifths") {
            if (typeof ctx.setLineDash === "function") ctx.setLineDash([3, 4]);
            ctx.strokeStyle = pal.webTeal;
            ctx.lineWidth = 0.95;
            ctx.globalAlpha = pal.isDark ? 0.3 : 0.25;
            this._strokePitchSequence(ctx, [0, 2, 4, 6, 8, 10], true);
            this._strokePitchSequence(ctx, [1, 3, 5, 7, 9, 11], true);
            if (typeof ctx.setLineDash === "function") ctx.setLineDash([]);
            ctx.strokeStyle = pal.accentWarm;
            ctx.globalAlpha = pal.isDark ? 0.34 : 0.28;
            this._strokePitchSequence(ctx, [0, 4, 8], true);
        } else {
            // Chromatic 12-star fifths constellation + diminished axis guide.
            ctx.strokeStyle = pal.webTeal;
            ctx.lineWidth = 0.85;
            ctx.globalAlpha = pal.isDark ? 0.26 : 0.22;
            const fifthsStar = Array.from({ length: 12 }, (_, k) => ColtraneMath.mod12(k * 7));
            this._strokePitchSequence(ctx, fifthsStar, true);
            ctx.strokeStyle = pal.accentCool;
            ctx.globalAlpha = pal.isDark ? 0.26 : 0.22;
            this._strokePitchSequence(ctx, [0, 3, 6, 9], true);
        }
        ctx.globalAlpha = 1;
    }

    /** @private Draws smooth calligraphic Bézier melodic trails for each mouse. */
    _drawTrails(ctx, half) {
        const useCurves = typeof ctx.quadraticCurveTo === "function";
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
                // Pull control point inward toward hub with subtle bow for curved motion.
                const cx = mx * 0.72 + half * 0.28 - (dy / dist) * (this._size * 0.032);
                const cy = my * 0.72 + half * 0.28 + (dx / dist) * (this._size * 0.032);

                for (const [width, weight] of [
                    [4.5, 0.14],
                    [1.8, 0.95]
                ]) {
                    ctx.globalAlpha = alpha * weight;
                    ctx.strokeStyle = color;
                    ctx.lineWidth = width;
                    ctx.beginPath();
                    ctx.moveTo(a.x, a.y);
                    if (useCurves) ctx.quadraticCurveTo(cx, cy, b.x, b.y);
                    else ctx.lineTo(b.x, b.y);
                    ctx.stroke();
                }
            }
        }
        ctx.globalAlpha = 1;
    }

    /** @private */
    _render() {
        const ctx = this._canvas?.getContext && this._canvas.getContext("2d");
        if (!ctx) return;
        const ratio = this._canvas.width / this._size || 1;
        const pal = this._buildPalette();
        const { ink, surface, border } = pal;
        const half = this._size / 2;

        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.clearRect(0, 0, this._size, this._size);

        this._drawDialBackdrop(ctx, half, pal);
        this._drawGeometryWeb(ctx, half, pal);
        this._drawTrails(ctx, half);

        // Notes sounding together form a luminous harmonic polygon, in drawing order.
        const lit = new Map();
        for (const sound of this._sounding) {
            const color = this._mouseColor(sound.mouse);
            const pcs = ColtraneMath.distinct(sound.pitchClasses).sort(
                (p, q) =>
                    ColtraneMath.position(p, this.layout).index -
                    ColtraneMath.position(q, this.layout).index
            );
            if (pcs.length >= 2) {
                ctx.globalAlpha = sound.muted ? 0.1 : 0.18;
                ctx.fillStyle = color;
                ctx.beginPath();
                pcs.forEach((pc, i) => {
                    const p = this._point(pc);
                    if (i === 0) ctx.moveTo(p.x, p.y);
                    else ctx.lineTo(p.x, p.y);
                });
                ctx.closePath();
                ctx.fill();

                ctx.globalAlpha = sound.muted ? 0.35 : 0.85;
                ctx.strokeStyle = color;
                ctx.lineWidth = 1.75;
                ctx.stroke();
                ctx.globalAlpha = 1;
            }
            sound.pitchClasses.forEach((pc, i) => {
                if (!lit.has(pc)) {
                    lit.set(pc, {
                        color,
                        muted: sound.muted,
                        name: sound.names?.[i] || ColtraneMath.NAMES[pc]
                    });
                }
            });
        }

        // The 12 pitch-class nodes rendered as double-ringed ink medallions.
        const fontSize = Math.max(11, Math.round(this._size * 0.036));
        ctx.font = "600 " + fontSize + 'px Georgia, "Times New Roman", serif';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (let pc = 0; pc < ColtraneMath.PITCH_CLASSES; pc++) {
            const p = this._point(pc);
            const on = lit.get(pc);
            const nodeR = on ? p.r * 1.12 : p.r;
            if (on) {
                ctx.globalAlpha = on.muted ? 0.1 : 0.2;
                ctx.fillStyle = on.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r * 1.44, 0, 2 * Math.PI);
                ctx.fill();
            }

            // Opaque parchment/obsidian base so lines stop crisply at the stamp perimeter.
            ctx.globalAlpha = on?.muted ? 0.65 : 0.94;
            ctx.beginPath();
            ctx.arc(p.x, p.y, nodeR, 0, 2 * Math.PI);
            ctx.fillStyle = surface;
            ctx.fill();

            if (on) {
                // Translucent colored glaze + strong outer ring instead of flat opaque sticker.
                ctx.globalAlpha = on.muted ? 0.14 : 0.24;
                ctx.fillStyle = on.color;
                ctx.beginPath();
                ctx.arc(p.x, p.y, nodeR, 0, 2 * Math.PI);
                ctx.fill();
            }

            ctx.globalAlpha = on?.muted ? 0.55 : 1;
            ctx.lineWidth = this._focusPc === pc ? 2.8 : on ? 2.2 : 1.15;
            ctx.strokeStyle =
                this._focusPc === pc
                    ? ink
                    : on
                      ? on.color
                      : this.showAxes && this.layout === "coltrane" && pc % 4 === 0
                        ? pal.accentWarm
                        : border;
            ctx.beginPath();
            ctx.arc(p.x, p.y, nodeR, 0, 2 * Math.PI);
            ctx.stroke();

            // Inner hairline stamp ring for active notes and tonic Giant Steps poles.
            if (on || (this.showAxes && this.layout === "coltrane" && pc % 4 === 0)) {
                ctx.globalAlpha = on ? 0.48 : 0.38;
                ctx.lineWidth = 0.75;
                ctx.strokeStyle = on ? on.color : pal.accentWarm;
                ctx.beginPath();
                ctx.arc(p.x, p.y, nodeR * 0.82, 0, 2 * Math.PI);
                ctx.stroke();
            }

            ctx.globalAlpha = on?.muted ? 0.65 : 1;
            ctx.fillStyle = ink;
            ctx.fillText(on ? on.name : ColtraneMath.NAMES[pc], p.x, p.y);
        }

        // The equal division of the octave the sounding notes make, if any.
        const shape = ColtraneMath.symmetricSet(this._sounding.flatMap(s => s.pitchClasses));
        if (shape) {
            const hubR = this._size * 0.122;
            const hubFont = Math.max(9, Math.round(fontSize * 0.8));
            ctx.globalAlpha = pal.isDark ? 0.94 : 0.96;
            ctx.fillStyle = surface;
            ctx.beginPath();
            ctx.arc(half, half, hubR, 0, 2 * Math.PI);
            ctx.fill();

            ctx.globalAlpha = pal.isDark ? 0.55 : 0.5;
            ctx.strokeStyle = pal.accentWarm;
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.globalAlpha = 1;
            ctx.fillStyle = ink;
            ctx.font = "italic 600 " + hubFont + 'px Georgia, "Times New Roman", serif';
            ctx.fillText(ColtraneCircle.label(shape.name), half, half);
        }
        ctx.globalAlpha = 1;
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = ColtraneCircle;
}
