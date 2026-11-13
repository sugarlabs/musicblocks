// Copyright (c) 2023-24 Mubashirshariq
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

// Midi Importer

/* exported  transcribeMidi*/

// A MIDI file with no tempo event plays at 120 beats per minute, the MIDI default, which is
// also the tempo @tonejs/midi assumes when it times the file's notes.
const defaultTempo = 120;

// The volume (0 to 100) an instrument plays at until a block changes it, as in Music Blocks.
const defaultVolume = 50;

// The smallest change in volume that gets a set synth volume block, so a performance whose
// velocities vary a little from note to note does not get a block before every note.
const volumeStep = 10;

const shortestStandardDuration = 1 / 128;
const maxQuantizationError = 1 / 32;

// Note values an imported note can take, in whole notes. Plain values come first, so a length
// exactly between two values keeps the plain one. Dotted values stop at 3/32 and triplets at
// 1/12: shorter ones sit so close to the plain values that a note played slightly short would
// snap to the wrong one.
const standardDurations = [
    { value: "1/1", duration: 1 },
    { value: "1/2", duration: 0.5 },
    { value: "1/4", duration: 0.25 },
    { value: "1/8", duration: 0.125 },
    { value: "1/16", duration: 0.0625 },
    { value: "1/32", duration: 0.03125 },
    { value: "1/64", duration: 0.015625 },
    { value: "1/128", duration: shortestStandardDuration },
    // dotted
    { value: "3/2", duration: 1.5 },
    { value: "3/4", duration: 0.75 },
    { value: "3/8", duration: 0.375 },
    { value: "3/16", duration: 0.1875 },
    { value: "3/32", duration: 0.09375 },
    // triplets
    { value: "1/3", duration: 1 / 3 },
    { value: "1/6", duration: 1 / 6 },
    { value: "1/12", duration: 1 / 12 }
];

/**
 * Splits a MIDI note name into its pitch and octave, e.g. "C#4" into ["C#", 4]. The octave can
 * be negative: MIDI notes 0 to 11 are in octave -1.
 * @param {string} name
 * @returns {[string, number]}
 */
const splitNoteName = name => {
    if (typeof name !== "string" || name.length === 0) {
        return ["C", 4];
    }
    const match = /^(.*?)(-?\d+)$/.exec(name);
    if (match && match[1]) {
        return [match[1], parseInt(match[2], 10)];
    }
    return [name, 4];
};

const getClosestStandardNoteValue = duration => {
    let closest = standardDurations[0];
    let minDiff = Math.abs(duration - closest.duration);

    for (let i = 1; i < standardDurations.length; i++) {
        const diff = Math.abs(duration - standardDurations[i].duration);
        if (diff < minDiff) {
            closest = standardDurations[i];
            minDiff = diff;
        }
    }

    return closest.value.split("/").map(Number);
};

const gcd = (a, b) => (b ? gcd(b, a % b) : a);

// MeterActions.setBPM enforces a 30-1000 quarter-note BPM range at playback; keep MIDI
// tempo normalization within the same bounds so imported note lengths match playback speed.
const minMidiTempoBpm = 30;
const maxMidiTempoBpm = 1000;

const sanitizeBpm = (bpm, fallback = defaultTempo) =>
    typeof bpm === "number" && Number.isFinite(bpm) && bpm > 0
        ? Math.min(maxMidiTempoBpm, Math.max(minMidiTempoBpm, Math.round(bpm)))
        : fallback;

// A length no single value fits within a thirty-second note, such as a tied note or a rest of
// several bars, is written as the largest plain value that fits plus the value of the rest.
// So is one that such a tie fits clearly better than the nearest single value: a quarter tied
// to a sixteenth (5/16) is within a thirty-second of a half-note triplet (1/3), and was
// imported as one. The tie has to beat the single value by a 128th note, and its shorter part
// be at least a thirty-second, so a note played a little long or short keeps its value.
const getNoteValue = length => {
    if (!Number.isFinite(length) || length <= 0) {
        return [1, 128];
    }
    const error = ([n, d]) => Math.abs(n / d - length);
    const closest = getClosestStandardNoteValue(length);
    if (length <= shortestStandardDuration || error(closest) === 0) return closest;

    const plain = length >= 1 ? [Math.floor(length), 1] : [1, 2 ** Math.ceil(-Math.log2(length))];
    const rest = length - plain[0] / plain[1];
    const [n, d] = getNoteValue(rest);
    const numerator = plain[0] * d + n * plain[1];
    const denominator = plain[1] * d;
    const divisor = gcd(numerator, denominator);
    const tied = [numerator / divisor, denominator / divisor];
    const split = error(tied) < error(plain) ? tied : plain;
    if (error(closest) > 1 / 32) return split;
    return rest >= 1 / 32 && error(split) + 1 / 128 < error(closest) ? split : closest;
};

/**
 * Binary-searches sorted ascending segments for the last entry with `getter(item) <= target`.
 * @template T
 * @param {Array<T>} segments
 * @param {number} target
 * @param {function(T): number} getter
 * @returns {number}
 */
const findSegmentIndex = (segments, target, getter) => {
    let lo = 0;
    let hi = segments.length - 1;
    let ans = 0;
    while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (getter(segments[mid]) <= target) {
            ans = mid;
            lo = mid + 1;
        } else {
            hi = mid - 1;
        }
    }
    return ans;
};

// @tonejs/midi names a key signature by the major key with its sharps or flats, in this order
// from seven flats to seven sharps, whether the file marks it major or minor.
const midiKeyNames = [
    "Cb",
    "Gb",
    "Db",
    "Ab",
    "Eb",
    "Bb",
    "F",
    "C",
    "G",
    "D",
    "A",
    "E",
    "B",
    "F#",
    "C#"
];

// The tonic of each key signature, from seven flats to seven sharps.
const majorTonics = [
    "C♭",
    "G♭",
    "D♭",
    "A♭",
    "E♭",
    "B♭",
    "F",
    "C",
    "G",
    "D",
    "A",
    "E",
    "B",
    "F♯",
    "C♯"
];
const minorTonics = [
    "A♭",
    "E♭",
    "B♭",
    "F",
    "C",
    "G",
    "D",
    "A",
    "E",
    "B",
    "F♯",
    "C♯",
    "G♯",
    "D♯",
    "A♯"
];

// MIDI note names use sharps; in a key with flats the black keys are spelled as flats.
const flatSpellings = { "C#": "D♭", "D#": "E♭", "F#": "G♭", "G#": "A♭", "A#": "B♭" };

/**
 * A MIDI key signature as a Music Blocks key, or null for one @tonejs/midi could not name.
 * @param {{key: string, scale: string}} keySignature - from midi.header.keySignatures
 * @returns {{root: string, mode: string, flats: boolean}|null}
 */
const midiKeySignature = keySignature => {
    const index = midiKeyNames.indexOf(keySignature.key);
    if (index === -1) return null;
    const minor = keySignature.scale === "minor";
    return {
        root: (minor ? minorTonics : majorTonics)[index],
        mode: minor ? "minor" : "major",
        flats: index < 7
    };
};

