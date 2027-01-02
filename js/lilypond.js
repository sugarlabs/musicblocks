// Copyright (c) 2014-2021 Walter Bender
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

   _, toFraction, last, SHARP, FLAT, frequencyToPitch, NATURAL,
   DOUBLESHARP, DOUBLEFLAT, getScaleAndHalfSteps, NOTATIONTUPLETVALUE,
   NOTATIONNOTE, NOTATIONDURATION, NOTATIONROUNDDOWN, NOTATIONSTACCATO,
   NOTATIONDOTCOUNT, getCurrentEDO, plainUnwritableTuplets, NOTESSHARP,
   NOTENAMES, NOTESTEP, PITCH_COLLECTIONS, PITCH_COLLECTION_ALIASES
 */

/*
     Globals location
     - lib/wheelnav
         slicePath, wheelnav
     
      - js/utils/musicutils.js
          toFraction, frequencyToPitch, NATURAL, DOUBLESHARP, DOUBLEFLAT, getScaleAndHalfSteps,
          getCurrentEDO, plainUnwritableTuplets

      - js/utils/musicutils-constants.js
          NOTESSHARP, NOTENAMES, NOTESTEP, PITCH_COLLECTIONS, PITCH_COLLECTION_ALIASES
     
     - js/utils/utils.js
         _, last

     - js/logo.js
        NOTATIONNOTE, NOTATIONTUPLETVALUE, NOTATIONDURATION, NOTATIONROUNDDOWN, NOTATIONSTACCATO,
        NOTATIONDOTCOUNT
 */

/* exported saveLilypondOutput, escapeLilypondString, escapeLilypondComment, escapeLilypondBlockComment */

// Lilypond has no limit, but a larger count is what is left of a note at a bar line.
const LILYPOND_MAX_TUPLET = 32;

// The markers notationVoices() in js/notation.js stages before nested notes, from the outer note
// inwards, and the voice command for each. Notes three or more levels in share the last marker.
const LILYPOND_VOICE_MARKERS = ["voice one", "voice two", "voice three", "voice four"];
const LILYPOND_VOICE_COMMANDS = ["\\voiceOne ", "\\voiceTwo ", "\\voiceThree ", "\\voiceFour "];

// Note lengths are added up in floating point, so equal times can differ by this much.
const LILYPOND_TIME_EPSILON = 1e-6;

// This header is prepended to the Lilypond output.
const LILYPONDHEADER =
    '\\version "2.18.2"\n\n% ****************************************************************\n% \n% WHAT IS THIS? -- This is a LilyPond file generated from Music\n% Blocks software (Read about it at www.musicblocks.net).\n% \n% DOWNLOAD LILYPOND -- In order to create notation with this file,\n% you will need to download and install LilyPond software onto your\n% computer (http://lilypond.org/download.html). Frescobaldi\n% software is also handy for editing LilyPond files\n% (https://frescobaldi.org/download.html).\n% \n% LILYPOND INSTRUCTIONS -- For instructions on how to further\n% manipulate musical notation using LilyPond software, please\n% read the Introduction (http://lilypond.org/text-input.html) and\n% the Manual\n% (http://lilypond.org/doc/v2.18/Documentation/learning/index.html).\n% \n% GLOSSARY -- A glossary with helpful examples may be found here\n% (http://www.lilypond.org/doc/v2.19/Documentation/music-glossary/).\n% \n% MUTOPIA -- You may also benefit from studying scores from the\n% Mutopia Project website, which has freely sharable music notation\n% generated with LilyPond (http://www.mutopiaproject.org/).\n% \n% HACKLILY -- You can explore your Lilypond output in a web browser\n% at (http://hacklily.org/).\n% \n% COMMENTS -- Some of the code below is commented out. You can\n% enable it by deleting the % that precedes the text or, in the\n% case of a commented section, deleting the %{ and %} that surrounds\n% the section.\n% \n% ****************************************************************\n\n% Please add your own name, the title of your musical creation,\n% and the intended copyright below.\n% The copyright is great for sharing (and re-sharing)!\n% Read more about it here (http://creativecommons.org/licenses/by-sa/4.0/).\n% Of course, you can use any copyright you like -- you made it!\n\\header {\n   dedication = \\markup {\n      \\abs-fontsize #8 \\sans "Made with LilyPond and Music Blocks" \\with-url #"http://musicblocks.sugarlabs.org/" {\n         \\abs-fontsize #8 \\sans "(http://musicblocks.sugarlabs.org/)"\n      }\n   }\n   title = "My Music Blocks Creation"\n%   subtitle = "Subtitle"\n%   instrument = "Instrument"\n   composer = "Mr. Mouse"\n%   arranger = "Arranger"\n   copyright = "Mr. Mouse (c) 2020 -- CC-BY-SA"\n   tagline = "Made from Music Blocks v.2.2"\n   footer = \\markup {\n      \\with-url #"http://musicblocks.sugarlabs.org/" "Made with Music Blocks Software v.2.2" Engraved on \\simple #(strftime "%Y-%m-%d" (localtime (current-time)))\n   }\n   currentYear = \\markup {\n      \\simple #(strftime "%Y" (localtime (current-time)))\n   }\n   copyTag =  " free to distribute, modify, and perform"\n   copyType = \\markup {\n      \\with-url #"http://creativecommons.org/licenses/by-sa/3.0/" "Creative Commons Attribution ShareAlike 3.0 (Unported) License "\n   }\n   copyright = \\markup {\n      \\override #\'(baseline-skip . 0 ) \\right-column {\n         \\sans \\bold \\with-url #"http://musicblocks.net" {\n            \\abs-fontsize #9  "Music " \\concat {\n               \\abs-fontsize #12 \\with-color #white \\char ##x01C0 \\abs-fontsize #9 "Blocks "\n            }\n         }\n      }\n      \\override #\'(baseline-skip . 0 ) \\center-column {\n         \\abs-fontsize #11.9 \\with-color #grey \\bold {\n            \\char ##x01C0 \\char ##x01C0\n         }\n      }\n      \\override #\'(baseline-skip . 0 ) \\column {\n         \\abs-fontsize #8 \\sans \\concat {\n            " Typeset using " \\with-url #"http://www.lilypond.org" "LilyPond software " \\char ##x00A9 " " \\currentYear " by " \\composer " " \\char ##x2014 " " \\footer\n         }\n         \\concat {\n            \\concat {\n               \\abs-fontsize #8 \\sans {\n                  " " \\copyType \\char ##x2014 \\copyTag\n               }\n            }\n            \\abs-fontsize #13 \\with-color #white \\char ##x01C0\n         }\n      }\n   }\n   tagline = ##f\n}\n\n% To change the meter make adjustments in the following section.\n% You must also delete the % before \\meter everywhere it appears below.\nmeter = {\n%   \\time 3/4\n%   \\key c \\minor\n   \\numericTimeSignature\n%   \\partial 4 \n%   \\tempo "Andante" 4=90\n}\n\n';

/**
 * @deprecated
 */

const getLilypondHeader = () => {
    return LILYPONDHEADER;
};

