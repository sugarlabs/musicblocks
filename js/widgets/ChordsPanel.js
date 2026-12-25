/**
 * MusicBlocks
 *
 * @copyright 2026 Music Blocks Contributors
 *
 * @license
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation; either version 3 of the License, or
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

/* global _, DEFAULTVOICE, FIXEDSOLFEGE, VOICENAMES, convertFromSolfege */

/**
 * @file ChordsPanel.js
 * @description Touch-friendly playback panel for Chords blocks.
 * Displays chords registered from standalone Chords blocks (on Play) and
 * Start-stack Chords blocks (as playback reaches them), with individual note
 * buttons, a Play once button, and a Sustain toggle per chord.
 */

const SOLFEGE_FALLBACK_MAP = {
    do: "C",
    re: "D",
    mi: "E",
    fa: "F",
    sol: "G",
    la: "A",
    ti: "B",
    si: "B"
};

class ChordsPanel {
    /**
     * @param {object} activity - Main MusicBlocks activity instance.
     * @param {object} [deps] - Optional dependency overrides for testing.
     */
    constructor(activity, deps = {}) {
        this.activity = activity;
        this._deps = deps;
        this._chords = new Map();
        this._sustainedChords = new Map();
        this.widgetWindow = null;
    }

    /**
     * Resolves a raw instrument value (localized or internal) to a synth voice name.
     *
     * @param {*} rawInstrument
     * @returns {string}
     */
    static normalizeInstrument(rawInstrument) {
        const fallback = typeof DEFAULTVOICE !== "undefined" ? DEFAULTVOICE : "piano";
        if (rawInstrument === null || rawInstrument === undefined || rawInstrument === "") {
            return fallback;
        }
        const raw = String(rawInstrument).trim();
        if (!raw) {
            return fallback;
        }
        if (typeof VOICENAMES !== "undefined" && VOICENAMES) {
            for (const voice in VOICENAMES) {
                if (VOICENAMES[voice][0] === raw || VOICENAMES[voice][1] === raw) {
                    return VOICENAMES[voice][1];
                }
            }
        }
        return raw;
    }

    /**
     * Converts a solfege or note name (with optional accidentals) to standard note letter format.
     *
     * @param {*} rawName
     * @returns {string}
     */
    static resolvePitchName(rawName) {
        if (rawName === null || rawName === undefined) {
            return "G";
        }
        let name = String(rawName).trim().replace(/♯/g, "#").replace(/♭/g, "b");
        if (!name) {
            return "G";
        }
        if (typeof convertFromSolfege === "function") {
            const converted = convertFromSolfege(name);
            if (converted) {
                name = converted;
            }
        }
        const lower = name.toLowerCase();
        if (typeof FIXEDSOLFEGE !== "undefined" && FIXEDSOLFEGE && FIXEDSOLFEGE[lower]) {
            return FIXEDSOLFEGE[lower];
        }
        if (SOLFEGE_FALLBACK_MAP[lower]) {
            return SOLFEGE_FALLBACK_MAP[lower];
        }
        return name.charAt(0).toUpperCase() + name.slice(1);
    }

    /**
     * Extracts instrument and pitch list from a Chords block and its clamped Pitch blocks.
     *
     * @param {object} logo - Logo interpreter instance.
     * @param {number} turtle - Turtle index.
     * @param {number} blk - Block index of the Chords block.
     * @param {string} [instrumentOverride] - Pre-evaluated instrument name.
     * @returns {{ id: string, blk: number, instrument: string, notes: string[] } | null}
     */
    static extractChordFromBlock(logo, turtle, blk, instrumentOverride) {
        const blockList =
            (logo && logo.blockList) || (logo && logo.blocks && logo.blocks.blockList) || null;
        if (!blockList || !blockList[blk]) {
            return null;
        }

        const chordBlk = blockList[blk];
        const conns = chordBlk.connections || [];

        let rawInstrument = instrumentOverride;
        if (
            (rawInstrument === undefined || rawInstrument === null) &&
            conns[1] !== null &&
            conns[1] !== undefined
        ) {
            rawInstrument =
                typeof logo.parseArg === "function"
                    ? logo.parseArg(logo, turtle, conns[1], null)
                    : blockList[conns[1]] && blockList[conns[1]].value;
        }
        const instrument = ChordsPanel.normalizeInstrument(rawInstrument);

        const notes = [];
        const visited = new Set();
        let currIdx = conns.length > 2 ? conns[2] : null;

        while (currIdx !== null && currIdx !== undefined && !visited.has(currIdx)) {
            visited.add(currIdx);
            const curr = blockList[currIdx];
            if (!curr) {
                break;
            }
            const currConns = curr.connections || [];
            if (curr.name === "pitch" || curr.name === "pitch2") {
                let rawNote = null;
                let rawOctave = 4;

                if (currConns[1] !== null && currConns[1] !== undefined) {
                    rawNote =
                        typeof logo.parseArg === "function"
                            ? logo.parseArg(logo, turtle, currConns[1], null)
                            : blockList[currConns[1]] && blockList[currConns[1]].value;
                }
                if (currConns[2] !== null && currConns[2] !== undefined) {
                    const parsedOctave =
                        typeof logo.parseArg === "function"
                            ? logo.parseArg(logo, turtle, currConns[2], null)
                            : blockList[currConns[2]] && blockList[currConns[2]].value;
                    if (
                        parsedOctave !== null &&
                        parsedOctave !== undefined &&
                        Number.isFinite(Number(parsedOctave))
                    ) {
                        rawOctave = Number(parsedOctave);
                    }
                }

                if (Array.isArray(rawNote)) {
                    rawOctave = rawNote[1] !== undefined ? rawNote[1] : rawOctave;
                    rawNote = rawNote[0];
                }

                const noteLetter = ChordsPanel.resolvePitchName(rawNote);
                notes.push(`${noteLetter}${rawOctave}`);
            }

            currIdx = currConns.length > 0 ? currConns[currConns.length - 1] : null;
        }

        if (notes.length === 0) {
            return null;
        }

        return {
            id: String(blk),
            blk,
            instrument,
            notes
        };
    }

