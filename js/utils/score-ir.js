// Copyright (c) 2026 Sugar Labs / Music Blocks contributors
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

   NOTATIONNOTE, NOTATIONDURATION, NOTATIONDOTCOUNT, NOTATIONTUPLETVALUE,
   NOTATIONROUNDDOWN, NOTATIONINSIDECHORD, NOTATIONSTACCATO
 */

/*
   exported

   ScoreIR
 */

/**
 * Unified Symbolic Music Intermediate Representation (Score IR) — Stage 1.
 *
 * Normalizes Music Blocks' per-turtle `notationStaging` arrays into an
 * immutable, rational-timed score model (`tracks -> events`) that downstream
 * exporters (ABC, LilyPond, MusicXML, MIDI) can consume without duplicating
 * staging state machines or losing microtonal / tuplet fidelity.
 */
const ScoreIR = (() => {
    const SCORE_IR_VERSION = 1;

    // Fallback indices match js/logoconstants.js when globals are not loaded.
    const IDX_NOTE = typeof NOTATIONNOTE !== "undefined" ? NOTATIONNOTE : 0;
    const IDX_DURATION = typeof NOTATIONDURATION !== "undefined" ? NOTATIONDURATION : 1;
    const IDX_DOTS = typeof NOTATIONDOTCOUNT !== "undefined" ? NOTATIONDOTCOUNT : 2;
    const IDX_TUPLET = typeof NOTATIONTUPLETVALUE !== "undefined" ? NOTATIONTUPLETVALUE : 3;
    const IDX_ROUNDDOWN = typeof NOTATIONROUNDDOWN !== "undefined" ? NOTATIONROUNDDOWN : 4;
    const IDX_CHORD = typeof NOTATIONINSIDECHORD !== "undefined" ? NOTATIONINSIDECHORD : 5;
    const IDX_STACCATO = typeof NOTATIONSTACCATO !== "undefined" ? NOTATIONSTACCATO : 6;

    const VOICE_MARKERS = {
        "one voice": 0,
        "voice one": 1,
        "voice two": 2,
        "voice three": 3,
        "voice four": 4
    };

    const PITCH_PATTERN = /^([A-Ga-g])([♯♭𝄪𝄫#b♮]*)(-?\d+)([♯♭𝄪𝄫#b♮]*)$/u;

    /**
     * Computes greatest common divisor of two non-negative integers.
     *
     * @param {number} a
     * @param {number} b
     * @returns {number}
     */
    const gcd = (a, b) => {
        let x = Math.abs(a);
        let y = Math.abs(b);
        while (y !== 0) {
            const t = x % y;
            x = y;
            y = t;
        }
        return x === 0 ? 1 : x;
    };

    /**
     * Creates a reduced rational `{ num, den }` with positive denominator.
     * Returns `null` for non-finite inputs or zero denominator.
     *
     * @param {number} num
     * @param {number} [den=1]
     * @returns {{num: number, den: number}|null}
     */
    const createFraction = (num, den = 1) => {
        if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) {
            return null;
        }
        if (num === 0) {
            return { num: 0, den: 1 };
        }
        // Scale fractional inputs (e.g. 0.5) to exact integers when representable.
        let n = num;
        let d = den;
        let guard = 0;
        while ((!Number.isInteger(n) || !Number.isInteger(d)) && guard < 12) {
            n *= 10;
            d *= 10;
            guard++;
        }
        if (!Number.isInteger(n) || !Number.isInteger(d)) {
            n = Math.round(n);
            d = Math.round(d);
            if (d === 0) {
                return null;
            }
        }
        if (d < 0) {
            n = -n;
            d = -d;
        }
        const divisor = gcd(n, d);
        return { num: n / divisor, den: d / divisor };
    };

    /**
     * Adds two rational fractions.
     *
     * @param {{num: number, den: number}} a
     * @param {{num: number, den: number}} b
     * @returns {{num: number, den: number}|null}
     */
    const addFractions = (a, b) => {
        if (!a || !b) {
            return null;
        }
        return createFraction(a.num * b.den + b.num * a.den, a.den * b.den);
    };

    /**
     * Multiplies two rational fractions.
     *
     * @param {{num: number, den: number}} a
     * @param {{num: number, den: number}} b
     * @returns {{num: number, den: number}|null}
     */
    const multiplyFractions = (a, b) => {
        if (!a || !b) {
            return null;
        }
        return createFraction(a.num * b.num, a.den * b.den);
    };

    /**
     * Converts a rational fraction to a JS number.
     *
     * @param {{num: number, den: number}|null} f
     * @returns {number}
     */
    const fractionToNumber = f => {
        if (!f || !Number.isFinite(f.num) || !Number.isFinite(f.den) || f.den === 0) {
            return NaN;
        }
        return f.num / f.den;
    };

    /**
     * Computes power-of-two tuplet base count (e.g. 3 -> 2, 5 -> 4, 7 -> 4).
     *
     * @param {number} inTuplet
     * @returns {number}
     */
    const defaultTupletBase = inTuplet => {
        if (!Number.isFinite(inTuplet) || inTuplet <= 1) {
            return 1;
        }
        return Math.pow(2, Math.floor(Math.log2(inTuplet)));
    };

    /**
     * Parses a Music Blocks duration denominator (or LilyPond duration string)
     * and dot count into an exact rational duration in whole-note units.
     *
     * @param {number|string} durationToken
     * @param {number} [dotCount=0]
     * @returns {{num: number, den: number}|null}
     */
    const parseDurationToWholeNotes = (durationToken, dotCount = 0) => {
        let base = null;
        let dots = Number.isInteger(dotCount) && dotCount > 0 ? dotCount : 0;

        if (typeof durationToken === "number") {
            if (!Number.isFinite(durationToken) || durationToken <= 0) {
                return null;
            }
            base = createFraction(1, durationToken);
        } else if (typeof durationToken === "string") {
            const trimmed = durationToken.trim();
            const dotMatch = /^(\d+)(\.*)$/.exec(trimmed);
            if (dotMatch) {
                const den = Number(dotMatch[1]);
                if (den > 0) {
                    base = createFraction(1, den);
                    dots = Math.max(dots, dotMatch[2].length);
                }
            } else {
                const fracMatch = /^(\d+)\s*\/\s*(\d+)$/.exec(trimmed);
                if (fracMatch) {
                    const num = Number(fracMatch[1]);
                    const den = Number(fracMatch[2]);
                    if (num > 0 && den > 0) {
                        base = createFraction(num, den);
                    }
                }
            }
        }

        if (!base) {
            return null;
        }
        if (dots === 0) {
            return base;
        }
        const dotScaleDen = Math.pow(2, dots);
        const dotScaleNum = dotScaleDen * 2 - 1;
        return multiplyFractions(base, createFraction(dotScaleNum, dotScaleDen));
    };

    /**
     * Parses a single staged pitch token into a normalized ScoreIR pitch object.
     * Preserves microtonal frequency and cents without 12-EDO quantization.
     *
     * @param {string|number|object} token
     * @returns {object}
     */
    const parseStagedPitch = token => {
        if (typeof token === "number") {
            if (!Number.isFinite(token) || token <= 0) {
                return { kind: "rest", raw: token };
            }
            return { kind: "frequency", raw: token, frequencyHz: token, cents: 0 };
        }

        if (token && typeof token === "object") {
            const freq = Number(token.frequencyHz ?? token.hertz ?? token.hz);
            const cents = Number.isFinite(Number(token.cents)) ? Number(token.cents) : 0;
            if (Number.isFinite(freq) && freq > 0) {
                return { kind: "frequency", raw: token, frequencyHz: freq, cents };
            }
        }

        const str = String(token ?? "").trim();
        if (str === "" || str === "R" || str === "rest") {
            return { kind: "rest", raw: token };
        }

        const match = PITCH_PATTERN.exec(str);
        if (match) {
            const letter = match[1].toUpperCase();
            const preAccidental = match[2] || "";
            const octave = Number(match[3]);
            const postAccidental = match[4] || "";
            const courtesyNatural = postAccidental.includes("♮");
            return {
                kind: "pitch",
                raw: token,
                letter,
                accidental: preAccidental,
                octave,
                courtesyNatural,
                cents: 0
            };
        }

        return { kind: "symbol", raw: str, symbol: str };
    };

    /**
     * Computes exact sounding duration and tuplet metadata for a staged note tuple.
     *
     * @param {Array} entry
     * @returns {{durationBeats: {num: number, den: number}|null, tuplet: object|null}}
     */
    const extractNoteTiming = entry => {
        const dotCount = Number(entry[IDX_DOTS]) || 0;
        const rawTuplet = entry[IDX_TUPLET];
        const roundDown = entry[IDX_ROUNDDOWN];

        if (Array.isArray(rawTuplet) && rawTuplet.length >= 1) {
            const inTuplet = Number(rawTuplet[0]);
            const totalTuplet = Number(rawTuplet[1]);
            const baseCount =
                Number.isFinite(totalTuplet) && totalTuplet > 0
                    ? totalTuplet
                    : defaultTupletBase(inTuplet);

            const writtenToken =
                roundDown !== null && roundDown !== undefined ? roundDown : entry[IDX_DURATION];
            const writtenDuration = parseDurationToWholeNotes(writtenToken, dotCount);
            const scale =
                Number.isFinite(inTuplet) && inTuplet > 0
                    ? createFraction(baseCount, inTuplet)
                    : createFraction(1, 1);

            const durationBeats =
                writtenDuration && scale ? multiplyFractions(writtenDuration, scale) : null;

            return {
                durationBeats,
                tuplet: {
                    inTuplet: Number.isFinite(inTuplet) ? inTuplet : 1,
                    baseCount,
                    writtenValue: writtenToken,
                    dotCount
                }
            };
        }

        return {
            durationBeats: parseDurationToWholeNotes(entry[IDX_DURATION], dotCount),
            tuplet: null
        };
    };

    /**
     * Normalizes a single turtle's `notationStaging` array into ScoreIR events.
     *
     * @param {string} turtleId
     * @param {Array} staging
     * @returns {{id: string, events: Array, warnings: Array}}
     */
    const buildTrack = (turtleId, staging) => {
        const events = [];
        const warnings = [];
        if (!Array.isArray(staging)) {
            warnings.push({ code: "INVALID_STAGING", message: "Staging entry is not an array." });
            return { id: String(turtleId), events, warnings };
        }

        let activeVoice = 0;
        const voiceBeat = { 0: createFraction(0, 1) };
        let openSlurs = 0;

        const currentBeat = () => {
            if (!voiceBeat[activeVoice]) {
                voiceBeat[activeVoice] = createFraction(0, 1);
            }
            return voiceBeat[activeVoice];
        };

        let i = 0;
        while (i < staging.length) {
            const item = staging[i];

            if (typeof item === "string") {
                if (item in VOICE_MARKERS) {
                    activeVoice = VOICE_MARKERS[item];
                    events.push({
                        type: "voice",
                        voice: activeVoice,
                        startBeat: currentBeat()
                    });
                    i += 1;
                    continue;
                }

                switch (item) {
                    case "meter": {
                        const numerator = Number(staging[i + 1]);
                        const denominator = Number(staging[i + 2]);
                        if (
                            Number.isFinite(numerator) &&
                            numerator > 0 &&
                            Number.isFinite(denominator) &&
                            denominator > 0
                        ) {
                            events.push({
                                type: "meter",
                                voice: activeVoice,
                                startBeat: currentBeat(),
                                numerator,
                                denominator
                            });
                        } else {
                            warnings.push({
                                code: "INVALID_METER",
                                index: i,
                                message: "Ignored malformed meter marker."
                            });
                        }
                        i += 3;
                        break;
                    }
                    case "tempo": {
                        const bpm = Number(staging[i + 1]);
                        const beatUnit = staging[i + 2];
                        if (Number.isFinite(bpm) && bpm > 0) {
                            events.push({
                                type: "tempo",
                                voice: activeVoice,
                                startBeat: currentBeat(),
                                bpm,
                                beatUnit: beatUnit !== undefined ? String(beatUnit) : "4"
                            });
                        } else {
                            warnings.push({
                                code: "INVALID_TEMPO",
                                index: i,
                                message: "Ignored malformed tempo marker."
                            });
                        }
                        i += 3;
                        break;
                    }
                    case "key": {
                        const tonic = staging[i + 1] !== undefined ? String(staging[i + 1]) : "C";
                        const mode =
                            staging[i + 2] !== undefined ? String(staging[i + 2]) : "major";
                        events.push({
                            type: "key",
                            voice: activeVoice,
                            startBeat: currentBeat(),
                            tonic,
                            mode
                        });
                        i += 3;
                        break;
                    }
                    case "pickup": {
                        const durationBeats = parseDurationToWholeNotes(staging[i + 1]);
                        if (durationBeats) {
                            events.push({
                                type: "pickup",
                                voice: activeVoice,
                                startBeat: currentBeat(),
                                durationBeats
                            });
                        } else {
                            warnings.push({
                                code: "INVALID_PICKUP",
                                index: i,
                                message: "Ignored malformed pickup marker."
                            });
                        }
                        i += 2;
                        break;
                    }
                    case "markup":
                    case "markdown": {
                        const text = staging[i + 1];
                        if (text !== undefined) {
                            events.push({
                                type: "annotation",
                                voice: activeVoice,
                                startBeat: currentBeat(),
                                placement: item === "markup" ? "above" : "below",
                                text: String(text)
                            });
                        }
                        i += 2;
                        break;
                    }
                    case "tie":
                        events.push({
                            type: "tie",
                            voice: activeVoice,
                            startBeat: currentBeat()
                        });
                        i += 1;
                        break;
                    case "begin slur":
                        openSlurs += 1;
                        events.push({
                            type: "slur",
                            action: "begin",
                            voice: activeVoice,
                            startBeat: currentBeat()
                        });
                        i += 1;
                        break;
                    case "end slur":
                        if (openSlurs > 0) {
                            openSlurs -= 1;
                            events.push({
                                type: "slur",
                                action: "end",
                                voice: activeVoice,
                                startBeat: currentBeat()
                            });
                        } else {
                            warnings.push({
                                code: "UNMATCHED_END_SLUR",
                                index: i,
                                message: "Ignored end slur with no matching begin slur."
                            });
                        }
                        i += 1;
                        break;
                    case "begin crescendo":
                    case "end crescendo":
                    case "begin decrescendo":
                    case "end decrescendo": {
                        const [action, kind] = item.split(" ");
                        events.push({
                            type: "dynamic",
                            kind,
                            action,
                            voice: activeVoice,
                            startBeat: currentBeat()
                        });
                        i += 1;
                        break;
                    }
                    case "begin repeat":
                    case "end repeat":
                        events.push({
                            type: "repeat",
                            action: item === "begin repeat" ? "begin" : "end",
                            voice: activeVoice,
                            startBeat: currentBeat()
                        });
                        i += 1;
                        break;
                    case "begin harmonics":
                    case "end harmonics":
                    case "harmonic":
                        events.push({
                            type: "harmonic",
                            action:
                                item === "begin harmonics"
                                    ? "begin"
                                    : item === "end harmonics"
                                      ? "end"
                                      : "single",
                            voice: activeVoice,
                            startBeat: currentBeat()
                        });
                        i += 1;
                        break;
                    case "swing":
                        events.push({
                            type: "swing",
                            voice: activeVoice,
                            startBeat: currentBeat()
                        });
                        i += 1;
                        break;
                    case "begin articulation":
                    case "end articulation":
                        events.push({
                            type: "articulation",
                            action: item === "begin articulation" ? "begin" : "end",
                            voice: activeVoice,
                            startBeat: currentBeat()
                        });
                        i += 1;
                        break;
                    default:
                        warnings.push({
                            code: "UNKNOWN_MARKER",
                            index: i,
                            marker: item,
                            message: `Unrecognized staging marker "${item}".`
                        });
                        i += 1;
                        break;
                }
                continue;
            }

            if (Array.isArray(item)) {
                const rawNote = item[IDX_NOTE];
                const rawList = Array.isArray(rawNote)
                    ? rawNote
                    : rawNote === undefined || rawNote === null || rawNote === ""
                      ? ["R"]
                      : [rawNote];
                const pitches = (rawList.length > 0 ? rawList : ["R"]).map(parseStagedPitch);
                const { durationBeats, tuplet } = extractNoteTiming(item);

                if (!durationBeats) {
                    warnings.push({
                        code: "INVALID_DURATION",
                        index: i,
                        message: "Skipped staged note with invalid duration."
                    });
                    i += 1;
                    continue;
                }

                const isRestOnly = pitches.every(p => p.kind === "rest");
                const startBeat = currentBeat();
                const chordId = item[IDX_CHORD] || 0;

                events.push({
                    type: isRestOnly ? "rest" : pitches.length > 1 ? "chord" : "note",
                    voice: activeVoice,
                    startBeat,
                    durationBeats,
                    pitches,
                    dotCount: Number(item[IDX_DOTS]) || 0,
                    staccato: Boolean(item[IDX_STACCATO]),
                    tuplet,
                    chordId
                });

                voiceBeat[activeVoice] = addFractions(startBeat, durationBeats);
                i += 1;
                continue;
            }

            warnings.push({
                code: "UNEXPECTED_ENTRY",
                index: i,
                message: "Ignored non-string, non-array staging entry."
            });
            i += 1;
        }

        if (openSlurs > 0) {
            warnings.push({
                code: "UNCLOSED_SLUR",
                count: openSlurs,
                message: "One or more begin slur markers were not closed."
            });
        }

        return { id: String(turtleId), events, warnings };
    };

    /**
     * Converts a `notationStaging` map (`{ [turtleId]: Array }`) into a canonical ScoreIR.
     *
     * @param {object} stagingByTurtle
     * @returns {{version: number, tracks: Array}}
     */
    const buildScoreIR = stagingByTurtle => {
        if (!stagingByTurtle || typeof stagingByTurtle !== "object") {
            return { version: SCORE_IR_VERSION, tracks: [] };
        }
        const tracks = Object.keys(stagingByTurtle).map(turtleId =>
            buildTrack(turtleId, stagingByTurtle[turtleId])
        );
        return { version: SCORE_IR_VERSION, tracks };
    };

    /**
     * Returns true if a ScoreIR track contains at least one note, chord, or rest event.
     *
     * @param {{events: Array}|null} track
     * @returns {boolean}
     */
    const hasMusicalEvents = track => {
        if (!track || !Array.isArray(track.events)) {
            return false;
        }
        return track.events.some(e => e.type === "note" || e.type === "chord" || e.type === "rest");
    };

    /**
     * Computes average pitched octave for a ScoreIR track (for clef selection).
     * Returns `null` when the track has no pitched events.
     *
     * @param {{events: Array}|null} track
     * @param {Function} [frequencyToPitchFn]
     * @returns {number|null}
     */
    const getTrackAverageOctave = (track, frequencyToPitchFn) => {
        if (!track || !Array.isArray(track.events)) {
            return null;
        }
        let octaveTotal = 0;
        let noteCount = 0;
        for (const event of track.events) {
            if (event.type !== "note" && event.type !== "chord") {
                continue;
            }
            for (const pitch of event.pitches) {
                if (pitch.kind === "rest") {
                    continue;
                }
                if (pitch.kind === "pitch" && Number.isFinite(pitch.octave)) {
                    octaveTotal += pitch.octave;
                    noteCount += 1;
                } else if (pitch.kind === "frequency" && typeof frequencyToPitchFn === "function") {
                    const converted = frequencyToPitchFn(pitch.frequencyHz);
                    const oct = Array.isArray(converted) ? Number(converted[1]) : NaN;
                    if (Number.isFinite(oct)) {
                        octaveTotal += oct;
                        noteCount += 1;
                    }
                } else if (pitch.kind === "symbol") {
                    octaveTotal += 4;
                    noteCount += 1;
                }
            }
        }
        if (noteCount === 0) {
            return null;
        }
        return Math.floor(0.5 + octaveTotal / noteCount);
    };

    return {
        SCORE_IR_VERSION,
        createFraction,
        addFractions,
        multiplyFractions,
        fractionToNumber,
        parseDurationToWholeNotes,
        parseStagedPitch,
        buildTrack,
        buildScoreIR,
        hasMusicalEvents,
        getTrackAverageOctave
    };
})();

if (typeof module !== "undefined" && module.exports) {
    module.exports = ScoreIR;
}

if (typeof window !== "undefined") {
    window.ScoreIR = ScoreIR;
}
