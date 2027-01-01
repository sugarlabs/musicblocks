/**
 * MusicBlocks v3.6.2
 *
 * @author Alok Dangre
 *
 * @copyright 2025 Alok Dangre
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

const { setupHeapBlocks } = require("../HeapBlocks");

describe("setupHeapBlocks", () => {
    let activity, logo, createdBlocks;

    class DummyValueBlock {
        constructor(name, displayName) {
            this.name = name;
            this.displayName = displayName;
            createdBlocks[name] = this;
        }
        setPalette() {
            return this;
        }
        beginnerBlock() {
            return this;
        }
        setHelpString() {
            return this;
        }
        formBlock() {
            return this;
        }
        setup() {
            return this;
        }
    }

    class DummyFlowBlock {
        constructor(name, displayName) {
            this.name = name;
            this.displayName = displayName;
            createdBlocks[name] = this;
        }
        setPalette() {
            return this;
        }
        beginnerBlock() {
            return this;
        }
        setHelpString() {
            return this;
        }
        formBlock() {
            return this;
        }
        makeMacro() {
            return this;
        }
        setup() {
            return this;
        }
    }

    class DummyLeftBlock {
        constructor(name, displayName) {
            this.name = name;
            this.displayName = displayName;
            createdBlocks[name] = this;
        }
        setPalette() {
            return this;
        }
        beginnerBlock() {
            return this;
        }
        setHelpString() {
            return this;
        }
        formBlock() {
            return this;
        }
        setup() {
            return this;
        }
    }

    beforeEach(() => {
        createdBlocks = {};

        global._ = jest.fn(str => str);
        global.ValueBlock = DummyValueBlock;
        global.FlowBlock = DummyFlowBlock;
        global.LeftBlock = DummyLeftBlock;
        global.NOINPUTERRORMSG = "No input provided";
        global.NANERRORMSG = "Not a number";

        activity = {
            errorMsg: jest.fn(),
            textMsg: jest.fn(),
            blocks: {
                blockList: {}
            }
        };

        logo = {
            inStatusMatrix: false,
            turtleHeaps: {},
            statusFields: [],
            parseArg: jest.fn((logo, turtle, cblk, blk, receivedArg) => receivedArg)
        };

        activity.blocks.blockList = {
            10: { connections: [20] },
            20: { name: "print" }
        };

        setupHeapBlocks(activity);
    });

    function setTurtleHeap(turtle, heapArray) {
        logo.turtleHeaps[turtle] = heapArray;
    }

    describe("HeapBlock", () => {
        it("should return JSON string of the turtle heap when not in status matrix", () => {
            const turtle = 0;
            setTurtleHeap(turtle, [1, 2, 3]);
            const heapBlock = createdBlocks["heap"];
            logo.inStatusMatrix = false;
            const result = heapBlock.arg(logo, turtle, 99);
            expect(result).toEqual(JSON.stringify([1, 2, 3]));
        });

        it("should push to statusFields when in status matrix and connected to print", () => {
            const turtle = 0;
            setTurtleHeap(turtle, [4, 5]);
            const heapBlock = createdBlocks["heap"];
            logo.inStatusMatrix = true;
            const blk = 10;
            const result = heapBlock.arg(logo, turtle, blk);
            expect(result).toBe("[]");
            expect(logo.statusFields).toContainEqual([blk, "heap"]);
        });

        it("should safely handle detached block in status matrix without throwing", () => {
            const turtle = 0;
            setTurtleHeap(turtle, [4, 5]);
            const heapBlock = createdBlocks["heap"];
            logo.inStatusMatrix = true;
            activity.blocks.blockList[10] = { connections: [null] };
            let result;
            expect(() => {
                result = heapBlock.arg(logo, turtle, 10);
            }).not.toThrow();
            expect(result).toBe(JSON.stringify([4, 5]));
        });

        it("should create an empty heap and return '[]' if the turtle heap is undefined", () => {
            const turtle = 1;
            delete logo.turtleHeaps[turtle];
            const heapBlock = createdBlocks["heap"];
            logo.inStatusMatrix = false;
            const result = heapBlock.arg(logo, turtle, 99);
            expect(result).toBe("[]");
            expect(logo.turtleHeaps[turtle]).toEqual([]);
        });
    });

    describe("ShowHeapBlock", () => {
        it("should display the turtle heap as JSON string via activity.textMsg", () => {
            const turtle = 0;
            setTurtleHeap(turtle, [7, 8, 9]);
            const showHeapBlock = createdBlocks["showHeap"];
            showHeapBlock.flow([], logo, turtle);
            expect(activity.textMsg).toHaveBeenCalledWith(JSON.stringify([7, 8, 9]));
        });

        it("should create an empty heap if turtle heap is undefined", () => {
            const turtle = 1;
            delete logo.turtleHeaps[turtle];
            const showHeapBlock = createdBlocks["showHeap"];
            showHeapBlock.flow([], logo, turtle);
            expect(logo.turtleHeaps[turtle]).toEqual([]);
            expect(activity.textMsg).toHaveBeenCalledWith("[]");
        });
    });

    describe("HeapLengthBlock", () => {
        it("should return the length of the turtle heap when not in status matrix", () => {
            const turtle = 0;
            setTurtleHeap(turtle, [10, 20, 30, 40]);
            const heapLengthBlock = createdBlocks["heapLength"];
            logo.inStatusMatrix = false;
            const result = heapLengthBlock.arg(logo, turtle, 99);
            expect(result).toEqual(4);
        });

        it("should push to statusFields when in status matrix and connected to print", () => {
            const turtle = 0;
            setTurtleHeap(turtle, [1]);
            const heapLengthBlock = createdBlocks["heapLength"];
            logo.inStatusMatrix = true;
            const blk = 10;
            const result = heapLengthBlock.arg(logo, turtle, blk);
            expect(result).toBe(0);
            expect(logo.statusFields).toContainEqual([blk, "heapLength"]);
        });

        it("should safely handle detached heapLength block in status matrix without throwing", () => {
            const turtle = 0;
            setTurtleHeap(turtle, [1, 2]);
            const heapLengthBlock = createdBlocks["heapLength"];
            logo.inStatusMatrix = true;
            activity.blocks.blockList[10] = { connections: [null] };
            let result;
            expect(() => {
                result = heapLengthBlock.arg(logo, turtle, 10);
            }).not.toThrow();
            expect(result).toBe(2);
        });
    });

    describe("HeapEmptyBlock", () => {
        it("should return true if the heap is empty", () => {
            const turtle = 0;
            setTurtleHeap(turtle, []);
            const heapEmptyBlock = createdBlocks["heapEmpty"];
            const result = heapEmptyBlock.arg(logo, turtle);
            expect(result).toBe(true);
        });

        it("should return false if the heap is not empty", () => {
            const turtle = 0;
            setTurtleHeap(turtle, [5]);
            const heapEmptyBlock = createdBlocks["heapEmpty"];
            const result = heapEmptyBlock.arg(logo, turtle);
            expect(result).toBe(false);
        });

        it("should return true if turtle heap is undefined", () => {
            const turtle = 2;
            delete logo.turtleHeaps[turtle];
            const heapEmptyBlock = createdBlocks["heapEmpty"];
            const result = heapEmptyBlock.arg(logo, turtle);
            expect(result).toBe(true);
        });
    });

    describe("EmptyHeapBlock", () => {
        it("should empty the turtle heap", () => {
            const turtle = 0;
            setTurtleHeap(turtle, [1, 2, 3]);
            const emptyHeapBlock = createdBlocks["emptyHeap"];
            emptyHeapBlock.flow([], logo, turtle);
            expect(logo.turtleHeaps[turtle]).toEqual([]);
        });
    });

    describe("ReverseHeapBlock", () => {
        it("should reverse the turtle heap", () => {
            const turtle = 0;
            setTurtleHeap(turtle, [1, 2, 3, 4]);
            const reverseHeapBlock = createdBlocks["reverseHeap"];
            reverseHeapBlock.flow([], logo, turtle);
            expect(logo.turtleHeaps[turtle]).toEqual([4, 3, 2, 1]);
        });

        it("should create an empty heap if the turtle heap is undefined", () => {
            const turtle = 1;
            delete logo.turtleHeaps[turtle];
            const reverseHeapBlock = createdBlocks["reverseHeap"];
            reverseHeapBlock.flow([], logo, turtle);
            expect(logo.turtleHeaps[turtle]).toEqual([]);
            expect(Array.isArray(logo.turtleHeaps[turtle])).toBe(true);
        });

        it("should leave a single-entry heap unchanged", () => {
            const turtle = 0;
            setTurtleHeap(turtle, [9]);
            const reverseHeapBlock = createdBlocks["reverseHeap"];
            reverseHeapBlock.flow([], logo, turtle);
            expect(logo.turtleHeaps[turtle]).toEqual([9]);
        });
    });

    describe("IndexHeapBlock", () => {
        let indexHeapBlock;
        const blk = 50;
        beforeEach(() => {
            activity.blocks.blockList[blk] = { connections: [null, 100] };
            activity.blocks.blockList[100] = { name: "dummy" };
            indexHeapBlock = createdBlocks["indexHeap"];
            setTurtleHeap(0, [10, 20, 30]);
        });

        it("should call errorMsg if connections[1] is null", () => {
            activity.blocks.blockList[blk] = { connections: [null, null] };
            indexHeapBlock.arg(logo, 0, blk, 2);
            expect(activity.errorMsg).toHaveBeenCalledWith("No input provided", blk);
        });

        it("should return the value at the given index when valid", () => {
            logo.parseArg.mockReturnValue(2);
            const result = indexHeapBlock.arg(logo, 0, blk, 2);
            expect(result).toEqual(20);
        });

        it("should floor fractional index", () => {
            logo.parseArg.mockReturnValue(2.5);
            const result = indexHeapBlock.arg(logo, 0, blk, 2.5);
            expect(result).toEqual(20);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("should treat negative indices down to -heap_length as counting from the end", () => {
            logo.parseArg.mockReturnValue(-1);
            expect(indexHeapBlock.arg(logo, 0, blk, -1)).toEqual(30);

            logo.parseArg.mockReturnValue(-2);
            expect(indexHeapBlock.arg(logo, 0, blk, -2)).toEqual(20);

            logo.parseArg.mockReturnValue(-3);
            expect(indexHeapBlock.arg(logo, 0, blk, -3)).toEqual(10);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("should report empty heap and return 0 on empty heap with negative index", () => {
            setTurtleHeap(0, []);
            logo.parseArg.mockReturnValue(-1);
            const result = indexHeapBlock.arg(logo, 0, blk, -1);
            expect(activity.errorMsg).toHaveBeenCalledWith("empty heap");
            expect(result).toEqual(0);
        });

        it("should adjust index < -heap_length and call errorMsg", () => {
            logo.parseArg.mockReturnValue(-4);
            const result = indexHeapBlock.arg(logo, 0, blk, -4);
            expect(activity.errorMsg).toHaveBeenCalledWith("Index must be > 0.");
            expect(result).toEqual(10);
        });

        it("should adjust index < 1 and call errorMsg", () => {
            logo.parseArg.mockReturnValue(0);
            const result = indexHeapBlock.arg(logo, 0, blk, 0);
            expect(activity.errorMsg).toHaveBeenCalledWith("Index must be > 0.");
            expect(result).toEqual(10);
        });

        it.each([1001, -1])("reads an existing entry beyond the growth limit at %i", index => {
            setTurtleHeap(0, Array(1000).fill(0));
            createdBlocks["push"].flow([42], logo, 0, blk);
            logo.parseArg.mockReturnValue(index);

            expect(indexHeapBlock.arg(logo, 0, blk, null)).toBe(42);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("allows the last index but prevents growth on a full heap", () => {
            setTurtleHeap(0, [...Array(999).fill(0), 42]);
            logo.parseArg.mockReturnValueOnce(1000).mockReturnValueOnce(1001);

            expect(indexHeapBlock.arg(logo, 0, blk, null)).toBe(42);
            expect(activity.errorMsg).not.toHaveBeenCalled();

            expect(indexHeapBlock.arg(logo, 0, blk, null)).toBe(42);
            expect(activity.errorMsg).toHaveBeenCalledWith("Maximum heap size is 1000.");
            expect(logo.turtleHeaps[0]).toHaveLength(1000);
        });

        it("should adjust index > 1000 and call errorMsg", () => {
            logo.parseArg.mockReturnValue(1500);
            setTurtleHeap(0, []);
            const result = indexHeapBlock.arg(logo, 0, blk, 1500);
            expect(activity.errorMsg).toHaveBeenCalledWith("Maximum heap size is 1000.");
            expect(result).toEqual(0);
            expect(logo.turtleHeaps[0].length).toEqual(1000);
        });

        it("should call errorMsg and return 0 if parseArg is not a number", () => {
            logo.parseArg.mockReturnValue("not a number");
            const result = indexHeapBlock.arg(logo, 0, blk, "not a number");
            expect(activity.errorMsg).toHaveBeenCalledWith("Not a number", blk);
            expect(result).toEqual(0);
        });

        it("should call errorMsg and return 0 if the index is NaN", () => {
            logo.parseArg.mockReturnValue(NaN);
            const result = indexHeapBlock.arg(logo, 0, blk, NaN);
            expect(activity.errorMsg).toHaveBeenCalledWith("Not a number", blk);
            expect(result).toEqual(0);
            expect(logo.turtleHeaps[0]).toEqual([10, 20, 30]);
        });

        it.each([Infinity, -Infinity])(
            "should call errorMsg and leave the heap alone if the index is %s",
            nonFinite => {
                logo.parseArg.mockReturnValue(nonFinite);
                const result = indexHeapBlock.arg(logo, 0, blk, nonFinite);
                expect(activity.errorMsg).toHaveBeenCalledWith("Not a number", blk);
                expect(result).toEqual(0);
                expect(logo.turtleHeaps[0]).toEqual([10, 20, 30]);
            }
        );

        it.each([NaN, Infinity, -Infinity])(
            "should call errorMsg and keep an absent heap absent if the index is %s",
            nonFinite => {
                delete logo.turtleHeaps[0];
                logo.parseArg.mockReturnValue(nonFinite);
                const result = indexHeapBlock.arg(logo, 0, blk, nonFinite);
                expect(activity.errorMsg).toHaveBeenCalledWith("Not a number", blk);
                expect(result).toEqual(0);
                expect(0 in logo.turtleHeaps).toBe(false);
            }
        );
    });

    describe("SetHeapEntryBlock", () => {
        let setHeapEntryBlock;
        const blk = 60;
        beforeEach(() => {
            setHeapEntryBlock = createdBlocks["setHeapEntry"];
            setTurtleHeap(0, [1, 2, 3]);
        });

        it("should call errorMsg if any argument is null", () => {
            setHeapEntryBlock.flow([null, 99], logo, 0, blk);
            expect(activity.errorMsg).toHaveBeenCalledWith("No input provided", blk);
        });

        it("should call errorMsg if index is not a number", () => {
            setHeapEntryBlock.flow(["a", 99], logo, 0, blk);
            expect(activity.errorMsg).toHaveBeenCalledWith("Not a number", blk);
        });

        it("should call errorMsg and leave the heap alone if index is NaN", () => {
            setHeapEntryBlock.flow([NaN, 99], logo, 0, blk);
            expect(activity.errorMsg).toHaveBeenCalledWith("Not a number", blk);
            expect(logo.turtleHeaps[0]).toEqual([1, 2, 3]);
            expect(Object.keys(logo.turtleHeaps[0])).toEqual(["0", "1", "2"]);
        });

        it.each([Infinity, -Infinity])(
            "should call errorMsg and leave the heap alone if index is %s",
            nonFinite => {
                setHeapEntryBlock.flow([nonFinite, 99], logo, 0, blk);
                expect(activity.errorMsg).toHaveBeenCalledWith("Not a number", blk);
                expect(logo.turtleHeaps[0]).toEqual([1, 2, 3]);
                expect(Object.keys(logo.turtleHeaps[0])).toEqual(["0", "1", "2"]);
            }
        );

        it.each([NaN, Infinity, -Infinity])(
            "should call errorMsg and keep an absent heap absent if index is %s",
            nonFinite => {
                delete logo.turtleHeaps[0];
                setHeapEntryBlock.flow([nonFinite, 99], logo, 0, blk);
                expect(activity.errorMsg).toHaveBeenCalledWith("Not a number", blk);
                expect(0 in logo.turtleHeaps).toBe(false);
            }
        );

        it("should allow string values", () => {
            setHeapEntryBlock.flow([2, "test"], logo, 0, blk);
            expect(logo.turtleHeaps[0][1]).toEqual("test");
        });

        it("should set value with negative indices down to -heap_length", () => {
            setHeapEntryBlock.flow([-1, 99], logo, 0, blk);
            expect(logo.turtleHeaps[0]).toEqual([1, 2, 99]);

            setHeapEntryBlock.flow([-2, 88], logo, 0, blk);
            expect(logo.turtleHeaps[0]).toEqual([1, 88, 99]);

            setHeapEntryBlock.flow([-3, 77], logo, 0, blk);
            expect(logo.turtleHeaps[0]).toEqual([77, 88, 99]);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("should adjust negative index < -heap_length and set index 1", () => {
            setHeapEntryBlock.flow([-4, 55], logo, 0, blk);
            expect(activity.errorMsg).toHaveBeenCalledWith("Index must be > 0.");
            expect(logo.turtleHeaps[0][0]).toEqual(55);
        });

        it("should adjust index < 1 and set the value at index 1", () => {
            setHeapEntryBlock.flow([0, 55], logo, 0, blk);
            expect(activity.errorMsg).toHaveBeenCalledWith("Index must be > 0.");
            expect(logo.turtleHeaps[0][0]).toEqual(55);
        });

        it.each([1001, -1])("updates only the requested existing entry at %i", index => {
            setTurtleHeap(0, Array(1001).fill(0));

            setHeapEntryBlock.flow([index, 42], logo, 0, blk);

            expect(logo.turtleHeaps[0].slice(999)).toEqual([0, 42]);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("updates the last entry and clamps writes past a full heap", () => {
            setTurtleHeap(0, Array(1000).fill(0));

            setHeapEntryBlock.flow([1000, 42], logo, 0, blk);
            expect(logo.turtleHeaps[0][999]).toBe(42);
            expect(activity.errorMsg).not.toHaveBeenCalled();

            setHeapEntryBlock.flow([1001, 77], logo, 0, blk);
            expect(activity.errorMsg).toHaveBeenCalledWith("Maximum heap size is 1000.");
            expect(logo.turtleHeaps[0]).toHaveLength(1000);
            expect(logo.turtleHeaps[0][999]).toBe(77);
        });

        it("should adjust index > 1000 and set the value at index 1000", () => {
            setHeapEntryBlock.flow([1500, 77], logo, 0, blk);
            expect(activity.errorMsg).toHaveBeenCalledWith("Maximum heap size is 1000.");
            expect(logo.turtleHeaps[0].length).toEqual(1000);
            expect(logo.turtleHeaps[0][999]).toEqual(77);
        });

        it("should set the heap entry for valid input", () => {
            setHeapEntryBlock.flow([2, 88], logo, 0, blk);
            expect(logo.turtleHeaps[0][1]).toEqual(88);
        });
    });

    describe("PopBlock", () => {
        it("should pop and return the top value from the heap if nonempty", () => {
            setTurtleHeap(0, [100, 200, 300]);
            const popBlock = createdBlocks["pop"];
            const result = popBlock.arg(logo, 0);
            expect(result).toEqual(300);
            expect(logo.turtleHeaps[0]).toEqual([100, 200]);
        });

        it("should call errorMsg and return 0 if the heap is empty", () => {
            setTurtleHeap(0, []);
            const popBlock = createdBlocks["pop"];
            const result = popBlock.arg(logo, 0);
            expect(activity.errorMsg).toHaveBeenCalledWith("empty heap");
            expect(result).toEqual(0);
        });

        // Block 10 is the pop block. By default it feeds print block 20,
        // the first block inside status block 30.
        function setStatusPrintBlocks() {
            activity.blocks.blockList = {
                10: { name: "pop", connections: [20] },
                20: { name: "print", connections: [30, 10, null] },
                30: { name: "status", connections: [null, 20, null] }
            };
        }

        it("should peek without removing values for a status print monitor", () => {
            setTurtleHeap(0, [100, 200, 300]);
            logo.inStatusMatrix = true;
            setStatusPrintBlocks();
            const popBlock = createdBlocks["pop"];
            // The status block parses print arguments to collect monitor
            // fields and again when the clamp runs, discarding the value
            // both times; neither parse may remove a heap value.
            expect(popBlock.arg(logo, 0, 10)).toEqual(300);
            expect(popBlock.arg(logo, 0, 10)).toEqual(300);
            expect(logo.turtleHeaps[0]).toEqual([100, 200, 300]);
        });

        it("should peek for a pop nested in a status print expression", () => {
            setTurtleHeap(0, [100, 200, 300]);
            logo.inStatusMatrix = true;
            setStatusPrintBlocks();
            // print [pop + 1]: pop feeds the plus block, which feeds print.
            activity.blocks.blockList[10].connections = [11];
            activity.blocks.blockList[11] = {
                name: "plus",
                // Arithmetic blocks are argument-style, not value-style.
                protoblock: { style: "arg" },
                isValueBlock: () => false,
                isArgBlock: () => true,
                connections: [20, 10, 12]
            };
            activity.blocks.blockList[20].connections = [30, 11, null];
            const popBlock = createdBlocks["pop"];
            expect(popBlock.arg(logo, 0, 10)).toEqual(300);
            expect(logo.turtleHeaps[0]).toEqual([100, 200, 300]);
        });

        it("should peek for a pop wrapped by index heap in a status print", () => {
            setTurtleHeap(0, [10, 2]);
            logo.inStatusMatrix = true;
            setStatusPrintBlocks();
            // print [index heap [pop]]: evaluating the wrapper evaluates
            // the pop as its index argument.
            activity.blocks.blockList[10].connections = [11];
            activity.blocks.blockList[11] = {
                name: "indexHeap",
                protoblock: { style: "arg" },
                connections: [20, 10]
            };
            activity.blocks.blockList[20].connections = [30, 11, null];
            const popBlock = createdBlocks["pop"];
            logo.parseArg.mockImplementation(() => popBlock.arg(logo, 0, 10));
            const indexHeapBlock = createdBlocks["indexHeap"];
            expect(indexHeapBlock.arg(logo, 0, 11)).toEqual(2);
            expect(logo.turtleHeaps[0]).toEqual([10, 2]);
        });

        it("should return 0 without an error for an empty heap in a status print", () => {
            setTurtleHeap(0, []);
            logo.inStatusMatrix = true;
            setStatusPrintBlocks();
            const popBlock = createdBlocks["pop"];
            expect(popBlock.arg(logo, 0, 10)).toEqual(0);
            expect(activity.errorMsg).not.toHaveBeenCalled();
        });

        it("should still remove values for a non-monitor pop in the status matrix", () => {
            setTurtleHeap(0, [100, 200, 300]);
            logo.inStatusMatrix = true;
            setStatusPrintBlocks();
            // The pop feeds a set-box flow block after the print, not the
            // print itself. inStatusMatrix stays set for the whole clamp
            // and is shared by every turtle, so this real pop must still
            // remove its value.
            activity.blocks.blockList[10].connections = [21];
            activity.blocks.blockList[21] = {
                name: "storein",
                protoblock: { style: "flow" },
                connections: [20, 10, null]
            };
            const popBlock = createdBlocks["pop"];
            expect(popBlock.arg(logo, 0, 10)).toEqual(300);
            expect(popBlock.arg(logo, 0, 10)).toEqual(200);
            expect(logo.turtleHeaps[0]).toEqual([100]);
        });

        it("should still remove values for a print outside a status block", () => {
            setTurtleHeap(0, [100, 200, 300]);
            logo.inStatusMatrix = true;
            setStatusPrintBlocks();
            // Another turtle's print [pop] while a status clamp is running
            // elsewhere: the print is not inside a status block.
            activity.blocks.blockList[20].connections = [null, 10, null];
            const popBlock = createdBlocks["pop"];
            expect(popBlock.arg(logo, 0, 10)).toEqual(300);
            expect(logo.turtleHeaps[0]).toEqual([100, 200]);
        });

        it("should peek when the print is nested inside the status clamp", () => {
            setTurtleHeap(0, [100, 200, 300]);
            logo.inStatusMatrix = true;
            setStatusPrintBlocks();
            // The print is not the clamp's first block: a flow block sits
            // between the status block and the print.
            activity.blocks.blockList[20].connections = [21, 10, null];
            activity.blocks.blockList[21] = {
                name: "repeat",
                protoblock: { style: "flow" },
                connections: [30, null, 20]
            };
            activity.blocks.blockList[30].connections = [null, 21, null];
            const popBlock = createdBlocks["pop"];
            expect(popBlock.arg(logo, 0, 10)).toEqual(300);
            expect(logo.turtleHeaps[0]).toEqual([100, 200, 300]);
        });

        it("should still remove values for a detached pop in the status matrix", () => {
            setTurtleHeap(0, [100, 200, 300]);
            logo.inStatusMatrix = true;
            setStatusPrintBlocks();
            activity.blocks.blockList[10].connections = [null];
            const popBlock = createdBlocks["pop"];
            expect(popBlock.arg(logo, 0, 10)).toEqual(300);
            expect(logo.turtleHeaps[0]).toEqual([100, 200]);
        });

        it("should still remove values when the pop block id is unknown", () => {
            setTurtleHeap(0, [100, 200, 300]);
            logo.inStatusMatrix = true;
            setStatusPrintBlocks();
            const popBlock = createdBlocks["pop"];
            expect(popBlock.arg(logo, 0, 999)).toEqual(300);
            expect(logo.turtleHeaps[0]).toEqual([100, 200]);
        });
    });

    describe("PushBlock", () => {
        it("should push a value onto the heap", () => {
            setTurtleHeap(0, [5]);
            const pushBlock = createdBlocks["push"];
            pushBlock.flow([42], logo, 0, 70);
            expect(logo.turtleHeaps[0]).toEqual([5, 42]);
        });

        it("should call errorMsg if the value to push is null", () => {
            setTurtleHeap(0, [5]);
            const pushBlock = createdBlocks["push"];
            pushBlock.flow([null], logo, 0, 70);
            expect(activity.errorMsg).toHaveBeenCalledWith("No input provided", 70);
        });
    });
});