// Tone's parsed controller-only tracks lose their original channel. Read CC64
// from the retained source bytes instead of trusting that defaulted channel.
const readSustainEvents = source => {
    const bytes = ArrayBuffer.isView(source)
        ? new Uint8Array(source.buffer, source.byteOffset, source.byteLength)
        : new Uint8Array(source);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const events = new Map();
    const format = view.getUint16(8);
    const trackPatterns = [];
    let offset = 8 + view.getUint32(4);
    const trackCount = view.getUint16(10);
    for (let track = 0; track < trackCount; track++) {
        if (offset + 8 > bytes.length) throw new Error("Truncated MIDI track");
        if (view.getUint32(offset) !== 0x4d54726b) throw new Error("Invalid MIDI track tag");
        const length = view.getUint32(offset + 4);
        let position = offset + 8;
        const end = position + length;
        if (end > bytes.length) throw new Error("Truncated MIDI track");
        offset = end;
        let ticks = 0;
        let runningStatus;
        const programs = new Uint8Array(16);
        const splits = new Set();
        let hasEvents = false;
        const read = () => {
            if (position >= end) throw new Error("Truncated MIDI event");
            return bytes[position++];
        };
        const variable = () => {
            let value = 0;
            for (let i = 0; i < 4; i++) {
                const byte = read();
                value = value * 128 + (byte & 127);
                if (!(byte & 128)) return value;
            }
            throw new Error("Invalid MIDI variable length");
        };
        while (position < end) {
            hasEvents = true;
            ticks += variable();
            let status = read();
            if (status < 128) {
                if (runningStatus === undefined) throw new Error("Missing MIDI running status");
                position--;
                status = runningStatus;
            }
            if (status === 255 || status === 240 || status === 247) {
                runningStatus = undefined;
                const metaType = status === 255 ? read() : null;
                const size = variable();
                if (position + size > end) throw new Error("Truncated MIDI event");
                // Tone's splitter also treats channel-prefix metadata as channel-bearing.
                if (format === 2 && metaType === 0x20 && size === 1) {
                    const channel = bytes[position];
                    splits.add(`${programs[channel]}:${channel}`);
                }
                position += size;
                continue;
            }
            if (status >= 240) throw new Error("Invalid MIDI channel event");
            runningStatus = status;
            const type = status & 240;
            const channel = status & 15;
            const first = read();
            if (type === 192) programs[channel] = first;
            // Tone splits a source track by program/channel, retaining first-seen order.
            if (format === 2) splits.add(`${programs[channel]}:${channel}`);
            if (type === 192 || type === 208) continue;
            const second = read();
            if (type === 176 && first === 64) {
                const pattern = format === 2 ? track : 0;
                if (!events.has(pattern)) events.set(pattern, new Map());
                const channels = events.get(pattern);
                if (!channels.has(channel)) channels.set(channel, []);
                channels.get(channel).push({ ticks, value: second / 127 });
            }
        }
        if (format === 2 && hasEvents) {
            for (let i = 0; i < Math.max(1, splits.size); i++) trackPatterns.push(track);
        }
    }
    return { events, format, trackPatterns };
};

class MidiTranscriber {
    constructor(midi, maxNoteBlocks, sustainSource) {
        this.midi = midi;
        this.maxNoteBlocks =
            typeof maxNoteBlocks === "string" ? Number(maxNoteBlocks) : maxNoteBlocks;
        this.drumMidi = typeof getReverseDrumMidi !== "undefined" ? getReverseDrumMidi() : {};
        this.isPercussion = [];
        this.jsONON = [];
        this.actionBlockCounter = 0;
        this.actionBlockNames = [];
        this.totalnoteblockCount = 0;
        this.noteblockCount = 0;
        this.shortestNoteDenominator = 0;
        this.offset = 100;
        this.stopProcessing = false;
        this.trackCount = 0;
        this.actionBlockPerTrack = [];
        this.instruments = [];
        this.trackNames = [];

        // Use tick-derived clock units when PPQ is valid, or microseconds otherwise.
        const ppq = this.midi.header.ppq;
        this.timeUnitsPerSecond = 1_000_000 * (Number.isInteger(ppq) && ppq > 0 ? ppq : 1);
        const rawTempos = Array.isArray(this.midi.header.tempos) ? this.midi.header.tempos : [];
        this.tempos = rawTempos
            .filter(t => t && Number.isFinite(t.ticks) && t.ticks >= 0)
            .slice()
            .sort((a, b) => a.ticks - b.ticks);
        // The project plays at the tempo in force when the file starts, which is 120 bpm until
        // the first tempo event; multiple events at tick 0 resolve to the last effective one.
        this.firstTempoIsDelayed = this.tempos.length > 0 && this.tempos[0].ticks > 0;
        let tickZeroBpm = defaultTempo;
        for (const tempo of this.tempos) {
            if (tempo.ticks > 0) break;
            tickZeroBpm = sanitizeBpm(tempo.bpm, tickZeroBpm);
        }
        this.currentMidiTempoBpm = this.firstTempoIsDelayed ? defaultTempo : tickZeroBpm;

        // Likewise the project starts in the meter in force when the file starts, which is 4/4
        // until the first time signature.
        this.currentMidiTimeSignature = [4, 4];

        // Cumulative tick-to-seconds timeline collapsed by distinct tick position for O(log T)
        // lookup in noteSeconds() and consistent segment generation in buildTempoSegments().
        this.tempoTimeline = this.buildTempoTimeline();

        // Tempo segments in seconds, each covering [start, next segment's start). Lets a note
        // be notated against the tempo actually in force when it plays, instead of always the
        // file's starting tempo; see tempoSegmentIndexAt().
        this.tempoSegments = this.buildTempoSegments();

        // Meter and key segments in the same form. The starting meter is written on each
        // track's start block, so only later meters need blocks in the note flow. The key is
        // null until the file's first key signature.
        this.meterSegments = this.buildMeterSegments();
        this.currentMidiTimeSignature = this.meterSegments[0].timeSignature;
        this.keySegments = this.buildKeySegments();
        this.prepareSustain(sustainSource);
    }

    // Use the same clock for signature events and note boundaries.
    tickSeconds(ticks) {
        return this.boundarySeconds(this.normSecondsAtTick(ticks));
    }

    validMeterEvents() {
        return (
            Array.isArray(this.midi.header.timeSignatures) ? this.midi.header.timeSignatures : []
        )
            .filter(
                signature =>
                    signature &&
                    Array.isArray(signature.timeSignature) &&
                    signature.timeSignature.length === 2 &&
                    signature.timeSignature.every(value => Number.isInteger(value) && value > 0) &&
                    Number.isFinite(signature.ticks) &&
                    signature.ticks >= 0
            )
            .sort((a, b) => a.ticks - b.ticks);
    }

    buildMeterSegments() {
        const segments = [{ start: 0, timeSignature: [4, 4] }];
        for (const { ticks, timeSignature } of this.validMeterEvents()) {
            const start = ticks === 0 ? 0 : this.tickSeconds(ticks);
            if (!Number.isFinite(start) || start < 0) continue;
            const segment = { start, timeSignature };
            if (segments[segments.length - 1].start === start)
                segments[segments.length - 1] = segment;
            else segments.push(segment);
        }
        return segments.filter(
            (segment, i) =>
                i === 0 ||
                segment.timeSignature.some((value, j) => value !== segments[i - 1].timeSignature[j])
        );
    }

