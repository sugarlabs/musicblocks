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

/* global describe, it, test, expect, beforeEach */

const {
    ProjectValidator,
    validateProject,
    VALIDATOR_CODES,
    formatMessage
} = require("../project-validator");

describe("ProjectValidator", () => {
    beforeEach(() => {
        global._ = s => s;
    });

    describe("Edge cases & empty projects", () => {
        test("returns empty report for null or undefined activity", () => {
            expect(validateProject(null)).toEqual({
                summary: { errors: 0, warnings: 0, notices: 0, totalBlocks: 0, actionCount: 0 },
                items: []
            });
            expect(validateProject(undefined)).toEqual({
                summary: { errors: 0, warnings: 0, notices: 0, totalBlocks: 0, actionCount: 0 },
                items: []
            });
        });

        test("returns empty report for activity without blocks or with empty blockList", () => {
            expect(validateProject({})).toEqual({
                summary: { errors: 0, warnings: 0, notices: 0, totalBlocks: 0, actionCount: 0 },
                items: []
            });
            expect(validateProject({ blocks: { blockList: [] } })).toEqual({
                summary: { errors: 0, warnings: 0, notices: 0, totalBlocks: 0, actionCount: 0 },
                items: []
            });
        });

        test("handles sparse blockList containing nulls and trash blocks cleanly", () => {
            const blockList = [
                null,
                { name: "start", trash: true, connections: [null, null] },
                undefined,
                { name: "action", trash: true, connections: [null, null, null] }
            ];
            const report = validateProject({ blocks: { blockList } });
            expect(report.summary.totalBlocks).toBe(0);
            expect(report.items).toHaveLength(0);
        });
    });

    describe("Clean project validation", () => {
        test("reports 0 issues for a well-formed project with start, action, and calls", () => {
            // Stack 0: start -> nameddo("melody")
            // Stack 1: action("melody") -> note
            const blockList = [
                // 0: start
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                // 1: nameddo (calls melody)
                {
                    name: "nameddo",
                    trash: false,
                    privateData: "melody",
                    connections: [0, null]
                },
                // 2: action (defines melody)
                {
                    name: "action",
                    trash: false,
                    connections: [null, 3, 4]
                },
                // 3: text (name of action)
                {
                    name: "text",
                    trash: false,
                    value: "melody",
                    isValueBlock: () => true,
                    connections: [2]
                },
                // 4: forward (body of action)
                {
                    name: "forward",
                    trash: false,
                    connections: [2, 5, null],
                    protoblock: { args: 1, dockTypes: ["out", "numberin", "in"] }
                },
                // 5: number
                {
                    name: "number",
                    trash: false,
                    value: 100,
                    isValueBlock: () => true,
                    connections: [4]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            expect(report.summary.errors).toBe(0);
            expect(report.summary.warnings).toBe(0);
            expect(report.summary.notices).toBe(0);
            expect(report.summary.actionCount).toBe(1);
            expect(report.items).toHaveLength(0);
        });
    });

    describe("Missing and Mismatched Action Calls", () => {
        test("detects ERR_MISSING_ACTION when nameddo calls undefined action", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "nameddo",
                    trash: false,
                    privateData: "missingMelody",
                    connections: [0, null]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            expect(report.summary.errors).toBe(1);
            const err = report.items.find(i => i.code === VALIDATOR_CODES.ERR_MISSING_ACTION);
            expect(err).toBeDefined();
            expect(err.actionName).toBe("missingMelody");
            expect(err.message).toContain('Cannot find action "missingMelody"');
        });

        test("detects ERR_MISSING_ACTION when beginner do calls undefined action via text block", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "do",
                    trash: false,
                    connections: [0, 2, null]
                },
                {
                    name: "text",
                    trash: false,
                    value: "ghostAction",
                    isValueBlock: () => true,
                    connections: [1]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            expect(report.summary.errors).toBe(1);
            const err = report.items.find(i => i.code === VALIDATOR_CODES.ERR_MISSING_ACTION);
            expect(err).toBeDefined();
            expect(err.actionName).toBe("ghostAction");
        });

        test("suggests case-insensitive candidate when action names differ only in case", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "nameddo",
                    trash: false,
                    privateData: "verse",
                    connections: [0, null]
                },
                {
                    name: "action",
                    trash: false,
                    connections: [null, 3, 4]
                },
                {
                    name: "text",
                    trash: false,
                    value: "Verse", // Capital V!
                    isValueBlock: () => true,
                    connections: [2]
                },
                {
                    name: "note",
                    trash: false,
                    connections: [2, null]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const err = report.items.find(i => i.code === VALIDATOR_CODES.ERR_MISSING_ACTION);
            expect(err).toBeDefined();
            expect(err.actionName).toBe("verse");
            expect(err.suggestion).toBe("Verse");
            expect(err.message).toContain('Did you mean "Verse"? Action names are case-sensitive.');
        });

        test("does not report missing action for dynamic do calls (e.g. box or expression)", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "do",
                    trash: false,
                    connections: [0, 2, null]
                },
                {
                    name: "box",
                    trash: false,
                    value: "my_variable",
                    connections: [1]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            // Dynamic call should not generate a false-positive ERR_MISSING_ACTION
            expect(report.summary.errors).toBe(0);
        });

        test("reports ERR_MISSING_ACTION when do block calls an empty action name string", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "do",
                    trash: false,
                    connections: [0, 2, null]
                },
                {
                    name: "text",
                    trash: false,
                    value: "   ",
                    isValueBlock: () => true,
                    connections: [1]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const err = report.items.find(i => i.code === VALIDATOR_CODES.ERR_MISSING_ACTION);
            expect(err).toBeDefined();
            expect(err.message).toBe("Action name cannot be empty.");
        });

        test("safely formats action names containing dollar signs without regex distortion", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "nameddo",
                    trash: false,
                    privateData: "$intro$&",
                    connections: [0, null]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const err = report.items.find(i => i.code === VALIDATOR_CODES.ERR_MISSING_ACTION);
            expect(err).toBeDefined();
            expect(err.message).toContain('Cannot find action "$intro$&"');
        });
    });

    describe("Action Definition Integrity", () => {
        test("detects ERR_ACTION_NO_NAME when action block has no name block attached", () => {
            const blockList = [
                {
                    name: "action",
                    trash: false,
                    connections: [null, null, 1]
                },
                {
                    name: "forward",
                    trash: false,
                    connections: [0, null]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            expect(report.summary.errors).toBe(1);
            const err = report.items.find(i => i.code === VALIDATOR_CODES.ERR_ACTION_NO_NAME);
            expect(err).toBeDefined();
            expect(err.blockId).toBe(0);
        });

        test("detects WARN_EMPTY_ACTION when action block clamp body is empty", () => {
            const blockList = [
                {
                    name: "action",
                    trash: false,
                    connections: [null, 1, null]
                },
                {
                    name: "text",
                    trash: false,
                    value: "emptyRoutine",
                    isValueBlock: () => true,
                    connections: [0]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const warn = report.items.find(i => i.code === VALIDATOR_CODES.WARN_EMPTY_ACTION);
            expect(warn).toBeDefined();
            expect(warn.actionName).toBe("emptyRoutine");
        });

        test("detects WARN_EMPTY_ACTION when action block clamp body contains only terminal hidden block", () => {
            const blockList = [
                {
                    name: "action",
                    trash: false,
                    connections: [null, 1, 2]
                },
                {
                    name: "text",
                    trash: false,
                    value: "freshAction",
                    isValueBlock: () => true,
                    connections: [0]
                },
                {
                    name: "hidden",
                    trash: false,
                    connections: [0, null]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const warn = report.items.find(i => i.code === VALIDATOR_CODES.WARN_EMPTY_ACTION);
            expect(warn).toBeDefined();
            expect(warn.actionName).toBe("freshAction");
        });

        test("does not emit WARN_EMPTY_ACTION when action body leads with a hidden block followed by executable code", () => {
            const blockList = [
                {
                    name: "action",
                    trash: false,
                    connections: [null, 1, 2]
                },
                {
                    name: "text",
                    trash: false,
                    value: "loadedAction",
                    isValueBlock: () => true,
                    connections: [0]
                },
                {
                    name: "hidden",
                    trash: false,
                    connections: [0, 3]
                },
                {
                    name: "note",
                    trash: false,
                    connections: [2, 4, 5, null]
                },
                {
                    name: "number",
                    trash: false,
                    value: 4,
                    isValueBlock: () => true,
                    connections: [3]
                },
                {
                    name: "hidden",
                    trash: false,
                    connections: [3, 6]
                },
                {
                    name: "pitch",
                    trash: false,
                    connections: [5, 7, 8, null]
                },
                {
                    name: "solfege",
                    trash: false,
                    value: "do",
                    isValueBlock: () => true,
                    connections: [6]
                },
                {
                    name: "number",
                    trash: false,
                    value: 4,
                    isValueBlock: () => true,
                    connections: [6]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const emptyActionWarn = report.items.find(
                i => i.code === VALIDATOR_CODES.WARN_EMPTY_ACTION
            );
            const emptyNoteWarn = report.items.find(
                i => i.code === VALIDATOR_CODES.WARN_EMPTY_NOTE
            );
            expect(emptyActionWarn).toBeUndefined();
            expect(emptyNoteWarn).toBeUndefined();
        });

        test("detects WARN_DUPLICATE_ACTION when multiple actions share the same name", () => {
            const blockList = [
                // First action "solo"
                {
                    name: "action",
                    trash: false,
                    connections: [null, 1, 2]
                },
                {
                    name: "text",
                    trash: false,
                    value: "solo",
                    isValueBlock: () => true,
                    connections: [0]
                },
                {
                    name: "note",
                    trash: false,
                    connections: [0, null]
                },
                // Second action "solo"
                {
                    name: "action",
                    trash: false,
                    connections: [null, 4, 5]
                },
                {
                    name: "text",
                    trash: false,
                    value: "solo",
                    isValueBlock: () => true,
                    connections: [3]
                },
                {
                    name: "note",
                    trash: false,
                    connections: [3, null]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const warn = report.items.find(i => i.code === VALIDATOR_CODES.WARN_DUPLICATE_ACTION);
            expect(warn).toBeDefined();
            expect(warn.actionName).toBe("solo");
            expect(warn.message).toContain('Action "solo" is defined multiple times');
        });

        test("unwraps horizontal spacers (hspace) when reading action names", () => {
            const blockList = [
                {
                    name: "action",
                    trash: false,
                    connections: [null, 1, 3]
                },
                // 1: hspace connecting to 2
                {
                    name: "hspace",
                    trash: false,
                    connections: [0, 2]
                },
                // 2: actual text block
                {
                    name: "text",
                    trash: false,
                    value: "spacedAction",
                    isValueBlock: () => true,
                    connections: [1]
                },
                {
                    name: "forward",
                    trash: false,
                    connections: [0, null]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            expect(report.summary.errors).toBe(0);
            expect(report.summary.actionCount).toBe(1);
        });
    });

    describe("Unused Actions & Dead Code", () => {
        test("reports INFO_UNUSED_ACTION when action is defined but never invoked", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, null]
                },
                {
                    name: "action",
                    trash: false,
                    connections: [null, 2, 3]
                },
                {
                    name: "text",
                    trash: false,
                    value: "dormantAction",
                    isValueBlock: () => true,
                    connections: [1]
                },
                {
                    name: "forward",
                    trash: false,
                    connections: [1, null]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const notice = report.items.find(i => i.code === VALIDATOR_CODES.INFO_UNUSED_ACTION);
            expect(notice).toBeDefined();
            expect(notice.actionName).toBe("dormantAction");
            expect(notice.message).toContain('Action "dormantAction" is defined but never called');
        });

        test("softens unused action notice when dynamic calls exist in project", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "do",
                    trash: false,
                    connections: [0, 2, null]
                },
                {
                    name: "box",
                    trash: false,
                    value: "dynamicActionName",
                    connections: [1]
                },
                {
                    name: "action",
                    trash: false,
                    connections: [null, 4, 5]
                },
                {
                    name: "text",
                    trash: false,
                    value: "maybeCalled",
                    isValueBlock: () => true,
                    connections: [3]
                },
                {
                    name: "forward",
                    trash: false,
                    connections: [3, null]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const notice = report.items.find(i => i.code === VALIDATOR_CODES.INFO_UNUSED_ACTION);
            expect(notice).toBeDefined();
            expect(notice.message).toContain("is not called directly by name");
        });
    });

    describe("Missing Arguments & Sockets", () => {
        test("detects ERR_MISSING_ARGUMENT on runnable flow block with empty argument dock", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "forward",
                    trash: false,
                    connections: [0, null, null], // dock 1 is null
                    protoblock: {
                        args: 1,
                        dockTypes: ["out", "numberin", "in"]
                    }
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const warn = report.items.find(i => i.code === VALIDATOR_CODES.ERR_MISSING_ARGUMENT);
            expect(warn).toBeDefined();
            expect(warn.blockName).toBe("forward");
            expect(warn.argIndex).toBe(1);
        });

        test("detects missing action argument on beginner do block", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "do",
                    trash: false,
                    connections: [0, null, null], // socket 1 (action name) is empty
                    protoblock: {
                        args: 1,
                        dockTypes: ["out", "textin", "in"]
                    }
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const warnings = report.items.filter(
                i => i.code === VALIDATOR_CODES.ERR_MISSING_ARGUMENT
            );
            expect(warnings.length).toBe(1);
            expect(warnings[0].blockName).toBe("do");
            expect(warnings[0].argIndex).toBe(1);
        });
    });

    describe("Orphan Stacks vs Loose Value Blocks", () => {
        test("flags executable flow stack without start hat as INFO_ORPHAN_STACK", () => {
            const blockList = [
                {
                    name: "forward",
                    trash: false,
                    connections: [null, 1, null],
                    protoblock: { args: 1, dockTypes: ["out", "numberin", "in"], style: "basic" }
                },
                {
                    name: "number",
                    trash: false,
                    value: 50,
                    isValueBlock: () => true,
                    connections: [0]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const notice = report.items.find(i => i.code === VALIDATOR_CODES.INFO_ORPHAN_STACK);
            expect(notice).toBeDefined();
            expect(notice.blockId).toBe(0);
            expect(notice.blockName).toBe("forward");
        });

        test("does NOT flag loose unconnected number or pitch block as orphan stack", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, null]
                },
                // Loose number block floating on canvas
                {
                    name: "number",
                    trash: false,
                    value: 42,
                    connections: [null],
                    isValueBlock: () => true,
                    isArgBlock: () => true,
                    protoblock: { style: "value" }
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const orphan = report.items.find(i => i.code === VALIDATOR_CODES.INFO_ORPHAN_STACK);
            expect(orphan).toBeUndefined();
        });

        test("treats a flow block whose parent was trashed as an orphan stack", () => {
            const blockList = [
                // 0: Parent in trash
                {
                    name: "forward",
                    trash: true,
                    connections: [null, 1]
                },
                // 1: Child whose connections[0] still points to 0
                {
                    name: "forward",
                    trash: false,
                    connections: [0, 2],
                    protoblock: { args: 1, dockTypes: ["out", "numberin", "in"] }
                },
                // 2: number
                {
                    name: "number",
                    trash: false,
                    value: 50,
                    isValueBlock: () => true,
                    connections: [1]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const orphan = report.items.find(i => i.code === VALIDATOR_CODES.INFO_ORPHAN_STACK);
            expect(orphan).toBeDefined();
            expect(orphan.blockId).toBe(1);
        });

        test("treats a loose twoarg flow block (like setxy) as an orphan stack and warns no start", () => {
            const blockList = [
                {
                    name: "setxy",
                    trash: false,
                    connections: [null, 1, 2, null],
                    protoblock: {
                        style: "twoarg",
                        args: 2,
                        dockTypes: ["out", "numberin", "numberin", "in"]
                    }
                },
                {
                    name: "number",
                    trash: false,
                    value: 10,
                    isValueBlock: () => true,
                    connections: [0]
                },
                {
                    name: "number",
                    trash: false,
                    value: 20,
                    isValueBlock: () => true,
                    connections: [0]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const orphan = report.items.find(i => i.code === VALIDATOR_CODES.INFO_ORPHAN_STACK);
            expect(orphan).toBeDefined();
            expect(orphan.blockName).toBe("setxy");

            const noStart = report.items.find(i => i.code === VALIDATOR_CODES.WARN_NO_START);
            expect(noStart).toBeDefined();
        });

        test("does NOT treat a loose twoarg value block (like arithmetic operator) as an orphan stack", () => {
            const blockList = [
                {
                    name: "plus",
                    trash: false,
                    connections: [null, 1, 2],
                    protoblock: {
                        style: "twoarg",
                        args: 2,
                        dockTypes: ["numberout", "numberin", "numberin"]
                    }
                },
                {
                    name: "number",
                    trash: false,
                    value: 3,
                    isValueBlock: () => true,
                    connections: [0]
                },
                {
                    name: "number",
                    trash: false,
                    value: 4,
                    isValueBlock: () => true,
                    connections: [0]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const orphan = report.items.find(i => i.code === VALIDATOR_CODES.INFO_ORPHAN_STACK);
            expect(orphan).toBeUndefined();

            const noStart = report.items.find(i => i.code === VALIDATOR_CODES.WARN_NO_START);
            expect(noStart).toBeUndefined();
        });
    });

    describe("Start Block Presence", () => {
        test("warns when workspace has executable blocks but no start block", () => {
            const blockList = [
                {
                    name: "action",
                    trash: false,
                    connections: [null, 1, 2]
                },
                {
                    name: "text",
                    trash: false,
                    value: "act1",
                    isValueBlock: () => true,
                    connections: [0]
                },
                {
                    name: "forward",
                    trash: false,
                    connections: [0, null]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const warn = report.items.find(i => i.code === VALIDATOR_CODES.WARN_NO_START);
            expect(warn).toBeDefined();
        });

        test("recognizes drum, status, oscilloscope as valid start hats", () => {
            for (const startName of ["drum", "status", "oscilloscope"]) {
                const blockList = [
                    {
                        name: startName,
                        trash: false,
                        connections: [null, null]
                    }
                ];
                const report = validateProject({ blocks: { blockList } });
                const warn = report.items.find(i => i.code === VALIDATOR_CODES.WARN_NO_START);
                expect(warn).toBeUndefined();
            }
        });
    });

    describe("Music & Math Runtime Safety", () => {
        test("detects ERR_ZERO_DIVISION when divide or mod block divides by literal zero in a runnable stack", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "forward",
                    trash: false,
                    connections: [0, 2],
                    protoblock: { args: 1, dockTypes: ["out", "numberin", "in"] }
                },
                {
                    name: "divide",
                    trash: false,
                    connections: [1, 3, 4],
                    protoblock: { args: 2, dockTypes: ["numberout", "anyin", "anyin"] }
                },
                {
                    name: "number",
                    trash: false,
                    value: 10,
                    isValueBlock: () => true,
                    connections: [2]
                },
                {
                    name: "number",
                    trash: false,
                    value: 0,
                    isValueBlock: () => true,
                    connections: [2]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const zeroDiv = report.items.find(i => i.code === VALIDATOR_CODES.ERR_ZERO_DIVISION);
            expect(zeroDiv).toBeDefined();
            expect(zeroDiv.blockId).toBe(2);
            expect(zeroDiv.blockName).toBe("divide");
            expect(zeroDiv.message).toContain('Block "divide" divides by zero.');
        });

        test("detects ERR_INVALID_NOTE_VALUE when note block duration is non-positive", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "newnote",
                    trash: false,
                    connections: [0, 2, null, null],
                    protoblock: { args: 1, dockTypes: ["out", "numberin", "in"] }
                },
                {
                    name: "number",
                    trash: false,
                    value: 0,
                    isValueBlock: () => true,
                    connections: [1]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const invalidNote = report.items.find(
                i => i.code === VALIDATOR_CODES.ERR_INVALID_NOTE_VALUE
            );
            expect(invalidNote).toBeDefined();
            expect(invalidNote.blockName).toBe("newnote");
            expect(invalidNote.message).toBe("Note value must be greater than 0.");
        });

        test("unwraps vertical spacers (vspace) to detect empty action bodies with hidden sentinels", () => {
            const blockList = [
                {
                    name: "action",
                    trash: false,
                    connections: [null, 1, 2]
                },
                {
                    name: "text",
                    trash: false,
                    value: "spacedAction",
                    isValueBlock: () => true,
                    connections: [0]
                },
                {
                    name: "vspace",
                    trash: false,
                    connections: [0, 3]
                },
                {
                    name: "hiddennoflow",
                    trash: false,
                    connections: [2, null]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const emptyAct = report.items.find(i => i.code === VALIDATOR_CODES.WARN_EMPTY_ACTION);
            expect(emptyAct).toBeDefined();
            expect(emptyAct.actionName).toBe("spacedAction");
        });

        test("does NOT treat loose layout spacers or sentinels as orphan executable stacks", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, null]
                },
                {
                    name: "vspace",
                    trash: false,
                    connections: [null, null]
                },
                {
                    name: "hspace",
                    trash: false,
                    connections: [null, null]
                },
                {
                    name: "hidden",
                    trash: false,
                    connections: [null, null]
                },
                {
                    name: "hiddennoflow",
                    trash: false,
                    connections: [null, null]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const orphan = report.items.find(i => i.code === VALIDATOR_CODES.INFO_ORPHAN_STACK);
            expect(orphan).toBeUndefined();
        });
    });

    describe("Music Theory & Domain-Specific Diagnostics", () => {
        test("detects ERR_INVALID_BPM for non-positive BPM on setmasterbpm2 and setbpm", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "setmasterbpm2",
                    trash: false,
                    connections: [0, 2, 3, null],
                    protoblock: { args: 2, dockTypes: ["out", "numberin", "numberin", "in"] }
                },
                {
                    name: "number",
                    trash: false,
                    value: 0,
                    isValueBlock: () => true,
                    connections: [1]
                },
                {
                    name: "number",
                    trash: false,
                    value: 0.25,
                    isValueBlock: () => true,
                    connections: [1]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const bpmErr = report.items.find(i => i.code === VALIDATOR_CODES.ERR_INVALID_BPM);
            expect(bpmErr).toBeDefined();
            expect(bpmErr.blockName).toBe("setmasterbpm2");
            expect(bpmErr.message).toBe("BPM must be a positive number.");
        });

        test("detects ERR_INVALID_BPM for non-positive beat value on setmasterbpm2", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "setmasterbpm2",
                    trash: false,
                    connections: [0, 2, 3, null],
                    protoblock: { args: 2, dockTypes: ["out", "numberin", "numberin", "in"] }
                },
                {
                    name: "number",
                    trash: false,
                    value: 120,
                    isValueBlock: () => true,
                    connections: [1]
                },
                {
                    name: "number",
                    trash: false,
                    value: -0.25,
                    isValueBlock: () => true,
                    connections: [1]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const beatErr = report.items.find(i => i.code === VALIDATOR_CODES.ERR_INVALID_BPM);
            expect(beatErr).toBeDefined();
            expect(beatErr.message).toBe("Beat value must be a positive number.");
        });

        test("detects WARN_OUT_OF_RANGE for tempo outside 30-1000 range", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "setbpm",
                    trash: false,
                    connections: [0, 2, null],
                    protoblock: { args: 1, dockTypes: ["out", "numberin", "in"] }
                },
                {
                    name: "number",
                    trash: false,
                    value: 15,
                    isValueBlock: () => true,
                    connections: [1]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const tempoWarn = report.items.find(i => i.code === VALIDATOR_CODES.WARN_OUT_OF_RANGE);
            expect(tempoWarn).toBeDefined();
            expect(tempoWarn.message).toContain("out of standard tempo range");
        });

        test("detects ERR_INVALID_METER for non-positive beats per measure or beat value", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "meter",
                    trash: false,
                    connections: [0, 2, 3, null],
                    protoblock: { args: 2, dockTypes: ["out", "numberin", "numberin", "in"] }
                },
                {
                    name: "number",
                    trash: false,
                    value: 0,
                    isValueBlock: () => true,
                    connections: [1]
                },
                {
                    name: "number",
                    trash: false,
                    value: 0.25,
                    isValueBlock: () => true,
                    connections: [1]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const meterErr = report.items.find(i => i.code === VALIDATOR_CODES.ERR_INVALID_METER);
            expect(meterErr).toBeDefined();
            expect(meterErr.message).toBe("Beats per measure must be a positive number.");
        });

        test("detects ERR_INVALID_PITCH for invalid pitch string on pitch block", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "pitch",
                    trash: false,
                    connections: [0, 2, 3, null],
                    protoblock: { args: 2, dockTypes: ["out", "solfegein", "anyin", "in"] }
                },
                {
                    name: "text",
                    trash: false,
                    value: "not_a_note",
                    isValueBlock: () => true,
                    connections: [1]
                },
                {
                    name: "number",
                    trash: false,
                    value: 4,
                    isValueBlock: () => true,
                    connections: [1]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const pitchErr = report.items.find(i => i.code === VALIDATOR_CODES.ERR_INVALID_PITCH);
            expect(pitchErr).toBeDefined();
            expect(pitchErr.pitchName).toBe("not_a_note");
            expect(pitchErr.message).toContain('"not_a_note" is not a valid pitch name.');
        });

        test("accepts valid solfege, letters, accidentals, microtones, and rests without ERR_INVALID_PITCH", () => {
            const validPitches = [
                "C",
                "c",
                "F#",
                "Bb",
                "B♭",
                "C♯",
                "D𝄪",
                "E𝄫",
                "sol",
                "do#",
                "la",
                "ti♭",
                "sa",
                "ga",
                "rest",
                "r",
                "vvC",
                "^G",
                "C4",
                "G#5",
                440
            ];

            for (const pitchVal of validPitches) {
                const blockList = [
                    {
                        name: "start",
                        trash: false,
                        connections: [null, 1]
                    },
                    {
                        name: "pitch",
                        trash: false,
                        connections: [0, 2, 3, null],
                        protoblock: { args: 2, dockTypes: ["out", "solfegein", "anyin", "in"] }
                    },
                    {
                        name: typeof pitchVal === "number" ? "number" : "text",
                        trash: false,
                        value: pitchVal,
                        isValueBlock: () => true,
                        connections: [1]
                    },
                    {
                        name: "number",
                        trash: false,
                        value: 4,
                        isValueBlock: () => true,
                        connections: [1]
                    }
                ];

                const report = validateProject({ blocks: { blockList } });
                const pitchErr = report.items.find(
                    i => i.code === VALIDATOR_CODES.ERR_INVALID_PITCH
                );
                expect(pitchErr).toBeUndefined();
            }
        });

        test("detects WARN_OUT_OF_RANGE for pitch octave outside [0, 9]", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "pitch",
                    trash: false,
                    connections: [0, 2, 3, null],
                    protoblock: { args: 2, dockTypes: ["out", "solfegein", "anyin", "in"] }
                },
                {
                    name: "solfege",
                    trash: false,
                    value: "sol",
                    connections: [1]
                },
                {
                    name: "number",
                    trash: false,
                    value: 12,
                    isValueBlock: () => true,
                    connections: [1]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const octWarn = report.items.find(i => i.code === VALIDATOR_CODES.WARN_OUT_OF_RANGE);
            expect(octWarn).toBeDefined();
            expect(octWarn.message).toContain("Octave 12 is out of standard audible range");
        });

        test("detects ERR_INVALID_PITCH and WARN_INVALID_MODE on setkey2 block", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "setkey2",
                    trash: false,
                    connections: [0, 2, 3, null],
                    protoblock: { args: 2, dockTypes: ["out", "anyin", "anyin", "in"] }
                },
                {
                    name: "text",
                    trash: false,
                    value: "invalidKey",
                    isValueBlock: () => true,
                    connections: [1]
                },
                {
                    name: "text",
                    trash: false,
                    value: "alienMode",
                    isValueBlock: () => true,
                    connections: [1]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const pitchErr = report.items.find(i => i.code === VALIDATOR_CODES.ERR_INVALID_PITCH);
            expect(pitchErr).toBeDefined();
            expect(pitchErr.message).toContain('"invalidKey" is not a valid pitch name.');

            const modeWarn = report.items.find(i => i.code === VALIDATOR_CODES.WARN_INVALID_MODE);
            expect(modeWarn).toBeDefined();
            expect(modeWarn.message).toContain('Mode "alienMode" is not recognized');
        });

        test("accepts custom saved modes registered in runtime MUSICALMODES for setkey2", () => {
            const prevModes = global.MUSICALMODES;
            global.MUSICALMODES = { myCustomScale: [2, 1, 3, 1, 2, 1, 2] };
            try {
                const blockList = [
                    {
                        name: "start",
                        trash: false,
                        connections: [null, 1]
                    },
                    {
                        name: "setkey2",
                        trash: false,
                        connections: [0, 2, 3, null],
                        protoblock: { args: 2, dockTypes: ["out", "textin", "textin", "in"] }
                    },
                    {
                        name: "text",
                        trash: false,
                        value: "C4",
                        connections: [1]
                    },
                    {
                        name: "text",
                        trash: false,
                        value: "myCustomScale",
                        connections: [1]
                    }
                ];

                const report = validateProject({ blocks: { blockList } });
                expect(
                    report.items.find(i => i.code === VALIDATOR_CODES.WARN_INVALID_MODE)
                ).toBeUndefined();
            } finally {
                if (prevModes === undefined) {
                    delete global.MUSICALMODES;
                } else {
                    global.MUSICALMODES = prevModes;
                }
            }
        });

        test("accepts translated mode names for setkey2, as the runtime does", () => {
            const prevModes = global.MUSICALMODES;
            const prevGettext = global._;
            global.MUSICALMODES = { dorian: [2, 1, 2, 2, 2, 1, 2] };
            global._ = s => (s === "dorian" ? "多利安调式" : s);
            try {
                const blockList = [
                    {
                        name: "start",
                        trash: false,
                        connections: [null, 1]
                    },
                    {
                        name: "setkey2",
                        trash: false,
                        connections: [0, 2, 3, null],
                        protoblock: { args: 2, dockTypes: ["out", "textin", "textin", "in"] }
                    },
                    {
                        name: "text",
                        trash: false,
                        value: "C4",
                        connections: [1]
                    },
                    {
                        name: "text",
                        trash: false,
                        value: "多利安调式",
                        connections: [1]
                    }
                ];

                const report = validateProject({ blocks: { blockList } });
                expect(
                    report.items.find(i => i.code === VALIDATOR_CODES.WARN_INVALID_MODE)
                ).toBeUndefined();
            } finally {
                global._ = prevGettext;
                if (prevModes === undefined) {
                    delete global.MUSICALMODES;
                } else {
                    global.MUSICALMODES = prevModes;
                }
            }
        });

        test("detects WARN_OUT_OF_RANGE for volume on setnotevolume and setsynthvolume2", () => {
            const makeVolumeProject = (blockName, volume) => {
                if (blockName === "setnotevolume") {
                    return [
                        { name: "start", trash: false, connections: [null, 1] },
                        {
                            name: "setnotevolume",
                            trash: false,
                            connections: [0, 2, null],
                            protoblock: { args: 1, dockTypes: ["out", "numberin", "in"] }
                        },
                        {
                            name: "number",
                            trash: false,
                            value: volume,
                            isValueBlock: () => true,
                            connections: [1]
                        }
                    ];
                }
                return [
                    { name: "start", trash: false, connections: [null, 1] },
                    {
                        name: "setsynthvolume2",
                        trash: false,
                        connections: [0, 2, 3, null],
                        protoblock: { args: 2, dockTypes: ["out", "textin", "numberin", "in"] }
                    },
                    {
                        name: "text",
                        trash: false,
                        value: "piano",
                        connections: [1]
                    },
                    {
                        name: "number",
                        trash: false,
                        value: volume,
                        isValueBlock: () => true,
                        connections: [1]
                    }
                ];
            };

            const noteReport = validateProject({
                blocks: { blockList: makeVolumeProject("setnotevolume", 120) }
            });
            const volWarn = noteReport.items.find(
                i => i.code === VALIDATOR_CODES.WARN_OUT_OF_RANGE
            );
            expect(volWarn).toBeDefined();
            expect(volWarn.message).toContain("Volume 120 is out of range");

            const synthOut = validateProject({
                blocks: { blockList: makeVolumeProject("setsynthvolume2", 120) }
            });
            const synthWarn = synthOut.items.find(
                i => i.code === VALIDATOR_CODES.WARN_OUT_OF_RANGE
            );
            expect(synthWarn).toBeDefined();
            expect(synthWarn.message).toContain("Volume 120 is out of range");

            for (const validVol of [0, 100]) {
                const okReport = validateProject({
                    blocks: { blockList: makeVolumeProject("setsynthvolume2", validVol) }
                });
                expect(
                    okReport.items.find(i => i.code === VALIDATOR_CODES.WARN_OUT_OF_RANGE)
                ).toBeUndefined();
            }
        });

        test("detects WARN_OUT_OF_RANGE for scalar interval outside -63 to 69", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "interval",
                    trash: false,
                    connections: [0, 2, null],
                    protoblock: { args: 1, dockTypes: ["out", "numberin", "in"] }
                },
                {
                    name: "number",
                    trash: false,
                    value: 80,
                    isValueBlock: () => true,
                    connections: [1]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const intWarn = report.items.find(i => i.code === VALIDATOR_CODES.WARN_OUT_OF_RANGE);
            expect(intWarn).toBeDefined();
            expect(intWarn.message).toContain("Scalar interval 80 must be within -63 to 69.");
        });

        test("detects WARN_EMPTY_NOTE when note clamp body is empty", () => {
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "newnote",
                    trash: false,
                    connections: [0, 2, null, null],
                    protoblock: { args: 1, dockTypes: ["out", "numberin", "in"] }
                },
                {
                    name: "number",
                    trash: false,
                    value: 0.25,
                    isValueBlock: () => true,
                    connections: [1]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const emptyNote = report.items.find(i => i.code === VALIDATOR_CODES.WARN_EMPTY_NOTE);
            expect(emptyNote).toBeDefined();
            expect(emptyNote.message).toBe("Note block has no pitch or drum inside.");
        });

        test("evaluates divide expressions in extractLiteralNumber statically", () => {
            // Note with duration divide(1, -4) -> -0.25 (non-positive note value)
            const blockList = [
                {
                    name: "start",
                    trash: false,
                    connections: [null, 1]
                },
                {
                    name: "newnote",
                    trash: false,
                    connections: [0, 2, 5, null],
                    protoblock: { args: 1, dockTypes: ["out", "numberin", "in"] }
                },
                {
                    name: "divide",
                    trash: false,
                    connections: [1, 3, 4]
                },
                {
                    name: "number",
                    trash: false,
                    value: 1,
                    isValueBlock: () => true,
                    connections: [2]
                },
                {
                    name: "number",
                    trash: false,
                    value: -4,
                    isValueBlock: () => true,
                    connections: [2]
                },
                {
                    name: "pitch",
                    trash: false,
                    connections: [1, 6, 7, null],
                    protoblock: { args: 2, dockTypes: ["out", "solfegein", "anyin", "in"] }
                },
                {
                    name: "solfege",
                    trash: false,
                    value: "sol",
                    connections: [5]
                },
                {
                    name: "number",
                    trash: false,
                    value: 4,
                    isValueBlock: () => true,
                    connections: [5]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            const noteErr = report.items.find(
                i => i.code === VALIDATOR_CODES.ERR_INVALID_NOTE_VALUE
            );
            expect(noteErr).toBeDefined();
            expect(noteErr.message).toBe("Note value must be greater than 0.");
        });

        test("handles cyclic divide operand references without infinite recursion", () => {
            const blockList = [
                { name: "start", trash: false, connections: [null, 1] },
                {
                    name: "setnotevolume",
                    trash: false,
                    connections: [0, 2, null],
                    protoblock: { args: 1, dockTypes: ["out", "numberin", "in"] }
                },
                {
                    name: "divide",
                    trash: false,
                    connections: [1, 2, 3]
                },
                {
                    name: "number",
                    trash: false,
                    value: 2,
                    isValueBlock: () => true,
                    connections: [2]
                }
            ];

            const report = validateProject({ blocks: { blockList } });
            expect(
                report.items.find(i => i.code === VALIDATOR_CODES.WARN_OUT_OF_RANGE)
            ).toBeUndefined();
        });

        test("replaces multiple %s placeholders in a single pass without re-interpolating values", () => {
            expect(formatMessage('First "%s", second "%s"', "a%sb", "clean")).toBe(
                'First "a%sb", second "clean"'
            );
        });

        test("treats blank text and dynamic namedbox divisors as unknown while parsing text divisors as integers", () => {
            const makeDivideProject = divisorBlock => [
                { name: "start", trash: false, connections: [null, 1] },
                {
                    name: "forward",
                    trash: false,
                    connections: [0, 2],
                    protoblock: { args: 1, dockTypes: ["out", "numberin", "in"] }
                },
                {
                    name: "divide",
                    trash: false,
                    connections: [1, 3, 4],
                    protoblock: { args: 2, dockTypes: ["numberout", "anyin", "anyin"] }
                },
                {
                    name: "number",
                    trash: false,
                    value: 10,
                    isValueBlock: () => true,
                    connections: [2]
                },
                divisorBlock
            ];

            const blankReport = validateProject({
                blocks: {
                    blockList: makeDivideProject({
                        name: "text",
                        trash: false,
                        value: "   ",
                        isValueBlock: () => true,
                        connections: [2]
                    })
                }
            });
            expect(
                blankReport.items.find(i => i.code === VALIDATOR_CODES.ERR_ZERO_DIVISION)
            ).toBeUndefined();

            const boxReport = validateProject({
                blocks: {
                    blockList: makeDivideProject({
                        name: "namedbox",
                        trash: false,
                        value: null,
                        isValueBlock: () => true,
                        connections: [2]
                    })
                }
            });
            expect(
                boxReport.items.find(i => i.code === VALIDATOR_CODES.ERR_ZERO_DIVISION)
            ).toBeUndefined();

            const truncatedReport = validateProject({
                blocks: {
                    blockList: makeDivideProject({
                        name: "text",
                        trash: false,
                        value: "0.5",
                        isValueBlock: () => true,
                        connections: [2]
                    })
                }
            });
            expect(
                truncatedReport.items.find(i => i.code === VALIDATOR_CODES.ERR_ZERO_DIVISION)
            ).toBeDefined();
        });

        test("does not report namedbox action arguments as missing actions", () => {
            const blockList = [
                { name: "start", trash: false, connections: [null, 1] },
                { name: "do", trash: false, connections: [0, 2, null] },
                {
                    name: "namedbox",
                    trash: false,
                    value: "box1",
                    isValueBlock: () => true,
                    connections: [1]
                }
            ];
            const report = validateProject({ blocks: { blockList } });
            expect(
                report.items.find(i => i.code === VALIDATOR_CODES.ERR_MISSING_ACTION)
            ).toBeUndefined();
        });

        test("validates long accidental strings in bounded time and accepts ♮ on scale degrees", () => {
            const validNaturalReport = validateProject({
                blocks: {
                    blockList: [
                        { name: "start", trash: false, connections: [null, 1] },
                        {
                            name: "pitch",
                            trash: false,
                            connections: [0, 2, null],
                            protoblock: { args: 1, dockTypes: ["out", "anyin", "in"] }
                        },
                        {
                            name: "scaledegree2",
                            trash: false,
                            value: "5♮",
                            isValueBlock: () => true,
                            connections: [1]
                        }
                    ]
                }
            });
            expect(
                validNaturalReport.items.find(i => i.code === VALIDATOR_CODES.ERR_INVALID_PITCH)
            ).toBeUndefined();

            const startMs = Date.now();
            const longInvalidReport = validateProject({
                blocks: {
                    blockList: [
                        { name: "start", trash: false, connections: [null, 1] },
                        {
                            name: "pitch",
                            trash: false,
                            connections: [0, 2, null],
                            protoblock: { args: 1, dockTypes: ["out", "anyin", "in"] }
                        },
                        {
                            name: "notename",
                            trash: false,
                            value: "C" + "#".repeat(100) + "!",
                            isValueBlock: () => true,
                            connections: [1]
                        }
                    ]
                }
            });
            expect(Date.now() - startMs).toBeLessThan(100);
            expect(
                longInvalidReport.items.find(i => i.code === VALIDATOR_CODES.ERR_INVALID_PITCH)
            ).toBeDefined();
        });

        test("validates effective quarter-note tempo on setmasterbpm2/setbpm3/setbpm2 and rejects non-positive setbpm2 beats", () => {
            const makeTempoProject = (name, bpmVal, beatVal) => [
                { name: "start", trash: false, connections: [null, 1] },
                { name, trash: false, connections: [0, 2, 3, null] },
                {
                    name: "number",
                    trash: false,
                    value: bpmVal,
                    isValueBlock: () => true,
                    connections: [1]
                },
                {
                    name: "number",
                    trash: false,
                    value: beatVal,
                    isValueBlock: () => true,
                    connections: [1]
                }
            ];

            // 120 * (1/32) / 0.25 = 15 (< 30) -> should warn with value 15
            const slowEffective = validateProject({
                blocks: { blockList: makeTempoProject("setmasterbpm2", 120, 1 / 32) }
            });
            const slowWarn = slowEffective.items.find(
                i => i.code === VALIDATOR_CODES.WARN_OUT_OF_RANGE
            );
            expect(slowWarn).toBeDefined();
            expect(slowWarn.value).toBe(15);

            // 20 * (1/2) / 0.25 = 40 (within 30..1000) -> no out-of-range warning
            const okEffective = validateProject({
                blocks: { blockList: makeTempoProject("setmasterbpm2", 20, 0.5) }
            });
            expect(
                okEffective.items.find(i => i.code === VALIDATOR_CODES.WARN_OUT_OF_RANGE)
            ).toBeUndefined();

            // setbpm2 with non-positive beat value -> ERR_INVALID_BPM
            const badBeat = validateProject({
                blocks: { blockList: makeTempoProject("setbpm2", 120, 0) }
            });
            expect(
                badBeat.items.find(i => i.code === VALIDATOR_CODES.ERR_INVALID_BPM)
            ).toBeDefined();
        });
    });

    describe("Large project handling", () => {
        test("analyzes a valid 500-block project accurately", () => {
            const blockList = [];
            // Create a start block (index 0)
            blockList.push({ name: "start", trash: false, connections: [null, 1] });

            // Chain 249 (forward, number) pairs (indices 1..498)
            for (let i = 1; i < 499; i += 2) {
                blockList.push({
                    name: "forward",
                    trash: false,
                    connections: [i - 1, i + 1, i + 2],
                    protoblock: { args: 1, dockTypes: ["out", "numberin", "in"] }
                });
                blockList.push({
                    name: "number",
                    trash: false,
                    value: 10,
                    isValueBlock: () => true,
                    connections: [i]
                });
            }

            // Cap the chain with block 499 (total 500 blocks) and terminal null
            blockList.push({
                name: "penup",
                trash: false,
                connections: [497, null],
                protoblock: { args: 0, dockTypes: ["out", "in"] }
            });

            expect(blockList).toHaveLength(500);
            const report = validateProject({ blocks: { blockList } });
            expect(report.summary.totalBlocks).toBe(500);
        });
    });
});
