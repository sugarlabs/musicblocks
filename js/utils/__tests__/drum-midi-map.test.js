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

/**
 * The drums this change added, and the General MIDI key each one plays. Two drums
 * can share a key, so the reverse map names both under it; the one the key is
 * named after stays first, and that is what an import of that key gives back.
 */
const ADDED = {
    "electronic soft kick": 36,
    "electronic hollow kick": 36,
    "electronic snare": 40,
    "electronic hi snare": 38,
    "electronic cymbal": 49,
    "electronic triangle": 81,
    "electronic blip": 82,
    "electronic tick": 75,
    "bottle": 76,
    "bubbles": 73,
    "cat": 78,
    "cricket": 70,
    "dog": 77,
    "duck": 71
};

describe("drum MIDI map", () => {
    test("every drum the palette offers has a MIDI key", () => {
        const unmapped = drumNames.filter(name => !(name in DRUM_MIDI_MAP));
        expect(unmapped).toEqual([]);
    });

    test("every drum maps to a General MIDI percussion key", () => {
        // 35 to 81 is the General MIDI percussion range, and 82 is the shaker, which
        // Music Blocks already used for the chime. Raindrop is the map's one
        // documented exception, a custom key that is not in General MIDI at all.
        drumNames
            .filter(name => name !== "raindrop")
            .forEach(name => {
                const key = DRUM_MIDI_MAP[name];
                expect(Number.isInteger(key)).toBe(true);
                expect(key).toBeGreaterThanOrEqual(35);
                expect(key).toBeLessThanOrEqual(82);
            });
        expect(DRUM_MIDI_MAP.raindrop).toBe(88);
    });

    test("a shared key keeps the drum it is named after first", () => {
        // Importing a key gives back the first name under it, so the canonical drum
        // has to stay first for the drums added here not to change what imports.
        expect(REVERSE_DRUM_MIDI_MAP[36][0]).toBe("kick drum");
        expect(REVERSE_DRUM_MIDI_MAP[38][0]).toBe("snare drum");
        expect(REVERSE_DRUM_MIDI_MAP[40][0]).toBe("snare hard");
        expect(REVERSE_DRUM_MIDI_MAP[49][0]).toBe("crash");
        expect(REVERSE_DRUM_MIDI_MAP[81][0]).toBe("triangle bell");
        expect(REVERSE_DRUM_MIDI_MAP[82][0]).toBe("chime");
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

    test("every name the import map lists maps back to that key", () => {
        Object.entries(REVERSE_DRUM_MIDI_MAP).forEach(([key, names]) => {
            names.forEach(name => expect(DRUM_MIDI_MAP[name]).toBe(Number(key)));
        });
    });

    test("every key the save map writes is a key the import map knows", () => {
        // Save as MIDI reads the forward map and an import reads the reverse one. A
        // drum whose key has no name in the reverse map imports as a kick drum, which
        // is the bug this change is about, so every key written has to be known.
        const unknown = [];
        Object.entries(DRUM_MIDI_MAP).forEach(([drum, key]) => {
            const names = REVERSE_DRUM_MIDI_MAP[key];
            if (!Array.isArray(names) || names.length === 0) {
                unknown.push(`${drum} (${key})`);
            }
        });
        expect(unknown).toEqual([]);
    });

    test("a saved drum imports as a drum that saves the same key", () => {
        // The round trip Save as MIDI then import has to land on the key that was
        // written. Several drums can share a key, so the name that comes back is the
        // canonical one for that key rather than the name that was saved.
        const wrong = drumNames.filter(name => {
            const key = DRUM_MIDI_MAP[name];
            const names = REVERSE_DRUM_MIDI_MAP[key] || [];
            return names.length === 0 || DRUM_MIDI_MAP[names[0]] !== key;
        });
        expect(wrong).toEqual([]);
    });

    test("the drums added here keep the key they were given, both ways", () => {
        Object.entries(ADDED).forEach(([drum, key]) => {
            expect(DRUM_MIDI_MAP[drum]).toBe(key);
            expect(REVERSE_DRUM_MIDI_MAP[key]).toContain(drum);
        });
    });
});
