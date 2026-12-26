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

const { setupSensorsBlocks } = require("../SensorsBlocks");
const { Logo } = require("../../logo.js");

// --- Dummy Base Classes ---

class DummyFlowBlock {
    constructor(name, displayName) {
        this.name = name;
        this.displayName = displayName;
        DummyFlowBlock.createdBlocks[name] = this;
    }
    setPalette(palette, activity) {
        this.palette = palette;
        return this;
    }
    beginnerBlock(flag) {
        this.isBeginner = flag;
        return this;
    }
    setHelpString(helpArray) {
        this.help = helpArray;
        return this;
    }
    formBlock(params) {
        this.blockParams = params;
        return this;
    }
    makeMacro(macroFunc) {
        this.macro = macroFunc;
        return this;
    }
    setup(activity) {
        // In production, this registers the block.
        return this;
    }
}
DummyFlowBlock.createdBlocks = {};

class DummyValueBlock extends DummyFlowBlock {}
class DummyLeftBlock extends DummyFlowBlock {}
class DummyBooleanSensorBlock extends DummyValueBlock {}

// Expose dummy classes globally.
global.FlowBlock = DummyFlowBlock;
global.ValueBlock = DummyValueBlock;
global.LeftBlock = DummyLeftBlock;
global.BooleanSensorBlock = DummyBooleanSensorBlock;

// --- Persistent Dummy DOM Elements ---

// Create a persistent store for dummy elements.
const documentElements = {
    labelDiv: {
        innerHTML: "",
        classList: { add: jest.fn(), remove: jest.fn() },
        style: {},
        addEventListener: jest.fn(),
        replaceChildren: jest.fn(function (node) {
            this.children = [node];
            // Mock innerHTML update for tests that expect it
            if (node && node.id === "textLabel") {
                this.innerHTML = '<input id="textLabel"';
            }
        }),
        children: []
    },
    textLabel: {
        value: "",
        placeholder: "",
        style: {},
        focus: jest.fn(),
        blur: jest.fn(),
        addEventListener: jest.fn()
    },
    overlayCanvas: {
        getContext: jest.fn(() => ({
            getImageData: jest.fn((x, y, w, h) => {
                return { data: [100, 150, 200, 255] };
            })
        }))
    }
};

global.docById = function (id) {
    return documentElements[id] || null;
};

// --- Dummy Utility Functions ---

global.toFixed2 = function (value) {
    return Number(value).toFixed(2);
};

global.isValidHex = require("../../utils/utils-logic.js").isValidHex;
global.hexToRGB = require("../../utils/utils-logic.js").hexToRGB;
global.hex2rgb = function (hex) {
    // Dummy conversion: simply return a fixed rgb string.
    return "rgb(100,150,200)";
};

global.searchColors = function (r, g, b) {
    return `rgb(${r},${g},${b})`;
};

global.Tone = {
    Analyser: class {
        constructor(options) {
            this.type = options.type;
            this.size = options.size;
            this.smoothing = options.smoothing;
            this.sampleTime = 0.01;
        }
        getValue() {
            return Array(this.size)
                .fill(-100)
                .map((val, i) => val + i);
        }
    }
};

global.platformColor = {
    background: "rgb(200,200,200)"
};

global._THIS_IS_MUSIC_BLOCKS_ = true;

// --- Dummy Stage Functions ---

function dummyStageX() {
    return 123;
}
function dummyStageY() {
    return 456;
}
function dummyStageMouseDown() {
    return true;
}
function dummyCurrentKeyCode() {
    return 65;
}
function dummyClearCurrentKeyCode() {
    // For testing, do nothing.
}

// --- Dummy Turtle ---

const dummyTurtle = {
    id: "t1",
    container: { x: 50, y: 100, visible: true },
    painter: { canvasColor: "rgb(255,0,0)" },
    doWait: jest.fn()
};

const createDummyTurtle = () => {
    return { ...dummyTurtle, runGeneration: 0 };
};

// --- Test Suite for SensorBlocks ---

