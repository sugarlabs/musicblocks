/**
 * @license
 * MusicBlocks v3.8.0
 * Copyright (C) 2026 Sugarlabs
 *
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

"use strict";

/**
 * Save as MIDI writes a drum note from DRUM_MIDI_MAP and falls back to 36, a kick
 * drum, when the drum is not in the map. Every drum the palette offers therefore
 * needs an entry, or choosing it writes a kick and the file no longer says which
 * drum was played.
 */

global.Tone = require("./tonemock.js");
global.clampNumber = require("../utils-logic").clampNumber;

const { DRUMNAMES } = require("../synthutils");
const { DRUM_MIDI_MAP, REVERSE_DRUM_MIDI_MAP } = require("../musicutils-constants");

/** The drum names the palette offers, which are also what a saved note records. */
const drumNames = DRUMNAMES.map(drum => drum[1]);

describe("drum MIDI map", () => {
    test("every drum the palette offers has a MIDI key", () => {
        const unmapped = drumNames.filter(name => !(name in DRUM_MIDI_MAP));
        expect(unmapped).toEqual([]);
    });

    test("every drum maps to a General MIDI percussion key", () => {
        drumNames.forEach(name => {
            const key = DRUM_MIDI_MAP[name];
            expect(Number.isInteger(key)).toBe(true);
            expect(key).toBeGreaterThanOrEqual(35);
            expect(key).toBeLessThanOrEqual(88);
        });
    });

    test("every name the import map lists is a drum the palette offers", () => {
        // A key with no name here imports as a kick drum, and a misspelt name
        // would import as nothing at all, so both maps have to name real drums.
        Object.keys(REVERSE_DRUM_MIDI_MAP).forEach(key => {
            const names = REVERSE_DRUM_MIDI_MAP[key];
            expect(Array.isArray(names)).toBe(true);
            names.forEach(name => expect(drumNames).toContain(name));
        });
    });
});
