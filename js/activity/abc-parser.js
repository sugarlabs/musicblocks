// Copyright (c) 2026 Sugarlabs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global GCD, toFraction */

/* exported setupActivityAbcParser */

/**
 * Maps an abcjs accidental tag to the Music Blocks Unicode suffix.
 * Double sharp/flat are mapped to the standard MB symbols.
 * "natural" is an explicit override that cancels the key signature,
 * so no suffix is appended.
 */
const _ABC_ACCIDENTAL_SUFFIX = {
    sharp: "♯",
    flat: "♭",
    dblsharp: "𝄪",
    dblflat: "𝄫",
    quartersharp: "",
    quarterflat: "",
    natural: ""
};

const _ABC_QUARTER_TONE_CENTS = { quartersharp: 50, quarterflat: -50 };

/**
 * Maps abcjs key.acc values ("b", "#", "") to the Music Blocks
 * Unicode suffix appended to the root note name in setkey2 blocks.
 */
const _ABC_KEY_ACC_SUFFIX = {
    "b": "♭",
    "#": "♯",
    "": ""
};

/**
 * Maps abcjs key.mode abbreviations to Music Blocks mode names that
 * exist in MUSICALMODES.  Unrecognized values fall back to "major".
 */
const _ABC_MODE_MAP = {
    "": "major",
    "m": "minor",
    "Maj": "major",
    "Min": "minor",
    "Dor": "dorian",
    "Phr": "phrygian",
    "Lyd": "lydian",
    "Mix": "mixolydian",
    "Aeo": "aeolian",
    "Loc": "locrian"
};

/**
 * ABC's two Highland bagpipe keys. Both sound F♯ and C♯, the notes of A mixolydian. K:Hp
 * shows them in the key signature. K:HP doesn't, and abcjs lists no accidentals for it.
 */
const _ABC_BAGPIPE_KEYS = ["HP", "Hp"];
const _ABC_BAGPIPE_ACCIDENTALS = [
    { acc: "sharp", note: "f" },
    { acc: "sharp", note: "c" }
];

/**
 * abcjs bar types for |:, :| and ::.
 */
const _ABC_REPEAT_BARS = ["bar_left_repeat", "bar_right_repeat", "bar_dbl_repeat"];

/**
 * Whether an abcjs element is a "y", which only adds space between notes on the page.
 * abcjs gives it a duration like a rest, but it takes no time.
 */
const _isSpacer = element => element.rest?.type === "spacer";

/**
 * Strips ABC inline accidental prefixes (^, ^^, _, __, =) and octave
 * marks (any number of "," or "'") from a note name so only the bare
 * letter remains.  For example "^^G" becomes "G", "_E," becomes "E"
 * and "c''" becomes "c".  The octave itself comes from pitch.pitch.
 */