// Inside a double-quoted LilyPond string only \ and " are special, so
// quoting user text keeps characters like { } # % from being parsed.
const escapeLilypondString = text => String(text).replace(/\\/g, "\\\\").replace(/"/g, '\\"');

// Keeps text placed inside a % line comment on a single line (CR, LF, NEL, LS, PS).
const escapeLilypondComment = text => String(text).replace(/[\r\n\u0085\u2028\u2029]+/g, " ");

// Neutralizes %} inside a %{ ... %} block comment using JSON's Unicode escape so
// embedded project JSON stays valid and lossless while the comment cannot close early.
const escapeLilypondBlockComment = text => String(text).replace(/%}/g, "%\\u007d");

const parsePositiveInt = value => {
    if (typeof value === "number") {
        return Number.isSafeInteger(value) && value > 0 ? value : null;
    }
    if (typeof value === "string") {
        const trimmed = value.trim();
        if (/^\d+$/.test(trimmed)) {
            const parsed = Number(trimmed);
            return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
        }
    }
    return null;
};

const toLilypondString = text => '"' + escapeLilypondString(text) + '"';

/**
 * Reads the beat a tempo or a pickup is staged with. notation.js stages it as a Lilypond
 * duration (convertFactor() in js/utils/musicutils-rhythm.js), which is a sum of them when
 * the beat is tied: "4 16" for five sixteenths. Lilypond takes one duration, so the beat
 * comes back as a count of the note the sum divides into. A pickup of another length is
 * staged as a fraction of a whole note, "1*1/12", which Lilypond reads as it is.
 * @param {string} beat - space separated note values, each optionally dotted, or a fraction
 *   of a whole note.
 * @returns {{duration: string, beats: number|string}|null} e.g. "4." once, or "16" five
 *   times for "4 16"; null unless every token is a note value Lilypond reads.
 */
const lilypondBeat = beat => {
    const fraction = /^1\*(\d+\/\d+)$/.exec(beat);
    if (fraction !== null) return { duration: "1", beats: fraction[1] };

    const tokens = String(beat).trim().split(/\s+/);
    const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));

    // Add the tokens up as a fraction of a whole note. A note value is a power of two and
    // a dot adds half of what came before it, so the total is always a whole number of
    // 1/denominator notes.
    let numerator = 0;
    let denominator = 1;
    for (const token of tokens) {
        const match = /^(\d+)(\.*)$/.exec(token);
        // A Lilypond note value is a power of two, so "3" is not one to pass along.
        if (match === null || !Number.isInteger(Math.log2(Number(match[1])))) return null;
        // A note value v with k dots lasts (2^(k + 1) - 1) / (v * 2^k) of a whole note.
        const dots = match[2].length;
        const tokenDenominator = Number(match[1]) * Math.pow(2, dots);
        const tokenNumerator = Math.pow(2, dots + 1) - 1;
        numerator = numerator * tokenDenominator + tokenNumerator * denominator;
        denominator = denominator * tokenDenominator;
        const divisor = gcd(numerator, denominator);
        numerator = numerator / divisor;
        denominator = denominator / divisor;
    }

    // A single duration is one Lilypond already reads, and it keeps the dots a sum of
    // notes would lose.
    return tokens.length === 1
        ? { duration: tokens[0], beats: 1 }
        : { duration: String(denominator), beats: numerator };
};

// The steps of a custom mode for Lilypond, spelled with noteNames, or null when
// the spelling repeats a letter or a step has no name. A mode saved in a larger
// EDO can reach past the octave in 12-EDO, where there is no name to spell.
// freygish = #`((0 . ,NATURAL) (1 . ,FLAT) (2 . ,NATURAL)
// (3 . ,NATURAL) (4 . ,NATURAL) (5 . ,FLAT) (6 . ,FLAT))
const customModeSteps = (noteNames, solfege) => {
    let steps = "";
    let prevNote = "";
    let n,
        nn = -1;
    for (let ii = 0; ii < solfege.length; ii++) {
        if (solfege[ii] !== "") {
            if (noteNames[ii] === undefined) {
                return null;
            }

            // Are we repeating notes, e.g., Db and D?
            if (noteNames[ii].slice(0, 1) === prevNote) {
                return null;
            }
            prevNote = noteNames[ii].slice(0, 1);

            n = ["C", "D", "E", "F", "G", "A", "B"].indexOf(noteNames[ii].slice(0, 1));

            // Did we skip any notes?
            if (n > nn) {
                for (let j = nn + 1; j < n; j++) {
                    steps += "(" + j + " . ,NATURAL) ";
                }

                nn = n;

                if (noteNames[ii].length === 1) {
                    steps += "(" + n + " . ,NATURAL) ";
                } else if (noteNames[ii].slice(1, 2) === FLAT) {
                    steps += "(" + n + " . ,FLAT) ";
                } else {
                    steps += "(" + n + " . ,SHARP) ";
                }
            }
        }
    }

    if (n < 6) {
        for (let j = n + 1; j < 7; j++) {
            steps += "(" + j + " . ,NATURAL) ";
        }
    }

    return steps;
};

// A seven-note mode spelled with one letter a step, e.g. hungarian on C is
// C D E♭ F♯ G A♭ B, or null when a step is more than a semitone from its letter
// or past the octave.
const sevenLetterNames = solfege => {
    const names = [];
    let step = 0;
    for (let ii = 0; ii < solfege.length; ii++) {
        if (solfege[ii] === "") {
            names.push("");
            continue;
        }

        const letter = NOTENAMES[step];
        // NOTESTEP counts from 1.
        const alteration = ii - (NOTESTEP[letter] - 1);
        if (letter === undefined || ii > 11 || Math.abs(alteration) > 1) {
            return null;
        }

        names.push(letter + (alteration === 1 ? SHARP : alteration === -1 ? FLAT : ""));
        step++;
    }

    return step === 7 ? names : null;
};

const isBuiltInLilypondMode = mode =>
    [...Object.values(PITCH_COLLECTIONS), PITCH_COLLECTION_ALIASES].some(modes =>
        Object.prototype.hasOwnProperty.call(modes, mode)
    );

