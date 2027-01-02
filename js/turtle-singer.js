/**
 * @file This contains the prototype of the Turtle's Painter component.
 * @author Walter Bender
 *
 * @copyright 2014-2020 Walter Bender
 * @copyright 2020 Anindya Kundu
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

   DEFAULTVOLUME, TARGETBPM, TONEBPM, MIN_HIGHLIGHT_DURATION_MS, deepClone, frequencyToPitch, last,
    pitchToFrequency, getNote, isCustomTemperament, getStepSizeUp,
    getStepSizeDown, numberToPitch, pitchToNumber, rationalSum,
    temperamentHasRatios, isEquallyTempered, isNonEDO,
   noteIsSolfege, getSolfege, SOLFEGENAMES1, SOLFEGECONVERSIONTABLE,
   FIXEDSOLFEGE, NOTESTEP, SOLFATTRS, ACCIDENTALVALUES, ACCIDENTAL_SEMITONE_MAP,
   EQUIVALENTNATURALS, getInterval, instrumentsEffects, instrumentsFilters, _, DEFAULTVOICE,
   noteToFrequency, getTemperament, generateNoteNames, getEdoNoteNamePosition,
   SEMITONES, normalizeNoteAccidentals, parseNoteString, getCurrentEDO, edoTransposition,
   edoTranspositionCents, transposeInRatioTable,
   keySignatureToMode, getSavedCustomModes,
   clampNumber, saveMeterState, restoreMeterState
 */

/*
   Global locations
    js/logo.js
        DEFAULTVOLUME, TARGETBPM, TONEBPM
    js/utils/musicutils.js
        frequencyToPitch, pitchToFrequency, getNote, isCustomTemperament, getStepSizeUp, getStepSizeDown,
        numberToPitch, pitchToNumber, noteIsSolfege, getSolfege, SOLFEGENAMES1,
        SOLFEGECONVERSIONTABLE, getInterval, noteToFrequency, getTemperament,
        getCurrentEDO, isEquallyTempered, edoTransposition, edoTranspositionCents,
        transposeInRatioTable, generateNoteNames, getEdoNoteNamePosition
    js/utils/musicutils-constants.js
        FIXEDSOLFEGE, NOTESTEP, SOLFATTRS, ACCIDENTALVALUES, ACCIDENTAL_SEMITONE_MAP,
        EQUIVALENTNATURALS
    js/utils/musicutils-rhythm.js
        saveMeterState, restoreMeterState
    js/utils/utils.js
        rationalSum, _
    js/utils/synthutils.js
        instrumentsEffects, instrumentsFilters
 */

/* exported Singer */

const pitchToFrequencyCache = new Map();

// The frequency a note plays at. The synth tunes a ratio temperament (just intonation,
// Pythagorean, meantone) up from Set temperament's starting pitch, but pitchToFrequency reads
// the temperament's table, which is rooted on C, so ask the synth where it tunes the note.
const getCachedPitchToFrequency = (pitch, octave, cents, keySignature, synth) => {
    const temperament = synth.inTemperament;
    const cacheKey = `${temperament ?? "equal"}|${synth.startingPitch ?? ""}|${pitch}|${octave}|${cents}|${keySignature ?? ""}`;

    if (!pitchToFrequencyCache.has(cacheKey)) {
        let frequency = pitchToFrequency(pitch, octave, cents, keySignature, temperament);
        if (
            temperament !== "equal" &&
            !isCustomTemperament(temperament) &&
            temperamentHasRatios(temperament)
        ) {
            const tuned = synth.getFrequency(pitch + octave, synth.changeInTemperament);
            if (Number.isFinite(tuned)) {
                frequency *= tuned / pitchToFrequency(pitch, octave, 0, keySignature, temperament);
            }
        }
        pitchToFrequencyCache.set(cacheKey, frequency);
    }

    return pitchToFrequencyCache.get(cacheKey);
};

// Save as Lilypond, ABC and MusicXML write a pitch as the project spells it,
// E♯ rather than the F it plays.
const writingNotation = logo => logo.runningLilypond || logo.runningAbc || logo.runningMxml;

