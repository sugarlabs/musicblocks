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

global.docById = id => document.getElementById(id);
global._ = text => text;
global.TimbreState = require("../TimbreState.js");
global.TimbrePanels = require("../TimbrePanels.js");
global.TimbreAudio = require("../TimbreAudio.js");
global.TimbreBlocks = require("../TimbreBlocks.js");
global.TimbreWidget = require("../timbre.js");

const TimbrePanels = global.TimbrePanels;
const METHODS = [
    "_resetTimbreTable",
    "_synth",
    "_oscillator",
    "_envelope",
    "_filter",
    "_createFilter",
    "_setupEventDelegation",
    "_cleanupEventListeners",
    "_addFilterListeners",
    "_updateFilters",
    "_setRolloffRadioChecked",
    "_addFilter",
    "_effects"
];

describe("TimbrePanels", () => {
    test("holds exactly the methods moved out of TimbreWidget", () => {
        const names = Object.getOwnPropertyNames(TimbrePanels.prototype).filter(
            name => name !== "constructor"
        );
        expect(names.sort()).toEqual([...METHODS].sort());
    });

    test("installModules puts the same functions on TimbreWidget.prototype", () => {
        expect(TimbreWidget.installModules()).toBe(true);
        for (const name of METHODS) {
            expect(TimbreWidget.prototype[name]).toBe(TimbrePanels.prototype[name]);
            expect(Object.getOwnPropertyDescriptor(TimbreWidget.prototype, name).enumerable).toBe(
                false
            );
        }
    });

    describe("_resetTimbreTable", () => {
        test("resets timbreTableDiv styles and recreates #timbreTable container", () => {
            const tableDiv = document.createElement("div");
            const mockWidget = {
                timbreTableDiv: tableDiv
            };

            const container = TimbrePanels.prototype._resetTimbreTable.call(mockWidget);

            expect(container).toBeDefined();
            expect(container.id).toBe("timbreTable");
            expect(tableDiv.style.display).toBe("inline");
            expect(tableDiv.style.visibility).toBe("visible");
            expect(tableDiv.style.backgroundColor).toBe("var(--color-bg-primary)");
            expect(tableDiv.style.color).toBe("var(--color-text-primary)");
            expect(tableDiv.contains(container)).toBe(true);
        });

        test("cleans up event listeners before replacing container", () => {
            const tableDiv = document.createElement("div");
            const oldTable = document.createElement("div");
            oldTable.id = "timbreTable";
            tableDiv.appendChild(oldTable);

            let oldTableAttachedDuringCleanup = false;
            const mockWidget = {
                timbreTableDiv: tableDiv,
                _cleanupEventListeners: jest.fn(() => {
                    oldTableAttachedDuringCleanup = tableDiv.contains(oldTable);
                })
            };

            const newTable = TimbrePanels.prototype._resetTimbreTable.call(mockWidget);

            expect(mockWidget._cleanupEventListeners).toHaveBeenCalledTimes(1);
            expect(oldTableAttachedDuringCleanup).toBe(true);
            expect(tableDiv.contains(oldTable)).toBe(false);
            expect(newTable).not.toBe(oldTable);
            expect(tableDiv.contains(newTable)).toBe(true);
        });

        test("unregisters real listeners so events on detached container are not handled", () => {
            const tableDiv = document.createElement("div");
            const oldTable = document.createElement("div");
            oldTable.id = "timbreTable";
            tableDiv.appendChild(oldTable);

            const handler = jest.fn();
            oldTable.addEventListener("change", handler);

            const mockWidget = {
                timbreTableDiv: tableDiv,
                _cleanupEventListeners: TimbrePanels.prototype._cleanupEventListeners,
                _eventListeners: {
                    element: oldTable,
                    listeners: [{ type: "change", handler }]
                }
            };

            TimbrePanels.prototype._resetTimbreTable.call(mockWidget);

            expect(mockWidget._eventListeners).toEqual({});
            oldTable.dispatchEvent(new Event("change"));
            expect(handler).not.toHaveBeenCalled();
        });
    });

    describe("_setupEventDelegation", () => {
        test("contains bubbling and updates filter state for dispatched DOM events", () => {
            const parent = document.createElement("div");
            document.body.appendChild(parent);

            const table = document.createElement("div");
            table.id = "timbreTable";
            parent.appendChild(table);

            const filterButtonCell = document.createElement("div");
            filterButtonCell.id = "filterButtonCell";
            document.body.appendChild(filterButtonCell);

            const radio = document.createElement("input");
            radio.id = "radio0";
            radio.type = "radio";
            radio.value = "-24";
            table.appendChild(radio);

            const select = document.createElement("select");
            select.id = "sel0";
            const opt = document.createElement("option");
            opt.value = "highpass";
            select.appendChild(opt);
            table.appendChild(select);

            const slider = document.createElement("input");
            slider.id = "myRangeF0";
            slider.type = "range";
            slider.max = "7050";
            slider.value = "440";
            table.appendChild(slider);

            const span = document.createElement("span");
            span.id = "myspanF0";
            table.appendChild(span);

            const wrapper = document.createElement("div");
            wrapper.id = "wrapper0";
            wrapper.className = "insideDivFilter";
            const nestedLabel = document.createElement("span");
            wrapper.appendChild(nestedLabel);
            table.appendChild(wrapper);

            const unrelatedBtn = document.createElement("button");
            unrelatedBtn.id = "unrelatedBtn";
            table.appendChild(unrelatedBtn);

            const parentListener = jest.fn();
            parent.addEventListener("click", parentListener);
            parent.addEventListener("change", parentListener);
            parent.addEventListener("input", parentListener);

            const mockWidget = {
                _cleanupEventListeners: jest.fn(),
                instrumentName: "custom",
                _update: jest.fn(),
                _playNote: jest.fn(),
                activity: { errorMsg: jest.fn() }
            };

            global.instrumentsFilters = [
                {
                    custom: [{ filterType: "lowpass", filterRolloff: -12, filterFrequency: 220 }]
                }
            ];

            TimbrePanels.prototype._setupEventDelegation.call(mockWidget);

            // 1. Radio click event is contained and updates rolloff
            radio.dispatchEvent(new Event("click", { bubbles: true }));
            expect(parentListener).not.toHaveBeenCalled();
            expect(global.instrumentsFilters[0]["custom"][0]["filterRolloff"]).toBe(-24);
            expect(mockWidget._update).toHaveBeenCalledWith(0, "-24", 1);
            expect(mockWidget._playNote).toHaveBeenCalledWith("G4", 1 / 8);

            // 2. Select change event is contained and updates filter type
            select.value = "highpass";
            select.dispatchEvent(new Event("change", { bubbles: true }));
            expect(parentListener).not.toHaveBeenCalled();
            expect(global.instrumentsFilters[0]["custom"][0]["filterType"]).toBe("highpass");
            expect(mockWidget._update).toHaveBeenCalledWith(0, "highpass", 0);

            // 3. Slider input event is contained and updates frequency & span
            slider.value = "880";
            slider.dispatchEvent(new Event("input", { bubbles: true }));
            expect(parentListener).not.toHaveBeenCalled();
            expect(span.textContent).toBe("880");
            expect(slider.getAttribute("aria-valuetext")).toBe("880");
            expect(global.instrumentsFilters[0]["custom"][0]["filterFrequency"]).toBe(880);
            expect(mockWidget._update).toHaveBeenCalledWith(0, "880", 2);

            // 4. Frequency span click is contained
            span.dispatchEvent(new Event("click", { bubbles: true }));
            expect(parentListener).not.toHaveBeenCalled();

            // 5. ID-less target inside filter wrapper is contained without updating params
            mockWidget._update.mockClear();
            nestedLabel.dispatchEvent(new Event("click", { bubbles: true }));
            expect(parentListener).not.toHaveBeenCalled();
            expect(mockWidget._update).not.toHaveBeenCalled();

            // 6. Unrelated event still bubbles to parent
            unrelatedBtn.dispatchEvent(new Event("click", { bubbles: true }));
            expect(parentListener).toHaveBeenCalledTimes(1);

            parent.remove();
            filterButtonCell.remove();
        });
    });

    describe("_cleanupEventListeners", () => {
        test("removes registered event listeners and resets the store", () => {
            const removeEventListener = jest.fn();
            const elem = { removeEventListener };
            const handler = jest.fn();

            const mockWidget = {
                _eventListeners: {
                    element: elem,
                    listeners: [{ type: "change", handler }]
                }
            };

            TimbrePanels.prototype._cleanupEventListeners.call(mockWidget);

            expect(removeEventListener).toHaveBeenCalledWith("change", handler);
            expect(mockWidget._eventListeners).toEqual({});
        });

        test("removes _eventHandler from active table container directly", () => {
            const tableDiv = document.createElement("div");
            const table = document.createElement("div");
            table.id = "timbreTable";
            tableDiv.appendChild(table);

            const removeSpy = jest.spyOn(table, "removeEventListener");
            const eventHandler = jest.fn();

            const mockWidget = {
                timbreTableDiv: tableDiv,
                _eventHandler: eventHandler,
                _eventListeners: {}
            };

            TimbrePanels.prototype._cleanupEventListeners.call(mockWidget);

            expect(removeSpy).toHaveBeenCalledWith("change", eventHandler);
            expect(removeSpy).toHaveBeenCalledWith("click", eventHandler);
            expect(removeSpy).toHaveBeenCalledWith("input", eventHandler);
        });
    });

    describe("pitch-shift effect panel", () => {
        let timbre;
        let trashed;

        const createBlockHarness = ({ topOfClamp = null } = {}) => {
            const widgetBlock = { name: "settimbre", connections: [null, null, topOfClamp] };
            const blockList = [widgetBlock];
            if (topOfClamp !== null) {
                blockList.push({ name: "existingEffect", connections: [0, null, null] });
            }
            const loadNewBlocks = jest.fn(blockDef => {
                const start = blockList.length;
                blockDef.forEach(def => {
                    const [, blockName, , , connections] = def;
                    const mapped = connections.map(c => (c === null ? null : start + c));
                    if (Array.isArray(blockName)) {
                        blockList.push({
                            name: blockName[0],
                            connections: mapped,
                            ...(blockName[1] || {})
                        });
                    } else {
                        blockList.push({ name: blockName, connections: mapped });
                    }
                });
            });
            const sendStackToTrash = jest.fn(block => {
                if (!block || block.trash) {
                    return;
                }
                block.trash = true;
                trashed.push(block);
                for (let c = 1; c < block.connections.length; c++) {
                    const child = block.connections[c];
                    if (child !== null && child !== undefined && blockList[child]) {
                        sendStackToTrash(blockList[child]);
                    }
                }
            });
            const blocks = {
                blockList,
                loadNewBlocks,
                sendStackToTrash,
                clampBlocksToCheck: [],
                adjustExpandableClampBlock: jest.fn(),
                adjustDocks: jest.fn(),
                findBottomBlock: jest.fn(() => null)
            };
            return { widgetBlock, blockList, blocks, loadNewBlocks };
        };

        const flushDelays = async pending => {
            for (let i = 0; i < 30; i++) {
                await new Promise(resolve => setTimeout(resolve, 0));
                if (pending.length === 0) {
                    break;
                }
                while (pending.length > 0) {
                    pending.shift()();
                }
            }
            await new Promise(resolve => setTimeout(resolve, 0));
        };

        beforeEach(() => {
            trashed = [];
            global.docById = id => document.getElementById(id);
            global.docByName = name => document.getElementsByName(name);
            global._ = text => text;
            global.platformColor = {
                widgetBackground: "#ffffff",
                selectorBackground: "#ffffff"
            };
            global.DEFAULTOSCILLATORTYPE = "sine";
            global.instrumentsEffects = { 0: { custom: {} } };
            global.instrumentsFilters = { 0: { custom: [] } };
            global.delayExecution = jest.fn(() => Promise.resolve());
            timbre = new TimbreWidget();
            timbre.blockNo = 0;
            timbre._update = jest.fn().mockResolvedValue(true);
            timbre._playNote = jest.fn();
            document.body.appendChild(timbre.timbreTableDiv);
        });

        afterEach(() => {
            timbre.timbreTableDiv.remove();
            document.body.textContent = "";
            delete global.delayExecution;
            delete global.docById;
            delete global.docByName;
            delete global._;
            delete global.platformColor;
            delete global.DEFAULTOSCILLATORTYPE;
            delete global.instrumentsEffects;
            delete global.instrumentsFilters;
        });

        test("displays and edits the selected pitch-shift block parameter", async () => {
            const { blocks } = createBlockHarness({ topOfClamp: 1 });
            timbre.activity = { blocks };
            timbre.pitchShiftEffect = [10, 20];
            timbre.pitchShiftParams = [12, -7];

            timbre._effects();
            const radio = document.querySelector('input[value="Pitch Shift"]');
            radio.checked = true;
            await radio.onclick({ target: radio });

            const slider = document.getElementById("myRangeFx0");
            const span = document.getElementById("myspanFx0");
            expect(timbre._update).toHaveBeenCalledWith(1, -7, 0);
            expect(slider.value).toBe("-7");
            expect(span.textContent).toBe("-7");
            expect(global.instrumentsEffects[0].custom.pitchShift).toBe(-7);

            slider.value = "5";
            slider.dispatchEvent(new Event("change", { bubbles: true }));
            await Promise.resolve();

            expect(timbre._update).toHaveBeenLastCalledWith(1, 5, 0);
            expect(timbre.pitchShiftParams).toEqual([12, 5]);
            expect(timbre._undoStack[timbre._undoStack.length - 1]).toEqual({
                effect: "pitchshift",
                values: [12, -7],
                blockValue: 1
            });
        });

        test("restores the slider and skips preview when saving a pitch-shift edit fails", async () => {
            const { blocks } = createBlockHarness({ topOfClamp: 1 });
            timbre.activity = { blocks };
            timbre.pitchShiftEffect = [10, 20];
            timbre.pitchShiftParams = [12, -7];

            timbre._effects();
            const radio = document.querySelector('input[value="Pitch Shift"]');
            radio.checked = true;
            await radio.onclick({ target: radio });

            const slider = document.getElementById("myRangeFx0");
            const span = document.getElementById("myspanFx0");
            expect(span.textContent).toBe("-7");
            expect(timbre._undoStack).toHaveLength(0);
            timbre._update.mockResolvedValueOnce(false);

            slider.value = "5";
            slider.dispatchEvent(new Event("input", { bubbles: true }));
            slider.dispatchEvent(new Event("change", { bubbles: true }));
            await Promise.resolve();

            expect(timbre._update).toHaveBeenLastCalledWith(1, 5, 0);
            expect(slider.value).toBe("-7");
            expect(slider.getAttribute("aria-valuetext")).toBe("-7");
            expect(span.textContent).toBe("-7");
            expect(timbre.pitchShiftParams).toEqual([12, -7]);
            expect(global.instrumentsEffects[0].custom.pitchShift).toBe(-7);
            expect(timbre._undoStack).toHaveLength(0);
            expect(timbre._playNote).not.toHaveBeenCalled();
        });

        test("uses the effect-local index when creating the first pitch-shift block", async () => {
            const { blocks, blockList } = createBlockHarness();
            timbre.activity = { blocks };
            timbre.distortionEffect = [98, 99];
            timbre.distortionParams = [40, 50];
            timbre._effects();

            const distortionRadio = document.querySelector('input[value="Distortion"]');
            distortionRadio.checked = true;
            await distortionRadio.onclick({ target: distortionRadio });
            expect(timbre.distortionEffect).toHaveLength(2);

            const pitchRadio = document.querySelector('input[value="Pitch Shift"]');
            pitchRadio.checked = true;
            await pitchRadio.onclick({ target: pitchRadio });

            expect(timbre.pitchShiftEffect).toEqual([1]);
            expect(timbre.pitchShiftParams).toEqual([12]);
            expect(blocks.blockList[0].connections[2]).toBe(1);

            const slider = document.getElementById("myRangeFx0");
            slider.value = "5";
            slider.dispatchEvent(new Event("change", { bubbles: true }));
            await Promise.resolve();

            expect(timbre._update).toHaveBeenLastCalledWith(0, 5, 0);
            expect(timbre.pitchShiftParams).toEqual([5]);
            expect(blockList).toHaveLength(4);
        });

        test("serializes effect creation so later effects capture the updated clamp head", async () => {
            const pending = [];
            global.delayExecution = jest.fn(() => new Promise(resolve => pending.push(resolve)));
            const { blocks, blockList, loadNewBlocks } = createBlockHarness({ topOfClamp: 1 });
            timbre.activity = { blocks };
            timbre._effects();

            const pitchRadio = document.querySelector('input[value="Pitch Shift"]');
            const distortionRadio = document.querySelector('input[value="Distortion"]');
            pitchRadio.checked = true;
            distortionRadio.checked = true;

            const pitchPromise = pitchRadio.onclick({ target: pitchRadio });
            const distortionPromise = distortionRadio.onclick({ target: distortionRadio });

            await Promise.resolve();
            await Promise.resolve();
            expect(loadNewBlocks).toHaveBeenCalledTimes(1);

            await flushDelays(pending);
            await Promise.all([pitchPromise, distortionPromise]);

            expect(loadNewBlocks).toHaveBeenCalledTimes(2);
            expect(loadNewBlocks.mock.calls[0][0][0][1][0]).toBe("pitchshift");
            expect(loadNewBlocks.mock.calls[1][0][0][1][0]).toBe("dis");
            expect(blockList[0].connections[2]).toBe(5);
            expect(blockList[5].connections[2]).toBe(2);
        });

        test("rolls back a cancelled pitch-shift creation and restores the clamp", async () => {
            const pending = [];
            global.delayExecution = jest.fn(() => new Promise(resolve => pending.push(resolve)));
            const { blocks, blockList } = createBlockHarness({ topOfClamp: 1 });
            timbre.activity = { blocks };
            timbre._effects();

            const pitchRadio = document.querySelector('input[value="Pitch Shift"]');
            pitchRadio.checked = true;
            const promise = pitchRadio.onclick({ target: pitchRadio });

            await new Promise(resolve => setTimeout(resolve, 0));
            expect(timbre.pitchShiftEffect).toEqual([2]);
            expect(timbre.pitchShiftParams).toEqual([12]);
            expect(blocks.blockList[0].connections[2]).toBe(1);
            expect(blockList[1].connections[0]).toBe(0);

            const firstDelay = pending.shift();
            firstDelay();
            await new Promise(resolve => setTimeout(resolve, 0));
            expect(blocks.blockList[0].connections[2]).toBe(2);
            expect(blockList[2].connections[2]).toBe(1);
            expect(blockList[1].connections[0]).toBe(2);
            const oldSlider = document.getElementById("myRangeFx0");

            // Simulate closing/reopening the widget while clamp finalization is in flight.
            timbre._creatingBlock = false;
            timbre._sessionId += 1;

            await flushDelays(pending);
            await promise;

            expect(timbre.pitchShiftEffect).toEqual([]);
            expect(timbre.pitchShiftParams).toEqual([]);
            expect(blocks.blockList[0].connections[2]).toBe(1);
            expect(blockList[1].connections[0]).toBe(0);
            expect(global.instrumentsEffects[0].custom.pitchShift).toBeUndefined();
            expect(global.instrumentsEffects[0].custom.pitchShiftActive).toBe(false);
            expect(timbre.isActive.pitchshift).toBe(false);
            expect(blockList[1].trash).toBeUndefined();
            expect(blockList[2].trash).toBe(true);
            expect(blockList[3].trash).toBe(true);
            expect(blockList[4].trash).toBe(true);

            oldSlider.value = "7";
            oldSlider.dispatchEvent(new Event("change", { bubbles: true }));
            expect(timbre.pitchShiftParams).toEqual([]);
            expect(timbre._playNote).not.toHaveBeenCalled();
        });

        test("rolls back against the original timbre owner when the widget is reused", async () => {
            const pending = [];
            global.delayExecution = jest.fn(() => new Promise(resolve => pending.push(resolve)));
            const { blocks, blockList } = createBlockHarness({ topOfClamp: 1 });
            timbre.activity = { blocks };
            timbre._effects();

            const pitchRadio = document.querySelector('input[value="Pitch Shift"]');
            pitchRadio.checked = true;
            const promise = pitchRadio.onclick({ target: pitchRadio });

            await new Promise(resolve => setTimeout(resolve, 0));
            expect(timbre.pitchShiftEffect).toEqual([2]);
            const firstDelay = pending.shift();
            firstDelay();
            await new Promise(resolve => setTimeout(resolve, 0));
            expect(blocks.blockList[0].connections[2]).toBe(2);
            expect(blockList[2].connections[2]).toBe(1);
            expect(blockList[1].connections[0]).toBe(2);

            timbre.blockNo = 5;
            timbre._creatingBlock = false;
            timbre._sessionId += 1;

            await flushDelays(pending);
            await promise;

            expect(timbre.pitchShiftEffect).toEqual([]);
            expect(timbre.pitchShiftParams).toEqual([]);
            expect(blocks.blockList[0].connections[2]).toBe(1);
            expect(blockList[1].connections[0]).toBe(0);
            expect(blockList[1].trash).toBeUndefined();
            expect(blockList[2].trash).toBe(true);
            expect(blockList[3].trash).toBe(true);
            expect(blockList[4].trash).toBe(true);
            expect(global.instrumentsEffects[0].custom.pitchShift).toBeUndefined();
            expect(global.instrumentsEffects[0].custom.pitchShiftActive).toBe(false);
            expect(timbre.isActive.pitchshift).toBe(false);
        });

        test("rolls back a created block when closed before clamp connection", async () => {
            const pending = [];
            global.delayExecution = jest.fn(() => new Promise(resolve => pending.push(resolve)));
            const { blocks, blockList } = createBlockHarness({ topOfClamp: 1 });
            timbre.activity = { blocks };
            timbre._effects();

            const pitchRadio = document.querySelector('input[value="Pitch Shift"]');
            pitchRadio.checked = true;
            const promise = pitchRadio.onclick({ target: pitchRadio });

            await new Promise(resolve => setTimeout(resolve, 0));
            expect(timbre.pitchShiftEffect).toEqual([2]);
            expect(timbre.pitchShiftParams).toEqual([12]);
            expect(blocks.blockList[0].connections[2]).toBe(1);

            timbre._creatingBlock = false;
            timbre._sessionId += 1;

            await flushDelays(pending);
            await promise;

            expect(timbre.pitchShiftEffect).toEqual([]);
            expect(timbre.pitchShiftParams).toEqual([]);
            expect(blocks.blockList[0].connections[2]).toBe(1);
            expect(blockList[1].connections[0]).toBe(0);
            expect(blockList[1].trash).toBeUndefined();
            expect(blockList[2].trash).toBe(true);
            expect(blockList[3].trash).toBe(true);
            expect(blockList[4].trash).toBe(true);
            expect(global.instrumentsEffects[0].custom.pitchShift).toBeUndefined();
            expect(global.instrumentsEffects[0].custom.pitchShiftActive).toBe(false);
        });
        test("trashes the root, argument, and hidden blocks when pitch-shift creation is cancelled before commit", async () => {
            const { PubSub } = require("../../pubsub.js");
            const hadPubsub = Object.prototype.hasOwnProperty.call(global, "pubsub");
            const previousPubsub = global.pubsub;
            global.pubsub = new PubSub();
            const harness = createBlockHarness({ topOfClamp: 1 });
            const { blocks, blockList, loadNewBlocks } = harness;
            blocks.loadNewBlocks = jest.fn(blockDef => {
                loadNewBlocks(blockDef);
                return 42;
            });
            timbre.activity = { blocks };
            timbre._effects();

            try {
                const pitchRadio = document.querySelector('input[value="Pitch Shift"]');
                pitchRadio.checked = true;
                const promise = pitchRadio.onclick({ target: pitchRadio });

                expect(blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
                expect(blockList).toHaveLength(5);
                expect(blockList[4].name).toBe("hidden");

                timbre._creatingBlock = false;
                timbre._sessionId += 1;
                global.pubsub.emit("finishedLoading", { token: 42, firstBlock: 2 });
                await promise;

                expect(timbre.pitchShiftEffect).toEqual([]);
                expect(timbre.pitchShiftParams).toEqual([]);
                expect(blockList[0].connections[2]).toBe(1);
                expect(blockList[1].trash).toBeUndefined();
                expect(blockList[2].trash).toBe(true);
                expect(blockList[3].trash).toBe(true);
                expect(blockList[4].trash).toBe(true);
                expect(blockList[4].connections[0]).toBeNull();
            } finally {
                if (hadPubsub) {
                    global.pubsub = previousPubsub;
                } else {
                    delete global.pubsub;
                }
            }
        });

        test("cleans up request-scoped partial pitch-shift blocks on load failure without trashing queued foreign blocks", async () => {
            const { PubSub } = require("../../pubsub.js");
            const hadPubsub = Object.prototype.hasOwnProperty.call(global, "pubsub");
            const previousPubsub = global.pubsub;
            global.pubsub = new PubSub();
            const harness = createBlockHarness({ topOfClamp: 1 });
            const { blocks, blockList, loadNewBlocks } = harness;
            blocks.loadNewBlocks = jest.fn(blockDef => {
                blockList.push({ name: "queuedForeign", connections: [0] });
                loadNewBlocks(blockDef);
                return 88;
            });
            timbre.activity = { blocks };
            timbre._effects();

            try {
                const pitchRadio = document.querySelector('input[value="Pitch Shift"]');
                pitchRadio.checked = true;
                const promise = pitchRadio.onclick({ target: pitchRadio });

                expect(blockList).toHaveLength(6);
                global.pubsub.emit("loadFailed", { token: 88, firstBlock: 3, endBlock: 6 });
                await promise;

                expect(blockList[2].trash).toBeUndefined();
                expect(blockList[2].connections).toEqual([0]);
                expect(blockList[3].trash).toBe(true);
                expect(blockList[4].trash).toBe(true);
                expect(blockList[5].trash).toBe(true);
                expect(blockList[0].connections[2]).toBe(1);
                expect(blockList[1].trash).toBeUndefined();
                expect(timbre.pitchShiftEffect).toEqual([]);
                expect(timbre.pitchShiftParams).toEqual([]);
            } finally {
                if (hadPubsub) {
                    global.pubsub = previousPubsub;
                } else {
                    delete global.pubsub;
                }
            }
        });

        test("keeps previous effect activation when the pitch-shift load fails before commit", async () => {
            const { PubSub } = require("../../pubsub.js");
            const hadPubsub = Object.prototype.hasOwnProperty.call(global, "pubsub");
            const previousPubsub = global.pubsub;
            global.pubsub = new PubSub();
            const harness = createBlockHarness({ topOfClamp: 1 });
            const { blocks, blockList, loadNewBlocks: syncLoadNewBlocks } = harness;
            blocks.loadNewBlocks = jest.fn(blockDef => {
                syncLoadNewBlocks(blockDef);
                return 91;
            });
            timbre.activity = { blocks };
            timbre.isActive.tremolo = true;
            timbre.isActive.pitchshift = false;
            global.instrumentsEffects[0].custom.pitchShift = 4;
            global.instrumentsEffects[0].custom.pitchShiftActive = false;
            timbre._effects();

            try {
                const pitchRadio = document.querySelector('input[value="Pitch Shift"]');
                pitchRadio.checked = true;
                const promise = pitchRadio.onclick({ target: pitchRadio });
                global.pubsub.emit("loadFailed", { token: 91, firstBlock: 2, endBlock: 5 });
                await promise;

                expect(timbre.isActive.tremolo).toBe(true);
                expect(timbre.isActive.pitchshift).toBe(false);
                expect(global.instrumentsEffects[0].custom.pitchShift).toBe(4);
                expect(global.instrumentsEffects[0].custom.pitchShiftActive).toBe(false);
                expect(timbre.pitchShiftEffect).toEqual([]);
                expect(timbre.pitchShiftParams).toEqual([]);
                expect(blockList[2].trash).toBe(true);
                expect(blockList[3].trash).toBe(true);
                expect(blockList[4].trash).toBe(true);
            } finally {
                if (hadPubsub) {
                    global.pubsub = previousPubsub;
                } else {
                    delete global.pubsub;
                }
            }
        });

        test("trashes a partially allocated pitch-shift root when loadNewBlocks throws", async () => {
            const { PubSub } = require("../../pubsub.js");
            const hadPubsub = Object.prototype.hasOwnProperty.call(global, "pubsub");
            const previousPubsub = global.pubsub;
            global.pubsub = new PubSub();
            const harness = createBlockHarness({ topOfClamp: 1 });
            const { blocks, blockList } = harness;
            blocks.loadNewBlocks = jest.fn(() => {
                const start = blockList.length;
                blockList.push({
                    name: "pitchshift",
                    connections: [null, start + 1, null, null]
                });
                blockList.push({ name: "number", connections: [start], value: 12 });
                throw new Error("partial load failure");
            });
            timbre.activity = { blocks };
            timbre._effects();

            try {
                const pitchRadio = document.querySelector('input[value="Pitch Shift"]');
                pitchRadio.checked = true;
                await expect(pitchRadio.onclick({ target: pitchRadio })).rejects.toThrow(
                    "partial load failure"
                );

                expect(blockList).toHaveLength(4);
                expect(blockList[2].trash).toBe(true);
                expect(blockList[3].trash).toBe(true);
                expect(blockList[0].connections[2]).toBe(1);
                expect(blockList[1].trash).toBeUndefined();
                expect(timbre.pitchShiftEffect).toEqual([]);
                expect(timbre.pitchShiftParams).toEqual([]);
            } finally {
                if (hadPubsub) {
                    global.pubsub = previousPubsub;
                } else {
                    delete global.pubsub;
                }
            }
        });

        test("trashes a partially allocated pitch-shift root on fallback load failure", async () => {
            const hadPubsub = Object.prototype.hasOwnProperty.call(global, "pubsub");
            const previousPubsub = global.pubsub;
            delete global.pubsub;
            const harness = createBlockHarness({ topOfClamp: 1 });
            const { blocks, blockList } = harness;
            blocks.loadNewBlocks = jest.fn(() => {
                const start = blockList.length;
                blockList.push({
                    name: "pitchshift",
                    connections: [null, start + 1, null, null]
                });
                blockList.push({ name: "number", connections: [start], value: 12 });
                throw new Error("partial fallback load failure");
            });
            timbre.activity = { blocks };
            timbre._effects();

            try {
                const pitchRadio = document.querySelector('input[value="Pitch Shift"]');
                pitchRadio.checked = true;
                await expect(pitchRadio.onclick({ target: pitchRadio })).rejects.toThrow(
                    "partial fallback load failure"
                );

                expect(blockList).toHaveLength(4);
                expect(blockList[2].trash).toBe(true);
                expect(blockList[3].trash).toBe(true);
                expect(blockList[0].connections[2]).toBe(1);
                expect(blockList[1].trash).toBeUndefined();
                expect(timbre.pitchShiftEffect).toEqual([]);
                expect(timbre.pitchShiftParams).toEqual([]);
            } finally {
                if (hadPubsub) {
                    global.pubsub = previousPubsub;
                } else {
                    delete global.pubsub;
                }
            }
        });

        test("records and connects the block index reported when a queued load finishes", async () => {
            const { PubSub } = require("../../pubsub.js");
            const hadPubsub = Object.prototype.hasOwnProperty.call(global, "pubsub");
            const previousPubsub = global.pubsub;
            global.pubsub = new PubSub();
            const pending = [];
            global.delayExecution = jest.fn(() => new Promise(resolve => pending.push(resolve)));
            const harness = createBlockHarness({ topOfClamp: 1 });
            const { blocks, blockList, loadNewBlocks: syncLoadNewBlocks } = harness;
            const loadNewBlocks = jest.fn(blockDef => {
                blockList.push({ name: "queuedForeign", connections: [0] });
                syncLoadNewBlocks(blockDef);
                return 77;
            });
            blocks.loadNewBlocks = loadNewBlocks;
            timbre.activity = { blocks };
            timbre._effects();

            try {
                const pitchRadio = document.querySelector('input[value="Pitch Shift"]');
                pitchRadio.checked = true;
                const promise = pitchRadio.onclick({ target: pitchRadio });

                expect(loadNewBlocks).toHaveBeenCalledTimes(1);
                expect(blockList).toHaveLength(6);
                expect(timbre.pitchShiftEffect).toEqual([]);

                global.pubsub.emit("finishedLoading", { token: 999, firstBlock: 2 });
                expect(timbre.pitchShiftEffect).toEqual([]);

                global.pubsub.emit("finishedLoading", { token: 77, firstBlock: 3 });
                await new Promise(resolve => setTimeout(resolve, 0));

                expect(timbre.pitchShiftEffect).toEqual([3]);
                expect(timbre.pitchShiftParams).toEqual([12]);
                expect(blockList[2].connections).toEqual([0]);
                expect(blocks.blockList[0].connections[2]).toBe(1);

                await flushDelays(pending);
                await promise;

                expect(blocks.blockList[0].connections[2]).toBe(3);
                expect(blockList[3].connections[0]).toBe(0);
                expect(blockList[3].connections[2]).toBe(1);
                expect(blockList[2].connections).toEqual([0]);
            } finally {
                if (hadPubsub) {
                    global.pubsub = previousPubsub;
                } else {
                    delete global.pubsub;
                }
            }
        });

        test("rejects a queued effect selection after the effects panel is replaced", async () => {
            const pending = [];
            global.delayExecution = jest.fn(() => new Promise(resolve => pending.push(resolve)));
            const { blocks } = createBlockHarness({ topOfClamp: 1 });
            timbre.activity = { blocks };
            timbre.distortionEffect = [1];
            timbre.distortionParams = [40];
            timbre._effects();

            const tremoloRadio = document.querySelector('input[value="Tremolo"]');
            const distortionRadio = document.querySelector('input[value="Distortion"]');
            tremoloRadio.checked = true;

            const tremoloPromise = tremoloRadio.onclick({ target: tremoloRadio });
            await new Promise(resolve => setTimeout(resolve, 0));
            expect(pending).toHaveLength(1);

            const distortionPromise = distortionRadio.onclick({ target: distortionRadio });

            timbre._resetTimbreTable();
            pending.shift()();
            await flushDelays(pending);
            await Promise.all([tremoloPromise, distortionPromise]);

            expect(timbre.isActive.tremolo).toBe(true);
            expect(timbre.isActive.distortion).toBe(false);
            expect(global.instrumentsEffects[0].custom.distortionActive).toBeUndefined();
            expect(timbre.lastSelectedEffect).toBe("Tremolo");
        });

        test("does not attach Tremolo listeners when either slider wrapper is missing", async () => {
            const pending = [];
            global.delayExecution = jest.fn(() => new Promise(resolve => pending.push(resolve)));
            const { blocks, blockList } = createBlockHarness({ topOfClamp: 1 });
            timbre.activity = { blocks };
            timbre._effects();

            const tremoloRadio = document.querySelector('input[value="Tremolo"]');
            tremoloRadio.checked = true;
            const tremoloPromise = tremoloRadio.onclick({ target: tremoloRadio });
            await new Promise(resolve => setTimeout(resolve, 0));
            expect(pending).toHaveLength(1);

            const wrapperFx0 = document.getElementById("wrapperFx0");
            document.getElementById("wrapperFx1").remove();
            pending.shift()();
            await flushDelays(pending);
            await tremoloPromise;

            expect(blockList[0].connections[2]).toBe(2);
            expect(blockList[2].connections[0]).toBe(0);
            expect(timbre.tremoloEffect).toEqual([2]);

            wrapperFx0.dispatchEvent(new Event("change", { bubbles: true }));
            expect(timbre._update).not.toHaveBeenCalled();
            expect(timbre._playNote).not.toHaveBeenCalled();
        });
    });
});