    /**
     * Returns the active synth instance if available.
     * @private
     * @returns {object|null}
     */
    _getSynth() {
        return (
            this._deps.synth ||
            (this.activity && this.activity.logo && this.activity.logo.synth) ||
            null
        );
    }

    /**
     * Returns the active instruments map if available.
     * @private
     * @returns {object|null}
     */
    _getInstruments() {
        return (
            this._deps.instruments ||
            (this.activity &&
                this.activity.logo &&
                this.activity.logo.deps &&
                this.activity.logo.deps.instruments) ||
            null
        );
    }

    /**
     * Opens (or brings to front) the floating Chords playback panel.
     *
     * @returns {object|null}
     */
    open() {
        if (
            typeof window === "undefined" ||
            !window.widgetWindows ||
            typeof window.widgetWindows.windowFor !== "function"
        ) {
            return null;
        }

        this.widgetWindow = window.widgetWindows.windowFor(this, "chords", "chords");
        this.widgetWindow.clear();
        this.widgetWindow.show();
        this.widgetWindow.onclose = () => {
            this.releaseAllSustained();
            if (this.widgetWindow && typeof this.widgetWindow.destroy === "function") {
                this.widgetWindow.destroy();
            }
            this.widgetWindow = null;
        };
        this.render();
        return this.widgetWindow;
    }

    /**
     * Registers or updates a chord in the panel and ensures the panel is visible.
     *
     * @param {{ id: string, blk: number, instrument: string, notes: string[] }} chordData
     * @returns {void}
     */
    addOrUpdateChord(chordData) {
        if (!chordData || !Array.isArray(chordData.notes) || chordData.notes.length === 0) {
            return;
        }
        const existingSustained = this._sustainedChords.get(chordData.id);
        if (existingSustained) {
            this.stopChordSustain(chordData.id);
        }
        this._chords.set(chordData.id, {
            id: chordData.id,
            blk: chordData.blk,
            instrument: chordData.instrument,
            notes: [...chordData.notes]
        });
        if (!this.widgetWindow) {
            this.open();
        } else {
            this.render();
        }
    }

    /**
     * Releases all sustained notes and clears registered chords.
     *
     * @returns {void}
     */
    clearChords() {
        this.releaseAllSustained();
        this._chords.clear();
        if (this.widgetWindow) {
            this.render();
        }
    }

    /**
     * Plays a single note or a full chord once using the specified instrument.
     *
     * @param {string} instrument
     * @param {string|string[]} noteOrNotes
     * @param {number} [duration=0.8]
     * @returns {Promise<boolean>}
     */
    async playOnce(instrument, noteOrNotes, duration = 0.8) {
        const synth = this._getSynth();
        if (!synth || typeof synth.trigger !== "function") {
            return false;
        }
        await synth.trigger(0, noteOrNotes, duration, instrument, null, null, false, 0);
        return true;
    }

    /**
     * Toggles continuous sustain for the given chord ID.
     *
     * @param {string} chordId
     * @returns {Promise<boolean>} New sustain state (true if sustained, false if released).
     */
    async toggleSustain(chordId) {
        if (this._sustainedChords.has(chordId)) {
            this.stopChordSustain(chordId);
            return false;
        }

        const chord = this._chords.get(chordId);
        if (!chord || chord.notes.length === 0) {
            return false;
        }

        const synth = this._getSynth();
        if (!synth || typeof synth.startSound !== "function") {
            return false;
        }

        const instruments = this._getInstruments();
        if (
            typeof synth.loadSynth === "function" &&
            (!instruments || !instruments[0] || !(chord.instrument in instruments[0]))
        ) {
            await synth.loadSynth(0, chord.instrument);
        }

        for (const note of chord.notes) {
            synth.startSound(0, chord.instrument, note);
        }

        this._sustainedChords.set(chordId, {
            instrument: chord.instrument,
            notes: [...chord.notes]
        });
        this._updateSustainButtons();
        return true;
    }