// A note name as a letter with ♯, ♭, 𝄪 or 𝄫, and the semitone it sounds at;
// null for anything else, such as a rest.
const spellNote = note => {
    const match = /^(do|re|mi|fa|sol|la|ti|[A-G])([#♯b♭x𝄪𝄫]*)$/u.exec(String(note));
    if (match === null) return null;

    const letter = FIXEDSOLFEGE[match[1]] ?? match[1];
    const alteration = Array.from(match[2]).reduce(
        (sum, symbol) => sum + ACCIDENTAL_SEMITONE_MAP[symbol],
        0
    );
    if (Math.abs(alteration) > 2) return null;

    const accidental = alteration === 0 ? "" : SOLFATTRS[ACCIDENTALVALUES.indexOf(alteration)];
    return [letter + accidental, NOTESTEP[letter] + alteration];
};

// Whether two spelled notes sound the same. With twelve notes to the octave E♯ plays as F;
// in an EDO such as 19, or a custom temperament, they can be different pitches, so only the
// same spelling matches.
const soundTheSame = (a, octaveA, b, octaveB, twelveTone) =>
    twelveTone
        ? a[1] + SEMITONES * octaveA === b[1] + SEMITONES * octaveB
        : a[0] === b[0] && octaveA === octaveB;

const getNotationPitch = (note, octave, resolvedNote, resolvedOctave, transformed, twelveTone) => {
    if (transformed) return [resolvedNote, resolvedOctave];

    // The spelling is kept only where it sounds as the pitch that plays, so a name
    // the key or Movable Do moves, such as sol in D major, is written as it plays.
    const written = spellNote(note);
    const played = spellNote(resolvedNote);
    if (played === null) return [note, octave];
    if (written !== null && soundTheSame(written, octave, played, resolvedOctave, twelveTone)) {
        return [written[0], octave];
    }
    return [resolvedNote, resolvedOctave];
};

/**
 * Gets the number of pitch intervals per octave for the current temperament.
 * Defaults to 12 (standard Western tuning) if temperament is not found.
 * @param {Object} activity - The activity object containing synth information.
 * @returns {number} The number of intervals per octave.
 */
const getOctaveInterval = activity => {
    let temperamentName = "equal";
    if (activity && activity.logo && activity.logo.synth && activity.logo.synth.inTemperament) {
        temperamentName = activity.logo.synth.inTemperament;
    }
    const temperament = getTemperament(temperamentName);
    return temperament && typeof temperament.pitchNumber === "number"
        ? temperament.pitchNumber
        : 12;
};

/**
 * Whether the temperament has twelve notes to the octave with the usual names. A custom one
 * can have twelve too, but it names and tunes each of them itself.
 * @param {Object} activity - The activity object containing synth information.
 * @returns {boolean}
 */
const isTwelveTone = activity =>
    getOctaveInterval(activity) === SEMITONES &&
    !isCustomTemperament(activity.logo?.synth?.inTemperament || "equal");

/**
 * Resolves active audio effects (vibrato, distortion, tremolo, phaser, chorus)
 * by applying disabled defaults, selected instrument settings, and innermost
 * active effect block overrides.
 *
 * Precedence rules:
 * 1. Default state: all effects are disabled.
 * 2. Active instrument settings: applied if specified on the selected instrument.
 * 3. Enclosing effect blocks: innermost active block overrides instrument setting.
 *    Zero is treated as a valid override value.
 *
 * @param {Object} [turtleState] - Turtle or Singer state containing effect stacks
 * @param {Object} [instrumentSettings] - Effect settings for the active instrument
 * @returns {Object} Fresh resolved effect settings without modifying inputs
 */
const resolveNoteEffects = (turtleState, instrumentSettings) => {
    const getLast = arr =>
        Array.isArray(arr) && arr.length > 0
            ? arr[arr.length - 1]
            : typeof last === "function"
              ? last(arr)
              : arr && arr.length > 0
                ? arr[arr.length - 1]
                : undefined;

    const singer =
        turtleState && typeof turtleState === "object" ? turtleState.singer || turtleState : {};

    let instEffects = instrumentSettings;
    if (instEffects && typeof instEffects === "object") {
        const hasDirectEffectFlag =
            "vibratoActive" in instEffects ||
            "distortionActive" in instEffects ||
            "tremoloActive" in instEffects ||
            "phaserActive" in instEffects ||
            "chorusActive" in instEffects;

        if (!hasDirectEffectFlag) {
            const instrumentNames = singer.instrumentNames;
            const currentInstrument = getLast(instrumentNames);
            if (currentInstrument && currentInstrument in instEffects) {
                instEffects = instEffects[currentInstrument];
            }
        }
    }

    // 1. Initialize disabled effect defaults.
    const resolved = {
        doVibrato: false,
        vibratoRate: 0,
        vibratoIntensity: 0,
        doDistortion: false,
        distortionAmount: 0,
        doTremolo: false,
        tremoloFrequency: 0,
        tremoloDepth: 0,
        doPhaser: false,
        rate: 0,
        octaves: 0,
        baseFrequency: 0,
        doChorus: false,
        chorusRate: 0,
        delayTime: 0,
        chorusDepth: 0
    };

    // 2. Apply the selected instrument's enabled effects.
    if (instEffects && typeof instEffects === "object") {
        if (instEffects.vibratoActive) {
            resolved.doVibrato = true;
            resolved.vibratoRate =
                instEffects.vibratoRate !== undefined && instEffects.vibratoRate > 0
                    ? instEffects.vibratoRate
                    : instEffects.vibratoFrequency && instEffects.vibratoFrequency > 0
                      ? 1 / instEffects.vibratoFrequency
                      : 16;
            resolved.vibratoIntensity =
                instEffects.vibratoIntensity !== undefined &&
                Number.isFinite(instEffects.vibratoIntensity) &&
                instEffects.vibratoIntensity >= 0
                    ? instEffects.vibratoIntensity
                    : 0.05;
        }

        if (instEffects.distortionActive) {
            resolved.doDistortion = true;
            resolved.distortionAmount = instEffects.distortionAmount ?? 0;
        }

        if (instEffects.tremoloActive) {
            resolved.doTremolo = true;
            resolved.tremoloFrequency = instEffects.tremoloFrequency ?? 0;
            resolved.tremoloDepth = instEffects.tremoloDepth ?? 0;
        }

        if (instEffects.phaserActive) {
            resolved.doPhaser = true;
            resolved.rate = instEffects.rate ?? 0;
            resolved.octaves = instEffects.octaves ?? 0;
            resolved.baseFrequency = instEffects.baseFrequency ?? 0;
        }

        if (instEffects.chorusActive) {
            resolved.doChorus = true;
            resolved.chorusRate = instEffects.chorusRate ?? 0;
            resolved.delayTime = instEffects.delayTime ?? 0;
            resolved.chorusDepth = instEffects.chorusDepth ?? 0;
        }
    }

    // 3. Apply overrides from the innermost active effect blocks.
    if (singer.vibratoRate && singer.vibratoRate.length > 0) {
        resolved.vibratoRate = getLast(singer.vibratoRate);
        resolved.vibratoIntensity = getLast(singer.vibratoIntensity) ?? resolved.vibratoIntensity;
        resolved.doVibrato = true;
    }

    if (singer.distortionAmount && singer.distortionAmount.length > 0) {
        resolved.distortionAmount = getLast(singer.distortionAmount);
        resolved.doDistortion = true;
    }

    if (singer.tremoloDepth && singer.tremoloDepth.length > 0) {
        resolved.tremoloFrequency = getLast(singer.tremoloFrequency) ?? resolved.tremoloFrequency;
        resolved.tremoloDepth = getLast(singer.tremoloDepth);
        resolved.doTremolo = true;
    }

    if (singer.rate && singer.rate.length > 0) {
        resolved.rate = getLast(singer.rate);
        resolved.octaves = getLast(singer.octaves) ?? resolved.octaves;
        resolved.baseFrequency = getLast(singer.baseFrequency) ?? resolved.baseFrequency;
        resolved.doPhaser = true;
    }

    if (singer.chorusRate && singer.chorusRate.length > 0) {
        resolved.chorusRate = getLast(singer.chorusRate);
        resolved.delayTime = getLast(singer.delayTime) ?? resolved.delayTime;
        resolved.chorusDepth = getLast(singer.chorusDepth) ?? resolved.chorusDepth;
        resolved.doChorus = true;
    }

    // 4. Return fresh resolved settings without modifying the input state.
    return resolved;
};

/**
 * Class pertaining to music related actions for each turtle.
 *
 * @class
 * @classdesc This is the prototype of the Singer for each Turtle component. It owns the
 * per-turtle music state and actions, including playing music with utility functions in
 * utils/musicutils.js.
 *
 * Private methods' names begin with underscore '_".
 * Unused methods' names begin with double underscore '__'.
 * Internal functions' names are in PascalCase.
 */
class Singer {
    /**
     * @constructor
     * @param {Object} turtle - Turtle object
     */
    constructor(turtle) {
        this.turtle = turtle;
        this.turtles = turtle && turtle.turtles ? turtle.turtles : null;
        // Voice Manager: Track active audio sources for proper cleanup
        this.activeVoices = new Set();
        this.synthVolume = {};
        this.panner = null;

        this.reset();
    }

    /**
     * Resets all musical and audio runtime state to clean initial defaults.
     * Ensures consistent state across consecutive project runs.
     *
     * @param {boolean} [suppressOutput=false] - Whether to suppress audio output (e.g. during notation export).
     * @returns {void}
     */
    reset(suppressOutput = false) {
        if (this.activeVoices && typeof this.activeVoices.clear === "function") {
            this.activeVoices.clear();
        } else {
            this.activeVoices = new Set();
        }
        this._unhighlightTimers = {};

        // Each run sets its own panning.
        if (this.panner) {
            this.panner.dispose();
            this.panner = null;
        }

        // Parameters used by envelope block
        /** @deprecated */ this.attack = [];
        /** @deprecated */ this.decay = [];
        /** @deprecated */ this.sustain = [];
        /** @deprecated */ this.release = [];

        // Parameters used by pitch
        this.scalarTransposition = 0;
        this.scalarTranspositionValues = [];
        this.transposition = 0;
        this.transpositionValues = [];
        this.transpositionRatios = [];

        // Parameters used by notes
        this.defaultNoteValue = 4;
        this.register = 0;
        this.beatFactor = 1;
        this.beatFactorValues = [];
        this.dotCount = 0;
        this.oscList = {};
        this.noteBeat = {};
        this.noteValue = {};
        this.noteDrums = {};
        this.notePitches = {};
        this.noteOctaves = {};
        this.noteCents = {};
        this.noteHertz = {};
        this.noteBeatValues = {};
        this.embeddedGraphics = {};
        // Seconds played so far inside each open note, by nesting depth.
        this.nestedNoteTime = [];
        this.noteGroupTiming = null;
        this.lastNotePlayed = null;
        this.lastNoteTransposition = 0;
        this.lastNoteScalarTransposition = 0;
        this.lastPitchPlayed = {}; // for a stand-alone pitch block
        this.previousNotePlayed = null;
        this.noteStatus = null;
        // Pitched notes of the latest note group, each with its start in turtle time and
        // when it sounds, in wall-clock milliseconds (for the Harmony row of the Status widget)
        this.pitchStatus = null;
        this.noteDirection = 0;
        this.setPitchNumberOffsetPitch("C", 4, "C major"); // pitch number 0 is C4
        this.currentOctave = 4;
        this.currentCalculatedOctave = {}; // for a stand-alone pitch block
        this.inHarmonic = [];
        this.partials = [];
        this.inNeighbor = [];
        this.neighborStepPitch = [];
        this.neighborNoteValue = [];
        this.inDefineMode = false;
        this.defineMode = [];

        // Music-related attributes
        this.notesPlayed = [0, 1];
        this.whichNoteToCount = 1;
        this.tallyNotes = 0;
        this.movable = false; // movable solfege?

        // Parameters used by the note block
        this.bpm = [];
        this.previousTurtleTime = 0;
        this.turtleTime = 0;
        this.activeNoteEndAt = 0;
        this.pushedNote = false;
        this.duplicateFactor = 1;
        this.arpeggio = [];
        this.arpeggioIndex = 0;
        this.skipFactor = 1;
        this.skipIndex = 0;
        this.instrumentNames = [];
        this.inCrescendo = [];
        this.crescendoDelta = [];
        // Running crescendo and set relative volume clamps, outermost first (see VolumeActions)
        this.volumeClamps = [];
        this.crescendoInitialVolume = {
            DEFAULTVOICE: [typeof DEFAULTVOLUME !== "undefined" ? DEFAULTVOLUME : 50]
        };
        this.intervals = []; // relative interval (based on scale degree)
        this.semitoneIntervals = []; // absolute interval (based on semitones)
        this.chordIntervals = []; // combination of scale degree and semitones
        this.ratioIntervals = []; // ratio based on hertz value
        this.staccato = [];
        this.glide = [];
        this.glideOverride = 0;
        this.swing = [];
        this.swingTarget = [];
        this.swingCarryOver = 0;
        this.tie = false;
        this.tieNotePitches = [];
        this.tieNoteExtras = [];
        this.tieCarryOver = 0;
        this.tieFirstDrums = [];
        this.drift = 0;
        // Maximum fraction of note duration that can be used for lag correction per note.
        // This prevents notes from being rushed when catching up to the master clock.
        // Value of 0.25 means at most 25% of a note's duration can be skipped for catch-up.
        this.maxLagCorrectionRatio = 0.25;
        this.drumStyle = [];
        this.voices = [];
        this.backward = [];

        // Effects parameters
        this.vibratoIntensity = [];
        this.vibratoRate = [];
        this.distortionAmount = [];
        this.tremoloFrequency = [];
        this.tremoloDepth = [];
        this.rate = [];
        this.octaves = [];
        this.baseFrequency = [];
        this.chorusRate = [];
        this.delayTime = [];
        this.chorusDepth = [];
        this.neighborArgNote1 = [];
        this.neighborArgNote2 = [];
        this.neighborArgBeat = [];
        this.neighborArgCurrentBeat = [];

        this.inNoteBlock = [];
        this.multipleVoices = false;
        this.invertList = [];
        this.beatList = [];
        this.factorList = [];
        this.keySignature = "C " + "major";

        // pitch to drum mapping
        this.pitchDrumTable = {};

        this.defaultStrongBeats = false;

        // Parameters used in time signature
        this.pickup = 0;
        this.beatsPerMeasure = 4;
        this.noteValuePerBeat = 4;
        // Where the latest meter change started counting measures (see getMeterAnchor)
        this.meterAnchor = null;
        this.currentBeat = 0;
        this.currentMeasure = 0;

        // When counting notes, measuring intervals, or generating lilypond output
        this.justCounting = [];
        this.justMeasuring = [];
        this.firstPitch = [];
        this.lastPitch = [];
        this.suppressOutput = Boolean(suppressOutput);
        // Set by the record notation block, so notes are staged while playing too
        this.recordingNotation = false;

        this.dispatchFactor = 1; // scale factor for turtle graphics embedded in notes
        this.runningFromEvent = false;
    }

    /**
     * Drops the notes a stopped turtle had started but not yet played.
     *
     * @returns {void}
     */
    /**
     * Pitch number 0. Pitch numbers count steps of the current temperament, so the offset
     * is kept as a pitch and counted in whatever temperament is current when it is read:
     * C4 is 39 in 12 EDO, 62 in 19 EDO and 101 in 31 EDO. A fixed 39 made pitch number 0
     * A♯2 in 19 EDO and C2 in 31 EDO. A number assigned directly is used as it is.
     * @type {number}
     */
    get pitchNumberOffset() {
        const offset = this._pitchNumberOffset;
        if (offset === undefined || offset.pitch === null) {
            return offset === undefined ? 39 : offset.value;
        }

        const activity = this.turtle && this.turtle.activity;
        const temperament =
            activity && activity.logo && activity.logo.synth
                ? activity.logo.synth.inTemperament
                : undefined;
        // Keyed on the step count too: the Temperament widget saves an edited
        // custom temperament under the same name, and C4's number follows its steps.
        const key = temperament + ":" + getCurrentEDO(temperament);
        if (offset.temperament !== key) {
            offset.temperament = key;
            offset.value = pitchToNumber(
                offset.pitch,
                offset.octave,
                offset.keySignature,
                temperament
            );
        }
        return offset.value;
    }

    set pitchNumberOffset(value) {
        this._pitchNumberOffset = { pitch: null, value };
    }

    /**
     * Makes a pitch pitch number 0, counted in the temperament in use when it is read.
     * @param {string} pitch
     * @param {number} octave
     * @param {string} keySignature - to resolve a solfege pitch
     * @returns {void}
     */
    setPitchNumberOffsetPitch(pitch, octave, keySignature) {
        this._pitchNumberOffset = {
            pitch,
            octave,
            keySignature,
            temperament: null,
            value: undefined
        };
    }

    dropPendingNotes() {
        this.noteGroupTiming = null;
        this.oscList = {};
        this.noteBeat = {};
        this.noteValue = {};
        this.noteDrums = {};
        this.notePitches = {};
        this.noteOctaves = {};
        this.noteCents = {};
        this.noteHertz = {};
        this.noteBeatValues = {};
        this.embeddedGraphics = {};
        this.nestedNoteTime = [];
        this.inNoteBlock = [];
        this.multipleVoices = false;
    }

    /**
     * Kills all active audio voices for this turtle.
     * Called during stop/halt to prevent "zombie audio" that continues playing.
     * Uses try/catch to handle nodes that may have already stopped.
     *
     * @returns {void}
     */
    killAllVoices() {
        this.activeVoices.forEach(audioNode => {
            try {
                // Stop Tone.Player instances (drums/samples)
                if (audioNode.stop && typeof audioNode.stop === "function") {
                    audioNode.stop();
                }
                // Release all voices for PolySynth/Sampler instances
                else if (audioNode.releaseAll && typeof audioNode.releaseAll === "function") {
                    audioNode.releaseAll();
                }
                // Disconnect as fallback
                else if (audioNode.disconnect && typeof audioNode.disconnect === "function") {
                    audioNode.disconnect();
                }
            } catch (e) {
                // Ignore errors from already-stopped nodes
            }
        });
        this.activeVoices.clear();

        const stopBtn = document.getElementById("stop");
        if (stopBtn) {
            stopBtn.style.display = "none";
        }
    }

    // ========= Class variables ==============================================
    // Parameters used by notes
    // Note: These globals (TARGETBPM, TONEBPM, DEFAULTVOLUME) are defined in logo.js.
    // We use safe defaults here because this file may load before logo.js due to
    // the RequireJS dependency chain.
    static masterBPM = typeof TARGETBPM !== "undefined" ? TARGETBPM : 120;
    static defaultBPMFactor =
        typeof TONEBPM !== "undefined" && typeof TARGETBPM !== "undefined"
            ? TONEBPM / TARGETBPM
            : 1;
    static masterVolume = [typeof DEFAULTVOLUME !== "undefined" ? DEFAULTVOLUME : 50];

    // ========= Utilities ====================================================

    /**
     * Shifts pitches by n steps relative to the provided scale.
     *
     * @static
     * @param {Object} activity.logo
     * @param {Object} turtle
     * @param {String} note
     * @param {Number} octave
     * @param {Number} steps
     * @returns {[String, Number]} transposed [note, octave]
     */
    static addScalarTransposition(logo, turtle, note, octave, steps) {
        if (steps === 0) return [note, octave];

        // A step count is walked one scale degree at a time below, so a
        // non-finite or absurdly large value (e.g. a computed 10^308 from
        // the power block, which passes the finite checks in the step-pitch
        // and scalar-transpose actions) would hang the main thread. Cap the
        // walk at 1000 steps as a performance guard only: it is NOT
        // musically neutral — getNote clamps the octave to 1..10 but the
        // note letter keeps cycling, so e.g. 1000 steps up from C in
        // C major lands on B while an uncapped 1001 would land on C.
        // Treat an overflowed Infinity the same way as a huge finite
        // value (clamp to the cap in its direction); only NaN, which has
        // no direction, leaves the note unchanged.
        if (typeof steps !== "number" || Number.isNaN(steps)) return [note, octave];
        const MAX_SCALAR_TRANSPOSITION_STEPS = 1000;
        steps = Math.max(
            -MAX_SCALAR_TRANSPOSITION_STEPS,
            Math.min(MAX_SCALAR_TRANSPOSITION_STEPS, steps)
        );

        const activity = logo.activity;
        const tur = activity.turtles.ithTurtle(turtle);
        const temperament = logo && logo.synth && logo.synth.inTemperament;
        const edo = getCurrentEDO(temperament);

        let noteObj = getNote(
            note,
            octave,
            0,
            tur.singer.keySignature,
            tur.singer.movable,
            null,
            activity.errorMsg,
            temperament
        );

        // Equal temperaments step by resolved EDO degrees; customs without
        // ratios step by raw semitone offsets. Everything with real ratios
        // (just intonation, meantone, ...) walks the mode's actual scale
        // degrees one at a time.
        const useEdoSteps = !isNonEDO(temperament);

        if (useEdoSteps) {
            for (let i = 0; i < Math.abs(steps); i++) {
                const stepEdo =
                    steps > 0
                        ? getStepSizeUp(
                              tur.singer.keySignature,
                              noteObj[0],
                              undefined,
                              temperament,
                              edo
                          )
                        : getStepSizeDown(
                              tur.singer.keySignature,
                              noteObj[0],
                              undefined,
                              temperament,
                              edo
                          );
                noteObj = getNote(
                    noteObj[0],
                    noteObj[1],
                    stepEdo,
                    tur.singer.keySignature,
                    tur.singer.movable,
                    null,
                    activity.errorMsg,
                    temperament,
                    true, // isAlreadyEdoSteps
                    false // allow octave wrap
                );
            }
        } else {
            // Non-EDO ratio temperament: step by actual scale degrees. Build the
            // scale at the mode's own EDO (a saved custom mode carries its native
            // EDO; built-ins fall back to the temperament's pitch count) so the
            // step reflects the real degree spacing, then normalize to a semitone
            // offset that getNote remaps onto the temperament's ratios.
            const modeName = keySignatureToMode(tur.singer.keySignature)[1];
            const custom = getSavedCustomModes().find(m => m.name === modeName);
            const modeEdo =
                custom && Number.isInteger(custom.edo) && custom.edo > 0 ? custom.edo : edo;
            for (let i = 0; i < Math.abs(steps); i++) {
                const stepCount =
                    steps > 0
                        ? getStepSizeUp(
                              tur.singer.keySignature,
                              noteObj[0],
                              undefined,
                              temperament,
                              modeEdo
                          )
                        : getStepSizeDown(
                              tur.singer.keySignature,
                              noteObj[0],
                              undefined,
                              temperament,
                              modeEdo
                          );
                // getStepSizeUp counts steps of modeEdo. When that is the temperament's own
                // pitch count, move by those steps of its table directly. Going through
                // semitones (stepCount * 12 / modeEdo) only came back to the same steps
                // because getNote rounded the fraction into a step.
                const inTableSteps = modeEdo === edo;
                noteObj = getNote(
                    noteObj[0],
                    noteObj[1],
                    inTableSteps ? stepCount : (stepCount * 12) / modeEdo,
                    tur.singer.keySignature,
                    tur.singer.movable,
                    null,
                    activity.errorMsg,
                    temperament,
                    inTableSteps, // isAlreadyEdoSteps
                    false // allow octave wrap
                );
            }
        }

        return noteObj;
    }

    /**
     * Returns a distance for scalar transposition.
     *
     * @static
     * @param {Object} activity.logo
     * @param {Object} turtle
     * @param {Number} firstNote
     * @param {Number} lastNote
     * @returns {Number} scalar distance
     */
    static scalarDistance(logo, turtle, firstNote, lastNote) {
        if (lastNote === firstNote) return 0;
        if (!Number.isFinite(firstNote) || !Number.isFinite(lastNote)) return 0;

        const activity = logo.activity;

        // Rather than just counting the semitones, we need to count
        // the steps in the current key needed to get from firstNote
        // pitch to lastNote pitch

        let positive = false;
        if (lastNote > firstNote) {
            [firstNote, lastNote] = [lastNote, firstNote];
            positive = true;
        }

        const tur = activity.turtles.ithTurtle(turtle);
        const n1 = firstNote + tur.singer.pitchNumberOffset;
        let n2 = lastNote + tur.singer.pitchNumberOffset;

        const temp = activity.logo.synth.inTemperament;
        const edo = getCurrentEDO(temp);
        const maxSteps = Math.max(1000, 10 * edo);

        let i = 0;
        if (isNonEDO(temp)) {
            // A ratio temperament's step sizes are not in steps of its own table, so walk the
            // scale with the move Scalar Step makes and count it: 1/4-comma C4 to G4 read 6.
            // Name the first note from the table pitchToNumber numbered it in: the temperament's
            // own table can start on another pitch or list other names.
            const names = generateNoteNames(edo);
            const position = Math.floor(n2) + getEdoNoteNamePosition("A", edo);
            const octave = Math.floor(position / edo);
            let noteObj = [names[position - octave * edo], octave];
            while (n2 < n1 && i < maxSteps) {
                noteObj = Singer.addScalarTransposition(logo, turtle, noteObj[0], noteObj[1], 1);
                const next = pitchToNumber(noteObj[0], noteObj[1], tur.singer.keySignature, temp);
                // A step that doesn't move would otherwise count up to maxSteps.
                if (!(next > n2)) break;
                n2 = next;
                i++;
            }
            return positive ? i : -i;
        }
        let noteObj = numberToPitch(n2, temp, undefined, tur.singer.pitchNumberOffset, activity);
        while (n2 < n1 && i < maxSteps) {
            const stepSize = getStepSizeUp(tur.singer.keySignature, noteObj[0], 1, temp, edo);
            if (stepSize <= 0 || !Number.isFinite(stepSize)) {
                break;
            }
            n2 += stepSize;
            i++;
            if (n2 >= n1) {
                break;
            }
            noteObj = numberToPitch(n2, temp, undefined, tur.singer.pitchNumberOffset, activity);
        }

        if (i === 0) return 0;
        return positive ? i : -i;
    }

    /**
     * Calculates the change needed for musical inversion.
     *
     * @static
     * @param {Object} activity.logo
     * @param {Object} turtle
     * @param {String} note
     * @param {Number} octave
     * @param {Number} [cents=0]
     * @returns {Number} inverted value
     */
    static calculateInvert(logo, turtle, note, octave, cents = 0) {
        const activity = logo.activity;
        const tur = activity.turtles.ithTurtle(turtle);
        const temperament = activity.logo.synth.inTemperament;
        const edo = getCurrentEDO(temperament);

        let delta = 0;
        const note1 = getNote(
            note,
            octave,
            0,
            tur.singer.keySignature,
            tur.singer.movable,
            null,
            activity.errorMsg,
            temperament
        );
        let num1 =
            pitchToNumber(note1[0], note1[1], tur.singer.keySignature, temperament) -
            tur.singer.pitchNumberOffset +
            (cents / 1200) * edo;

        for (let i = tur.singer.invertList.length - 1; i >= 0; i--) {
            const axisCents = tur.singer.invertList[i][3] || 0;
            const note2 = getNote(
                tur.singer.invertList[i][0],
                tur.singer.invertList[i][1],
                axisCents / 100,
                tur.singer.keySignature,
                tur.singer.movable,
                null,
                activity.errorMsg,
                temperament
            );
            const num2 =
                pitchToNumber(note2[0], note2[1], tur.singer.keySignature, temperament) -
                tur.singer.pitchNumberOffset +
                ((note2[2] || 0) / 1200) * edo;

            if (tur.singer.invertList[i][2] === "even") {
                const stepDelta = num2 - num1;
                delta += stepDelta;
                num1 += 2 * stepDelta;
            } else if (tur.singer.invertList[i][2] === "odd") {
                const stepDelta = num2 - num1 + 0.5;
                delta += stepDelta;
                num1 += 2 * stepDelta;
            } else {
                // We need to calculate the scalar difference
                const scalarSteps = Singer.scalarDistance(logo, turtle, num2, num1);
                const note3 = Singer.addScalarTransposition(
                    logo,
                    turtle,
                    note2[0],
                    note2[1],
                    -scalarSteps
                );
                const num3 =
                    pitchToNumber(note3[0], note3[1], tur.singer.keySignature, temperament) -
                    tur.singer.pitchNumberOffset;

                delta += (num3 - num1) / 2;
                num1 = num3;
            }
        }

        return delta;
    }

    /**
     * Returns how many semi-tones above A4 = 440 Hz a note sounds, in any temperament.
     *
     * @static
     * @param {Object} synth - logo.synth
     * @param {String} note - note name
     * @param {Number} octave
     * @param {Number} cents
     * @param {String} keySignature
     * @returns {Number} semi-tones, with a fraction where the temperament has one
     */
    static semitonesFromA4(synth, note, octave, cents, keySignature) {
        const temperament = synth.inTemperament;
        let hertz;
        if (isCustomTemperament(temperament)) {
            // pitchToFrequency spaces a custom temperament's steps evenly; the synth plays
            // them from their own ratios. It returns a name it can't find unchanged.
            hertz = synth.getCustomFrequency(note + octave, temperament) * 2 ** (cents / 1200);
        }
        if (!Number.isFinite(hertz) || hertz <= 0) {
            hertz = pitchToFrequency(note, octave, cents, keySignature, temperament);
        }
        return 12 * Math.log2(hertz / 440);
    }

    /**
     * Moves a pitch by a number of steps of the current temperament.
     *
     * getNote returns the fraction of a transposition as cents of a semitone, but a
     * fraction of a step is a fraction of 1200 / edo cents, so only whole steps go to
     * getNote and the remainder is added to the cents.
     *
     * @static
     * @param {Object} activity
     * @param {Object} tur - the turtle
     * @param {String} note
     * @param {Number} octave
     * @param {Number} cents
     * @param {Number} steps - steps of the temperament, possibly fractional
     * @param {Number} edo - steps per octave of the temperament
     * @returns {Array} [note, octave, cents]
     */
    static moveByEdoSteps(activity, tur, note, octave, cents, steps, edo) {
        const wholeSteps = Math.round(steps);
        const noteObj = getNote(
            note,
            octave,
            wholeSteps,
            tur.singer.keySignature,
            tur.singer.movable,
            null,
            activity.errorMsg,
            activity.logo.synth.inTemperament,
            true // isAlreadyEdoSteps
        );
        const fraction = steps - wholeSteps;
        return [
            noteObj[0],
            noteObj[1],
            Math.abs(fraction) < 1e-9 ? cents : cents + (fraction * 1200) / edo
        ];
    }

    /**
     * Counts notes, with saving of the box, heap, dict, and turtle states.
     *
     * @static
     * @param {Object} logo
     * @param {Object} turtle
     * @param {Number} cblk - block number
     * @returns {Number} note count
     */
    static noteCounter(logo, turtle, cblk) {
        if (cblk === null) return 0;

        const activity = logo.activity;
        const tur = activity.turtles.ithTurtle(turtle);

        const saveSuppressStatus = tur.singer.suppressOutput;

        // We need to save the state of the boxes and heap although there is a potential of a boxes collision with other turtles
        const saveBoxes = logo.boxes ? deepClone(logo.boxes) : undefined;
        const saveTurtleHeaps = logo.turtleHeaps[turtle]
            ? deepClone(logo.turtleHeaps[turtle])
            : undefined;
        const saveTurtleDicts = logo.turtleDicts[turtle]
            ? deepClone(logo.turtleDicts[turtle])
            : undefined;
        // .. and the turtle state
        const saveX = tur.x;
        const saveY = tur.y;
        const saveColor = tur.painter.color;
        const saveValue = tur.painter.value;
        const saveChroma = tur.painter.chroma;
        const saveStroke = tur.painter.stroke;
        const saveFont = tur.painter._font;
        const saveCanvasAlpha = tur.painter.canvasAlpha;
        const saveOrientation = tur.orientation;
        const savePenState = tur.painter.penState;

        const saveWhichNoteToCount = tur.singer.whichNoteToCount;

        const savePrevTurtleTime = tur.singer.previousTurtleTime;
        const saveTurtleTime = tur.singer.turtleTime;
        const saveNoteGroupTiming = tur.singer.noteGroupTiming;
        const saveNestedNoteTime = [...tur.singer.nestedNoteTime];

        const saveLastNotePlayed = tur.singer.lastNotePlayed;
        const savePrevNotePlayed = tur.singer.previousNotePlayed;
        const saveLastNoteTransposition = tur.singer.lastNoteTransposition;
        const saveLastNoteScalarTransposition = tur.singer.lastNoteScalarTransposition;

        const previousButNotThese = tur.butNotThese;
        tur.butNotThese = deepClone(tur.butNotThese);

        tur.singer.suppressOutput = true;
        tur.singer.justCounting.push(true);

        // Logo skips these signals by index once the counting run ends.
        for (const b in tur.endOfClampSignals) {
            tur.butNotThese[b] = tur.endOfClampSignals[b].map((_, i) => i);
        }

        const actionArgs = [];
        const saveNoteCount = tur.singer.notesPlayed;
        const saveMeter = saveMeterState(tur.singer);
        const saveTallyNotes = tur.singer.tallyNotes;
        tur.running = true;

        tur.singer.whichNoteToCount += tur.singer.inNoteBlock.length;

        logo.runWithoutNotation(turtle, () =>
            activity.logo.runFromBlockNow(
                logo,
                turtle,
                cblk,
                true,
                actionArgs,
                activity.turtles.getTurtle(turtle).queue.length
            )
        );

        const [returnValue, noteCountErr] = rationalSum(tur.singer.notesPlayed, [
            -saveNoteCount[0],
            saveNoteCount[1]
        ]);
        if (noteCountErr) {
            activity.errorMsg(noteCountErr);
        }
        tur.singer.notesPlayed = saveNoteCount;
        restoreMeterState(tur.singer, saveMeter);
        tur.singer.tallyNotes = saveTallyNotes;

        // Restore previous state
        logo.boxes = saveBoxes ?? {};
        logo.turtleHeaps[turtle] = saveTurtleHeaps ?? [];
        logo.turtleDicts[turtle] = saveTurtleDicts ?? {};

        tur.painter.doPenUp();
        tur.painter.doSetXY(saveX, saveY);
        tur.painter.color = saveColor;
        tur.painter.value = saveValue;
        tur.painter.chroma = saveChroma;
        tur.painter.stroke = saveStroke;
        tur.painter._font = saveFont;
        tur.painter.canvasAlpha = saveCanvasAlpha;
        tur.painter.doSetHeading(saveOrientation);
        tur.painter.penState = savePenState;

        tur.singer.previousTurtleTime = savePrevTurtleTime;
        tur.singer.turtleTime = saveTurtleTime;
        tur.singer.noteGroupTiming = saveNoteGroupTiming;
        tur.singer.nestedNoteTime = saveNestedNoteTime;

        tur.singer.lastNotePlayed = saveLastNotePlayed;
        tur.singer.previousNotePlayed = savePrevNotePlayed;
        tur.singer.lastNoteTransposition = saveLastNoteTransposition;
        tur.singer.lastNoteScalarTransposition = saveLastNoteScalarTransposition;

        tur.singer.whichNoteToCount = saveWhichNoteToCount;

        tur.singer.justCounting.pop();
        tur.singer.suppressOutput = saveSuppressStatus;

        tur.butNotThese = previousButNotThese;

        return returnValue[0] / returnValue[1];
    }

    /**
     * Tally notes inside clamp (with saving of the box, heap, dict, and turtle states.)
     *
     * @static
     * @param {Object} logo
     * @param {Object} turtle
     * @param {Number} cblk - block number
     * @returns {Number} number of notes
     */
    static numberOfNotes(logo, turtle, cblk) {
        if (cblk === null) return 0;

        const activity = logo.activity;
        const tur = activity.turtles.ithTurtle(turtle);
        const actionArgs = [];
        const saveNoteCount = tur.singer.notesPlayed;
        const saveTallyNotes = tur.singer.tallyNotes;

        const saveState = {
            suppressOutput: tur.singer.suppressOutput,
            boxes: logo.boxes ? deepClone(logo.boxes) : undefined,
            turtleHeaps: logo.turtleHeaps[turtle] ? deepClone(logo.turtleHeaps[turtle]) : undefined,
            turtleDicts: logo.turtleDicts[turtle] ? deepClone(logo.turtleDicts[turtle]) : undefined,
            x: tur.x,
            y: tur.y,
            color: tur.painter.color,
            value: tur.painter.value,
            chroma: tur.painter.chroma,
            stroke: tur.painter.stroke,
            font: tur.painter._font,
            canvasAlpha: tur.painter.canvasAlpha,
            orientation: tur.orientation,
            penState: tur.painter.penState,
            whichNoteToCount: tur.singer.whichNoteToCount,
            prevTurtleTime: tur.singer.previousTurtleTime,
            turtleTime: tur.singer.turtleTime,
            lastNotePlayed: tur.singer.lastNotePlayed,
            prevNotePlayed: tur.singer.previousNotePlayed,
            lastNoteTransposition: tur.singer.lastNoteTransposition,
            lastNoteScalarTransposition: tur.singer.lastNoteScalarTransposition,
            noteCount: tur.singer.notesPlayed,
            meter: saveMeterState(tur.singer),
            tallyNotes: tur.singer.tallyNotes,
            nestedNoteTime: [...tur.singer.nestedNoteTime]
        };

        const previousButNotThese = tur.butNotThese;
        tur.butNotThese = deepClone(tur.butNotThese);

        tur.singer.suppressOutput = true;
        tur.singer.justCounting.push(true);

        Object.keys(tur.endOfClampSignals).forEach(b => {
            tur.butNotThese[b] = tur.endOfClampSignals[b].map((_, i) => i);
        });

        tur.running = true;
        tur.singer.whichNoteToCount += tur.singer.inNoteBlock.length;

        logo.runWithoutNotation(turtle, () =>
            activity.logo.runFromBlockNow(
                logo,
                turtle,
                cblk,
                true,
                actionArgs,
                activity.turtles.getTurtle(turtle).queue.length
            )
        );
        const returnValue = tur.singer.tallyNotes - saveState.tallyNotes;

        // Restore previous state
        Object.assign(tur.singer, {
            notesPlayed: saveState.noteCount,
            tallyNotes: saveState.tallyNotes,
            previousTurtleTime: saveState.prevTurtleTime,
            turtleTime: saveState.turtleTime,
            lastNotePlayed: saveState.lastNotePlayed,
            previousNotePlayed: saveState.prevNotePlayed,
            lastNoteTransposition: saveState.lastNoteTransposition,
            lastNoteScalarTransposition: saveState.lastNoteScalarTransposition,
            whichNoteToCount: saveState.whichNoteToCount,
            suppressOutput: saveState.suppressOutput,
            nestedNoteTime: saveState.nestedNoteTime
        });
        restoreMeterState(tur.singer, saveState.meter);

        tur.painter.doPenUp();
        tur.painter.doSetXY(saveState.x, saveState.y);
        tur.painter.doSetHeading(saveState.orientation);

        Object.assign(tur.painter, {
            color: saveState.color,
            value: saveState.value,
            chroma: saveState.chroma,
            stroke: saveState.stroke,
            _font: saveState.font,
            canvasAlpha: saveState.canvasAlpha,
            penState: saveState.penState
        });

        activity.logo.boxes = saveState.boxes ?? {};
        activity.logo.turtleHeaps[turtle] = saveState.turtleHeaps ?? [];
        activity.logo.turtleDicts[turtle] = saveState.turtleDicts ?? {};

        tur.singer.justCounting.pop();
        tur.butNotThese = previousButNotThese;

        return returnValue;
    }

    /**
     * Sets the master volume to a value of at least 0 and at most 100.
     *
     * @static
     * @param {Object} logo
     * @param {Number} volume
     * @param {Number} [blk] - corresponding Block index in blocks.blockList
     * @returns {void}
     */
    static setMasterVolume(logo, volume, blk) {
        const activity = logo.activity;
        volume = clampNumber(volume, 0, 100);
        if (blk) {
            const firstConnection = activity.blocks.blockList[blk].connections[0];
            const lastConnection = last(activity.blocks.blockList[blk].connections);
            logo.synth.setMasterVolume(volume, firstConnection, lastConnection);
        } else {
            logo.synth.setMasterVolume(volume);
        }
        const turtleList = activity.turtles.turtleList;
        for (let i = 0, turtleCount = turtleList.length; i < turtleCount; i++) {
            const turtle = turtleList[i];
            const synthVolume = turtle.singer.synthVolume;
            const synthKeys = Object.keys(synthVolume);

            for (let j = 0, synthCount = synthKeys.length; j < synthCount; j++) {
                const synth = synthKeys[j];
                const arr = synthVolume[synth];
                if (arr.length > 0) {
                    arr[arr.length - 1] = volume;
                } else {
                    arr.push(volume);
                }
            }
        }

        // Every instrument is at the master level now, including ones not loaded yet.
        if (typeof logo.synth.clearRequestedVolumes === "function") {
            logo.synth.clearRequestedVolumes();
        }
    }

    /**
     * Restores the master volume to its default level.
     *
     * masterVolume is a stack shared by every turtle and every run. The set master volume clamp
     * pushes a level and pops it when the clamp ends, so stopping a project inside that clamp
     * leaves the level behind, and loadSynth() hands each new instrument last(masterVolume).
     * Without this the level survives into the next run and into whatever project is loaded after.
     *
     * The output itself goes back to its fresh-load level rather than through setMasterVolume():
     * feeding DEFAULTVOLUME to the gain curve would land on -6 dB and quieten every project that
     * never sets a volume of its own.
     *
     * @static
     * @param {Object} logo
     * @returns {void}
     */
    static resetMasterVolume(logo) {
        Singer.masterVolume.length = 1;
        Singer.masterVolume[0] = DEFAULTVOLUME;

        const turtleList = logo.activity.turtles.turtleList;
        for (let i = 0, turtleCount = turtleList.length; i < turtleCount; i++) {
            const synthVolume = turtleList[i].singer.synthVolume;
            const synthKeys = Object.keys(synthVolume);

            for (let j = 0, synthCount = synthKeys.length; j < synthCount; j++) {
                const arr = synthVolume[synthKeys[j]];
                if (arr.length > 0) {
                    // Every entry, not just the top one: resetSynth() leaves a clamp's listener
                    // attached, so a pop after this point would otherwise bring back a stale
                    // level. The depth stays as it is for those pending pops to unwind.
                    arr.fill(DEFAULTVOLUME);
                } else {
                    arr.push(DEFAULTVOLUME);
                }
            }
        }

        if (typeof logo.synth.clearRequestedVolumes === "function") {
            logo.synth.clearRequestedVolumes();
        }
        logo.synth.resetMasterVolume();
    }

    /**
     * Sets the synth volume to a value of at least 0 and, unless the synth is noise3, at most 100.
     *
     * @static
     * @param {Object} logo
     * @param {Object} turtle
     * @param {Number} synth
     * @param {Number} volume
     * @param {Number} [blk] - corresponding Block index in blocks.blockList
     * @returns {void}
     */
    static setSynthVolume(logo, turtle, synth, volume, blk) {
        volume = clampNumber(volume, 0, 100);

        if (logo.synth && typeof logo.synth.resolveInstrumentName === "function") {
            synth = logo.synth.resolveInstrumentName(synth);
        }

        switch (synth) {
            case "noise1":
            case "noise2":
            case "noise3":
                // Noise is very very loud
                logo.synth.setVolume(turtle, synth, volume / 25, blk);
                break;
            default:
                logo.synth.setVolume(turtle, synth, volume, blk);
        }
    }

    // ========= Action =======================================================

    /**
     * Resolves the arpeggio interval for the current execution visit.
     * Advances tur.singer.arpeggioIndex and wraps around at the end of the chord.
     *
     * @param {Object} activity - The activity instance
     * @param {Object} tur - The turtle instance
     * @param {String} note - Note value or solfege
     * @param {Number} octave - Scale octave
     * @param {String|null} direction - Interval direction or null
     * @param {Number} edo - The current EDO steps per octave
     * @returns {{ arpeggioSteps: Number, arpeggioSemitones: Number, anote: String }}
     *     the scalar part in steps of the temperament and the semitone part
     */
    static resolveArpeggio(activity, tur, note, octave, direction, edo) {
        const alen = tur.singer.arpeggio.length;
        if (alen === 0) {
            return { arpeggioSteps: 0, arpeggioSemitones: 0, anote: note };
        }

        const keySig = Array.isArray(tur.singer.keySignature)
            ? tur.singer.keySignature.join(" ")
            : tur.singer.keySignature;

        let basePitch = note;
        if (tur.singer.movable && typeof noteIsSolfege === "function" && noteIsSolfege(note)) {
            const baseNoteObj = getNote(
                note,
                octave,
                0,
                keySig,
                tur.singer.movable,
                direction,
                activity.errorMsg,
                activity.logo.synth.inTemperament
            );
            basePitch = baseNoteObj[0];
        }

        if (
            typeof tur.singer.arpeggioIndex !== "number" ||
            tur.singer.arpeggioIndex >= alen ||
            tur.singer.arpeggioIndex < 0
        ) {
            tur.singer.arpeggioIndex = 0;
        }

        const entry = tur.singer.arpeggio[tur.singer.arpeggioIndex];
        let anote = note;
        let arpeggioSteps = 0;
        let arpeggioSemitones = 0;

        if (isNaN(entry[0])) {
            anote = "rest";
        } else {
            // Each arpeggio is a [scalar, semitone]. getInterval counts the scalar
            // part in steps of the temperament.
            arpeggioSteps = getInterval(entry[0], keySig, basePitch, edo);
            arpeggioSemitones = entry[1];
        }

        tur.singer.arpeggioIndex += 1;
        if (tur.singer.arpeggioIndex === alen) {
            tur.singer.arpeggioIndex = 0;
        }

        return { arpeggioSteps, arpeggioSemitones, anote };
    }

    /**
     * A note moved by steps of the temperament and then by semitones.
     *
     * Semitones are steps too in an EDO, so getNote can take both at once. Where the
     * steps have different sizes (the meantones), the semitones go to the nearest pitch
     * above or below the note the steps reached.
     *
     * @static
     * @param {Object} activity
     * @param {Object} tur - the turtle
     * @param {String} note - the note before any shift
     * @param {Number} octave - its octave
     * @param {Number} semitones - the transposition in semitones
     * @param {Number} steps - the other shifts, in steps of the temperament
     * @param {String|Array} keySignature
     * @param {String|null} direction - passed on to getNote
     * @returns {Array} what getNote returns
     */
    static shiftedNote(
        activity,
        tur,
        note,
        octave,
        semitones,
        steps,
        keySignature,
        direction = null
    ) {
        const temperament = activity.logo.synth.inTemperament;
        const shift = (transposition, inSteps) =>
            getNote(
                note,
                octave,
                transposition,
                keySignature,
                tur.singer.movable,
                direction,
                activity.errorMsg,
                temperament,
                inSteps
            );

        if (semitones !== 0 && getTemperament(temperament)?.isEDO === false) {
            // Whole octaves go with the semitones, so that an octave up and twelve
            // semitones down cancel before the octave is limited to 1 to 10.
            const edo = getCurrentEDO(temperament);
            const octaves = Math.trunc(steps / edo);
            const from = shift(steps - octaves * edo, true);
            const moved = transposeInRatioTable(
                temperament,
                from[0],
                from[1],
                semitones + 12 * octaves
            );
            if (moved !== null) {
                return [moved[0], moved[1], 0];
            }
        }
        return shift(...edoTransposition(semitones, steps, getCurrentEDO(temperament)));
    }

    /**
     * The cents to add to a note when a fractional transposition was rounded to
     * a whole number of steps outside 12 EDO, so the note sounds exactly
     * `semitones` above where the step-based shifts put it.
     *
     * In an EDO every step has the same size, so this is edoTranspositionCents.
     * A temperament with its own table of ratios (the meantones) has steps of
     * different sizes, so the cents come from where the rounded step actually
     * landed.
     *
     * @static
     * @param {Object} activity
     * @param {Object} tur - the turtle
     * @param {String} note - the note before any shift
     * @param {Number} octave - its octave
     * @param {Number} semitones - the transposition in semitones
     * @param {Number} steps - the other shifts, in steps of the temperament
     * @param {Array} noteObj - what getNote returned for both shifts
     * @param {String|null} direction - passed on to getNote
     * @returns {Number} the cents to add, or 0
     */
    static fractionalTranspositionCents(
        activity,
        tur,
        note,
        octave,
        semitones,
        steps,
        noteObj,
        direction
    ) {
        const temperament = activity.logo.synth.inTemperament;
        const edo = getCurrentEDO(temperament);
        if (edo === 12 || Number.isInteger(semitones) || noteObj[0] === "R") {
            return 0;
        }

        const t = getTemperament(temperament);
        if (!(t && !t.isEDO && t.noteLabels && t.ratios)) {
            return edoTranspositionCents(semitones, edo);
        }

        // Use the same key signature as the getNote call that produced noteObj,
        // so both notes are resolved the same way.
        const keySig = tur.singer.keySignature;
        const from = getNote(
            note,
            octave,
            steps,
            keySig,
            tur.singer.movable,
            direction,
            activity.errorMsg,
            temperament,
            true
        );
        if (from[0] === "R") {
            return 0;
        }
        const fromHertz = pitchToFrequency(from[0], from[1], 0, keySig, temperament);
        const toHertz = pitchToFrequency(noteObj[0], noteObj[1], 0, keySig, temperament);
        return semitones * 100 - 1200 * Math.log2(toHertz / fromHertz);
    }

    /**
     * @static
     * @param {String} note - note value or solfege
     * @param {Number} octave - scale octave
     * @param {Number} cents - semitone offset due to accidentals
     * @param {Object} turtle - Turtle index in turtles.turtleList
     * @param {Object} blk - corresponding Block object index in blocks.blockList
     * @param {Number} [hertz] - the frequency a Hertz block asked for, as note, octave and cents
     */
    static processPitch(activity, note, octave, cents, turtle, blk, hertz) {
        const tur = activity.turtles.ithTurtle(turtle);
        const requestedHertz = hertz ? [note, octave, cents, hertz] : null;
        const edo = getCurrentEDO(activity.logo.synth.inTemperament);
        let noteObj = Singer.addScalarTransposition(
            activity.logo,
            turtle,
            note,
            octave,
            tur.singer.scalarTransposition
        );
        [note, octave] = noteObj;

        if (tur.singer.inNeighbor.length > 0) {
            noteObj = getNote(
                note,
                octave,
                tur.singer.transposition,
                tur.singer.keySignature,
                tur.singer.movable,
                null,
                activity.errorMsg,
                activity.logo.synth.inTemperament
            );
            tur.singer.neighborArgNote1.push(noteObj[0] + noteObj[1]);

            let noteObj2;
            const neighborStep = last(tur.singer.neighborStepPitch);
            if (activity.blocks.blockList[last(tur.singer.inNeighbor)].name === "neighbor2") {
                noteObj2 = Singer.addScalarTransposition(
                    activity.logo,
                    turtle,
                    note,
                    octave,
                    parseInt(neighborStep, 10)
                );
                if (tur.singer.transposition !== 0) {
                    noteObj2 = getNote(
                        noteObj2[0],
                        noteObj2[1],
                        tur.singer.transposition,
                        tur.singer.keySignature,
                        tur.singer.movable,
                        null,
                        activity.errorMsg,
                        activity.logo.synth.inTemperament
                    );
                }
            } else {
                noteObj2 = getNote(
                    note,
                    octave,
                    tur.singer.transposition + parseInt(neighborStep, 10),
                    tur.singer.keySignature,
                    tur.singer.movable,
                    null,
                    activity.errorMsg,
                    activity.logo.synth.inTemperament
                );
            }

            tur.singer.neighborArgNote2.push(noteObj2[0] + noteObj2[1]);
        }

        let delta =
            tur.singer.invertList.length > 0
                ? Singer.calculateInvert(activity.logo, turtle, note, octave, cents)
                : 0;

        // Outside 12 EDO, calculateInvert measures in steps of the temperament, but the
        // branches below add 2 * delta to a transposition that getNote reads as semitones
        // and rescales by edo / 12: in 19 EDO, C4 inverted around E4 played C5, not G♯4.
        // Each branch that inverts calls this first to reflect the note in steps, the way a
        // scalar transposition already moves it above, and then transposes it as usual.
        // A solfege note reflected here comes back as a letter name; the widget rows still
        // label it in solfege, as they do in 12 EDO, where the note itself is kept.
        let reflectedFromSolfege = false;
        const invertInEdoSteps = () => {
            // A rest has no pitch to reflect, and reflecting it would turn it into the
            // note "R", which the Phrase Maker and LEGO rows don't recognise as a rest.
            const isRest = typeof note === "string" && ["rest", "r"].includes(note.toLowerCase());
            if (delta !== 0 && edo !== 12 && !isRest) {
                // A numeric note (from a custom pitch) is never solfege, and noteIsSolfege
                // only takes strings.
                reflectedFromSolfege = typeof note === "string" && noteIsSolfege(note);
                [note, octave, cents] = Singer.moveByEdoSteps(
                    activity,
                    tur,
                    note,
                    octave,
                    cents,
                    2 * delta,
                    edo
                );
                delta = 0;
            }
        };

        if (tur.singer.justMeasuring.length > 0) {
            const transposition = tur.singer.transposition;

            noteObj = getNote(
                note,
                octave,
                transposition,
                tur.singer.keySignature,
                tur.singer.movable,
                null,
                activity.errorMsg,
                activity.logo.synth.inTemperament
            );

            const n = tur.singer.justMeasuring.length;
            const temperament = activity.logo.synth.inTemperament;
            const key = tur.singer.keySignature;
            const numberOf = (name, oct) => pitchToNumber(name, oct, key, temperament);
            let pitchNumber;
            if (last(tur.singer.justMeasuring) !== "semitones") {
                pitchNumber = numberOf(noteObj[0], noteObj[1]) - tur.singer.pitchNumberOffset;
            } else if (getCurrentEDO(temperament) === 12) {
                // From A4, as below, in case the temperament changes between the two pitches.
                pitchNumber = numberOf(noteObj[0], noteObj[1]) - numberOf("A", 4);
            } else {
                // Outside twelve steps a pitch number counts steps of the temperament, so the
                // semi-tone measure takes the semi-tones the note sounds at, as Semi-tone
                // interval and Transpose count them.
                pitchNumber = Singer.semitonesFromA4(
                    activity.logo.synth,
                    noteObj[0],
                    noteObj[1],
                    noteObj[2] || 0,
                    key
                );
            }
            if (tur.singer.firstPitch.length < n) {
                tur.singer.firstPitch.push(pitchNumber);
            } else if (tur.singer.lastPitch.length < n) {
                tur.singer.lastPitch.push(pitchNumber);
            }
        } else if (activity.logo.inPitchDrumMatrix) {
            invertInEdoSteps();
            // A rest ("rest" or "r") is not a row, and a pitch inside Set Drum
            // becomes a drum column instead.
            if (!["rest", "r"].includes(note.toLowerCase()) && tur.singer.drumStyle.length === 0) {
                activity.logo.pitchDrumMatrix.addRowBlock(blk);
                if (!activity.logo.pitchBlocks.includes(blk)) {
                    activity.logo.pitchBlocks.push(blk);
                }
            }

            // Apply transpositions
            const transposition = 2 * delta + tur.singer.transposition;
            const { arpeggioSteps, arpeggioSemitones, anote } = Singer.resolveArpeggio(
                activity,
                tur,
                note,
                octave,
                null,
                edo
            );
            const keySig = Array.isArray(tur.singer.keySignature)
                ? tur.singer.keySignature.join(" ")
                : tur.singer.keySignature;
            const nnote = Singer.shiftedNote(
                activity,
                tur,
                anote,
                octave,
                transposition + cents / 100 + arpeggioSemitones,
                arpeggioSteps,
                keySig
            );
            // Step Pitch steps from the row before, as in the Phrase Maker. Only a pitch row
            // counts, not a rest or a drum column.
            if (
                !["rest", "r"].includes(note.toLowerCase()) &&
                !["rest", "r"].includes(anote.toLowerCase()) &&
                tur.singer.drumStyle.length === 0
            ) {
                tur.singer.previousNotePlayed = tur.singer.lastNotePlayed;
                tur.singer.lastNotePlayed = [nnote[0] + nnote[1], 4];
                tur.singer.lastNoteTransposition = tur.singer.transposition;
                tur.singer.lastNoteScalarTransposition = tur.singer.scalarTransposition;
            }
            nnote[0] =
                anote !== "rest" && (reflectedFromSolfege || noteIsSolfege(note))
                    ? getSolfege(
                          nnote[0],
                          keySig,
                          false, // getNote already applied movable Do; widgets use fixed Do
                          activity.logo.synth.inTemperament,
                          edo
                      )
                    : nnote[0];

            if (tur.singer.drumStyle.length > 0) {
                activity.logo.pitchDrumMatrix.drums.push(last(tur.singer.drumStyle));
                activity.logo.pitchDrumMatrix.addColBlock(blk);
            } else {
                activity.logo.pitchDrumMatrix.rowLabels.push(nnote[0]);
                activity.logo.pitchDrumMatrix.rowArgs.push(nnote[1]);
            }
        } else if (activity.logo.inMatrix) {
            invertInEdoSteps();
            if (note.toLowerCase() !== "rest") {
                activity.logo.phraseMaker.addRowBlock(blk);
                if (!activity.logo.pitchBlocks.includes(blk)) {
                    activity.logo.pitchBlocks.push(blk);
                }
            }

            // Apply transpositions
            const transposition = 2 * delta + tur.singer.transposition;
            const { arpeggioSteps, arpeggioSemitones, anote } = Singer.resolveArpeggio(
                activity,
                tur,
                note,
                octave,
                null,
                edo
            );
            const keySig = Array.isArray(tur.singer.keySignature)
                ? tur.singer.keySignature.join(" ")
                : tur.singer.keySignature;
            const noteObj = Singer.shiftedNote(
                activity,
                tur,
                anote,
                octave,
                transposition + cents / 100 + arpeggioSemitones,
                arpeggioSteps,
                keySig
            );
            tur.singer.previousNotePlayed = tur.singer.lastNotePlayed;
            tur.singer.lastNotePlayed = [noteObj[0] + noteObj[1], 4];
            tur.singer.lastNoteTransposition = tur.singer.transposition;
            tur.singer.lastNoteScalarTransposition = tur.singer.scalarTransposition;

            const isCMajor = Array.isArray(tur.singer.keySignature)
                ? tur.singer.keySignature[0] === "C" &&
                  typeof tur.singer.keySignature[1] === "string" &&
                  tur.singer.keySignature[1].toLowerCase() === "major"
                : typeof tur.singer.keySignature === "string" &&
                  tur.singer.keySignature.toLowerCase().startsWith("c major");

            if (anote !== "rest" && isCMajor && (reflectedFromSolfege || noteIsSolfege(note))) {
                noteObj[0] = getSolfege(
                    noteObj[0],
                    keySig,
                    tur.singer.movable,
                    activity.logo.synth.inTemperament,
                    edo
                );
            }

            // If we are in a setdrum clamp, override the pitch.
            if (tur.singer.drumStyle.length > 0) {
                activity.logo.phraseMaker.rowLabels.push(last(tur.singer.drumStyle));
                activity.logo.phraseMaker.rowArgs.push(-1);
            } else {
                // Don't bother with the name conversions.
                activity.logo.phraseMaker.rowLabels.push(noteObj[0]);
                /*
                // Was the pitch arg a note name or solfege name?
                if (
                    SOLFEGENAMES1.indexOf(note) !== -1 &&
                    noteObj[0] in SOLFEGECONVERSIONTABLE
                ) {
                    activity.logo.phraseMaker.rowLabels.push(
                        SOLFEGECONVERSIONTABLE[noteObj[0]]
                    );
                } else {
                    activity.logo.phraseMaker.rowLabels.push(noteObj[0]);
                }
                */
                activity.logo.phraseMaker.rowArgs.push(noteObj[1]);
            }
        } else if (activity.logo.inLegoWidget && !activity.logo.inMatrix) {
            invertInEdoSteps();
            if (note.toLowerCase() !== "rest") {
                activity.logo.legoWidget.addRowBlock(blk);
                if (!activity.logo.pitchBlocks.includes(blk)) {
                    activity.logo.pitchBlocks.push(blk);
                }
            }

            // Apply transpositions
            const transposition = 2 * delta + tur.singer.transposition;
            const { arpeggioSteps, arpeggioSemitones, anote } = Singer.resolveArpeggio(
                activity,
                tur,
                note,
                octave,
                null,
                edo
            );
            const keySig = Array.isArray(tur.singer.keySignature)
                ? tur.singer.keySignature.join(" ")
                : tur.singer.keySignature;
            const noteObj = Singer.shiftedNote(
                activity,
                tur,
                anote,
                octave,
                transposition + cents / 100 + arpeggioSemitones,
                arpeggioSteps,
                keySig
            );
            tur.singer.previousNotePlayed = tur.singer.lastNotePlayed;
            tur.singer.lastNotePlayed = [noteObj[0] + noteObj[1], 4];
            tur.singer.lastNoteTransposition = tur.singer.transposition;
            tur.singer.lastNoteScalarTransposition = tur.singer.scalarTransposition;

            const isCMajor = Array.isArray(tur.singer.keySignature)
                ? tur.singer.keySignature[0] === "C" &&
                  typeof tur.singer.keySignature[1] === "string" &&
                  tur.singer.keySignature[1].toLowerCase() === "major"
                : typeof tur.singer.keySignature === "string" &&
                  tur.singer.keySignature.toLowerCase().startsWith("c major");

            if (anote !== "rest" && isCMajor && (reflectedFromSolfege || noteIsSolfege(note))) {
                noteObj[0] = getSolfege(
                    noteObj[0],
                    keySig,
                    tur.singer.movable,
                    activity.logo.synth.inTemperament,
                    edo
                );
            }

            // If we are in a setdrum clamp, override the pitch.
            if (tur.singer.drumStyle.length > 0) {
                activity.logo.legoWidget.rowLabels.push(last(tur.singer.drumStyle));
                activity.logo.legoWidget.rowArgs.push(-1);
            } else {
                // Don't bother with the name conversions.
                activity.logo.legoWidget.rowLabels.push(noteObj[0]);
                activity.logo.legoWidget.rowArgs.push(noteObj[1]);
            }
        } else if (tur.singer.inNoteBlock.length > 0) {
            invertInEdoSteps();
            const addPitch = (note, octave, cents, isInterval, direction, hertz) => {
                // Apply transpositions, but only to the base note of an
                // interval: the interval notes are built from it.
                const transposition = isInterval ? 0 : 2 * delta + tur.singer.transposition;
                const alen = isInterval ? 0 : tur.singer.arpeggio.length;
                let atrans = transposition;
                let arpeggioSteps = 0;
                let anote = note;
                let noteObj;
                if (alen > 0) {
                    noteObj = getNote(
                        note,
                        octave,
                        0,
                        tur.singer.keySignature,
                        tur.singer.movable,
                        direction,
                        activity.errorMsg,
                        activity.logo.synth.inTemperament
                    );
                    // Each arpeggio is a [scalar, semitone].
                    if (isNaN(tur.singer.arpeggio[tur.singer.arpeggioIndex][0])) {
                        anote = "rest";
                        tur.singer.arpeggioIndex += 1;
                    } else {
                        // The scalar part is in steps of the temperament, the
                        // semitone part in semitones.
                        arpeggioSteps = getInterval(
                            tur.singer.arpeggio[tur.singer.arpeggioIndex][0],
                            tur.singer.keySignature,
                            noteObj[0],
                            edo
                        );
                        atrans += tur.singer.arpeggio[tur.singer.arpeggioIndex][1];

                        tur.singer.arpeggioIndex += 1;
                    }
                    if (tur.singer.arpeggioIndex >= alen) {
                        tur.singer.arpeggioIndex = 0;
                    }
                }

                const register = isInterval ? 0 : tur.singer.register;
                // getOctaveInterval is the number of steps in an octave.
                const steps = arpeggioSteps + register * getOctaveInterval(activity);
                const [pitchTransform] = edoTransposition(atrans, steps, edo);
                noteObj = Singer.shiftedNote(
                    activity,
                    tur,
                    anote,
                    octave,
                    atrans,
                    steps,
                    tur.singer.keySignature,
                    direction
                );

                // Keep the part of a fractional transposition lost to rounding.
                const transformCents = Singer.fractionalTranspositionCents(
                    activity,
                    tur,
                    anote,
                    octave,
                    atrans,
                    steps,
                    noteObj,
                    direction
                );
                if (transformCents !== 0) {
                    noteObj = [noteObj[0], noteObj[1], (noteObj[2] || 0) + transformCents];
                }

                // Apply ratio transposition:
                // (1) convert note to Hertz
                // (2) apply ratio
                // (3) convert back to pitch, octave, cents
                let ratio = 1;
                const transpositionRatios = isInterval ? [] : tur.singer.transpositionRatios;
                for (let i = 0, len = transpositionRatios.length; i < len; i++) {
                    ratio *= transpositionRatios[i];
                }
                // A Hertz block plays the frequency it asked for, moved by however far the
                // transformations above moved its note, rather than the tuned note's frequency.
                if (!isInterval && requestedHertz) {
                    const [hertzNote, hertzOctave, hertzCents, requested] = requestedHertz;
                    hertz =
                        (requested *
                            getCachedPitchToFrequency(
                                noteObj[0],
                                noteObj[1],
                                noteObj[2] + cents,
                                tur.singer.keySignature,
                                activity.logo.synth
                            )) /
                        getCachedPitchToFrequency(
                            hertzNote,
                            hertzOctave,
                            hertzCents,
                            tur.singer.keySignature,
                            activity.logo.synth
                        );
                }

                if (ratio !== 1) {
                    hertz =
                        (hertz ||
                            getCachedPitchToFrequency(
                                noteObj[0],
                                noteObj[1],
                                noteObj[2] + cents,
                                tur.singer.keySignature,
                                activity.logo.synth
                            )) * ratio;
                    noteObj = frequencyToPitch(hertz);
                }

                // Cents may have been added through a transposition.
                if (noteObj[2] !== 0 && cents === 0) {
                    cents = noteObj[2];
                }

                if (Math.abs(cents) < 1e-9) {
                    cents = 0;
                }

                if (tur.singer.drumStyle.length > 0) {
                    const drumname = last(tur.singer.drumStyle);
                    tur.singer.pitchDrumTable[normalizeNoteAccidentals(noteObj[0] + noteObj[1])] =
                        drumname;
                }

                const notationPitch = getNotationPitch(
                    anote,
                    octave,
                    noteObj[0],
                    noteObj[1],
                    !writingNotation(activity.logo) || pitchTransform !== 0 || ratio !== 1,
                    isTwelveTone(activity)
                );
                tur.singer.notePitches[last(tur.singer.inNoteBlock)].push(notationPitch[0]);
                tur.singer.noteOctaves[last(tur.singer.inNoteBlock)].push(notationPitch[1]);
                tur.singer.noteCents[last(tur.singer.inNoteBlock)].push(cents);
                // A ratio sets the frequency itself, even when it lands on a 12-EDO note.
                // Rebuilding it from the nearest 12-EDO note and its cents would add that
                // offset again to the tuned note.
                tur.singer.noteHertz[last(tur.singer.inNoteBlock)].push(
                    hertz ||
                        (cents === 0
                            ? 0
                            : getCachedPitchToFrequency(
                                  noteObj[0],
                                  noteObj[1],
                                  cents,
                                  tur.singer.keySignature,
                                  activity.logo.synth
                              ))
                );

                // Return the cents and any frequency a ratio or Hertz set, for the interval notes.
                return [noteObj[0], noteObj[1], cents, hertz];
            };

            const noteObj1 = addPitch(note, octave, cents);

            // A ratio set the base note's frequency itself. Scale each interval note
            // by the same amount, or it loses that tuning and plays from its name.
            const baseCorrection = noteObj1[3]
                ? noteObj1[3] /
                  getCachedPitchToFrequency(
                      noteObj1[0],
                      noteObj1[1],
                      noteObj1[2],
                      tur.singer.keySignature,
                      activity.logo.synth
                  )
                : 0;
            const addIntervalPitch = (noteObj2, direction) =>
                addPitch(
                    noteObj2[0],
                    noteObj2[1],
                    noteObj1[2],
                    true,
                    direction,
                    baseCorrection &&
                        baseCorrection *
                            getCachedPitchToFrequency(
                                noteObj2[0],
                                noteObj2[1],
                                noteObj1[2],
                                tur.singer.keySignature,
                                activity.logo.synth
                            )
                );

            const intervals = tur.singer.intervals;
            for (let i = 0, len = intervals.length; i < len; i++) {
                const [intervalTrans, intervalInSteps] = edoTransposition(
                    0,
                    getInterval(intervals[i], tur.singer.keySignature, noteObj1[0], edo),
                    edo
                );
                const noteObj2 = getNote(
                    noteObj1[0],
                    noteObj1[1],
                    intervalTrans,
                    tur.singer.keySignature,
                    tur.singer.movable,
                    null,
                    activity.errorMsg,
                    activity.logo.synth.inTemperament,
                    intervalInSteps
                );
                addIntervalPitch(noteObj2);
            }

            const semitoneIntervals = tur.singer.semitoneIntervals;
            for (let i = 0, len = semitoneIntervals.length; i < len; i++) {
                const semitoneInterval = semitoneIntervals[i];
                const noteObj2 = getNote(
                    noteObj1[0],
                    noteObj1[1],
                    semitoneInterval[0],
                    tur.singer.keySignature,
                    tur.singer.movable,
                    null,
                    activity.errorMsg,
                    activity.logo.synth.inTemperament
                );
                addIntervalPitch(noteObj2, semitoneInterval[1]);
            }

            // Combo of a scalar interval and a semitone interval
            const chordIntervals = tur.singer.chordIntervals;
            for (let i = 0, len = chordIntervals.length; i < len; i++) {
                const chordInterval = chordIntervals[i];
                const noteObj2 = Singer.shiftedNote(
                    activity,
                    tur,
                    noteObj1[0],
                    noteObj1[1],
                    chordInterval[1],
                    getInterval(chordInterval[0], tur.singer.keySignature, noteObj1[0], edo),
                    tur.singer.keySignature
                );
                addIntervalPitch(noteObj2);
            }

            const ratioIntervals = tur.singer.ratioIntervals;
            const baseFrequency =
                noteObj1[3] ||
                getCachedPitchToFrequency(
                    noteObj1[0],
                    noteObj1[1],
                    noteObj1[2],
                    tur.singer.keySignature,
                    activity.logo.synth
                );
            for (let i = 0, len = ratioIntervals.length; i < len; i++) {
                // Now that we have the note, we need to:
                // (1) convert it to Hertz
                // (2) apply the ratio
                // (3) convert it to pitch, octave, cents
                const hertz = baseFrequency * ratioIntervals[i];
                const noteObj2 = frequencyToPitch(hertz);
                addPitch(noteObj2[0], noteObj2[1], noteObj2[2], true, undefined, hertz);
            }

            if (tur.singer.inNoteBlock.length > 0) {
                tur.singer.noteBeatValues[last(tur.singer.inNoteBlock)].push(tur.singer.beatFactor);
            }

            tur.singer.pushedNote = true;
        } else if (tur.singer.drumStyle.length > 0) {
            const drumname = last(tur.singer.drumStyle);
            const transposition = tur.singer.transposition;

            const noteObj1 = getNote(
                note,
                octave,
                transposition,
                tur.singer.keySignature,
                tur.singer.movable,
                null,
                activity.errorMsg,
                activity.logo.synth.inTemperament
            );
            tur.singer.pitchDrumTable[normalizeNoteAccidentals(noteObj1[0] + noteObj1[1])] =
                drumname;
        } else if (activity.logo.inPitchStaircase) {
            const noteObj1 = getNote(
                note,
                octave,
                0,
                tur.singer.keySignature,
                tur.singer.movable,
                null,
                activity.errorMsg,
                activity.logo.synth.inTemperament
            );
            // Resolve solfege first: the synth only knows letter names.
            const frequency = getCachedPitchToFrequency(
                noteObj1[0],
                noteObj1[1],
                0,
                tur.singer.keySignature,
                activity.logo.synth
            );

            activity.logo.pitchStaircase.addStair(
                noteObj1[0],
                noteObj1[1],
                parseFloat(frequency),
                blk
            );
        } else if (activity.logo.inMusicKeyboard) {
            invertInEdoSteps();
            // Apply transpositions
            const transposition = 2 * delta + tur.singer.transposition;

            const nnote = getNote(
                note,
                octave,
                transposition,
                tur.singer.keySignature,
                tur.singer.movable,
                null,
                activity.errorMsg,
                activity.logo.synth.inTemperament
            );
            const playedNote = nnote[0] + nnote[1];
            nnote[0] =
                reflectedFromSolfege || noteIsSolfege(note)
                    ? getSolfege(
                          nnote[0],
                          tur.singer.keySignature,
                          false, // getNote already applied movable Do; widgets use fixed Do
                          activity.logo.synth.inTemperament,
                          edo
                      )
                    : nnote[0];

            if (tur.singer.drumStyle.length === 0) {
                const musicKeyboard =
                    activity.logo.musicKeyboardByTurtle?.[turtle] || activity.logo.musicKeyboard;
                musicKeyboard.instruments.push(last(tur.singer.instrumentNames));
                musicKeyboard.noteNames.push(nnote[0]);
                musicKeyboard.octaves.push(nnote[1]);
                musicKeyboard.addRowBlock(blk);
                tur.singer.lastNotePlayed = [playedNote, 4];
                tur.singer.lastNoteTransposition = tur.singer.transposition;
                tur.singer.lastNoteScalarTransposition = tur.singer.scalarTransposition;
            }
        } else {
            // Play a stand-alone pitch block as a quarter note.
            invertInEdoSteps();
            activity.logo.clearNoteParams(tur, blk, []);
            if (tur.singer.currentCalculatedOctave === undefined) {
                tur.singer.currentCalculatedOctave = 4;
            }

            tur.singer.inNoteBlock.push(blk);

            const addPitch = (note, octave, cents, isInterval, direction) => {
                // Apply transpositions, but only to the base note of an
                // interval: the interval notes are built from it.
                const transposition = isInterval ? 0 : 2 * delta + tur.singer.transposition;
                const register = isInterval ? 0 : tur.singer.register;

                // getOctaveInterval is the number of steps in an octave.
                const steps = register * getOctaveInterval(activity);
                const [pitchTransform] = edoTransposition(transposition, steps, edo);
                const noteObj = Singer.shiftedNote(
                    activity,
                    tur,
                    note,
                    octave,
                    transposition,
                    steps,
                    tur.singer.keySignature,
                    direction
                );

                if (tur.singer.drumStyle.length > 0) {
                    const drumname = last(tur.singer.drumStyle);
                    tur.singer.pitchDrumTable[noteObj[0] + noteObj[1]] = drumname;
                }

                const notationPitch = getNotationPitch(
                    note,
                    octave,
                    noteObj[0],
                    noteObj[1],
                    !writingNotation(activity.logo) || pitchTransform !== 0,
                    isTwelveTone(activity)
                );
                tur.singer.notePitches[last(tur.singer.inNoteBlock)].push(notationPitch[0]);
                tur.singer.noteOctaves[last(tur.singer.inNoteBlock)].push(notationPitch[1]);
                tur.singer.noteCents[last(tur.singer.inNoteBlock)].push(cents);
                tur.singer.noteHertz[last(tur.singer.inNoteBlock)].push(
                    cents === 0
                        ? 0
                        : getCachedPitchToFrequency(
                              noteObj[0],
                              noteObj[1],
                              cents,
                              tur.singer.keySignature,
                              activity.logo.synth
                          )
                );

                return noteObj;
            };

            const noteObj1 = addPitch(note, octave, cents);

            const intervals = tur.singer.intervals;
            for (let i = 0, len = intervals.length; i < len; i++) {
                const [intervalTrans, intervalInSteps] = edoTransposition(
                    0,
                    getInterval(intervals[i], tur.singer.keySignature, noteObj1[0], edo),
                    edo
                );
                const noteObj2 = getNote(
                    noteObj1[0],
                    noteObj1[1],
                    intervalTrans,
                    tur.singer.keySignature,
                    tur.singer.movable,
                    null,
                    activity.errorMsg,
                    activity.logo.synth.inTemperament,
                    intervalInSteps
                );
                addPitch(noteObj2[0], noteObj2[1], cents, true);
            }

            const semitoneIntervals = tur.singer.semitoneIntervals;
            for (let i = 0, len = semitoneIntervals.length; i < len; i++) {
                const semitoneInterval = semitoneIntervals[i];
                const noteObj2 = getNote(
                    noteObj1[0],
                    noteObj1[1],
                    semitoneInterval[0],
                    tur.singer.keySignature,
                    tur.singer.movable,
                    null,
                    activity.errorMsg,
                    activity.logo.synth.inTemperament
                );
                addPitch(noteObj2[0], noteObj2[1], cents, true, semitoneInterval[1]);
            }

            if (tur.singer.inNoteBlock.length > 0) {
                tur.singer.noteBeatValues[last(tur.singer.inNoteBlock)].push(tur.singer.beatFactor);
            }

            tur.singer.pushedNote = true;

            Singer.processNote(activity, tur.singer.defaultNoteValue, false, blk, turtle, () => {
                const idx = tur.singer.inNoteBlock.indexOf(blk);
                if (idx !== -1) {
                    tur.singer.inNoteBlock.splice(idx, 1);
                } else {
                    console.warn("Singer: block", blk, "not found in inNoteBlock");
                }
            });
        }
    }

    /**
     * Processes a single note.
     *
     * @static
     * @param {Number} noteValue
     * @param {Boolean} isOsc - whether it is a millisecond block
     * @param {Object} blk - corresponding Block object index in blocks.blockList
     * @param {Object} turtle - Turtle object
     * @param {Function} callback
     */
    static processNote(activity, noteValue, isOsc, blk, turtle, callback, savedBpmFactor) {
        const tur = activity.turtles.ithTurtle(turtle);
        const bpmValue = Number(
            tur.singer.bpm.length > 0 ? last(tur.singer.bpm) : Singer.masterBPM
        );
        let bpmFactor = savedBpmFactor ?? TONEBPM / bpmValue;

        let noteBeatValue = isOsc
            ? noteValue === 0
                ? 0
                : (bpmFactor * 1000) / noteValue
            : noteValue;

        // A finite reciprocal can still overflow when scaled by the tempo.
        if (isOsc && noteValue !== 0 && (!Number.isFinite(noteBeatValue) || noteBeatValue <= 0)) {
            activity.errorMsg(_("Invalid duration in Milliseconds block."), blk);
            if (typeof callback === "function") callback();
            return;
        }

        // A Milliseconds block's noteValue is a time, so it counts as the note value it
        // lasts at this tempo. Ties and swing change noteBeatValue below; the count doesn't.
        const countedNoteValue = noteBeatValue;

        let vibratoValue = 0;
        let partials = [];
        const neighborArgNote1 = [];
        const neighborArgNote2 = [];
        let neighborArgBeat = 0;
        let neighborArgCurrentBeat = 0;
        // The same lengths as note values, for the notes a Neighbor writes to MIDI.
        let neighborNoteValue = 0;
        let neighborLastNoteValue = 0;
        let doNeighbor = false;
        let filters = null;
        let noteInNote = false;
        let future = 0;

        let instrumentSettings = null;
        if (tur.inSetTimbre && last(tur.singer.instrumentNames)) {
            const name = last(tur.singer.instrumentNames);

            if (
                typeof instrumentsEffects !== "undefined" &&
                instrumentsEffects[turtle] &&
                name in instrumentsEffects[turtle]
            ) {
                instrumentSettings = instrumentsEffects[turtle][name];
            }

            if (
                typeof instrumentsFilters !== "undefined" &&
                instrumentsFilters[turtle] &&
                name in instrumentsFilters[turtle]
            ) {
                filters = instrumentsFilters[turtle][name];
            }
        }

        const effects = resolveNoteEffects(tur, instrumentSettings);

        partials = [1];
        if (tur.singer.inHarmonic.length > 0) {
            const activePartials = last(tur.singer.partials);
            if (!activePartials || activePartials.length === 0) {
                //.TRANS: partials are weighted components in a harmonic series
                activity.errorMsg(
                    _("You must have at least one Partial block inside of a Weighted-partial block")
                );
            } else {
                partials = activePartials;
            }
        }

        if (tur.singer.inNeighbor.length > 0) {
            const len = tur.singer.neighborArgNote1.length;
            for (let i = 0; i < len; i++) {
                neighborArgNote1.push(tur.singer.neighborArgNote1.pop());
                neighborArgNote2.push(tur.singer.neighborArgNote2.pop());
            }

            if (last(tur.singer.neighborArgCurrentBeat) !== null) {
                neighborArgBeat = bpmFactor / last(tur.singer.neighborArgBeat);
                neighborArgCurrentBeat = bpmFactor / last(tur.singer.neighborArgCurrentBeat);
                neighborNoteValue = last(tur.singer.neighborArgBeat);
                neighborLastNoteValue = last(tur.singer.neighborArgCurrentBeat);
                doNeighbor = true;
            }
        }

        let carry = 0;

        if (tur.singer.inCrescendo.length > 0 && tur.singer.crescendoDelta.length === 0) {
            tur.singer.inCrescendo.pop();
            const synthKeys = Object.keys(tur.singer.synthVolume);
            for (let i = 0, len = synthKeys.length; i < len; i++) {
                const synth = synthKeys[i];
                Singer.setSynthVolume(
                    activity.logo,
                    turtle,
                    synth,
                    last(tur.singer.synthVolume[synth])
                );
            }
        } else if (tur.singer.crescendoDelta.length > 0) {
            if (
                last(tur.singer.synthVolume[DEFAULTVOICE]) ===
                    last(tur.singer.crescendoInitialVolume[DEFAULTVOICE]) &&
                tur.singer.justCounting.length === 0
            ) {
                activity.logo.notation.notationBeginCrescendo(
                    turtle,
                    last(tur.singer.crescendoDelta)
                );
            }

            const synthKeys = Object.keys(tur.singer.synthVolume);
            for (let i = 0, len = synthKeys.length; i < len; i++) {
                const synth = synthKeys[i];
                const oldVol = last(tur.singer.synthVolume[synth]);
                const len = tur.singer.synthVolume[synth].length;
                tur.singer.synthVolume[synth][len - 1] = Math.min(
                    Math.max(
                        tur.singer.synthVolume[synth][len - 1] + last(tur.singer.crescendoDelta),
                        0
                    ),
                    100
                );
                if (!tur.singer.suppressOutput) {
                    Singer.setSynthVolume(activity.logo, turtle, synth, oldVol);
                    activity.logo.synth.rampTo(
                        turtle,
                        synth,
                        oldVol,
                        last(tur.singer.synthVolume[synth]),
                        bpmFactor / noteBeatValue
                    );
                }
            }
        }

        if (activity.logo.inTimbre) {
            const noteObj = getNote(
                tur.singer.notePitches[last(tur.singer.inNoteBlock)][0],
                tur.singer.noteOctaves[last(tur.singer.inNoteBlock)][0],
                0,
                tur.singer.keySignature,
                tur.singer.movable,
                null,
                activity.errorMsg
            );
            activity.logo.timbre.notesToPlay.push([noteObj[0] + noteObj[1], 1 / noteBeatValue]);
            tur.singer.previousNotePlayed = tur.singer.lastNotePlayed;
            tur.singer.lastNotePlayed = [noteObj[0] + noteObj[1], noteBeatValue];
            tur.singer.lastNoteTransposition = tur.singer.transposition;
            tur.singer.lastNoteScalarTransposition = tur.singer.scalarTransposition;
        } else if (
            activity.logo.inArpeggio &&
            (activity.logo.arpeggioTurtle === undefined ||
                activity.logo.arpeggioTurtle === null ||
                activity.logo.arpeggioTurtle === turtle)
        ) {
            const noteObj = getNote(
                tur.singer.notePitches[last(tur.singer.inNoteBlock)][0],
                tur.singer.noteOctaves[last(tur.singer.inNoteBlock)][0],
                0,
                tur.singer.keySignature,
                tur.singer.movable,
                null,
                activity.errorMsg
            );
            activity.logo.arpeggio.notesToPlay.push([noteObj[0] + noteObj[1], 1 / noteBeatValue]);
            tur.singer.previousNotePlayed = tur.singer.lastNotePlayed;
            tur.singer.lastNotePlayed = [noteObj[0] + noteObj[1], noteBeatValue];
            tur.singer.lastNoteTransposition = tur.singer.transposition;
            tur.singer.lastNoteScalarTransposition = tur.singer.scalarTransposition;
        } else if (activity.logo.inLegoWidget && !activity.logo.inMatrix) {
            // For LEGO widget, we don't need to handle rhythm blocks currently
            // Just store the note information
            if (tur.singer.inNoteBlock.length > 0) {
                // Could add timing information here if needed in the future
            }

            const blkName =
                activity.blocks &&
                activity.blocks.blockList &&
                activity.blocks.blockList[blk] &&
                activity.blocks.blockList[blk].name;
            const isRhythmBlock = blkName === "rhythm" || blkName === "rhythm2";

            if (!isRhythmBlock) {
                if (blkName !== "stuplet") {
                    noteBeatValue *= tur.singer.beatFactor;
                }
                const isTuplet =
                    typeof activity.logo.tuplet === "object" &&
                    activity.logo.tuplet !== null &&
                    !Array.isArray(activity.logo.tuplet)
                        ? Boolean(activity.logo.tuplet[turtle])
                        : Boolean(activity.logo.tuplet);

                const tRhythms =
                    typeof activity.logo.tupletRhythms === "object" &&
                    activity.logo.tupletRhythms !== null &&
                    !Array.isArray(activity.logo.tupletRhythms)
                        ? (activity.logo.tupletRhythms[turtle] =
                              activity.logo.tupletRhythms[turtle] || [])
                        : activity.logo.tupletRhythms;

                if (isTuplet) {
                    const tParams =
                        typeof activity.logo.tupletParams === "object" &&
                        activity.logo.tupletParams !== null &&
                        !Array.isArray(activity.logo.tupletParams)
                            ? (activity.logo.tupletParams[turtle] =
                                  activity.logo.tupletParams[turtle] || [])
                            : activity.logo.tupletParams;
                    const addingNotes =
                        typeof activity.logo.addingNotesToTuplet === "object" &&
                        activity.logo.addingNotesToTuplet !== null
                            ? Boolean(activity.logo.addingNotesToTuplet[turtle])
                            : Boolean(activity.logo.addingNotesToTuplet);

                    const i = tRhythms.length - 1;
                    if (addingNotes && i >= 0 && Array.isArray(tRhythms[i])) {
                        tRhythms[i].push(noteBeatValue);
                    } else {
                        tRhythms.push([
                            "notes",
                            tParams.length > 0 ? tParams.length - 1 : 0,
                            noteBeatValue
                        ]);
                        if (
                            typeof activity.logo.addingNotesToTuplet === "object" &&
                            activity.logo.addingNotesToTuplet !== null
                        ) {
                            activity.logo.addingNotesToTuplet[turtle] = true;
                        } else {
                            activity.logo.addingNotesToTuplet = true;
                        }
                    }
                } else {
                    if (Array.isArray(tRhythms)) {
                        tRhythms.push(["", 1, noteBeatValue]);
                    }
                }
            }
        } else if (
            activity.logo.inMatrix ||
            (typeof activity.logo.tuplet === "object" &&
            activity.logo.tuplet !== null &&
            !Array.isArray(activity.logo.tuplet)
                ? Boolean(activity.logo.tuplet[turtle])
                : Boolean(activity.logo.tuplet))
        ) {
            if (activity.logo.inMatrix && tur.singer.inNoteBlock.length > 0) {
                activity.logo.phraseMaker.addColBlock(blk, 1);

                // block ID of parent "matrix" block
                const mat_block = activity.logo.phraseMaker.blockNo ?? -1;

                for (let i = 0; i < activity.logo.pitchBlocks.length; i++) {
                    activity.logo.phraseMaker.addNode(
                        activity.logo.pitchBlocks[i],
                        blk,
                        0,
                        mat_block
                    );
                }

                for (let i = 0; i < activity.logo.drumBlocks.length; i++) {
                    activity.logo.phraseMaker.addNode(
                        activity.logo.drumBlocks[i],
                        blk,
                        0,
                        mat_block
                    );
                }
            }
            // Note: tupletRhythms will be populated by the rhythm blocks themselves
        } else {
            // We start the music clock as the first note is being played
            if (activity.logo.firstNoteTime === null) {
                activity.logo.firstNoteTime = new Date().getTime();
                if (typeof Tone !== "undefined") {
                    activity.logo.firstNoteAudioTime = Tone.now();
                }
            }

            // Calculate a lag: In case this turtle has fallen behind,
            // we need to catch up.
            const elapsedTime = (new Date().getTime() - activity.logo.firstNoteTime) / 1000;

            // When we are "drifting", we don't bother with lag.
            // When not drifting, we limit the lag correction to prevent notes from being rushed.
            // This ensures that note sequences play correctly even when the system is behind.
            let turtleLag = 0;
            if (tur.singer.drift === 0) {
                const rawLag = Math.max(elapsedTime - tur.singer.turtleTime, 0);
                // Calculate the maximum lag correction allowed for this note
                // based on the note's duration to prevent rushing
                const noteDuration = bpmFactor / noteBeatValue;
                const maxLagCorrection = noteDuration * tur.singer.maxLagCorrectionRatio;
                // Apply gradual lag correction: correct at most maxLagCorrection per note
                turtleLag = Math.min(rawLag, maxLagCorrection);
            }

            // Delay running graphics from second note in tie.
            let tieDelay = tur.singer.tie ? tur.singer.tieCarryOver : 0;
            const segmentSeconds = bpmFactor / noteBeatValue;
            let articulationBpmFactor = bpmFactor;
            let tieOffset =
                tieDelay > 0 ? (tur.singer.tieNoteExtras[8] ?? bpmFactor) / tieDelay : 0;
            let continuedTieDuration = 0;

            // If we are in a tie, depending upon parity, we either
            // add the duration from the previous note to the current
            // note, or we cache the duration and set the wait to
            // zero. TESTME: May not work when using dup and skip.
            if (tur.singer.tie) {
                let saveBlk = last(tur.singer.inNoteBlock);

                if (tur.singer.tieCarryOver > 0) {
                    // We need to check to see if we are tying together similar notes

                    let match = true;
                    if (
                        tur.singer.tieNotePitches.length !==
                        tur.singer.notePitches[last(tur.singer.inNoteBlock)].length
                    ) {
                        match = false;
                    } else {
                        // Compare tied chords in an order-independent way. With twelve notes to
                        // the octave getNote plays E♯ as F, so E♯4 still ties to F4 when an
                        // export keeps the spelling. F♯ and G♭ stay apart, as it keeps both.
                        const twelveTone = isTwelveTone(activity);
                        const normalizeChord = chord =>
                            chord
                                .map(p => {
                                    const spelled = spellNote(p[0]);
                                    if (spelled === null) return `${p[0]}:${p[1]}:${p[2]}`;
                                    const [name, semitone] = spelled;
                                    const played = (twelveTone && EQUIVALENTNATURALS[name]) || name;
                                    return `${played}:${semitone + SEMITONES * p[1]}:${p[2]}`;
                                })
                                .sort();

                        const tiedChord = normalizeChord(tur.singer.tieNotePitches);

                        const currentChord = normalizeChord(
                            tur.singer.notePitches[last(tur.singer.inNoteBlock)].map((p, i) => [
                                p,
                                tur.singer.noteOctaves[last(tur.singer.inNoteBlock)][i],
                                tur.singer.noteCents[last(tur.singer.inNoteBlock)][i]
                            ])
                        );

                        if (
                            tiedChord.length !== currentChord.length ||
                            !tiedChord.every((v, i) => v === currentChord[i])
                        ) {
                            match = false;
                        }
                    }

                    if (!match) {
                        // If we don't have a match, then we need to play the previous note
                        activity.errorMsg(
                            _(
                                "You can only tie notes of the same pitch. Did you mean to use slur?"
                            ),
                            saveBlk
                        );

                        // Save the current note
                        const saveCurrentNote = [];
                        for (
                            let i = 0;
                            i < tur.singer.notePitches[last(tur.singer.inNoteBlock)].length;
                            i++
                        ) {
                            saveCurrentNote.push([
                                tur.singer.notePitches[saveBlk][i],
                                tur.singer.noteOctaves[saveBlk][i],
                                tur.singer.noteCents[saveBlk][i],
                                tur.singer.noteHertz[saveBlk][i],
                                saveBlk
                            ]);
                        }

                        const saveCurrentExtras = [
                            saveBlk,
                            tur.singer.oscList[saveBlk],
                            tur.singer.noteBeat[saveBlk],
                            tur.singer.noteBeatValues[saveBlk],
                            tur.singer.noteDrums[saveBlk],
                            tur.singer.embeddedGraphics[saveBlk]
                        ];

                        // Swap in the previous note
                        saveBlk = tur.singer.tieNoteExtras[0];
                        tur.singer.inNoteBlock.push(saveBlk);

                        tur.singer.notePitches[saveBlk] = [];
                        tur.singer.noteOctaves[saveBlk] = [];
                        tur.singer.noteCents[saveBlk] = [];
                        tur.singer.noteHertz[saveBlk] = [];
                        for (let i = 0; i < tur.singer.tieNotePitches.length; i++) {
                            tur.singer.notePitches[saveBlk].push(tur.singer.tieNotePitches[i][0]);
                            tur.singer.noteOctaves[saveBlk].push(tur.singer.tieNotePitches[i][1]);
                            tur.singer.noteCents[saveBlk].push(tur.singer.tieNotePitches[i][2]);
                            tur.singer.noteHertz[saveBlk].push(tur.singer.tieNotePitches[i][3]);
                        }

                        tur.singer.oscList[saveBlk] = tur.singer.tieNoteExtras[1];
                        tur.singer.noteBeat[saveBlk] = tur.singer.tieNoteExtras[2];
                        tur.singer.noteBeatValues[saveBlk] = tur.singer.tieNoteExtras[3];
                        tur.singer.noteDrums[saveBlk] = tur.singer.tieNoteExtras[4];
                        tur.singer.embeddedGraphics[saveBlk] = tur.singer.tieNoteExtras[5];

                        if (tur.singer.justCounting.length === 0) {
                            // Remove the note from the Lilypond list
                            for (let i = 0; i < tur.singer.notePitches[saveBlk].length; i++) {
                                activity.logo.notation.notationRemoveTie(turtle);
                            }
                        }

                        // Play previous note
                        tur.singer.tie = false;
                        tieDelay = 0;

                        const pendingBpmFactor = tur.singer.tieNoteExtras[8] ?? bpmFactor;
                        const nested = tur.singer.nestedNoteTime;
                        const innerDepth = tur.singer.inNoteBlock.length - 1;
                        const innerTime = nested[innerDepth] ?? 0;
                        Singer.processNote(
                            activity,
                            tur.singer.tieNoteExtras[7], // rawDurationValue
                            tur.singer.tieNoteExtras[6], // isOsc
                            saveBlk,
                            turtle,
                            undefined,
                            pendingBpmFactor
                        );
                        // It was played inside the current note, but it comes before it.
                        nested[innerDepth - 1] =
                            (nested[innerDepth - 1] ?? 0) +
                            (nested[innerDepth] ?? innerTime) -
                            innerTime;

                        tur.singer.inNoteBlock.pop();

                        // Inside another note, that note moves the clock on for both.
                        if (!tur.singer.suppressOutput && tur.singer.inNoteBlock.length === 1) {
                            const rawDuration = tur.singer.tieNoteExtras[7];
                            const wasOsc = tur.singer.tieNoteExtras[6];

                            const waitSeconds = wasOsc
                                ? rawDuration / 1000
                                : pendingBpmFactor / rawDuration;

                            tur.singer.turtleTime += waitSeconds;
                            const actualWait = Math.max(waitSeconds - turtleLag, 0);
                            tur.singer.activeNoteEndAt = Date.now() + actualWait * 1000;
                            if (typeof Singer.MeterActions?.syncBeatInterval === "function") {
                                Singer.MeterActions.syncBeatInterval(turtle);
                            }
                            tur.doWait(actualWait);
                        }

                        tieDelay = tur.singer.tieCarryOver;
                        tieOffset = tur.singer.tieNoteExtras[6]
                            ? tur.singer.tieNoteExtras[7] / 1000
                            : pendingBpmFactor / tur.singer.tieNoteExtras[7];
                        tur.singer.tieCarryOver = 0;
                        tur.singer.tie = true;

                        // Restore the current note
                        saveBlk = saveCurrentExtras[0];
                        tur.singer.notePitches[saveBlk] = [];
                        tur.singer.noteOctaves[saveBlk] = [];
                        tur.singer.noteCents[saveBlk] = [];
                        tur.singer.noteHertz[saveBlk] = [];
                        for (let i = 0; i < saveCurrentNote.length; i++) {
                            tur.singer.notePitches[saveBlk].push(saveCurrentNote[i][0]);
                            tur.singer.noteOctaves[saveBlk].push(saveCurrentNote[i][1]);
                            tur.singer.noteCents[saveBlk].push(saveCurrentNote[i][2]);
                            tur.singer.noteHertz[saveBlk].push(saveCurrentNote[i][3]);
                        }

                        tur.singer.oscList[saveBlk] = saveCurrentExtras[1];
                        tur.singer.noteBeat[saveBlk] = saveCurrentExtras[2];
                        tur.singer.noteBeatValues[saveBlk] = saveCurrentExtras[3];
                        tur.singer.noteDrums[saveBlk] = saveCurrentExtras[4];
                        tur.singer.embeddedGraphics[saveBlk] = saveCurrentExtras[5];
                    }
                }

                if (tur.singer.tieCarryOver === 0) {
                    // We need to save the first note in the pair
                    tur.singer.tieNotePitches = [];
                    tur.singer.tieCarryOver = noteBeatValue;

                    for (let i = 0; i < tur.singer.notePitches[saveBlk].length; i++) {
                        tur.singer.tieNotePitches.push([
                            tur.singer.notePitches[saveBlk][i],
                            tur.singer.noteOctaves[saveBlk][i],
                            tur.singer.noteCents[saveBlk][i],
                            tur.singer.noteHertz[saveBlk][i]
                        ]);
                    }

                    tur.singer.tieNoteExtras = [
                        saveBlk,
                        tur.singer.oscList[saveBlk],
                        tur.singer.noteBeat[saveBlk],
                        tur.singer.noteBeatValues[saveBlk],
                        tur.singer.noteDrums[saveBlk],
                        [],
                        isOsc,
                        noteValue, // rawDurationValue
                        bpmFactor
                    ];

                    // We play any drums in the first tied note along with the drums in the second tied note
                    tur.singer.tieFirstDrums = tur.singer.noteDrums[saveBlk];
                    noteBeatValue = 0;
                } else {
                    carry = tur.singer.tieCarryOver;
                    const firstDuration = 1 / carry;
                    const secondDuration = 1 / noteBeatValue;
                    const firstBpmFactor = tur.singer.tieNoteExtras[8] ?? bpmFactor;
                    articulationBpmFactor = tur.singer.tieNoteExtras[9] ?? firstBpmFactor;
                    bpmFactor =
                        (firstBpmFactor * firstDuration + bpmFactor * secondDuration) /
                        (firstDuration + secondDuration);
                    noteBeatValue = 1 / (1 / noteBeatValue + 1 / tur.singer.tieCarryOver);

                    // The ABC importer splits a sustained note at tempo changes.
                    // A note between two tempo blocks inside the tie is a middle segment.
                    const blocks = activity.blocks.blockList;
                    const [previous, , , next] = blocks[blk]?.connections ?? [];
                    const previousTempo = blocks[blocks[previous]?.connections?.[0]];
                    const nextTempo = blocks[blocks[next]?.connections?.[1]];
                    const nextNote = blocks[blocks[nextTempo?.connections?.[3]]?.connections?.[1]];
                    let following = blocks[next];
                    let crossesMeter = false;
                    const visited = new Set();
                    while (
                        following &&
                        !visited.has(following) &&
                        [
                            "hidden",
                            "vspace",
                            "meter",
                            "setbpm3",
                            "setkey2",
                            "setsynthvolume"
                        ].includes(following.name)
                    ) {
                        visited.add(following);
                        crossesMeter ||= following.name === "meter" || following.name === "setbpm3";
                        following = blocks[following.connections[following.connections.length - 1]];
                    }
                    const meterContinuation =
                        blocks[blk]?.midiMeterContinuation === true &&
                        crossesMeter &&
                        following?.name === "newnote";
                    if (
                        !isOsc &&
                        (meterContinuation ||
                            (blocks[blk]?.abcTempoContinuation === true &&
                                previousTempo?.name === "setbpm3" &&
                                nextTempo?.name === "setbpm3" &&
                                nextNote?.name === "newnote"))
                    ) {
                        continuedTieDuration = 1 / secondDuration;
                        tur.singer.tieCarryOver = noteBeatValue;
                        tur.singer.tieNoteExtras[6] = false;
                        tur.singer.tieNoteExtras[7] = noteBeatValue;
                        tur.singer.tieNoteExtras[8] = bpmFactor;
                        tur.singer.tieNoteExtras[9] = articulationBpmFactor;
                        tur.singer.tieNoteExtras[10] = null;
                        noteBeatValue = 0;
                    } else {
                        tur.singer.tieCarryOver = 0;
                    }
                }
            }

            // If we are in a swing, depending upon parity, we either
            // add the duration from the current note or we subtract
            // duration from the next note. Swing is triggered by an
            // initial notevalue. When that notevalue is encountered
            // again, the swing terminates, e.g., 8->4->4->4->8
            // 8->4->4->4->8
            // TESTME: Could behave weirdly with tie.
            if (tur.singer.swing.length > 0) {
                // Deprecated swing path; newswing2 takes the target as an argument.
                const swingTargetLast = last(tur.singer.swingTarget);
                if (swingTargetLast === null || swingTargetLast === undefined) {
                    // When we start a swing we need to keep track of the initial beat value
                    tur.singer.swingTarget[tur.singer.swingTarget.length - 1] = noteBeatValue;
                }

                // The second note can only give back what it has (these are reciprocals).
                const swingValue = Math.max(last(tur.singer.swing), last(tur.singer.swingTarget));
                // If this notevalue matches the target, either we are starting a swing or ending a swing
                if (noteBeatValue === last(tur.singer.swingTarget)) {
                    if (tur.singer.swingCarryOver === 0) {
                        noteBeatValue = 1 / (1 / noteBeatValue + 1 / swingValue);
                        tur.singer.swingCarryOver = swingValue;
                    } else {
                        if (noteBeatValue === swingValue) {
                            noteBeatValue = 0;
                        } else {
                            noteBeatValue = 1 / (1 / noteBeatValue - 1 / swingValue);
                        }
                        tur.singer.swingCarryOver = 0;
                    }
                }
            }

            // Duration is the duration of the note to be played. doWait sets the wait time for the turtle before the next block is executed
            const duration = noteBeatValue;
            const rootNote = tur.singer.inNoteBlock[0];
            if (!tur.singer.noteGroupTiming || tur.singer.noteGroupTiming.root !== rootNote) {
                const audioStart =
                    !tur.singer.suppressOutput &&
                    activity.logo.firstNoteAudioTime !== null &&
                    typeof Tone !== "undefined"
                        ? activity.logo.firstNoteAudioTime + tur.singer.turtleTime
                        : null;
                tur.singer.noteGroupTiming = {
                    root: rootNote,
                    audioStart
                };
            }
            future =
                tur.singer.noteGroupTiming.audioStart === null
                    ? 0
                    : Math.max(tur.singer.noteGroupTiming.audioStart - Tone.now(), 0);
            // A note inside other notes starts after the ones played before it at each depth.
            const depth = tur.singer.inNoteBlock.length - 1;
            const nestedNoteTime = tur.singer.nestedNoteTime;
            const nestedStart = nestedNoteTime
                .slice(0, depth + 1)
                // A depth with no note yet has no time; a copied array reads it as undefined.
                .reduce((sum, time) => sum + (time ?? 0), 0);
            // For the outermost note (when nesting), calculate the time for the next note
            if (duration > 0) {
                tur.singer.previousTurtleTime = tur.singer.turtleTime;
                if (tur.singer.inNoteBlock.length === 1) {
                    tur.singer.turtleTime += bpmFactor / duration;
                    if (!tur.singer.suppressOutput) {
                        const actualWait = Math.max(bpmFactor / duration - turtleLag, 0);
                        tur.singer.activeNoteEndAt = Date.now() + actualWait * 1000;
                        if (typeof Singer.MeterActions?.syncBeatInterval === "function") {
                            Singer.MeterActions.syncBeatInterval(turtle);
                        }
                        tur.doWait(actualWait);
                    }
                } else {
                    // Notes within Notes need to be played in the "future".
                    noteInNote = true;
                    future += nestedStart;
                }
            }
            if (depth > 0) {
                // The first note of a Tie adds nothing here: its time is in the second one.
                // Seconds, at the tempo the note played at: a tempo change inside a Note
                // doesn't change how long the notes before it lasted.
                nestedNoteTime.length = depth + 1;
                nestedNoteTime[depth] =
                    (nestedNoteTime[depth] ?? 0) + (duration > 0 ? bpmFactor / duration : 0);
            } else {
                // The outermost note in this group has finished, whatever its own duration.
                tur.singer.nestedNoteTime = [];
                tur.singer.noteGroupTiming = null;
            }
            let forceSilence = false;
            if (tur.singer.skipFactor > 1) {
                if (tur.singer.skipIndex % tur.singer.skipFactor > 0) {
                    forceSilence = true;
                }
                tur.singer.skipIndex += 1;
            }

            const chordNotes = [];
            const chordDrums = [];
            let insertedTie = false;
            const __playnote = () => {
                const thisBlk = last(tur.singer.inNoteBlock);
                // Rest?
                if (tur.singer.notePitches[thisBlk] === undefined) return;

                // If there are multiple notes, remove the rests.
                if (tur.singer.notePitches[thisBlk].length > 1) {
                    let restIdx;
                    while ((restIdx = tur.singer.notePitches[thisBlk].indexOf("rest")) !== -1) {
                        tur.singer.notePitches[thisBlk].splice(restIdx, 1);
                        tur.singer.noteOctaves[thisBlk]?.splice(restIdx, 1);
                        tur.singer.noteCents[thisBlk]?.splice(restIdx, 1);
                        tur.singer.noteHertz[thisBlk]?.splice(restIdx, 1);
                    }
                }

                // If there is no note, add a rest.
                if (tur.singer.notePitches[thisBlk].length === 0) {
                    tur.singer.notePitches[thisBlk].push("rest");
                    tur.singer.noteOctaves[thisBlk]?.push(4);
                    tur.singer.noteCents[thisBlk]?.push(0);
                    tur.singer.noteHertz[thisBlk]?.push(0);
                }

                // Stop playing notes if the stop button is pressed.
                if (activity.logo.stopTurtle) return;

                if (tur.singer.inNoteBlock.length === tur.singer.whichNoteToCount) {
                    const [notesPlayed, notesPlayedErr] = rationalSum(tur.singer.notesPlayed, [
                        1,
                        countedNoteValue
                    ]);
                    if (notesPlayedErr) {
                        activity.errorMsg(notesPlayedErr);
                    } else {
                        tur.singer.notesPlayed = notesPlayed;
                    }
                    tur.singer.tallyNotes++;
                }

                const notes = [];
                const drums = [];
                // For case when note block is inside a settimbre block, which in turn is inside a setdrum block
                let hasSetTimbreInSetDrum = false;
                // This case is only applicable if the note block is at all inside a setdrum block
                if (tur.singer.drumStyle.length > 0 && blk in activity.blocks.blockList) {
                    // Start from the note block's parent
                    let parentId = activity.blocks.blockList[blk].connections
                        ? activity.blocks.blockList[blk].connections[0]
                        : null;
                    const visited = new Set();
                    // Keep looking for all parents up in order
                    while (parentId !== null && parentId !== undefined && !visited.has(parentId)) {
                        visited.add(parentId);
                        const parentBlock = activity.blocks.blockList[parentId];
                        if (!parentBlock) {
                            break;
                        }
                        if (parentBlock.name === "settimbre") {
                            hasSetTimbreInSetDrum = true;
                            break;
                        }
                        if (parentBlock.name === "setdrum") {
                            break;
                        }
                        parentId = parentBlock.connections ? parentBlock.connections[0] : null;
                    }
                }

                tur.singer.noteBeat[blk] = noteBeatValue;

                // Do not process a note if its duration is equal
                // to infinity or NaN.
                if (!isFinite(duration)) return;

                // Use the beatValue of the first note in the group
                // since there can only be one.
                const portamento = tur.singer.glide.length > 0 ? last(tur.singer.glide) : 0;

                let beatValue = bpmFactor / noteBeatValue;
                if (tur.singer.staccato.length > 0) {
                    const staccatoBeatValue = last(tur.singer.staccato);
                    if (staccatoBeatValue < 0) {
                        // slur
                        beatValue = bpmFactor * (1 / noteBeatValue - 1 / staccatoBeatValue);
                    } else if (staccatoBeatValue > noteBeatValue) {
                        // staccato
                        beatValue = articulationBpmFactor / staccatoBeatValue;
                    } else {
                        beatValue = bpmFactor / noteBeatValue;
                    }
                }

                let pitchStatusBeatValue = beatValue;

                if (effects.doVibrato) {
                    vibratoValue = effects.vibratoRate
                        ? beatValue * (duration / effects.vibratoRate)
                        : 0;
                }

                // Check to see if we need any courtesy accidentals: e.g., are there any
                // combinations of natural and sharp or natural and flat notes?
                const courtesy = [];
                for (let i = 0; i < tur.singer.notePitches[thisBlk].length; i++) {
                    const n = tur.singer.notePitches[thisBlk][i];
                    let thisCourtesy = false;
                    if (n.length === 1) {
                        for (let j = 0; j < tur.singer.notePitches[thisBlk].length; j++) {
                            if (
                                i === j ||
                                tur.singer.noteOctaves[thisBlk][i] !==
                                    tur.singer.noteOctaves[thisBlk][j]
                            ) {
                                continue;
                            }

                            if (
                                n + "♯" === tur.singer.notePitches[thisBlk][j] ||
                                n + "♭" === tur.singer.notePitches[thisBlk][j]
                            ) {
                                thisCourtesy = true;
                            }
                        }
                    }

                    courtesy.push(thisCourtesy);
                }

                // A note silenced by Skip notes plays no drums, so the exports get none.
                const notationDrums = forceSilence ? [] : tur.singer.noteDrums[thisBlk];

                // Process pitches
                let noteObj, note;
                if (tur.singer.notePitches[thisBlk].length > 0) {
                    for (let i = 0; i < tur.singer.notePitches[thisBlk].length; i++) {
                        if (tur.singer.notePitches[thisBlk][i] === "rest" || forceSilence) {
                            note = "R";
                            tur.singer.previousNotePlayed = tur.singer.lastNotePlayed;
                        } else {
                            noteObj = getNote(
                                tur.singer.notePitches[thisBlk][i],
                                tur.singer.noteOctaves[thisBlk][i],
                                0,
                                tur.singer.keySignature,
                                tur.singer.movable,
                                null,
                                activity.errorMsg,
                                activity.logo.synth.inTemperament
                            );
                            // A note with a frequency already set (a ratio, a Hertz pitch or
                            // cents) plays at it; otherwise convert a note with cents.
                            if (tur.singer.noteHertz[thisBlk][i]) {
                                note = tur.singer.noteHertz[thisBlk][i];
                            } else if (tur.singer.noteCents[thisBlk][i] !== 0) {
                                note = Math.floor(
                                    getCachedPitchToFrequency(
                                        noteObj[0],
                                        noteObj[1],
                                        tur.singer.noteCents[thisBlk][i],
                                        tur.singer.keySignature,
                                        activity.logo.synth
                                    )
                                );
                            } else {
                                note = noteObj[0] + noteObj[1];
                            }
                        }

                        const notationNote =
                            writingNotation(activity.logo) &&
                            note !== "R" &&
                            tur.singer.noteCents[thisBlk][i] === 0
                                ? tur.singer.notePitches[thisBlk][i] +
                                  tur.singer.noteOctaves[thisBlk][i]
                                : note;

                        if (note !== "R") {
                            // Apply harmonic here instead of in synth.
                            const p = partials.indexOf(1);
                            if (p > 0) {
                                // A ratio, cents or a Hertz pitch already made the note a frequency.
                                let frequency = note;
                                if (typeof note !== "number") {
                                    const parsed = parseNoteString(note);
                                    frequency = getCachedPitchToFrequency(
                                        parsed[0],
                                        parsed[1],
                                        0,
                                        tur.singer.keySignature,
                                        activity.logo.synth
                                    );
                                }
                                note = frequency * (p + 1);
                            }

                            notes.push(note);
                        }

                        // Map Pitch to Drum plays this pitch as its drum, as in the triggers
                        // below, so the exports get that drum and not the pitch.
                        const pitchDrum =
                            typeof note === "string" &&
                            tur.singer.drumStyle.length === 0 &&
                            tur.singer.oscList[thisBlk].length === 0
                                ? tur.singer.pitchDrumTable[normalizeNoteAccidentals(note)]
                                : undefined;

                        if (duration > 0) {
                            if (carry > 0) {
                                if (i === 0 && tur.singer.justCounting.length === 0) {
                                    activity.logo.notation.notationInsertTie(turtle);
                                    insertedTie = true;
                                }
                            }

                            if (tur.singer.justCounting.length === 0) {
                                if (pitchDrum !== undefined) {
                                    for (const drum of [
                                        pitchDrum,
                                        ...tur.singer.noteDrums[thisBlk]
                                    ]) {
                                        if (!chordDrums.includes(drum)) {
                                            chordDrums.push(drum);
                                        }
                                    }
                                } else if (notationDrums.length > 0) {
                                    if (!chordNotes.includes(notationNote)) {
                                        chordNotes.push(notationNote);
                                    }

                                    for (const drum of notationDrums) {
                                        if (!chordDrums.includes(drum)) {
                                            chordDrums.push(drum);
                                        }
                                    }
                                } else {
                                    // A frequency (cents or hertz) or a rest has no accidental to restate.
                                    if (
                                        courtesy[i] &&
                                        typeof notationNote !== "number" &&
                                        notationNote !== "R"
                                    ) {
                                        if (!chordNotes.includes(notationNote + "♮")) {
                                            chordNotes.push(notationNote + "♮");
                                        }
                                    } else {
                                        if (!chordNotes.includes(notationNote)) {
                                            chordNotes.push(notationNote);
                                        }
                                    }
                                }
                            }
                        } else if (tur.singer.tieCarryOver > 0) {
                            if (tur.singer.justCounting.length === 0) {
                                if (pitchDrum !== undefined) {
                                    if (!chordDrums.includes(pitchDrum)) {
                                        chordDrums.push(pitchDrum);
                                    }
                                } else if (courtesy[i]) {
                                    if (!chordNotes.includes(notationNote)) {
                                        chordNotes.push(notationNote);
                                    }
                                } else {
                                    if (!chordNotes.includes(notationNote)) {
                                        chordNotes.push(notationNote);
                                    }
                                }
                            }
                        }

                        if (i === tur.singer.notePitches[thisBlk].length - 1) {
                            let d;
                            if (duration > 0) {
                                if (carry > 0) {
                                    if (Math.abs(duration - carry) < 1e-10) {
                                        d = 0;
                                    } else {
                                        d = 1 / (1 / duration - 1 / carry);
                                    }
                                } else {
                                    d = duration;
                                }
                            } else if (tur.singer.tieCarryOver > 0) {
                                d = continuedTieDuration || tur.singer.tieCarryOver;
                                if (continuedTieDuration && tur.singer.justCounting.length === 0) {
                                    activity.logo.notation.notationInsertTie(turtle);
                                }
                            }

                            // A note whose pitches all play as drums is written as a rest
                            // with those drums.
                            if (chordNotes.length === 0 && chordDrums.length > 0) {
                                chordNotes.push("R");
                            }

                            const exporting =
                                activity.logo.runningLilypond ||
                                activity.logo.runningMxml ||
                                activity.logo.runningAbc ||
                                activity.logo.runningMIDI;
                            if (typeof d === "number" && d > 0 && isFinite(d)) {
                                // Set Drum plays the note's pitches as its drum, unless an
                                // oscillator or a Set Instrument inside it plays them, so
                                // the exports get that drum and no pitches.
                                const playedBySetDrum =
                                    tur.singer.drumStyle.length > 0 &&
                                    !hasSetTimbreInSetDrum &&
                                    tur.singer.oscList[thisBlk].length === 0 &&
                                    chordNotes.some(
                                        note => typeof note === "number" || !note.includes("R")
                                    );
                                const playedDrums = playedBySetDrum
                                    ? [last(tur.singer.drumStyle)]
                                    : chordDrums;
                                if (exporting) {
                                    // The volume a synth plays at, which MIDI writes as the
                                    // note's velocity.
                                    const volumeOf = synth => {
                                        const volumes = tur.singer.synthVolume[synth];
                                        return Array.isArray(volumes) && volumes.length > 0
                                            ? last(volumes)
                                            : typeof DEFAULTVOLUME !== "undefined"
                                              ? DEFAULTVOLUME
                                              : 50;
                                    };
                                    // The synth the pitches play with, chosen as for playback
                                    // below: an oscillator, the instrument, the voice, or the
                                    // default.
                                    const pitchSynth =
                                        (tur.singer.oscList[thisBlk].length > 0 &&
                                            last(tur.singer.oscList[thisBlk])) ||
                                        last(tur.singer.instrumentNames) ||
                                        (tur.singer.voices.length > 0 && last(tur.singer.voices)) ||
                                        DEFAULTVOICE;
                                    // A Harmonic plays a multiple of the note's frequency, but a
                                    // Neighbor plays its notes as they are written.
                                    const harmonic = doNeighbor
                                        ? 1
                                        : Math.max(partials.indexOf(1), 0) + 1;
                                    const nearestMidiNote = frequency => {
                                        // The highest MIDI note is G9, at 12543.85 Hz.
                                        const [name, octave] = frequencyToPitch(
                                            Math.min(frequency * harmonic, 12543.85),
                                            "equal"
                                        );
                                        return name + octave;
                                    };
                                    // A note with cents or set in hertz is a frequency; MIDI
                                    // takes the nearest 12-EDO note name. Notes played outside
                                    // 12-EDO are also converted to their nearest 12-EDO note so
                                    // MIDI export accurately reflects the sounding pitch and
                                    // never fails on non-12-EDO accidental spellings (issue #10423).
                                    const toMidiNote = note => {
                                        if (typeof note !== "number") {
                                            if (
                                                note !== "R" &&
                                                activity.logo.synth &&
                                                (harmonic > 1 ||
                                                    (activity.logo.synth.inTemperament &&
                                                        activity.logo.synth.inTemperament !==
                                                            "equal"))
                                            ) {
                                                const cleanNote =
                                                    typeof note === "string"
                                                        ? note.replace(/[♮]/gu, "")
                                                        : note;
                                                const parsed = parseNoteString(cleanNote);
                                                if (parsed && parsed[0]) {
                                                    const freq = getCachedPitchToFrequency(
                                                        parsed[0],
                                                        parsed[1],
                                                        0,
                                                        tur.singer.keySignature,
                                                        activity.logo.synth
                                                    );
                                                    if (
                                                        typeof freq === "number" &&
                                                        isFinite(freq) &&
                                                        freq > 0
                                                    ) {
                                                        return nearestMidiNote(freq);
                                                    }
                                                }
                                            }
                                            return note;
                                        }
                                        return nearestMidiNote(note);
                                    };
                                    const writeMIDI = (pitches, drums, noteValue) =>
                                        activity.logo.notationMIDI(
                                            pitches,
                                            drums,
                                            noteValue,
                                            turtle,
                                            bpmValue || 90,
                                            last(tur.singer.instrumentNames),
                                            [
                                                tur.singer.beatsPerMeasure,
                                                tur.singer.noteValuePerBeat
                                            ],
                                            {
                                                note: volumeOf(pitchSynth),
                                                drums: Object.fromEntries(
                                                    drums.map(drum => [drum, volumeOf(drum)])
                                                )
                                            },
                                            tur.singer.keySignature
                                        );
                                    const midiNotes = playedBySetDrum
                                        ? ["R"]
                                        : chordNotes.map(toMidiNote);
                                    // A Neighbor plays the note, its neighbor, then the note
                                    // again, with the lengths the synth plays them for. Other
                                    // notes stay one note: a silent one (a rest, a skipped
                                    // note, an arpeggio rest); one without a neighbor for each
                                    // of its pitches, counted before equal pitches are merged
                                    // (an oscillator, an interval); one with drums, which play
                                    // for the whole note, and a MIDI note's drums last as long
                                    // as its pitches; and one whose length Swing changed, so
                                    // the three lengths no longer add up to it.
                                    if (
                                        doNeighbor &&
                                        !playedBySetDrum &&
                                        d === duration &&
                                        playedDrums.length === 0 &&
                                        midiNotes.some(note => note !== "R") &&
                                        tur.singer.notePitches[thisBlk].length ===
                                            neighborArgNote2.length &&
                                        Math.abs(
                                            2 / neighborNoteValue +
                                                1 / neighborLastNoteValue -
                                                1 / d
                                        ) < 1e-9
                                    ) {
                                        writeMIDI(midiNotes, playedDrums, neighborNoteValue);
                                        writeMIDI(
                                            [...new Set(neighborArgNote2.map(toMidiNote))],
                                            [],
                                            neighborNoteValue
                                        );
                                        writeMIDI(midiNotes, [], neighborLastNoteValue);
                                    } else {
                                        writeMIDI(midiNotes, playedDrums, d);
                                    }
                                }
                                if (exporting || tur.singer.recordingNotation) {
                                    const noteToStage = playedBySetDrum ? ["R"] : chordNotes;
                                    const notation = activity.logo.notation;
                                    const melodyStaging = notation?.notationStaging?.[turtle];
                                    const drumStaging = notation?.notationDrumStaging?.[turtle];
                                    const hasStaging =
                                        Array.isArray(melodyStaging) && Array.isArray(drumStaging);
                                    const isFirstTieNote =
                                        duration === 0 && tur.singer.tieCarryOver > 0;
                                    const isSecondTieNote = duration > 0 && carry > 0;
                                    const isRestNote = !noteToStage.some(note => note !== "R");
                                    const pendingTie =
                                        isSecondTieNote && tur.singer.justCounting.length === 0
                                            ? tur.singer.tieNoteExtras[10]
                                            : null;

                                    if (isSecondTieNote) {
                                        tur.singer.tieNoteExtras[10] = null;
                                    }

                                    const combinedDrums = pendingTie
                                        ? [...new Set([...pendingTie.drums, ...playedDrums])]
                                        : playedDrums;
                                    const tieResult =
                                        hasStaging &&
                                        pendingTie &&
                                        typeof notation.applyTiedDrums === "function"
                                            ? notation.applyTiedDrums(
                                                  turtle,
                                                  pendingTie,
                                                  combinedDrums,
                                                  isRestNote,
                                                  insertedTie,
                                                  () =>
                                                      activity.logo.updateNotation(
                                                          noteToStage,
                                                          duration,
                                                          turtle,
                                                          -1,
                                                          combinedDrums
                                                      )
                                              )
                                            : "none";

                                    if (tieResult !== "collapsed") {
                                        const melodyStart = hasStaging ? melodyStaging.length : -1;
                                        const drumStart = hasStaging ? drumStaging.length : -1;
                                        activity.logo.updateNotation(
                                            noteToStage,
                                            d,
                                            turtle,
                                            -1,
                                            tieResult === "tied" ? combinedDrums : playedDrums
                                        );
                                        if (
                                            isFirstTieNote &&
                                            hasStaging &&
                                            !continuedTieDuration &&
                                            tur.singer.justCounting.length === 0 &&
                                            tur.singer.tieNoteExtras.length > 0
                                        ) {
                                            tur.singer.tieNoteExtras[10] = {
                                                melodyStart,
                                                melodyEnd: melodyStaging.length,
                                                drumStart,
                                                drumEnd: drumStaging.length,
                                                drums: [
                                                    ...new Set([
                                                        ...tur.singer.tieFirstDrums,
                                                        ...playedDrums
                                                    ])
                                                ],
                                                isRest: isRestNote
                                            };
                                        }
                                    }
                                }
                            }
                        }
                    }

                    if (!tur.singer.suppressOutput) {
                        tur.blink(duration, last(Singer.masterVolume));
                    }

                    if (notes.length > 0) {
                        const stopBtn = document.getElementById("stop");
                        if (stopBtn) {
                            if (stopBtn.style.display !== "inline-block") {
                                stopBtn.style.display = "inline-block";
                            }
                            if (stopBtn.style.color !== "#ea174c") {
                                stopBtn.style.color = "#ea174c";
                            }
                        }
                        const len = notes[0].length;
                        if (typeof notes[0] === "number") {
                            tur.singer.currentOctave = frequencyToPitch(notes[0])[1];
                        } else {
                            tur.singer.currentOctave = parseInt(notes[0].slice(len - 1), 10);
                        }
                        tur.singer.currentCalculatedOctave = tur.singer.currentOctave;

                        for (let i = 0; i < notes.length; i++) {
                            if (typeof notes[i] === "string") {
                                notes[i] = normalizeNoteAccidentals(notes[i]);
                            }
                        }

                        if (duration > 0) {
                            if (!forceSilence) {
                                // Parameters related to effects
                                const paramsEffects = {
                                    doVibrato: effects.doVibrato,
                                    doDistortion: effects.doDistortion,
                                    doTremolo: effects.doTremolo,
                                    doPhaser: effects.doPhaser,
                                    doChorus: effects.doChorus,
                                    doPartials: true,
                                    doPortamento: true,
                                    doNeighbor: doNeighbor,
                                    vibratoIntensity: effects.vibratoIntensity,
                                    vibratoFrequency: vibratoValue,
                                    distortionAmount: effects.distortionAmount,
                                    tremoloFrequency: effects.tremoloFrequency,
                                    tremoloDepth: effects.tremoloDepth,
                                    rate: effects.rate,
                                    octaves: effects.octaves,
                                    baseFrequency: effects.baseFrequency,
                                    chorusRate: effects.chorusRate,
                                    delayTime: effects.delayTime,
                                    chorusDepth: effects.chorusDepth,
                                    partials: partials,
                                    portamento: portamento,
                                    neighborArgNote1: neighborArgNote1,
                                    neighborArgNote2: neighborArgNote2,
                                    neighborArgBeat: neighborArgBeat,
                                    neighborArgCurrentBeat: neighborArgCurrentBeat
                                };

                                if (tur.singer.oscList[thisBlk].length > 0) {
                                    if (notes.length > 1) {
                                        activity.errorMsg(
                                            `${last(tur.singer.oscList[thisBlk])}: ${_(
                                                "synth cannot play chords."
                                            )}`,
                                            blk
                                        );
                                    }

                                    if (!tur.singer.suppressOutput && !tur.muted) {
                                        activity.logo.synth.trigger(
                                            turtle,
                                            notes,
                                            beatValue,
                                            last(tur.singer.oscList[thisBlk]),
                                            paramsEffects,
                                            null,
                                            false,
                                            future,
                                            tur.singer.panner
                                        );
                                    }
                                } else if (
                                    // Don't play drum if settimbre encountered
                                    tur.singer.drumStyle.length > 0 &&
                                    !hasSetTimbreInSetDrum
                                ) {
                                    if (!tur.singer.suppressOutput && !tur.muted) {
                                        activity.logo.synth.trigger(
                                            turtle,
                                            notes,
                                            beatValue,
                                            last(tur.singer.drumStyle),
                                            null,
                                            null,
                                            false,
                                            future,
                                            tur.singer.panner
                                        );
                                    }
                                } else {
                                    let glideOverrideUpdated = false;
                                    for (let d = 0; d < notes.length; d++) {
                                        if (
                                            notes[d] in tur.singer.pitchDrumTable &&
                                            // Don't play drum if settimbre encountered
                                            !hasSetTimbreInSetDrum
                                        ) {
                                            if (!tur.singer.suppressOutput && !tur.muted) {
                                                activity.logo.synth.trigger(
                                                    turtle,
                                                    notes[d],
                                                    beatValue,
                                                    tur.singer.pitchDrumTable[notes[d]],
                                                    null,
                                                    null,
                                                    false,
                                                    future,
                                                    tur.singer.panner
                                                );
                                            }
                                        } else if (last(tur.singer.instrumentNames)) {
                                            // A muted mouse still moves through a glide, so
                                            // its glide state is right if it is unmuted.
                                            if (!tur.singer.suppressOutput) {
                                                // If we are in a glide, use setNote after the first note
                                                if (tur.singer.glide.length > 0) {
                                                    if (tur.singer.glideOverride === 0) {
                                                        if (!tur.muted) {
                                                            activity.logo.synth.trigger(
                                                                turtle,
                                                                notes[d],
                                                                beatValue,
                                                                last(tur.singer.instrumentNames),
                                                                paramsEffects,
                                                                filters,
                                                                true,
                                                                future,
                                                                tur.singer.panner
                                                            );
                                                        }
                                                    } else {
                                                        // trigger first note for entire duration of the glissando
                                                        const beatValueOverride =
                                                            bpmFactor * tur.singer.glideOverride;
                                                        pitchStatusBeatValue = beatValueOverride;
                                                        if (!tur.muted) {
                                                            activity.logo.synth.trigger(
                                                                turtle,
                                                                notes[d],
                                                                beatValueOverride,
                                                                last(tur.singer.instrumentNames),
                                                                paramsEffects,
                                                                filters,
                                                                false,
                                                                future,
                                                                tur.singer.panner
                                                            );
                                                            tur.singer.glideOverride = 0;
                                                        } else if (!glideOverrideUpdated) {
                                                            const stepBeats =
                                                                noteBeatValue > 0
                                                                    ? 1 / noteBeatValue
                                                                    : 0;
                                                            const remaining =
                                                                tur.singer.glideOverride -
                                                                stepBeats;
                                                            tur.singer.glideOverride =
                                                                remaining > 1e-9 ? remaining : 0;
                                                            glideOverrideUpdated = true;
                                                        }
                                                    }
                                                } else if (!tur.muted) {
                                                    activity.logo.synth.trigger(
                                                        turtle,
                                                        notes[d],
                                                        beatValue,
                                                        last(tur.singer.instrumentNames),
                                                        paramsEffects,
                                                        filters,
                                                        false,
                                                        future,
                                                        tur.singer.panner
                                                    );
                                                }
                                            }
                                        } else if (
                                            tur.singer.voices.length > 0 &&
                                            last(tur.singer.voices)
                                        ) {
                                            if (!tur.singer.suppressOutput && !tur.muted) {
                                                activity.logo.synth.trigger(
                                                    turtle,
                                                    notes[d],
                                                    beatValue,
                                                    last(tur.singer.voices),
                                                    paramsEffects,
                                                    null,
                                                    false,
                                                    future,
                                                    tur.singer.panner
                                                );
                                            }
                                        } else {
                                            if (!tur.singer.suppressOutput && !tur.muted) {
                                                activity.logo.synth.trigger(
                                                    turtle,
                                                    notes[d],
                                                    beatValue,
                                                    DEFAULTVOICE,
                                                    paramsEffects,
                                                    null,
                                                    false,
                                                    future,
                                                    tur.singer.panner
                                                );
                                            }
                                        }
                                    }
                                }
                            }
                        }

                        tur.singer.previousNotePlayed = tur.singer.lastNotePlayed;
                        tur.singer.lastNotePlayed = [notes[0], noteBeatValue];
                        tur.singer.lastNoteTransposition = tur.singer.transposition;
                        tur.singer.lastNoteScalarTransposition = tur.singer.scalarTransposition;
                        tur.singer.noteStatus = [notes, noteBeatValue];
                        // Record what is heard as pitch, for the Status widget. A zero-length
                        // note (the first half of a tie) is not played, and counting passes
                        // and muted runs make no sound.
                        if (
                            duration > 0 &&
                            !tur.singer.justCounting.length &&
                            !tur.singer.suppressOutput
                        ) {
                            // Same choice as the triggers above: an oscillator plays pitches,
                            // otherwise Set Drum and the pitch-drum table play drum samples.
                            let pitchedNotes = notes;
                            if (
                                !(tur.singer.oscList[thisBlk].length > 0) &&
                                !hasSetTimbreInSetDrum
                            ) {
                                pitchedNotes =
                                    tur.singer.drumStyle.length > 0
                                        ? []
                                        : notes.filter(n => !(n in tur.singer.pitchDrumTable));
                            }

                            // Notes nested in a note share its start in turtle time and
                            // sound together with it, so keep them; a new start replaces all.
                            const start = tur.singer.previousTurtleTime;
                            const sounds = (tur.singer.pitchStatus || []).filter(
                                sound => sound.start === start
                            );
                            if (pitchedNotes.length > 0) {
                                // Wall-clock span of the sound (beatValue includes staccato
                                // and slur), so it stays right in slow and step mode as well.
                                const startsAt = Date.now() + future * 1000;
                                sounds.push({
                                    notes: pitchedNotes.slice(),
                                    start,
                                    startsAt,
                                    endsAt: startsAt + pitchStatusBeatValue * 1000
                                });
                            }
                            tur.singer.pitchStatus = sounds;
                        }
                        tur.singer.lastPitchPlayed = tur.singer.lastNotePlayed; // for a stand-alone pitch block
                    }
                }

                // Process drums
                if (tur.singer.noteDrums[thisBlk].length > 0) {
                    for (let i = 0; i < tur.singer.noteDrums[thisBlk].length; i++) {
                        drums.push(tur.singer.noteDrums[thisBlk][i]);
                    }

                    for (let i = 0; i < tur.singer.tieFirstDrums.length; i++) {
                        if (!drums.includes(tur.singer.tieFirstDrums[i])) {
                            drums.push(tur.singer.tieFirstDrums[i]);
                        }
                    }

                    // If it is > 0, we already counted this note (e.g. pitch & drum combination)
                    if (tur.singer.notePitches[thisBlk].length === 0) {
                        if (!tur.singer.suppressOutput) {
                            tur.blink(duration, last(Singer.masterVolume));
                        }
                    }

                    if ((tur.singer.tie && tur.singer.tieCarryOver > 0) || duration > 0) {
                        // If we are in a tie, play the drum as if it were tied
                        let newBeatValue;
                        if (tur.singer.tie && noteBeatValue === 0) {
                            newBeatValue = 0;
                        } else {
                            newBeatValue = beatValue;
                            if (tieDelay > 0) {
                                tur.singer.tieFirstDrums = [];
                            }
                        }

                        if (newBeatValue > 0) {
                            if (!forceSilence) {
                                for (let i = 0; i < drums.length; i++) {
                                    if (tur.singer.drumStyle.length > 0) {
                                        if (!tur.singer.suppressOutput && !tur.muted) {
                                            activity.logo.synth.trigger(
                                                turtle,
                                                ["C2"],
                                                newBeatValue,
                                                last(tur.singer.drumStyle),
                                                null,
                                                null,
                                                false,
                                                future,
                                                tur.singer.panner
                                            );
                                        }
                                    } else {
                                        if (!tur.singer.suppressOutput && !tur.muted) {
                                            activity.logo.synth.trigger(
                                                turtle,
                                                ["C2"],
                                                newBeatValue,
                                                drums[i],
                                                null,
                                                null,
                                                false,
                                                future,
                                                tur.singer.panner
                                            );
                                        }
                                    }
                                }
                            }
                        }
                        // If the drum is played by itself, we need to
                        // update the lastNotePlayed.
                        if (notes.length === 0) {
                            tur.singer.previousNotePlayed = tur.singer.lastNotePlayed;
                            tur.singer.lastNotePlayed = ["C2", noteBeatValue];
                            tur.singer.lastNoteTransposition = 0;
                            tur.singer.lastNoteScalarTransposition = 0;
                            tur.singer.noteStatus = [["C2"], noteBeatValue];
                            tur.singer.lastPitchPlayed = tur.singer.lastNotePlayed;
                        }
                    }
                }

                if (!tur.singer.suppressOutput) {
                    if (!forceSilence) {
                        activity.logo.synth.start();
                    }
                }

                // While we tie notes together, we don't want to tie
                // the corresponding graphics.
                if (tur.singer.tie && (tieDelay > 0 || noteBeatValue === 0)) {
                    activity.logo.dispatchTurtleSignals(
                        turtle,
                        tieOffset + segmentSeconds,
                        blk,
                        tieOffset
                    );
                } else {
                    activity.logo.dispatchTurtleSignals(turtle, beatValue, blk, 0);
                }

                // After the note plays, clear the embedded graphics and notes queue.
                tur.singer.embeddedGraphics[blk] = [];

                // Ensure note value block unhighlights after note plays (minimum duration so highlight is visible).
                // Cancel any previously pending unhighlight timer for this block to
                // prevent unbounded timer accumulation in tight infinite loops, which
                // would otherwise saturate the JS timer queue and stall the main thread.
                if (!tur.singer._unhighlightTimers) {
                    tur.singer._unhighlightTimers = {};
                }
                if (tur.singer._unhighlightTimers[blk]) {
                    activity.logo._timerManager.clearTimeout(tur.singer._unhighlightTimers[blk]);
                }
                const highlightDurationMs = Math.max(beatValue * 1000, MIN_HIGHLIGHT_DURATION_MS);
                tur.singer._unhighlightTimers[blk] = activity.logo._timerManager.setTimeout(() => {
                    try {
                        if (
                            !activity.logo.stopTurtle &&
                            activity.blocks.visible &&
                            blk in activity.blocks.blockList
                        ) {
                            activity.blocks.unhighlight(blk);
                            if (activity.stage) {
                                activity.stageDirty = true;
                            }
                        }
                    } finally {
                        if (tur.singer && tur.singer._unhighlightTimers) {
                            delete tur.singer._unhighlightTimers[blk];
                        }
                    }
                }, highlightDurationMs);
            };

            if (last(tur.singer.inNoteBlock) !== null || noteInNote) {
                __playnote();

                if (activity.logo.specialArgs.length > 0) {
                    const runAgainBlockParam = activity.logo.specialArgs.pop();
                    const _ar = runAgainBlockParam;
                    const blockN = _ar[3];

                    // Update args for pitch in hertz and current pitch and then redo the flow block they are attached to(print/storein etc).

                    const args = [];
                    for (let i = 1; i <= activity.blocks.blockList[blockN].protoblock.args; i++) {
                        if (activity.blocks.blockList[blockN].protoblock.dockTypes[i] === "in") {
                            if (activity.blocks.blockList[blockN].connections[i] !== null) {
                                args.push(activity.blocks.blockList[blockN].connections[i]);
                            }
                        } else {
                            args.push(
                                activity.logo.parseArg(
                                    activity.logo,
                                    _ar[2],
                                    activity.blocks.blockList[blockN].connections[i],
                                    blockN,
                                    _ar[4]
                                )
                            );
                        }
                    }
                    // args, logo, turtle, blk, receivedArg, null, isflow
                    if (typeof activity.blocks.blockList[blockN].protoblock.flow === "function") {
                        activity.blocks.blockList[blockN].protoblock.flow(
                            args,
                            _ar[1],
                            _ar[2],
                            _ar[3],
                            _ar[4],
                            _ar[5],
                            _ar[6]
                        );
                    }
                }
            }
        }

        tur.singer.pushedNote = false;

        if (callback !== null && callback !== undefined) {
            callback();
        }

        activity.stageDirty = true;
    }

    /**
     * Resolves audio effects (vibrato, distortion, tremolo, phaser, chorus)
     * by applying disabled defaults, selected instrument settings, and innermost
     * active effect block overrides.
     *
     * @param {Object} [turtleState] - Turtle or Singer state containing effect stacks
     * @param {Object} [instrumentSettings] - Effect settings for the active instrument
     * @returns {Object} Fresh resolved effect settings without modifying inputs
     */
    static resolveNoteEffects(turtleState, instrumentSettings) {
        return resolveNoteEffects(turtleState, instrumentSettings);
    }

    /**
     * Clears the pitch-to-frequency cache. Called when temperament changes
     * or between runs to prevent stale frequency values.
     */
    static clearPitchToFrequencyCache() {
        pitchToFrequencyCache.clear();
    }
}

// Exposed for tests that need to exercise the real cache alongside
// clearPitchToFrequencyCache(), rather than mocking the class methods.
Singer.getCachedPitchToFrequency = getCachedPitchToFrequency;
Singer.resolveNoteEffects = resolveNoteEffects;

// Maintain CommonJS compatibility for tests
if (typeof module !== "undefined" && module.exports) {
    module.exports = Singer;
}

// Implement additive AMD define
if (typeof define === "function" && define.amd) {
    define(["activity/logoconstants"], function () {
        return Singer;
    });
}

// Preserve existing global exposure exactly as before
if (typeof window !== "undefined") {
    window.Singer = Singer;
}