    buildKeySegments() {
        const segments = [{ start: 0, key: null }];
        const keySignatures = [...(this.midi.header.keySignatures || [])].sort(
            (a, b) => a.ticks - b.ticks
        );
        for (const keySignature of keySignatures) {
            const key = midiKeySignature(keySignature);
            const previous = segments[segments.length - 1].key;
            if (
                key === null ||
                (previous && previous.root === key.root && previous.mode === key.mode)
            ) {
                continue;
            }
            const start = this.tickSeconds(keySignature.ticks);
            // A key signature at the start replaces the absence of one.
            if (start === 0) segments.pop();
            segments.push({ start, key });
        }
        return segments;
    }

    // Index into segments of the one in force at a given point in the file.
    segmentIndexAt(segments, seconds) {
        let idx = 0;
        for (let i = 0; i < segments.length; i++) {
            if (segments[i].start > seconds) break;
            idx = i;
        }
        return idx;
    }

    // Blocks for a tempo change: a setbpm3 block and its arguments, ending with a vspace.
    tempoBlocks(base, bpm, timeSignature = this.currentMidiTimeSignature) {
        return [
            [base, ["setbpm3"], 0, 0, [null, base + 1, base + 2, base + 5]],
            // A MIDI tempo counts quarter notes per minute, while this block counts beats of the
            // time signature's note value (see MeterActions.setBPM).
            [base + 1, ["number", { value: (bpm * timeSignature[1]) / 4 }], 0, 0, [base]],
            [base + 2, "divide", 0, 0, [base, base + 3, base + 4]],
            [base + 3, ["number", { value: 1 }], 0, 0, [base + 2]],
            [base + 4, ["number", { value: timeSignature[1] }], 0, 0, [base + 2]],
            [base + 5, "vspace", 0, 0, [base, null]]
        ];
    }

    // Blocks for a meter change: a meter block and its arguments, ending with a vspace.
    meterBlocks(base, [beats, noteValue]) {
        return [
            [base, "meter", 0, 0, [null, base + 1, base + 2, base + 5]],
            [base + 1, ["number", { value: beats }], 0, 0, [base]],
            [base + 2, "divide", 0, 0, [base, base + 3, base + 4]],
            [base + 3, ["number", { value: 1 }], 0, 0, [base + 2]],
            [base + 4, ["number", { value: noteValue }], 0, 0, [base + 2]],
            [base + 5, "vspace", 0, 0, [base, null]]
        ];
    }

    // Blocks for a key change: a setkey2 block and its arguments, ending with a vspace.
    keyBlocks(base, { root, mode }) {
        return [
            [base, "setkey2", 0, 0, [null, base + 1, base + 2, base + 3]],
            [base + 1, ["notename", { value: root }], 0, 0, [base]],
            [base + 2, ["modename", { value: mode }], 0, 0, [base]],
            [base + 3, "vspace", 0, 0, [base, null]]
        ];
    }

    // Blocks for a volume change: a setsynthvolume block and its arguments, ending with a vspace.
    volumeBlocks(base, target, volume) {
        return [
            [base, "setsynthvolume", 0, 0, [null, base + 1, base + 2, base + 3]],
            [base + 1, target, 0, 0, [base]],
            [base + 2, ["number", { value: volume }], 0, 0, [base]],
            [base + 3, "vspace", 0, 0, [base, null]]
        ];
    }

    // Normalize floating-point seconds without merging distinct MIDI ticks.
    boundarySeconds(seconds) {
        return Math.round(seconds * this.timeUnitsPerSecond) / this.timeUnitsPerSecond;
    }

    buildTempoTimeline() {
        const ppq = this.midi.header.ppq;
        const timeline = [
            {
                ticks: 0,
                rawBpm: defaultTempo,
                normBpm: defaultTempo,
                rawSeconds: 0,
                normSeconds: 0
            }
        ];
        if (this.tempos.length === 0 || !Number.isFinite(ppq) || ppq <= 0) {
            timeline[0].normBpm = this.currentMidiTempoBpm;
            return timeline;
        }

        let rawBpm = defaultTempo;
        let normBpm = defaultTempo;
        for (const tempo of this.tempos) {
            if (typeof tempo.bpm === "number" && Number.isFinite(tempo.bpm) && tempo.bpm > 0) {
                rawBpm = tempo.bpm;
            }
            normBpm = sanitizeBpm(tempo.bpm, normBpm);

            const last = timeline[timeline.length - 1];
            if (tempo.ticks === last.ticks) {
                // Equal-tick tempo events overwrite in order so the final event at that tick wins.
                last.rawBpm = rawBpm;
                last.normBpm = normBpm;
            } else {
                const deltaTicks = tempo.ticks - last.ticks;
                timeline.push({
                    ticks: tempo.ticks,
                    rawBpm,
                    normBpm,
                    rawSeconds: last.rawSeconds + (deltaTicks * 60) / ppq / last.rawBpm,
                    normSeconds: last.normSeconds + (deltaTicks * 60) / ppq / last.normBpm
                });
            }
        }
        return timeline;
    }

    normSecondsAtTick(ticks) {
        const idx = findSegmentIndex(this.tempoTimeline, ticks, entry => entry.ticks);
        const seg = this.tempoTimeline[idx];
        return seg.normSeconds + ((ticks - seg.ticks) / this.midi.header.ppq) * (60 / seg.normBpm);
    }

    splitAtChanges(schedule) {
        const changes = [
            ...new Set([...this.meterSegments, ...this.tempoSegments].map(segment => segment.start))
        ].sort((a, b) => a - b);
        const fragments = [];
        const budget = (this.maxNoteBlocks ?? Infinity) - this.totalnoteblockCount;
        for (const note of schedule) {
            let low = 0;
            let high = changes.length;
            while (low < high) {
                const middle = Math.floor((low + high) / 2);
                if (changes[middle] <= note.start) low = middle + 1;
                else high = middle;
            }
            if (fragments.length >= budget) return { fragments, truncated: true };
            const boundaries = [note.start];
            while (low < changes.length && changes[low] < note.end) {
                if (fragments.length + boundaries.length >= budget) {
                    return { fragments, truncated: true };
                }
                boundaries.push(changes[low++]);
            }
            boundaries.push(note.end);
            const tied = note.notes[0].name !== "R" && boundaries.length > 2;
            for (let i = 0; i < boundaries.length - 1; i++) {
                fragments.push({
                    ...note,
                    start: boundaries[i],
                    end: boundaries[i + 1],
                    required: i === 0 ? boundaries.length - 1 : 1,
                    splitInterval: boundaries.length > 2,
                    tieStart: tied && i === 0,
                    tieEnd: tied && i === boundaries.length - 2,
                    tieContinues: tied && i < boundaries.length - 2
                });
            }
        }
        return { fragments, truncated: false };
    }

