/**
 * MusicBlocks v3.8.0
 *
 * @author Nirav Sharma
 *
 * @copyright 2026 Walter Bender
 *
 * @license
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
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

/* exported parseSclFile, parseKbmFile, serializeKbmFile, resolveKbmFrequency, parseModeJson, parseTemperamentJson, EDO_MIN, EDO_MAX, TuningFormats */

const EDO_MIN = 5;
const EDO_MAX = 55;

const parseSclFile = content => {
    if (typeof content !== "string" || content.trim().length === 0) {
        throw new Error("Invalid .scl file: empty content");
    }

    // Per the Scala spec, lines beginning with "!" are comments and may appear
    // anywhere, including between the pitch count and the pitch values.
    // The first non-comment line is the description, even if empty or numeric.
    const lines = content
        .split(/\r\n?|\n/)
        .map(l => l.trim())
        .filter(l => !l.startsWith("!"))
        .filter((l, i) => i === 0 || l.length > 0);

    let idx = 0;

    if (idx >= lines.length) {
        throw new Error("Invalid .scl file: no description or pitch count found");
    }

    const description = lines[idx];
    const pitchCountIdx = idx + 1;

    if (pitchCountIdx >= lines.length) {
        throw new Error("Invalid .scl file: missing pitch count");
    }

    const pitchCount = parseInt(lines[pitchCountIdx], 10);
    if (!/^\d+$/.test(lines[pitchCountIdx]) || pitchCount < 1 || pitchCount > 500) {
        throw new Error("Invalid .scl file: invalid pitch count");
    }
    idx = pitchCountIdx + 1;

    const pitches = [];
    while (idx < lines.length && pitches.length < pitchCount) {
        const line = lines[idx];
        idx++;

        // Per the Scala spec, anything after a valid pitch value is ignored
        // (e.g. "100.0 C#" or "5/4   E\"), and a "cents" suffix written
        // straight after the number is dropped too. A decimal point is what
        // marks cents, so "2cents" is rejected rather than read as the ratio 2/1.
        const token = line.split(/\s+/, 1)[0];
        const unit = token.match(/cents?$/i);
        const cleaned = unit ? token.slice(0, unit.index) : token;
        if (unit && !cleaned.includes(".")) {
            throw new Error("Invalid .scl file: invalid cents value: " + token);
        }

        let ratio, cents;
        if (cleaned.includes(".")) {
            if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(cleaned)) {
                throw new Error("Invalid .scl file: invalid cents value: " + cleaned);
            }
            cents = parseFloat(cleaned);
            if (!isFinite(cents)) {
                throw new Error("Invalid .scl file: invalid cents value: " + cleaned);
            }
            ratio = Math.pow(2, cents / 1200);
        } else if (cleaned.includes("/")) {
            const parts = cleaned.split("/");
            if (parts.length !== 2 || !/^\d+$/.test(parts[0]) || !/^\d+$/.test(parts[1])) {
                throw new Error("Invalid .scl file: invalid ratio: " + cleaned);
            }
            const num = parseInt(parts[0], 10);
            const den = parseInt(parts[1], 10);
            if (num <= 0 || den <= 0) {
                throw new Error("Invalid .scl file: invalid ratio: " + cleaned);
            }
            ratio = num / den;
            cents = 1200 * Math.log2(ratio);
        } else {
            if (!/^\d+$/.test(cleaned)) {
                throw new Error("Invalid .scl file: invalid pitch value: " + cleaned);
            }
            const val = parseInt(cleaned, 10);
            if (val <= 0) {
                throw new Error("Invalid .scl file: invalid pitch value: " + cleaned);
            }
            ratio = val;
            cents = 1200 * Math.log2(val);
        }

        // Even finite cents can overflow or underflow when converted to a ratio.
        if (!Number.isFinite(ratio) || ratio <= 0) {
            throw new Error("Invalid .scl file: invalid ratio: " + cleaned);
        }
        pitches.push({ ratio, cents });
    }

    if (idx < lines.length) {
        throw new Error("Invalid .scl file: expected " + pitchCount + " pitches, got more");
    }

    if (pitches.length !== pitchCount) {
        throw new Error(
            "Invalid .scl file: expected " + pitchCount + " pitches, got " + pitches.length
        );
    }

    return { description, pitchCount, pitches };
};

/**
 * Parses a Scala keyboard mapping (.kbm) file.
 * @param {string} content - Raw .kbm file text.
 * @returns {{
 *   mapSize: number,
 *   firstMidiNote: number,
 *   lastMidiNote: number,
 *   middleNote: number,
 *   referenceNote: number,
 *   referenceFrequency: number,
 *   formalOctave: number,
 *   mapping: Array<number|null>
 * }}
 */