function _stripAbcAccidentalPrefix(name) {
    return name.replace(/^[\^_=]+\/?/, "").replace(/[,']+$/, "");
}

// Converts an abcjs pitch object to a Music Blocks note name.
//
// The function resolves accidentals in two layers, matching standard
// ABC semantics:
//   1. An explicit inline accidental on the pitch itself (the
//      `accidental` field set by abcjs for ^, _, =, ^^, __).
//   2. A key-signature accidental that applies to the note letter.
// If neither applies the bare note letter is returned.
function _adjustPitch(note, keySignature, inlineAccidental) {
    const bare = _stripAbcAccidentalPrefix(note);

    // Inline accidental takes priority (ABC rule: it overrides the
    // key signature for the rest of the bar).
    if (inlineAccidental && inlineAccidental in _ABC_ACCIDENTAL_SUFFIX) {
        return bare + _ABC_ACCIDENTAL_SUFFIX[inlineAccidental];
    }

    // Fall back to the key signature. Accidentals written in a bagpipe key's header, such as
    // K:HP =c, come first, so they win over the key's own.
    const keyAccidentals = _ABC_BAGPIPE_KEYS.includes(keySignature.root)
        ? [...keySignature.accidentals, ..._ABC_BAGPIPE_ACCIDENTALS]
        : keySignature.accidentals;
    const ksa = keyAccidentals.find(acc => {
        const noteToCompare = _stripAbcAccidentalPrefix(acc.note);
        return noteToCompare.toLowerCase() === bare.toLowerCase();
    });

    if (ksa && ksa.acc in _ABC_ACCIDENTAL_SUFFIX) {
        return bare + _ABC_ACCIDENTAL_SUFFIX[ksa.acc];
    }

    return bare;
}

// When converting to pitch value from ABC to MB there is issue
// with the octave conversion. We map the pitch to audible pitch.
function _abcToStandardValue(pitchValue) {
    const octave = Math.floor(pitchValue / 7) + 4;
    return octave;
}

// The abc prefix keeps this apart from mxml-parser's DOM-based _lyricTexts:
// both files load as browser scripts, so their top-level helpers share a scope.
//
// A note's w: syllables. ABCJS gives element.lyric one entry per verse, each
// { syllable, divider }. A "-" divider means the word continues on the next
// note, which Music Blocks' lyric convention writes as a trailing hyphen, the
// same shape the MusicXML importer uses. An empty syllable is a melisma or a
// skipped verse slot and adds no line rather than a blank print.
function _abcLyricTexts(element) {
    if (!Array.isArray(element?.lyric)) {
        return [];
    }

    const texts = [];
    for (const verse of element.lyric) {
        const syllable = typeof verse?.syllable === "string" ? verse.syllable : "";
        if (syllable === "") {
            continue;
        }
        texts.push(verse.divider === "-" && !syllable.endsWith("-") ? syllable + "-" : syllable);
    }
    return texts;
}

// Creates the newnote block for one ABC note, rest or chord: a pitch block
// (pitch, notename, octave) for each note of the chord, chained inside the
// newnote's clamp, or a rest2 when there are none. Lyrics are print blocks
// nested between the note's vspace and its content, one per verse, which is
// how Music Blocks writes and reads a lyric (see issue #948).
function _createPitchBlocks(
    chord,
    blockId,
    pitchDuration,
    keySignature,
    actionBlock,
    inlineAccidentals,
    octaveShift = 0,
    lyrics = []
) {
    const duration = toFraction(pitchDuration);
    const contentStartId = blockId + 5 + lyrics.length * 2;
    const contentPrevId = lyrics.length === 0 ? blockId + 4 : contentStartId - 2;
    const hiddenBlockId = contentStartId + (chord.length ? 3 * chord.length : 1);
    const hasQuarterTone = inlineAccidentals.some(
        accidental => _ABC_QUARTER_TONE_CENTS[accidental] !== undefined
    );

    const noteBlocks = [
        [
            blockId,
            ["newnote", { collapsed: !hasQuarterTone }],
            0,
            0,
            [blockId - 1, blockId + 1, blockId + 4, hiddenBlockId]
        ],
        [blockId + 1, "divide", 0, 0, [blockId, blockId + 2, blockId + 3]],
        [blockId + 2, ["number", { value: duration[0] }], 0, 0, [blockId + 1]],
        [blockId + 3, ["number", { value: duration[1] }], 0, 0, [blockId + 1]],
        [blockId + 4, "vspace", 0, 0, [blockId, lyrics.length === 0 ? contentStartId : blockId + 5]]
    ];

    lyrics.forEach((text, index) => {
        const printId = blockId + 5 + index * 2;
        const previous = index === 0 ? blockId + 4 : printId - 2;
        const next = index === lyrics.length - 1 ? contentStartId : printId + 2;
        noteBlocks.push(
            [printId, "print", 0, 0, [previous, printId + 1, next]],
            [printId + 1, ["text", { value: text }], 0, 0, [printId]]
        );
    });

    chord.forEach((pitch, i) => {
        const id = contentStartId + 3 * i;
        const adjustedNote = _adjustPitch(
            pitch.name,
            keySignature,
            inlineAccidentals[i]
        ).toUpperCase();
        const cents = _ABC_QUARTER_TONE_CENTS[inlineAccidentals[i]];
        noteBlocks.push(
            [
                id,
                cents === undefined ? "pitch" : "custompitch",
                0,
                0,
                [
                    i === 0 ? contentPrevId : id - 3,
                    id + 1,
                    id + 2,
                    i === chord.length - 1 ? null : id + 3
                ]
            ],
            [
                id + 1,
                cents === undefined
                    ? ["notename", { value: adjustedNote }]
                    : [
                          "customNote",
                          { value: `${adjustedNote}(${cents > 0 ? "+" : ""}${cents}¢)` }
                      ],
                0,
                0,
                [id]
            ],
            [
                id + 2,
                ["number", { value: _abcToStandardValue(pitch.pitch) + octaveShift }],
                0,
                0,
                [id]
            ]
        );
    });
    if (chord.length === 0) {
        noteBlocks.push([contentStartId, "rest2", 0, 0, [contentPrevId, null]]);
    }

    noteBlocks.push([hiddenBlockId, "hidden", 0, 0, [blockId, hiddenBlockId + 1]]);
    actionBlock.push(...noteBlocks);
    return noteBlocks.length;
}

// Wraps the note that addNote creates in a newstaccato clamp, laid out like the
// staccato help macro: the note sits inside the clamp, and the clamp's own hidden
// block leads on to the next note.
function _createStaccatoBlocks(blockId, actionBlock, addNote) {
    const staccato = [blockId, "newstaccato", 0, 0, [blockId - 1, blockId + 1, blockId + 4, null]];
    actionBlock.push(
        staccato,
        [blockId + 1, "divide", 0, 0, [blockId, blockId + 2, blockId + 3]],
        [blockId + 2, ["number", { value: 1 }], 0, 0, [blockId + 1]],
        [blockId + 3, ["number", { value: 32 }], 0, 0, [blockId + 1]],
        [blockId + 4, "vspace", 0, 0, [blockId, blockId + 5]]
    );

    const noteLength = addNote(blockId + 5);
    // _createPitchBlocks pushes the note's hidden block last. Inside the clamp
    // nothing follows it.
    actionBlock[actionBlock.length - 1][4][1] = null;

    const hiddenBlockId = blockId + 5 + noteLength;
    staccato[4][3] = hiddenBlockId;
    actionBlock.push([hiddenBlockId, "hidden", 0, 0, [blockId, hiddenBlockId + 1]]);
    return noteLength + 6;
}

// Wraps the note that addNote creates in a set relative volume clamp, which is the block
// Save as ABC writes an accent for, at the 25 the block has in the palette.
function _createAccentBlocks(blockId, actionBlock, addNote) {
    const accent = [blockId, "articulation", 0, 0, [blockId - 1, blockId + 1, blockId + 2, null]];
    actionBlock.push(accent, [blockId + 1, ["number", { value: 25 }], 0, 0, [blockId]]);

    const firstInside = actionBlock.length;
    const noteLength = addNote(blockId + 2);
    // The note hangs from the clamp, not from the number before it, and nothing follows it
    // inside the clamp.
    actionBlock[firstInside][4][0] = blockId;
    actionBlock[actionBlock.length - 1][4][1] = null;

    const hiddenBlockId = blockId + 2 + noteLength;
    accent[4][3] = hiddenBlockId;
    actionBlock.push([hiddenBlockId, "hidden", 0, 0, [blockId, hiddenBlockId + 1]]);
    return noteLength + 3;
}

/**
 * Finds the notes that each slur block should start before and end after. abcjs gives a slur
 * a label and lists it in startSlur on its first note and in endSlur on its last, on the
 * pitch, on a grace note or, for a chord, on the note itself.
 *
 * Blocks nest but can't overlap, so a slur starting on the note that ends the one before,
 * as in (CD(E)FG), takes up from the next note. A slur inside another one doesn't change
 * how its notes play, so the outer one covers it. Each line and each part of a repeat
 * becomes an action of its own, so a slur that runs from one to the next becomes a slur
 * block in each. A slur joins two notes or more, so a part of one note gets no block.
 * @param {Array<Array>} lines - the voice's elements, line by line
 * @returns {{starts: Set<object>, ends: Set<object>}} the first and last notes, as elements
 */
function _slurEdgesOf(lines) {
    const notes = [];
    const slurs = [];
    const open = new Map();
    let action = 0;
    for (const line of lines) {
        action++;
        for (const element of line) {
            if (element.el_type === "bar" && _ABC_REPEAT_BARS.includes(element.type)) action++;
            if (element.el_type !== "note" || _isSpacer(element)) continue;

            const index = notes.push({ element, action }) - 1;
            const graceNotes = element.gracenotes ?? [];
            const played = [element, ...(element.pitches ?? [])];
            const endSlur = (label, last) => {
                slurs.push({ first: open.get(label), last });
                open.delete(label);
            };
            // A note can end one slur and start another, which has yet to end. abcjs can give
            // the two ends of a slur different labels after one over a single pitch, as in (C).
            // So an end with no open slur closes the first one that starts on its own pitch,
            // or else the latest one still open.
            const readSlurs = (marked, last) => {
                const started = [];
                let unmatched = 0;
                for (const { startSlur = [], endSlur: labels = [] } of marked) {
                    const matched = labels.filter(label => open.has(label));
                    matched.forEach(label => endSlur(label, last));
                    const ends = labels.length - matched.length;
                    unmatched += Math.max(0, ends - startSlur.length);
                    started.push(...startSlur.slice(ends));
                }
                for (; unmatched > 0 && open.size > 0; unmatched--) {
                    endSlur([...open.keys()].pop(), last);
                }
                started.forEach(({ label }) => open.set(label, index));
            };
            // Grace notes come one by one before the note they are on, so a slur that ends on
            // one doesn't reach that note.
            graceNotes.forEach(graceNote => readSlurs([graceNote], index - 1));
            readSlurs(played, index);
        }
    }

    const starts = new Set();
    const ends = new Set();
    let next = 0;
    slurs.sort((a, b) => a.first - b.first || b.last - a.last);
    for (const { first, last } of slurs) {
        let start = Math.max(first, next);
        for (let i = start; i <= last; i++) {
            if (i < last && notes[i + 1].action === notes[i].action) continue;
            if (i > start) {
                starts.add(notes[start].element);
                ends.add(notes[i].element);
            }
            start = i + 1;
        }
        next = Math.max(next, last + 1);
    }
    return { starts, ends };
}

// Opens a newslur clamp, laid out like the block in the palette. The blocks added after it
// are inside it until _endSlurBlock.
function _createSlurBlocks(blockId, actionBlock) {
    const slur = [blockId, "newslur", 0, 0, [blockId - 1, blockId + 1, blockId + 4, null]];
    actionBlock.push(
        slur,
        [blockId + 1, "divide", 0, 0, [blockId, blockId + 2, blockId + 3]],
        [blockId + 2, ["number", { value: 1 }], 0, 0, [blockId + 1]],
        [blockId + 3, ["number", { value: 16 }], 0, 0, [blockId + 1]],
        [blockId + 4, "vspace", 0, 0, [blockId, blockId + 5]]
    );
    return slur;
}

// Closes a newslur clamp after the last block added, a note's hidden block. The clamp's own
// hidden block leads on to the next note.
function _endSlurBlock(slur, blockId, actionBlock) {
    actionBlock[actionBlock.length - 1][4][1] = null;
    slur[4][3] = blockId;
    actionBlock.push([blockId, "hidden", 0, 0, [slur[0], blockId + 1]]);
}

/**
 * Links blocks into one stack hanging from a connection slot of parent:
 * each block's first connection is its previous block and its last
 * connection is the next one.
 *
 * @param {Array} chain - Block literals in play order (mutated in place).
 * @param {Array} parent - The block the stack hangs from (mutated in place).
 * @param {number} slot - The parent connection that holds the stack.
 */
function _chainBlocks(chain, parent, slot) {
    parent[4][slot] = chain[0][0];
    chain.forEach((block, i) => {
        block[4][0] = i === 0 ? parent[0] : chain[i - 1][0];
        block[4][block[4].length - 1] = i === chain.length - 1 ? null : chain[i + 1][0];
    });
}

/**
 * Collapses tune.lines[].staff[] into a map of staffIndex -> { arrangedBlocks[] }.
 *
 * @param {Array} lines - The lines array from the parsed tune object.
 * @returns {object} organizedStaffs - Map of staffIndex to arranged block data.
 */
function _organizeStaffs(lines) {
    const organizedStaffs = {};
    lines.forEach(line => {
        line.staff?.forEach((staff, staffIndex) => {
            if (!Object.prototype.hasOwnProperty.call(organizedStaffs, staffIndex)) {
                organizedStaffs[staffIndex] = { arrangedBlocks: [] };
            }
            organizedStaffs[staffIndex].arrangedBlocks.push({
                ...staff,
                voices: staff.voices.map(voice => [...voice])
            });
        });
    });
    return organizedStaffs;
}

// Moves a voice's position past one element, by the time the importer plays it for. A
// spacer (y) takes no time, and a tuplet ends after its note count, as abcjs can leave
// out endTriplet when the group crosses a staff line.
function _advancePosition(state, element) {
    if (element.el_type !== "note") return;
    if (element.startTriplet !== null && element.startTriplet !== undefined) {
        state.tuplet = {
            multiplier: element.tripletMultiplier ?? 1,
            remaining: element.tripletR ?? element.startTriplet
        };
    }
    if (_isSpacer(element)) return;
    state.position += element.duration * (state.tuplet?.multiplier ?? 1);
    if (state.tuplet) {
        state.tuplet.remaining--;
        if (element.endTriplet || state.tuplet.remaining === 0) state.tuplet = null;
    }
}

// Collect tempo changes by musical position, then apply them to every voice.
function _shareTempoChanges(organizedStaffs) {
    const timelines = new Map();
    const events = new Map();
    const lastVoiceLines = new Map();
    const visit = callback => {
        Object.entries(organizedStaffs).forEach(([staffId, record]) => {
            record.arrangedBlocks.forEach(staff => {
                staff.voices.forEach((voice, voiceId) => callback(staffId + ":" + voiceId, voice));
            });
        });
    };
    visit((key, voice) => {
        lastVoiceLines.set(key, voice);
        const state = timelines.get(key) ?? { position: 0, tuplet: null };
        voice.forEach(element => {
            if (element.el_type === "tempo" && _tempoOf(element)) {
                const position = state.position.toFixed(10);
                if (!events.has(position)) {
                    events.set(position, { position: state.position, byVoice: new Map() });
                }
                events.get(position).byVoice.set(key, element);
            }
            _advancePosition(state, element);
        });
        timelines.set(key, state);
    });
    if (events.size === 0) return;
    const ordered = [...events.values()].sort((a, b) => a.position - b.position);
    timelines.clear();
    visit((key, voice) => {
        const state = timelines.get(key) ?? { position: 0, tuplet: null, next: 0 };
        const output = [];
        // Explicit markings take precedence over an inherited marking at the same point.
        const tempoForVoice = event =>
            event.byVoice.get(key) ?? event.byVoice.values().next().value;
        voice.forEach(element => {
            if (element.el_type === "tempo") return;
            if (element.el_type === "note") {
                while (
                    state.next < ordered.length &&
                    ordered[state.next].position <= state.position + 1e-9
                ) {
                    output.push(tempoForVoice(ordered[state.next++]));
                }
                const change = ordered[state.next];
                const multiplier = _isSpacer(element)
                    ? 0
                    : element.startTriplet !== null && element.startTriplet !== undefined
                      ? (element.tripletMultiplier ?? 1)
                      : (state.tuplet?.multiplier ?? 1);
                const totalDuration = element.duration * multiplier;
                if (change && change.position < state.position + totalDuration - 1e-9) {
                    const changes = [];
                    do {
                        const event = ordered[state.next++];
                        changes.push({
                            duration: event.position - state.position,
                            tempo: tempoForVoice(event)
                        });
                    } while (
                        state.next < ordered.length &&
                        ordered[state.next].position < state.position + totalDuration - 1e-9
                    );
                    output.push({
                        ...element,
                        sharedTempoSplit: {
                            totalDuration,
                            changes
                        }
                    });
                    _advancePosition(state, element);
                    return;
                }
            }
            output.push(element);
            _advancePosition(state, element);
        });
        while (
            voice === lastVoiceLines.get(key) &&
            state.next < ordered.length &&
            ordered[state.next].position <= state.position + 1e-9
        ) {
            output.push(tempoForVoice(ordered[state.next++]));
        }
        voice.splice(0, voice.length, ...output);
        timelines.set(key, state);
    });
}

/**
 * Builds the 17-block start preamble for one staff entry:
 * start, print, setturtlename2, meter, setkey2, settimbre, hidden.
 *
 * @param {number} blockId - Current block ID counter.
 * @param {object} staff - The staff object from the parsed tune.
 * @param {string} title - The tune title as written.
 * @param {string} instruction - The instrument name (lowercased).
 * @param {number} voiceNumber - The voice number shown on the imported turtle.
 * @returns {{ startBlock: Array, newBlockId: number }}
 */
// A staff's meter as a numerator and denominator. abcjs spells M:C and M:C| as
// named types with no value to read a number out of, so they are named here; every
// other meter carries one.
const _ABC_NAMED_METERS = {
    common_time: { num: 4, den: 4 },
    cut_time: { num: 2, den: 2 }
};

function _meterOf(staff) {
    const meter = staff?.meter;
    const named = _ABC_NAMED_METERS[meter?.type];
    if (named !== undefined) return named;
    const values = meter?.value;
    if (!values?.length) return { num: 4, den: 4 };

    let num = 0;
    let den = 1;
    for (const value of values) {
        // abcjs keeps the separators in additive numerators and allows dots as well as pluses.
        const beats = String(value?.num)
            .split(/[+.]/)
            .reduce((total, part) => total + Number(part), 0);
        if (values.length === 1) return { num: beats || 4, den: Number(value?.den) || 4 };

        // abcjs counts a component without a slash in whole notes.
        const unit = Number(value?.den ?? 1);

        if (!Number.isSafeInteger(beats) || beats < 1 || !Number.isSafeInteger(unit) || unit < 1) {
            return { num: 4, den: 4 };
        }
        const common = (den / GCD(den, unit)) * unit;
        num = num * (common / den) + beats * (common / unit);
        den = common;
        if (!Number.isSafeInteger(num) || !Number.isSafeInteger(den)) return { num: 4, den: 4 };
    }

    // Meter uses equal beats and accepts at most 16. Keep the common subdivision
    // when possible, and use larger equal beats when needed to preserve the bar length.
    const divisor = num > 16 ? GCD(num, den) : 1;
    return { num: num / divisor, den: den / divisor };
}

/**
 * The pickup a voice starts with: a first bar shorter than the meter's, with more music
 * after it. abcjs has tune.getPickupLength(), but it reads the bar length its own way, so
 * this measures against the same meter the voice's meter block is built from, and counts
 * time the way the voice is played.
 * @param {Array} voice - the voice's elements across all its lines, each line's meter
 *   change included as a meter element
 * @param {{num: number, den: number}} meter - the voice's meter
 * @returns {?Array<number>} the pickup as [numerator, denominator], or null if the first
 *   bar is full, there is no bar line to end it, or nothing follows it
 */
function _pickupOf(voice, meter) {
    let barLength = meter.num / meter.den;
    const state = { position: 0, tuplet: null };
    // A note or rest, as opposed to a spacer (y), which only adds space on the page.
    const written = element => element.el_type === "note" && !_isSpacer(element);
    for (const [index, element] of voice.entries()) {
        // A meter set before the first note is the meter of the first bar.
        if (element.el_type === "meter" && state.position <= 1e-8) {
            const opening = _meterOf({ meter: element });
            barLength = opening.num / opening.den;
        }
        if (element.el_type === "bar") {
            // A bar line before any note, such as an opening |:, doesn't end the first bar.
            if (state.position <= 1e-8) continue;
            // A tune that is one short bar has no full bar for a pickup to lead into.
            const followed = voice.slice(index + 1).some(written);
            const short = barLength - state.position > 1e-8;
            return short && followed ? toFraction(state.position) : null;
        }
        _advancePosition(state, element);
    }
    return null;
}

function _tempoOf(tempo) {
    if (!Number.isFinite(tempo?.bpm) || tempo.bpm <= 0 || tempo.suppressBpm) return null;
    // An ABC tempo may define its beat as a sum, such as Q:1/4 1/8=60.
    const beatValue = tempo.duration?.reduce((total, value) => total + value, 0);
    if (!Number.isFinite(beatValue) || beatValue <= 0) return null;
    return { bpm: tempo.bpm, duration: toFraction(beatValue) };
}

// An abcjs key as the root notename and modename a setkey2 block takes.
function _keyNamesOf(key) {
    // K:none has no key signature, which reads the same as C major.
    if (key.root === "none") {
        return { root: "C", mode: "major" };
    }
    if (_ABC_BAGPIPE_KEYS.includes(key.root)) {
        return { root: "A", mode: "mixolydian" };
    }
    return {
        root: key.root + (_ABC_KEY_ACC_SUFFIX[key.acc] || ""),
        mode: _ABC_MODE_MAP[key.mode] || "major"
    };
}

// Makes key the voice's key and adds a setkey2 block to a segment, followed by a
// hidden block like a note, so it chains into the segment the same way notes do.
// Meter blocks do the same. Adds nothing when the root and mode are unchanged.
function _createKeyBlocks(key, blockId, actionBlock, staffRecord) {
    const previous = _keyNamesOf(staffRecord.keySignature);
    staffRecord.keySignature = key;
    const { root, mode } = _keyNamesOf(key);
    if (root === previous.root && mode === previous.mode) {
        return 0;
    }
    actionBlock.push(
        [blockId, "setkey2", 0, 0, [blockId - 1, blockId + 1, blockId + 2, blockId + 3]],
        [blockId + 1, ["notename", { value: root }], 0, 0, [blockId]],
        [blockId + 2, ["modename", { value: mode }], 0, 0, [blockId]],
        [blockId + 3, "hidden", 0, 0, [blockId, blockId + 4]]
    );
    return 4;
}

// Adds nothing when the voice is already in this meter.
function _createMeterBlocks(meter, blockId, actionBlock, staffRecord) {
    if (meter.num === staffRecord.meterNum && meter.den === staffRecord.meterDen) {
        return 0;
    }
    staffRecord.meterNum = meter.num;
    staffRecord.meterDen = meter.den;
    actionBlock.push(
        [blockId, "meter", 0, 0, [blockId - 1, blockId + 1, blockId + 2, blockId + 5]],
        [blockId + 1, ["number", { value: meter.num }], 0, 0, [blockId]],
        [blockId + 2, "divide", 0, 0, [blockId, blockId + 3, blockId + 4]],
        [blockId + 3, ["number", { value: 1 }], 0, 0, [blockId + 2]],
        [blockId + 4, ["number", { value: meter.den }], 0, 0, [blockId + 2]],
        [blockId + 5, "hidden", 0, 0, [blockId, blockId + 6]]
    );
    return 6;
}

function _createAbcTempoBlocks(element, blockId, actionBlock) {
    const tempo = _tempoOf(element);
    if (!tempo) return 0;
    actionBlock.push(
        [blockId, "setbpm3", 0, 0, [blockId - 1, blockId + 1, blockId + 2, blockId + 5]],
        [blockId + 1, ["number", { value: tempo.bpm }], 0, 0, [blockId]],
        [blockId + 2, "divide", 0, 0, [blockId, blockId + 3, blockId + 4]],
        [blockId + 3, ["number", { value: tempo.duration[0] }], 0, 0, [blockId + 2]],
        [blockId + 4, ["number", { value: tempo.duration[1] }], 0, 0, [blockId + 2]],
        [blockId + 5, "hidden", 0, 0, [blockId, blockId + 6]]
    );
    return 6;
}

// Match the volume levels used by the MusicXML importer.
const _ABC_DYNAMIC_VOLUMES = { pp: 20, p: 35, mp: 50, mf: 65, f: 80, ff: 100 };

function _createAbcVolumeBlocks(blockId, volume, instrument, actionBlock) {
    actionBlock.push(
        [blockId, "setsynthvolume", 0, 0, [blockId - 1, blockId + 1, blockId + 2, blockId + 3]],
        [blockId + 1, ["voicename", { value: instrument }], 0, 0, [blockId]],
        [blockId + 2, ["number", { value: volume }], 0, 0, [blockId]],
        [blockId + 3, "hidden", 0, 0, [blockId, blockId + 4]]
    );
    return 4;
}

function _buildStartBlock(blockId, staff, title, instruction, voiceNumber, tempo, pickup) {
    const { root: keyRoot, mode: keyMode } = _keyNamesOf(staff.key);
    const meter = _meterOf(staff);
    // After the key come the optional pickup, then the optional tempo, then the timbre.
    const pickupId = blockId + 14;
    const tempoId = pickupId + (pickup ? 5 : 0);
    const timbreId = tempoId + (tempo ? 6 : 0);
    const beforeTempoId = pickup ? pickupId + 4 : blockId + 11;
    const beforeTimbreId = tempo ? tempoId + 5 : beforeTempoId;

    const startBlock = [
        [blockId, ["start", { collapsed: false }], 100, 100, [null, blockId + 1, null]],
        [blockId + 1, "print", 0, 0, [blockId, blockId + 2, blockId + 3]],
        [blockId + 2, ["text", { value: title }], 0, 0, [blockId + 1]],
        [blockId + 3, "setturtlename2", 0, 0, [blockId + 1, blockId + 4, blockId + 5]],
        [blockId + 4, ["text", { value: `Voice ${voiceNumber} ` }], 0, 0, [blockId + 3]],
        [blockId + 5, "meter", 0, 0, [blockId + 3, blockId + 6, blockId + 7, blockId + 10]],
        [blockId + 6, ["number", { value: meter.num }], 0, 0, [blockId + 5]],
        [blockId + 7, "divide", 0, 0, [blockId + 5, blockId + 8, blockId + 9]],
        [blockId + 8, ["number", { value: 1 }], 0, 0, [blockId + 7]],
        [blockId + 9, ["number", { value: meter.den }], 0, 0, [blockId + 7]],
        [blockId + 10, "vspace", 0, 0, [blockId + 5, blockId + 11]],
        [blockId + 11, "setkey2", 0, 0, [blockId + 10, blockId + 12, blockId + 13, blockId + 14]],
        [blockId + 12, ["notename", { value: keyRoot }], 0, 0, [blockId + 11]],
        [blockId + 13, ["modename", { value: keyMode }], 0, 0, [blockId + 11]],
        // Connection to first nameddo is resolved during finalization.
        [timbreId, "settimbre", 0, 0, [beforeTimbreId, timbreId + 1, null, timbreId + 2]],
        [timbreId + 1, ["voicename", { value: instruction }], 0, 0, [timbreId]],
        [timbreId + 2, "hidden", 0, 0, [timbreId, null]]
    ];

    if (pickup) {
        startBlock.splice(
            14,
            0,
            [pickupId, "pickup", 0, 0, [blockId + 11, pickupId + 1, pickupId + 4]],
            [pickupId + 1, "divide", 0, 0, [pickupId, pickupId + 2, pickupId + 3]],
            [pickupId + 2, ["number", { value: pickup[0] }], 0, 0, [pickupId + 1]],
            [pickupId + 3, ["number", { value: pickup[1] }], 0, 0, [pickupId + 1]],
            [pickupId + 4, "vspace", 0, 0, [pickupId, tempoId]]
        );
    }

    if (tempo) {
        startBlock.splice(
            pickup ? 19 : 14,
            0,
            [tempoId, "setbpm3", 0, 0, [beforeTempoId, tempoId + 1, tempoId + 2, tempoId + 5]],
            [tempoId + 1, ["number", { value: tempo.bpm }], 0, 0, [tempoId]],
            [tempoId + 2, "divide", 0, 0, [tempoId, tempoId + 3, tempoId + 4]],
            [tempoId + 3, ["number", { value: tempo.duration[0] }], 0, 0, [tempoId + 2]],
            [tempoId + 4, ["number", { value: tempo.duration[1] }], 0, 0, [tempoId + 2]],
            [tempoId + 5, "vspace", 0, 0, [tempoId, timbreId]]
        );
    }

    return { startBlock, newBlockId: blockId + startBlock.length };
}

/**
 * Records the segment range of a repeat. Lines are split at repeat bars, so
 * the bar sits between the last segment built and the next one.
 *
 * A :| with no |: repeats from the end of the previous repeat or from the
 * start of the tune, and :: ends one repeat and starts the next.
 *
 * @param {string} type - A bar type from _ABC_REPEAT_BARS.
 * @param {object} staffRecord - The localized staff record (mutated in place).
 */
function _handleRepeatBar(type, staffRecord, startEnding) {
    const next = staffRecord.baseBlocks.length;
    if (type !== "bar_left_repeat") {
        const start = staffRecord.repeatStart ?? staffRecord.repeatFrom;
        if (String(startEnding) === "3") {
            // A `:|3` closes a repeat and starts a third ending. The third ending
            // belongs to the same volta group as the first and the second, so the
            // repeat that closed with `:|2` keeps its plain repeat too.
            for (const index of staffRecord.voltaGroup) {
                staffRecord.repeatArray[index].thirdEnding = true;
            }
        }
        if (start < next) {
            // A first ending inside this repeat means the repeat cannot play one
            // body twice: each pass ends with a different segment. The ending has
            // to belong to this repeat, which it does only when it starts at or
            // after the repeat does; an ending seen before it is someone else's.
            const firstEnding =
                staffRecord.endingStart !== null &&
                staffRecord.endingStart >= start &&
                staffRecord.endingStart < next &&
                (startEnding === undefined || String(startEnding) === "2")
                    ? staffRecord.endingStart
                    : null;
            const previous = staffRecord.repeatArray[staffRecord.repeatArray.length - 1];
            staffRecord.repeatArray.push({
                start,
                end: next - 1,
                tempo:
                    staffRecord.repeatStart === null
                        ? staffRecord.repeatFromTempo
                        : staffRecord.repeatStartTempo,
                // Only two endings can be played this way; a third one falls back
                // to the plain repeat so the workspace keeps its shape. The `|3`
                // may sit before this bar, and a `:|3` carries it on the bar, so
                // the repeat reads the pending marker as well as its own.
                thirdEnding: staffRecord.thirdEndingPending === true || String(startEnding) === "3",
                // A `:|` with no `|:` in front of it closes the second ending of
                // the repeat before it instead of starting a repeat of its own, so
                // `|: C D |1 E F :|2 G A :|` plays the second ending once. A third
                // ending can still arrive on a later line and needs this range as
                // the plain repeat it falls back to, so the record is kept and
                // _finalizeStaffBlocks decides once the whole group is known.
                closesSecondEnding:
                    staffRecord.repeatStart === null &&
                    staffRecord.secondEndingClosed !== true &&
                    previous !== undefined &&
                    previous.endings !== null &&
                    previous.endings !== undefined &&
                    previous.thirdEnding !== true &&
                    previous.endings.secondStart === start,
                endings:
                    firstEnding === null
                        ? null
                        : {
                              firstStart: firstEnding,
                              secondStart: staffRecord.secondEndingStart ?? next
                          }
            });
            staffRecord.voltaGroup.push(staffRecord.repeatArray.length - 1);
            // A closing bar that opens a second ending leaves it open from here.
            if (firstEnding !== null) {
                staffRecord.secondEndingClosed = false;
            }
        }
        // The endings just recorded belong to the repeat that closed here, and
        // none of them can carry over to the next repeat.
        staffRecord.secondEndingStart = null;
        staffRecord.endingStart = null;
        staffRecord.thirdEndingPending = false;
        staffRecord.repeatFrom = next;
        staffRecord.repeatFromTempo = staffRecord.currentTempo;
        // `::` also opens the next repeat, so the volta group of the repeat it
        // closed ends here: a later `|3` belongs to the new group.
        if (type === "bar_dbl_repeat") {
            staffRecord.voltaGroup = [];
        }
    } else {
        // A repeat that opens here forgets any ending seen before it, including
        // a second ending written on a line of its own and a third ending that
        // belonged to the repeat before it.
        staffRecord.endingStart = null;
        staffRecord.secondEndingStart = null;
        staffRecord.secondEndingClosed = false;
        staffRecord.thirdEndingPending = false;
        staffRecord.voltaGroup = [];
    }
    staffRecord.repeatStart = type === "bar_right_repeat" ? null : next;
    staffRecord.repeatStartTempo = staffRecord.currentTempo;
}

/**
 * Turns the notes collected so far into an action block called by a nameddo
 * block. The nameddo blocks are linked into the start stack later, in
 * _finalizeStaffBlocks. Does nothing when no notes were collected.
 *
 * @param {Array} actionBlock - Note blocks of the segment (mutated in place).
 * @param {number} blockId - Current block ID counter.
 * @param {number} voiceNumber - The voice number shown on the imported turtle.
 * @param {object} staffRecord - The localized staff record (mutated in place).
 * @returns {number} newBlockId
 */
function _closeSegment(actionBlock, blockId, voiceNumber, staffRecord) {
    if (actionBlock.length === 0) {
        return blockId;
    }

    // Update the newnote connection with hidden
    actionBlock[0][4][0] = blockId + 3;
    actionBlock[actionBlock.length - 1][4][1] = null;

    const lineLabel = `V: ${voiceNumber} Line ${staffRecord.baseBlocks.length + 1}`;

    // Add the nameddo action text and hidden block for each line
    actionBlock.push(
        [blockId, ["nameddo", { value: lineLabel }], 0, 0, [null, null]],
        [
            blockId + 1,
            ["action", { collapsed: false }],
            100,
            100,
            [null, blockId + 2, blockId + 3, null]
        ],
        [blockId + 2, ["text", { value: lineLabel }], 0, 0, [blockId + 1]],
        [blockId + 3, "hidden", 0, 0, [blockId + 1, actionBlock[0][0]]]
    ); // blockid of topaction block

    staffRecord.nameddoIds.push(blockId);
    staffRecord.baseBlocks.push([actionBlock]);

    return blockId + 4;
}

/**
 * Processes one voice: iterates all elements, builds pitch blocks for notes,
 * setkey2 and meter blocks for key and meter changes, and updates repeat
 * markers for bars. The notes become one action block per
 * stretch between repeat bars, so a repeat can start or end mid-line.
 * Voices that produced no note blocks add nothing.
 *
 * Tuplet ratios are tracked per voice and retained across staff lines.
 *
 * @param {Array} voice - The voice element array.
 * @param {number} blockId - Current block ID counter.
 * @param {object} staff - The staff object.
 * @param {number} voiceNumber - The voice number shown on the imported turtle.
 * @param {object} staffRecord - The localized staff record (mutated in place).
 * @param {number} voiceIdx - The voice's index within the staff.
 * @returns {number} newBlockId
 */
function _processVoice(voice, blockId, staff, voiceNumber, staffRecord, voiceIdx) {
    const tuplets = staffRecord.tuplets;
    // abcjs keeps octave-transposing clefs separate from the written pitches.
    // A -16/+16 suffix transposes by two octaves.
    const octaveShifts = { "-8": -1, "+8": 1, "-16": -2, "+16": 2 };
    const clefShift = clef => octaveShifts[clef?.type?.match(/[+-](?:8|16)$/)?.[0]] ?? 0;
    let octaveShift = clefShift(staff.clef);
    // An inline accidental holds for the same pitch until the next bar line,
    // but abcjs only sets it on the note that carries the mark. A bar can run
    // across staff lines, so the state lives on the staff record per voice.
    const barAccidentals = staffRecord.barAccidentals;
    if (!barAccidentals[voiceIdx]) {
        barAccidentals[voiceIdx] = {};
    }
    let actionBlock = [];
    let slur = null;
    // abcjs gives each line the key it starts in, and a [K:] inside the line
    // as a key element that holds from there on. A K: line inside one voice's
    // music changes the line's key without a key element, so compare it here.
    blockId += _createKeyBlocks(staff.key, blockId, actionBlock, staffRecord);

    // A line that starts in a new meter carries it on the staff, not as an element.
    if (staff.meter) {
        blockId += _createMeterBlocks(_meterOf(staff), blockId, actionBlock, staffRecord);
    }

    voice.forEach(element => {
        if (element.el_type === "note") {
            if (element?.startTriplet !== null && element?.startTriplet !== undefined) {
                // abcjs supplies the ratio, including explicit p:q:r tuplets.
                // Apply it to each written duration, independently of the meter.
                tuplets[voiceIdx] = {
                    multiplier: element.tripletMultiplier ?? 1,
                    remaining: element.tripletR ?? element.startTriplet
                };
            }

            for (const decoration of element.decoration || []) {
                if (Object.prototype.hasOwnProperty.call(_ABC_DYNAMIC_VOLUMES, decoration)) {
                    blockId += _createAbcVolumeBlocks(
                        blockId,
                        _ABC_DYNAMIC_VOLUMES[decoration],
                        staffRecord.instrument,
                        actionBlock
                    );
                }
            }

            if (_isSpacer(element)) return;

            if (staffRecord.slurEdges.starts.has(element)) {
                slur = _createSlurBlocks(blockId, actionBlock);
                blockId += 5;
            }

            // Every note of a chord ([CEG]) is played, each with its own
            // carried accidental; reading pitches[0] alone kept just the first.
            const chord = element.pitches ?? [];
            const accidentals = chord.map(pitch => {
                if (pitch.accidental) {
                    barAccidentals[voiceIdx][pitch.pitch] = pitch.accidental;
                    return pitch.accidental;
                }
                return barAccidentals[voiceIdx][pitch.pitch];
            });

            const addNote = noteId => {
                if (!element.sharedTempoSplit) {
                    return _createPitchBlocks(
                        chord,
                        noteId,
                        element.duration * (tuplets[voiceIdx]?.multiplier ?? 1),
                        staffRecord.keySignature,
                        actionBlock,
                        accidentals,
                        octaveShift,
                        _abcLyricTexts(element)
                    );
                }
                let nextId = noteId;
                let tie;
                if (chord.length > 0) {
                    tie = [nextId, "tie", 0, 0, [nextId - 1, nextId + 1, null]];
                    actionBlock.push(tie);
                    nextId++;
                }
                let elapsed = 0;
                for (const change of element.sharedTempoSplit.changes) {
                    const noteStart = actionBlock.length;
                    nextId += _createPitchBlocks(
                        chord,
                        nextId,
                        change.duration - elapsed,
                        staffRecord.keySignature,
                        actionBlock,
                        accidentals,
                        octaveShift,
                        elapsed === 0 ? _abcLyricTexts(element) : undefined
                    );
                    if (tie && elapsed > 0) {
                        actionBlock[noteStart][1][1].abcTempoContinuation = true;
                    }
                    nextId += _createAbcTempoBlocks(change.tempo, nextId, actionBlock);
                    staffRecord.currentTempo = _tempoOf(change.tempo) ?? staffRecord.currentTempo;
                    elapsed = change.duration;
                }
                nextId += _createPitchBlocks(
                    chord,
                    nextId,
                    element.sharedTempoSplit.totalDuration - elapsed,
                    staffRecord.keySignature,
                    actionBlock,
                    accidentals,
                    octaveShift
                );
                if (tie) {
                    actionBlock[actionBlock.length - 1][4][1] = null;
                    tie[4][2] = nextId;
                    actionBlock.push([nextId, "hidden", 0, 0, [tie[0], nextId + 1]]);
                    nextId++;
                }
                return nextId - noteId;
            };
            // Keep the articulation around the entire note, including tempo splits. A rest
            // has none.
            const isMarked = mark => chord.length > 0 && element.decoration?.includes(mark);
            const addArticulated = isMarked("staccato")
                ? noteId => _createStaccatoBlocks(noteId, actionBlock, addNote)
                : addNote;
            blockId += isMarked("accent")
                ? _createAccentBlocks(blockId, actionBlock, addArticulated)
                : addArticulated(blockId);

            if (tuplets[voiceIdx]) {
                // abcjs can omit endTriplet when the group crosses a staff line.
                tuplets[voiceIdx].remaining--;
                if (element.endTriplet || tuplets[voiceIdx].remaining === 0) {
                    tuplets[voiceIdx] = null;
                }
            }

            if (staffRecord.slurEdges.ends.has(element)) {
                _endSlurBlock(slur, blockId, actionBlock);
                blockId += 1;
                // The slur is finished: a later ending boundary must not close it
                // again and reopen a slur that nothing ends.
                slur = null;
            }
        } else if (element.el_type === "bar") {
            barAccidentals[voiceIdx] = {};
            if (_ABC_REPEAT_BARS.includes(element.type)) {
                blockId = _closeSegment(actionBlock, blockId, voiceNumber, staffRecord);
                actionBlock = [];
                _handleRepeatBar(element.type, staffRecord, element.startEnding);
            } else if (element.startEnding !== undefined) {
                // An ending starts its own segment, so the notes before it can play
                // on both passes and the endings can swap. It can begin a line, with
                // no segment open at all, and that boundary still has to be recorded.
                if (actionBlock.length > 0) {
                    if (slur) {
                        _endSlurBlock(slur, blockId, actionBlock);
                        blockId += 1;
                    }
                    blockId = _closeSegment(actionBlock, blockId, voiceNumber, staffRecord);
                    actionBlock = [];
                }
                // A slur that runs across the boundary belongs to neither ending
                // whole: it closes here and opens again on the other side.
                if (slur) {
                    slur = _createSlurBlocks(blockId, actionBlock);
                    blockId += 5;
                }
                if (String(element.startEnding) === "3") {
                    // A third ending cannot be played by alternating segments, so
                    // the repeat that just closed keeps its plain repeat. A plain
                    // `|3` can come before the repeat bar that closes the repeat,
                    // so the marker is held for the next record as well.
                    staffRecord.thirdEndingPending = true;
                    for (const index of staffRecord.voltaGroup) {
                        staffRecord.repeatArray[index].thirdEnding = true;
                    }
                } else if (staffRecord.endingStart === null) {
                    staffRecord.endingStart = staffRecord.baseBlocks.length;
                } else if (
                    String(element.startEnding) === "2" &&
                    staffRecord.secondEndingStart === null
                ) {
                    // `|1 ... |2 ... :|` marks the second ending on a plain bar,
                    // not on the repeat bar, so its segment starts here.
                    staffRecord.secondEndingStart = staffRecord.baseBlocks.length;
                    staffRecord.secondEndingClosed = false;
                }
            }
            // A bar that ends an ending closes the second ending that was open, so a
            // later repeat bar starts a repeat of its own instead of folding into it.
            // ABCJS marks every closing bar this way, `||` and `::` included.
            if (element.endEnding === true && String(element.startEnding) !== "2") {
                staffRecord.secondEndingClosed = true;
            }
        } else if (element.el_type === "clef") {
            octaveShift = clefShift(element);
        } else if (element.el_type === "key") {
            blockId += _createKeyBlocks(element, blockId, actionBlock, staffRecord);
        } else if (element.el_type === "meter") {
            blockId += _createMeterBlocks(
                _meterOf({ meter: element }),
                blockId,
                actionBlock,
                staffRecord
            );
        } else if (element.el_type === "tempo") {
            blockId += _createAbcTempoBlocks(element, blockId, actionBlock);
            staffRecord.currentTempo = _tempoOf(element) ?? staffRecord.currentTempo;
        }
    });

    return _closeSegment(actionBlock, blockId, voiceNumber, staffRecord);
}

/**
 * Links the nameddo blocks under settimbre, wrapping each repeat range in a
 * repeat block, then flattens and pushes the complete staff block data into finalBlock.
 *
 * @param {object} staffRecord - The localized staff record (mutated in place).
 * @param {number} blockId - Current block ID counter.
 * @param {Array} finalBlock - The output block array (mutated in place).
 * @returns {number} newBlockId
 */
function _finalizeStaffBlocks(staffRecord, blockId, finalBlock, importId) {
    // Validate that the staff has sufficient block data for linking.
    // Staves with no notes or incomplete structures from certain
    // ABC notation inputs can cause crashes when accessing nested
    // array elements without bounds checking.
    if (
        !staffRecord.baseBlocks ||
        staffRecord.baseBlocks.length === 0 ||
        !staffRecord.baseBlocks[0] ||
        !staffRecord.baseBlocks[0][0] ||
        staffRecord.baseBlocks[0][0].length < 4 ||
        staffRecord.startBlock.length < 3 ||
        !staffRecord.nameddoIds ||
        staffRecord.nameddoIds.length === 0
    ) {
        finalBlock.push(...staffRecord.startBlock);
        return blockId;
    }

    // Play the segments in order under settimbre, with each repeat range
    // wrapped in a repeat block that plays it twice.
    const segments = staffRecord.baseBlocks.map(
        ([actionBlock]) => actionBlock[actionBlock.length - 4]
    );
    const stack = [];
    let next = 0;
    const repeatRecords = staffRecord.repeatArray;
    // A record marked as closing a second ending folds into the second ending of
    // the record before it when that one still alternates its endings, so the
    // ending plays once. When it does not, the record plays as the plain repeat it
    // was, which is what a third ending later in the group needs.
    const mergedEnding = new Set();
    for (let idx = 1; idx < repeatRecords.length; idx++) {
        const record = repeatRecords[idx];
        const previous = repeatRecords[idx - 1];
        if (
            record.closesSecondEnding === true &&
            // A record with endings of its own is a repeat in its own right, and
            // folding it away would leave its endings attached to a linked block.
            !record.endings &&
            previous.thirdEnding !== true &&
            previous.endings &&
            previous.endings.secondStart === record.start
        ) {
            mergedEnding.add(idx);
        }
    }
    // Set when the record just played took the second ending of the next one into
    // its own pass, so that record has nothing left to play.
    let mergedEndingPlayed = false;
    for (let recordIdx = 0; recordIdx < repeatRecords.length; recordIdx++) {
        const { start, end, tempo, endings } = repeatRecords[recordIdx];
        if (mergedEndingPlayed) {
            mergedEndingPlayed = false;
            continue;
        }
        stack.push(...segments.slice(next, start));

        // A repeat with a first ending cannot play one body twice: the shared notes
        // play once with each ending. Where the second ending ends is where the next
        // repeat record starts, or the end of the staff when nothing follows.
        let nextRecordIdx = recordIdx + 1;
        while (nextRecordIdx < repeatRecords.length && mergedEnding.has(nextRecordIdx)) {
            nextRecordIdx += 1;
        }
        const endingsEnd =
            nextRecordIdx < repeatRecords.length
                ? Math.min(repeatRecords[nextRecordIdx].start, segments.length)
                : segments.length;
        // An empty second ending ("|: C D |1 E F :|2 |]") has no segment of its
        // own, so it ends where it starts. A third ending keeps the plain repeat,
        // because two segments cannot carry three endings.
        const thirdEnding = repeatRecords[recordIdx].thirdEnding === true;
        const emptySecondEnding =
            endings !== null &&
            endings !== undefined &&
            endings.secondStart === endingsEnd &&
            !thirdEnding;
        const rangeHasChanges = staffRecord.baseBlocks
            .slice(start, end + 1)
            .some(([blocks]) =>
                blocks.some(block => block[1] === "setsynthvolume" || block[1] === "setbpm3")
            );
        if (
            endings &&
            !rangeHasChanges &&
            !thirdEnding &&
            (endingsEnd > endings.secondStart || emptySecondEnding)
        ) {
            const common = segments.slice(start, endings.firstStart);
            // The first ending ends where the second one starts: with `|2` on a
            // plain bar that is before the repeat bar, not at it.
            const firstEnding = segments.slice(
                endings.firstStart,
                Math.min(end + 1, endings.secondStart)
            );
            const secondEnding = segments.slice(endings.secondStart, endingsEnd);
            // The shared notes play twice, and one nameddo block can only point at
            // one following block, so the second pass needs its own copies. Each
            // copy gets its own label so the loader's action renaming cannot
            // rewrite the original's name through a shared array.
            const secondPass = common.map(nameddo => {
                const copy = [
                    blockId,
                    [nameddo[1][0], { ...nameddo[1][1] }],
                    nameddo[2],
                    nameddo[3],
                    [null, null]
                ];
                staffRecord.repeatBlock.push(copy);
                blockId += 1;
                return copy;
            });
            stack.push(...common, ...firstEnding, ...secondPass, ...secondEnding);
            next = endingsEnd;
            mergedEndingPlayed = mergedEnding.has(recordIdx + 1);
            continue;
        }

        const hasVolumeChange = staffRecord.baseBlocks
            .slice(start, end + 1)
            .some(([blocks]) => blocks.some(block => block[1] === "setsynthvolume"));
        let volumeBox;
        if (hasVolumeChange) {
            volumeBox = `abc repeat volume ${importId} ${staffRecord.voiceNumber} ${start}`;
            const capture = [
                blockId,
                ["storein2", { value: volumeBox }],
                0,
                0,
                [null, blockId + 1, null]
            ];
            staffRecord.repeatBlock.push(
                capture,
                [blockId + 1, "synthvolumefactor", 0, 0, [blockId, blockId + 2]],
                [blockId + 2, ["voicename", { value: staffRecord.instrument }], 0, 0, [blockId + 1]]
            );
            stack.push(capture);
            blockId += 3;
        }
        const hasTempoChange = staffRecord.baseBlocks
            .slice(start, end + 1)
            .some(([blocks]) => blocks.some(block => block[1] === "setbpm3"));
        let tempoBox;
        if (hasTempoChange && !tempo) {
            tempoBox = `abc repeat tempo ${importId} ${staffRecord.voiceNumber} ${start}`;
            const capture = [
                blockId,
                ["storein2", { value: tempoBox }],
                0,
                0,
                [null, blockId + 1, null]
            ];
            staffRecord.repeatBlock.push(capture, [blockId + 1, "bpmfactor", 0, 0, [blockId]]);
            stack.push(capture);
            blockId += 2;
        }
        const repeat = [blockId, "repeat", 0, 0, [null, blockId + 1, null, null]];
        const count = [blockId + 1, ["number", { value: 2 }], 0, 0, [blockId]];
        staffRecord.repeatBlock.push(repeat, count);
        const repeatedSegments = segments.slice(start, end + 1);
        const resetFlows = [];
        if (hasVolumeChange) {
            const reset = [];
            blockId += 2;
            _createAbcVolumeBlocks(blockId, 50, staffRecord.instrument, reset);
            reset[2][1] = ["namedbox", { value: volumeBox }];
            staffRecord.repeatBlock.push(...reset);
            resetFlows.push(reset);
            blockId += reset.length;
        } else {
            blockId += 2;
        }
        if (hasTempoChange) {
            const reset = [];
            _createAbcTempoBlocks(
                tempo
                    ? { bpm: tempo.bpm, duration: [tempo.duration[0] / tempo.duration[1]] }
                    : { bpm: 90, duration: [1 / 4] },
                blockId,
                reset
            );
            if (tempoBox) reset[1][1] = ["namedbox", { value: tempoBox }];
            staffRecord.repeatBlock.push(...reset);
            resetFlows.push(reset);
            blockId += reset.length;
        }
        _chainBlocks([...resetFlows.map(reset => reset[0]), ...repeatedSegments], repeat, 2);
        resetFlows.forEach((reset, index) => {
            const nextBlock = resetFlows[index + 1]?.[0] || repeatedSegments[0];
            reset[0][4][3] = reset[reset.length - 1][0];
            reset[reset.length - 1][4][1] = nextBlock[0];
            nextBlock[4][0] = reset[reset.length - 1][0];
        });
        stack.push(repeat);
        next = end + 1;
    }
    stack.push(...segments.slice(next));
    _chainBlocks(stack, staffRecord.startBlock[staffRecord.startBlock.length - 3], 2);

    const lineBlock = staffRecord.baseBlocks.reduce((acc, curr) => acc.concat(curr), []);
    // Flatten the multidimensional array
    const flattenedLineBlock = lineBlock.flat();

    finalBlock.push(...staffRecord.startBlock);
    finalBlock.push(...flattenedLineBlock);
    finalBlock.push(...staffRecord.repeatBlock);

    return blockId;
}

/**
 * Attaches parseABC to the activity instance.
 *
 * The parseABC function converts ABC notation to Music Blocks
 * and is able to convert almost all the ABC notation to Music
 * Blocks. However, the following aspects need work:
 *
 * Hammers, pulls, and sliding offs grace notes (breaking the
 * conversion) Alternate endings (not failing but not showing
 * correctly) and DS al coda Bass voicing (failing)
 *
 * @param {object} activityInstance - The activity instance.
 */
let abcImportId = 0;
const setupActivityAbcParser = activityInstance => {
    activityInstance.parseABC = async function (tune) {
        const importId = `${Date.now()}-${Math.random().toString(36).slice(2)}-${++abcImportId}`;
        const voiceBlocks = [];
        let blockId = 0;
        let voiceNumber = 0;
        const title = (tune.metaText?.title ?? "title").toString();
        const instruction = (tune.metaText?.instruction ?? "guitar").toString().toLowerCase();
        const tempo = _tempoOf(tune.metaText?.tempo);

        const organizedStaffs = _organizeStaffs(tune.lines ?? []);
        _shareTempoChanges(organizedStaffs);
        Object.keys(organizedStaffs).forEach(staffIdx => {
            const staffVoices = new Map();
            const lines = organizedStaffs[staffIdx].arrangedBlocks;
            // A voice's first bar can run on to its next line, so read it across them all,
            // with the meter a line starts with, if it changes there.
            const voiceAcrossLines = voiceIdx =>
                lines.flatMap(line => [
                    ...(line.meter ? [{ el_type: "meter", ...line.meter }] : []),
                    ...(line.voices[voiceIdx] ?? [])
                ]);
            lines.forEach(staff => {
                staff.voices.forEach((voice, voiceIdx) => {
                    if (!staffVoices.has(voiceIdx)) {
                        voiceNumber += 1;
                        const staffMeter = _meterOf(staff);
                        const { startBlock, newBlockId } = _buildStartBlock(
                            blockId,
                            staff,
                            title,
                            instruction,
                            voiceNumber,
                            tempo,
                            _pickupOf(voiceAcrossLines(voiceIdx), staffMeter)
                        );
                        staffVoices.set(voiceIdx, {
                            voiceNumber,
                            instrument: instruction,
                            meterNum: staffMeter.num,
                            meterDen: staffMeter.den,
                            keySignature: staff.key,
                            baseBlocks: [],
                            startBlock,
                            repeatBlock: [],
                            repeatArray: [],
                            // Indices into repeatArray of the repeats closed since the
                            // repeat group opened, so a third ending marks its own group only.
                            voltaGroup: [],
                            repeatStart: null,
                            repeatFrom: 0,
                            endingStart: null,
                            secondEndingStart: null,
                            // Set once a bar ends the open second ending, so a later
                            // repeat bar does not fold into an ending that is over.
                            secondEndingClosed: false,
                            thirdEndingPending: false,
                            currentTempo: tempo,
                            repeatFromTempo: tempo,
                            repeatStartTempo: null,
                            nameddoIds: [],
                            barAccidentals: [],
                            tuplets: [],
                            slurEdges: _slurEdgesOf(lines.map(line => line.voices[voiceIdx] ?? []))
                        });
                        voiceBlocks.push(staffVoices.get(voiceIdx));
                        blockId = newBlockId;
                    }

                    const voiceRecord = staffVoices.get(voiceIdx);
                    blockId = _processVoice(
                        voice,
                        blockId,
                        staff,
                        voiceRecord.voiceNumber,
                        voiceRecord,
                        voiceIdx
                    );
                });
            });
        });

        const finalBlock = [];
        voiceBlocks.forEach(voiceRecord => {
            blockId = _finalizeStaffBlocks(voiceRecord, blockId, finalBlock, importId);
        });

        // Blocks.loadNewBlocks() reads every connection as a position in this array, not as
        // the id in each block's [0]. Ids are handed out in one reading pass across all the
        // voices and are gapless, but a voice's blocks are only added to finalBlock when that
        // voice is finished, so a repeat in an earlier voice, or two voices sharing a staff
        // over several lines, puts blocks out of id order. Sorting by id lines position up
        // with id again, as mxml-parser.js does.
        finalBlock.sort((a, b) => a[0] - b[0]);
        this.blocks.loadNewBlocks(finalBlock);
        return null;
    };
};

// AMD module definition — mirrors the pattern used in recorder.js.
if (typeof define === "function" && define.amd) {
    define(function () {
        return { setupActivityAbcParser };
    });
} else if (typeof module !== "undefined" && module.exports) {
    // Jest / Node environment
    module.exports = { setupActivityAbcParser };
}