    buildTempoSegments() {
        const ppq = this.midi.header.ppq;
        // Without a valid PPQ, tick-based tempo positions cannot be mapped to seconds; keep
        // only the effective starting tempo (default 120 if delayed, else last tick-zero BPM).
        if (this.tempos.length === 0 || !Number.isFinite(ppq) || ppq <= 0) {
            return [{ start: 0, bpm: this.currentMidiTempoBpm }];
        }
        const segments = [];
        for (const entry of this.tempoTimeline) {
            const segment = {
                start: this.boundarySeconds(entry.normSeconds),
                bpm: entry.normBpm
            };
            if (segments.length && segments[segments.length - 1].start === segment.start)
                segments[segments.length - 1] = segment;
            else segments.push(segment);
        }
        return segments.filter((segment, i) => i === 0 || segment.bpm !== segments[i - 1].bpm);
    }

    // Index into this.tempoSegments of the tempo in force at a given point in the file.
    tempoSegmentIndexAt(seconds) {
        return this.segmentIndexAt(this.tempoSegments, seconds);
    }

    // Every note and rest is written relative to the tempo passed in, which the caller picks
    // per note so notation reads correctly on both sides of a tempo change (see
    // tempoSegmentIndexAt()); playback timing is unaffected since it comes from the MIDI file's
    // own tempo map, not from this.
    wholeNotesAt(seconds, bpm = this.currentMidiTempoBpm) {
        return (seconds * bpm) / 240;
    }

    // Derive note timestamps from ticks in O(log T) whenever valid tick & PPQ metadata exist so
    // notes and tempoSegments share the exact same sanitized tempo clock. If durationTicks is
    // missing or non-positive while a valid onset tick exists, map the end time through the
    // cumulative raw->normalized tempo timeline so equal-tick and mid-note changes align.
    noteSeconds(note) {
        const ppq = this.midi.header.ppq;
        const hasValidPpq = Number.isFinite(ppq) && ppq > 0;
        const hasValidOnsetTick = Number.isFinite(note.ticks) && note.ticks >= 0;

        if (hasValidPpq && hasValidOnsetTick) {
            const start = this.normSecondsAtTick(note.ticks);
            if (Number.isFinite(note.durationTicks) && note.durationTicks > 0) {
                return [start, this.normSecondsAtTick(note.ticks + note.durationTicks)];
            }
            if (!Number.isFinite(note.duration) || note.duration <= 0) {
                return [note.time, note.time + note.duration];
            }
            const startSegIdx = findSegmentIndex(
                this.tempoTimeline,
                note.ticks,
                entry => entry.ticks
            );
            const startSeg = this.tempoTimeline[startSegIdx];
            const rawStart =
                startSeg.rawSeconds + ((note.ticks - startSeg.ticks) * 60) / ppq / startSeg.rawBpm;
            const rawEnd = rawStart + note.duration;
            const endSegIdx = findSegmentIndex(
                this.tempoTimeline,
                rawEnd,
                entry => entry.rawSeconds
            );
            const endSeg = this.tempoTimeline[endSegIdx];
            const end =
                endSeg.normSeconds +
                ((rawEnd - endSeg.rawSeconds) * endSeg.rawBpm) / endSeg.normBpm;
            return [start, end];
        }

        return [note.time, note.time + note.duration];
    }

    // Channel 9 is always drums, even when the file leaves out the instrument
    isPercussionTrack(track) {
        return (
            track.channel === 9 ||
            Boolean(track.instrument?.percussion && (track.channel === 9 || track.channel === 10))
        );
    }

    pedalEventsFor(track) {
        if (this.isPercussionTrack(track)) return [];
        return this.sustainGroups.get(track).pedal;
    }

    // Prepare each channel once. Format 2 adds a source-pattern boundary around
    // channels, restrikes and end bounds; format 0/1 channels share the file clock.
    prepareSustain(source) {
        this.sustainGroups = new Map();
        this.sustainedEnds = new Map();
        this.noteTimes = new Map();
        const patterns = new Map();
        const groupFor = (patternId, channel) => {
            if (!patterns.has(patternId)) patterns.set(patternId, { end: 0, channels: new Map() });
            const pattern = patterns.get(patternId);
            if (!pattern.channels.has(channel))
                pattern.channels.set(channel, { notes: [], pedal: [] });
            return pattern.channels.get(channel);
        };
        if (source?.format === 2 && source.trackPatterns.length !== this.midi.tracks.length) {
            throw new Error("MIDI source track mapping mismatch");
        }
        if (source) {
            for (const [patternId, channels] of source.events) {
                for (const [channel, events] of channels)
                    groupFor(patternId, channel).pedal = events.slice();
            }
        }
        this.midi.tracks.forEach((track, index) => {
            const patternId = source?.format === 2 ? source.trackPatterns[index] : 0;
            const group = groupFor(patternId, track.channel);
            this.sustainGroups.set(track, group);
            if (!source) {
                for (const event of track.controlChanges?.[64] || []) group.pedal.push(event);
            }
            for (const note of track.notes) {
                const times = this.noteSeconds(note);
                this.noteTimes.set(note, times);
                if (Number.isFinite(times[1]))
                    patterns.get(patternId).end = Math.max(patterns.get(patternId).end, times[1]);
                if (!this.isPercussionTrack(track)) group.notes.push(note);
            }
        });
        // Pedal times use the same tempo clock as the notes in noteSeconds()
        const ppq = this.midi.header.ppq;
        const hasValidPpq = Number.isFinite(ppq) && ppq > 0;
        for (const pattern of patterns.values()) {
            for (const group of pattern.channels.values()) {
                group.pedal = group.pedal
                    .map(event => ({
                        ticks: event.ticks,
                        time:
                            hasValidPpq && Number.isFinite(event.ticks) && event.ticks >= 0
                                ? this.normSecondsAtTick(event.ticks)
                                : event.time,
                        down: event.value >= 0.5
                    }))
                    .filter(event => Number.isFinite(event.time))
                    .sort((a, b) => a.time - b.time);
                for (const event of group.pedal) pattern.end = Math.max(pattern.end, event.time);
            }
            for (const group of pattern.channels.values())
                this.prepareSustainEnds(group, pattern.end);
        }
    }

    prepareSustainEnds({ notes, pedal }, fileEnd) {
        if (pedal.length === 0) return;
        const releases = new Array(pedal.length);
        let release = fileEnd;
        for (let i = pedal.length - 1; i >= 0; i--) {
            if (!pedal[i].down) release = pedal[i].time;
            releases[i] = release;
        }
        const pedalHasTicks = pedal.every(event => Number.isFinite(event.ticks));
        const nextAttack = new Map();
        notes.sort((a, b) => this.noteTimes.get(b)[0] - this.noteTimes.get(a)[0]);
        for (const note of notes) {
            const [start, end] = this.noteTimes.get(note);
            const previous = nextAttack.get(note.midi);
            const next = previous?.start === start ? previous.next : previous?.start;
            const useTicks =
                pedalHasTicks && Number.isFinite(note.ticks) && Number.isFinite(note.durationTicks);
            const noteOff = useTicks ? note.ticks + note.durationTicks : end;
            let low = 0;
            let high = pedal.length;
            while (low < high) {
                const middle = (low + high) >>> 1;
                if ((useTicks ? pedal[middle].ticks : pedal[middle].time) <= noteOff)
                    low = middle + 1;
                else high = middle;
            }
            if (low > 0 && pedal[low - 1].down) {
                this.sustainedEnds.set(
                    note,
                    Math.max(end, Math.min(releases[low - 1], next ?? fileEnd))
                );
            }
            nextAttack.set(note.midi, { start, next });
        }
    }

