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
        this._layoutButton.onclick = () => this.setLayout(ColtraneMath.nextLayout(this.layout));

        const clearButton = widgetWindow.addButton(
            "erase-button.svg",
            ColtraneCircle.ICONSIZE,
            _("Clear")
        );
        clearButton.onclick = () => this.reset();

        this._buildBody(widgetWindow.getWidgetBody());
        this.setLayout(this.layout);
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
            fontWeight: "bold",
            padding: "6px 8px",
            textAlign: "center",
            color: "var(--color-text-primary, #222)"
        });
        body.appendChild(this._title);

        this._canvas = document.createElement("canvas");
        this._canvas.className = "coltrane-canvas";
        Object.assign(this._canvas.style, { display: "block", cursor: "pointer" });
        this._canvas.setAttribute("role", "img");
        this._canvas.addEventListener("click", event => this._onCanvasClick(event));
        // The app's style sheet makes every canvas fill its parent, so the size
        // is given to this holder.
        this._canvasHolder = document.createElement("div");
        Object.assign(this._canvasHolder.style, { margin: "0 auto" });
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
            padding: "4px 8px",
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
        this._render();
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

    /** @private */
    _render() {
        const ctx = this._canvas?.getContext && this._canvas.getContext("2d");
        if (!ctx) return;
        const ratio = this._canvas.width / this._size || 1;
        const text = this._themeColor("--color-text-primary", "#222");
        const background = this._themeColor("--color-bg-primary", "#fff");
        const border = this._themeColor("--color-border-primary", "#999");
        const half = this._size / 2;

        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.clearRect(0, 0, this._size, this._size);
        ctx.fillStyle = background;
        ctx.fillRect(0, 0, this._size, this._size);

        // Guide rings.
        ctx.strokeStyle = border;
        ctx.lineWidth = 1;
        const rings = this.layout === "coltrane" ? [0.4, 0.26] : [0.4];
        for (const r of rings) {
            ctx.beginPath();
            ctx.arc(half, half, this._size * r, 0, 2 * Math.PI);
            ctx.stroke();
        }

        // Trails: older lines fade out.
        for (const [mouse, trail] of this._trails) {
            const color = this._mouseColor(mouse);
            for (let i = 1; i < trail.length; i++) {
                const a = this._point(trail[i - 1]);
                const b = this._point(trail[i]);
                ctx.globalAlpha = 0.15 + (0.75 * i) / (trail.length - 1);
                ctx.strokeStyle = color;
                ctx.lineWidth = 3;
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
            }
        }
        ctx.globalAlpha = 1;

        // Notes sounding together form a polygon, in the order they are drawn.
        const lit = new Map();
        for (const sound of this._sounding) {
            const color = this._mouseColor(sound.mouse);
            const pcs = ColtraneMath.distinct(sound.pitchClasses).sort(
                (p, q) =>
                    ColtraneMath.position(p, this.layout).index -
                    ColtraneMath.position(q, this.layout).index
            );
            if (pcs.length >= 2) {
                ctx.globalAlpha = sound.muted ? 0.12 : 0.25;
                ctx.fillStyle = color;
                ctx.beginPath();
                pcs.forEach((pc, i) => {
                    const p = this._point(pc);
                    if (i === 0) ctx.moveTo(p.x, p.y);
                    else ctx.lineTo(p.x, p.y);
                });
                ctx.closePath();
                ctx.fill();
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

        // The notes.
        const fontSize = Math.max(11, Math.round(this._size * 0.035));
        ctx.font = "bold " + fontSize + "px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (let pc = 0; pc < ColtraneMath.PITCH_CLASSES; pc++) {
            const p = this._point(pc);
            const on = lit.get(pc);
            ctx.globalAlpha = on?.muted ? 0.5 : 1;
            ctx.beginPath();
            ctx.arc(p.x, p.y, on ? p.r * 1.15 : p.r, 0, 2 * Math.PI);
            ctx.fillStyle = on ? on.color : background;
            ctx.fill();
            ctx.lineWidth = this._focusPc === pc ? 3 : 1.5;
            ctx.strokeStyle = this._focusPc === pc ? text : border;
            ctx.stroke();
            ctx.globalAlpha = 1;
            ctx.fillStyle = on ? "#fff" : text;
            ctx.fillText(on ? on.name : ColtraneMath.NAMES[pc], p.x, p.y);
        }

        // The equal division of the octave the sounding notes make, if any.
        const shape = ColtraneMath.symmetricSet(this._sounding.flatMap(s => s.pitchClasses));
        if (shape) {
            ctx.fillStyle = text;
            ctx.font = fontSize + "px sans-serif";
            ctx.fillText(ColtraneCircle.label(shape.name), half, half);
        }
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = ColtraneCircle;
}
