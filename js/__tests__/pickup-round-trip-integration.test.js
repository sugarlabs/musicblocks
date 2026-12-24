/**
 * @license
 * MusicBlocks
 * Copyright (C) 2026 Music Blocks Contributors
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

/**
 * A pickup exported to ABC and MusicXML and imported again, with the real staging, exporters
 * and importers, to check that the first barline stays where it was.
 */

const ABCJS = require("../../lib/abc.min.js");
const Notation = require("../notation");
const saveMxmlOutput = require("../mxml");
const { getABCHeader, processABCNotes } = require("../abc");
const { processLilypondNotes } = require("../lilypond");
const { setupActivityAbcParser } = require("../activity/abc-parser.js");
const { setupActivityMxmlParser } = require("../activity/mxml-parser.js");
const constants = require("../utils/musicutils-constants.js");
const rhythm = require("../utils/musicutils-rhythm.js");
const { GCD, rationalToFraction, toFraction } = require("../utils/utils-logic.js");

const NOTATION_FIELDS = {
    NOTATIONNOTE: 0,
    NOTATIONDURATION: 1,
    NOTATIONDOTCOUNT: 2,
    NOTATIONTUPLETVALUE: 3,
    NOTATIONROUNDDOWN: 4,
    NOTATIONINSIDECHORD: 5,
    NOTATIONSTACCATO: 6
};

beforeAll(() => {
    Object.assign(global, NOTATION_FIELDS, constants, rhythm, {
        GCD,
        rationalToFraction,
        toFraction,
        _: str => str,
        last: list => list[list.length - 1],
        toFixed2: number => parseFloat(number.toFixed(2)),
        frequencyToPitch: jest.fn(),
        getMidiDrum: () => ({}),
        VOICENAMES: [],
        DRUMNAMES: []
    });
});

const nameOf = block => (Array.isArray(block[1]) ? block[1][0] : block[1]);

// Stages a tune: the beats of its meter, the pickup, a key if it has one, then each note as
// [pitch, length].
const stage = ({ beats, pickup, key, notes }) => {
    const singer = { staccato: [], instrumentNames: [], voices: [] };
    const notation = new Notation({
        turtles: { ithTurtle: () => ({ singer }) },
        logo: { updateNotation: jest.fn() }
    });
    notation._notationStaging[0] = [];
    notation._notationDrumStaging[0] = [];
    notation._markup[0] = [];
    notation.notationMeter(0, beats, 4);
    notation.notationPickup(0, pickup);
    if (key) notation.notationKey(0, key, "major");
    notes.forEach(([pitch, length]) =>
        notation.doUpdateNotation([pitch], 1 / length, 0, false, [])
    );
    return notation.notationStaging;
};

const toAbc = tune => {
    const logo = { notationNotes: { 0: "" }, notation: { notationStaging: stage(tune) } };
    processABCNotes(logo, "0");
    return logo.notationNotes["0"];
};
const toMxml = tune => saveMxmlOutput({ notation: { notationStaging: stage(tune) } });
const toLilypond = tune => {
    const logo = { notationNotes: { 0: "" }, notation: { notationStaging: stage(tune) } };
    processLilypondNotes({ freygish: "" }, logo, 0);
    return logo.notationNotes["0"];
};

// The meter, pickup and notes of the blocks an importer loads, as stage() takes them.
const importTune = async (setup, method, source) => {
    const loadNewBlocks = jest.fn();
    const activity = { errorMsg: jest.fn(), blocks: { loadNewBlocks } };
    setup(activity);
    await activity[method](source);
    expect(loadNewBlocks).toHaveBeenCalledTimes(1);

    const [blocks] = loadNewBlocks.mock.calls[0];
    const byId = new Map(blocks.map(block => [block[0], block]));
    const valueOf = id => byId.get(id)[1][1].value;
    const lengthOf = block => {
        const divide = byId.get(block[4][1]);
        return valueOf(divide[4][1]) / valueOf(divide[4][2]);
    };
    const pickups = blocks.filter(block => nameOf(block) === "pickup");
    expect(pickups).toHaveLength(1);
    const meter = blocks.find(block => nameOf(block) === "meter");
    return {
        beats: valueOf(meter[4][1]),
        pickup: lengthOf(pickups[0]),
        notes: blocks
            .filter(block => nameOf(block) === "newnote")
            .map(note => {
                let inside = byId.get(note[4][2]);
                while (nameOf(inside) !== "pitch") inside = byId.get(inside[4].at(-1));
                return [`${valueOf(inside[4][1])}${valueOf(inside[4][2])}`, lengthOf(note)];
            })
    };
};

describe("a pickup before a full measure", () => {
    it.each([
        ["thirty-second", 4, 1 / 32, "G1/2 | C4 D4 E4 F4 | ", ["1"]],
        ["triplet eighth in 3/4", 3, 1 / 12, "(3:2:1G2 | C4 D4 E4 | ", ["8"]],
        ["dotted sixteenth", 4, 3 / 32, "G3/2 | C4 D4 E4 F4 | ", ["3"]],
        ["dotted eighth", 4, 3 / 16, "G3 | C4 D4 E4 F4 | ", ["6"]],
        ["dotted quarter", 4, 3 / 8, "G6 | C4 D4 E4 F4 | ", ["12"]]
    ])("keeps its first barline after a %s", async (_name, beats, pickup, abc, durations) => {
        const measure = ["C4", "D4", "E4", "F4"].slice(0, beats).map(pitch => [pitch, 1 / 4]);
        const tune = { beats, pickup, notes: [["G4", pickup], ...measure] };
        const mxml = toMxml(tune);

        expect(toAbc(tune)).toContain(abc);
        const [first] = new DOMParser()
            .parseFromString(mxml, "application/xml")
            .getElementsByTagName("measure");
        expect(first.getAttribute("implicit")).toBe("yes");
        expect(Array.from(first.getElementsByTagName("duration"), d => d.textContent)).toEqual(
            durations
        );

        const [parsed] = ABCJS.parseOnly(`${getABCHeader()}K:C\n${toAbc(tune)}\n`);
        const fromAbc = await importTune(setupActivityAbcParser, "parseABC", parsed);
        const fromMxml = await importTune(setupActivityMxmlParser, "parseMXML", mxml);

        for (const imported of [fromAbc, fromMxml]) {
            expect(imported).toEqual(tune);
            expect(toAbc(imported)).toBe(toAbc(tune));
            expect(toMxml(imported)).toBe(mxml);
        }
    });

    it("puts the first two barlines in the same places in every export after a key change", () => {
        const full = ["C4", "D4", "E4", "F4", "G4", "A4"].map(pitch => [pitch, 1 / 4]);
        const tune = { beats: 3, pickup: 1 / 12, key: "G", notes: [["G4", 1 / 12], ...full] };

        expect(toAbc(tune)).toContain("(3:2:1G2 | C4 D4 E4 | ");
        const measures = new DOMParser()
            .parseFromString(toMxml(tune), "application/xml")
            .getElementsByTagName("measure");
        expect(
            Array.from(measures, measure =>
                Array.from(measure.getElementsByTagName("step"), step => step.textContent).join("")
            )
        ).toEqual(["G", "CDE", "FGA"]);
        // Lilypond places its own barlines from the meter and the length of the pickup.
        expect(toLilypond(tune)).toMatch(
            /\\time 3\/4\s+\\partial 1\*1\/12\s+\\key g \\major\s+\\tuplet 3\/2 \{ g' 8\} c'4 d'4 e'4 /
        );
    });
});
