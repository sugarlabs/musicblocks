/**
 * MusicBlocks
 *
 * @copyright 2026 Music Blocks Contributors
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

global.TimbreState = require("../TimbreState.js");
global.TimbrePanels = require("../TimbrePanels.js");
global.TimbreAudio = require("../TimbreAudio.js");
global.TimbreBlocks = require("../TimbreBlocks.js");
global.TimbreWidget = require("../timbre.js");

const TimbreBlocks = global.TimbreBlocks;
const METHODS = [
    "_update",
    "_convertVibratoRate",
    "_save",
    "_undo",
    "_recordUndo",
    "_purgeUndoSnapshots",
    "_syncThumbTooltips",
    "_applyUndoState",
    "clampConnection",
    "clampConnectionVspace",
    "_finalizeClampAdjustment",
    "_changeBlock",
    "_setDuoSynthParamVals",
    "_addDuoSynthBlock",
    "_blockReplace",
    "blockConnection"
];

describe("TimbreBlocks", () => {
    test("holds exactly the methods moved out of TimbreWidget", () => {
        const names = Object.getOwnPropertyNames(TimbreBlocks.prototype).filter(
            name => name !== "constructor"
        );
        expect(names.sort()).toEqual([...METHODS].sort());
    });

    test("installModules puts the same functions on TimbreWidget.prototype", () => {
        expect(TimbreWidget.installModules()).toBe(true);
        for (const name of METHODS) {
            expect(TimbreWidget.prototype[name]).toBe(TimbreBlocks.prototype[name]);
            expect(Object.getOwnPropertyDescriptor(TimbreWidget.prototype, name).enumerable).toBe(
                false
            );
        }
    });

    describe("_setDuoSynthParamVals", () => {
        test("sets vibrato rate and scaled vibrato amount", () => {
            const mockWidget = {
                duoSynthParamVals: {}
            };

            TimbreBlocks.prototype._setDuoSynthParamVals.call(mockWidget, 8, 40);

            expect(mockWidget.duoSynthParamVals.vibratoRate).toBe(8);
            expect(mockWidget.duoSynthParamVals.vibratoAmount).toBe(0.4);
        });
    });

    describe("pitch-shift updates and undo indexing", () => {
        beforeEach(() => {
            global.docById = id => document.getElementById(id);
            global._ = text => text;
            global.platformColor = { selectorBackground: "#fff" };
            global.instrumentsEffects = { 0: { custom: {} } };
        });

        afterEach(() => {
            delete global.delayExecution;
            delete global.docById;
            document.body.textContent = "";
        });

        test("replaces an expression argument with a connected number block before writing the slider value", async () => {
            const pitchBlock = { name: "pitchshift", connections: [null, 2, null, null] };
            const expressionBlock = { name: "plus", connections: [1, 3, 4] };
            const numA = { name: "number", connections: [2], value: 5, text: { text: "5" } };
            const numB = { name: "number", connections: [2], value: 2, text: { text: "2" } };
            const blockList = [
                { name: "widget", connections: [] },
                pitchBlock,
                expressionBlock,
                numA,
                numB
            ];
            const loadNewBlocks = jest.fn(blockDef => {
                const block = blockDef[0];
                blockList.push({
                    name: "number",
                    connections: [null],
                    value: block[1][1].value,
                    text: { text: "" },
                    updateCache: jest.fn()
                });
            });
            const refreshCanvas = jest.fn();
            const saveLocally = jest.fn();
            const adjustDocks = jest.fn();
            global.delayExecution = jest.fn(() => Promise.resolve());
            const widget = {
                blockNo: 0,
                isActive: { pitchshift: true },
                pitchShiftEffect: [1],
                pitchShiftParams: [12],
                activity: {
                    blocks: {
                        blockList,
                        loadNewBlocks,
                        clampBlocksToCheck: [],
                        adjustDocks
                    },
                    refreshCanvas,
                    saveLocally
                }
            };

            await TimbreBlocks.prototype._update.call(widget, 0, "-7", 0);

            expect(loadNewBlocks).toHaveBeenCalledTimes(1);
            expect(pitchBlock.connections[1]).toBe(5);
            expect(expressionBlock.connections[0]).toBeNull();
            expect(blockList[5].connections[0]).toBe(1);
            expect(blockList[5].value).toBe("-7");
            expect(blockList[5].text.text).toBe("-7");
            expect(blockList[5].updateCache).toHaveBeenCalled();
            expect(expressionBlock.value).toBeUndefined();
            expect(adjustDocks).toHaveBeenCalledWith(0, true);
            expect(refreshCanvas).toHaveBeenCalled();
            expect(saveLocally).toHaveBeenCalled();
        });

        test("keeps a pitch-shift argument that changed while replacement loading was pending", async () => {
            const { PubSub } = require("../../pubsub.js");
            const hadPubsub = Object.prototype.hasOwnProperty.call(global, "pubsub");
            const previousPubsub = global.pubsub;
            global.pubsub = new PubSub();

            const pitchBlock = { name: "pitchshift", connections: [null, 2, null, null] };
            const expressionBlock = { name: "plus", connections: [1, 3, 4] };
            const droppedArg = {
                name: "number",
                connections: [1],
                value: 9,
                text: { text: "9" },
                updateCache: jest.fn()
            };
            const blockList = [
                { name: "widget", connections: [] },
                pitchBlock,
                expressionBlock,
                { name: "number", connections: [2], value: 5 },
                droppedArg
            ];
            const loadNewBlocks = jest.fn(blockDef => {
                blockList.push({
                    name: "number",
                    connections: [null],
                    value: blockDef[0][1][1].value,
                    text: { text: "" },
                    updateCache: jest.fn()
                });
                return 17;
            });
            const sendStackToTrash = jest.fn(block => {
                block.trash = true;
            });
            const adjustDocks = jest.fn();
            const refreshCanvas = jest.fn();
            const saveLocally = jest.fn();
            global.delayExecution = jest.fn(() => Promise.resolve());
            const widget = {
                blockNo: 0,
                isActive: { pitchshift: true },
                pitchShiftEffect: [1],
                pitchShiftParams: [12],
                activity: {
                    blocks: {
                        blockList,
                        loadNewBlocks,
                        sendStackToTrash,
                        clampBlocksToCheck: [],
                        adjustDocks
                    },
                    refreshCanvas,
                    saveLocally
                }
            };

            try {
                const updatePromise = TimbreBlocks.prototype._update.call(widget, 0, "-7", 0);
                expect(loadNewBlocks).toHaveBeenCalledTimes(1);

                expressionBlock.connections[0] = null;
                pitchBlock.connections[1] = 4;
                global.pubsub.emit("finishedLoading", { token: 17, firstBlock: 5 });

                await expect(updatePromise).resolves.toBe(false);
                expect(blockList[5].trash).toBe(true);
                expect(sendStackToTrash).toHaveBeenCalledWith(blockList[5], false);
                expect(pitchBlock.connections[1]).toBe(4);
                expect(droppedArg.connections[0]).toBe(1);
                expect(adjustDocks).not.toHaveBeenCalled();
                expect(refreshCanvas).not.toHaveBeenCalled();
                expect(saveLocally).not.toHaveBeenCalled();
            } finally {
                if (hadPubsub) {
                    global.pubsub = previousPubsub;
                } else {
                    delete global.pubsub;
                }
            }
        });

        test("restores the selected pitch-shift block parameter during undo", () => {
            const range = document.createElement("input");
            range.id = "myRangeFx0";
            const span = document.createElement("span");
            span.id = "myspanFx0";
            document.body.append(range, span);
            const widget = {
                instrumentName: "custom",
                isActive: { pitchshift: true },
                pitchShiftEffect: [10, 20],
                pitchShiftParams: [12, -7],
                activity: {
                    blocks: {
                        blockList: {
                            10: { name: "pitchshift" },
                            20: { name: "pitchshift" }
                        }
                    }
                },
                _update: jest.fn(),
                _playNote: jest.fn(),
                _syncThumbTooltips: jest.fn()
            };

            TimbreBlocks.prototype._applyUndoState.call(widget, {
                effect: "pitchshift",
                values: [12, -7],
                blockValue: 1
            });

            expect(widget.pitchShiftParams).toEqual([12, -7]);
            expect(widget._update).toHaveBeenCalledWith(1, -7, 0);
            expect(global.instrumentsEffects[0].custom.pitchShift).toBe(-7);
            expect(range.value).toBe("-7");
            expect(span.textContent).toBe("-7");
        });

        test("uses the last pitch-shift block parameter in the fallback undo path", () => {
            const cell = document.createElement("div");
            cell.id = "effectsButtonCell";
            const range = document.createElement("input");
            range.id = "myRangeFx0";
            const span = document.createElement("span");
            span.id = "myspanFx0";
            document.body.append(cell, range, span);
            const widget = {
                isActive: { pitchshift: true },
                pitchShiftEffect: [10, 20],
                pitchShiftParams: [12, -7],
                _update: jest.fn(),
                _playNote: jest.fn()
            };

            TimbreBlocks.prototype._undo.call(widget);

            expect(widget._update).toHaveBeenCalledWith(1, -7, 0);
            expect(range.value).toBe("-7");
            expect(span.textContent).toBe("-7");
        });

        test("waits for the request-scoped load before connecting the created number block", async () => {
            const { PubSub } = require("../../pubsub.js");
            const hadPubsub = Object.prototype.hasOwnProperty.call(global, "pubsub");
            const previousPubsub = global.pubsub;
            global.pubsub = new PubSub();

            const pitchBlock = { name: "pitchshift", connections: [null, 2, null, null] };
            const expressionBlock = { name: "plus", connections: [1, 3, 4] };
            const foreignBlock = { name: "text", connections: [4] };
            const blockList = [
                { name: "widget", connections: [] },
                pitchBlock,
                expressionBlock,
                { name: "number", connections: [2], value: 5 },
                foreignBlock
            ];
            const loadNewBlocks = jest.fn(() => 17);
            const adjustDocks = jest.fn();
            const refreshCanvas = jest.fn();
            const saveLocally = jest.fn();
            global.delayExecution = jest.fn(() => Promise.resolve());
            const widget = {
                blockNo: 0,
                isActive: { pitchshift: true },
                pitchShiftEffect: [1],
                pitchShiftParams: [12],
                activity: {
                    blocks: {
                        blockList,
                        loadNewBlocks,
                        clampBlocksToCheck: [],
                        adjustDocks
                    },
                    refreshCanvas,
                    saveLocally
                }
            };

            try {
                const updatePromise = TimbreBlocks.prototype._update.call(widget, 0, "-5", 0);
                expect(loadNewBlocks).toHaveBeenCalledTimes(1);
                expect(pitchBlock.connections[1]).toBe(2);

                blockList.push({ name: "queuedForeign", connections: [0] });
                blockList.push({
                    name: "number",
                    connections: [null],
                    value: 12,
                    text: { text: "" },
                    updateCache: jest.fn()
                });

                global.pubsub.emit("finishedLoading", { token: 999, firstBlock: 5 });
                expect(pitchBlock.connections[1]).toBe(2);

                global.pubsub.emit("finishedLoading", { token: 17, firstBlock: 6 });
                await updatePromise;

                expect(pitchBlock.connections[1]).toBe(6);
                expect(blockList[6].connections[0]).toBe(1);
                expect(blockList[6].value).toBe("-5");
                expect(blockList[3].connections[0]).toBe(2);
                expect(blockList[5].connections[0]).toBe(0);
                expect(expressionBlock.connections[0]).toBeNull();
                expect(adjustDocks).toHaveBeenCalledWith(0, true);
                expect(refreshCanvas).toHaveBeenCalled();
                expect(saveLocally).toHaveBeenCalled();
            } finally {
                if (hadPubsub) {
                    global.pubsub = previousPubsub;
                } else {
                    delete global.pubsub;
                }
            }
        });

        test("cleans up failed replacement loads and allows a later update to retry", async () => {
            const { PubSub } = require("../../pubsub.js");
            const hadPubsub = Object.prototype.hasOwnProperty.call(global, "pubsub");
            const previousPubsub = global.pubsub;
            global.pubsub = new PubSub();

            const pitchBlock = { name: "pitchshift", connections: [null, 2, null, null] };
            const expressionBlock = { name: "plus", connections: [1, 3, 4] };
            const blockList = [
                { name: "widget", connections: [] },
                pitchBlock,
                expressionBlock,
                { name: "number", connections: [2], value: 5 },
                { name: "number", connections: [2], value: 2 }
            ];
            let loadCount = 0;
            const loadNewBlocks = jest.fn(blockDef => {
                loadCount += 1;
                if (loadCount === 2) {
                    blockList.push({
                        name: "number",
                        connections: [null],
                        value: blockDef[0][1][1].value,
                        text: { text: "" },
                        updateCache: jest.fn()
                    });
                }
                return loadCount;
            });
            const adjustDocks = jest.fn();
            const refreshCanvas = jest.fn();
            const saveLocally = jest.fn();
            global.delayExecution = jest.fn(() => Promise.resolve());
            const widget = {
                blockNo: 0,
                isActive: { pitchshift: true },
                pitchShiftEffect: [1],
                pitchShiftParams: [12],
                activity: {
                    blocks: {
                        blockList,
                        loadNewBlocks,
                        clampBlocksToCheck: [],
                        adjustDocks
                    },
                    refreshCanvas,
                    saveLocally
                }
            };

            try {
                const firstUpdate = TimbreBlocks.prototype._update.call(widget, 0, "7", 0);
                const secondUpdate = TimbreBlocks.prototype._update.call(widget, 0, "5", 0);
                expect(loadNewBlocks).toHaveBeenCalledTimes(1);

                global.pubsub.emit("loadFailed", { token: 999 });
                global.pubsub.emit("loadFailed", { token: 1 });
                await Promise.all([firstUpdate, secondUpdate]);

                expect(loadNewBlocks).toHaveBeenCalledTimes(1);
                expect(blockList).toHaveLength(5);
                expect(pitchBlock.connections[1]).toBe(2);
                expect(expressionBlock.connections[0]).toBe(1);
                expect(adjustDocks).not.toHaveBeenCalled();
                expect(refreshCanvas).not.toHaveBeenCalled();
                expect(saveLocally).not.toHaveBeenCalled();
                expect(global.pubsub._listeners.finishedLoading || []).toEqual([]);
                expect(global.pubsub._listeners.loadFailed || []).toEqual([]);
                expect(widget._pitchShiftArgReplacements.size).toBe(0);

                const retriedUpdate = TimbreBlocks.prototype._update.call(widget, 0, "4", 0);
                expect(loadNewBlocks).toHaveBeenCalledTimes(2);
                global.pubsub.emit("finishedLoading", { token: 2, firstBlock: 5 });
                await retriedUpdate;

                expect(pitchBlock.connections[1]).toBe(5);
                expect(blockList[5].connections[0]).toBe(1);
                expect(blockList[5].value).toBe("4");
                expect(blockList[5].text.text).toBe("4");
                expect(blockList[5].updateCache).toHaveBeenCalled();
                expect(expressionBlock.connections[0]).toBeNull();
                expect(adjustDocks).toHaveBeenCalledWith(0, true);
                expect(refreshCanvas).toHaveBeenCalled();
                expect(saveLocally).toHaveBeenCalled();
                expect(global.pubsub._listeners.finishedLoading || []).toEqual([]);
                expect(global.pubsub._listeners.loadFailed || []).toEqual([]);
            } finally {
                if (hadPubsub) {
                    global.pubsub = previousPubsub;
                } else {
                    delete global.pubsub;
                }
            }
        });

        test("trashes a partially allocated replacement block when its load fails", async () => {
            const { PubSub } = require("../../pubsub.js");
            const hadPubsub = Object.prototype.hasOwnProperty.call(global, "pubsub");
            const previousPubsub = global.pubsub;
            global.pubsub = new PubSub();

            const pitchBlock = { name: "pitchshift", connections: [null, 2, null, null] };
            const expressionBlock = { name: "plus", connections: [1, 3, 4] };
            const blockList = [
                { name: "widget", connections: [] },
                pitchBlock,
                expressionBlock,
                { name: "number", connections: [2], value: 5 },
                { name: "number", connections: [2], value: 2 }
            ];
            const loadNewBlocks = jest.fn(blockDef => {
                blockList.push({
                    name: "number",
                    connections: [null],
                    value: blockDef[0][1][1].value,
                    text: { text: "" },
                    updateCache: jest.fn()
                });
                return 5;
            });
            const sendStackToTrash = jest.fn(block => {
                block.trash = true;
            });
            const adjustDocks = jest.fn();
            const refreshCanvas = jest.fn();
            const saveLocally = jest.fn();
            global.delayExecution = jest.fn(() => Promise.resolve());
            const widget = {
                blockNo: 0,
                isActive: { pitchshift: true },
                pitchShiftEffect: [1],
                pitchShiftParams: [12],
                activity: {
                    blocks: {
                        blockList,
                        loadNewBlocks,
                        sendStackToTrash,
                        clampBlocksToCheck: [],
                        adjustDocks
                    },
                    refreshCanvas,
                    saveLocally
                }
            };

            try {
                const updatePromise = TimbreBlocks.prototype._update.call(widget, 0, "-5", 0);
                global.pubsub.emit("loadFailed", { token: 5, firstBlock: 5, endBlock: 6 });
                await updatePromise;

                expect(blockList[5].trash).toBe(true);
                expect(sendStackToTrash).toHaveBeenCalledWith(blockList[5], false);
                expect(pitchBlock.connections[1]).toBe(2);
                expect(expressionBlock.connections[0]).toBe(1);
                expect(adjustDocks).not.toHaveBeenCalled();
                expect(refreshCanvas).not.toHaveBeenCalled();
                expect(saveLocally).not.toHaveBeenCalled();
                expect(widget._pitchShiftArgReplacements.size).toBe(0);
            } finally {
                if (hadPubsub) {
                    global.pubsub = previousPubsub;
                } else {
                    delete global.pubsub;
                }
            }
        });

        test("discards the replacement when the pitch-shift target was trashed", async () => {
            const pitchBlock = {
                name: "pitchshift",
                connections: [null, 2, null, null],
                trash: true
            };
            const expressionBlock = { name: "plus", connections: [1, 3, 4] };
            const blockList = [
                { name: "widget", connections: [] },
                pitchBlock,
                expressionBlock,
                { name: "number", connections: [2], value: 5 },
                { name: "number", connections: [2], value: 2 }
            ];
            const loadNewBlocks = jest.fn(blockDef => {
                blockList.push({
                    name: "number",
                    connections: [null],
                    value: blockDef[0][1][1].value,
                    text: { text: "" },
                    updateCache: jest.fn()
                });
            });
            const sendStackToTrash = jest.fn(block => {
                block.trash = true;
            });
            const adjustDocks = jest.fn();
            const refreshCanvas = jest.fn();
            const saveLocally = jest.fn();
            global.delayExecution = jest.fn(() => Promise.resolve());
            const widget = {
                blockNo: 0,
                isActive: { pitchshift: true },
                pitchShiftEffect: [1],
                pitchShiftParams: [12],
                activity: {
                    blocks: {
                        blockList,
                        loadNewBlocks,
                        sendStackToTrash,
                        clampBlocksToCheck: [],
                        adjustDocks
                    },
                    refreshCanvas,
                    saveLocally
                }
            };

            await TimbreBlocks.prototype._update.call(widget, 0, "-7", 0);

            expect(loadNewBlocks).toHaveBeenCalledTimes(1);
            expect(blockList[5].trash).toBe(true);
            expect(sendStackToTrash).toHaveBeenCalledWith(blockList[5], false);
            expect(pitchBlock.connections[1]).toBe(2);
            expect(expressionBlock.connections[0]).toBe(1);
            expect(blockList[3].connections[0]).toBe(2);
            expect(adjustDocks).not.toHaveBeenCalled();
            expect(refreshCanvas).not.toHaveBeenCalled();
            expect(saveLocally).not.toHaveBeenCalled();
        });

        test("reuses an in-flight replacement number block for rapid slider updates", async () => {
            const pending = [];
            global.delayExecution = jest.fn(() => new Promise(resolve => pending.push(resolve)));
            const pitchBlock = { name: "pitchshift", connections: [null, 2, null, null] };
            const expressionBlock = { name: "plus", connections: [1, 3, 4] };
            const blockList = [
                { name: "widget", connections: [] },
                pitchBlock,
                expressionBlock,
                { name: "number", connections: [2], value: 5 },
                { name: "number", connections: [2], value: 2 }
            ];
            const loadNewBlocks = jest.fn(blockDef => {
                blockList.push({
                    name: "number",
                    connections: [null],
                    value: blockDef[0][1][1].value,
                    text: { text: "" },
                    updateCache: jest.fn()
                });
            });
            const refreshCanvas = jest.fn();
            const saveLocally = jest.fn();
            const adjustDocks = jest.fn();
            const widget = {
                blockNo: 0,
                isActive: { pitchshift: true },
                pitchShiftEffect: [1],
                pitchShiftParams: [12],
                activity: {
                    blocks: {
                        blockList,
                        loadNewBlocks,
                        clampBlocksToCheck: [],
                        adjustDocks
                    },
                    refreshCanvas,
                    saveLocally
                }
            };

            const firstUpdate = TimbreBlocks.prototype._update.call(widget, 0, "7", 0);
            const secondUpdate = TimbreBlocks.prototype._update.call(widget, 0, "5", 0);

            for (let i = 0; i < 5 && pending.length === 0; i++) {
                await Promise.resolve();
            }
            expect(loadNewBlocks).toHaveBeenCalledTimes(1);
            expect(pending).toHaveLength(1);

            pending.shift()();
            await Promise.all([firstUpdate, secondUpdate]);

            expect(loadNewBlocks).toHaveBeenCalledTimes(1);
            expect(blockList).toHaveLength(6);
            expect(pitchBlock.connections[1]).toBe(5);
            expect(blockList[5].connections[0]).toBe(1);
            expect(expressionBlock.connections[0]).toBeNull();
            expect(blockList[5].value).toBe("5");
            expect(blockList[5].text.text).toBe("5");
            expect(blockList[5].updateCache).toHaveBeenCalled();
        });
    });

    describe("_save", () => {
        test("saves a settimbre block structure with current instrument name", () => {
            const loadNewBlocks = jest.fn();
            const mockWidget = {
                instrumentName: "flute",
                _delta: 0,
                activity: {
                    blocks: {
                        loadNewBlocks
                    }
                }
            };

            TimbreBlocks.prototype._save.call(mockWidget);

            expect(loadNewBlocks).toHaveBeenCalledTimes(1);
            const loaded = loadNewBlocks.mock.calls[0][0];
            expect(loaded[0][1]).toBe("settimbre");
            expect(loaded[1][1]).toEqual(["text", { value: "flute" }]);
            expect(mockWidget._delta).toBe(42);
        });
    });
});