    /**
     * Stops sustained playback for a single chord.
     *
     * @param {string} chordId
     * @returns {void}
     */
    stopChordSustain(chordId) {
        const active = this._sustainedChords.get(chordId);
        if (!active) {
            return;
        }
        const synth = this._getSynth();
        if (synth && typeof synth.stopSound === "function") {
            for (const note of active.notes) {
                synth.stopSound(0, active.instrument, note);
            }
        }
        this._sustainedChords.delete(chordId);
        this._updateSustainButtons();
    }

    /**
     * Releases all sustained chords (e.g. on Stop or panel close).
     *
     * @returns {void}
     */
    releaseAllSustained() {
        if (this._sustainedChords.size === 0) {
            return;
        }
        const synth = this._getSynth();
        for (const active of this._sustainedChords.values()) {
            if (synth && typeof synth.stopSound === "function") {
                for (const note of active.notes) {
                    synth.stopSound(0, active.instrument, note);
                }
            }
        }
        this._sustainedChords.clear();
        this._updateSustainButtons();
    }

    /**
     * Updates Sustain button UI state without rebuilding the full panel DOM.
     * @private
     * @returns {void}
     */
    _updateSustainButtons() {
        if (!this.widgetWindow || typeof this.widgetWindow.getWidgetBody !== "function") {
            return;
        }
        const body = this.widgetWindow.getWidgetBody();
        if (!body || typeof body.querySelectorAll !== "function") {
            return;
        }
        const buttons = body.querySelectorAll(".chords-sustain-btn");
        for (const btn of buttons) {
            const id = btn.getAttribute("data-chord-id");
            const active = this._sustainedChords.has(id);
            btn.setAttribute("aria-pressed", active ? "true" : "false");
            btn.classList.toggle("is-active", active);
        }
    }

    /**
     * Renders all registered chords into the widget window body.
     *
     * @returns {void}
     */
    render() {
        if (!this.widgetWindow || typeof this.widgetWindow.getWidgetBody !== "function") {
            return;
        }
        const body = this.widgetWindow.getWidgetBody();
        if (!body) {
            return;
        }

        const translate = typeof _ === "function" ? _ : s => s;
        body.replaceChildren();

        const wrapper = document.createElement("div");
        wrapper.className = "chords-panel";

        if (this._chords.size === 0) {
            const empty = document.createElement("p");
            empty.className = "chords-panel-empty";
            empty.textContent = translate("No chords loaded yet.");
            wrapper.appendChild(empty);
            body.appendChild(wrapper);
            return;
        }

        for (const chord of this._chords.values()) {
            const card = document.createElement("div");
            card.className = "chords-panel-card";
            card.setAttribute("data-chord-id", chord.id);

            const header = document.createElement("div");
            header.className = "chords-panel-card-header";

            const instrumentLabel = document.createElement("span");
            instrumentLabel.className = "chords-panel-instrument";
            instrumentLabel.textContent = chord.instrument;
            header.appendChild(instrumentLabel);

            const actions = document.createElement("div");
            actions.className = "chords-panel-actions";

            const playOnceBtn = document.createElement("button");
            playOnceBtn.type = "button";
            playOnceBtn.className = "chords-panel-btn chords-play-btn";
            playOnceBtn.textContent = translate("Play once");
            playOnceBtn.addEventListener("click", () => {
                this.playOnce(chord.instrument, chord.notes, 1.0);
            });
            actions.appendChild(playOnceBtn);

            const isSustained = this._sustainedChords.has(chord.id);
            const sustainBtn = document.createElement("button");
            sustainBtn.type = "button";
            sustainBtn.className = "chords-panel-btn chords-sustain-btn";
            if (isSustained) {
                sustainBtn.classList.add("is-active");
            }
            sustainBtn.setAttribute("data-chord-id", chord.id);
            sustainBtn.setAttribute("aria-pressed", isSustained ? "true" : "false");
            sustainBtn.textContent = translate("Sustain");
            sustainBtn.addEventListener("click", () => {
                this.toggleSustain(chord.id);
            });
            actions.appendChild(sustainBtn);

            header.appendChild(actions);
            card.appendChild(header);

            const notesRow = document.createElement("div");
            notesRow.className = "chords-panel-notes";
            for (const note of chord.notes) {
                const noteBtn = document.createElement("button");
                noteBtn.type = "button";
                noteBtn.className = "chords-panel-btn chords-note-btn";
                noteBtn.textContent = note;
                noteBtn.addEventListener("click", () => {
                    this.playOnce(chord.instrument, note, 0.8);
                });
                notesRow.appendChild(noteBtn);
            }
            card.appendChild(notesRow);

            wrapper.appendChild(card);
        }

        body.appendChild(wrapper);
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = ChordsPanel;
}
