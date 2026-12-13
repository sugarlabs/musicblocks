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

"use strict";

// MusicXML round-trip conformance harness.
//
// Music Blocks exports a project to MusicXML in js/mxml.js and imports it back
// in js/activity/mxml-parser.js, but the two sides are only ever tested apart.
// Nothing checks that a note survives the trip out and back, which is why silent
// drops keep slipping through one at a time (staccato #10633, every-drum-in-a-note
// #10235, ...).
//
// This harness chains the real exporter and the real importer:
//
//   notationStaging --export(mxml.js)--> MusicXML --import(mxml-parser.js)--> blockList
//
// The exporter reads a notationStaging structure and the importer emits a block
// list, so the two ends are not the same representation. summarizeBlocks() reduces
// the imported block list to the musical content a round trip must preserve -- note,
// rest and staccato counts, pitch names and drum names -- so a corpus can assert on
// it. The split into separate pitched and percussion voices (each its own start
// stack) means counts are aggregated across every stack, not per stack.

const saveMxmlOutput = require("../mxml");
const { frequencyToPitch } = require("../utils/musicutils");
const { GCD } = require("../utils/utils-logic");
const { DRUM_MIDI_MAP, REVERSE_DRUM_MIDI_MAP } = require("../utils/musicutils-constants");
const { setupActivityMxmlParser } = require("../activity/mxml-parser");

// Wires the globals that the standalone exporter and importer read at call time.
// Idempotent, so it is safe to call from every entry point.
function setupGlobals() {
    if (typeof global._ !== "function") global._ = x => x;
    global.frequencyToPitch = frequencyToPitch;
    global.getMidiDrum = () => DRUM_MIDI_MAP;
    global.GCD = GCD;
    global.DRUM_MIDI_MAP = DRUM_MIDI_MAP;
    global.REVERSE_DRUM_MIDI_MAP = REVERSE_DRUM_MIDI_MAP;
}

// Runs the production exporter on a notationStaging structure.
function exportStagingToMxml(notationStaging) {
    setupGlobals();
    return saveMxmlOutput({ notation: { notationStaging } });
}

// Runs the production importer on a MusicXML string and returns the block list it
// would hand to loadNewBlocks (or [] if it rejected the input).
async function importMxmlToBlocks(xml) {
    setupGlobals();
    let captured = [];
    const activity = {
        errorMsg: () => {},
        blocks: { loadNewBlocks: blocks => (captured = blocks) }
    };
    setupActivityMxmlParser(activity);
    await activity.parseMXML(xml);
    return captured || [];
}

// Same import as importMxmlToBlocks, but exposes what the parser reported: the
// error messages, how many times it started a load, and its return value.
async function importMxmlDetailed(xml) {
    setupGlobals();
    const errors = [];
    let loadCalls = 0;
    const activity = {
        errorMsg: msg => errors.push(msg),
        blocks: {
            loadNewBlocks: blocks => {
                loadCalls += 1;
                return blocks;
            }
        }
    };
    setupActivityMxmlParser(activity);
    const result = await activity.parseMXML(xml);
    return { errors, loadCalls, result };
}

const nameOf = block => (Array.isArray(block[1]) ? block[1][0] : block[1]);

const valueOf = block => {
    const info = block[1];
    if (Array.isArray(info) && info[1] && typeof info[1] === "object") {
        return info[1].value;
    }
    return undefined;
};

// Reduces an imported block list to the musical content a round trip must preserve.
//
// Pitch names are read from each pitch block's own notename child, not from every
// notename block: the key signature (setkey2) carries a notename too, and counting
// it would report the key as an extra pitch.
function summarizeBlocks(blockList) {
    const list = Array.isArray(blockList) ? blockList : [];
    const byId = new Map();
    for (const block of list) {
        if (Array.isArray(block)) byId.set(block[0], block);
    }

    const summary = {
        noteCount: 0,
        staccatoCount: 0,
        restCount: 0,
        pitches: [],
        drums: []
    };

    for (const block of list) {
        if (!Array.isArray(block)) continue;
        switch (nameOf(block)) {
            case "newnote":
                summary.noteCount += 1;
                break;
            case "newstaccato":
                summary.staccatoCount += 1;
                break;
            case "rest2":
                summary.restCount += 1;
                break;
            case "pitch": {
                const connections = Array.isArray(block[4]) ? block[4] : [];
                const nameBlock = byId.get(connections[1]);
                if (nameBlock && nameOf(nameBlock) === "notename") {
                    summary.pitches.push(valueOf(nameBlock));
                }
                break;
            }
            case "drumname":
                summary.drums.push(valueOf(block));
                break;
            default:
                break;
        }
    }

    summary.pitches.sort();
    summary.drums.sort();
    return summary;
}

// Exports a staging structure, imports the result, and summarizes it.
async function roundTrip(notationStaging) {
    const xml = exportStagingToMxml(notationStaging);
    const blocks = await importMxmlToBlocks(xml);
    return { xml, blocks, summary: summarizeBlocks(blocks) };
}

// Builds one notationStaging note entry in the shape the exporter expects:
// [pitches, noteValue, dotCount, tupletValue, roundDown, slur, staccato, drums].
function note(pitches, noteValue = 4, { staccato = false, drums = null } = {}) {
    return [pitches, noteValue, 0, null, null, false, staccato, drums];
}

module.exports = {
    setupGlobals,
    exportStagingToMxml,
    importMxmlToBlocks,
    importMxmlDetailed,
    summarizeBlocks,
    roundTrip,
    note,
    nameOf,
    valueOf
};
