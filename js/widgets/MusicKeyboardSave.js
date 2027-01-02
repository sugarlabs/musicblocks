// Copyright (c) 2026 Music Blocks contributors
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global _, DEFAULTVOICE, SOLFEGECONVERSIONTABLE, toFraction */
/* exported MusicKeyboardSave */

const MusicKeyboardSave = {
    install(deps) {
        const { activity } = deps;
        this._save = function () {
            this.processSelected();
            const selectedNotes = deps.getSelectedNotes();

            // Each nested Note plays one duration on one instrument. Play Drum
            // carries its own instrument, so it can share any Note of that length.
            const groupChord = note => {
                const groups = [];
                note.noteOctave.forEach((pitch, index) => {
                    const duration = note.duration[index];
                    const voice = pitch === "drumnull" ? null : note.voice[index] || DEFAULTVOICE;
                    let group = groups.find(
                        g => g.duration === duration && (!voice || !g.voice || g.voice === voice)
                    );
                    if (!group) {
                        group = { duration, voice, indices: [] };
                        groups.push(group);
                    }
                    group.voice ??= voice;
                    group.indices.push(index);
                });
                // The outermost Note sets the start time of the next column.
                return groups.sort((a, b) => b.duration - a.duration);
            };
            const pitchVoice = note => note.groups.find(group => group.voice)?.voice ?? null;
            // A pitch block uses 3 blocks; hertz and Play Drum use 2.
            const blockCount = pitch => (typeof pitch === "string" && pitch !== "drumnull" ? 3 : 2);

            // This function organizes notes into groups with same voices.
            // We need to cluster adjacent notes with same voice to wrap
            // "settimbre" block .  eg, piano-do piano-re piano-mi
            // guitar-fa piano-sol piano-la piano-ti --> piano-[do re mi]
            // guitar-fa piano-[la ti]
            /**
             * Process the selected notes and organize them into groups based on voice similarity.
             * Adjacent notes with the same voice are clustered together to facilitate wrapping in "settimbre" block.
             * For example, notes like piano-do piano-re piano-mi guitar-fa piano-sol piano-la piano-ti
             * will be organized into clusters such as piano-[do re mi], guitar-fa, and piano-[sol la ti].
             *
             * @param {Array<Object>} selectedNotes - Array of selected notes to be processed.
             * @returns {Array<Array<number>>} - Array of arrays containing indices of selected notes grouped by voice.
             */
            this._clusterNotes = selectedNotes => {
                let i = 0;
                const newNotes = [];
                let prevNote = DEFAULTVOICE;
                while (i < selectedNotes.length) {
                    const voice = pitchVoice(selectedNotes[i]);
                    if (i === 0) {
                        newNotes.push([i]);
                        if (voice !== null) {
                            prevNote = voice;
                        }
                    } else if (voice === null) {
                        // Don't trigger a new group with drums only.
                        newNotes[newNotes.length - 1].push(i);
                    } else if (selectedNotes[i].noteOctave[0] === "R") {
                        // Don't trigger a new group with a rest
                        newNotes[newNotes.length - 1].push(i);
                    } else if (voice !== prevNote) {
                        newNotes.push([i]);
                        prevNote = voice;
                    } else {
                        newNotes[newNotes.length - 1].push(i);
                        prevNote = voice;
                    }
                    i++;
                }
                return newNotes;
            };

            const actionGroupInterval = 50;
            const actionGroups = Math.ceil(selectedNotes.length / actionGroupInterval);

            if (actionGroups === 0) {
                activity.textMsg(_("No notes to save."), 3000);
                return;
            }

            for (let actionGroup = 0; actionGroup < actionGroups; actionGroup++) {
                const currentSelectedNotes = selectedNotes
                    .slice(
                        actionGroup * actionGroupInterval,
                        (actionGroup + 1) * actionGroupInterval
                    )
                    .map(note => ({ ...note, groups: groupChord(note) }));

                const newNotes = this._clusterNotes(currentSelectedNotes);
                const newStack = [
                    [0, ["action", { collapsed: false }], 100, 100, [null, 1, 2, null]],
                    [1, ["text", { value: _("action") + "" + actionGroup }], 0, 0, [0]],
                    [2, "hidden", 0, 0, [0, selectedNotes.length === 0 ? null : 3]]
                ];

                // Add BPM
                newStack.push(
                    [3, "setmasterbpm2", 0, 0, [2, 4, 5, 8]],
                    [4, ["number", { value: this.bpm }], 0, 0, [3]],
                    [5, "divide", 0, 0, [3, 6, 7]],
                    [6, ["number", { value: 1 }], 0, 0, [5]],
                    [7, ["number", { value: 4 }], 0, 0, [5]],
                    [8, "vspace", 0, 0, [3, 9]]
                );

                // Link the clamp as it is emitted. Its contents can include any
                // number of nested Notes and instrument changes.
                const addTimbre = (parent, voice, next = null) => {
                    const id = newStack.length;
                    newStack.push(
                        [id, "settimbre", 0, 0, [parent, id + 1, id + 3, id + 2]],
                        [id + 1, ["voicename", { value: voice }], 0, 0, [id]],
                        [id + 2, "hidden", 0, 0, [id, next]]
                    );
                    newStack[parent][4][1] = id;
                    if (next !== null) newStack[next][4][0] = id + 2;
                    return id;
                };

                let prevId = 8;
                for (const selectedNotesGrp of newNotes) {
                    const voice =
                        pitchVoice(currentSelectedNotes[selectedNotesGrp[0]]) || DEFAULTVOICE;
                    let endOfStackIdx = addTimbre(prevId, voice);
                    prevId = endOfStackIdx + 2;

                    for (let i = 0; i < selectedNotesGrp.length; i++) {
                        const note = currentSelectedNotes[selectedNotesGrp[i]];

                        // Add the Note block and its value
                        const idx = newStack.length;
                        newStack.push([
                            idx,
                            "newnote",
                            0,
                            0,
                            [endOfStackIdx, idx + 2, idx + 1, null]
                        ]);
                        const n = newStack[idx][4].length;
                        if (i === 0) {
                            // the action block
                            newStack[endOfStackIdx][4][n - 2] = idx;
                        } else {
                            // the previous note block
                            newStack[endOfStackIdx][4][n - 1] = idx;
                        }

                        endOfStackIdx = idx;

                        const delta = 5;

                        // Add a vspace to prevent divide block from obscuring the pitch block.
                        newStack.push([idx + 1, "vspace", 0, 0, [idx, idx + delta]]);

                        // note value is saved as a fraction
                        newStack.push([idx + 2, "divide", 0, 0, [idx, idx + 3, idx + 4]]);
                        const obj = toFraction(note.groups[0].duration);
                        newStack.push([idx + 3, ["number", { value: obj[0] }], 0, 0, [idx + 2]]);
                        newStack.push([idx + 4, ["number", { value: obj[1] }], 0, 0, [idx + 2]]);

                        let thisBlock = idx + delta;

                        // We need to point to the previous note or pitch block.
                        let previousBlock = idx + 1; // Note block

                        // The last connection in last pitch block is null.
                        const lastConnection = null;

                        if (note.noteOctave[0] === "R") {
                            newStack.push([
                                thisBlock + 1,
                                "rest2",
                                0,
                                0,
                                [previousBlock, lastConnection]
                            ]);
                        } else {
                            const pitchHeads = [];
                            for (let j = 0; j < note.noteOctave.length; j++) {
                                if (j > 0) {
                                    thisBlock = previousBlock + blockCount(note.noteOctave[j - 1]);
                                    const n = newStack[previousBlock][4].length;
                                    newStack[previousBlock][4][n - 1] = thisBlock;
                                }
                                pitchHeads.push(thisBlock);
                                if (note.noteOctave[j] === "drumnull") {
                                    newStack.push([
                                        thisBlock,
                                        "playdrum",
                                        0,
                                        0,
                                        [previousBlock, thisBlock + 1, lastConnection]
                                    ]);
                                    newStack.push([
                                        thisBlock + 1,
                                        ["drumname", { value: note.voice[j] }],
                                        0,
                                        0,
                                        [thisBlock]
                                    ]);
                                } else if (typeof note.noteOctave[j] === "string") {
                                    newStack.push([
                                        thisBlock,
                                        "pitch",
                                        0,
                                        0,
                                        [
                                            previousBlock,
                                            thisBlock + 1,
                                            thisBlock + 2,
                                            lastConnection
                                        ]
                                    ]);
                                    if (["#", "b", "♯", "♭"].includes(note.noteOctave[j][1])) {
                                        newStack.push([
                                            thisBlock + 1,
                                            [
                                                "solfege",
                                                {
                                                    value:
                                                        SOLFEGECONVERSIONTABLE[
                                                            note.noteOctave[j][0]
                                                        ] + note.noteOctave[j][1]
                                                }
                                            ],
                                            0,
                                            0,
                                            [thisBlock]
                                        ]);
                                        newStack.push([
                                            thisBlock + 2,
                                            [
                                                "number",
                                                {
                                                    value: note.noteOctave[j][
                                                        note.noteOctave[j].length - 1
                                                    ]
                                                }
                                            ],
                                            0,
                                            0,
                                            [thisBlock]
                                        ]);
                                    } else {
                                        newStack.push([
                                            thisBlock + 1,
                                            [
                                                "solfege",
                                                {
                                                    value: SOLFEGECONVERSIONTABLE[
                                                        note.noteOctave[j][0]
                                                    ]
                                                }
                                            ],
                                            0,
                                            0,
                                            [thisBlock]
                                        ]);
                                        newStack.push([
                                            thisBlock + 2,
                                            [
                                                "number",
                                                {
                                                    value: note.noteOctave[j][
                                                        note.noteOctave[j].length - 1
                                                    ]
                                                }
                                            ],
                                            0,
                                            0,
                                            [thisBlock]
                                        ]);
                                    }
                                } else {
                                    newStack.push([
                                        thisBlock,
                                        "hertz",
                                        0,
                                        0,
                                        [previousBlock, thisBlock + 1, lastConnection]
                                    ]);
                                    newStack.push([
                                        thisBlock + 1,
                                        ["number", { value: note.noteOctave[j] }],
                                        0,
                                        0,
                                        [thisBlock]
                                    ]);
                                }
                                previousBlock = thisBlock;
                            }
                            // Nest each additional voice so all tones start together.
                            let space = idx + 1;
                            let activeVoice = voice;
                            for (const [index, group] of note.groups.entries()) {
                                const heads = group.indices.map(j => pitchHeads[j]);
                                for (let j = 0; j < heads.length; j++) {
                                    const pitch = newStack[heads[j]];
                                    pitch[4][0] = j === 0 ? space : heads[j - 1];
                                    pitch[4][pitch[4].length - 1] = heads[j + 1] ?? null;
                                }
                                newStack[space][4][1] = heads[0];
                                const next = note.groups[index + 1];
                                if (!next) break;
                                const changeVoice = next.voice && next.voice !== activeVoice;
                                const parent = changeVoice
                                    ? addTimbre(space, next.voice, heads[0])
                                    : space;
                                const after = changeVoice ? null : heads[0];
                                activeVoice = next.voice ?? activeVoice;
                                const child = newStack.length;
                                const fraction = toFraction(next.duration);
                                newStack.push(
                                    [child, "newnote", 0, 0, [parent, child + 2, child + 1, after]],
                                    [child + 1, "vspace", 0, 0, [child, null]],
                                    [child + 2, "divide", 0, 0, [child, child + 3, child + 4]],
                                    [
                                        child + 3,
                                        ["number", { value: fraction[0] }],
                                        0,
                                        0,
                                        [child + 2]
                                    ],
                                    [
                                        child + 4,
                                        ["number", { value: fraction[1] }],
                                        0,
                                        0,
                                        [child + 2]
                                    ]
                                );
                                if (!changeVoice) {
                                    newStack[heads[0]][4][0] = child;
                                    newStack[space][4][1] = child;
                                }
                                space = child + 1;
                            }
                        }
                    }
                }
                this.activity.blocks.loadNewBlocks(newStack);
            }

            if (actionGroups > 1) activity.textMsg(_("New action blocks generated."), 3000);
            else activity.textMsg(_("New action block generated."), 3000);
        };
    }
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = MusicKeyboardSave;
}