const parseKbmFile = content => {
    if (typeof content !== "string" || content.trim().length === 0) {
        throw new Error("Invalid .kbm file: empty content");
    }

    const lines = content
        .split(/\r?\n/)
        .map(l => l.trim())
        .filter(l => l.length > 0 && !l.startsWith("!"));

    if (lines.length < 7) {
        throw new Error("Invalid .kbm file: expected at least 7 header lines");
    }

    const parseIntField = (raw, label, min, max) => {
        const token = raw.split(/\s+/, 1)[0];
        if (!/^-?\d+$/.test(token)) {
            throw new Error("Invalid .kbm file: invalid " + label + ": " + token);
        }
        const val = parseInt(token, 10);
        if (!Number.isInteger(val) || val < min || val > max) {
            throw new Error("Invalid .kbm file: " + label + " out of range: " + val);
        }
        return val;
    };

    const mapSize = parseIntField(lines[0], "map size", 0, 500);
    const firstMidiNote = parseIntField(lines[1], "first MIDI note", 0, 127);
    const lastMidiNote = parseIntField(lines[2], "last MIDI note", 0, 127);
    if (lastMidiNote < firstMidiNote) {
        throw new Error("Invalid .kbm file: last MIDI note is less than first MIDI note");
    }
    const middleNote = parseIntField(lines[3], "middle note", 0, 127);
    const referenceNote = parseIntField(lines[4], "reference note", 0, 127);

    const refFreqToken = lines[5].split(/\s+/, 1)[0];
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(refFreqToken)) {
        throw new Error("Invalid .kbm file: invalid reference frequency: " + refFreqToken);
    }
    const referenceFrequency = parseFloat(refFreqToken);
    if (!Number.isFinite(referenceFrequency) || referenceFrequency <= 0) {
        throw new Error("Invalid .kbm file: reference frequency must be positive");
    }

    const formalOctave = parseIntField(lines[6], "formal octave", 1, 500);

    const mappingLines = lines.slice(7);
    if (mappingLines.length > mapSize) {
        throw new Error("Invalid .kbm file: expected " + mapSize + " mapping entries, got more");
    }

    const mapping = mappingLines.map(line => {
        const token = line.split(/\s+/, 1)[0];
        if (token.toLowerCase() === "x") {
            return null;
        }
        if (!/^\d+$/.test(token)) {
            throw new Error("Invalid .kbm file: invalid mapping entry: " + token);
        }
        return parseInt(token, 10);
    });
    // Per Scala .kbm spec, trailing unmapped ('x') entries may be omitted.
    while (mapping.length < mapSize) {
        mapping.push(null);
    }

    return {
        mapSize,
        firstMidiNote,
        lastMidiNote,
        middleNote,
        referenceNote,
        referenceFrequency,
        formalOctave,
        mapping
    };
};

/**
 * Serializes a Scala keyboard mapping object to .kbm text.
 * @param {Object} kbm - Parsed or constructed KBM definition.
 * @param {string} [comment] - Optional header comment line.
 * @returns {string}
 */
const serializeKbmFile = (kbm, comment) => {
    if (!kbm || typeof kbm !== "object") {
        throw new Error("Invalid .kbm definition");
    }
    const {
        mapSize = 0,
        firstMidiNote = 0,
        lastMidiNote = 127,
        middleNote = 60,
        referenceNote = 69,
        referenceFrequency = 440,
        formalOctave = 12,
        mapping = []
    } = kbm;

    if (!Number.isFinite(referenceFrequency) || referenceFrequency <= 0) {
        throw new Error("Invalid .kbm definition: reference frequency must be positive");
    }
    if (!Number.isInteger(formalOctave) || formalOctave < 1) {
        throw new Error("Invalid .kbm definition: formal octave must be >= 1");
    }

    const headerComment =
        typeof comment === "string" && comment.trim().length > 0
            ? "! " + comment.replace(/[\r\n]+/g, " ").trim()
            : "! Music Blocks keyboard mapping";

    const lines = [
        headerComment,
        String(mapSize),
        String(firstMidiNote),
        String(lastMidiNote),
        String(middleNote),
        String(referenceNote),
        Number(referenceFrequency)
            .toFixed(6)
            .replace(/\.?0+$/, ""),
        String(formalOctave)
    ];

    for (let i = 0; i < mapSize; i++) {
        const entry = mapping[i];
        lines.push(entry === null || entry === undefined ? "x" : String(entry));
    }

    return lines.join("\n") + "\n";
};

/**
 * Resolves a MIDI note's scale degree, cents offset, and frequency (Hz)
 * under a Scala .kbm mapping and .scl pitch list.
 * @param {Object} kbm - Parsed .kbm definition.
 * @param {Array<{ratio: number, cents: number}>} sclPitches - Scale pitches from parseSclFile().
 * @param {number} midiNote - MIDI note number (0..127).
 * @returns {{ degree: number, octaveOffset: number, cents: number, frequency: number } | null}
 */