const processLilypondNotes = (lilypond, logo, turtle, staging = logo.notation.notationStaging) => {
    // obj = [instructions] or
    // obj = [note, duration, dotCount, tupletValue, roundDown, insideChord, staccato]

    for (const entry of staging[turtle]) {
        if (
            Array.isArray(entry) &&
            entry[NOTATIONTUPLETVALUE] !== null &&
            entry[NOTATIONTUPLETVALUE] !== undefined
        ) {
            const tuplet = entry[NOTATIONTUPLETVALUE];
            if (
                !Array.isArray(tuplet) ||
                tuplet.length < 2 ||
                !Number.isFinite(tuplet[0]) ||
                tuplet[0] <= 0 ||
                !Number.isFinite(tuplet[1]) ||
                tuplet[1] <= 0
            ) {
                logo.notationNotes[turtle] = "";
                throw new Error("Invalid tuplet duration in LilyPond export.");
            }
        }
    }

    logo.notationNotes[turtle] = "\\meter\n";
    staging[turtle] = plainUnwritableTuplets(staging[turtle], LILYPOND_MAX_TUPLET);

    const __toLilynote = note => {
        // Lilypond notes use is for sharp, es for flat,
        // , and ' for shifts in octave.
        // Also, notes must be lowercase.
        // And the octave boundary is at C, not A.

        // Convert frequencies here.
        if (typeof note === "number") {
            const pitchObj = frequencyToPitch(note, logo.synth.inTemperament);
            note = pitchObj[0] + pitchObj[1];
        }

        // A natural is the plain note name. The ! that forces it to be
        // printed has to follow the octave marks, e.g. c'! and not c!'.
        const natural = note.includes("♮");

        const replacements = {
            "♮": "",
            "𝄪": "isis",
            "𝄫": "eses",
            "♯": "is",
            "♭": "es",
            "-2": ",,,,,",
            "-1": ",,,,",
            "10": "'''''''",
            "0": ",,,",
            "1": ",,",
            "2": ",",
            "3": "",
            "4": "'",
            "5": "''",
            "6": "'''",
            "7": "''''",
            "8": "'''''",
            "9": "''''''"
        };

        return (
            note
                .replace(/[♮♯♭𝄪𝄫]|10|-[12]|[0-9]/gu, match => replacements[match] ?? match)
                .toLowerCase() + (natural ? "!" : "")
        );
    };

    let noteCounter = 0;
    // The ( and \( of the slurs that begin on the next note written.
    let queuedSlurs = "";
    let queueCrescendo = false;
    let queueDecrescendo = false;
    // With nested forevers, only the innermost one ever repeats, and a
    // forever with no notes after it has nothing to repeat.
    const staged = staging[turtle];
    const SKIP_ARGS = { key: 2, tempo: 2, meter: 2, pickup: 1, markup: 1, markdown: 1 };
    let lastRepeat = -1;
    for (let s = 0; s < staged.length; s++) {
        const entry = staged[s];
        if (typeof entry !== "string") {
            continue;
        }
        if (Object.hasOwn(SKIP_ARGS, entry)) {
            s += SKIP_ARGS[entry];
            continue;
        }
        if (entry === "begin repeat") {
            lastRepeat = s;
        }
    }
    const repeatStart = staged.slice(lastRepeat + 1).some(Array.isArray) ? lastRepeat : -1;
    // Lilypond cannot end a slur or hairpin on the note it starts on ("cannot end
    // slur", "unterminated slur"), so one that covers fewer than two notes is left
    // out: both its begin and its end marker are skipped.
    const skippedSpanners = new Set();
    const openSpanners = { slur: [], crescendo: [], decrescendo: [] };
    // Nor can it open a slur inside another one. It has a second kind, the phrasing slur
    // \( \), to go around them, so a slur with others inside it is written as one. There is
    // no third kind, so a slur inside both is left out.
    const phrasingSlurs = new Set();
    let notesStaged = 0;
    for (let s = 0; s < staged.length; s++) {
        const entry = staged[s];
        if (Array.isArray(entry)) {
            notesStaged++;
            continue;
        }
        if (entry === "markup" || entry === "markdown") {
            s++; // The text that follows is not a marker.
            continue;
        }
        const match =
            typeof entry === "string" && entry.match(/^(begin|end) (slur|crescendo|decrescendo)$/);
        if (!match) {
            continue;
        }
        const [, edge, kind] = match;
        if (edge === "begin") {
            openSpanners[kind].push({ index: s, notesBefore: notesStaged });
        } else if (openSpanners[kind].length > 0) {
            const begin = openSpanners[kind].pop();
            if (notesStaged - begin.notesBefore < 2) {
                skippedSpanners.add(begin.index);
                skippedSpanners.add(s);
            } else if (kind === "slur") {
                const around = openSpanners.slur;
                if (around.length > 1) {
                    skippedSpanners.add(begin.index);
                    skippedSpanners.add(s);
                } else if (around.length === 1) {
                    around[0].hasSlurInside = true;
                } else if (begin.hasSlurInside) {
                    phrasingSlurs.add(begin.index);
                    phrasingSlurs.add(s);
                }
            }
        }
    }
    // Blocks that accent notes can be nested, so count how deep the notes are: an inner
    // block ending must not end the accents of the outer one.
    let articulationDepth = 0;
    let tupletDuration = 0;
    // The voices of the nested notes being written, and the one the next note goes in. Each has
    // its depth, its text, and where it ends in whole notes from the start of the outer note.
    let voices = [];
    let voice = null;
    let textBeforeVoices = "";
    let outerNoteWritten = false;
    // How long the notes at each depth have played, like nestedNoteTime in js/turtle-singer.js.
    let nestedTime = [];
    // A DrumStaff does not accept a plain Voice.
    const voiceContext = lilypond.isDrumStaff ? "DrumVoice" : "Voice";
    let key;
    let hasKey = false;
    let mode;
    let note;
    let notes;

    // A slur or hairpin begins on the first note written after it is staged.
    const __startQueuedSpanners = () => {
        logo.notationNotes[turtle] += queuedSlurs;
        queuedSlurs = "";
        if (queueCrescendo) {
            queueCrescendo = false;
            logo.notationNotes[turtle] += "\\< ";
        }
        if (queueDecrescendo) {
            queueDecrescendo = false;
            logo.notationNotes[turtle] += "\\> ";
        }
    };

    // The notes inside a note play one after another from its start, so those at one depth share
    // a voice, with an invisible rest up to where the next one starts. If the last note in that
    // voice still plays then, the next one gets a voice of its own.
    const __openVoice = depth => {
        const start = nestedTime
            .slice(0, depth + 1)
            .reduce((total, time) => total + (time ?? 0), 0);
        if (voice === null) {
            textBeforeVoices = logo.notationNotes[turtle];
        } else {
            voice.text = logo.notationNotes[turtle];
        }
        voice = voices.find(v => v.depth === depth && v.end < start + LILYPOND_TIME_EPSILON);
        if (voice === undefined) {
            voice = { depth, text: LILYPOND_VOICE_COMMANDS[depth], end: 0 };
            voices.push(voice);
        }
        logo.notationNotes[turtle] = voice.text;
        if (start - voice.end > LILYPOND_TIME_EPSILON) {
            const [numerator, denominator] = toFraction(start - voice.end);
            logo.notationNotes[turtle] += `s1*${numerator}/${denominator} `;
            voice.end = start;
        }
        outerNoteWritten = false;
    };

    // Notes at different depths share the last marker, so the next one can be the note around
    // this one instead of the note after it.
    const __isDeepestVoice = () => voice.depth === LILYPOND_VOICE_MARKERS.length - 1;

    // Moves the voice on by the staged notes that were just written.
    const __addNestedTime = entries => {
        for (const entry of entries.filter(Array.isArray)) {
            const tuplet = entry[NOTATIONTUPLETVALUE];
            const length =
                tuplet === null
                    ? (2 - Math.pow(2, -entry[NOTATIONDOTCOUNT])) / entry[NOTATIONDURATION]
                    : 1 / (tuplet[0] * tuplet[1]);
            voice.end += length;
            if (!__isDeepestVoice()) {
                nestedTime.length = voice.depth + 1;
                nestedTime[voice.depth] = (nestedTime[voice.depth] ?? 0) + length;
            }
        }
    };

    // Writes the voices side by side and goes back to a single voice.
    const __closeVoices = () => {
        voice.text = logo.notationNotes[turtle];
        logo.notationNotes[turtle] =
            textBeforeVoices +
            "<< { " +
            voices.map(v => v.text).join("}\n\\new " + voiceContext + " { ") +
            "}\n>> \\oneVoice\n";
        voices = [];
        voice = null;
        nestedTime = [];
        outerNoteWritten = false;
    };

    // The music goes on from the end of the outer note. While a note inside it still plays, the
    // next notes stay in the outer voice, or they would wait for that note to end.
    const __closeEndedVoices = () => {
        if (
            voice !== null &&
            outerNoteWritten &&
            voices.every(v => v.end < voice.end + LILYPOND_TIME_EPSILON)
        ) {
            __closeVoices();
        }
    };

    // A tie joins two notes, so a tie next to a rest isn't written.
    const __tieTouchesRest = index => {
        const isRest = entry =>
            Array.isArray(entry) && !entry[NOTATIONNOTE].some(pitch => pitch !== "R");
        let before = index - 1;
        while (before >= 0 && !Array.isArray(staging[turtle][before])) before--;
        let after = index + 1;
        while (after < staging[turtle].length && !Array.isArray(staging[turtle][after])) after++;
        return isRest(staging[turtle][before]) || isRest(staging[turtle][after]);
    };

    const __processTuplet = (logo, turtle, i, count) => {
        let j = 0;
        let k = 0;
        let ii;

        while (k < count) {
            tupletDuration = 2 * staging[turtle][i + j][NOTATIONDURATION];

            notes = staging[turtle][i + j][NOTATIONNOTE];
            if (typeof notes === "object") {
                // A staged note with no pitches is silence for its duration, the same as
                // one staged as ["R"], which is what the note outside a tuplet does with
                // it. Without this nothing is written for the note and its duration runs
                // on from the note before it, giving "g' 44", which is not a duration.
                if (notes.length === 0) {
                    notes = ["R"];
                }

                if (notes.length > 1) {
                    logo.notationNotes[turtle] += "<";
                }

                for (ii = 0; ii < notes.length; ii++) {
                    logo.notationNotes[turtle] += __toLilynote(notes[ii]);
                    if (notes.length === 1 || ii < notes.length - 1) {
                        logo.notationNotes[turtle] += " ";
                    }
                }

                if (notes.length > 1) {
                    logo.notationNotes[turtle] += ">";
                }

                logo.notationNotes[turtle] += staging[turtle][i + j][NOTATIONROUNDDOWN];

                // A rest isn't played, so it has no accent or staccato.
                const isRest = notes[0] === "R";
                if (articulationDepth > 0 && !isRest) {
                    logo.notationNotes[turtle] += "->";
                }

                if (staging[turtle][i + j][NOTATIONSTACCATO] && !isRest) {
                    logo.notationNotes[turtle] += " \\staccato ";
                }

                __startQueuedSpanners();

                j++; // Jump to next note.
                k++; // Increment notes in tuplet.
            } else if (staging[turtle][i + j] === "tie") {
                if (!__tieTouchesRest(i + j)) {
                    logo.notationNotes[turtle] += "~";
                }
                j++; // Jump to next note.
                k++; // Increment notes in tuplet.
            } else {
                j++; // Jump to next note.
                k++; // Increment notes in tuplet.
            }
        }

        // Workaround to a Lilypond "feature": if a slur or hairpin
        // ends on the last note of a tuplet, the closing ) or \! must
        // be inside the closing } of the tuplet. Same for markup.
        let nextObj = staging[turtle][i + j];
        while (
            ["end slur", "end crescendo", "end decrescendo", "markup", "markdown"].includes(nextObj)
        ) {
            if (skippedSpanners.has(i + j)) {
                j += 1; // Its begin marker was skipped too.
            } else if (nextObj === "end slur") {
                logo.notationNotes[turtle] += phrasingSlurs.has(i + j) ? "\\)  " : ")  ";
                j += 1;
            } else if (nextObj === "end crescendo" || nextObj === "end decrescendo") {
                logo.notationNotes[turtle] += "\\! ";
                j += 1;
            } else if (nextObj === "markup") {
                logo.notationNotes[turtle] +=
                    "^\\markup { \\abs-fontsize #6 { " +
                    toLilypondString(staging[turtle][i + j + 1]) +
                    " } } ";
                j += 2;
            } else {
                logo.notationNotes[turtle] +=
                    "_\\markup { " + toLilypondString(staging[turtle][i + j + 1]) + " } ";
                j += 2;
            }

            nextObj = staging[turtle][i + j];
        }

        logo.notationNotes[turtle] += "} ";

        return j;
    };

    for (let i = 0; i < staging[turtle].length; i++) {
        if (skippedSpanners.has(i)) {
            continue;
        }
        let obj = staging[turtle][i];
        if (typeof obj === "string") {
            switch (obj) {
                case "swing":
                    logo.notationNotes[turtle] += '\\tempo "swing"\n';
                    break;
                case "tempo": {
                    // The same tempo counted in the note the beat divides into, because
                    // Lilypond has nowhere to put the rest of a tied beat.
                    const tempoBeat = lilypondBeat(staging[turtle][i + 2]);
                    // What Lilypond needs as a whole unsigned number is the count after
                    // the "=", not the beats per minute, so the beat is counted first and
                    // the tempo left out only if that count is not one, the way abc.js and
                    // mxml.js leave out a tempo they cannot write.
                    const beatsPerMinute =
                        tempoBeat === null
                            ? NaN
                            : Math.round(staging[turtle][i + 1] * tempoBeat.beats);
                    if (Number.isFinite(beatsPerMinute) && beatsPerMinute > 0) {
                        logo.notationNotes[turtle] +=
                            "\\tempo " + tempoBeat.duration + " = " + beatsPerMinute + "\n";
                    }
                    i += 2;
                    break;
                }
                case "markup":
                    logo.notationNotes[turtle] +=
                        "^\\markup { \\abs-fontsize #6 { " +
                        toLilypondString(staging[turtle][i + 1]) +
                        " } } ";
                    i += 1;
                    break;
                case "markdown":
                    logo.notationNotes[turtle] +=
                        "_\\markup { " + toLilypondString(staging[turtle][i + 1]) + " } ";
                    i += 1;
                    break;
                case "break":
                    if (i > 0) {
                        logo.notationNotes[turtle] += "\n";
                    }
                    noteCounter = 0;
                    break;
                case "begin articulation":
                    articulationDepth++;
                    break;
                case "end articulation":
                    articulationDepth = Math.max(0, articulationDepth - 1);
                    break;
                case "begin crescendo":
                    logo.notationNotes[turtle] += "  ";
                    queueCrescendo = true;
                    break;
                case "begin decrescendo":
                    logo.notationNotes[turtle] += "  ";
                    queueDecrescendo = true;
                    break;
                case "end crescendo":
                    logo.notationNotes[turtle] += "\\! ";
                    break;
                case "end decrescendo":
                    logo.notationNotes[turtle] += "\\! ";
                    break;
                case "begin slur":
                    // The ( is added after the first note.
                    queuedSlurs += phrasingSlurs.has(i) ? "\\(  " : "(  ";
                    break;
                case "end slur":
                    logo.notationNotes[turtle] += phrasingSlurs.has(i) ? "\\)  " : ")  ";
                    break;
                case "begin repeat":
                    if (i === repeatStart) {
                        logo.notationNotes[turtle] += '\\bar ".|:" ';
                    }
                    break;
                case "begin harmonics":
                    logo.notationNotes[turtle] += "\\harmonicsOn ";
                    break;
                case "end harmonics":
                    logo.notationNotes[turtle] += "\\harmonicsOff ";
                    break;
                case "tie":
                    if (!__tieTouchesRest(i)) {
                        logo.notationNotes[turtle] += "~";
                    }
                    break;
                case "key": {
                    let wroteKey = false;
                    // Preserve the leading note letter (e.g., "b" in "Bb") before replacing accidentals.
                    const rawKey = String(staging[turtle][i + 1] ?? "").toLowerCase();
                    key =
                        rawKey.slice(0, 1) +
                        rawKey
                            .slice(1)
                            .replaceAll(DOUBLEFLAT, "eses")
                            .replaceAll(DOUBLESHARP, "isis")
                            .replaceAll(FLAT, "es")
                            .replaceAll(SHARP, "is")
                            .replaceAll(NATURAL, "")
                            .replaceAll("b", "es")
                            .replaceAll("#", "is");
                    const validKeyPitch = /^[a-g](?:is|es)*$/.test(key);
                    mode = staging[turtle][i + 2];
                    if (validKeyPitch) {
                        // Lilypond knows about common modes.
                        if (
                            [
                                "major",
                                "minor",
                                "ionian",
                                "dorian",
                                "phrygian",
                                "lydian",
                                "mixolydian",
                                "aeolian",
                                "locrian"
                            ].includes(mode)
                        ) {
                            logo.notationNotes[turtle] += " \\key " + key + " \\" + mode + "\n";
                            wroteKey = true;
                        } else {
                            const currentEDO = getCurrentEDO(logo.synth.inTemperament);
                            if (currentEDO !== 12) {
                                logo.notationNotes[turtle] +=
                                    '% Custom mode "' +
                                    escapeLilypondComment(mode) +
                                    '" not supported in ' +
                                    escapeLilypondComment(currentEDO) +
                                    "-EDO\n";
                            } else {
                                // Lilypond reads a custom mode as a scale on C and moves it
                                // to the key, so spell the mode on C whatever the key is: with
                                // flats, or with sharps where flats repeat a letter, or with
                                // one letter a step where both do.
                                const scaleOnC = getScaleAndHalfSteps("C " + mode);
                                const lettered = sevenLetterNames(scaleOnC[1]);
                                const steps =
                                    customModeSteps(scaleOnC[0], scaleOnC[1]) ??
                                    customModeSteps(NOTESSHARP, scaleOnC[1]) ??
                                    (lettered && customModeSteps(lettered, scaleOnC[1]));
                                if (steps !== null) {
                                    let scale = "#`(" + steps + ")";
                                    // A saved mode can have any name, such as "my mode 1", which
                                    // Lilypond can't read, or "my_mode" next to "my mode", so its
                                    // steps go in the key itself.
                                    if (isBuiltInLilypondMode(mode)) {
                                        const name = mode.replace(/ /g, "_");
                                        lilypond.freygish += "\n" + name + " = " + scale + "\n";
                                        scale = "\\" + name;
                                    }
                                    logo.notationNotes[turtle] +=
                                        " \\key " + key + " " + scale + "\n";
                                    wroteKey = true;
                                }
                            }
                        }
                    }
                    // A mode without a signature would otherwise keep the one before it.
                    if (hasKey && !wroteKey) {
                        logo.notationNotes[turtle] += " \\key c \\major\n";
                    }
                    hasKey = wroteKey;
                    i += 2;
                    break;
                }
                case "meter": {
                    const count = parsePositiveInt(staging[turtle][i + 1]);
                    const value = parsePositiveInt(staging[turtle][i + 2]);
                    if (count !== null && value !== null) {
                        logo.notationNotes[turtle] += " \\time " + count + "/" + value + "\n";
                    }
                    i += 2;
                    break;
                }
                case "pickup": {
                    // \partial takes a duration, so a tied beat goes in as that many of
                    // the note it divides into: five sixteenths is "\partial 16*5".
                    const pickupBeat = lilypondBeat(staging[turtle][i + 1]);
                    if (pickupBeat !== null) {
                        logo.notationNotes[turtle] +=
                            " \\partial " +
                            pickupBeat.duration +
                            (pickupBeat.beats === 1 ? "" : "*" + pickupBeat.beats) +
                            "\n";
                    }
                    i += 1;
                    break;
                }
                case "voice one":
                case "voice two":
                case "voice three":
                case "voice four":
                    __closeEndedVoices();
                    __openVoice(LILYPOND_VOICE_MARKERS.indexOf(obj));
                    break;
                case "one voice":
                    outerNoteWritten = true;
                    __closeEndedVoices();
                    break;
                default:
                    logo.notationNotes[turtle] += obj;
                    break;
            }
        } else {
            __closeEndedVoices();
            const firstEntry = i;
            if (noteCounter % 8 === 0 && noteCounter > 0) {
                logo.notationNotes[turtle] += "\n";
            }

            noteCounter += 1;

            if (typeof obj[NOTATIONNOTE] === "string") {
                note = __toLilynote(obj[NOTATIONNOTE]);
            } else {
                notes = obj[NOTATIONNOTE].length > 0 ? obj[NOTATIONNOTE] : ["R"];
                note = __toLilynote(notes[0]);
            }

            let incompleteTuplet = 0; // An incomplete tuplet
            let tupletEntries = 0; // Staged notes and markers in a complete tuplet
            let tupletFactor = null;
            let totalTupletDuration = 0;
            let commonTupletNote = null;
            let tupletNoteCounter = 0;

            // If it is a tuplet, look ahead to see if it is complete.
            // While you are at it, add up the durations.
            if (obj[NOTATIONTUPLETVALUE] !== null) {
                let f;
                tupletDuration = 1 / staging[turtle][i][NOTATIONROUNDDOWN];
                totalTupletDuration =
                    1 / (obj[NOTATIONTUPLETVALUE][0] * obj[NOTATIONTUPLETVALUE][1]);

                if (commonTupletNote === null) {
                    commonTupletNote = obj[NOTATIONROUNDDOWN];
                    tupletNoteCounter = 1;
                } else if (obj[NOTATIONROUNDDOWN] > commonTupletNote) {
                    f = obj[NOTATIONROUNDDOWN] / commonTupletNote;
                    commonTupletNote = obj[NOTATIONROUNDDOWN];
                    tupletNoteCounter *= f;
                    tupletNoteCounter += 1;
                }

                if (tupletFactor === null) {
                    tupletFactor = obj[NOTATIONTUPLETVALUE][1];
                } else if (obj[NOTATIONTUPLETVALUE][1] < tupletFactor) {
                    tupletFactor = obj[NOTATIONTUPLETVALUE][1];
                }

                let j = 1;
                let k = 1;
                while (k < obj[NOTATIONTUPLETVALUE][0] * obj[NOTATIONTUPLETVALUE][1]) {
                    if (i + j >= staging[turtle].length) {
                        incompleteTuplet = j;
                        break;
                    }

                    if (staging[turtle][i + j] === "tie") {
                        k++; // Increment notes in tuplet.
                        j++;
                    } else if (
                        voice !== null &&
                        staging[turtle][i + j] === LILYPOND_VOICE_MARKERS[voice.depth] &&
                        !__isDeepestVoice()
                    ) {
                        j++; // The next note inside the same note goes on in this voice.
                    } else if ([1, 0.5, 0.25, 0.125, 0.0625].includes(totalTupletDuration)) {
                        // Break up tuplet on POW2 values
                        incompleteTuplet = j;
                        break;
                    } else if (
                        !Array.isArray(staging[turtle][i + j]) ||
                        staging[turtle][i + j][NOTATIONTUPLETVALUE] === null
                    ) {
                        incompleteTuplet = j;
                        break;
                    } else if (
                        staging[turtle][i + j][NOTATIONTUPLETVALUE][0] !==
                        obj[NOTATIONTUPLETVALUE][0]
                    ) {
                        // Match if sharing same factor, e.g., 1/3, 1/6, 1/12
                        incompleteTuplet = j;
                        break;
                    } else {
                        if (staging[turtle][i + j][NOTATIONROUNDDOWN] > commonTupletNote) {
                            f = staging[turtle][i + j][NOTATIONROUNDDOWN] / commonTupletNote;
                            commonTupletNote = staging[turtle][i + j][NOTATIONROUNDDOWN];
                            tupletNoteCounter *= f;
                            tupletNoteCounter += 1;
                        } else if (staging[turtle][i + j][NOTATIONROUNDDOWN] < commonTupletNote) {
                            f = commonTupletNote / staging[turtle][i + j][NOTATIONROUNDDOWN];
                            tupletNoteCounter += f;
                        } else {
                            tupletNoteCounter += 1;
                        }

                        tupletDuration += 1 / staging[turtle][i + j][NOTATIONROUNDDOWN];
                        totalTupletDuration +=
                            1 /
                            (staging[turtle][i + j][NOTATIONTUPLETVALUE][0] *
                                staging[turtle][i + j][NOTATIONTUPLETVALUE][1]);
                        j++; // Jump to next note.
                        k++; // Increment notes in tuplet.
                    }
                }
                tupletEntries = j;
            }

            if (
                obj[NOTATIONTUPLETVALUE] !== null &&
                obj[NOTATIONTUPLETVALUE][0] * obj[NOTATIONTUPLETVALUE][1] > 0
            ) {
                // Lilypond tuplets look like this: \tuplet 3/2 { f8 g a }
                // multiplier = tupletDuration / totalTupletDuration
                // e.g., (3/8) / (1/4) = (3/8) * 4 = 12/8 = 3/2

                if (!Number.isFinite(totalTupletDuration) || totalTupletDuration <= 0) {
                    logo.notationNotes[turtle] = "";
                    throw new Error("Invalid tuplet duration in LilyPond export.");
                }

                if (incompleteTuplet === 0) {
                    const tupletFraction = toFraction(tupletDuration / totalTupletDuration);
                    let a = tupletFraction[0];
                    let b = tupletFraction[1];
                    let c;

                    if (Math.floor(a) !== a) {
                        c = toFraction(a / 1);
                        a = c[0];
                        b = c[1];
                    }

                    if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0) {
                        logo.notationNotes[turtle] = "";
                        throw new Error("Invalid tuplet fraction in LilyPond export.");
                    }

                    logo.notationNotes[turtle] += "\\tuplet " + a + "/" + b + " { ";

                    i += __processTuplet(logo, turtle, i, tupletEntries) - 1;
                } else {
                    // Incomplete tuplets look like this: \tuplet 3/2 { f4 a8 }
                    // for 1/6 1/12
                    // duration = 1/6 + 1/12 ==> 1/4
                    // 3 x 1/8 note in the time of a 1/4 note ==>
                    // 3/8 / 1/4 = 3/2

                    const f = tupletNoteCounter / commonTupletNote / totalTupletDuration;
                    const tupletFraction = toFraction(f);
                    let a = tupletFraction[0];
                    let b = tupletFraction[1];
                    let c;
                    if (Math.floor(a) !== a) {
                        c = toFraction(a / 1);
                        a = c[0];
                        b = c[1];
                    }
                    if (Number.isNaN(a) || Number.isNaN(b) || a <= 0 || b <= 0) {
                        logo.notationNotes[turtle] = "";
                        throw new Error("Invalid tuplet fraction in LilyPond export.");
                    }

                    logo.notationNotes[turtle] += "\\tuplet " + a + "/" + b + " { ";

                    i += __processTuplet(logo, turtle, i, incompleteTuplet) - 1;
                }

                tupletDuration = 0;
            } else {
                // A rest, "r", isn't played, so it has no accent or staccato either.
                if (typeof notes === "object") {
                    if (notes.length > 1) {
                        logo.notationNotes[turtle] += "<";
                    }

                    for (let ii = 0; ii < notes.length; ii++) {
                        logo.notationNotes[turtle] += __toLilynote(notes[ii]);
                        if (ii < notes.length - 1) {
                            logo.notationNotes[turtle] += " ";
                        }
                    }

                    if (notes.length > 1) {
                        logo.notationNotes[turtle] += ">";
                    }

                    logo.notationNotes[turtle] +=
                        obj[NOTATIONDURATION] === 0.5 ? "\\breve" : obj[NOTATIONDURATION];
                    for (let d = 0; d < obj[NOTATIONDOTCOUNT]; d++) {
                        logo.notationNotes[turtle] += ".";
                    }

                    if (articulationDepth > 0 && note !== "r") {
                        logo.notationNotes[turtle] += "->";
                    }
                }
                logo.notationNotes[turtle] += " ";

                if (obj[NOTATIONSTACCATO] && note !== "r") {
                    logo.notationNotes[turtle] += "\\staccato ";
                }

                tupletDuration = 0;
            }

            __startQueuedSpanners();
            if (voice !== null) {
                __addNestedTime(staging[turtle].slice(firstEntry, i + 1));
            }
        }
    }

    if (voice !== null) {
        __closeVoices();
    }

    if (repeatStart !== -1) {
        logo.notationNotes[turtle] += '\\bar ":|." ';
    }
};