    buildSchedules(track) {
        // Only notes with the same onset AND release form a chord. Slicing at every
        // other note's boundary would turn a held pitch into several new attacks.
        const chords = new Map();
        for (const note of track.notes) {
            const [noteStart, noteEnd] = this.noteTimes.get(note);
            const start = this.boundarySeconds(noteStart);
            const end = this.boundarySeconds(this.sustainedEnds.get(note) ?? noteEnd);
            if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start) {
                continue;
            }
            const key = `${start}:${end}`;
            if (!chords.has(key)) chords.set(key, { start, end, notes: [] });
            chords.get(key).notes.push(note);
        }

        const schedules = [];
        const ordered = [...chords.values()].sort((a, b) => a.start - b.start || b.end - a.end);
        for (const chord of ordered) {
            // Reuse a voice only once its previous note has ended. Every voice starts
            // at time zero, with explicit rests for delayed entries and later gaps.
            let schedule = schedules.find(voice => voice[voice.length - 1].end <= chord.start);
            if (!schedule) {
                schedule = [];
                schedules.push(schedule);
            }
            const previousEnd = schedule.length ? schedule[schedule.length - 1].end : 0;
            if (chord.start > previousEnd) {
                schedule.push({ start: previousEnd, end: chord.start, notes: [{ name: "R" }] });
            }
            schedule.push(chord);
        }
        return schedules;
    }

    // Write tick-aligned intervals in one tempo as musical fractions.
    // Across a tempo change, preserve elapsed playback time at the starting BPM.
    noteValueForInterval(seconds, end, segmentIndex) {
        const { bpm, start } = this.tempoSegments[segmentIndex];
        const next = this.tempoSegments[segmentIndex + 1];
        const ppq = this.midi.header.ppq;
        const clockUnit = 1 / this.timeUnitsPerSecond;
        if (
            Number.isInteger(ppq) &&
            ppq > 0 &&
            end - seconds >= start - clockUnit &&
            (!next || end <= next.start)
        ) {
            const secondsPerTick = 60 / (ppq * bpm);
            const ticks = Math.round(seconds / secondsPerTick);
            if (ticks > 0 && Math.abs(seconds - ticks * secondsPerTick) <= clockUnit) {
                const divisor = gcd(ticks, 4 * ppq);
                return [ticks / divisor, (4 * ppq) / divisor];
            }
        }
        const elapsed = Math.round(seconds * this.timeUnitsPerSecond);
        const unitsPerWholeNoteAtOneBpm = 240 * this.timeUnitsPerSecond;
        const divisor = gcd(elapsed, unitsPerWholeNoteAtOneBpm);
        const denominator = unitsPerWholeNoteAtOneBpm / divisor;
        const bpmDivisor = gcd(bpm, denominator);
        return [(elapsed / divisor) * (bpm / bpmDivisor), denominator / bpmDivisor];
    }

    atNoteLimit(required = 1) {
        if (this.stopProcessing) return true;
        if (
            this.totalnoteblockCount + required <= this.maxNoteBlocks ||
            this.maxNoteBlocks === undefined
        ) {
            return false;
        }
        this.stopProcessing = true;
        if (typeof activity !== "undefined" && activity.textMsg) {
            activity.textMsg(
                `MIDI file is too large. Generating only ${this.maxNoteBlocks} noteblocks`
            );
        }
        return true;
    }

    // The volume (0 to 100) a chord plays at, from the velocity (0 to 1) of its loudest note,
    // or null for a rest or notes with no velocity.
    noteVolume(notes) {
        const velocities = notes
            .map(note => note.velocity)
            .filter(velocity => typeof velocity === "number" && Number.isFinite(velocity));
        if (velocities.length === 0) return null;
        return Math.round(Math.min(Math.max(...velocities, 0), 1) * 100);
    }

    // The Music Blocks drum a percussion note plays. Several drums share a key, so the drum
    // named in the track's title is used when it is saved to this note's key.
    drumName(note) {
        const drumKeys = typeof getMidiDrum !== "undefined" ? getMidiDrum() : {};
        if (Object.hasOwn(drumKeys, this.titleDrum) && drumKeys[this.titleDrum] === note.midi) {
            return this.titleDrum;
        }
        return this.drumMidi[note.midi]?.[0] || "kick drum";
    }

    /**
     * The volume changes a chord needs: for a track's instrument, or for each drum of a drum
     * track, wherever the volume differs by volumeStep or more from the one in force.
     * @param {Array} notes - the chord
     * @param {string|null} instrument - the track's instrument, or null for a drum track
     * @param {Map<string, number>} applied - the volume in force for each instrument or drum,
     *     updated with the changes
     * @returns {Array<[Array, number]>} the voicename or drumname block, and the volume
     */
    volumeChanges(notes, instrument, applied) {
        const volumes = new Map();
        if (instrument !== null) {
            const volume = this.noteVolume(notes);
            if (volume !== null) volumes.set(instrument, volume);
        } else if (notes[0].name !== "R") {
            for (const note of notes) {
                const volume = this.noteVolume([note]);
                const drum = this.drumName(note);
                if (volume !== null) volumes.set(drum, Math.max(volume, volumes.get(drum) ?? 0));
            }
        }

        const changes = [];
        volumes.forEach((volume, name) => {
            if (Math.abs(volume - (applied.get(name) ?? defaultVolume)) < volumeStep) return;
            applied.set(name, volume);
            changes.push([
                [instrument !== null ? "voicename" : "drumname", { value: name }],
                volume
            ]);
        });
        return changes;
    }

    getPitch(x, notes, prev, isPercussionTrack, flats = false) {
        const ar = [];
        if (notes[0].name === "R") {
            ar.push([x, "rest2", 0, 0, [prev, null]]);
        } else if (isPercussionTrack) {
            for (let i = 0; i < notes.length; i++) {
                const drumname = this.drumName(notes[i]);
                ar.push(
                    [
                        x,
                        "playdrum",
                        0,
                        0,
                        [i === 0 ? prev : x - 2, x + 1, i === notes.length - 1 ? null : x + 2]
                    ],
                    [x + 1, ["drumname", { value: drumname }], 0, 0, [x]]
                );
                x += 2;
            }
        } else {
            for (let na = 0; na < notes.length; na++) {
                const [sharpName, octave] = splitNoteName(notes[na].name);
                const pitchName = (flats && flatSpellings[sharpName]) || sharpName;
                const first = na === 0;
                const last = na === notes.length - 1;
                ar.push(
                    [x, "pitch", 0, 0, [first ? prev : x - 3, x + 1, x + 2, last ? null : x + 3]],
                    [x + 1, ["notename", { value: pitchName }], 0, 0, [x]],
                    [x + 2, ["number", { value: octave }], 0, 0, [x]]
                );
                x += 3;
            }
        }
        return ar;
    }

    processTrack(track, sched, trackName, preserveDuration) {
        if (!sched.length || this.atNoteLimit()) return;
        const { fragments, truncated } = this.splitAtChanges(sched);
        sched = fragments;
        if (!sched.length) {
            if (truncated) this.atNoteLimit(this.maxNoteBlocks + 1);
            return;
        }
        preserveDuration =
            preserveDuration ||
            this.meterSegments.length > 1 ||
            sched.some(fragment => fragment.splitInterval);
        let k = 0;

        this.noteblockCount = 0;
        this.trackNames[this.trackCount] = trackName;
        // SaveInterface titles each drum track "Track <number> - <drum>".
        this.titleDrum = /^Track \d+ - (.+)$/.exec(track.name)?.[1];
        const r = this.jsONON.length;
        const isPercussionTrack = this.isPercussionTrack(track);
        let instrument = "electronic synth";
        if (track.instrument && !track.instrument.percussion && !isPercussionTrack) {
            const midiInstruments =
                typeof getMidiInstrument !== "undefined" ? getMidiInstrument() : {};
            const program = track.instrument.number;
            const matches = Object.keys(midiInstruments).filter(
                name => name !== "default" && midiInstruments[name] === program
            );
            const name = (track.instrument.name || "").toLowerCase();

            if ([64, 65, 66, 67].includes(program)) {
                instrument = "saxophone";
            } else if (matches.length === 1) {
                instrument = matches[0];
            } else if (matches.length > 1) {
                const match = matches.find(candidate => name.includes(candidate));
                if (match) instrument = match;
            } else if (track.instrument.name) {
                // MIDI programs outside Music Blocks' map still get the legacy best-effort lookup.
                if (typeof VOICENAMES !== "undefined") {
                    for (const voices of VOICENAMES) {
                        if (track.instrument.name.indexOf(voices[1]) > -1) {
                            instrument = voices[0];
                        }
                    }
                }
            }
        }
        this.actionBlockPerTrack[this.trackCount] = 0;
        this.instruments[this.trackCount] = instrument;

        const actionBlockName = `track${this.trackCount}chunk${this.actionBlockCounter}`;

        this.jsONON.push(
            [r, ["action", { collapsed: false }], 150, 100, [null, r + 1, r + 2, null]],
            [r + 1, ["text", { value: actionBlockName }], 0, 0, [r]]
        );

        this.isPercussion.push(isPercussionTrack);

        let noteSum = 0;
        let currentActionBlock = [];
        // Index into this.tempoSegments already reflected in this track's block flow. Starts
        // at 0: finalizeTracks() always writes one setbpm3 for the file's starting tempo,
        // shared by every track, before any of this runs.
        let appliedTempoIndex = 0;
        // Likewise for meters (the starting one is on the start block) and keys (none until the
        // first key signature). Drums have no key.
        let appliedMeterIndex = 0;
        let appliedKeyIndex = this.keySegments[0].key === null ? 0 : -1;
        let tieBlock = null;
        let tieKey = null;
        // The volume this track's instrument and each of its drums play at so far: Music
        // Blocks' default until a set synth volume block for it.
        const appliedVolumes = new Map();
        // Seconds the written notes play for. Each note runs up to where the file's note ends,
        // at the tempo it plays at, so rounding never adds up.
        let written = 0;

        const addNewActionBlock = (isLastBlock = false) => {
            const r = this.jsONON.length;
            const actionBlockName = `track${this.trackCount}chunk${this.actionBlockCounter}`;
            this.actionBlockNames.push(actionBlockName);
            this.actionBlockPerTrack[this.trackCount]++;
            if (k === 0) {
                this.jsONON.push(...currentActionBlock);
                k = 1;
            } else {
                const settimbreIndex = r;
                // Adjust the first note block's top connection to settimbre
                currentActionBlock[0][4][0] = settimbreIndex;
                this.jsONON.push(
                    [
                        r,
                        ["action", { collapsed: false }],
                        100 + this.offset,
                        100 + this.offset,
                        [null, r + 1, settimbreIndex + 2, null]
                    ],
                    [r + 1, ["text", { value: actionBlockName }], 0, 0, [r]],
                    ...currentActionBlock
                );
            }
            if (isLastBlock) {
                const lastIndex = this.jsONON.length - 1;
                // Set the last hidden block's second value to null
                this.jsONON[lastIndex][4][1] = null;
            }

            currentActionBlock = [];
            this.actionBlockCounter++;
            this.offset += 100;
        };
        const shortAttackStarts = new Set();
        const protectedAttackStarts = new Set();
        const slowestBpm = this.tempoSegments.reduce(
            (slowest, { bpm }) => Math.min(slowest, bpm),
            this.currentMidiTempoBpm
        );
        // A rest longer than the largest rounding error can absorb earlier drift.
        const maxTimingError = (maxQuantizationError * 240) / slowestBpm;
        let protectAttacks = false;
        for (let i = sched.length - 1; i >= 0; i--) {
            const { notes, start, end } = sched[i];
            const bpm = this.tempoSegments[this.tempoSegmentIndexAt(start)].bpm;
            const duration = this.boundarySeconds(end - start);
            const noteValue = this.wholeNotesAt(duration, bpm);
            const temp = getClosestStandardNoteValue(this.wholeNotesAt(end - start, bpm));
            this.shortestNoteDenominator = Math.max(this.shortestNoteDenominator, temp[1]);
            if (notes[0].name === "R") {
                if (noteValue <= shortestStandardDuration) {
                    protectedAttackStarts.add(end);
                    protectAttacks = true;
                } else if (duration > maxTimingError) {
                    protectAttacks = false;
                }
                continue;
            }
            // Rounded start and end times can shift the duration by one clock unit.
            const shortestNoteSeconds = (shortestStandardDuration * 240) / bpm;
            if (duration <= shortestNoteSeconds + 1 / this.timeUnitsPerSecond) {
                shortAttackStarts.add(start);
                protectAttacks = true;
            }
            if (protectAttacks) protectedAttackStarts.add(start);
        }

        // Indexed loop, not `for...in`: `for...in` yields string keys, so the
        // `i === 0` and `i === sched.length - 1` comparisons below would never
        // be true and every note would be treated as neither first nor last.
        for (let i = 0; i < sched.length; i++) {
            if (this.stopProcessing) break; // Exit inner loop if flag is set
            const { notes, start, end } = sched[i];
            const duration = end - start;
            const segIndex = this.tempoSegmentIndexAt(start);
            const bpm = this.tempoSegments[segIndex].bpm;
            const isRest = notes[0].name === "R";
            const noteValue = this.wholeNotesAt(this.boundarySeconds(duration), bpm);
            const isShortNote = shortAttackStarts.has(start);
            // A short sounding note keeps its own duration. A rest uses the gap left by the
            // written notes, which may already reach the next attack.
            const durationToWrite =
                preserveDuration || isShortNote ? duration : this.boundarySeconds(end - written);
            if (isRest && durationToWrite <= 0) continue;
            const valueToWrite = this.wholeNotesAt(durationToWrite, bpm);
            const isShortRest =
                isRest && Math.min(noteValue, valueToWrite) <= shortestStandardDuration;

            noteSum += duration;
            const isLastNoteInBlock =
                !sched[i].tieContinues &&
                (noteSum >= 16 || (this.noteblockCount > 0 && this.noteblockCount % 24 === 0));

            if (this.atNoteLimit(sched[i].required)) break;

            const isLastNoteInSched = i === sched.length - 1;
            const last = isLastNoteInBlock || isLastNoteInSched;
            const first = i === 0;

            // Since we are going to add action block in the front later
            let baseIdx = this.jsONON.length + currentActionBlock.length;
            if (k !== 0) baseIdx = baseIdx + 2;
            let prevForNote = first ? baseIdx - 2 : baseIdx - 1;

            // Splice tempo, meter and key blocks in before this note wherever they changed since
            // the last note, so notation reads at the tempo, in the meter and in the key actually
            // in force (playback timing already follows the file's own tempo map via
            // noteSeconds()/buildSchedules(), unaffected by this). jsONON is append-only, so
            // later indices just shift to make room; no renumbering of already-pushed blocks is
            // needed.
            const meterIndex = this.segmentIndexAt(this.meterSegments, start);
            const keyIndex = isPercussionTrack
                ? appliedKeyIndex
                : this.segmentIndexAt(this.keySegments, start);
            const changes = [];
            if (segIndex !== appliedTempoIndex) {
                changes.push(base =>
                    this.tempoBlocks(base, bpm, this.meterSegments[meterIndex].timeSignature)
                );
                appliedTempoIndex = segIndex;
            }
            if (meterIndex !== appliedMeterIndex) {
                const { timeSignature } = this.meterSegments[meterIndex];
                changes.push(base => this.meterBlocks(base, timeSignature));
                appliedMeterIndex = meterIndex;
            }
            if (keyIndex !== appliedKeyIndex) {
                const { key } = this.keySegments[keyIndex];
                changes.push(base => this.keyBlocks(base, key));
                appliedKeyIndex = keyIndex;
            }

            // Likewise set synth volume blocks where the velocity changes, so soft and loud
            // passages keep their dynamics: for the track's instrument, or for each drum.
            for (const [target, volume] of this.volumeChanges(
                notes,
                isPercussionTrack ? null : instrument,
                appliedVolumes
            )) {
                changes.push(base => this.volumeBlocks(base, target, volume));
            }

            let lastVspaceEntry = null;
            for (const makeBlocks of changes) {
                const blocks = makeBlocks(baseIdx);
                blocks[0][4][0] = prevForNote;
                if (lastVspaceEntry) lastVspaceEntry[4][1] = baseIdx;
                currentActionBlock.push(...blocks);
                lastVspaceEntry = blocks[blocks.length - 1];
                prevForNote = lastVspaceEntry[0];
                baseIdx += blocks.length;
            }

            if (sched[i].tieStart) {
                tieKey = isPercussionTrack ? null : this.keySegments[appliedKeyIndex].key;
                const tieIndex = this.jsONON.length + currentActionBlock.length + (k !== 0 ? 2 : 0);
                if (lastVspaceEntry) lastVspaceEntry[4][1] = tieIndex;
                tieBlock = [tieIndex, "tie", 0, 0, [prevForNote, tieIndex + 1, null]];
                currentActionBlock.push(tieBlock);
                prevForNote = tieIndex;
                lastVspaceEntry = null;
            }

            // currentActionBlock may have just grown by the blocks above, so this note's own
            // index is computed fresh here rather than reusing baseIdx.
            let val = this.jsONON.length + currentActionBlock.length;
            if (k !== 0) val = val + 2;
            if (lastVspaceEntry) lastVspaceEntry[4][1] = val;

            let writtenNoteValue =
                preserveDuration || isShortNote || isShortRest
                    ? this.noteValueForInterval(durationToWrite, end, segIndex)
                    : getNoteValue(valueToWrite);
            if (!preserveDuration) {
                const [numerator, denominator] = writtenNoteValue;
                const playbackEnd = written + (numerator / denominator) * (240 / bpm);
                // A voice may have a rest between this interval and its next attack.
                let nextAttack = sched[i + 1];
                if (nextAttack?.notes[0].name === "R") nextAttack = sched[i + 2];
                // Keep attacks reachable near a short note or rest. End the interval
                // immediately before a short note exactly at its onset.
                if (
                    !isShortNote &&
                    nextAttack &&
                    protectedAttackStarts.has(nextAttack.start) &&
                    (this.boundarySeconds(playbackEnd) > nextAttack.start ||
                        (end === nextAttack.start && shortAttackStarts.has(end)))
                ) {
                    writtenNoteValue = this.noteValueForInterval(durationToWrite, end, segIndex);
                    written = end;
                } else {
                    written = playbackEnd;
                }
            }

            const key = isPercussionTrack
                ? null
                : sched[i].tieStart || sched[i].tieContinues || sched[i].tieEnd
                  ? tieKey
                  : this.keySegments[appliedKeyIndex].key;
            const pitches = this.getPitch(
                val + 5,
                notes,
                val,
                isPercussionTrack,
                key !== null && key.flats
            );
            currentActionBlock.push(
                [
                    val,
                    [
                        "newnote",
                        {
                            collapsed: true,
                            midiMeterContinuation: !!sched[i].tieContinues && !sched[i].tieStart
                        }
                    ],
                    0,
                    0,
                    [prevForNote, val + 1, val + 4, val + pitches.length + 5]
                ],
                [val + 1, "divide", 0, 0, [val, val + 2, val + 3]],
                [val + 2, ["number", { value: writtenNoteValue[0] }], 0, 0, [val + 1]],
                [val + 3, ["number", { value: writtenNoteValue[1] }], 0, 0, [val + 1]],
                [val + 4, "vspace", 0, 0, [val, val + 5]]
            );
            this.noteblockCount++;
            this.totalnoteblockCount++;
            pitches[0][4][0] = val + 4;
            currentActionBlock = currentActionBlock.concat(pitches);

            let newLen = this.jsONON.length + currentActionBlock.length;
            if (k !== 0) newLen = newLen + 2;
            currentActionBlock.push([
                newLen,
                "hidden",
                0,
                0,
                [val, last || sched[i].tieEnd ? null : newLen + 1]
            ]);
            if (sched[i].tieEnd) {
                tieBlock[4][2] = newLen + 1;
                currentActionBlock.push([
                    newLen + 1,
                    "hidden",
                    0,
                    0,
                    [tieBlock[0], last ? null : newLen + 2]
                ]);
                tieBlock = null;
            }
            if (isLastNoteInBlock || isLastNoteInSched) {
                addNewActionBlock(isLastNoteInSched);
            }

            if (isLastNoteInBlock) {
                this.noteblockCount = 0;
                noteSum = 0;
            }
        }

        if (currentActionBlock.length > 0) {
            addNewActionBlock(true);
        }

        if (truncated) this.atNoteLimit(this.maxNoteBlocks + 1);
        this.trackCount++;
        if (typeof document !== "undefined" && document.body) {
            document.body.style.cursor = "wait";
        }
    }

    finalizeTracks() {
        const len = this.jsONON.length;
        let m = 0;
        let actionIndex = 0;

        for (let i = 0; i < this.trackCount; i++) {
            const vspaceIndex = len + m + 6;
            const startIndex = len + m;
            let flag = true;

            if (this.isPercussion[i]) {
                this.jsONON.push(
                    [
                        len + m,
                        ["start", { collapsed: false }],
                        300 + this.offset,
                        100,
                        [null, len + m + 14 + this.actionBlockPerTrack[i], null]
                    ],
                    [
                        len + m + 1,
                        "meter",
                        0,
                        0,
                        [
                            len + m + 14 + this.actionBlockPerTrack[i],
                            len + m + 2,
                            len + m + 3,
                            len + m + 6
                        ]
                    ],
                    [
                        len + m + 2,
                        ["number", { value: this.currentMidiTimeSignature[0] }],
                        0,
                        0,
                        [len + m + 1]
                    ],
                    [len + m + 3, "divide", 0, 0, [len + m + 1, len + m + 4, len + m + 5]],
                    [len + m + 4, ["number", { value: 1 }], 0, 0, [len + m + 3]],
                    [
                        len + m + 5,
                        ["number", { value: this.currentMidiTimeSignature[1] }],
                        0,
                        0,
                        [len + m + 3]
                    ],
                    [
                        len + m + 6,
                        "vspace",
                        0,
                        0,
                        [len + m + 1, len + m + 8 + this.actionBlockPerTrack[i]]
                    ],
                    [
                        len + m + 7,
                        "hidden",
                        0,
                        0,
                        [len + m + 13 + this.actionBlockPerTrack[i], len + m + 8]
                    ]
                );
                flag = false;
                m += 8;
            } else {
                this.jsONON.push(
                    [
                        len + m,
                        ["start", { collapsed: false }],
                        300 + this.offset,
                        100,
                        [null, len + m + 16 + this.actionBlockPerTrack[i], null]
                    ],
                    [
                        len + m + 1,
                        "meter",
                        0,
                        0,
                        [
                            len + m + 16 + this.actionBlockPerTrack[i],
                            len + m + 2,
                            len + m + 3,
                            len + m + 6
                        ]
                    ],
                    [
                        len + m + 2,
                        ["number", { value: this.currentMidiTimeSignature[0] }],
                        0,
                        0,
                        [len + m + 1]
                    ],
                    [len + m + 3, "divide", 0, 0, [len + m + 1, len + m + 4, len + m + 5]],
                    [len + m + 4, ["number", { value: 1 }], 0, 0, [len + m + 3]],
                    [
                        len + m + 5,
                        ["number", { value: this.currentMidiTimeSignature[1] }],
                        0,
                        0,
                        [len + m + 3]
                    ],
                    [
                        len + m + 6,
                        "vspace",
                        0,
                        0,
                        [len + m + 1, len + m + 10 + this.actionBlockPerTrack[i]]
                    ],
                    [
                        len + m + 7,
                        "settimbre",
                        0,
                        0,
                        [
                            len + m + 15 + this.actionBlockPerTrack[i],
                            len + m + 8,
                            len + m + 10,
                            len + m + 9
                        ]
                    ],
                    [
                        len + m + 8,
                        ["voicename", { value: this.instruments[i] }],
                        0,
                        0,
                        [len + m + 7]
                    ],
                    [len + m + 9, "hidden", 0, 0, [len + m + 7, null]]
                );
                m += 10;
            }

            for (let j = 0; j < this.actionBlockPerTrack[i]; j++) {
                this.jsONON.push([
                    len + m,
                    ["nameddo", { value: this.actionBlockNames[actionIndex] }],
                    0,
                    0,
                    [flag ? len + m - 3 : len + m - 1, len + m + 1]
                ]);
                m++;
                flag = false;
                actionIndex++;
            }
            this.jsONON[len + m - 1][4][1] = null;
            const setBpmIndex = this.jsONON.length;
            this.jsONON.push(
                [
                    setBpmIndex,
                    ["setbpm3"],
                    0,
                    0,
                    [vspaceIndex, setBpmIndex + 1, setBpmIndex + 2, setBpmIndex + 5]
                ],
                // A MIDI tempo counts quarter notes per minute, while this block counts beats
                // of the time signature's note value (see MeterActions.setBPM).
                [
                    setBpmIndex + 1,
                    [
                        "number",
                        { value: (this.currentMidiTempoBpm * this.currentMidiTimeSignature[1]) / 4 }
                    ],
                    0,
                    0,
                    [setBpmIndex]
                ],
                [setBpmIndex + 2, "divide", 0, 0, [setBpmIndex, setBpmIndex + 3, setBpmIndex + 4]],
                [setBpmIndex + 3, ["number", { value: 1 }], 0, 0, [setBpmIndex + 2]],
                [
                    setBpmIndex + 4,
                    ["number", { value: this.currentMidiTimeSignature[1] }],
                    0,
                    0,
                    [setBpmIndex + 2]
                ],
                [setBpmIndex + 5, "vspace", 0, 0, [setBpmIndex, vspaceIndex + 1]]
            );
            m += 6;
            this.jsONON.push(
                [len + m, "setturtlename2", 0, 0, [startIndex, len + m + 1, startIndex + 1]],
                [len + m + 1, ["text", { value: this.trackNames[i] }], 0, 0, [len + m]]
            );
            m += 2;
        }
    }

    async transcribe() {
        // Name-based blocks resolve the first matching turtle, so imported
        // names must be unique within the tracks and against mice already in
        // the workspace.
        const usedTrackNames = new Set();
        if (
            typeof activity !== "undefined" &&
            activity.turtles &&
            typeof activity.turtles.getTurtleCount === "function"
        ) {
            const turtleCount = activity.turtles.getTurtleCount();
            for (let i = 0; i < turtleCount; i++) {
                const turtle = activity.turtles.getTurtle(i);
                if (turtle && turtle.name !== null && turtle.name !== undefined) {
                    usedTrackNames.add(String(turtle.name));
                }
            }
        }
        const uniqueName = name => {
            let candidate = name;
            let suffix = 2;
            while (usedTrackNames.has(candidate)) {
                candidate = `${name} ${suffix++}`;
            }
            usedTrackNames.add(candidate);
            return candidate;
        };

        this.midi.tracks.forEach((track, trackIndex) => {
            const schedules = this.buildSchedules(track);
            // Keep the source track's name when the MIDI file provides one so
            // named tracks stay recognizable in the imported project; fall back
            // to trackN for tracks without a name.
            const baseName =
                track.name && String(track.name).trim()
                    ? String(track.name).trim()
                    : `track${trackIndex}`;
            schedules.forEach((schedule, voiceIndex) => {
                const name = uniqueName(
                    baseName + (schedules.length > 1 ? ` voice ${voiceIndex + 1}` : "")
                );
                this.processTrack(
                    track,
                    schedule,
                    name,
                    schedules.length > 1 || this.pedalEventsFor(track).length > 0
                );
            });
        });

        this.finalizeTracks();

        if (typeof activity !== "undefined" && activity.blocks) {
            activity.blocks.loadNewBlocks(this.jsONON);
        }
        return null;
    }
}

const transcribeMidi = async (midi, maxNoteBlocks, source) => {
    const transcriber = new MidiTranscriber(
        midi,
        maxNoteBlocks,
        source ? readSustainEvents(source) : null
    );
    return transcriber.transcribe();
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = { getClosestStandardNoteValue, transcribeMidi };
}