const resolveKbmFrequency = (kbm, sclPitches, midiNote) => {
    if (
        !kbm ||
        !Array.isArray(sclPitches) ||
        sclPitches.length === 0 ||
        !Number.isInteger(midiNote) ||
        midiNote < kbm.firstMidiNote ||
        midiNote > kbm.lastMidiNote
    ) {
        return null;
    }

    const periodCents = sclPitches[sclPitches.length - 1].cents;
    if (!Number.isFinite(periodCents) || periodCents <= 0) {
        return null;
    }

    const degreeToCents = note => {
        const diff = note - kbm.middleNote;
        let octaveOffset;
        let degree;
        if (kbm.mapSize === 0) {
            octaveOffset = 0;
            degree = diff;
        } else {
            const cycle = Math.floor(diff / kbm.mapSize);
            const idx = ((diff % kbm.mapSize) + kbm.mapSize) % kbm.mapSize;
            const mapped = kbm.mapping[idx];
            if (mapped === null || mapped === undefined) {
                return null;
            }
            octaveOffset = cycle;
            degree = mapped;
        }

        const scaleLen = sclPitches.length;
        const extraOctaves = Math.floor(degree / scaleLen);
        const wrappedDegree = ((degree % scaleLen) + scaleLen) % scaleLen;
        const degreeCents = wrappedDegree === 0 ? 0 : sclPitches[wrappedDegree - 1].cents;
        return {
            degree,
            octaveOffset: octaveOffset + extraOctaves,
            cents: (octaveOffset + extraOctaves) * periodCents + degreeCents
        };
    };

    const noteInfo = degreeToCents(midiNote);
    if (!noteInfo) {
        return null;
    }

    const refInfo = degreeToCents(kbm.referenceNote);
    const refCents = refInfo ? refInfo.cents : 0;
    const frequency = kbm.referenceFrequency * Math.pow(2, (noteInfo.cents - refCents) / 1200);

    return {
        degree: noteInfo.degree,
        octaveOffset: noteInfo.octaveOffset,
        cents: noteInfo.cents,
        frequency
    };
};

const parseModeJson = text => {
    let obj;
    try {
        obj = JSON.parse(text);
    } catch (e) {
        throw new Error("Invalid JSON file: " + e.message);
    }
    if (typeof obj !== "object" || obj === null || Array.isArray(obj)) {
        throw new Error("Invalid mode JSON: expected an object");
    }
    const { edo, pattern } = obj;
    if (!Number.isInteger(edo) || edo < EDO_MIN || edo > EDO_MAX) {
        throw new Error("Invalid mode JSON: invalid edo");
    }
    if (
        !Array.isArray(pattern) ||
        pattern.length < 1 ||
        !pattern.every(s => Number.isInteger(s) && s > 0)
    ) {
        throw new Error("Invalid mode JSON: invalid pattern");
    }
    if (pattern.reduce((a, b) => a + b, 0) !== edo) {
        throw new Error("Invalid mode JSON: pattern does not sum to edo");
    }
    return { name: typeof obj.name === "string" ? obj.name : "", edo, pattern };
};

const parseTemperamentJson = text => {
    let obj;
    try {
        obj = JSON.parse(text);
    } catch (e) {
        throw new Error("Invalid JSON file: " + e.message);
    }
    if (typeof obj !== "object" || obj === null || Array.isArray(obj)) {
        throw new Error("Invalid temperament JSON: expected an object");
    }
    const { pitchNumber, ratios, interval, referencePitch } = obj;
    if (!Number.isInteger(pitchNumber) || pitchNumber < 1 || pitchNumber > 500) {
        throw new Error("Invalid temperament JSON: invalid pitch count");
    }
    if (
        !Array.isArray(ratios) ||
        ratios.length !== pitchNumber + 1 ||
        !ratios.every(
            (r, i) =>
                typeof r === "number" &&
                isFinite(r) &&
                r > 0 &&
                (i === 0 ? Math.abs(r - 1) <= 1e-6 : r > ratios[i - 1])
        )
    ) {
        throw new Error("Invalid temperament JSON: invalid ratios");
    }
    if (
        interval !== undefined &&
        (!Array.isArray(interval) ||
            interval.length !== pitchNumber + 1 ||
            !interval.every(s => typeof s === "string"))
    ) {
        throw new Error("Invalid temperament JSON: invalid interval");
    }
    if (referencePitch !== undefined && typeof referencePitch !== "string") {
        throw new Error("Invalid temperament JSON: invalid referencePitch");
    }
    return {
        name: typeof obj.name === "string" ? obj.name : "",
        pitchNumber,
        referencePitch,
        interval,
        ratios
    };
};

const TuningFormats = {
    parseSclFile,
    parseKbmFile,
    serializeKbmFile,
    resolveKbmFrequency,
    parseModeJson,
    parseTemperamentJson,
    EDO_MIN,
    EDO_MAX
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = TuningFormats;
}

if (typeof window !== "undefined") {
    window.TuningFormats = TuningFormats;
}