const saveLilypondOutput = function (activity) {
    activity.logo.notation?.collapseForeverLoops?.();
    //.TRANS Animal names used in Lilypond output
    const RODENTS = [
        _("mouse"),
        _("brown rat"),
        _("mole"),
        _("chipmunk"),
        _("red squirrel"),
        _("guinea pig"),
        _("capybara"),
        _("coypu"),
        _("black rat"),
        _("grey squirrel"),
        _("flying squirrel"),
        _("bat")
    ];

    const CLEFS = ["treble", "bass", "bass_8", "percussion"];

    const NUMBERNAMES = [
        "zero",
        "one",
        "two",
        "three",
        "four",
        "five",
        "six",
        "seven",
        "eight",
        "nine"
    ];

    const toWords = n => String(n).replace(/[0-9]/g, d => NUMBERNAMES[d]);

    // Lilypond identifiers may only contain letters and single underscores
    // between them, so digits are spelled out and everything else is
    // dropped. Every voice also needs its own identifier, otherwise a later
    // voice overwrites an earlier one.
    const usedIdentifiers = new Set();
    const voiceIdentifiers = {};
    const __toIdentifier = name =>
        toWords(name)
            .replace(/[^\p{L}_]/gu, "")
            .replace(/_+/g, "_")
            .replace(/^_|_$/g, "");
    const __uniqueIdentifier = (label, tNumber) => {
        let id = __toIdentifier(label) || __toIdentifier(RODENTS[tNumber % 12]) || "voice";
        while (usedIdentifiers.has(id)) {
            id += toWords(tNumber);
        }

        usedIdentifiers.add(id);
        return id;
    };

    let turtleCount = 0;
    const clef = [];
    const lilypondState = { freygish: "" };

    const clonedStaging = {};
    for (const key in activity.logo.notation.notationStaging) {
        const entries = activity.logo.notation.notationStaging[key];
        clonedStaging[key] = Array.isArray(entries) ? [...entries] : entries;
    }

    turtleCount += Object.keys(clonedStaging).length;

    // Meter, pickup, swing, tempo marks, text and hairpins are written only on the
    // pitched staff, so keep a staff that carries them even when all its notes are rests.
    const __pitchedOnly = [
        "meter",
        "pickup",
        "swing",
        "tempo",
        "markup",
        "markdown",
        "begin crescendo",
        "begin decrescendo"
    ];
    const __onlyRests = entries => {
        for (let i = 0; i < entries.length; i++) {
            const obj = entries[i];
            if (Array.isArray(obj)) {
                if (!(Array.isArray(obj[0]) && obj[0].every(note => note === "R"))) {
                    return false;
                }
            } else if (__pitchedOnly.includes(obj)) {
                return false;
            } else if (obj === "key") {
                // Skip the key's root and mode, which could share a marker's name.
                i += 2;
            }
        }
        return true;
    };

    const startDrums = turtleCount;
    for (const t in activity.logo.notation.notationDrumStaging) {
        // Check to see if there are any notes in the drum staging.
        let foundNotes = false;
        for (let i = 0; i < activity.logo.notation.notationDrumStaging[t].length; i++) {
            const obj = activity.logo.notation.notationDrumStaging[t][i];
            if (typeof obj === "object" && typeof obj[0] === "object" && obj[0][0] !== "R") {
                foundNotes = true;
            }
        }

        if (foundNotes) {
            clonedStaging[turtleCount.toString()] = [
                ...activity.logo.notation.notationDrumStaging[t]
            ];
            // A turtle that only plays drums stages a rest for each drum note;
            // its drum staff already holds that time, so drop the staff of rests.
            if (Array.isArray(clonedStaging[t]) && __onlyRests(clonedStaging[t])) {
                clonedStaging[t] = [];
            }
        } else {
            clonedStaging[turtleCount.toString()] = [];
        }
        turtleCount += 1;
    }

    console.debug("saving as lilypond: " + turtleCount);

    const initialNotationOutput = activity.logo.notationOutput;
    activity.logo.notationOutput +=
        "% You can change the MIDI instruments below to anything on this list:\n% (https://lilypond.org/doc/v2.18/Documentation/notation/midi-instruments)\n\n";

    // Each turtle also gets a drum slot, so the last voice with notes is not
    // necessarily the last slot.
    const lastVoice = Object.keys(clonedStaging)
        .filter(t => clonedStaging[t].length > 0)
        .pop();

    const occupiedShortNames = new Set();
    let drumStaves = 0;
    for (const t in clonedStaging) {
        let tNumber = t;
        if (typeof t === "string") {
            tNumber = Number(t);
        }

        if (clonedStaging[t].length > 0) {
            let octaveTotal = 0;
            let noteCount = 0;
            for (let i = 0; i < clonedStaging[t].length; i++) {
                const obj = clonedStaging[t][i];
                if (typeof obj === "object") {
                    for (let ii = 0; ii < obj[0].length; ii++) {
                        if (obj[0][ii] === "R") {
                            continue;
                        } else if (typeof obj[0][ii] === "string") {
                            const match = String(obj[0][ii]).match(/(-?\d+)$/);
                            octaveTotal += match ? Number(match[1]) : 4;
                        } else {
                            const pitchObj = frequencyToPitch(obj[0][ii]);
                            octaveTotal += pitchObj[1];
                        }

                        noteCount += 1;
                    }
                }
            }

            if (tNumber > startDrums - 1) {
                clef.push("percussion");
            } else if (noteCount > 0) {
                console.debug(
                    octaveTotal + " " + noteCount + " " + Math.floor(0.5 + octaveTotal / noteCount)
                );
                const avgOctave = Math.floor(0.5 + octaveTotal / noteCount);
                if (avgOctave <= 2) {
                    clef.push("bass_8");
                } else if (avgOctave === 3) {
                    clef.push("bass");
                } else {
                    clef.push("treble");
                }
            } else {
                clef.push("treble");
            }

            lilypondState.freygish = "";
            lilypondState.isDrumStaff = tNumber > startDrums - 1;
            try {
                processLilypondNotes(lilypondState, activity.logo, t, clonedStaging);
            } catch (err) {
                activity.logo.notationOutput = initialNotationOutput;
                throw err;
            }
            // A voice ending on a repeat bar must not also get a final bar.
            const endsOnRepeat = activity.logo.notationNotes[t].trimEnd().endsWith('\\bar ":|."');

            if (lilypondState.freygish !== "") {
                activity.logo.notationOutput += lilypondState.freygish;
            }

            let label = "";
            let instrumentName = "";
            let shortInstrumentName = "";

            if (tNumber > startDrums - 1) {
                // Count the drum staves written, not the turtle this one came
                // from, or a lone drum part is named after the staves above it.
                drumStaves += 1;
                label = `${_("drum")} ${toWords(drumStaves)}`;
                instrumentName = __uniqueIdentifier(label, tNumber);
                voiceIdentifiers[t] = instrumentName;
                activity.logo.notationOutput += instrumentName + " = {\n";
                activity.logo.notationOutput += "\\drummode {\n";
                activity.logo.notationOutput += activity.logo.notationNotes[t];
                // Add bar to last turtle's output.
                if (t === lastVoice && !endsOnRepeat) {
                    activity.logo.notationOutput += ' \\bar "|."';
                }

                activity.logo.notationOutput += "\n}\n";
                activity.logo.notationOutput += "\n}\n\n";
            } else {
                if (t in activity.turtles.turtleList) {
                    label = activity.turtles.getTurtle(t).name;
                    if (label === _("start") || label === _("start drum")) {
                        label = RODENTS[tNumber % 12];
                    } else if (label === tNumber.toString()) {
                        label = RODENTS[tNumber % 12];
                    }
                }

                if (label === "") {
                    label = RODENTS[tNumber % 12];
                }

                instrumentName = __uniqueIdentifier(label, tNumber);
                voiceIdentifiers[t] = instrumentName;
                activity.logo.notationOutput += instrumentName + " = {\n";
                activity.logo.notationOutput += activity.logo.notationNotes[t];

                // Add bar to last turtle's output.
                if (t === lastVoice && !endsOnRepeat) {
                    activity.logo.notationOutput += ' \\bar "|."';
                }

                activity.logo.notationOutput += "\n}\n\n";

                let final = "";
                let firstPart = "";
                let secondPart = "";
                let part1 = "";
                let part2 = "";
                let done = 0;
                const n = instrumentName.indexOf("_");

                // We calculate a unique short name based on the
                // initial characters of the long name. If there is a
                // space in the name, we use the first letter of each
                // word. Otherwise we use the first two letters of the
                // name. If the name is not unique, we keep adding
                // letters.
                if (instrumentName.length === 1) {
                    if (!occupiedShortNames.has(instrumentName)) {
                        shortInstrumentName = instrumentName;
                        occupiedShortNames.add(shortInstrumentName);
                    }
                } else if (n === -1) {
                    // no space in instrument name
                    for (let p = 2; p <= instrumentName.length; p++) {
                        final = instrumentName.slice(0, p);
                        if (!occupiedShortNames.has(final)) {
                            // not found in array so unique shortname
                            shortInstrumentName = final;
                            occupiedShortNames.add(shortInstrumentName);
                            break;
                        }
                    }
                } else {
                    // at least 1 space in instrument name
                    firstPart = instrumentName.slice(0, n);
                    secondPart = instrumentName.slice(n + 1, instrumentName.length);
                    part1 = firstPart.charAt(0);
                    part2 = secondPart.charAt(0);
                    final = part1 + part2;

                    if (!occupiedShortNames.has(final)) {
                        // found unique shortname
                        shortInstrumentName = final;
                        occupiedShortNames.add(shortInstrumentName);
                        done = 1;
                    } else if (done !== 1) {
                        final = "";
                        for (let q = 1; q < instrumentName.length; q++) {
                            part2 = part2 + secondPart.charAt(q);
                            final = part1 + part2;
                            if (!occupiedShortNames.has(final)) {
                                // found unique shortname
                                shortInstrumentName = final;
                                occupiedShortNames.add(shortInstrumentName);
                                break;
                            } else {
                                part1 = part1 + firstPart.charAt(q);
                                final = part1 + part2;
                                if (!occupiedShortNames.has(final)) {
                                    // found unique shortname
                                    shortInstrumentName = final;
                                    occupiedShortNames.add(shortInstrumentName);
                                    break;
                                }
                            }
                        }
                    }
                }

                if (shortInstrumentName === "") {
                    const fallbackBase = instrumentName || "voice";
                    let fallback = fallbackBase;
                    let suffix = 1;
                    while (occupiedShortNames.has(fallback)) {
                        fallback = fallbackBase + suffix;
                        suffix += 1;
                    }
                    shortInstrumentName = fallback;
                    occupiedShortNames.add(shortInstrumentName);
                }
            }

            activity.logo.notationOutput += instrumentName + "Voice = ";
            if (tNumber > startDrums - 1) {
                activity.logo.notationOutput += "\\new DrumStaff \\with {\n";
            } else {
                activity.logo.notationOutput += "\\new Staff \\with {\n";
            }
            activity.logo.notationOutput += '   \\clef "' + last(clef) + '"\n';
            activity.logo.notationOutput += "   instrumentName = " + toLilypondString(label) + "\n";
            if (tNumber > startDrums - 1) {
                activity.logo.notationOutput +=
                    '   shortInstrumentName = "' + "d" + drumStaves + '"\n';
                activity.logo.notationOutput += '   midiInstrument = "drums"\n';
            } else {
                activity.logo.notationOutput +=
                    '   shortInstrumentName = "' + shortInstrumentName + '"\n';
                activity.logo.notationOutput += '   midiInstrument = "acoustic grand"\n';
            }
            // Automatic note splitting
            // activity.logo.notationOutput += '\n   \\remove "Note_heads_engraver"\n   \\consists "Completion_heads_engraver"\n   \\remove "Rest_engraver"\n   \\consists "Completion_rest_engraver"\n'

            activity.logo.notationOutput +=
                '\n} { \\clef "' + last(clef) + '" \\' + instrumentName + " }\n\n";
        } else {
            clef.push("");
        }
    }

    // Begin the SCORE section.
    activity.logo.notationOutput += "\n\\score {\n";
    activity.logo.notationOutput += "   <<\n";

    // Sort the staffs, treble on top, bass_8 on the bottom.
    for (let c = 0; c < CLEFS.length; c++) {
        for (const t in activity.logo.notationNotes) {
            let tNumber = t;
            if (typeof t === "string") {
                tNumber = Number(t);
            }

            if (clef[tNumber] === CLEFS[c]) {
                if (clonedStaging[t].length > 0) {
                    activity.logo.notationOutput += "      \\" + voiceIdentifiers[t] + "Voice\n";
                }
            }
        }
    }

    // Add GUITAR TAB in comments.
    activity.logo.notationOutput += activity.logo.guitarOutputHead;
    for (let c = 0; c < CLEFS.length; c++) {
        for (const t in activity.logo.notationNotes) {
            let tNumber = t;
            if (typeof t === "string") {
                tNumber = Number(t);
            }

            // Drum parts are written in \drummode, which a TabStaff cannot read.
            if (clef[tNumber] === CLEFS[c] && tNumber < startDrums) {
                if (clonedStaging[t].length > 0) {
                    activity.logo.notationOutput +=
                        '         \\context TabVoice = "' +
                        voiceIdentifiers[t] +
                        '" \\' +
                        voiceIdentifiers[t] +
                        "\n";
                }
            }
        }
    }

    // Close the SCORE sections.
    activity.logo.notationOutput += activity.logo.guitarOutputEnd;
    activity.logo.notationOutput += "\n   >>\n   \\layout {}\n\n";

    // Add MIDI OUTPUT in comments.
    activity.logo.notationOutput += activity.logo.MIDIOutput;

    // ADD TURTLE BLOCKS CODE HERE
    activity.logo.notationOutput += "% MUSIC BLOCKS CODE\n";
    activity.logo.notationOutput +=
        "% Below is the code for the Music Blocks project that generated this Lilypond file.\n%{\n\n";
    // prepareExport() returns json-encoded project data.
    const projectData = activity.prepareExport();
    activity.logo.notationOutput += escapeLilypondBlockComment(
        String(projectData ?? "").replace(/]],/g, "]],\n")
    );
    activity.logo.notationOutput += "\n%}\n\n";
    return activity.logo.notationOutput;
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        LILYPONDHEADER,
        getLilypondHeader,
        escapeLilypondString,
        escapeLilypondComment,
        escapeLilypondBlockComment,
        processLilypondNotes,
        saveLilypondOutput
    };
}
