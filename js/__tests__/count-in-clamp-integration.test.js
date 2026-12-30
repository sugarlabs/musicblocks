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
 * Counting notes runs them silently first. The notes after them must play as if nothing had
 * been counted. These tests play notes with the real player, note counters and clamps.
 */

global._ = str => str;
Object.assign(
    global,
    require("../logoconstants"),
    require("../utils/utils-logic"),
    require("../utils/musicutils-constants"),
    require("../utils/musicutils-rhythm"),
    require("../utils/musicutils")
);
global.last = list => list[list.length - 1];
global.toFixed2 = number => parseFloat(number.toFixed(2));

const Singer = require("../turtle-singer");
global.Singer = Singer;
const Notation = require("../notation");
const { Logo } = require("../logo");
const setupRhythmActions = require("../turtleactions/RhythmActions");
const setupVolumeActions = require("../turtleactions/VolumeActions");

describe.each([
    ["Note counter", "numberOfNotes", 1],
    ["Sum note values", "noteCounter", 1 / 8]
])("%s inside a clamp", (_block, counter, counted) => {
    let activity;
    let singer;
    let played;
    let endClamp;

    beforeEach(() => {
        const turtle = {
            blink: jest.fn(),
            doWait: jest.fn(),
            painter: { doPenUp: jest.fn(), doSetXY: jest.fn(), doSetHeading: jest.fn() },
            queue: [],
            endOfClampSignals: {},
            butNotThese: {}
        };
        singer = new Singer(turtle);
        turtle.singer = singer;
        singer.instrumentNames = [DEFAULTVOICE];
        singer.synthVolume = { [DEFAULTVOICE]: [50] };

        activity = {
            turtles: { ithTurtle: () => turtle, getTurtle: () => turtle, turtleList: [turtle] },
            blocks: { visible: false, blockList: { clamp: { name: "clamp" } } },
            errorMsg: jest.fn()
        };
        const notation = new Notation(activity);
        notation.notationStaging = { 0: [] };
        notation.notationDrumStaging = { 0: [] };
        played = [];
        activity.logo = {
            activity,
            notation,
            turtles: activity.turtles,
            boxes: {},
            turtleHeaps: {},
            turtleDicts: {},
            firstNoteTime: null,
            synth: {
                inTemperament: "equal",
                start: jest.fn(),
                rampTo: jest.fn(),
                setVolume: jest.fn(),
                trigger: (_turtle, note, seconds) => {
                    const length = (seconds * TARGETBPM) / TONEBPM;
                    const volume = last(singer.synthVolume[DEFAULTVOICE]);
                    played.push([note, Number(length.toFixed(3)), volume]);
                }
            },
            runWithoutNotation: Logo.prototype.runWithoutNotation,
            _midiData: {},
            runFromBlockNow: (_logo, _turtle, playCounted) => playCounted(),
            constructListenerName: name => name,
            setDispatchBlock: jest.fn(),
            setTurtleListener: (_turtle, _name, listener) => (endClamp = listener),
            dispatchTurtleSignals: jest.fn(),
            specialArgs: [],
            _timerManager: { setTimeout: jest.fn() }
        };
        turtle.activity = activity;
        turtle.listeners = {};
        setupRhythmActions(activity);
        setupVolumeActions(activity);
    });

    // Plays an eighth note.
    const play = name => {
        const { blockList } = activity.blocks;
        const blk = `note${Object.keys(blockList).length}`;
        blockList[blk] = { name: "newnote", connections: [null, null, null, null] };
        singer.notePitches[blk] = [name.slice(0, -1)];
        singer.noteOctaves[blk] = [Number(name.slice(-1))];
        singer.noteCents[blk] = [0];
        singer.noteHertz[blk] = [0];
        singer.noteBeat[blk] = 1;
        singer.noteBeatValues[blk] = 8;
        singer.noteDrums[blk] = [];
        singer.oscList[blk] = [];
        singer.embeddedGraphics[blk] = [];
        singer.inNoteBlock.push(blk);
        Singer.processNote(activity, 8, false, blk, 0);
        singer.inNoteBlock.pop();
    };

    test.each([
        [
            "Tie",
            () => Singer.RhythmActions.doTie(0, "clamp"),
            ["C4", "C4", "D4", "D4"],
            [
                ["C4", 0.25, 50],
                ["D4", 0.25, 50]
            ]
        ],
        [
            "Swing",
            () => Singer.RhythmActions.addSwing(1 / 24, 1 / 8, 0, "clamp"),
            ["C4", "D4", "E4", "F4"],
            [
                ["C4", 0.167, 50],
                ["D4", 0.083, 50],
                ["E4", 0.167, 50],
                ["F4", 0.083, 50]
            ]
        ],
        [
            "Skip notes",
            () => (singer.skipFactor = 3),
            ["C4", "D4", "E4", "F4"],
            [
                ["C4", 0.125, 50],
                ["F4", 0.125, 50]
            ]
        ],
        [
            "Crescendo",
            () => Singer.VolumeActions.doCrescendo("crescendo", 10, 0, "clamp"),
            ["C4", "D4", "E4", "F4"],
            [
                ["C4", 0.125, 60],
                ["D4", 0.125, 70],
                ["E4", 0.125, 80],
                ["F4", 0.125, 90]
            ]
        ]
    ])("%s plays its notes as if none had been counted", (_name, begin, notes, expected) => {
        begin();
        play(notes[0]);
        expect(Singer[counter](activity.logo, 0, () => play("G5"))).toBe(counted);
        notes.slice(1).forEach(play);

        expect(played).toEqual(expected);
        expect(activity.errorMsg).not.toHaveBeenCalled();
    });

    test("a drum first used in the counted notes joins the Crescendo when it plays", () => {
        const { doCrescendo, initSynthVolume } = Singer.VolumeActions;
        const useDrum = () => initSynthVolume("snare drum", 50, 0);
        doCrescendo("crescendo", 10, 0, "clamp");
        play("C4");
        Singer[counter](activity.logo, 0, () => {
            useDrum();
            play("G5");
        });

        expect(singer.synthVolume).toEqual({ [DEFAULTVOICE]: [50, 60] });

        useDrum();
        endClamp();
        expect(singer.synthVolume).toEqual({ [DEFAULTVOICE]: [50], "snare drum": [50] });
    });
});