describe("setupSensorsBlocks", () => {
    let activity, logo, turtleIndex;

    beforeEach(() => {
        // Reset created blocks.
        DummyFlowBlock.createdBlocks = {};

        // Define global constants.
        global.NOINPUTERRORMSG = "No input provided";
        global.NANERRORMSG = "Not a number";

        // Dummy internationalization.
        global._ = jest.fn(str => str);

        // Dummy activity.
        activity = {
            errorMsg: jest.fn(),
            blocks: { blockList: {} },
            getStageX: dummyStageX,
            getStageY: dummyStageY,
            getStageMouseDown: dummyStageMouseDown,
            getCurrentKeyCode: dummyCurrentKeyCode,
            clearCurrentKeyCode: dummyClearCurrentKeyCode,
            refreshCanvas: jest.fn()
        };

        // Dummy turtles.
        activity.turtles = {
            turtleObjs: {},
            getTurtle(turtle) {
                if (!this.turtleObjs[turtle]) {
                    this.turtleObjs[turtle] = createDummyTurtle();
                }
                return this.turtleObjs[turtle];
            },
            ithTurtle(turtle) {
                return this.getTurtle(turtle);
            }
        };

        // Dummy logo.
        logo = {
            inStatusMatrix: false,
            statusFields: [],
            inputValues: {},
            lastKeyCode: null,
            clearTurtleRun: jest.fn(),
            setDispatchBlock: jest.fn(),
            setTurtleListener: jest.fn()
        };

        turtleIndex = 0;

        // Initialize sensor blocks.
        setupSensorsBlocks(activity);
    });

    describe("GetColorPixelBlock", () => {
        let block, logo, turtle;
        let originalDocById;

        beforeEach(() => {
            block = DummyFlowBlock.createdBlocks["getcolorpixel"];
            global.platformColor.background = "rgb(200,200,200)";
            logo = {
                inStatusMatrix: false,
                statusFields: [],
                inputValues: {},
                lastKeyCode: null,
                clearTurtleRun: jest.fn(),
                setDispatchBlock: jest.fn(),
                setTurtleListener: jest.fn()
            };
            turtle = 0;

            // Save the original docById and set up the mock
            originalDocById = global.docById;
            global.docById = jest.fn(id => documentElements[id] || null);

            // Ensure the turtle is set up correctly
            activity.turtles.getTurtle = jest.fn(turtle => {
                const t = createDummyTurtle();
                if (turtle === 999) {
                    throw new Error(`Turtle ${turtle} not found`);
                }
                return t;
            });
        });

        afterEach(() => {
            // Restore the original docById after each test
            global.docById = originalDocById;
        });

        describe("arg", () => {
            it("should return a color value for a pixel", () => {
                const color = block.arg(logo, turtle);
                expect(color).toBe("rgb(100,150,200)");
            });

            it("should return fallback color if turtle is not found", () => {
                const color = block.arg(logo, 999);
                expect(color).toBe("rgb(128,128,128)");
            });

            it("should return fallback color if turtle container is missing", () => {
                activity.turtles.getTurtle = jest.fn(() => ({})); // Turtle exists but no container
                const color = block.arg(logo, turtle);
                expect(color).toBe("rgb(128,128,128)");
            });

            it("should handle canvas errors and return fallback color", () => {
                global.docById = jest.fn(() => null); // Simulate canvas failure
                const color = block.arg(logo, turtle);
                expect(color).toBe("rgb(128,128,128)");
            });

            it("should restore turtle visibility after successful execution", () => {
                const turtleObj = createDummyTurtle();
                activity.turtles.getTurtle = jest.fn(() => turtleObj);
                block.arg(logo, turtle);
                expect(turtleObj.container.visible).toBe(true);
            });

            it("should not attempt to restore visibility if turtle is not found", () => {
                const color = block.arg(logo, 999);
                expect(color).toBe("rgb(128,128,128)");
            });

            it("should not attempt to restore visibility if container is missing", () => {
                const turtleObj = { container: null };
                activity.turtles.getTurtle = jest.fn(() => turtleObj);
                const color = block.arg(logo, turtle);
                expect(color).toBe("rgb(128,128,128)");
            });
        });

        describe("getPixelData", () => {
            it("should return pixel data from the canvas", () => {
                const pixelData = block.getPixelData(50, 100);
                expect(pixelData).toEqual([100, 150, 200, 255]);
            });

            it("should throw an error if canvas context is unavailable", () => {
                global.docById = jest.fn(() => null);
                expect(() => block.getPixelData(50, 100)).toThrow("Canvas context unavailable");
            });
        });

        describe("getPixelRGB", () => {
            it("should hide the turtle while reading the pixel and then show it again", () => {
                const turtleObj = createDummyTurtle();
                turtleObj.container = { x: 50, y: 100, visible: true };
                activity.turtles.getTurtle = jest.fn(() => turtleObj);
                const visibleWhileRefreshing = [];
                activity.refreshCanvas = jest.fn(() =>
                    visibleWhileRefreshing.push(turtleObj.container.visible)
                );

                expect(block.getPixelRGB(turtle)).toEqual([100, 150, 200]);
                expect(visibleWhileRefreshing).toEqual([false]);
                expect(turtleObj.container.visible).toBe(true);
            });

            it("should show the turtle again if the canvas cannot be read", () => {
                const turtleObj = createDummyTurtle();
                turtleObj.container = { x: 50, y: 100, visible: true };
                activity.turtles.getTurtle = jest.fn(() => turtleObj);
                global.docById = jest.fn(() => null);

                expect(() => block.getPixelRGB(turtle)).toThrow("Canvas context unavailable");
                expect(turtleObj.container.visible).toBe(true);
            });

            it("should throw if the turtle has no container", () => {
                activity.turtles.getTurtle = jest.fn(() => ({ container: null }));
                expect(() => block.getPixelRGB(turtle)).toThrow("Turtle container unavailable");
            });
        });

        describe("pixelToRGB", () => {
            it("should return the red, green and blue values of an opaque pixel", () => {
                expect(block.pixelToRGB([100, 150, 200, 255])).toEqual([100, 150, 200]);
            });

            it("should return the background for a transparent pixel", () => {
                expect(block.pixelToRGB([100, 150, 200, 0])).toEqual([200, 200, 200]);
            });

            it("should return a hex background for a transparent pixel", () => {
                global.platformColor.background = "#303030";
                expect(block.pixelToRGB([100, 150, 200, 0])).toEqual([48, 48, 48]);
            });

            it("should throw an error for invalid pixel data", () => {
                const pixelData = [100, 150]; // Invalid length
                expect(() => block.pixelToRGB(pixelData)).toThrow("Invalid pixel data");
            });

            it("should keep a translucent pixel's own values unless asked to composite", () => {
                expect(block.pixelToRGB([0, 51, 255, 128])).toEqual([0, 51, 255]);
            });

            it("should blend a translucent pixel over the background when compositing", () => {
                expect(block.pixelToRGB([0, 51, 255, 128], true)).toEqual([100, 125, 228]);
                expect(block.pixelToRGB([0, 51, 255, 255], true)).toEqual([0, 51, 255]);
                expect(block.pixelToRGB([0, 51, 255, 0], true)).toEqual([200, 200, 200]);
            });
        });

        describe("getBackgroundRGB", () => {
            it("should parse and return background color", () => {
                expect(block.getBackgroundRGB()).toEqual([200, 200, 200]);
            });

            it("should parse and return full hex background color", () => {
                global.platformColor.background = "#F9F9F9";
                expect(block.getBackgroundRGB()).toEqual([249, 249, 249]);
            });

            it("should parse and return shorthand hex background color", () => {
                global.platformColor.background = "#abc";
                expect(block.getBackgroundRGB()).toEqual([170, 187, 204]);
            });

            it("should return the color set by the background block over the theme's", () => {
                activity.turtles._backgroundColor = "rgba(0,0,255,1)";
                expect(block.getBackgroundRGB()).toEqual([0, 0, 255]);

                activity.turtles._backgroundColor = "#00ff00";
                expect(block.getBackgroundRGB()).toEqual([0, 255, 0]);
            });
        });

        describe("getFallbackColor", () => {
            it("should return a default gray color", () => {
                const color = block.getFallbackColor();
                expect(color).toBe("rgb(128,128,128)");
            });
        });
    });

    describe("GetColorComponentBlock", () => {
        let originalDocById;

        const mockCanvasPixel = pixel => {
            global.docById = jest.fn(id =>
                id === "overlayCanvas"
                    ? { getContext: () => ({ getImageData: () => ({ data: pixel }) }) }
                    : null
            );
        };

        beforeEach(() => {
            global.platformColor.background = "rgb(200,200,200)";
            originalDocById = global.docById;
            // The pen is red, so a result taken from the pen would be 100, 0, 0.
            activity.turtles.getTurtle = jest.fn(() => createDummyTurtle());
        });

        afterEach(() => {
            global.docById = originalDocById;
        });

        it("should return the components of the pixel under the turtle, not the pen color", () => {
            mockCanvasPixel([0, 51, 255, 255]);
            expect(DummyFlowBlock.createdBlocks["getred"].arg(logo, turtleIndex)).toBe(0);
            expect(DummyFlowBlock.createdBlocks["getgreen"].arg(logo, turtleIndex)).toBe(20);
            expect(DummyFlowBlock.createdBlocks["getblue"].arg(logo, turtleIndex)).toBe(100);
        });

        it("should return the background components for a transparent pixel", () => {
            global.platformColor.background = "#336699";
            mockCanvasPixel([255, 0, 0, 0]);
            expect(DummyFlowBlock.createdBlocks["getred"].arg(logo, turtleIndex)).toBe(20);
            expect(DummyFlowBlock.createdBlocks["getgreen"].arg(logo, turtleIndex)).toBe(40);
            expect(DummyFlowBlock.createdBlocks["getblue"].arg(logo, turtleIndex)).toBe(60);
        });

        it("should return the components shown on screen for a translucent pixel", () => {
            mockCanvasPixel([0, 51, 255, 128]);
            expect(DummyFlowBlock.createdBlocks["getred"].arg(logo, turtleIndex)).toBe(39);
            expect(DummyFlowBlock.createdBlocks["getgreen"].arg(logo, turtleIndex)).toBe(49);
            expect(DummyFlowBlock.createdBlocks["getblue"].arg(logo, turtleIndex)).toBe(89);
        });

        it("should return the background block's color for a transparent pixel", () => {
            activity.turtles._backgroundColor = "rgba(0,0,255,1)";
            mockCanvasPixel([255, 0, 0, 0]);
            expect(DummyFlowBlock.createdBlocks["getred"].arg(logo, turtleIndex)).toBe(0);
            expect(DummyFlowBlock.createdBlocks["getblue"].arg(logo, turtleIndex)).toBe(100);
        });

        it("should return the fallback gray if the canvas cannot be read", () => {
            global.docById = jest.fn(() => null);
            expect(DummyFlowBlock.createdBlocks["getred"].arg(logo, turtleIndex)).toBe(50);
            expect(DummyFlowBlock.createdBlocks["getblue"].arg(logo, turtleIndex)).toBe(50);
        });

        it("should return the fallback gray if the turtle is not found", () => {
            activity.turtles.getTurtle = jest.fn(() => {
                throw new Error("Turtle not found");
            });
            expect(DummyFlowBlock.createdBlocks["getgreen"].arg(logo, turtleIndex)).toBe(50);
        });
    });

    describe("InputBlock", () => {
        it.each(["calculating", "counting"])("reuses previous input during %s", mode => {
            const tur = activity.turtles.ithTurtle(0);
            logo.inputValues[0] = 70;
            if (mode === "calculating") tur.calculating = 1;
            else tur.singer = { ...tur.singer, justCounting: [0] };
            DummyFlowBlock.createdBlocks.input.flow([], logo, 0, "input");
            expect(tur._inputRequest).toBeFalsy();
            expect(logo.inputValues[0]).toBe(70);
        });
        it("does not wait for a keyboard during notation generation", () => {
            logo._exportingNotation = true;
            DummyFlowBlock.createdBlocks.input.flow([], logo, 0, "input");
            expect(activity.turtles.ithTurtle(0)._inputRequest).toBeFalsy();
        });
        it("prompts and accepts a new answer during live WAV recording", () => {
            logo.recording = true;
            activity.blocks.blockList.input = { connections: [null, null] };
            logo.inputValues[0] = "previous";
            DummyFlowBlock.createdBlocks.input.flow([], logo, 0, "input");
            const input = docById("labelDiv").children[0];
            input.value = "recorded";
            input.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter" }));
            expect(logo.inputValues[0]).toBe("recorded");
            expect(logo.clearTurtleRun).toHaveBeenCalledWith(0);
        });
        it.each([undefined, 0, "0"])(
            "cancels every queued request for the same turtle (%s)",
            target => {
                const originalLookup = global.docById;
                const label = document.createElement("div");
                document.body.appendChild(label);
                global.docById = id => (id === "labelDiv" ? label : originalLookup(id));
                try {
                    logo.turtles = activity.turtles;
                    activity.blocks.blockList.input = { connections: [null, null] };
                    const block = DummyFlowBlock.createdBlocks.input;
                    block.flow([], logo, 0, "input");
                    const first = label.firstChild;
                    block.flow([], logo, 0, "input");
                    expect(logo.inputRequests).toHaveLength(2);
                    if (target !== undefined) block.flow([], logo, 1, "input");
                    Logo.prototype.cancelInputRequests.call(logo, target);
                    if (target !== undefined) {
                        expect(logo.inputRequests.map(request => request.turtle)).toEqual([1]);
                        label.firstChild.value = "other turtle";
                        label.firstChild.dispatchEvent(
                            new KeyboardEvent("keypress", { key: "Enter" })
                        );
                        expect(logo.inputValues[1]).toBe("other turtle");
                        logo.clearTurtleRun.mockClear();
                    }
                    expect(logo.inputRequests).toHaveLength(0);
                    expect(label.querySelector("input")).toBeNull();
                    expect(label.classList.contains("hasKeyboard")).toBe(false);
                    first.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter" }));
                    expect(logo.clearTurtleRun).not.toHaveBeenCalled();
                    block.flow([], logo, 0, "input");
                    label.firstChild.value = "new";
                    label.firstChild.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter" }));
                    expect(logo.inputValues[0]).toBe("new");
                } finally {
                    global.docById = originalLookup;
                    label.remove();
                }
            }
        );

        it("does not resume a later request when an earlier request from the same turtle is answered", () => {
            const block = DummyFlowBlock.createdBlocks.input;
            activity.blocks.blockList.input = { connections: [null, null] };
            block.flow([], logo, 0, "input");
            const first = docById("labelDiv").children[0];
            block.flow([], logo, 0, "input");
            first.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter" }));
            expect(logo.clearTurtleRun).not.toHaveBeenCalled();
            const second = docById("labelDiv").children[0];
            second.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter" }));
            expect(logo.clearTurtleRun).toHaveBeenCalledTimes(1);
        });

        it("accepts input after the Time sensor origin is reset", () => {
            const block = DummyFlowBlock.createdBlocks.input;
            activity.blocks.blockList.input = { connections: [null, null] };
            logo.time = 123;
            block.flow([], logo, 0, "input");
            const input = docById("labelDiv").children[0];
            expect(input.dataset.inputRequest).toBe("true");
            logo.time = 0;
            input.value = "hello";
            input.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter" }));
            expect(logo.inputValues[0]).toBe("hello");
            expect(logo.clearTurtleRun).toHaveBeenCalledWith(0);
        });

        it("discards prompts from an earlier run", () => {
            const block = DummyFlowBlock.createdBlocks.input;
            activity.blocks.blockList.input = { connections: [null, null] };
            const tur = activity.turtles.ithTurtle(0);
            block.flow([], logo, 0, "input");
            const oldInput = docById("labelDiv").children[0];
            tur.runGeneration++;
            oldInput.value = "old";
            oldInput.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter" }));
            expect(logo.clearTurtleRun).not.toHaveBeenCalled();
            tur._inputRequest.cancel();
            block.flow([], logo, 0, "input");
            const newInput = docById("labelDiv").children[0];
            newInput.value = "new";
            newInput.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter" }));
            expect(logo.inputValues[0]).toBe("new");
        });

        it("queues concurrent prompts and resumes each requesting turtle once", () => {
            const block = DummyFlowBlock.createdBlocks.input;
            activity.blocks.blockList.first = { connections: [null, "prompt1"] };
            activity.blocks.blockList.second = { connections: [null, "prompt2"] };
            activity.blocks.blockList.prompt1 = { value: "First answer" };
            activity.blocks.blockList.prompt2 = { value: "Second answer" };
            const label = docById("labelDiv");
            block.flow([], logo, 0, "first");
            const first = label.children[0];
            block.flow([], logo, 1, "second");
            expect(label.children[0]).toBe(first);
            first.value = "12";
            first.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter" }));
            const second = label.children[0];
            expect(second.placeholder).toBe("Second answer");
            expect(logo.inputValues[0]).toBe(12);
            expect(logo.inputValues[1]).toBeUndefined();
            first.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter" }));
            expect(logo.clearTurtleRun).toHaveBeenCalledTimes(1);
            second.value = "hello";
            second.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter" }));
            expect(logo.inputValues[1]).toBe("hello");
            expect(logo.clearTurtleRun.mock.calls).toEqual([[0], [1]]);
        });

        it("does not let stale cancellations replace the current run's prompt", () => {
            const block = DummyFlowBlock.createdBlocks.input;
            activity.blocks.blockList.input = { connections: [null, null] };
            logo.turtles = activity.turtles;
            block.flow([], logo, 0, "input");
            const cancel = activity.turtles.ithTurtle(0)._inputRequest.cancel;
            block.flow([], logo, 1, "input");
            Logo.prototype.cancelInputRequests.call(logo);
            block.flow([], logo, 2, "input");
            const label = docById("labelDiv");
            const current = label.children[0];
            label.replaceChildren.mockClear();
            cancel();
            expect(label.replaceChildren).not.toHaveBeenCalled();
            expect(label.children[0]).toBe(current);
            current.value = "current";
            current.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter" }));
            expect(logo.inputValues[2]).toBe("current");
        });

        it("should set up the input form and wait for input", () => {
            const inputBlock = DummyFlowBlock.createdBlocks["input"];
            // Stub doWait on the turtle.
            activity.turtles.ithTurtle(turtleIndex).doWait = jest.fn();
            // Set up dummy block connections.
            activity.blocks.blockList["blkInput"] = {
                connections: [null, "cblk1"]
            };
            activity.blocks.blockList["cblk1"] = { value: "Enter text" };
            inputBlock.flow([], logo, turtleIndex, "blkInput");
            const labelDiv = docById("labelDiv");
            expect(labelDiv.replaceChildren).toHaveBeenCalled();
            expect(labelDiv.innerHTML).toContain('input id="textLabel"');
            expect(activity.turtles.ithTurtle(turtleIndex).doWait).toHaveBeenCalledWith(0);
            expect(labelDiv.classList.add).toHaveBeenCalledWith("hasKeyboard");
        });

        it("should ignore non-Enter keys and keep listener active for subsequent Enter", () => {
            const inputBlock = DummyFlowBlock.createdBlocks["input"];
            activity.turtles.ithTurtle(turtleIndex).doWait = jest.fn();
            activity.blocks.blockList["blkInput"] = { connections: [null, null] };
            inputBlock.flow([], logo, turtleIndex, "blkInput");
            const labelDiv = docById("labelDiv");
            const inputElem = labelDiv.children[0];

            inputElem.value = "test";
            inputElem.dispatchEvent(new KeyboardEvent("keypress", { key: "a", bubbles: true }));

            expect(logo.clearTurtleRun).not.toHaveBeenCalled();
            expect(labelDiv.classList.remove).not.toHaveBeenCalledWith("hasKeyboard");
            expect(logo.inputValues[turtleIndex]).toBeUndefined();

            // Dispatch Enter after non-Enter key to verify listener remained active
            inputElem.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter", bubbles: true }));

            expect(logo.inputValues[turtleIndex]).toBe("test");
            expect(logo.clearTurtleRun).toHaveBeenCalledWith(turtleIndex);
            expect(labelDiv.classList.remove).toHaveBeenCalledWith("hasKeyboard");
        });

        it("should handle Enter key (event.key === 'Enter') with string value", () => {
            const inputBlock = DummyFlowBlock.createdBlocks["input"];
            activity.turtles.ithTurtle(turtleIndex).doWait = jest.fn();
            activity.blocks.blockList["blkInput"] = { connections: [null, null] };
            inputBlock.flow([], logo, turtleIndex, "blkInput");
            const labelDiv = docById("labelDiv");
            const inputElem = labelDiv.children[0];

            inputElem.value = "Hello MusicBlocks";
            inputElem.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter", bubbles: true }));

            expect(logo.inputValues[turtleIndex]).toBe("Hello MusicBlocks");
            expect(inputElem.style.display).toBe("none");
            expect(logo.clearTurtleRun).toHaveBeenCalledWith(turtleIndex);
            expect(labelDiv.classList.remove).toHaveBeenCalledWith("hasKeyboard");
        });

        it("should handle Enter key with numeric value", () => {
            const inputBlock = DummyFlowBlock.createdBlocks["input"];
            activity.turtles.ithTurtle(turtleIndex).doWait = jest.fn();
            activity.blocks.blockList["blkInput"] = { connections: [null, null] };
            inputBlock.flow([], logo, turtleIndex, "blkInput");
            const labelDiv = docById("labelDiv");
            const inputElem = labelDiv.children[0];

            inputElem.value = "123.45";
            inputElem.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter", bubbles: true }));

            expect(logo.inputValues[turtleIndex]).toBe(123.45);
            expect(typeof logo.inputValues[turtleIndex]).toBe("number");
        });

        it.each([
            ["", 0],
            ["   ", 0],
            ["0x10", 16],
            ["0b10", 2],
            ["123.45", 123.45],
            ["-2.5", -2.5],
            ["1e3", 1000],
            ["hello", "hello"]
        ])("should preserve conversion of input %j", (entered, expected) => {
            const inputBlock = DummyFlowBlock.createdBlocks["input"];
            activity.blocks.blockList["blkInput"] = { connections: [null, null] };

            inputBlock.flow([], logo, turtleIndex, "blkInput");
            const inputElem = docById("labelDiv").children[0];
            inputElem.value = entered;
            inputElem.dispatchEvent(new KeyboardEvent("keypress", { key: "Enter", bubbles: true }));

            expect(logo.inputValues[turtleIndex]).toBe(expected);
            expect(DummyFlowBlock.createdBlocks["inputvalue"].arg(logo, turtleIndex)).toBe(
                expected
            );
            expect(logo.clearTurtleRun).toHaveBeenCalledWith(turtleIndex);
        });

        it("should handle missing labelDiv or turtle container defensively without throwing", () => {
            const inputBlock = DummyFlowBlock.createdBlocks["input"];
            activity.turtles.ithTurtle(turtleIndex).doWait = jest.fn();
            activity.blocks.blockList["blkInput"] = { connections: [null, "missingCblk"] };

            // Temporarily remove labelDiv
            const savedLabelDiv = documentElements.labelDiv;
            delete documentElements.labelDiv;

            // Temporarily mock turtle without container
            const turtle = activity.turtles.getTurtle(turtleIndex);
            const originalContainer = turtle.container;
            turtle.container = null;

            expect(() => {
                inputBlock.flow([], logo, turtleIndex, "blkInput");
            }).not.toThrow();

            // Restore
            turtle.container = originalContainer;
            documentElements.labelDiv = savedLabelDiv;
        });
    });

    describe("InputValueBlock", () => {
        it("should return input value if present", () => {
            logo.inputValues[turtleIndex] = 42;
            const inputValueBlock = DummyFlowBlock.createdBlocks["inputvalue"];
            expect(inputValueBlock.updateParameter(logo, turtleIndex)).toEqual(42);
            expect(inputValueBlock.arg(logo, turtleIndex, "blkIV")).toEqual(42);
        });
        it("should call errorMsg and return 0 if no input value", () => {
            const inputValueBlock = DummyFlowBlock.createdBlocks["inputvalue"];
            const ret = inputValueBlock.arg(logo, turtleIndex, "blkIV");
            expect(activity.errorMsg).toHaveBeenCalledWith("No input provided", "blkIV");
            expect(ret).toEqual(0);
        });
    });

    describe("PitchnessBlock", () => {
        it("should return a frequency based on pitch analyser", () => {
            logo.mic = { connect: jest.fn() };
            logo.pitchAnalyser = null;
            logo.limit = 16;
            const pitchBlock = DummyFlowBlock.createdBlocks["pitchness"];
            const freq = pitchBlock.arg(logo);
            expect(typeof freq).toEqual("number");
        });

        it("should have help text, since its context menu offers Help", () => {
            const help = DummyFlowBlock.createdBlocks["pitchness"].help;
            expect(help).toEqual([
                "The Pitch block returns the strongest frequency, in hertz, detected by the microphone.",
                "documentation",
                ""
            ]);
        });
    });

    describe("LoudnessBlock", () => {
        it("should return computed loudness", () => {
            logo.mic = { connect: jest.fn() };
            logo.volumeAnalyser = null;
            logo.limit = 16;
            const loudnessBlock = DummyFlowBlock.createdBlocks["loudness"];
            const loudness = loudnessBlock.arg(logo);
            expect(typeof loudness).toEqual("number");
        });
    });

    describe("MyClickBlock", () => {
        it("should return a click event string with turtle id", () => {
            activity.turtles.getTurtle = jest.fn(() => ({ id: "T123" }));
            const clickBlock = DummyFlowBlock.createdBlocks["myclick"];
            const ret = clickBlock.arg(logo, turtleIndex);
            expect(ret).toEqual("clickT123");
        });
    });

    describe("MouseYBlock", () => {
        it("should return stage Y position", () => {
            const mouseYBlock = DummyFlowBlock.createdBlocks["mousey"];
            const ret = mouseYBlock.arg(logo, turtleIndex, "blkMY");
            expect(ret).toEqual(dummyStageY());
        });
    });

    describe("ToASCIIBlock", () => {
        it("should convert a number to a character", () => {
            activity.blocks.blockList["blkASCII"] = { connections: [null, "cblkASCII"] };
            activity.blocks.blockList["cblkASCII"] = {};
            logo.parseArg = jest.fn(() => 65);
            const asciiBlock = DummyFlowBlock.createdBlocks["toascii"];
            const ret = asciiBlock.arg(logo, turtleIndex, "blkASCII", 65);
            expect(ret).toEqual("A");
        });
        it("should call errorMsg and return 0 for non-number input", () => {
            activity.blocks.blockList["blkASCII2"] = { connections: [null, "cblkASCII2"] };
            activity.blocks.blockList["cblkASCII2"] = {};
            logo.parseArg = jest.fn(() => "NaN");
            const asciiBlock = DummyFlowBlock.createdBlocks["toascii"];
            const ret = asciiBlock.arg(logo, turtleIndex, "blkASCII2", "NaN");
            expect(activity.errorMsg).toHaveBeenCalledWith("Not a number", "blkASCII2");
            expect(ret).toEqual(0);
        });
        it("should push to statusFields when inStatusMatrix and parent is print", () => {
            activity.blocks.blockList["blkPrint"] = { name: "print" };
            activity.blocks.blockList["blkASCII_print"] = { connections: ["blkPrint", null] };
            logo.inStatusMatrix = true;
            logo.statusFields = [];
            const asciiBlock = DummyFlowBlock.createdBlocks["toascii"];
            asciiBlock.arg(logo, turtleIndex, "blkASCII_print", null);
            expect(logo.statusFields).toContainEqual(["blkASCII_print", "toascii"]);
            logo.inStatusMatrix = false;
        });
        it("should handle detached toascii block in status matrix without throwing", () => {
            activity.blocks.blockList["blkASCII_detached"] = { connections: [null, null] };
            logo.inStatusMatrix = true;
            logo.statusFields = [];
            const asciiBlock = DummyFlowBlock.createdBlocks["toascii"];
            let ret;
            expect(() => {
                ret = asciiBlock.arg(logo, turtleIndex, "blkASCII_detached", null);
            }).not.toThrow();
            expect(ret).toBe("A");
            logo.inStatusMatrix = false;
        });
    });

    describe("KeyboardBlock", () => {
        it("should return the last key code and clear it", () => {
            logo.lastKeyCode = 66;
            activity.getCurrentKeyCode = jest.fn(() => 66);
            activity.clearCurrentKeyCode = jest.fn();
            const keyboardBlock = DummyFlowBlock.createdBlocks["keyboard"];
            const ret = keyboardBlock.arg(logo);
            expect(ret).toEqual(66);
            expect(activity.clearCurrentKeyCode).toHaveBeenCalled();
        });
    });

    describe("TimeBlock", () => {
        it("should return elapsed time in seconds", () => {
            logo.time = new Date().getTime() - 5000;
            const timeBlock = DummyFlowBlock.createdBlocks["time"];
            const ret = timeBlock.arg(logo);
            expect(ret).toBeGreaterThanOrEqual(4.9);
            expect(ret).toBeLessThanOrEqual(5.1);
        });
    });

    describe("MouseXBlock", () => {
        it("should return stage X position", () => {
            const mouseXBlock = DummyFlowBlock.createdBlocks["mousex"];
            const ret = mouseXBlock.arg(logo, turtleIndex, "blkMX");
            expect(ret).toEqual(dummyStageX());
        });
    });

    describe("MouseButtonBlock", () => {
        it("should return stage mouse down state", () => {
            const mouseButtonBlock = DummyFlowBlock.createdBlocks["mousebutton"];
            const ret = mouseButtonBlock.arg(logo);
            expect(ret).toEqual(dummyStageMouseDown());
        });
    });
});
