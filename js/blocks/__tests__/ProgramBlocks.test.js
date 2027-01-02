/**
 * MusicBlocks v3.6.2
 *
 * @author vyagh
 *
 * @copyright 2025 vyagh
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

const { setupProgramBlocks } = jest.requireActual("../ProgramBlocks");
const { setupHeapBlocks } = jest.requireActual("../HeapBlocks");
const { isUnsafeObjectKey } = jest.requireActual("../../utils/utils-logic");

global._ = s => s;
global.NOINPUTERRORMSG = "NO_INPUT";
global.isUnsafeObjectKey = isUnsafeObjectKey;
global.XMLHttpRequest = jest.fn();
global.getTargetTurtle = jest.fn();
global.isSafeUrl = function (urlString) {
    try {
        const parsed = new URL(urlString);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch (e) {
        return false;
    }
};
global.Turtle = {
    DictActions: {
        SetDictValue: jest.fn(),
        setDictValue: jest.fn(),
        SerializeDict: jest.fn(() => "{}")
    }
};

// Load dictionary asks the real DictActions which keys belong to the turtle.
{
    const mockDictActions = global.Turtle.DictActions;
    require("../../turtleactions/DictActions")({});
    const { TurtleKey, IsTurtleKey } = global.Turtle.DictActions;
    global.Turtle.DictActions = Object.assign(mockDictActions, { TurtleKey, IsTurtleKey });
}

class BaseBlock {
    constructor(name) {
        this.name = name;
        this.dockTypes = [null];
        this.size = 1;
        this.lang = "en";
        this.hidden = false;
        this.capabilities = {};
    }

    setCapability(name, value = true) {
        this.capabilities[name] = !!value;
    }

    getCapability(name) {
        return this.capabilities[name];
    }

    setPalette(palette) {
        this.palette = palette;
    }

    setHelpString(help) {
        this.help = help;
    }

    formBlock(defn) {
        this.formDefn = defn;
    }

    beginnerBlock() {}

    makeMacro() {}

    setup(activity) {
        activity.registeredBlocks = activity.registeredBlocks || {};
        activity.registeredBlocks[this.name] = this;
        return this;
    }
}

class FlowBlock extends BaseBlock {
    constructor(name) {
        super(name);
    }

    flow() {}
}

class LeftBlock extends BaseBlock {
    constructor(name) {
        super(name);
    }

    arg() {}
}

global.BaseBlock = BaseBlock;
global.FlowBlock = FlowBlock;
global.LeftBlock = LeftBlock;

describe("ProgramBlocks", () => {
    let activity;
    let logo;

    beforeEach(() => {
        jest.clearAllMocks();

        activity = {
            registeredBlocks: {},
            blocks: {
                blockList: [],
                palettes: {
                    dict: {},
                    hide: jest.fn(),
                    show: jest.fn(),
                    getProtoNameAndPalette: jest.fn()
                },
                moveBlock: jest.fn(),
                adjustDocks: jest.fn(),
                sendStackToTrash: jest.fn(),
                showBlocks: jest.fn(),
                loadNewBlocks: jest.fn(),
                protoBlockDict: {}
            },
            turtles: {
                turtleX2screenX: jest.fn(x => x),
                turtleY2screenY: jest.fn(y => y),
                ithTurtle: jest.fn(() => ({
                    doWait: jest.fn()
                }))
            },
            errorMsg: jest.fn(),
            save: {
                download: jest.fn()
            }
        };

        logo = {
            turtleHeaps: {},
            turtleDicts: {},
            runFromBlock: jest.fn(),
            initTurtle: jest.fn()
        };

        global.XMLHttpRequest = jest.fn().mockImplementation(() => ({
            open: jest.fn(),
            send: jest.fn(),
            setRequestHeader: jest.fn(),
            readyState: 4,
            status: 200,
            responseText: '{"test": "data"}'
        }));

        setupProgramBlocks(activity);
    });

    const getBlock = name => activity.registeredBlocks[name];

    describe("Block Registration", () => {
        test("registers all 15 program blocks", () => {
            const expectedBlocks = [
                "loadHeapFromApp",
                "saveHeapToApp",
                "loadHeap",
                "setHeap",
                "loadDict",
                "setDictionary",
                "saveHeap",
                "saveDict",
                "openpalette",
                "deleteblock",
                "moveblock",
                "runblock",
                "dockblock",
                "makeblock",
                "openProject"
            ];

            expectedBlocks.forEach(blockName => {
                expect(activity.registeredBlocks).toHaveProperty(blockName);
            });

            expect(Object.keys(activity.registeredBlocks).length).toBe(15);
        });

        test("all blocks have correct palette set", () => {
            Object.values(activity.registeredBlocks).forEach(block => {
                expect(block.palette).toBe("program");
            });
        });
    });

    describe("LoadHeapFromAppBlock", () => {
        test("handles null arguments", () => {
            const block = getBlock("loadHeapFromApp");
            block.flow([null, "localhost"], logo, 0, 1);

            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 1);
        });

        test("loads heap from successful HTTP request", async () => {
            global.fetch = jest.fn().mockResolvedValue({
                ok: true,
                text: jest.fn().mockResolvedValue('["item1", "item2"]')
            });

            const block = getBlock("loadHeapFromApp");
            block.flow(["testHeap", "http://test.com"], logo, 0, 1);

            // Wait for the async fetch to complete
            await new Promise(resolve => setTimeout(resolve, 0));

            expect(global.fetch).toHaveBeenCalledWith("http://test.com");
            expect(logo.turtleHeaps.testHeap).toEqual(["item1", "item2"]);
        });

        describe("downloaded heap validation", () => {
            beforeEach(() => {
                global.ValueBlock = BaseBlock;
                setupHeapBlocks(activity);
            });

            describe.each([
                ["populated", [7]],
                ["empty", []],
                ["missing", undefined]
            ])("with a %s heap", (description, contents) => {
                test.each(["null", "{}", "17", '"text"', "true"])(
                    "rejects %s and leaves the heap usable",
                    async responseText => {
                        const previousHeap = contents === undefined ? undefined : [...contents];
                        if (previousHeap !== undefined) {
                            logo.turtleHeaps[0] = previousHeap;
                        }
                        logo.turtleHeaps.otherHeap = [42];
                        global.fetch = jest.fn().mockResolvedValue({
                            ok: true,
                            text: jest.fn().mockResolvedValue(responseText)
                        });

                        getBlock("loadHeapFromApp").flow(["0", "http://test.com"], logo, 0, 1);
                        await new Promise(resolve => setTimeout(resolve, 0));

                        expect(activity.errorMsg).toHaveBeenCalledTimes(1);
                        expect(activity.errorMsg).toHaveBeenCalledWith(
                            expect.stringContaining("Error parsing JSON data:"),
                            1
                        );
                        expect(logo.turtleHeaps[0]).toEqual(contents || []);
                        if (previousHeap !== undefined) {
                            expect(logo.turtleHeaps[0]).toBe(previousHeap);
                        }
                        expect(logo.turtleHeaps.otherHeap).toEqual([42]);

                        expect(() => getBlock("push").flow([9], logo, 0, 2)).not.toThrow();
                        expect(logo.turtleHeaps[0]).toEqual([...(contents || []), 9]);
                    }
                );
            });

            test.each(["[]", "[1,2]"])("accepts %s and supports Push", async responseText => {
                logo.turtleHeaps[0] = [7];
                global.fetch = jest.fn().mockResolvedValue({
                    ok: true,
                    text: jest.fn().mockResolvedValue(responseText)
                });

                getBlock("loadHeapFromApp").flow(["0", "http://test.com"], logo, 0, 1);
                await new Promise(resolve => setTimeout(resolve, 0));

                expect(activity.errorMsg).not.toHaveBeenCalled();
                expect(logo.turtleHeaps[0]).toEqual(JSON.parse(responseText));
                getBlock("push").flow([3], logo, 0, 2);
                expect(logo.turtleHeaps[0]).toEqual([...JSON.parse(responseText), 3]);
            });
        });

        test("handles 404 error", async () => {
            global.fetch = jest.fn().mockResolvedValue({
                ok: false,
                status: 404
            });

            const block = getBlock("loadHeapFromApp");
            block.flow(["testHeap", "http://test.com"], logo, 0, 1);

            // Wait for the async fetch to complete
            await new Promise(resolve => setTimeout(resolve, 0));

            expect(activity.errorMsg).toHaveBeenCalledWith("404: Page not found", 1);
            expect(logo.turtleHeaps.testHeap).toEqual([]);
        });

        test("handles JSON parse error", async () => {
            global.fetch = jest.fn().mockResolvedValue({
                ok: true,
                text: jest.fn().mockResolvedValue("invalid json")
            });

            const block = getBlock("loadHeapFromApp");
            block.flow(["testHeap", "http://test.com"], logo, 0, 1);

            // Wait for the async fetch to complete
            await new Promise(resolve => setTimeout(resolve, 0));

            expect(activity.errorMsg).toHaveBeenCalled();
        });

        test.each([
            ["HTTP error", () => ({ ok: false, status: 404 })],
            ["invalid JSON", () => ({ ok: true, text: async () => "[" })],
            ["network error", () => Promise.reject(new Error("Network error"))]
        ])("keeps a newer load after a late %s", async (_, fail) => {
            const block = getBlock("loadHeapFromApp");
            const args = ["melody", "http://test.com"];
            logo.turtleHeaps.melody = ["C4"];
            let finishFirst;
            const first = new Promise(resolve => {
                finishFirst = resolve;
            });
            global.fetch = jest
                .fn()
                .mockReturnValueOnce(first)
                .mockResolvedValueOnce({
                    ok: true,
                    text: async () => '["G4"]'
                });

            block.flow(args, logo, 0, 1);
            block.flow(args, logo, 0, 2);
            await new Promise(resolve => setTimeout(resolve, 0));
            expect(logo.turtleHeaps.melody).toEqual(["G4"]);

            finishFirst(fail());
            await new Promise(resolve => setTimeout(resolve, 0));
            expect(logo.turtleHeaps.melody).toEqual(["G4"]);
        });

        test("handles network error", async () => {
            global.fetch = jest.fn().mockRejectedValue(new Error("Network error"));

            const block = getBlock("loadHeapFromApp");
            block.flow(["testHeap", "http://test.com"], logo, 0, 1);

            // Wait for the async fetch to complete
            await new Promise(resolve => setTimeout(resolve, 0));

            // Should not throw, error is handled gracefully
            expect(global.fetch).toHaveBeenCalled();
        });

        test.each(["__proto__", "constructor", "prototype", ["__proto__"]])(
            "rejects unsafe heap name %s when loading from app",
            heapName => {
                const block = getBlock("loadHeapFromApp");
                const initialProto = Object.getPrototypeOf(logo.turtleHeaps);

                block.flow([heapName, "http://test.com"], logo, 0, 1);

                expect(activity.errorMsg).toHaveBeenCalledWith("The heap name is reserved.", 1);
                expect(Object.hasOwn(logo.turtleHeaps, String(heapName))).toBe(false);
                expect(Object.getPrototypeOf(logo.turtleHeaps)).toBe(initialProto);
            }
        );

        test("rejects unsafe URL", () => {
            global.fetch = jest.fn();

            const block = getBlock("loadHeapFromApp");
            block.flow(["testHeap", "javascript:alert(1)"], logo, 0, 1);

            expect(activity.errorMsg).toHaveBeenCalledWith("Invalid URL", 1);
            expect(global.fetch).not.toHaveBeenCalled();
        });
    });

    describe("heap to and from App", () => {
        test("saves the values held in the turtle's heap", () => {
            const mockHttp = { open: jest.fn(), send: jest.fn(), setRequestHeader: jest.fn() };
            global.XMLHttpRequest.mockImplementation(() => mockHttp);
            logo.turtleHeaps[0] = [1, 2, 3];

            getBlock("saveHeapToApp").flow(["appName", "http://test.com"], logo, 0, 1);

            expect(mockHttp.send).toHaveBeenCalledWith("[1,2,3]");
        });

        test("loads into the turtle's heap", async () => {
            global.fetch = jest.fn(() =>
                Promise.resolve({ ok: true, text: () => Promise.resolve("[4,5]") })
            );

            getBlock("loadHeapFromApp").flow(["appName", "http://test.com"], logo, 0, 1);
            await new Promise(resolve => setTimeout(resolve, 0));

            expect(logo.turtleHeaps[0]).toEqual([4, 5]);
        });

        test.each([
            ["populated", [1, 2], "[1,2]"],
            ["empty", [], "[]"]
        ])("prefers a %s turtle heap over the named heap", (description, heap, sent) => {
            const mockHttp = { open: jest.fn(), send: jest.fn(), setRequestHeader: jest.fn() };
            global.XMLHttpRequest.mockImplementation(() => mockHttp);
            logo.turtleHeaps[0] = heap;
            logo.turtleHeaps.appName = [4, 5];

            getBlock("saveHeapToApp").flow(["appName", "http://test.com"], logo, 0, 1);

            expect(mockHttp.send).toHaveBeenCalledWith(sent);
        });

        test("keeps the turtle heap separate from another turtle's heap", async () => {
            global.fetch = jest.fn(() =>
                Promise.resolve({ ok: true, text: () => Promise.resolve("[4,5]") })
            );

            getBlock("loadHeapFromApp").flow(["1", "http://test.com"], logo, 0, 1);
            await new Promise(resolve => setTimeout(resolve, 0));
            logo.turtleHeaps[0].push(6);

            expect(logo.turtleHeaps[0]).toEqual([4, 5, 6]);
            expect(logo.turtleHeaps[1]).toEqual([4, 5]);
        });

        test.each([
            ["a response", () => Promise.resolve({ ok: true, text: () => "[4,5]" })],
            ["a failure", () => Promise.reject(new Error("offline"))]
        ])("ignores %s from an earlier run", async (description, request) => {
            global.fetch = jest.fn(request);
            logo.runGeneration = 1;
            logo.turtleHeaps[0] = [7];

            getBlock("loadHeapFromApp").flow(["appName", "http://test.com"], logo, 0, 1);
            logo.runGeneration = 2;
            await new Promise(resolve => setTimeout(resolve, 0));

            expect(logo.turtleHeaps[0]).toEqual([7]);
            expect(logo.turtleHeaps).not.toHaveProperty("appName");
        });
    });

    describe("SaveHeapToAppBlock", () => {
        test("handles null arguments", () => {
            const block = getBlock("saveHeapToApp");
            block.flow([null, "localhost"], logo, 0, 1);

            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 1);
        });

        test("saves heap to URL", () => {
            const mockHttp = {
                open: jest.fn(),
                send: jest.fn(),
                setRequestHeader: jest.fn()
            };
            global.XMLHttpRequest.mockImplementation(() => mockHttp);

            logo.turtleHeaps.testHeap = ["data1", "data2"];
            const block = getBlock("saveHeapToApp");
            block.flow(["testHeap", "http://test.com"], logo, 0, 1);

            expect(mockHttp.open).toHaveBeenCalledWith("POST", "http://test.com", true);
            expect(mockHttp.setRequestHeader).toHaveBeenCalledWith(
                "Content-Type",
                "application/json;charset=UTF-8"
            );
            expect(mockHttp.send).toHaveBeenCalledWith('["data1","data2"]');
        });

        test("handles missing heap", () => {
            const block = getBlock("saveHeapToApp");
            block.flow(["nonexistent", "http://test.com"], logo, 0, 1);

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Cannot find a valid heap for nonexistent",
                1
            );
        });

        test.each(["__proto__", "constructor", "prototype", ["__proto__"]])(
            "rejects unsafe heap name %s when saving to app",
            heapName => {
                const block = getBlock("saveHeapToApp");

                block.flow([heapName, "http://test.com"], logo, 0, 1);

                expect(activity.errorMsg).toHaveBeenCalledWith("The heap name is reserved.", 1);
            }
        );

        test("does not treat inherited Object prototype properties as valid heaps", () => {
            const block = getBlock("saveHeapToApp");

            block.flow(["toString", "http://test.com"], logo, 0, 1);

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Cannot find a valid heap for toString",
                1
            );
        });

        test("rejects unsafe URL", () => {
            const block = getBlock("saveHeapToApp");
            logo.turtleHeaps.testHeap = [1, 2, 3];
            global.XMLHttpRequest.mockClear();

            block.flow(["testHeap", "javascript:alert(1)"], logo, 0, 1);

            expect(activity.errorMsg).toHaveBeenCalledWith("Invalid URL", 1);
            expect(global.XMLHttpRequest).not.toHaveBeenCalled();
        });
    });

    describe("LoadHeapBlock", () => {
        test("loads heap from file", () => {
            const blk = 10;
            activity.blocks.blockList[blk] = {
                connections: [null, 20]
            };
            activity.blocks.blockList[20] = {
                name: "loadFile",
                value: ["filename", '["heap1", "heap2"]']
            };

            const block = getBlock("loadHeap");
            block.flow([[null, null]], logo, 0, blk);

            expect(logo.turtleHeaps[0]).toEqual(["heap1", "heap2"]);
        });

        test("handles invalid JSON in file", () => {
            const blk = 10;
            activity.blocks.blockList[blk] = {
                connections: [null, 20]
            };
            activity.blocks.blockList[20] = {
                name: "loadFile",
                value: ["filename", "not valid json"]
            };

            const block = getBlock("loadHeap");
            block.flow([[null, null]], logo, 0, blk);

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "The file you selected does not contain a valid heap.",
                blk
            );
        });

        test("handles non-array heap data", () => {
            const blk = 10;
            activity.blocks.blockList[blk] = {
                connections: [null, 20]
            };
            activity.blocks.blockList[20] = {
                name: "loadFile",
                value: ["filename", '{"not": "array"}']
            };

            const block = getBlock("loadHeap");
            block.flow([[null, null]], logo, 0, blk);

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "The file you selected does not contain a valid heap.",
                blk
            );
        });

        test("requires loadFile block", () => {
            const blk = 10;
            activity.blocks.blockList[blk] = {
                connections: [null, 20]
            };
            activity.blocks.blockList[20] = {
                name: "otherBlock"
            };

            const block = getBlock("loadHeap");
            block.flow([[null, null]], logo, 0, blk);

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "The loadHeap block needs a loadFile block.",
                blk
            );
        });
    });

    describe("SetHeapBlock", () => {
        test("sets heap from JSON", () => {
            const blk = 10;
            activity.blocks.blockList[blk] = {
                connections: [null, 20]
            };
            activity.blocks.blockList[20] = {
                value: '["item1", "item2"]'
            };

            const block = getBlock("setHeap");
            block.flow([null], logo, 0, blk);

            expect(logo.turtleHeaps[0]).toEqual(["item1", "item2"]);
        });

        test("handles invalid JSON", () => {
            const blk = 10;
            activity.blocks.blockList[blk] = {
                connections: [null, 20]
            };
            activity.blocks.blockList[20] = {
                value: "invalid"
            };

            const block = getBlock("setHeap");
            block.flow([null], logo, 0, blk);

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "The block you selected does not contain a valid heap.",
                blk
            );
        });

        test("requires connection", () => {
            const blk = 10;
            activity.blocks.blockList[blk] = {
                connections: [null, null]
            };

            const block = getBlock("setHeap");
            block.flow([null], logo, 0, blk);

            expect(activity.errorMsg).toHaveBeenCalledWith("The Set heap block needs a heap.", blk);
        });
    });

    describe("SaveHeapBlock", () => {
        test.each(["C#4", "%41", "100%", "♯ café 日本語"])(
            "preserves %s in the downloaded heap",
            value => {
                logo.turtleHeaps[0] = [value];
                getBlock("saveHeap").flow(["heap.json"], logo, 0);
                const url = new URL(activity.save.download.mock.calls[0][1]);
                expect(url.hash).toBe("");
                expect(
                    JSON.parse(decodeURIComponent(url.pathname.split(",").slice(1).join(",")))
                ).toEqual([value]);
            }
        );

        test("saves heap to file", () => {
            logo.turtleHeaps[0] = ["data1", "data2"];

            const block = getBlock("saveHeap");
            block.flow(["test.json"], logo, 0);

            expect(activity.save.download).toHaveBeenCalledWith(
                "json",
                "data:application/json;charset=utf-8," + encodeURIComponent('["data1","data2"]'),
                "test.json"
            );
        });

        test("handles null filename", () => {
            logo.turtleHeaps[0] = ["data"];

            const block = getBlock("saveHeap");
            block.flow([null], logo, 0);

            expect(activity.save.download).not.toHaveBeenCalled();
        });

        test("handles missing heap", () => {
            const block = getBlock("saveHeap");
            block.flow(["test.json"], logo, 0);

            expect(activity.save.download).not.toHaveBeenCalled();
        });
    });

    describe("LoadDictBlock", () => {
        test("loads dictionary from file", () => {
            const blk = 10;
            const turtle = 0;
            logo.turtleDicts[turtle] = {};
            global.getTargetTurtle.mockReturnValue(null);

            activity.blocks.blockList[blk] = {
                connections: [null, null, 20]
            };
            activity.blocks.blockList[20] = {
                name: "loadFile",
                value: ["filename", '{"key1": "value1"}']
            };

            const block = getBlock("loadDict");
            block.flow(["MyDict", [null, null]], logo, turtle, blk);

            expect(logo.turtleDicts[turtle]).toHaveProperty("MyDict");
            expect(logo.turtleDicts[turtle]["MyDict"]).toEqual({ key1: "value1" });
        });

        test.each(["__proto__", "constructor", "prototype"])(
            "rejects unsafe dictionary name %s when loading from file",
            dictionaryName => {
                const blk = 10;
                const turtle = 0;
                logo.turtleDicts[turtle] = {};
                const registryPrototype = Object.getPrototypeOf(logo.turtleDicts[turtle]);
                global.getTargetTurtle.mockReturnValue(null);

                activity.blocks.blockList[blk] = {
                    connections: [null, null, 20]
                };
                activity.blocks.blockList[20] = {
                    name: "loadFile",
                    value: ["filename", '{"key1": "value1"}']
                };

                getBlock("loadDict").flow([dictionaryName, [null, null]], logo, turtle, blk);

                expect(activity.errorMsg).toHaveBeenCalledWith(
                    "The dictionary name is reserved.",
                    blk
                );
                expect(Object.hasOwn(logo.turtleDicts[turtle], dictionaryName)).toBe(false);
                expect(Object.getPrototypeOf(logo.turtleDicts[turtle])).toBe(registryPrototype);
            }
        );

        test("loads dictionary onto target turtle", () => {
            const blk = 10;
            const turtle = 0;
            const targetTurtleIndex = 5;
            logo.turtleDicts[turtle] = {};
            global.getTargetTurtle.mockReturnValue(targetTurtleIndex);

            activity.blocks.blockList[blk] = {
                connections: [null, null, 20]
            };
            activity.blocks.blockList[20] = {
                name: "loadFile",
                value: ["filename", '{"color": "red", "custom": "value"}']
            };

            const block = getBlock("loadDict");
            block.flow(["turtle5", [null, null]], logo, turtle, blk);

            expect(global.Turtle.DictActions.SetDictValue).toHaveBeenCalledWith(
                targetTurtleIndex,
                turtle,
                "color",
                "red"
            );
            expect(global.Turtle.DictActions.SetDictValue).toHaveBeenCalledWith(
                targetTurtleIndex,
                turtle,
                "custom",
                "value"
            );
            expect(logo.turtleDicts[turtle][targetTurtleIndex]).toEqual({ custom: "value" });
        });

        test("ignores unsafe keys when copying dictionary file to target turtle", () => {
            const blk = 10;
            const turtle = 0;
            const targetTurtleIndex = 5;
            logo.turtleDicts[turtle] = {};
            global.getTargetTurtle.mockReturnValue(targetTurtleIndex);

            activity.blocks.blockList[blk] = {
                connections: [null, null, 20]
            };
            activity.blocks.blockList[20] = {
                name: "loadFile",
                value: ["filename", '{"custom": "value", "__proto__": {"polluted": true}}']
            };

            const block = getBlock("loadDict");
            block.flow(["target", [null, null]], logo, turtle, blk);

            expect(logo.turtleDicts[turtle][targetTurtleIndex]).toEqual({ custom: "value" });
            expect(Object.getPrototypeOf(logo.turtleDicts[turtle][targetTurtleIndex])).toBe(
                Object.prototype
            );
            expect({}.polluted).toBeUndefined();
        });

        test("treats English and translated status keys the same in another language", () => {
            const blk = 10;
            const turtle = 0;
            const targetTurtleIndex = 5;
            logo.turtleDicts[turtle] = {};
            global.getTargetTurtle.mockReturnValue(targetTurtleIndex);

            activity.blocks.blockList[blk] = {
                connections: [null, null, 20]
            };
            activity.blocks.blockList[20] = {
                name: "loadFile",
                value: ["filename", '{"pen size": 3, "tamaño de la pluma": 4, "custom": 1}']
            };

            const english = global._;
            global._ = s => (s === "pen size" ? "tamaño de la pluma" : s);
            try {
                getBlock("loadDict").flow(["turtle5", [null, null]], logo, turtle, blk);
            } finally {
                global._ = english;
            }

            expect(logo.turtleDicts[turtle][targetTurtleIndex]).toEqual({ custom: 1 });
        });

        test("rejects non-object JSON array when loading from file", () => {
            const blk = 10;
            const turtle = 0;
            logo.turtleDicts[turtle] = {};

            activity.blocks.blockList[blk] = {
                connections: [null, null, 20]
            };
            activity.blocks.blockList[20] = {
                name: "loadFile",
                value: ["filename", '["not", "a", "dictionary"]']
            };

            const block = getBlock("loadDict");
            block.flow(["MyDict", [null, null]], logo, turtle, blk);

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "The file you selected does not contain a valid dictionary.",
                blk
            );
        });

        test("handles null arguments", () => {
            const block = getBlock("loadDict");
            block.flow([null, null], logo, 0, 10);

            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
        });

        test("requires loadFile block", () => {
            const blk = 10;
            activity.blocks.blockList[blk] = {
                connections: [null, null, 20]
            };
            activity.blocks.blockList[20] = {
                name: "otherBlock"
            };

            const block = getBlock("loadDict");
            block.flow(["MyDict", [null, null]], logo, 0, blk);

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "The load dictionary block needs a load file block.",
                blk
            );
        });

        test("handles invalid JSON", () => {
            const blk = 10;
            const turtle = 0;
            logo.turtleDicts[turtle] = {};

            activity.blocks.blockList[blk] = {
                connections: [null, null, 20]
            };
            activity.blocks.blockList[20] = {
                name: "loadFile",
                value: ["filename", "invalid json"]
            };

            const block = getBlock("loadDict");
            block.flow(["MyDict", [null, null]], logo, turtle, blk);

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "The file you selected does not contain a valid dictionary.",
                blk
            );
        });
    });

    describe("SetDictBlock", () => {
        test("sets dictionary from JSON", () => {
            const blk = 10;
            const turtle = 0;
            logo.turtleDicts[turtle] = {};
            global.getTargetTurtle.mockReturnValue(null);

            activity.blocks.blockList[blk] = {
                connections: [null, null, 20]
            };
            activity.blocks.blockList[20] = {
                value: '{"key1": "value1"}'
            };

            const block = getBlock("setDictionary");
            block.flow(["MyDict", {}], logo, turtle, blk);

            expect(logo.turtleDicts[turtle]).toHaveProperty("MyDict");
            expect(logo.turtleDicts[turtle]["MyDict"]).toEqual({ key1: "value1" });
        });

        test.each(["__proto__", "constructor", "prototype"])(
            "rejects unsafe dictionary name %s when setting from JSON",
            dictionaryName => {
                const blk = 10;
                const turtle = 0;
                logo.turtleDicts[turtle] = {};
                const registryPrototype = Object.getPrototypeOf(logo.turtleDicts[turtle]);
                global.getTargetTurtle.mockReturnValue(null);

                activity.blocks.blockList[blk] = {
                    connections: [null, null, 20]
                };
                activity.blocks.blockList[20] = {
                    value: '{"key1": "value1"}'
                };

                getBlock("setDictionary").flow([dictionaryName, {}], logo, turtle, blk);

                expect(activity.errorMsg).toHaveBeenCalledWith(
                    "The dictionary name is reserved.",
                    blk
                );
                expect(Object.hasOwn(logo.turtleDicts[turtle], dictionaryName)).toBe(false);
                expect(Object.getPrototypeOf(logo.turtleDicts[turtle])).toBe(registryPrototype);
            }
        );

        test("sets dictionary onto target turtle", () => {
            const blk = 10;
            const turtle = 0;
            const targetTurtleIndex = 3;
            logo.turtleDicts[turtle] = {};
            global.getTargetTurtle.mockReturnValue(targetTurtleIndex);

            activity.blocks.blockList[blk] = {
                connections: [null, null, 20]
            };
            activity.blocks.blockList[20] = {
                value: '{"shade": 50, "custom": "value"}'
            };

            const block = getBlock("setDictionary");
            block.flow(["turtle3", {}], logo, turtle, blk);

            expect(global.Turtle.DictActions.SetDictValue).toHaveBeenCalledWith(
                targetTurtleIndex,
                turtle,
                "shade",
                50
            );
            expect(global.Turtle.DictActions.SetDictValue).toHaveBeenCalledWith(
                targetTurtleIndex,
                turtle,
                "custom",
                "value"
            );
            expect(logo.turtleDicts[turtle][targetTurtleIndex]).toEqual({ custom: "value" });
        });

        test("ignores unsafe keys when setting dictionary from string on target turtle", () => {
            const blk = 10;
            const turtle = 0;
            const targetTurtleIndex = 5;
            logo.turtleDicts[turtle] = {};
            global.getTargetTurtle.mockReturnValue(targetTurtleIndex);

            activity.blocks.blockList[blk] = {
                connections: [null, null, 20]
            };
            activity.blocks.blockList[20] = {
                value: '{"custom": "value", "__proto__": {"polluted": true}}'
            };

            const block = getBlock("setDictionary");
            block.flow(["target", {}], logo, turtle, blk);

            expect(logo.turtleDicts[turtle][targetTurtleIndex]).toEqual({ custom: "value" });
            expect(Object.getPrototypeOf(logo.turtleDicts[turtle][targetTurtleIndex])).toBe(
                Object.prototype
            );
            expect({}.polluted).toBeUndefined();
        });

        test("rejects non-object JSON array", () => {
            const blk = 10;
            const turtle = 0;
            logo.turtleDicts[turtle] = {};

            activity.blocks.blockList[blk] = {
                connections: [null, null, 20]
            };
            activity.blocks.blockList[20] = {
                value: '["not", "a", "dictionary"]'
            };

            const block = getBlock("setDictionary");
            block.flow(["MyDict", {}], logo, turtle, blk);

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "The block you selected does not contain a valid dictionary.",
                blk
            );
        });

        test("handles null arguments", () => {
            const block = getBlock("setDictionary");
            block.flow([null, null], logo, 0, 10);

            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
        });

        test("handles invalid JSON", () => {
            const blk = 10;
            const turtle = 0;
            logo.turtleDicts[turtle] = {};

            activity.blocks.blockList[blk] = {
                connections: [null, null, 20]
            };
            activity.blocks.blockList[20] = {
                value: "invalid"
            };

            const block = getBlock("setDictionary");
            block.flow(["MyDict", {}], logo, turtle, blk);

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "The block you selected does not contain a valid dictionary.",
                blk
            );
        });
    });

    describe("SaveDictBlock", () => {
        test.each([null, 5])("preserves special characters for dictionary target %p", target => {
            const data = { "C#4": "%41, 100% café 日本語" };
            logo.turtleDicts[0] = { MyDict: data };
            global.getTargetTurtle.mockReturnValue(target);
            global.Turtle.DictActions.SerializeDict.mockReturnValue(JSON.stringify(data));
            getBlock("saveDict").flow(["MyDict", "dict.json"], logo, 0, 10);
            const url = new URL(activity.save.download.mock.calls[0][1]);
            expect(url.hash).toBe("");
            expect(
                JSON.parse(decodeURIComponent(url.pathname.split(",").slice(1).join(",")))
            ).toEqual(data);
        });

        test("saves dictionary to file", () => {
            const turtle = 0;
            logo.turtleDicts[turtle] = {
                MyDict: { key: "value" }
            };
            global.getTargetTurtle.mockReturnValue(null);

            const block = getBlock("saveDict");
            block.flow(["MyDict", "dict.json"], logo, turtle, 10);

            expect(activity.save.download).toHaveBeenCalledWith(
                "json",
                "data:application/json;charset=utf-8," + encodeURIComponent('{"key":"value"}'),
                "dict.json"
            );
        });

        test("falls back to empty dictionary if named dictionary is not set", () => {
            const turtle = 0;
            logo.turtleDicts[turtle] = {};
            global.getTargetTurtle.mockReturnValue(null);

            const block = getBlock("saveDict");
            block.flow(["NonExistentDict", "dict.json"], logo, turtle, 10);

            expect(activity.save.download).toHaveBeenCalledWith(
                "json",
                "data:application/json;charset=utf-8," + encodeURIComponent("{}"),
                "dict.json"
            );
        });

        test("falls back to empty dictionary if dictionary name is an inherited property", () => {
            const turtle = 0;
            logo.turtleDicts[turtle] = {};
            global.getTargetTurtle.mockReturnValue(null);

            const block = getBlock("saveDict");
            block.flow(["constructor", "dict.json"], logo, turtle, 10);

            expect(activity.save.download).toHaveBeenCalledWith(
                "json",
                "data:application/json;charset=utf-8," + encodeURIComponent("{}"),
                "dict.json"
            );
        });

        test("handles null arguments", () => {
            const block = getBlock("saveDict");
            block.flow([null, null], logo, 0, 10);

            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
        });

        test("saves turtle dictionary", () => {
            const turtle = 0;
            logo.turtleDicts[turtle] = {};
            global.getTargetTurtle.mockReturnValue(5);
            global.Turtle.DictActions.SerializeDict.mockReturnValue('{"turtle":"dict"}');

            const block = getBlock("saveDict");
            block.flow(["TurtleDict", "dict.json"], logo, turtle, 10);

            expect(activity.save.download).toHaveBeenCalledWith(
                "json",
                "data:application/json;charset=utf-8," + encodeURIComponent('{"turtle":"dict"}'),
                "dict.json"
            );
        });
    });

    describe("OpenPaletteBlock", () => {
        test("opens specified palette", () => {
            activity.blocks.palettes.dict = {
                rhythm: {
                    name: "rhythm",
                    show: jest.fn()
                }
            };

            const block = getBlock("openpalette");
            block.flow(["rhythm"], logo, 0, 10);

            expect(activity.blocks.palettes.hide).toHaveBeenCalled();
            expect(activity.blocks.palettes.dict.rhythm.show).toHaveBeenCalled();
            expect(activity.blocks.palettes.show).toHaveBeenCalled();
        });

        test("opens specified palette case-insensitively and with trimmed whitespace", () => {
            activity.blocks.palettes.dict = {
                rhythm: {
                    name: "rhythm",
                    show: jest.fn()
                }
            };

            const block = getBlock("openpalette");
            block.flow(["  RHYTHM  "], logo, 0, 10);

            expect(activity.blocks.palettes.hide).toHaveBeenCalled();
            expect(activity.blocks.palettes.dict.rhythm.show).toHaveBeenCalled();
            expect(activity.blocks.palettes.show).toHaveBeenCalled();
        });

        test("opens palette when localized name is capitalized (e.g. German 'Rhythmus')", () => {
            activity.blocks.palettes.dict = {
                rhythm: {
                    name: "rhythm",
                    show: jest.fn()
                }
            };

            const originalTranslate = global._;
            global._ = s => (s === "rhythm" ? "Rhythmus" : s);
            try {
                const block = getBlock("openpalette");
                block.flow(["Rhythmus"], logo, 0, 10);

                expect(activity.blocks.palettes.hide).toHaveBeenCalled();
                expect(activity.blocks.palettes.dict.rhythm.show).toHaveBeenCalled();
                expect(activity.blocks.palettes.show).toHaveBeenCalled();
            } finally {
                global._ = originalTranslate;
            }
        });

        test("opens palette when user passes lowercase input for capitalized localized name", () => {
            activity.blocks.palettes.dict = {
                rhythm: {
                    name: "rhythm",
                    show: jest.fn()
                }
            };

            const originalTranslate = global._;
            global._ = s => (s === "rhythm" ? "Rhythmus" : s);
            try {
                const block = getBlock("openpalette");
                block.flow(["rhythmus"], logo, 0, 10);

                expect(activity.blocks.palettes.hide).toHaveBeenCalled();
                expect(activity.blocks.palettes.dict.rhythm.show).toHaveBeenCalled();
                expect(activity.blocks.palettes.show).toHaveBeenCalled();
            } finally {
                global._ = originalTranslate;
            }
        });

        test("opens palette when non-English locale is active but canonical English name is passed", () => {
            activity.blocks.palettes.dict = {
                rhythm: {
                    name: "rhythm",
                    show: jest.fn()
                }
            };

            const originalTranslate = global._;
            global._ = s => (s === "rhythm" ? "Rhythmus" : s);
            try {
                const block = getBlock("openpalette");
                block.flow(["rhythm"], logo, 0, 10);

                expect(activity.blocks.palettes.hide).toHaveBeenCalled();
                expect(activity.blocks.palettes.dict.rhythm.show).toHaveBeenCalled();
                expect(activity.blocks.palettes.show).toHaveBeenCalled();
            } finally {
                global._ = originalTranslate;
            }
        });

        test("opens palette with locale-aware matching (e.g. Turkish dotted I 'RİTİM')", () => {
            activity.blocks.palettes.dict = {
                rhythm: {
                    name: "rhythm",
                    show: jest.fn()
                }
            };

            const originalTranslate = global._;
            const originalI18next = global.i18next;
            global._ = s => (s === "rhythm" ? "ritim" : s);
            global.i18next = { language: "tr_TR" };
            try {
                const block = getBlock("openpalette");
                block.flow(["RİTİM"], logo, 0, 10);

                expect(activity.blocks.palettes.hide).toHaveBeenCalled();
                expect(activity.blocks.palettes.dict.rhythm.show).toHaveBeenCalled();
                expect(activity.blocks.palettes.show).toHaveBeenCalled();
            } finally {
                global._ = originalTranslate;
                global.i18next = originalI18next;
            }
        });

        test("handles missing arguments (empty array)", () => {
            const block = getBlock("openpalette");
            block.flow([], logo, 0, 10);

            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);
        });

        test("handles missing arguments (null or undefined input) without throwing", () => {
            const block = getBlock("openpalette");
            expect(() => block.flow([null], logo, 0, 10)).not.toThrow();
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 10);

            activity.errorMsg.mockClear();
            expect(() => block.flow([undefined], logo, 0, 11)).not.toThrow();
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 11);

            activity.errorMsg.mockClear();
            expect(() => block.flow(null, logo, 0, 12)).not.toThrow();
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 12);
        });

        test("handles non-string number input without throwing", () => {
            activity.blocks.palettes.dict = {
                rhythm: {
                    name: "rhythm",
                    show: jest.fn()
                }
            };

            const block = getBlock("openpalette");
            expect(() => block.flow([5], logo, 0, 10)).not.toThrow();
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(activity.blocks.palettes.dict.rhythm.show).not.toHaveBeenCalled();
        });

        test("handles other non-string inputs (boolean, object) without throwing", () => {
            activity.blocks.palettes.dict = {
                rhythm: {
                    name: "rhythm",
                    show: jest.fn()
                }
            };

            const block = getBlock("openpalette");
            expect(() => block.flow([true], logo, 0, 10)).not.toThrow();
            expect(() => block.flow([{}], logo, 0, 10)).not.toThrow();
            expect(activity.blocks.palettes.dict.rhythm.show).not.toHaveBeenCalled();
        });

        test("handles non-string object that throws on string conversion without throwing", () => {
            activity.blocks.palettes.dict = {
                rhythm: {
                    name: "rhythm",
                    show: jest.fn()
                }
            };

            const block = getBlock("openpalette");
            const invalidObj = Object.create(null);
            invalidObj.toString = null;

            expect(() => block.flow([invalidObj], logo, 0, 10)).not.toThrow();
            expect(activity.blocks.palettes.dict.rhythm.show).not.toHaveBeenCalled();
        });

        test("safely ignores empty string and non-matching palette names", () => {
            activity.blocks.palettes.dict = {
                rhythm: {
                    name: "rhythm",
                    show: jest.fn()
                }
            };

            const block = getBlock("openpalette");
            block.flow([""], logo, 0, 10);
            block.flow(["nonexistent_palette"], logo, 0, 10);

            expect(activity.blocks.palettes.dict.rhythm.show).not.toHaveBeenCalled();
        });

        test("handles missing activity.blocks.palettes gracefully", () => {
            delete activity.blocks.palettes;
            const block = getBlock("openpalette");

            expect(() => block.flow(["rhythm"], logo, 0, 10)).not.toThrow();
        });
    });

    describe("DeleteBlock", () => {
        test("deletes a block and sends to trash", () => {
            const block = getBlock("deleteblock");
            // Mock blockList
            activity.blocks.blockList = [
                {
                    connections: [10],
                    trash: false
                }
            ];
            // Mock connected block
            activity.blocks.blockList[10] = {
                connections: [0] // connected back to 0
            };

            block.flow([0], logo, 0, 5);

            expect(activity.blocks.sendStackToTrash).toHaveBeenCalledWith(
                activity.blocks.blockList[0]
            );
            expect(activity.blocks.adjustDocks).toHaveBeenCalled();
        });

        test("handles invalid block number", () => {
            const block = getBlock("deleteblock");
            activity.blocks.blockList = []; // Empty
            block.flow([0], logo, 0, 5);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 5);
        });

        test("reports an error instead of throwing when the slot is empty", () => {
            const block = getBlock("deleteblock");
            activity.blocks.blockList = [{ connections: [null], trash: false }];
            expect(() => block.flow([null], logo, 0, 5)).not.toThrow();
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 5);
            expect(activity.blocks.sendStackToTrash).not.toHaveBeenCalled();
        });

        test("ignores if already in trash", () => {
            const block = getBlock("deleteblock");
            activity.blocks.blockList = [{ trash: true }];
            block.flow([0], logo, 0, 5);
            expect(activity.blocks.sendStackToTrash).not.toHaveBeenCalled();
        });
    });

    describe("MoveBlock", () => {
        test("moves block to new coordinates", () => {
            const block = getBlock("moveblock");
            activity.blocks.blockList = [{}];

            block.flow([0, 100, 200], logo, 0, 5);

            expect(activity.turtles.turtleX2screenX).toHaveBeenCalledWith(100);
            expect(activity.turtles.turtleY2screenY).toHaveBeenCalledWith(200);
            expect(activity.blocks.moveBlock).toHaveBeenCalledWith(0, 100, 200);
        });

        test("handles invalid args", () => {
            const block = getBlock("moveblock");
            block.flow([], logo, 0, 5);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 5);
        });

        test("reports an error instead of moving when the block slot is empty", () => {
            const block = getBlock("moveblock");
            activity.blocks.blockList = [{}];
            block.flow([null, null, null], logo, 0, 5);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 5);
            expect(activity.blocks.moveBlock).not.toHaveBeenCalled();
        });
    });

    describe("RunBlock", () => {
        test("runs block by ID", () => {
            const block = getBlock("runblock");
            activity.blocks.blockList = [{ name: "start", value: 0 }];

            block.flow([0], logo, 0, 5);

            expect(logo.initTurtle).toHaveBeenCalledWith(0);
            expect(logo.runFromBlock).toHaveBeenCalled();
        });

        test("resolves block name to ID", () => {
            const block = getBlock("runblock");
            activity.blocks.blockList = [
                {
                    name: "something",
                    protoblock: { staticLabels: ["myBlock"] }
                }
            ];

            const args = ["myBlock"];
            const flow = block.flow(args, logo, 0, 5);
            expect(args[0]).toBe(0);
            expect(flow).toEqual([0, 1]);
        });

        test("reports an error instead of throwing when the slot is empty", () => {
            const block = getBlock("runblock");
            activity.blocks.blockList = [{ name: "start", value: 0 }];
            expect(() => block.flow([null], logo, 0, 5)).not.toThrow();
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 5);
            expect(logo.runFromBlock).not.toHaveBeenCalled();
        });

        test.each([
            ["renamed", [0, 1]],
            ["action", undefined]
        ])("matches the actual name of an action block: %s", (targetName, expectedFlow) => {
            const block = getBlock("runblock");
            activity.blocks.blockList = [
                {
                    name: "action",
                    protoblock: { staticLabels: ["action"] },
                    connections: [null, 1, 2, 3]
                },
                { name: "text", value: "renamed", protoblock: { staticLabels: [] } },
                { name: "hidden", protoblock: { staticLabels: [] } },
                { name: "hidden", protoblock: { staticLabels: [] } }
            ];
            logo.actions = { renamed: 2 };

            const args = [targetName];
            const flow = block.flow(args, logo, 0, 5);

            if (expectedFlow === undefined) {
                expect(args[0]).toBe(-1);
                expect(flow).toBeUndefined();
                expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 5);
            } else {
                expect(args[0]).toBe(0);
                expect(flow).toEqual(expectedFlow);
            }
        });

        test("resolves an action name from its connected reporter", () => {
            const block = getBlock("runblock");
            activity.blocks.blockList = [
                {
                    name: "action",
                    connections: [null, 1, 2]
                },
                { name: "computedname", value: "changed after registration" },
                { name: "hidden", protoblock: { staticLabels: [] } }
            ];
            logo.actions = { "computed action": 2 };
            logo.parseArg = jest.fn(() => "side effect");

            const args = ["computed action"];
            const flow = block.flow(args, logo, 1, 5, "received");

            expect(logo.parseArg).not.toHaveBeenCalled();
            expect(args[0]).toBe(0);
            expect(flow).toEqual([0, 1]);
        });

        test("prefers a matching action over an earlier static label", () => {
            const block = getBlock("runblock");
            activity.blocks.blockList = [
                { name: "start", value: 0, protoblock: { staticLabels: ["start"] } },
                { name: "action", connections: [null, 2, 3] },
                { name: "text", value: "start" },
                { name: "hidden", protoblock: { staticLabels: [] } }
            ];
            logo.actions = { start: 3 };

            const args = ["start"];
            const flow = block.flow(args, logo, 0, 5);

            expect(args[0]).toBe(1);
            expect(flow).toEqual([1, 1]);
        });

        test("skips null and trashed blocks when resolving a name", () => {
            const block = getBlock("runblock");
            activity.blocks.blockList = [
                null,
                { name: "old", trash: true, protoblock: { staticLabels: ["target"] } },
                { name: "live", protoblock: { staticLabels: ["target"] } }
            ];

            const args = ["target"];
            const flow = block.flow(args, logo, 0, 5);

            expect(args[0]).toBe(2);
            expect(flow).toEqual([2, 1]);
        });
    });

    describe("DockBlock", () => {
        test("connects two blocks", () => {
            const block = getBlock("dockblock");
            activity.blocks.blockList = [
                { connections: [null, null] }, // block 0
                { connections: [null] }, // block 1
                { connections: [null] } // block 2
            ];

            // args: [target, connectionNum, blockToConnect]
            block.flow([0, 1, 2], logo, 0, 5);

            expect(activity.blocks.blockList[0].connections[1]).toBe(2);
            expect(activity.blocks.blockList[2].connections[0]).toBe(0);
            expect(activity.blocks.adjustDocks).toHaveBeenCalledWith(0, true);
        });

        test("handles connection to -1 (last)", () => {
            const block = getBlock("dockblock");
            activity.blocks.blockList = [
                { connections: [null, null, null] },
                {},
                { connections: [null] }
            ];

            block.flow([0, -1, 2], logo, 0, 5);
            expect(activity.blocks.blockList[0].connections[2]).toBe(2);
        });

        test("errors on invalid input", () => {
            const block = getBlock("dockblock");
            block.flow([], logo, 0, 5);
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 5);
        });

        test("reports an error instead of throwing when the target slot is empty", () => {
            const block = getBlock("dockblock");
            activity.blocks.blockList = [{ connections: [null, null] }, { connections: [null] }];
            expect(() => block.flow([null, 1, 1], logo, 0, 5)).not.toThrow();
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 5);
            expect(activity.blocks.adjustDocks).not.toHaveBeenCalled();
        });

        test("reports an error instead of throwing when the block to connect is empty", () => {
            const block = getBlock("dockblock");
            activity.blocks.blockList = [{ connections: [null, null] }, { connections: [null] }];
            expect(() => block.flow([0, 1, null], logo, 0, 5)).not.toThrow();
            expect(activity.errorMsg).toHaveBeenCalledWith(NOINPUTERRORMSG, 5);
            expect(activity.blocks.adjustDocks).not.toHaveBeenCalled();
        });

        test("disconnects existing non-hidden block and docks the new block", () => {
            const block = getBlock("dockblock");
            activity.blocks.blockList = [
                { name: "forward", connections: [null, 1, null] },
                { name: "number", connections: [0] },
                { name: "number", connections: [null] }
            ];

            block.flow([0, 1, 2], logo, 0, 5);

            expect(activity.blocks.blockList[1].connections[0]).toBeNull();
            expect(activity.blocks.blockList[0].connections[1]).toBe(2);
            expect(activity.blocks.blockList[2].connections[0]).toBe(0);
            expect(activity.blocks.adjustDocks).toHaveBeenCalledWith(0, true);
        });

        test("detaches an already-connected replacement block from its previous parent", () => {
            const block = getBlock("dockblock");
            activity.blocks.blockList = [
                { name: "forward", connections: [null, 1, null] },
                { name: "number", connections: [0] },
                { name: "number", connections: [3] },
                { name: "backward", connections: [null, 2, null] }
            ];

            block.flow([0, 1, 2], logo, 0, 5);

            expect(activity.blocks.blockList[1].connections[0]).toBeNull();
            expect(activity.blocks.blockList[3].connections[1]).toBeNull();
            expect(activity.blocks.blockList[0].connections[1]).toBe(2);
            expect(activity.blocks.blockList[2].connections[0]).toBe(0);
            expect(activity.blocks.adjustDocks).toHaveBeenCalledWith(3, true);
            expect(activity.blocks.adjustDocks).toHaveBeenCalledWith(0, true);
        });

        test("rejects docking an ancestor block that would introduce a cycle", () => {
            const block = getBlock("dockblock");
            activity.blocks.blockList = [
                { name: "forward", connections: [2, 1] },
                { name: "number", connections: [0] },
                { name: "forward", connections: [null, 0] }
            ];

            block.flow([0, 1, 2], logo, 0, 5);

            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Cannot connect a block to its own ancestor.",
                5
            );
            expect(activity.blocks.blockList[0].connections).toEqual([2, 1]);
            expect(activity.blocks.blockList[1].connections).toEqual([0]);
            expect(activity.blocks.blockList[2].connections).toEqual([null, 0]);
            expect(activity.blocks.adjustDocks).not.toHaveBeenCalled();
        });

        test("disconnects existing next block when docking onto a clamp's hidden outie block", () => {
            const block = getBlock("dockblock");
            activity.blocks.blockList = [
                { name: "note", connections: [null, null, 1] }, // block 0: note A
                { name: "hidden", connections: [0, 2] }, // block 1: hidden outie of note A
                { name: "note", connections: [1, null, null] }, // block 2: note B
                { name: "print", connections: [null, null] } // block 3: loose print block
            ];

            block.flow([0, -1, 3], logo, 0, 5);

            expect(activity.blocks.blockList[2].connections[0]).toBeNull();
            expect(activity.blocks.blockList[1].connections[1]).toBe(3);
            expect(activity.blocks.blockList[3].connections[0]).toBe(1);
            expect(activity.blocks.adjustDocks).toHaveBeenCalledWith(1, true);
        });

        test("resizes previous enclosing clamp and adjusts previous parent docks when detaching a block", () => {
            const block = getBlock("dockblock");
            activity.blocks.blockList = [
                { name: "right", connections: [null, null] },
                { name: "forward", connections: [2, null] },
                { name: "repeat", connections: [null, 1, null] }
            ];
            activity.blocks.clampBlocksToCheck = [];
            activity.blocks.adjustExpandableClampBlock = jest.fn();
            activity.blocks.findTopBlock = jest.fn(blk => blk);
            activity.blocks.insideExpandableBlock = jest.fn(blk =>
                blk === 1 && activity.blocks.blockList[1].connections[0] === 2 ? 2 : null
            );

            block.flow([0, 1, 1], logo, 0, 5);

            expect(activity.blocks.blockList[2].connections[1]).toBeNull();
            expect(activity.blocks.blockList[0].connections[1]).toBe(1);
            expect(activity.blocks.blockList[1].connections[0]).toBe(0);
            expect(activity.blocks.clampBlocksToCheck).toEqual([[2, 0]]);
            expect(activity.blocks.adjustExpandableClampBlock).toHaveBeenCalledTimes(1);
            expect(activity.blocks.adjustDocks).toHaveBeenCalledWith(2, true);
            expect(activity.blocks.adjustDocks).toHaveBeenCalledWith(0, true);
        });
    });

    describe("MakeBlock", () => {
        test("creates new note block", () => {
            const block = getBlock("makeblock");
            activity.blocks.blockList = [
                { connections: [null, 10], argClampSlots: [] },
                { connections: [null] },
                { connections: [null] }
            ];
            // Mock parsing
            logo.parseArg = jest
                .fn()
                .mockReturnValueOnce("note") // for name
                .mockReturnValue("sol"); // for args

            // Mock getProtoNameAndPalette for safety if traversed
            activity.blocks.palettes.getProtoNameAndPalette.mockReturnValue([null, null, null]);

            const result = block.arg(logo, 0, 0, null);

            expect(activity.blocks.loadNewBlocks).toHaveBeenCalled();
            expect(result).toBe(activity.blocks.blockList.length);
        });
    });

    describe("OpenProjectBlock", () => {
        let originalOpen;

        beforeAll(() => {
            originalOpen = window.open;
        });

        afterAll(() => {
            window.open = originalOpen;
        });

        beforeEach(() => {
            delete window.open;
            window.open = jest.fn(() => ({}));
        });

        test("opens URL on current host", () => {
            const block = getBlock("openProject");
            const url = `${window.location.origin}/index.html?id=123&run=true`;
            block.flow([url], logo, 0, 5);

            expect(window.open).toHaveBeenCalledWith(url, "_blank", "noopener,noreferrer");
        });

        test("opens valid https URL", () => {
            const block = getBlock("openProject");
            block.flow(["https://musicblocks.sugarlabs.org/index.html"], logo, 0, 5);

            expect(window.open).toHaveBeenCalledWith(
                "https://musicblocks.sugarlabs.org/index.html",
                "_blank",
                "noopener,noreferrer"
            );
        });

        test("blocks external http(s) URL on other hosts", () => {
            const block = getBlock("openProject");
            block.flow(["https://example.com"], logo, 0, 5);

            expect(window.open).not.toHaveBeenCalled();
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Only Music Blocks project links are allowed (same site, musicblocks.sugarlabs.org, musicblocks.net).",
                5
            );
        });

        test("blocks javascript: protocol (CVE-11 open redirect)", () => {
            const block = getBlock("openProject");
            block.flow(["javascript:alert(document.cookie)"], logo, 0, 5);

            expect(window.open).not.toHaveBeenCalled();
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Please enter a valid project URL (for example: /index.html?id=123&run=true).",
                5
            );
        });

        test("blocks data: URI scheme", () => {
            const block = getBlock("openProject");
            block.flow(["data:text/html,<script>alert(1)</script>"], logo, 0, 5);

            expect(window.open).not.toHaveBeenCalled();
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Please enter a valid project URL (for example: /index.html?id=123&run=true).",
                5
            );
        });

        test("blocks vbscript: protocol", () => {
            const block = getBlock("openProject");
            block.flow(["vbscript:MsgBox('xss')"], logo, 0, 5);

            expect(window.open).not.toHaveBeenCalled();
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Please enter a valid project URL (for example: /index.html?id=123&run=true).",
                5
            );
        });

        test("rejects bare domain without protocol", () => {
            const block = getBlock("openProject");
            block.flow(["evil.com"], logo, 0, 5);

            expect(window.open).not.toHaveBeenCalled();
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Please enter a valid project URL (for example: /index.html?id=123&run=true).",
                5
            );
        });

        test("rejects null input", () => {
            const block = getBlock("openProject");
            block.flow([null], logo, 0, 5);

            expect(window.open).not.toHaveBeenCalled();
            expect(activity.errorMsg).toHaveBeenCalledWith("NO_INPUT", 5);
        });

        test("handles popup blocker", () => {
            const block = getBlock("openProject");
            window.open = jest.fn(() => null);

            block.flow([`${window.location.origin}/index.html?id=123&run=true`], logo, 0, 5);

            expect(window.open).toHaveBeenCalled();
            expect(activity.errorMsg).toHaveBeenCalledWith(
                "Please allow popups for this site",
                3000
            );
        });
    });

    describe("Block Properties", () => {
        test("LoadHeapFromAppBlock has correct form", () => {
            const block = getBlock("loadHeapFromApp");
            expect(block.formDefn.args).toBe(2);
            expect(block.formDefn.argTypes).toEqual(["textin", "textin"]);
            expect(block.formDefn.defaults).toEqual(["appName", "localhost"]);
        });

        test("SaveHeapBlock has correct form", () => {
            const block = getBlock("saveHeap");
            expect(block.formDefn.args).toBe(1);
            expect(block.formDefn.argTypes).toEqual(["textin"]);
            expect(block.formDefn.defaults).toEqual(["heap.json"]);
        });

        test("LoadDictBlock has correct form with labels", () => {
            const block = getBlock("loadDict");
            expect(block.formDefn.args).toBe(2);
            expect(block.formDefn.argLabels).toEqual(["name", "file"]);
        });

        test("MakeBlock has correct form", () => {
            const block = getBlock("makeblock");
            expect(block.formDefn.outType).toBe("numberout");
        });
    });
    describe("MakeBlockBlock branch coverage", () => {
        const setupArg = (name, argValues = []) => {
            activity.blocks.blockList = [
                {
                    connections: [null, 10, ...argValues.map((_, i) => i + 10)],
                    argClampSlots: argValues.map((_, i) => i)
                }
            ];
            const allMocks = [...argValues, name];
            logo.parseArg = jest.fn();
            allMocks.forEach(v => logo.parseArg.mockReturnValueOnce(v));
        };

        test("creates 'start' block", () => {
            setupArg("start");
            getBlock("makeblock").arg(logo, 0, 0, null);
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalled();
        });

        test("creates 'silence' block", () => {
            setupArg("silence");
            getBlock("makeblock").arg(logo, 0, 0, null);
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalled();
        });

        test("creates 'note' block with 4 or more args using the first three", () => {
            setupArg("note", ["do", 5, 8, 16]);
            getBlock("makeblock").arg(logo, 0, 0, null);
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
            const created = activity.blocks.loadNewBlocks.mock.calls[0][0];
            expect(created[0][1]).toBe("newnote");
            expect(created[3][1]).toEqual(["number", { value: 8 }]);
            expect(created[6][1]).toEqual(["solfege", { value: "do" }]);
            expect(created[7][1]).toEqual(["number", { value: 5 }]);
        });

        test("creates 'tempo' block with 1 arg", () => {
            setupArg("tempo", [90]);
            getBlock("makeblock").arg(logo, 0, 0, null);
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalled();
        });

        test("creates 'tempo' block with 2 args", () => {
            setupArg("tempo", [90, 4]);
            getBlock("makeblock").arg(logo, 0, 0, null);
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalled();
        });

        test("creates 'tempo' block with 3 args", () => {
            setupArg("tempo", [90, 4, 8]);
            getBlock("makeblock").arg(logo, 0, 0, null);
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalled();
        });

        test("creates 'volume' block with 1 arg", () => {
            setupArg("volume", [50]);
            getBlock("makeblock").arg(logo, 0, 0, null);
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalled();
        });

        test("creates 'volume' block with 2 args", () => {
            setupArg("volume", ["piano", 50]);
            getBlock("makeblock").arg(logo, 0, 0, null);
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalled();
        });

        test("creates 'volume' block with 3 args", () => {
            setupArg("volume", ["piano", 75, "extra"]);
            getBlock("makeblock").arg(logo, 0, 0, null);
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalled();
        });

        test("creates 'instrument' block with default", () => {
            setupArg("instrument", []);
            getBlock("makeblock").arg(logo, 0, 0, null);
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalled();
        });

        test("creates 'instrument' block with specified instrument", () => {
            setupArg("instrument", ["guitar"]);
            getBlock("makeblock").arg(logo, 0, 0, null);
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalled();
        });

        test("returns 0 when block not found", () => {
            setupArg("unknownblock");
            activity.blocks.palettes.getProtoNameAndPalette.mockReturnValue([null, null, null]);
            const result = getBlock("makeblock").arg(logo, 0, 0, null);
            expect(activity.errorMsg).toHaveBeenCalled();
            expect(result).toBe(0);
        });

        test("handles number arg with dock type mismatch", () => {
            setupArg("customblock", [42]);
            activity.blocks.palettes.getProtoNameAndPalette.mockReturnValue([
                "proto1",
                "program",
                "customblock"
            ]);
            activity.blocks.protoBlockDict["proto1"] = { dockTypes: [null, "textin"] };
            getBlock("makeblock").arg(logo, 0, 0, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(expect.stringContaining("Warning"), 0);
        });

        test("handles string arg with dock type mismatch", () => {
            setupArg("customblock", ["hello"]);
            activity.blocks.palettes.getProtoNameAndPalette.mockReturnValue([
                "proto1",
                "program",
                "customblock"
            ]);
            activity.blocks.protoBlockDict["proto1"] = { dockTypes: [null, "numberin"] };
            getBlock("makeblock").arg(logo, 0, 0, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(expect.stringContaining("Warning"), 0);
        });

        test("handles string arg with matching textin dock type", () => {
            setupArg("customblock", ["hello"]);
            activity.blocks.palettes.getProtoNameAndPalette.mockReturnValue([
                "proto1",
                "program",
                "customblock"
            ]);
            activity.blocks.protoBlockDict["proto1"] = { dockTypes: [null, "textin"] };
            getBlock("makeblock").arg(logo, 0, 0, null);
            expect(activity.errorMsg).not.toHaveBeenCalled();
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
            const created = activity.blocks.loadNewBlocks.mock.calls[0][0];
            expect(created[0][4][1]).toBe(1);
            expect(created[1][1]).toEqual(["string", { value: "hello" }]);
        });

        test("handles boolean arg with dock type mismatch", () => {
            setupArg("customblock", [true]);
            activity.blocks.palettes.getProtoNameAndPalette.mockReturnValue([
                "proto1",
                "program",
                "customblock"
            ]);
            activity.blocks.protoBlockDict["proto1"] = { dockTypes: [null, "textin"] };
            getBlock("makeblock").arg(logo, 0, 0, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(expect.stringContaining("Warning"), 0);
        });

        test("handles unhandled arg type (object)", () => {
            setupArg("customblock", [{ obj: true }]);
            activity.blocks.palettes.getProtoNameAndPalette.mockReturnValue([
                "proto1",
                "program",
                "customblock"
            ]);
            activity.blocks.protoBlockDict["proto1"] = { dockTypes: [null, "textin"] };
            getBlock("makeblock").arg(logo, 0, 0, null);
            expect(activity.errorMsg).toHaveBeenCalledWith(expect.stringContaining("Warning"), 0);
        });

        describe("in a language other than English", () => {
            const german = {
                note: "Note",
                start: "Starten",
                silence: "Stille",
                tempo: "Geschwindigkeit",
                volume: "Volumen",
                instrument: "Instrument"
            };
            const created = [
                ["note", "newnote", ["sol"]],
                ["start", "start", [1]],
                ["silence", "rest2", [1]],
                ["tempo", "setbpm3", [90]],
                ["volume", "setsynthvolume", ["piano", 50]],
                ["instrument", "settimbre", ["piano"]]
            ];
            let english;

            beforeEach(() => {
                english = global._;
                global._ = s => german[s] || s;
                activity.blocks.protoBlockDict.start = {
                    dockTypes: ["unavailable", "in", "unavailable"]
                };
                activity.blocks.protoBlockDict.tempo = {
                    dockTypes: ["unavailable", "in", "unavailable"]
                };
                activity.blocks.palettes.getProtoNameAndPalette.mockImplementation(name => {
                    if (name === "start") return ["start", "action", "start"];
                    if (name === "tempo") return ["tempo", "widgets", "tempo"];
                    return [null, null, null];
                });
            });

            afterEach(() => {
                global._ = english;
            });

            test.each(created)(
                "creates a '%s' block from its translated name",
                (key, proto, args) => {
                    setupArg(german[key], args);
                    getBlock("makeblock").arg(logo, 0, 0, null);
                    expect(activity.errorMsg).not.toHaveBeenCalled();
                    expect(activity.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
                    expect(activity.blocks.loadNewBlocks.mock.calls[0][0][0][1]).toBe(proto);
                    expect(activity.blocks.palettes.getProtoNameAndPalette).not.toHaveBeenCalled();
                }
            );

            test.each(created)("creates a '%s' block from its English name", (key, proto, args) => {
                setupArg(key, args);
                getBlock("makeblock").arg(logo, 0, 0, null);
                expect(activity.errorMsg).not.toHaveBeenCalled();
                expect(activity.blocks.loadNewBlocks).toHaveBeenCalledTimes(1);
                expect(activity.blocks.loadNewBlocks.mock.calls[0][0][0][1]).toBe(proto);
                expect(activity.blocks.palettes.getProtoNameAndPalette).not.toHaveBeenCalled();
            });

            test("still reports a name that is neither English nor translated", () => {
                setupArg("nothing");
                const result = getBlock("makeblock").arg(logo, 0, 0, null);
                expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
                expect(activity.errorMsg).toHaveBeenCalledWith("Cannot find block nothing", 0);
                expect(result).toBe(0);
            });
        });
    });
});
