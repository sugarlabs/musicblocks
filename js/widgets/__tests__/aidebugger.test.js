/**
 * MusicBlocks
 *
 * @author kh-ub-ayb
 *
 * @copyright 2026 kh-ub-ayb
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

const AIDebuggerWidget = require("../aidebugger.js");
const { aiWidgetConsent } = require("../../utils/ai-widget-lifecycle");

// Mock globals
global._ = str => str;
global.announceToScreenReader = jest.fn();
global._THIS_IS_MUSIC_BLOCKS_ = true;

// Polyfill Blob.prototype.text for jsdom if absent
if (typeof Blob !== "undefined" && !Blob.prototype.text) {
    Blob.prototype.text = function () {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(reader.error);
            reader.readAsText(this);
        });
    };
}

describe("AIDebuggerWidget", () => {
    beforeEach(() => {
        // Consent is shared by the AI widgets for the page session, so each
        // test starts from a child who has not agreed yet.
        aiWidgetConsent.given = false;
    });

    afterEach(() => {
        global._THIS_IS_MUSIC_BLOCKS_ = true;
        jest.useRealTimers();
    });

    describe("Constructor", () => {
        test("initializes basic properties", () => {
            const debuggerWidget = new AIDebuggerWidget();

            expect(debuggerWidget.chatHistory).toEqual([]);
            expect(debuggerWidget.promptCount).toBe(0);
            expect(typeof debuggerWidget.conversationId).toBe("string");
            expect(debuggerWidget.conversationId.startsWith("conv_")).toBe(true);

            expect(debuggerWidget.activity).toBeNull();
            expect(debuggerWidget.widgetWindow).toBeNull();
            expect(debuggerWidget.chatLog).toBeNull();
            expect(debuggerWidget.messageInput).toBeNull();
            expect(debuggerWidget.sendButton).toBeNull();
            expect(debuggerWidget._lifecycle.isMounted).toBe(false);
            expect(debuggerWidget._lifecycle.pendingRequests.size).toBe(0);
        });

        test("_generateConversationId returns unique IDs", () => {
            const debuggerWidget = new AIDebuggerWidget();
            const id1 = debuggerWidget._generateConversationId();
            const id2 = debuggerWidget._generateConversationId();

            expect(id1).not.toBe(id2);
            expect(id1.startsWith("conv_")).toBe(true);
        });

        test("_isProcessing starts as false", () => {
            const debuggerWidget = new AIDebuggerWidget();
            expect(debuggerWidget._isProcessing).toBe(false);
        });
    });

    describe("Debugging Helper Methods", () => {
        let debuggerWidget;

        beforeEach(() => {
            debuggerWidget = new AIDebuggerWidget();
        });

        describe("_getNumericValue", () => {
            test("returns null for invalid blockId or blockMap", () => {
                expect(debuggerWidget._getNumericValue(null, {})).toBeNull();
                expect(debuggerWidget._getNumericValue("id1", {})).toBeNull();
            });

            test("returns value for number block (simple)", () => {
                const blockMap = {
                    id1: ["id1", "number"]
                };
                expect(debuggerWidget._getNumericValue("id1", blockMap)).toBe("number");
            });

            test("returns value for number block (array format)", () => {
                const blockMap = {
                    id1: ["id1", ["number", { value: 42 }]]
                };
                expect(debuggerWidget._getNumericValue("id1", blockMap)).toBe(42);
            });

            test("returns null for non-number block", () => {
                const blockMap = {
                    id1: ["id1", ["text", { value: "hello" }]]
                };
                expect(debuggerWidget._getNumericValue("id1", blockMap)).toBeNull();
            });

            test("returns null for number block with no value property", () => {
                const blockMap = {
                    id1: ["id1", ["number", null]]
                };
                expect(debuggerWidget._getNumericValue("id1", blockMap)).toBeUndefined();
            });
        });

        describe("_getTextValue", () => {
            test("returns value for text block", () => {
                const blockMap = {
                    id1: ["id1", ["text", { value: "hello world" }]]
                };
                expect(debuggerWidget._getTextValue("id1", blockMap)).toBe("hello world");
            });

            test("returns null for non-text block", () => {
                const blockMap = {
                    id1: ["id1", ["number", { value: 42 }]]
                };
                expect(debuggerWidget._getTextValue("id1", blockMap)).toBeNull();
            });

            test("returns null for null blockId", () => {
                expect(debuggerWidget._getTextValue(null, {})).toBeNull();
            });

            test("returns null for text block with non-array type", () => {
                const blockMap = {
                    id1: ["id1", "text"]
                };
                expect(debuggerWidget._getTextValue("id1", blockMap)).toBeNull();
            });
        });

        describe("_getDrumName", () => {
            test("returns value for drumname block", () => {
                const blockMap = {
                    id1: ["id1", ["drumname", { value: "snare" }]]
                };
                expect(debuggerWidget._getDrumName("id1", blockMap)).toBe("snare");
            });

            test("returns null for non-drumname block", () => {
                const blockMap = {
                    id1: ["id1", ["number", { value: 42 }]]
                };
                expect(debuggerWidget._getDrumName("id1", blockMap)).toBeNull();
            });

            test("returns null for null blockId", () => {
                expect(debuggerWidget._getDrumName(null, {})).toBeNull();
            });
        });

        describe("_getNamedBoxValue", () => {
            test("returns value for namedbox block", () => {
                const blockMap = {
                    id1: ["id1", ["namedbox", { value: "myVar" }]]
                };
                expect(debuggerWidget._getNamedBoxValue("id1", blockMap)).toBe("myVar");
            });

            test("returns value for namedarg block", () => {
                const blockMap = {
                    id1: ["id1", ["namedarg", { value: "myArg" }]]
                };
                expect(debuggerWidget._getNamedBoxValue("id1", blockMap)).toBe("myArg");
            });

            test("returns null for non-namedbox block", () => {
                const blockMap = {
                    id1: ["id1", ["text", { value: "hello" }]]
                };
                expect(debuggerWidget._getNamedBoxValue("id1", blockMap)).toBeNull();
            });

            test("returns null for null blockId", () => {
                expect(debuggerWidget._getNamedBoxValue(null, {})).toBeNull();
            });
        });

        describe("_isBase64Data", () => {
            test("flags valid base64 image prefixes correctly", () => {
                expect(debuggerWidget._isBase64Data("data:image/png;base64,iVBORw0K")).toBe(true);
                expect(debuggerWidget._isBase64Data("data:audio/mp3;base64,SUQzBAA")).toBe(true);
            });

            test("flags invalid base64 prefixes correctly", () => {
                expect(debuggerWidget._isBase64Data("data:text/html;base64,PGh0bWw+")).toBe(false);
                expect(debuggerWidget._isBase64Data("https://example.com/image.png")).toBe(false);
                expect(debuggerWidget._isBase64Data(12345)).toBe(false);
                expect(debuggerWidget._isBase64Data(null)).toBe(false);
            });

            test("handles empty string", () => {
                expect(debuggerWidget._isBase64Data("")).toBe(false);
            });

            test("handles undefined", () => {
                expect(debuggerWidget._isBase64Data(undefined)).toBe(false);
            });

            test("recognizes various image formats", () => {
                expect(debuggerWidget._isBase64Data("data:image/jpeg;base64,/9j/4A")).toBe(true);
                expect(debuggerWidget._isBase64Data("data:image/svg+xml;base64,PHN2")).toBe(true);
                expect(debuggerWidget._isBase64Data("data:image/gif;base64,R0lGOD")).toBe(true);
            });

            test("recognizes audio formats", () => {
                expect(debuggerWidget._isBase64Data("data:audio/wav;base64,UklGR")).toBe(true);
                expect(debuggerWidget._isBase64Data("data:audio/ogg;base64,T2dnUw")).toBe(true);
            });
        });

        describe("_getBlockRepresentation", () => {
            test("formats basic action block", () => {
                const blockMap = {
                    action1: ["action1", ["action", null], [null, "action_name"]],
                    action_name: ["action_name", ["text", { value: "Jump" }]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "action",
                    null,
                    blockMap["action1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe('Action: "Jump"');
            });

            test("formats forward block", () => {
                const blockMap = {
                    forward1: ["forward1", ["forward", null], [null, "dist"]],
                    dist: ["dist", ["number", { value: 100 }]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "forward",
                    null,
                    blockMap["forward1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe("Move Forward → 100 Steps");
            });

            test("formats setmasterbpm2 block", () => {
                const blockMap = {
                    bpm1: ["bpm1", ["setmasterbpm2", null], null, [null, "val"]],
                    val: ["val", ["number", { value: 120 }]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "setmasterbpm2",
                    null,
                    blockMap["bpm1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe("Set Master BPM → 120 BPM");
            });

            test("formats back block", () => {
                const blockMap = {
                    back1: ["back1", ["back", null], [null, "dist"]],
                    dist: ["dist", ["number", { value: 50 }]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "back",
                    null,
                    blockMap["back1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe("Move Backward → 50 Steps");
            });

            test("formats right block", () => {
                const blockMap = {
                    right1: ["right1", ["right", null], [null, "angle"]],
                    angle: ["angle", ["number", { value: 90 }]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "right",
                    null,
                    blockMap["right1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe("Rotate Right → 90°");
            });

            test("formats left block", () => {
                const blockMap = {
                    left1: ["left1", ["left", null], [null, "angle"]],
                    angle: ["angle", ["number", { value: 45 }]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "left",
                    null,
                    blockMap["left1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe("Rotate Left → 45°");
            });

            test("formats forever block", () => {
                const blockMap = {
                    forever1: ["forever1", ["forever", null], [null]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "forever",
                    null,
                    blockMap["forever1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe("Forever Loop (Repeats Indefinitely)");
            });

            test("formats penup block", () => {
                const blockMap = {
                    penup1: ["penup1", ["penup", null], [null]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "penup",
                    null,
                    blockMap["penup1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe("Pen Up (Lifts Pen from Canvas)");
            });

            test("formats pendown block", () => {
                const blockMap = {
                    pd1: ["pd1", ["pendown", null], [null]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "pendown",
                    null,
                    blockMap["pd1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe("Pen Down");
            });

            test("formats newnote block", () => {
                const blockMap = {
                    note1: ["note1", ["newnote", null], [null]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "newnote",
                    null,
                    blockMap["note1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe("Note");
            });

            test("formats playdrum block", () => {
                const blockMap = {
                    pd1: ["pd1", ["playdrum", null], [null, "drum"]],
                    drum: ["drum", ["drumname", { value: "kick drum" }]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "playdrum",
                    null,
                    blockMap["pd1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe("Play Drum → kick drum");
            });

            test("formats setheading block", () => {
                const blockMap = {
                    sh1: ["sh1", ["setheading", null], [null, "h"]],
                    h: ["h", ["number", { value: 180 }]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "setheading",
                    null,
                    blockMap["sh1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe("Set Heading → 180°");
            });

            test("formats text block", () => {
                const blockMap = {
                    t1: ["t1", ["text", { value: "hello" }], [null]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "text",
                    { value: "hello" },
                    blockMap["t1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe('"hello"');
            });

            test("formats nameddo block", () => {
                const blockMap = {
                    nd1: ["nd1", ["nameddo", { value: "myAction" }], [null]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "nameddo",
                    { value: "myAction" },
                    blockMap["nd1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe('Do action --> "myAction"');
            });

            test("formats storein2 block", () => {
                const blockMap = {
                    s1: ["s1", ["storein2", { value: "counter" }], [null, "val"]],
                    val: ["val", ["number", { value: 5 }]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "storein2",
                    { value: "counter" },
                    blockMap["s1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe('Store Variable "counter" → 5');
            });

            test("formats namedbox block", () => {
                const blockMap = {
                    nb1: ["nb1", ["namedbox", { value: "x" }], [null]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "namedbox",
                    { value: "x" },
                    blockMap["nb1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe('Variable: "x"');
            });

            test("formats solfege block returns null", () => {
                const blockMap = {
                    sol1: ["sol1", ["solfege", { value: "do" }], [null]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "solfege",
                    { value: "do" },
                    blockMap["sol1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBeNull();
            });

            test("formats settransposition block", () => {
                const blockMap = {
                    st1: ["st1", ["settransposition", null], [null, "val"]],
                    val: ["val", ["number", { value: 2 }]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "settransposition",
                    null,
                    blockMap["st1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe("Set Transposition --> 2");
            });

            test("formats unknown block with value", () => {
                const blockMap = {
                    u1: ["u1", ["customblock", { value: 99 }], [null]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "customblock",
                    { value: 99 },
                    blockMap["u1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe("customblock: 99");
            });

            test("formats unknown block without value", () => {
                const blockMap = {
                    u1: ["u1", ["myblock", null], [null]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "myblock",
                    null,
                    blockMap["u1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe("Myblock");
            });

            test("formats repeat block with numeric count", () => {
                const blockMap = {
                    r1: ["r1", ["repeat", null], [null, "cnt", null]],
                    cnt: ["cnt", ["number", { value: 4 }]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "repeat",
                    null,
                    blockMap["r1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe("Repeat (4) Times");
            });

            test("formats divide block as duration in newnote context", () => {
                const blockMap = {
                    d1: ["d1", ["divide", null], [null, "num", "den"]],
                    num: ["num", ["number", { value: 1 }]],
                    den: ["den", ["number", { value: 4 }]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "divide",
                    null,
                    blockMap["d1"],
                    blockMap,
                    1,
                    false,
                    "newnote"
                );
                expect(result).toBe("Duration --> 1/4 = 0.25");
            });

            test("formats divide block standalone", () => {
                const blockMap = {
                    d1: ["d1", ["divide", null], [null, "num", "den"]],
                    num: ["num", ["number", { value: 3 }]],
                    den: ["den", ["number", { value: 2 }]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "divide",
                    null,
                    blockMap["d1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe("Divide Block --> 3/2 = 1.50");
            });

            test("formats plus block", () => {
                const blockMap = {
                    p1: ["p1", ["plus", null], [null, "a", "b"]],
                    a: ["a", ["number", { value: 3 }]],
                    b: ["b", ["number", { value: 7 }]]
                };
                const result = debuggerWidget._getBlockRepresentation(
                    "plus",
                    null,
                    blockMap["p1"],
                    blockMap,
                    1,
                    false,
                    null
                );
                expect(result).toBe("Add --> 3 + 7 = 10.00");
            });

            test.each([
                [
                    "setmasterbpm2",
                    ["bpm", ["setmasterbpm2", null], [null, "zero"]],
                    null,
                    "Set Master BPM → 0 BPM"
                ],
                [
                    "divide numerator",
                    ["divide", ["divide", null], [null, "zero", "four"]],
                    null,
                    "Divide Block --> 0/4 = 0.00"
                ],
                [
                    "newnote duration",
                    ["divide", ["divide", null], [null, "zero", "four"]],
                    "newnote",
                    "Duration --> 0/4 = 0.00"
                ],
                [
                    "divide denominator",
                    ["divide", ["divide", null], [null, "four", "zero"]],
                    null,
                    "Divide Block --> 4/0 = ?"
                ],
                [
                    "repeat",
                    ["repeat", ["repeat", null], [null, "zero", null]],
                    null,
                    "Repeat (0) Times"
                ],
                [
                    "forward",
                    ["forward", ["forward", null], [null, "zero"]],
                    null,
                    "Move Forward → 0 Steps"
                ],
                ["back", ["back", ["back", null], [null, "zero"]], null, "Move Backward → 0 Steps"],
                ["right", ["right", ["right", null], [null, "zero"]], null, "Rotate Right → 0°"],
                ["left", ["left", ["left", null], [null, "zero"]], null, "Rotate Left → 0°"],
                ["show", ["show", ["show", null], [null, null, "zero"]], null, "Show Number: 0"],
                [
                    "increment",
                    ["increment", ["increment", null], [null, "zero", "zero"]],
                    null,
                    "Increment --> Color: 0, Amount: 0"
                ],
                [
                    "arc",
                    ["arc", ["arc", null], [null, null, "zero", "zero"]],
                    null,
                    "Draw Arc --> Angle: 0°, Radius: 0"
                ],
                [
                    "plus",
                    ["plus", ["plus", null], [null, "zero", "zero"]],
                    null,
                    "Add --> 0 + 0 = 0.00"
                ],
                [
                    "pitch",
                    ["pitch", ["pitch", null], [null, "solfege", "zero"]],
                    null,
                    "Pitch --> Solfege: do, Octave: 0"
                ],
                [
                    "settransposition",
                    ["settransposition", ["settransposition", null], [null, "zero"]],
                    null,
                    "Set Transposition --> 0"
                ]
            ])("preserves zero in %s block output", (label, block, parentBlockType, expected) => {
                const blockType = block[1][0];
                const blockMap = {
                    [block[0]]: block,
                    zero: ["zero", ["number", { value: 0 }]],
                    four: ["four", ["number", { value: 4 }]],
                    solfege: ["solfege", ["solfege", { value: "do" }]]
                };

                expect(
                    debuggerWidget._getBlockRepresentation(
                        blockType,
                        null,
                        block,
                        blockMap,
                        1,
                        false,
                        parentBlockType
                    )
                ).toBe(expected);
            });
        });
    });

    describe("_convertProjectToLLMFormat", () => {
        let debuggerWidget;

        beforeEach(() => {
            debuggerWidget = new AIDebuggerWidget();
        });

        test("returns error for non-array input", () => {
            expect(debuggerWidget._convertProjectToLLMFormat("not an array")).toBe(
                "Invalid JSON format: Expected a list at the root."
            );
        });

        test("returns warning for empty array", () => {
            expect(debuggerWidget._convertProjectToLLMFormat([])).toBe(
                "Warning: No blocks found in input!"
            );
        });

        test("processes a simple project with a forward block", () => {
            const projectData = [
                [
                    0,
                    [
                        "start",
                        {
                            id: 0,
                            xcor: 0,
                            ycor: 0,
                            heading: 0,
                            color: 0,
                            shade: 50,
                            pensize: 5,
                            grey: 100
                        }
                    ],
                    100,
                    100,
                    [null, 1, null]
                ],
                [1, ["forward", null], 0, 0, [0, 2, null]],
                [2, ["number", { value: 100 }], 0, 0, [1]]
            ];
            const result = debuggerWidget._convertProjectToLLMFormat(projectData);
            expect(result).toContain("Start of Project");
            expect(result).toContain("Start Block");
            expect(result).toContain("Move Forward → 100 Steps");
        });
    });

    describe("_addMessageToUI", () => {
        let debuggerWidget;

        beforeEach(() => {
            debuggerWidget = new AIDebuggerWidget();
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget.widgetWindow = {};
            debuggerWidget._lifecycle.isMounted = true;
        });

        test("adds user message with correct styling", () => {
            const msg = {
                type: "user",
                content: "Hello",
                timestamp: new Date().toISOString()
            };
            debuggerWidget._addMessageToUI(msg);
            const added = debuggerWidget.chatLog.children[0];
            expect(added).toBeDefined();
            expect(added.style.alignSelf).toBe("flex-end");
            expect(added.className).toContain("aidebugger-message-user");
        });

        test("adds bot message with correct styling", () => {
            const msg = {
                type: "bot",
                content: "Hi there",
                timestamp: new Date().toISOString()
            };
            debuggerWidget._addMessageToUI(msg);
            const added = debuggerWidget.chatLog.children[0];
            expect(added.style.alignSelf).toBe("flex-start");
        });

        test("adds system message with correct styling", () => {
            const msg = {
                type: "system",
                content: "System notice",
                timestamp: new Date().toISOString()
            };
            debuggerWidget._addMessageToUI(msg);
            const added = debuggerWidget.chatLog.children[0];
            expect(added.style.alignSelf).toBe("center");
            expect(added.style.fontStyle).toBe("italic");
        });
    });

    describe("_sendMessage", () => {
        let debuggerWidget;

        beforeEach(() => {
            debuggerWidget = new AIDebuggerWidget();
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget.messageInput = document.createElement("input");
            debuggerWidget.widgetWindow = {};
            debuggerWidget._lifecycle.isMounted = true;
            debuggerWidget._sendToBackend = jest.fn();
            debuggerWidget._updateMessageCount = jest.fn();
            debuggerWidget._lifecycle.giveConsent();
        });

        test("does nothing with empty input", () => {
            debuggerWidget.messageInput.value = "   ";
            debuggerWidget._sendMessage();
            expect(debuggerWidget.chatHistory).toHaveLength(0);
        });

        test("does nothing when processing", () => {
            debuggerWidget.messageInput.value = "Hello";
            debuggerWidget._isProcessing = true;
            debuggerWidget._sendMessage();
            expect(debuggerWidget.chatHistory).toHaveLength(0);
        });

        test("shows consent banner and does not send message if consent not given", () => {
            aiWidgetConsent.given = false;
            debuggerWidget.messageInput.value = "Hello AI";
            debuggerWidget._showConsentBanner = jest.fn();
            debuggerWidget._sendMessage();
            expect(debuggerWidget.chatHistory).toHaveLength(0);
            expect(debuggerWidget._showConsentBanner).toHaveBeenCalled();
            expect(debuggerWidget._sendToBackend).not.toHaveBeenCalled();
        });

        test("sends the waiting message once consent is given", () => {
            aiWidgetConsent.given = false;
            debuggerWidget.messageInput.value = "Hello AI";
            debuggerWidget._showConsentBanner = jest.fn();
            debuggerWidget._sendMessage();

            debuggerWidget._lifecycle.giveConsent();
            debuggerWidget._showConsentBanner.mock.calls[0][0]();
            expect(debuggerWidget.chatHistory).toHaveLength(1);
            expect(debuggerWidget._sendToBackend).toHaveBeenCalledWith("Hello AI");
        });

        test("sends message and clears input", () => {
            debuggerWidget.messageInput.value = "Hello AI";
            debuggerWidget._lifecycle.giveConsent();
            debuggerWidget._sendMessage();
            expect(debuggerWidget.chatHistory).toHaveLength(1);
            expect(debuggerWidget.chatHistory[0].type).toBe("user");
            expect(debuggerWidget.chatHistory[0].content).toBe("Hello AI");
            expect(debuggerWidget.messageInput.value).toBe("");
            expect(debuggerWidget._isProcessing).toBe(true);
            expect(debuggerWidget._sendToBackend).toHaveBeenCalledWith("Hello AI");
        });
    });

    describe("_resetConversation", () => {
        let debuggerWidget;

        beforeEach(() => {
            debuggerWidget = new AIDebuggerWidget();
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget.activity = { textMsg: jest.fn(), prepareExport: jest.fn(() => "[]") };
            debuggerWidget._loadProjectAndInitialize = jest.fn();
            debuggerWidget._updateMessageCount = jest.fn();
        });

        test("resets chat history and prompt count", () => {
            debuggerWidget.chatHistory = [{ type: "user", content: "test" }];
            debuggerWidget.promptCount = 5;
            debuggerWidget._lifecycle.giveConsent();
            const oldId = debuggerWidget.conversationId;

            debuggerWidget._resetConversation();

            expect(debuggerWidget.chatHistory).toEqual([]);
            expect(debuggerWidget.promptCount).toBe(0);
            expect(debuggerWidget.conversationId).not.toBe(oldId);
            expect(debuggerWidget._loadProjectAndInitialize).toHaveBeenCalled();
        });

        test("sends nothing on reset before consent", () => {
            aiWidgetConsent.given = false;
            debuggerWidget._showStart = jest.fn();

            debuggerWidget._resetConversation();

            expect(debuggerWidget._loadProjectAndInitialize).not.toHaveBeenCalled();
            expect(debuggerWidget._showStart).toHaveBeenCalled();
        });
    });

    describe("_showTypingIndicator and _hideTypingIndicator", () => {
        let debuggerWidget;

        beforeEach(() => {
            debuggerWidget = new AIDebuggerWidget();
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget.widgetWindow = {};
            debuggerWidget._lifecycle.isMounted = true;
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        test("shows and hides typing indicator", () => {
            debuggerWidget._showTypingIndicator();
            expect(debuggerWidget.chatLog.querySelectorAll(".typing-indicator").length).toBe(1);

            debuggerWidget._hideTypingIndicator();
            expect(debuggerWidget.chatLog.querySelectorAll(".typing-indicator").length).toBe(0);
        });

        test("animates typing indicator dots over time", () => {
            jest.useFakeTimers();
            debuggerWidget._showTypingIndicator();
            const indicator = debuggerWidget.chatLog.querySelector(".typing-indicator");
            expect(indicator.textContent).toBe("Debugger is typing...");

            jest.advanceTimersByTime(500);
            expect(indicator.textContent).toBe("Debugger is typing.");

            jest.advanceTimersByTime(500);
            expect(indicator.textContent).toBe("Debugger is typing..");

            debuggerWidget._hideTypingIndicator();
            expect(jest.getTimerCount()).toBe(0);
            jest.useRealTimers();
        });
    });

    describe("Async lifecycle handling", () => {
        let debuggerWidget;
        let mockWidgetWindow;
        let mockActivity;

        beforeEach(() => {
            document.body.innerHTML = "";
            jest.clearAllMocks();

            const widgetBody = document.createElement("div");
            mockWidgetWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                onclose: null,
                onmaximize: null,
                addButton: jest.fn(() => document.createElement("button")),
                getWidgetBody: jest.fn(() => widgetBody),
                sendToCenter: jest.fn(),
                destroy: jest.fn()
            };
            window.widgetWindows = {
                windowFor: jest.fn(() => mockWidgetWindow)
            };

            mockActivity = {
                isInputON: false,
                textMsg: jest.fn(),
                prepareExport: jest.fn(() => "[]")
            };

            global.fetch = jest.fn();
            debuggerWidget = new AIDebuggerWidget();
        });

        test("announces Debugger opened on init", () => {
            jest.spyOn(debuggerWidget, "_showConsentBanner").mockImplementation(() => {});

            debuggerWidget.init(mockActivity);

            expect(announceToScreenReader).toHaveBeenCalledWith("Debugger opened");
        });

        test("announces Debugger closed on onclose", () => {
            jest.spyOn(debuggerWidget, "_showConsentBanner").mockImplementation(() => {});

            debuggerWidget.init(mockActivity);
            announceToScreenReader.mockClear();

            mockWidgetWindow.onclose();

            expect(announceToScreenReader).toHaveBeenCalledWith("Debugger closed");
        });

        test("init aborts pending requests on close", () => {
            jest.spyOn(debuggerWidget, "_showConsentBanner").mockImplementation(() => {});

            debuggerWidget.init(mockActivity);

            const abortSpy = jest.fn();
            debuggerWidget._lifecycle.pendingRequests.add({ abort: abortSpy });
            mockWidgetWindow.onclose();

            expect(debuggerWidget._lifecycle.isMounted).toBe(false);
            expect(abortSpy).toHaveBeenCalled();
            expect(mockWidgetWindow.destroy).toHaveBeenCalled();
            expect(mockActivity.isInputON).toBe(false);
        });

        test("_sendMessage skips after the widget is closed", () => {
            debuggerWidget.activity = mockActivity;
            debuggerWidget.widgetWindow = mockWidgetWindow;
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget.messageInput = document.createElement("input");
            debuggerWidget.messageInput.value = "Help me debug";
            debuggerWidget._lifecycle.isMounted = false;
            debuggerWidget._lifecycle.giveConsent();

            const sendSpy = jest.spyOn(debuggerWidget, "_sendToBackend");

            debuggerWidget._sendMessage();

            expect(debuggerWidget.chatHistory).toEqual([]);
            expect(sendSpy).not.toHaveBeenCalled();
        });

        test("_sendToBackend ignores late responses after widget unmount", async () => {
            debuggerWidget.activity = mockActivity;
            debuggerWidget.widgetWindow = mockWidgetWindow;
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget.messageInput = document.createElement("input");
            debuggerWidget._lifecycle.isMounted = true;

            let resolveFetch;
            global.fetch.mockImplementation(
                () =>
                    new Promise(resolve => {
                        resolveFetch = resolve;
                    })
            );

            debuggerWidget._sendToBackend("Why is this broken?");
            debuggerWidget._lifecycle.isMounted = false;

            resolveFetch({
                ok: true,
                json: jest.fn().mockResolvedValue({ response: "Late reply" })
            });

            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();

            expect(debuggerWidget.chatHistory).toEqual([]);
        });

        test("_sendToBackend leaves a reopened widget untouched", async () => {
            debuggerWidget.activity = mockActivity;
            debuggerWidget.widgetWindow = mockWidgetWindow;
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget.messageInput = document.createElement("input");
            debuggerWidget._lifecycle.mount();

            let resolveFetch;
            global.fetch.mockImplementation(
                () =>
                    new Promise(resolve => {
                        resolveFetch = resolve;
                    })
            );

            debuggerWidget._sendToBackend("Why is this broken?");

            // Closed and opened again before the response arrives.
            debuggerWidget._lifecycle.unmount();
            debuggerWidget._lifecycle.mount();
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget._isProcessing = true;

            resolveFetch({
                ok: true,
                json: jest.fn().mockResolvedValue({ response: "Late reply" })
            });

            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();

            expect(debuggerWidget.chatHistory).toEqual([]);
            expect(debuggerWidget.chatLog.children.length).toBe(0);
            expect(debuggerWidget._isProcessing).toBe(true);
        });

        test("_initializeBackendWithProject ignores late responses after widget unmount", async () => {
            debuggerWidget.activity = mockActivity;
            debuggerWidget.widgetWindow = mockWidgetWindow;
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget.messageInput = document.createElement("input");
            debuggerWidget._lifecycle.isMounted = true;

            let resolveFetch;
            global.fetch.mockImplementation(
                () =>
                    new Promise(resolve => {
                        resolveFetch = resolve;
                    })
            );

            debuggerWidget._initializeBackendWithProject("[]");
            debuggerWidget._lifecycle.isMounted = false;

            resolveFetch({ ok: true, json: jest.fn().mockResolvedValue({ response: "Analysis" }) });

            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();

            expect(debuggerWidget.chatHistory).toEqual([]);
        });

        test("_resetConversation aborts pending work before reinitializing", () => {
            debuggerWidget.activity = mockActivity;
            debuggerWidget.widgetWindow = mockWidgetWindow;
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget._lifecycle.isMounted = true;
            debuggerWidget.chatHistory = [{ type: "user", content: "hello" }];
            debuggerWidget.promptCount = 3;
            debuggerWidget._lifecycle.giveConsent();

            const abortSpy = jest.fn();
            debuggerWidget._lifecycle.pendingRequests.add({ abort: abortSpy });
            const loadSpy = jest
                .spyOn(debuggerWidget, "_loadProjectAndInitialize")
                .mockImplementation(() => {});

            debuggerWidget._resetConversation();

            expect(abortSpy).toHaveBeenCalled();
            expect(debuggerWidget.chatHistory).toEqual([]);
            expect(debuggerWidget.promptCount).toBe(0);
            expect(loadSpy).toHaveBeenCalled();
        });

        test("reset keeps the replacement typing indicator when the aborted request settles", async () => {
            debuggerWidget.activity = mockActivity;
            debuggerWidget.widgetWindow = mockWidgetWindow;
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget.messageInput = document.createElement("input");
            debuggerWidget._lifecycle.isMounted = true;
            debuggerWidget._lifecycle.giveConsent();

            let resolveFirst;
            global.fetch.mockImplementation(() => {
                if (resolveFirst) {
                    return Promise.resolve({
                        ok: true,
                        json: jest.fn().mockResolvedValue({ response: "Replacement" })
                    });
                }

                return new Promise(resolve => {
                    resolveFirst = resolve;
                });
            });

            debuggerWidget._sendToBackend("Waiting message");
            debuggerWidget._resetConversation();

            const indicators = debuggerWidget.chatLog.querySelectorAll(".typing-indicator");
            expect(indicators.length).toBe(1);

            resolveFirst({
                ok: true,
                json: jest.fn().mockResolvedValue({ response: "Aborted reply" })
            });

            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();

            expect(debuggerWidget.chatLog.querySelectorAll(".typing-indicator").length).toBe(1);
        });

        test("_addMessageToUI returns early if widget is not active", () => {
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget.widgetWindow = null;
            debuggerWidget._lifecycle.isMounted = false;
            debuggerWidget._addMessageToUI({ type: "user", content: "test" });
            expect(debuggerWidget.chatLog.children.length).toBe(0);
        });

        test("_showTypingIndicator returns null if widget is not active", () => {
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget.widgetWindow = null;
            debuggerWidget._lifecycle.isMounted = false;
            expect(debuggerWidget._showTypingIndicator()).toBeNull();
        });

        test("_hideTypingIndicator and _removeTypingIndicator return early if chatLog is missing", () => {
            debuggerWidget.chatLog = null;
            expect(() => debuggerWidget._hideTypingIndicator()).not.toThrow();
            expect(() => debuggerWidget._removeTypingIndicator(null)).not.toThrow();
        });

        test("_removeTypingIndicator preserves other indicators when removing a specific one", () => {
            debuggerWidget.chatLog = document.createElement("div");
            const ind1 = document.createElement("div");
            ind1.className = "typing-indicator";
            const ind2 = document.createElement("div");
            ind2.className = "typing-indicator";
            debuggerWidget.chatLog.appendChild(ind1);
            debuggerWidget.chatLog.appendChild(ind2);

            debuggerWidget._removeTypingIndicator(ind1);
            expect(debuggerWidget.chatLog.contains(ind1)).toBe(false);
            expect(debuggerWidget.chatLog.contains(ind2)).toBe(true);
        });

        test("_sendToBackend ignores network error when widget is unmounted", async () => {
            debuggerWidget.activity = mockActivity;
            debuggerWidget.widgetWindow = mockWidgetWindow;
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget._lifecycle.mount();

            let rejectFetch;
            global.fetch.mockImplementation(
                () =>
                    new Promise((_, reject) => {
                        rejectFetch = reject;
                    })
            );

            debuggerWidget._sendToBackend("prompt");
            debuggerWidget._lifecycle.unmount();

            rejectFetch(new Error("Network failed"));

            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();

            expect(debuggerWidget.chatHistory).toEqual([]);
        });

        test("_initializeBackendWithProject ignores error when widget is unmounted", async () => {
            debuggerWidget.activity = mockActivity;
            debuggerWidget.widgetWindow = mockWidgetWindow;
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget._lifecycle.mount();

            let rejectFetch;
            global.fetch.mockImplementation(
                () =>
                    new Promise((_, reject) => {
                        rejectFetch = reject;
                    })
            );

            debuggerWidget._initializeBackendWithProject("[]");
            debuggerWidget._lifecycle.unmount();

            rejectFetch(new Error("Init failed"));

            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();

            expect(debuggerWidget.chatHistory).toEqual([]);
        });
    });

    describe("_clearChat", () => {
        let debuggerWidget;

        beforeEach(() => {
            debuggerWidget = new AIDebuggerWidget();
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget.activity = { textMsg: jest.fn() };
        });

        test("clears the chat log", () => {
            const child = document.createElement("div");
            debuggerWidget.chatLog.appendChild(child);
            expect(debuggerWidget.chatLog.children.length).toBe(1);

            debuggerWidget._clearChat();
            expect(debuggerWidget.chatLog.children.length).toBe(0);
            expect(debuggerWidget.activity.textMsg).toHaveBeenCalledWith("Chat cleared.");
        });
    });

    describe("_exportChat", () => {
        let debuggerWidget;
        let originalCreateObjectURL;
        let originalRevokeObjectURL;
        let createElementSpy;
        let clickMock;

        beforeEach(() => {
            debuggerWidget = new AIDebuggerWidget();
            debuggerWidget.activity = {
                textMsg: jest.fn(),
                prepareExport: jest.fn(() => "[]")
            };

            originalCreateObjectURL = global.URL.createObjectURL;
            originalRevokeObjectURL = global.URL.revokeObjectURL;
            global.URL.createObjectURL = jest.fn(() => "blob:mock-export-url");
            global.URL.revokeObjectURL = jest.fn();

            clickMock = jest.fn();
            const originalCreateElement = document.createElement.bind(document);
            createElementSpy = jest.spyOn(document, "createElement").mockImplementation(tag => {
                const el = originalCreateElement(tag);
                if (tag === "a") {
                    el.click = clickMock;
                }
                return el;
            });
        });

        afterEach(() => {
            createElementSpy.mockRestore();
            global.URL.createObjectURL = originalCreateObjectURL;
            global.URL.revokeObjectURL = originalRevokeObjectURL;
            global._THIS_IS_MUSIC_BLOCKS_ = true;
        });

        test("shows message when no conversation to export", () => {
            debuggerWidget.chatHistory = [];
            debuggerWidget._exportChat();
            expect(debuggerWidget.activity.textMsg).toHaveBeenCalledWith(
                "No conversation to export."
            );
        });

        test("exports full chat history and project representation when messages exist", async () => {
            debuggerWidget.chatHistory = [
                { type: "user", content: "How does repeat work?" },
                { type: "bot", content: "Repeat repeats blocks." }
            ];
            debuggerWidget.activity.prepareExport = jest.fn(() =>
                JSON.stringify([
                    ["b1", "start", null, null, ["b2"]],
                    ["b2", "forward", null, null, []]
                ])
            );

            debuggerWidget._exportChat();

            expect(global.URL.createObjectURL).toHaveBeenCalled();
            expect(clickMock).toHaveBeenCalled();
            expect(global.URL.revokeObjectURL).toHaveBeenCalledWith("blob:mock-export-url");
            expect(debuggerWidget.activity.textMsg).toHaveBeenCalledWith(
                "Chat exported successfully."
            );

            const blob = global.URL.createObjectURL.mock.calls[0][0];
            expect(blob).toBeInstanceOf(Blob);
            expect(blob.type).toBe("text/plain");
            const text = await blob.text();
            expect(text).toContain("Music Blocks Debugger Chat Export\n");
            expect(text).toContain("Generated at: ");
            expect(text).toContain("Project Code (Human Readable Format):\n");
            expect(text).toContain("Chat History:\n\n");
            expect(text).toContain("User:\nHow does repeat work?\n\n");
            expect(text).toContain("Music Blocks Debugger:\nRepeat repeats blocks.\n\n");
        });

        test("handles prepareExport JSON parse error during chat export gracefully", async () => {
            debuggerWidget.chatHistory = [{ type: "user", content: "Hello" }];
            debuggerWidget.activity.prepareExport = jest.fn(() => "invalid json {{");

            debuggerWidget._exportChat();

            expect(debuggerWidget.activity.textMsg).toHaveBeenCalledWith(
                "Chat exported successfully."
            );

            const blob = global.URL.createObjectURL.mock.calls[0][0];
            expect(blob).toBeInstanceOf(Blob);
            expect(blob.type).toBe("text/plain");
            const text = await blob.text();
            expect(text).toContain("Could not convert project to readable format");
            expect(text).toContain("User:\nHello\n\n");
        });

        test("handles prepareExport exception during chat export gracefully", async () => {
            debuggerWidget.chatHistory = [{ type: "user", content: "Hello" }];
            debuggerWidget.activity.prepareExport = jest.fn(() => {
                throw new Error("Export failed");
            });

            debuggerWidget._exportChat();

            expect(debuggerWidget.activity.textMsg).toHaveBeenCalledWith(
                "Debugger error: Could not retrieve project data for export."
            );
            expect(debuggerWidget.activity.textMsg).toHaveBeenCalledWith(
                "Chat exported successfully."
            );

            const blob = global.URL.createObjectURL.mock.calls[0][0];
            expect(blob).toBeInstanceOf(Blob);
            expect(blob.type).toBe("text/plain");
            const text = await blob.text();
            expect(text).toContain("Could not convert project to readable format");
            expect(text).toContain("User:\nHello\n\n");
        });

        test("exports using Turtle Blocks branding when _THIS_IS_MUSIC_BLOCKS_ is false", async () => {
            global._THIS_IS_MUSIC_BLOCKS_ = false;
            debuggerWidget.chatHistory = [
                { type: "user", content: "Hi" },
                { type: "bot", content: "Hello Turtle" }
            ];

            debuggerWidget._exportChat();

            expect(debuggerWidget.activity.textMsg).toHaveBeenCalledWith(
                "Chat exported successfully."
            );

            const blob = global.URL.createObjectURL.mock.calls[0][0];
            expect(blob).toBeInstanceOf(Blob);
            expect(blob.type).toBe("text/plain");
            const text = await blob.text();
            expect(text).toContain("Turtle Blocks Debugger Chat Export\n");
            expect(text).toContain("User:\nHi\n\n");
            expect(text).toContain("Turtle Blocks Debugger:\nHello Turtle\n\n");
        });
    });

    describe("Backend URL and Hostname Resolution", () => {
        test("resolves localhost backend URL", () => {
            const w = new AIDebuggerWidget();
            w.chatLog = document.createElement("div");
            w._showConsentBanner();
            expect(w.chatLog.querySelector("strong").textContent).toBe("http://localhost:8000");
        });
    });

    describe("init and Widget Window Lifecycle", () => {
        let debuggerWidget;
        let mockActivity;
        let mockWidgetWindow;
        let originalWidgetWindows;

        beforeEach(() => {
            mockActivity = {
                isInputON: false,
                textMsg: jest.fn(),
                prepareExport: jest.fn(() => "[]")
            };

            const body = document.createElement("div");
            let maximized = false;
            mockWidgetWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                destroy: jest.fn(),
                sendToCenter: jest.fn(),
                isMaximized: jest.fn(() => maximized),
                setMaximized: val => {
                    maximized = val;
                },
                getWidgetBody: jest.fn(() => body),
                addButton: jest.fn((icon, size, title) => {
                    const btn = document.createElement("button");
                    btn.title = title;
                    return btn;
                }),
                onclose: null,
                onmaximize: null
            };

            originalWidgetWindows = window.widgetWindows;
            window.widgetWindows = {
                windowFor: jest.fn(() => mockWidgetWindow),
                _handleWindowResize: jest.fn()
            };

            debuggerWidget = new AIDebuggerWidget();
        });

        afterEach(() => {
            window.widgetWindows = originalWidgetWindows;
            global._THIS_IS_MUSIC_BLOCKS_ = true;
        });

        test("initializes window, sets dimensions, event handlers, and buttons", () => {
            debuggerWidget.init(mockActivity);

            expect(mockActivity.isInputON).toBe(true);
            expect(window.widgetWindows.windowFor).toHaveBeenCalledWith(debuggerWidget, "Debugger");
            expect(mockWidgetWindow.clear).toHaveBeenCalled();
            expect(mockWidgetWindow.show).toHaveBeenCalled();
            expect(mockWidgetWindow.sendToCenter).toHaveBeenCalled();
            expect(window.widgetWindows._handleWindowResize).toHaveBeenCalledWith(mockWidgetWindow);
            expect(mockActivity.textMsg).toHaveBeenCalledWith("Debugger initialized");

            expect(mockWidgetWindow.getWidgetBody().style.width).toBe("900px");
            expect(mockWidgetWindow.getWidgetBody().style.height).toBe("600px");
            expect(mockWidgetWindow.getWidgetBody().style.maxWidth).toBe("calc(100vw - 32px)");
            expect(mockWidgetWindow.getWidgetBody().style.maxHeight).toBe("calc(100vh - 113px)");
            expect(typeof mockWidgetWindow.onresize).toBe("function");

            window.widgetWindows._getToolbarBottom = () => 112;
            mockWidgetWindow.onresize();
            expect(mockWidgetWindow.getWidgetBody().style.maxHeight).toBe("calc(100vh - 161px)");
            expect(debuggerWidget.messageInput.style.minWidth).toBe("0");
            expect(
                debuggerWidget.messageInput.parentElement.nextElementSibling.style.flexWrap
            ).toBe("wrap");

            expect(mockWidgetWindow.addButton).toHaveBeenCalledWith(
                "reload.svg",
                32,
                "Reset conversation"
            );
            expect(mockWidgetWindow.addButton).toHaveBeenCalledWith(
                "download.svg",
                32,
                "Export chat"
            );

            // Verify reset button click triggers _resetConversation
            const resetSpy = jest
                .spyOn(debuggerWidget, "_resetConversation")
                .mockImplementation(() => {});
            debuggerWidget._resetButton.onclick();
            expect(resetSpy).toHaveBeenCalled();
            resetSpy.mockRestore();

            // Verify export button click triggers _exportChat
            const exportSpy = jest
                .spyOn(debuggerWidget, "_exportChat")
                .mockImplementation(() => {});
            debuggerWidget._exportButton.onclick();
            expect(exportSpy).toHaveBeenCalled();
            exportSpy.mockRestore();

            // Verify onclose handler
            const hideTypingSpy = jest.spyOn(debuggerWidget, "_hideTypingIndicator");
            mockWidgetWindow.onclose();
            expect(hideTypingSpy).toHaveBeenCalled();
            expect(mockWidgetWindow.destroy).toHaveBeenCalled();
            expect(mockActivity.isInputON).toBe(false);

            // Verify onmaximize handler binds to _scale
            expect(typeof mockWidgetWindow.onmaximize).toBe("function");
        });

        test("starts a fresh conversation but keeps Undo when reopened after closing", () => {
            const before = JSON.stringify([[0, "start", 0, 0, [null, null, null]]]);
            debuggerWidget.init(mockActivity);
            debuggerWidget.chatHistory = [{ role: "user", content: "make it faster" }];
            debuggerWidget.promptCount = 1;
            debuggerWidget._projectBeforeFix = before;
            const firstId = debuggerWidget.conversationId;
            mockWidgetWindow.onclose();

            debuggerWidget.init(mockActivity);
            expect(debuggerWidget.chatHistory).toEqual([]);
            expect(debuggerWidget.promptCount).toBe(0);
            expect(debuggerWidget.conversationId).not.toBe(firstId);
            // Undo is about the canvas, which the close did not change.
            expect(debuggerWidget._projectBeforeFix).toBe(before);
            expect(debuggerWidget._undoButton.style.display).toBe("");
        });

        test("drops Undo when reopened in a different project", () => {
            let projectId = "first";
            mockActivity.planet = { getCurrentProjectID: () => projectId };
            debuggerWidget.init(mockActivity);
            debuggerWidget._projectBeforeFix = "[]";
            debuggerWidget._projectBeforeFixId = "first";
            mockWidgetWindow.onclose();

            // New project, or another one opened from a file or Planet.
            projectId = "second";
            debuggerWidget.init(mockActivity);
            expect(debuggerWidget._projectBeforeFix).toBeNull();
            expect(debuggerWidget._undoButton.style.display).toBe("none");
        });

        test("generates new conversationId if null when initializing", () => {
            debuggerWidget.conversationId = null;
            debuggerWidget.init(mockActivity);
            expect(debuggerWidget.conversationId).not.toBeNull();
            expect(debuggerWidget.conversationId.startsWith("conv_")).toBe(true);
        });

        test("marks _ownsInputLock on init, clears it on onclose, and preserves isInputON if another lock remains", () => {
            window.widgetWindows.hasActiveInputLock = jest.fn(() => true);
            debuggerWidget.init(mockActivity);
            expect(mockWidgetWindow._ownsInputLock).toBe(true);
            expect(mockActivity.isInputON).toBe(true);

            mockWidgetWindow.onclose();
            expect(mockWidgetWindow._ownsInputLock).toBe(false);
            expect(window.widgetWindows.hasActiveInputLock).toHaveBeenCalledWith(mockWidgetWindow);
            expect(mockActivity.isInputON).toBe(true);
        });

        test("clears isInputON on onclose when hasActiveInputLock is false and focus is non-editable", () => {
            window.widgetWindows.hasActiveInputLock = jest.fn(() => false);
            window.widgetWindows.isEditableElement = jest.fn(() => false);
            debuggerWidget.init(mockActivity);

            mockWidgetWindow.onclose();
            expect(window.widgetWindows.hasActiveInputLock).toHaveBeenCalledWith(mockWidgetWindow);
            expect(mockActivity.isInputON).toBe(false);
        });

        test("preserves isInputON on real destroy when focus returns to an external text input", () => {
            const prevDocById = global.docById;
            const prevMakeAccessible = global.makeKeyboardAccessible;
            global.docById = id => document.getElementById(id);
            global.makeKeyboardAccessible =
                require("../../utils/dom-helpers").makeKeyboardAccessible;

            const floatingWindows = document.createElement("div");
            floatingWindows.id = "floatingWindows";
            const canvas = document.createElement("canvas");
            canvas.id = "myCanvas";
            const externalInput = document.createElement("input");
            externalInput.type = "text";
            document.body.append(floatingWindows, canvas, externalInput);

            require("../widgetWindows.js");
            window.widgetWindows.openWindows = {};
            externalInput.focus();

            const realWin = window.widgetWindows.windowFor(debuggerWidget, "Debugger");
            const originalWindowFor = window.widgetWindows.windowFor;
            window.widgetWindows.windowFor = jest.fn(() => realWin);

            window.ActivityContext = { getActivity: () => mockActivity };
            try {
                debuggerWidget.init(mockActivity);
                const innerBtn = document.createElement("button");
                realWin._frame.appendChild(innerBtn);
                innerBtn.focus();
                expect(mockActivity.isInputON).toBe(true);

                realWin.onclose();
                expect(document.activeElement).toBe(externalInput);
                expect(mockActivity.isInputON).toBe(true);
            } finally {
                window.widgetWindows.windowFor = originalWindowFor;
                delete window.ActivityContext;
                global.docById = prevDocById;
                global.makeKeyboardAccessible = prevMakeAccessible;
                floatingWindows.remove();
                canvas.remove();
                externalInput.remove();
            }
        });
    });

    describe("Layout & Chat UI Elements", () => {
        let debuggerWidget;

        beforeEach(() => {
            debuggerWidget = new AIDebuggerWidget();
            const body = document.createElement("div");
            debuggerWidget.widgetWindow = {
                getWidgetBody: () => body
            };
            debuggerWidget._lifecycle.mount();
            debuggerWidget._createLayout();
        });

        test("sets up messageInput focus and blur styling", () => {
            expect(debuggerWidget.messageInput).not.toBeNull();

            debuggerWidget.messageInput.onfocus();
            expect(["#2196F3", "rgb(33, 150, 243)"]).toContain(
                debuggerWidget.messageInput.style.borderColor
            );
            expect(debuggerWidget.messageInput.style.boxShadow).toBe(
                "0 0 5px rgba(33, 150, 243, 0.3)"
            );

            debuggerWidget.messageInput.onblur();
            expect(["#ddd", "rgb(221, 221, 221)"]).toContain(
                debuggerWidget.messageInput.style.borderColor
            );
            expect(debuggerWidget.messageInput.style.boxShadow).toBe("none");
        });

        test("messageInput.onfocus restores activity.isInputON (#10570)", () => {
            debuggerWidget.activity = { isInputON: false };
            debuggerWidget.messageInput.onfocus();
            expect(debuggerWidget.activity.isInputON).toBe(true);
        });

        test("sets up sendButton mouseover and mouseout styling", () => {
            expect(debuggerWidget.sendButton).not.toBeNull();

            debuggerWidget.sendButton.onmouseover();
            expect(["#1976D2", "rgb(25, 118, 210)"]).toContain(
                debuggerWidget.sendButton.style.backgroundColor
            );

            debuggerWidget.sendButton.onmouseout();
            expect(["#2196F3", "rgb(33, 150, 243)"]).toContain(
                debuggerWidget.sendButton.style.backgroundColor
            );
        });

        test("clicking sendButton triggers _sendMessage", () => {
            const sendSpy = jest.spyOn(debuggerWidget, "_sendMessage").mockImplementation(() => {});
            debuggerWidget.sendButton.onclick();
            expect(sendSpy).toHaveBeenCalled();
            sendSpy.mockRestore();
        });

        test("Enter keypress on messageInput triggers _sendMessage unless composing via IME", () => {
            const sendSpy = jest.spyOn(debuggerWidget, "_sendMessage").mockImplementation(() => {});

            debuggerWidget.messageInput.onkeypress({ key: "a" });
            expect(sendSpy).not.toHaveBeenCalled();

            debuggerWidget.messageInput.onkeypress({ key: "Enter", isComposing: true });
            expect(sendSpy).not.toHaveBeenCalled();

            debuggerWidget.messageInput.onkeypress({ key: "Enter", keyCode: 229 });
            expect(sendSpy).not.toHaveBeenCalled();

            debuggerWidget.messageInput.onkeypress({ key: "Enter" });
            expect(sendSpy).toHaveBeenCalledTimes(1);
            sendSpy.mockRestore();
        });

        test("sets ARIA semantics, accessible names, and button types across chat UI", () => {
            expect(debuggerWidget.chatLog.getAttribute("role")).toBe("log");
            expect(debuggerWidget.chatLog.getAttribute("aria-live")).toBe("polite");
            expect(debuggerWidget.chatLog.getAttribute("aria-label")).toBe(
                "AI Debugger conversation"
            );
            expect(debuggerWidget.messageInput.getAttribute("aria-label")).toBe(
                "Ask a question, or say what to change or make"
            );
            expect(debuggerWidget.messageInput.style.minWidth).toBe("0");
            expect(debuggerWidget.messageInput.style.outline).not.toBe("none");
            expect(debuggerWidget._borrowButton.getAttribute("aria-label")).toBe(
                "Borrow from another project"
            );
            expect(debuggerWidget.sendButton.type).toBe("button");
            debuggerWidget.widgetWindow
                .getWidgetBody()
                .querySelectorAll("button")
                .forEach(btn => {
                    expect(btn.type).toBe("button");
                });
        });

        test("_addWelcomeMessage localizes strings via _() and respects _THIS_IS_MUSIC_BLOCKS_", () => {
            const originalUnderscore = global._;
            global._ = jest.fn(text => `TR:${text}`);
            try {
                global._THIS_IS_MUSIC_BLOCKS_ = true;
                debuggerWidget._addWelcomeMessage();
                expect(debuggerWidget.chatLog.textContent).toContain(
                    "TR:Welcome to Music Blocks Debugger!"
                );

                global._THIS_IS_MUSIC_BLOCKS_ = false;
                debuggerWidget._addWelcomeMessage();
                expect(debuggerWidget.chatLog.textContent).toContain(
                    "TR:Welcome to Turtle Blocks Debugger!"
                );
            } finally {
                global._ = originalUnderscore;
            }
        });
    });

    describe("Privacy Consent Banner Lifecycle", () => {
        let debuggerWidget;

        beforeEach(() => {
            debuggerWidget = new AIDebuggerWidget();
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget.widgetWindow = {};
            debuggerWidget._lifecycle.mount();
        });

        test("renders consent banner with title, description, and action buttons", () => {
            debuggerWidget._showConsentBanner();
            const banner = debuggerWidget.chatLog.querySelector("div");
            expect(banner).not.toBeNull();
            expect(banner.textContent).toContain("Before we start");
            expect(banner.textContent).toContain(
                "The AI Debugger will send your current project data"
            );
            const buttons = banner.querySelectorAll("button");
            expect(buttons.length).toBe(2);
            expect(buttons[0].textContent).toBe("Agree and continue");
            expect(buttons[1].textContent).toBe("Cancel");
        });

        test("opening shows only the welcome, with no banner or button, and sends nothing", () => {
            const loadProjectSpy = jest
                .spyOn(debuggerWidget, "_loadProjectAndInitialize")
                .mockImplementation(() => {});

            debuggerWidget._showStart();

            expect(debuggerWidget.chatLog.querySelector(".aidebugger-consent-banner")).toBeNull();
            expect(
                debuggerWidget.chatLog.querySelector("button:not(.aidebugger-starter)")
            ).toBeNull();
            expect(debuggerWidget.chatLog.textContent).toContain("Welcome to");
            expect(loadProjectSpy).not.toHaveBeenCalled();
            loadProjectSpy.mockRestore();
        });

        test("accepting banner sets consent, removes banner, and loads project", () => {
            const loadProjectSpy = jest
                .spyOn(debuggerWidget, "_loadProjectAndInitialize")
                .mockImplementation(() => {});

            debuggerWidget._showConsentBanner();
            const acceptBtn = debuggerWidget.chatLog.querySelectorAll("button")[0];
            acceptBtn.onclick();

            expect(debuggerWidget._lifecycle.hasConsent()).toBe(true);
            expect(debuggerWidget.chatLog.querySelector("button")).toBeNull();
            expect(loadProjectSpy).toHaveBeenCalled();
            loadProjectSpy.mockRestore();
        });

        test("canceling banner removes banner and adds system decline message", () => {
            debuggerWidget._showConsentBanner();
            const declineBtn = debuggerWidget.chatLog.querySelector(".aidebugger-cancel-btn");
            declineBtn.onclick();

            expect(debuggerWidget._lifecycle.hasConsent()).toBe(false);
            expect(debuggerWidget.chatLog.querySelector("button")).toBeNull();
            expect(debuggerWidget.chatLog.textContent).toContain(
                "Nothing was sent. Your project stays here until you agree."
            );
        });
    });

    describe("Project Loading and Backend Initialization", () => {
        let debuggerWidget;
        let mockActivity;
        let originalFetch;
        const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0));

        beforeEach(() => {
            originalFetch = global.fetch;
            global.fetch = jest.fn();

            mockActivity = {
                textMsg: jest.fn(),
                prepareExport: jest.fn(() => JSON.stringify([["b1", "start", null, null, []]]))
            };

            debuggerWidget = new AIDebuggerWidget();
            debuggerWidget.activity = mockActivity;
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget.widgetWindow = {};
            debuggerWidget._lifecycle.mount();
        });

        afterEach(() => {
            global.fetch = originalFetch;
        });

        test("_loadProjectAndInitialize initiates backend initialization with project data", () => {
            const initBackendSpy = jest
                .spyOn(debuggerWidget, "_initializeBackendWithProject")
                .mockImplementation(() => {});

            debuggerWidget._loadProjectAndInitialize();

            expect(debuggerWidget.chatLog.textContent).toContain(
                "Loading your current project and initializing AI assistant..."
            );
            expect(initBackendSpy).toHaveBeenCalledWith(
                JSON.stringify([["b1", "start", null, null, []]])
            );
            initBackendSpy.mockRestore();
        });

        test("_loadProjectAndInitialize catches invalid JSON format in prepareExport", () => {
            mockActivity.prepareExport = jest.fn(() => "invalid json {");
            const initBackendSpy = jest
                .spyOn(debuggerWidget, "_initializeBackendWithProject")
                .mockImplementation(() => {});
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

            debuggerWidget._loadProjectAndInitialize();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Debugger error: Invalid project data format."
            );
            expect(initBackendSpy).toHaveBeenCalledWith("invalid json {");

            errorSpy.mockRestore();
            initBackendSpy.mockRestore();
        });

        test("_loadProjectAndInitialize handles general throw from prepareExport", () => {
            mockActivity.prepareExport = jest.fn(() => {
                throw new Error("Disk read error");
            });
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            const welcomeSpy = jest.spyOn(debuggerWidget, "_addWelcomeMessage");

            debuggerWidget._loadProjectAndInitialize();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Debugger error: Could not load project data."
            );
            expect(debuggerWidget.chatLog.textContent).toContain(
                "Could not load project data. Starting with basic assistant..."
            );
            expect(welcomeSpy).toHaveBeenCalled();

            errorSpy.mockRestore();
            welcomeSpy.mockRestore();
        });

        test("_initializeBackendWithProject sends project data and processes successful response", async () => {
            global.fetch.mockResolvedValueOnce({
                ok: true,
                json: async () => ({ response: "Hello! I see your start block." })
            });

            debuggerWidget.chatHistory = [{ type: "user", content: "Previous note" }];
            debuggerWidget._initializeBackendWithProject("[]");

            expect(global.fetch).toHaveBeenCalledWith(
                "http://localhost:8000/analyze",
                expect.objectContaining({
                    method: "POST",
                    headers: { "Content-Type": "application/json" }
                })
            );

            await flushPromises();

            expect(debuggerWidget.promptCount).toBe(1);
            expect(debuggerWidget.chatHistory.length).toBe(2);
            expect(debuggerWidget.chatHistory[1].content).toBe("Hello! I see your start block.");
            expect(debuggerWidget.chatLog.textContent).toContain("Hello! I see your start block.");
        });

        test("_initializeBackendWithProject handles missing response field from backend", async () => {
            global.fetch.mockResolvedValueOnce({
                ok: true,
                json: async () => ({})
            });
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

            debuggerWidget._initializeBackendWithProject("[]");

            await flushPromises();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Server error: No initial response from AI backend."
            );
            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Server error: Failed to initialize AI debugger."
            );
            expect(debuggerWidget.chatLog.textContent).toContain(
                "Could not reach the AI assistant. Please check your connection and try again."
            );
            errorSpy.mockRestore();
        });

        test("_initializeBackendWithProject handles non-OK HTTP response", async () => {
            global.fetch.mockResolvedValueOnce({
                ok: false,
                status: 503,
                statusText: "Service Unavailable"
            });
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

            debuggerWidget._initializeBackendWithProject("[]");

            await flushPromises();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Server error: Failed to initialize AI debugger."
            );
            expect(debuggerWidget.chatLog.textContent).toContain(
                "Could not reach the AI assistant. Please check your connection and try again."
            );
            errorSpy.mockRestore();
        });

        test("_initializeBackendWithProject handles network/fetch TypeError", async () => {
            global.fetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

            debuggerWidget._initializeBackendWithProject("[]");

            await flushPromises();

            expect(errorSpy).toHaveBeenCalledWith("Network/CORS error. Backend connection failed");
            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Server error: Failed to initialize AI debugger."
            );
            errorSpy.mockRestore();
        });
    });

    describe("Backend Message Dispatching (_sendToBackend)", () => {
        let debuggerWidget;
        let mockActivity;
        let originalFetch;
        const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0));

        beforeEach(() => {
            originalFetch = global.fetch;
            global.fetch = jest.fn();

            mockActivity = {
                textMsg: jest.fn(),
                prepareExport: jest.fn(() => JSON.stringify([["b1", "start", null, null, []]]))
            };

            debuggerWidget = new AIDebuggerWidget();
            debuggerWidget.activity = mockActivity;
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget.widgetWindow = {};
            debuggerWidget._lifecycle.mount();
            debuggerWidget._isProcessing = true;
        });

        afterEach(() => {
            global.fetch = originalFetch;
        });

        test("handles prepareExport error by defaulting projectData to empty array string", async () => {
            mockActivity.prepareExport = jest.fn(() => {
                throw new Error("Export error");
            });
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

            global.fetch.mockResolvedValueOnce({
                ok: true,
                json: async () => ({ response: "Bot answer" })
            });

            debuggerWidget._sendToBackend("Explain project");

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Debugger error: Could not prepare project data."
            );
            expect(global.fetch).toHaveBeenCalledWith(
                "http://localhost:8000/analyze",
                expect.objectContaining({
                    body: expect.stringContaining('"code":"[]"')
                })
            );

            await flushPromises();

            expect(debuggerWidget._isProcessing).toBe(false);
            errorSpy.mockRestore();
        });

        test("filters system messages and maps user/assistant history correctly in payload", async () => {
            debuggerWidget.chatHistory = [
                { type: "system", content: "System message" },
                { type: "user", content: "User question" },
                { type: "bot", content: "Bot answer" }
            ];

            global.fetch.mockResolvedValueOnce({
                ok: true,
                json: async () => ({ response: "Next answer" })
            });

            debuggerWidget._sendToBackend("Follow-up question");

            const requestBody = JSON.parse(global.fetch.mock.calls[0][1].body);
            expect(requestBody.history).toEqual([
                { role: "user", content: "User question" },
                { role: "assistant", content: "Bot answer" }
            ]);
            expect(requestBody.prompt).toBe("Follow-up question");
            expect(requestBody.prompt_count).toBe(1);

            await flushPromises();

            expect(debuggerWidget._isProcessing).toBe(false);
            expect(debuggerWidget.chatHistory[debuggerWidget.chatHistory.length - 1].content).toBe(
                "Next answer"
            );
        });

        test("handles missing response property from backend", async () => {
            global.fetch.mockResolvedValueOnce({
                ok: true,
                json: async () => ({})
            });
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

            debuggerWidget._sendToBackend("Prompt");

            await flushPromises();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Server error: Invalid response from AI backend."
            );
            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Server error: Unable to connect to AI backend."
            );
            expect(debuggerWidget._isProcessing).toBe(false);
            errorSpy.mockRestore();
        });

        test("handles non-200 HTTP response and displays fallback response", async () => {
            global.fetch.mockResolvedValueOnce({
                ok: false,
                status: 500,
                statusText: "Internal Server Error"
            });
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

            debuggerWidget._sendToBackend("Prompt");

            await flushPromises();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Server error: Unable to connect to AI backend."
            );
            expect(debuggerWidget.chatLog.textContent).toContain(
                "Could not reach the AI assistant. Please check your connection and try again."
            );
            expect(debuggerWidget._isProcessing).toBe(false);
            errorSpy.mockRestore();
        });

        test("handles network fetch TypeError and logs CORS warning", async () => {
            global.fetch.mockRejectedValueOnce(new TypeError("Failed to fetch"));
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

            debuggerWidget._sendToBackend("Prompt");

            await flushPromises();

            expect(errorSpy).toHaveBeenCalledWith("Network/CORS error. Backend connection failed");
            expect(debuggerWidget.chatLog.textContent).toContain(
                "Could not reach the AI assistant. Please check your connection and try again."
            );
            expect(debuggerWidget._isProcessing).toBe(false);
            errorSpy.mockRestore();
        });

        test("surfaces server reply error message on non-OK HTTP response", async () => {
            global.fetch.mockResolvedValueOnce({
                ok: false,
                status: 429,
                statusText: "Too Many Requests",
                json: jest.fn().mockResolvedValue({ error: "Please wait before sending again." })
            });
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

            debuggerWidget._sendToBackend("Prompt");

            await flushPromises();

            expect(mockActivity.textMsg).toHaveBeenCalledWith("Please wait before sending again.");
            expect(debuggerWidget.chatLog.textContent).toContain(
                "Please wait before sending again."
            );
            expect(debuggerWidget._isProcessing).toBe(false);
            errorSpy.mockRestore();
        });

        test("_getErrorReason falls back to reply.error when extractErrorReason is unavailable", () => {
            delete debuggerWidget._lifecycle.extractErrorReason;

            expect(
                debuggerWidget._getErrorReason({ reply: { error: "  stale helper error  " } })
            ).toBe("stale helper error");
            expect(debuggerWidget._getErrorReason({ reply: { error: 42 } })).toBe("");
            expect(debuggerWidget._getErrorReason(null)).toBe("");
        });
    });

    describe("Window Scaling (_scale)", () => {
        let debuggerWidget;
        let mockWidgetWindow;
        let isMax;

        beforeEach(() => {
            isMax = false;
            const body = document.createElement("div");
            const frame = {
                style: {},
                offsetHeight: 0,
                clientHeight: 0,
                getBoundingClientRect: jest.fn(() => ({ top: 64 }))
            };
            const titleBar = {
                offsetHeight: 29,
                getBoundingClientRect: jest.fn(() => ({ height: 29 }))
            };
            mockWidgetWindow = {
                _rolled: false,
                isMaximized: () => isMax,
                getWidgetBody: () => body,
                getWidgetFrame: () => frame,
                getDragElement: () => titleBar
            };
            debuggerWidget = new AIDebuggerWidget();
            debuggerWidget.widgetWindow = mockWidgetWindow;
        });

        test("scales to 100% when maximized", () => {
            isMax = false;
            debuggerWidget._scale();
            isMax = true;
            debuggerWidget._scale();
            expect(mockWidgetWindow.getWidgetBody().style.width).toBe("100%");
            expect(mockWidgetWindow.getWidgetBody().style.height).toBe("100%");
            expect(mockWidgetWindow.getWidgetBody().style.maxWidth).toBe("");
            expect(mockWidgetWindow.getWidgetBody().style.maxHeight).toBe("");
        });

        test("scales to fixed dimensions when not maximized", () => {
            isMax = false;
            debuggerWidget._scale();
            expect(mockWidgetWindow.getWidgetBody().style.width).toBe("900px");
            expect(mockWidgetWindow.getWidgetBody().style.height).toBe("600px");
            expect(mockWidgetWindow.getWidgetBody().style.maxWidth).toBe("calc(100vw - 32px)");
            expect(mockWidgetWindow.getWidgetBody().style.maxHeight).toBe("calc(100vh - 113px)");
        });

        test("includes toolbar bottom and window chrome in maxHeight across viewport sizes", () => {
            const origWidgetWindows = window.widgetWindows;
            const frame = document.createElement("div");
            frame.className = "windowFrame";
            frame.style.borderTopWidth = "2px";
            frame.style.borderBottomWidth = "2px";
            const topBar = document.createElement("div");
            topBar.className = "wfTopBar";
            topBar.getBoundingClientRect = () => ({ height: 29 });
            const body = mockWidgetWindow.getWidgetBody();
            frame.appendChild(topBar);
            frame.appendChild(body);
            document.body.appendChild(frame);

            try {
                // At 1024x600 with aux toolbar open (toolbarBottom = 112px)
                window.widgetWindows = { _getToolbarBottom: () => 112 };
                isMax = false;
                debuggerWidget._scale();
                // 112 (toolbar) + 29 (titlebar) + 4 (borders) + 16 (bottom margin) = 161px
                expect(body.style.height).toBe("600px");
                expect(body.style.maxHeight).toBe("calc(100vh - 161px)");

                // At taller viewport with only main toolbar (toolbarBottom = 64px)
                window.widgetWindows = { _getToolbarBottom: () => 64 };
                debuggerWidget._scale();
                expect(body.style.height).toBe("600px");
                expect(body.style.maxHeight).toBe("calc(100vh - 113px)");

                // At mobile titlebar height (56px) with aux toolbar open (toolbarBottom = 112px):
                // 112 (toolbar) + 56 (titlebar) + 4 (borders) + 16 (bottom margin) = 188px
                topBar.getBoundingClientRect = () => ({ height: 56 });
                window.widgetWindows = { _getToolbarBottom: () => 112 };
                debuggerWidget._scale();
                expect(body.style.maxHeight).toBe("calc(100vh - 188px)");

                // Column widget toolbar layout (e.g., ja locale) adds .wfbToolbar height once controls exist
                const winBody = document.createElement("div");
                winBody.className = "wfWinBody";
                winBody.style.display = "flex";
                const widgetToolbar = document.createElement("div");
                widgetToolbar.className = "wfbToolbar";
                widgetToolbar.getBoundingClientRect = () => ({ height: 40 });
                winBody.appendChild(widgetToolbar);
                winBody.appendChild(body);
                frame.appendChild(winBody);
                topBar.getBoundingClientRect = () => ({ height: 29 });
                window.widgetWindows = { _getToolbarBottom: () => 64 };

                // Row layout ignores .wfbToolbar height -> preserves 113px offset
                winBody.style.flexDirection = "row";
                debuggerWidget._scale();
                expect(body.style.maxHeight).toBe("calc(100vh - 113px)");

                // Column layout adds 40px .wfbToolbar height -> 113 + 40 = 153px
                winBody.style.flexDirection = "column";
                debuggerWidget._scale();
                expect(body.style.maxHeight).toBe("calc(100vh - 153px)");

                // Short viewport (600px) with displaced frame (top 128px) and 40px column toolbar:
                // 600 - 128 (top) - 29 (titlebar) - 4 (borders) - 40 (toolbar) = 399px
                const origHeight = window.innerHeight;
                const origFrameRect = frame.getBoundingClientRect;
                window.innerHeight = 600;
                frame.getBoundingClientRect = () => ({ top: 128 });
                try {
                    debuggerWidget._scale();
                    expect(body.style.height).toBe("399px");
                } finally {
                    window.innerHeight = origHeight;
                    frame.getBoundingClientRect = origFrameRect;
                }
            } finally {
                frame.remove();
                window.widgetWindows = origWidgetWindows;
            }
        });

        test("bounds the fixed width on narrow viewports", () => {
            const originalWidth = window.innerWidth;
            window.innerWidth = 375;

            try {
                debuggerWidget._scale();

                expect(mockWidgetWindow.getWidgetBody().style.width).toBe("343px");
                expect(mockWidgetWindow.getWidgetBody().style.maxWidth).toBe("calc(100vw - 32px)");
                expect(mockWidgetWindow.getWidgetBody().style.boxSizing).toBe("border-box");
            } finally {
                window.innerWidth = originalWidth;
            }
        });

        test("limits the body height to the viewport space below the window title bar", () => {
            const originalHeight = window.innerHeight;
            window.innerHeight = 500;
            mockWidgetWindow.getWidgetFrame().getBoundingClientRect.mockReturnValue({ top: 128 });

            try {
                debuggerWidget._scale();

                expect(mockWidgetWindow.getWidgetBody().style.height).toBe("339px");
                expect(mockWidgetWindow.getWidgetFrame().style.minHeight).toBe("372px");
            } finally {
                window.innerHeight = originalHeight;
            }
        });

        test("keeps the minimum frame height at zero when rolled up", () => {
            mockWidgetWindow._rolled = true;
            mockWidgetWindow.getWidgetFrame().style.minHeight = "0px";

            debuggerWidget._scale();

            expect(mockWidgetWindow.getWidgetFrame().style.minHeight).toBe("0px");
        });
    });

    describe("Advanced Block AST & LLM Representation Branches", () => {
        let debuggerWidget;
        const defaultTurtleArgs = {
            id: 0,
            xcor: 0,
            ycor: 0,
            heading: 0,
            color: 0,
            shade: 50,
            pensize: 5,
            grey: 100
        };

        beforeEach(() => {
            debuggerWidget = new AIDebuggerWidget();
        });

        test("sanitizes base64 data in block args to 'data'", () => {
            const projectData = [
                ["b1", ["start", defaultTurtleArgs], null, null, ["b2"]],
                [
                    "b2",
                    [
                        "text",
                        {
                            value: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
                        }
                    ],
                    null,
                    null,
                    []
                ]
            ];
            const text = debuggerWidget._convertProjectToLLMFormat(projectData);
            expect(text).toContain('"data"');
        });

        test("traverses vspace and hidden blocks correctly", () => {
            const projectData = [
                ["b1", ["start", defaultTurtleArgs], null, null, ["v1"]],
                ["v1", "vspace", null, null, ["h1"]],
                ["h1", "hidden", null, null, ["f1"]],
                ["f1", "forward", null, null, []]
            ];
            const text = debuggerWidget._convertProjectToLLMFormat(projectData);
            expect(text).toContain("Forward");
        });

        test("formats disconnected unvisited blocks in projectData", () => {
            const projectData = [
                ["b1", ["start", defaultTurtleArgs], null, null, []],
                ["d1", "forward", null, null, []],
                ["v_skip", "vspace", null, null, []],
                ["h_skip", "hidden", null, null, []]
            ];
            const text = debuggerWidget._convertProjectToLLMFormat(projectData);
            expect(text).toContain("Start Block");
            expect(text).toContain("Forward");
        });

        test("formats setmasterbpm2 with nested divide block for beat value", () => {
            const blockMap = {
                bpm1: ["bpm1", "setmasterbpm2", null, null, ["prev", "num1", "div1"]],
                num1: ["num1", ["number", { value: 120 }]],
                div1: ["div1", "divide", null, null, ["prev", "n1", "d1"]],
                n1: ["n1", ["number", { value: 1 }]],
                d1: ["d1", ["number", { value: 4 }]]
            };
            const repr = debuggerWidget._getBlockRepresentation(
                "setmasterbpm2",
                null,
                blockMap.bpm1,
                blockMap,
                1,
                false,
                null
            );
            expect(repr).toContain("Set Master BPM → 120 BPM");
            expect(repr).toContain("beat value --> 1/4 = 0.25");
        });

        test("formats repeat block with nested divide count block", () => {
            const blockMap = {
                rep1: ["rep1", "repeat", null, null, ["prev", "div1"]],
                div1: ["div1", ["divide"], null, null, ["prev", "n1", "d1"]],
                n1: ["n1", ["number", { value: 8 }]],
                d1: ["d1", ["number", { value: 2 }]]
            };
            const repr = debuggerWidget._getBlockRepresentation(
                "repeat",
                null,
                blockMap.rep1,
                blockMap,
                1,
                false,
                null
            );
            expect(repr).toBe("Repeat (8/2 = 4.00) Times");
        });

        test("formats show block", () => {
            const blockMap = {
                s1: ["s1", "show", null, null, ["prev", null, "num1"]],
                num1: ["num1", ["number", { value: 99 }]]
            };
            const repr = debuggerWidget._getBlockRepresentation(
                "show",
                null,
                blockMap.s1,
                blockMap,
                1,
                false,
                null
            );
            expect(repr).toBe("Show Number: 99");
        });

        test("formats increment block", () => {
            const blockMap = {
                inc1: ["inc1", "increment", null, null, ["prev", "c1", "a1"]],
                c1: ["c1", ["number", { value: 10 }]],
                a1: ["a1", ["number", { value: 5 }]]
            };
            const repr = debuggerWidget._getBlockRepresentation(
                "increment",
                null,
                blockMap.inc1,
                blockMap,
                1,
                false,
                null
            );
            expect(repr).toBe("Increment --> Color: 10, Amount: 5");
        });

        test("formats incrementOne block", () => {
            const blockMap = {
                incOne1: ["incOne1", "incrementOne", null, null, ["prev", "box1"]],
                box1: ["box1", ["namedbox", { value: "counter" }]]
            };
            const repr = debuggerWidget._getBlockRepresentation(
                "incrementOne",
                null,
                blockMap.incOne1,
                blockMap,
                1,
                false,
                null
            );
            expect(repr).toBe('Increment Variable: "counter"');
        });

        test("formats arc block with divide block and simple number for angle", () => {
            const blockMapDivide = {
                arc1: ["arc1", "arc", null, null, ["prev", null, "rad1", "div1"]],
                rad1: ["rad1", ["number", { value: 50 }]],
                div1: ["div1", ["divide"], null, null, ["prev", "n1", "d1"]],
                n1: ["n1", ["number", { value: 180 }]],
                d1: ["d1", ["number", { value: 2 }]]
            };
            const repr1 = debuggerWidget._getBlockRepresentation(
                "arc",
                null,
                blockMapDivide.arc1,
                blockMapDivide,
                1,
                false,
                null
            );
            expect(repr1).toBe("Draw Arc --> Angle: 90.00°, Radius: 50");

            const blockMapSimple = {
                arc2: ["arc2", "arc", null, null, ["prev", null, "rad2", "ang2"]],
                rad2: ["rad2", ["number", { value: 25 }]],
                ang2: ["ang2", ["number", { value: 45 }]]
            };
            const repr2 = debuggerWidget._getBlockRepresentation(
                "arc",
                null,
                blockMapSimple.arc2,
                blockMapSimple,
                1,
                false,
                null
            );
            expect(repr2).toBe("Draw Arc --> Angle: 45°, Radius: 25");
        });

        test("formats print block", () => {
            const blockMap = {
                p1: ["p1", "print", null, null, ["prev", null, "t1"]],
                t1: ["t1", ["text", { value: "MusicBlocks Rocks" }]]
            };
            const repr = debuggerWidget._getBlockRepresentation(
                "print",
                null,
                blockMap.p1,
                blockMap,
                1,
                false,
                null
            );
            expect(repr).toBe('Print: "MusicBlocks Rocks"');
        });

        test("formats pitch block with text solfege and solfege block", () => {
            const blockMapText = {
                pitch1: ["pitch1", "pitch", null, null, ["prev", "solfText", "oct1"]],
                solfText: ["solfText", ["text", { value: "do" }]],
                oct1: ["oct1", ["number", { value: 4 }]]
            };
            const repr1 = debuggerWidget._getBlockRepresentation(
                "pitch",
                null,
                blockMapText.pitch1,
                blockMapText,
                1,
                false,
                null
            );
            expect(repr1).toBe("Pitch --> Solfege: do, Octave: 4");

            const blockMapSolfege = {
                pitch2: ["pitch2", "pitch", null, null, ["prev", "solfBlock", "oct2"]],
                solfBlock: ["solfBlock", ["solfege", { value: "re" }]],
                oct2: ["oct2", ["number", { value: 5 }]]
            };
            const repr2 = debuggerWidget._getBlockRepresentation(
                "pitch",
                null,
                blockMapSolfege.pitch2,
                blockMapSolfege,
                1,
                false,
                null
            );
            expect(repr2).toBe("Pitch --> Solfege: re, Octave: 5");
        });

        test("returns early from _processBlock when block representation is null", () => {
            const block = ["b1", "custom", null, null, []];
            const blockMap = { b1: block };
            const visited = new Set();
            const spy = jest
                .spyOn(debuggerWidget, "_getBlockRepresentation")
                .mockReturnValueOnce(null);
            const res = debuggerWidget._processBlock(block, blockMap, visited, 1);
            expect(res).toEqual([]);
            spy.mockRestore();
        });
    });

    describe("Comprehensive Fallbacks and Edge Cases", () => {
        let debuggerWidget;
        let mockActivity;
        let originalFetch;
        const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0));

        beforeEach(() => {
            originalFetch = global.fetch;
            global.fetch = jest.fn();

            mockActivity = {
                textMsg: jest.fn(),
                prepareExport: jest.fn(() => JSON.stringify([["b1", "start", null, null, []]]))
            };

            debuggerWidget = new AIDebuggerWidget();
            debuggerWidget.activity = mockActivity;
            debuggerWidget.chatLog = document.createElement("div");
            debuggerWidget.widgetWindow = {};
            debuggerWidget._lifecycle.mount();
        });

        afterEach(() => {
            global.fetch = originalFetch;
        });

        test("re-prompts with consent banner if message submitted when consent was declined", () => {
            debuggerWidget._showConsentBanner();
            const declineBtn = debuggerWidget.chatLog.querySelector(".aidebugger-cancel-btn");
            declineBtn.onclick();

            expect(debuggerWidget._lifecycle.hasConsent()).toBe(false);
            expect(debuggerWidget.chatLog.textContent).toContain(
                "Nothing was sent. Your project stays here until you agree."
            );

            // User types message and sends
            const sendToBackendSpy = jest.spyOn(debuggerWidget, "_sendToBackend");
            debuggerWidget.messageInput = document.createElement("input");
            debuggerWidget.messageInput.value = "Can you help me?";
            debuggerWidget._sendMessage();

            // Must NOT send to backend without consent
            expect(sendToBackendSpy).not.toHaveBeenCalled();
            // Re-shows consent banner
            expect(debuggerWidget.chatLog.textContent).toContain("Before we start");
        });

        test("handles backend failure with full fallback: resets _isProcessing, hides indicator, and displays fallback message", async () => {
            debuggerWidget._isProcessing = true;
            global.fetch.mockResolvedValueOnce({
                ok: false,
                status: 502,
                statusText: "Bad Gateway"
            });
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

            debuggerWidget._sendToBackend("Explain project");
            await flushPromises();

            expect(debuggerWidget._isProcessing).toBe(false);
            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Server error: Unable to connect to AI backend."
            );
            expect(debuggerWidget.chatHistory[debuggerWidget.chatHistory.length - 1]).toEqual({
                type: "bot",
                content:
                    "Could not reach the AI assistant. Please check your connection and try again.",
                timestamp: expect.any(String)
            });
            expect(debuggerWidget.chatLog.textContent).toContain(
                "Could not reach the AI assistant. Please check your connection and try again."
            );
            errorSpy.mockRestore();
        });

        test("falls back to welcome message when _initializeBackendWithProject fails", async () => {
            global.fetch.mockRejectedValueOnce(new Error("Connection refused"));
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            const welcomeSpy = jest.spyOn(debuggerWidget, "_addWelcomeMessage");

            debuggerWidget._initializeBackendWithProject("[]");
            await flushPromises();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Server error: Failed to initialize AI debugger."
            );
            expect(debuggerWidget.chatLog.textContent).toContain(
                "Could not reach the AI assistant. Please check your connection and try again."
            );
            expect(welcomeSpy).toHaveBeenCalled();

            errorSpy.mockRestore();
            welcomeSpy.mockRestore();
        });

        test("falls back to welcome message when _loadProjectAndInitialize fails during prepareExport", () => {
            mockActivity.prepareExport = jest.fn(() => {
                throw new Error("Filesystem locked");
            });
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            const welcomeSpy = jest.spyOn(debuggerWidget, "_addWelcomeMessage");

            debuggerWidget._loadProjectAndInitialize();

            expect(mockActivity.textMsg).toHaveBeenCalledWith(
                "Debugger error: Could not load project data."
            );
            expect(debuggerWidget.chatLog.textContent).toContain(
                "Could not load project data. Starting with basic assistant..."
            );
            expect(welcomeSpy).toHaveBeenCalled();

            errorSpy.mockRestore();
            welcomeSpy.mockRestore();
        });

        test("handles chat export when prepareExport throws error by inserting readable fallback string", async () => {
            const originalCreateObjectURL = global.URL.createObjectURL;
            const originalRevokeObjectURL = global.URL.revokeObjectURL;
            global.URL.createObjectURL = jest.fn(() => "blob:mock-export-url");
            global.URL.revokeObjectURL = jest.fn();

            const clickMock = jest.fn();
            const originalCreateElement = document.createElement.bind(document);
            const createElementSpy = jest
                .spyOn(document, "createElement")
                .mockImplementation(tag => {
                    const el = originalCreateElement(tag);
                    if (tag === "a") {
                        el.click = clickMock;
                    }
                    return el;
                });

            debuggerWidget.chatHistory = [{ type: "user", content: "Need help" }];
            debuggerWidget.activity.prepareExport = jest.fn(() => {
                throw new Error("Export failure");
            });
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});

            try {
                debuggerWidget._exportChat();

                expect(debuggerWidget.activity.textMsg).toHaveBeenCalledWith(
                    "Debugger error: Could not retrieve project data for export."
                );
                expect(debuggerWidget.activity.textMsg).toHaveBeenCalledWith(
                    "Chat exported successfully."
                );
                expect(global.URL.createObjectURL).toHaveBeenCalled();
                const blob = global.URL.createObjectURL.mock.calls[0][0];
                expect(blob).toBeInstanceOf(Blob);
                expect(blob.type).toBe("text/plain");
                const text = await blob.text();
                expect(text).toContain("Could not convert project to readable format");
                expect(text).toContain("User:\nNeed help\n\n");
            } finally {
                errorSpy.mockRestore();
                createElementSpy.mockRestore();
                global.URL.createObjectURL = originalCreateObjectURL;
                global.URL.revokeObjectURL = originalRevokeObjectURL;
            }
        });

        test("handles division by zero fallbacks in AST block representations", () => {
            // setmasterbpm2 with divide having denominator 0
            const bpmBlockMap = {
                bpm1: ["bpm1", "setmasterbpm2", null, null, ["prev", "num1", "div1"]],
                num1: ["num1", ["number", { value: 120 }]],
                div1: ["div1", "divide", null, null, ["prev", "n1", "d0"]],
                n1: ["n1", ["number", { value: 1 }]],
                d0: ["d0", ["number", { value: 0 }]]
            };
            const bpmRepr = debuggerWidget._getBlockRepresentation(
                "setmasterbpm2",
                null,
                bpmBlockMap.bpm1,
                bpmBlockMap,
                1,
                false,
                null
            );
            expect(bpmRepr).toBe("Set Master BPM → 120 BPM");

            // divide with denominator 0 standalone
            const divBlockMap = {
                div1: ["div1", "divide", null, null, ["prev", "n1", "d0"]],
                n1: ["n1", ["number", { value: 4 }]],
                d0: ["d0", ["number", { value: 0 }]]
            };
            const divRepr = debuggerWidget._getBlockRepresentation(
                "divide",
                null,
                divBlockMap.div1,
                divBlockMap,
                1,
                false,
                null
            );
            expect(divRepr).toBe("Divide Block --> 4/0 = ?");

            // divide with denominator 0 in newnote
            const noteDivRepr = debuggerWidget._getBlockRepresentation(
                "divide",
                null,
                divBlockMap.div1,
                divBlockMap,
                1,
                false,
                "newnote"
            );
            expect(noteDivRepr).toBe("Duration --> 4/0 = ?");

            // repeat with divide having denominator 0
            const repBlockMap = {
                r1: ["r1", "repeat", null, null, ["prev", "div0"]],
                div0: ["div0", ["divide"], null, null, ["prev", "n1", "d0"]],
                n1: ["n1", ["number", { value: 8 }]],
                d0: ["d0", ["number", { value: 0 }]]
            };
            const repRepr = debuggerWidget._getBlockRepresentation(
                "repeat",
                null,
                repBlockMap.r1,
                repBlockMap,
                1,
                false,
                null
            );
            expect(repRepr).toBe("Repeat (?) Times");

            // arc with divide having denominator 0
            const arcBlockMap = {
                arc1: ["arc1", "arc", null, null, ["prev", null, "rad1", "div0"]],
                rad1: ["rad1", ["number", { value: 50 }]],
                div0: ["div0", ["divide"], null, null, ["prev", "n1", "d0"]],
                n1: ["n1", ["number", { value: 90 }]],
                d0: ["d0", ["number", { value: 0 }]]
            };
            const arcRepr = debuggerWidget._getBlockRepresentation(
                "arc",
                null,
                arcBlockMap.arc1,
                arcBlockMap,
                1,
                false,
                null
            );
            expect(arcRepr).toBe("Draw Arc --> Angle: ?°, Radius: 50");
        });

        test("handles missing arguments and connections fallbacks in AST block representations", () => {
            const emptyBlockMap = {
                s1: ["s1", "storein2", null, null, ["prev", null]],
                box1: ["box1", "namedbox", null, null, []],
                do1: ["do1", "nameddo", null, null, []],
                act1: ["act1", "action", null, null, ["prev", null]],
                head1: ["head1", "setheading", null, null, ["prev", null]],
                sh1: ["sh1", "show", null, null, ["prev", null, null]],
                inc1: ["inc1", "increment", null, null, ["prev", null, null]],
                incone1: ["incone1", "incrementOne", null, null, ["prev", null]],
                drum1: ["drum1", "playdrum", null, null, ["prev", null]],
                plus1: ["plus1", "plus", null, null, ["prev", null, null]],
                pitch1: ["pitch1", "pitch", null, null, ["prev", null, null]],
                print1: ["print1", "print", null, null, ["prev", null, null]]
            };

            expect(
                debuggerWidget._getBlockRepresentation(
                    "storein2",
                    null,
                    emptyBlockMap.s1,
                    emptyBlockMap,
                    1,
                    false,
                    null
                )
            ).toBe('Store Variable "unnamed" → ?');
            expect(
                debuggerWidget._getBlockRepresentation(
                    "namedbox",
                    null,
                    emptyBlockMap.box1,
                    emptyBlockMap,
                    1,
                    false,
                    null
                )
            ).toBe('Variable: "unnamed"');
            expect(
                debuggerWidget._getBlockRepresentation(
                    "nameddo",
                    null,
                    emptyBlockMap.do1,
                    emptyBlockMap,
                    1,
                    false,
                    null
                )
            ).toBe('Do action --> "unnamed"');
            expect(
                debuggerWidget._getBlockRepresentation(
                    "action",
                    null,
                    emptyBlockMap.act1,
                    emptyBlockMap,
                    1,
                    false,
                    null
                )
            ).toBe('Action: "unnamed"');
            expect(
                debuggerWidget._getBlockRepresentation(
                    "setheading",
                    null,
                    emptyBlockMap.head1,
                    emptyBlockMap,
                    1,
                    false,
                    null
                )
            ).toBe("Set Heading → 0°");
            expect(
                debuggerWidget._getBlockRepresentation(
                    "show",
                    null,
                    emptyBlockMap.sh1,
                    emptyBlockMap,
                    1,
                    false,
                    null
                )
            ).toBe("Show Number: ?");
            expect(
                debuggerWidget._getBlockRepresentation(
                    "increment",
                    null,
                    emptyBlockMap.inc1,
                    emptyBlockMap,
                    1,
                    false,
                    null
                )
            ).toBe("Increment --> Color: ?, Amount: ?");
            expect(
                debuggerWidget._getBlockRepresentation(
                    "incrementOne",
                    null,
                    emptyBlockMap.incone1,
                    emptyBlockMap,
                    1,
                    false,
                    null
                )
            ).toBe('Increment Variable: "?"');
            expect(
                debuggerWidget._getBlockRepresentation(
                    "playdrum",
                    null,
                    emptyBlockMap.drum1,
                    emptyBlockMap,
                    1,
                    false,
                    null
                )
            ).toBe("Play Drum → ?");
            expect(
                debuggerWidget._getBlockRepresentation(
                    "plus",
                    null,
                    emptyBlockMap.plus1,
                    emptyBlockMap,
                    1,
                    false,
                    null
                )
            ).toBe("Add --> ? + ? = ?");
            expect(
                debuggerWidget._getBlockRepresentation(
                    "pitch",
                    null,
                    emptyBlockMap.pitch1,
                    emptyBlockMap,
                    1,
                    false,
                    null
                )
            ).toBe("Pitch --> Solfege: ?, Octave: ?");
            expect(
                debuggerWidget._getBlockRepresentation(
                    "print",
                    null,
                    emptyBlockMap.print1,
                    emptyBlockMap,
                    1,
                    false,
                    null
                )
            ).toBe('Print: ""');
        });

        test("handles _getDrumName and _getNamedBoxValue when block type is string format", () => {
            const blockMap = {
                d1: ["d1", "drumname"],
                n1: ["n1", "namedbox"],
                o1: ["o1", "other"]
            };
            expect(debuggerWidget._getDrumName("d1", blockMap)).toBeNull();
            expect(debuggerWidget._getDrumName("o1", blockMap)).toBeNull();
            expect(debuggerWidget._getNamedBoxValue("n1", blockMap)).toBeNull();
            expect(debuggerWidget._getNamedBoxValue("o1", blockMap)).toBeNull();
        });

        test("formats project fallback when no start block is present and handles missing connections", () => {
            const projectWithoutStart = [["f1", "forward", null, null, ["missingChild"]]];
            const text = debuggerWidget._convertProjectToLLMFormat(projectWithoutStart);
            expect(text).toContain("Forward");
        });

        test("safely removes typing indicator without data-animation-id attribute", () => {
            const indicator = document.createElement("div");
            indicator.className = "typing-indicator";
            debuggerWidget.chatLog.appendChild(indicator);

            expect(debuggerWidget.chatLog.children.length).toBe(1);
            debuggerWidget._hideTypingIndicator();
            expect(debuggerWidget.chatLog.children.length).toBe(0);
        });

        test("safely appends message with unrecognized message type", () => {
            const customMessage = {
                type: "custom_alert",
                content: "A custom notice",
                timestamp: new Date().toISOString()
            };
            debuggerWidget._addMessageToUI(customMessage);

            expect(debuggerWidget.chatLog.children.length).toBe(1);
        });
    });

    describe("Edit tab", () => {
        const before = JSON.stringify([[0, "start", 100, 100, [null, null, null]]]);
        const fixed = [[0, "start", 100, 100, [null, 1, null]]];
        const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0));
        let widget;
        let activity;
        let originalFetch;

        beforeEach(() => {
            originalFetch = global.fetch;
            global.fetch = jest.fn();
            activity = {
                textMsg: jest.fn(),
                prepareExport: jest.fn(() => before),
                sendAllToTrash: jest.fn(),
                blocks: {
                    loadNewBlocks: jest.fn(),
                    blockList: [],
                    runAfterLoad: jest.fn(callback => callback())
                }
            };
            widget = new AIDebuggerWidget();
            widget.activity = activity;
            widget.chatLog = document.createElement("div");
            widget.widgetWindow = {};
            widget._undoButton = document.createElement("div");
            widget._undoButton.style.display = "none";
            widget._lifecycle.giveConsent();
            widget._lifecycle.mount();
            widget.chatHistory = [
                { type: "user", content: "It should play three times", timestamp: "" }
            ];
        });

        afterEach(() => {
            global.fetch = originalFetch;
        });

        test("asks what to change when there is no request and no chat", () => {
            widget.chatHistory = [];
            widget._fixProject("");
            expect(global.fetch).not.toHaveBeenCalled();
            expect(widget.chatLog.textContent).toContain("Tell me what to change first");
        });

        test("sends a typed change as the prompt, not twice in the history", async () => {
            widget.chatHistory = [];
            global.fetch.mockResolvedValueOnce({
                ok: true,
                json: async () => ({ response: "Done.", project: fixed })
            });

            widget._fixProject("make it play three times");
            await flushPromises();

            const body = JSON.parse(global.fetch.mock.calls[0][1].body);
            expect(body.prompt).toBe("make it play three times");
            expect(body.history).toEqual([]);
            expect(widget.chatHistory[0]).toEqual(
                expect.objectContaining({ type: "user", content: "make it play three times" })
            );
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith(fixed);
        });

        describe("borrowing from another project", () => {
            const drums = '[[0,"start",0,0,[null,null,null]]]';

            beforeEach(() => {
                global.extractProjectDataFromHTML = html => {
                    const match = html.match('<div class="code" id="codeBlock">([\\s\\S]*?)</div>');
                    return match ? match[1] : null;
                };
                global.unescapeHTML = text => text.replace(/&quot;/g, '"');
                widget._borrowChip = document.createElement("div");
                widget._borrowText = document.createElement("span");
                widget._borrowRemove = document.createElement("button");
                widget._borrowFile = null;
            });

            test("reads a project saved as an .html file", () => {
                const html =
                    '<html><body><div class="code" id="codeBlock">' +
                    "[[0,&quot;start&quot;,0,0,[null,null,null]]]</div></body></html>";
                widget._addBorrowFile("drums.html", html);
                expect(widget._borrowedProject()).toEqual({ name: "drums.html", data: drums });
                expect(widget._borrowText.textContent).toContain("Borrowing from drums.html");
                expect(widget._borrowRemove.style.display).toBe("");
            });

            test("reads a project saved as a .tb file", () => {
                widget._addBorrowFile("drums.tb", drums);
                expect(widget._borrowedProject()).toEqual({ name: "drums.tb", data: drums });
            });

            test("reads a project containing the word 'html' in block data", () => {
                const projectWithHtml = JSON.stringify([
                    [0, "start", 0, 0, [null, 1]],
                    [1, ["text", { value: "learning html" }], 0, 0, [0]]
                ]);
                widget._addBorrowFile("lesson.json", projectWithHtml);
                expect(widget._borrowedProject()).toEqual({
                    name: "lesson.json",
                    data: projectWithHtml
                });
            });

            test("says so when a file holds no project", () => {
                widget._addBorrowFile("notes.txt", "my shopping list");
                expect(widget._borrowedProject()).toBeNull();
                expect(widget.chatLog.textContent).toContain("Cannot load project from the file");
            });

            test("shows the file only while there is one, and Remove forgets it", () => {
                widget._showBorrowFile();
                expect(widget._borrowChip.style.display).toBe("none");
                widget._addBorrowFile("drums.tb", drums);
                expect(widget._borrowChip.style.display).toBe("");
                widget._borrowRemove.onclick = () => widget._clearBorrowFile();
                widget._borrowRemove.onclick();
                expect(widget._borrowedProject()).toBeNull();
                expect(widget._borrowChip.style.display).toBe("none");
            });

            test("sends the dropped project with a change, once", async () => {
                global.fetch.mockResolvedValueOnce({
                    ok: true,
                    json: async () => ({ response: "Done.", project: fixed })
                });
                widget._addBorrowFile("drums.tb", drums);

                widget._fixProject("make the drums play along");
                await flushPromises();

                const body = JSON.parse(global.fetch.mock.calls[0][1].body);
                expect(body.source_code).toBe(drums);
                expect(widget.chatHistory.at(-2).content).toBe(
                    "make the drums play along\n(Borrowing from: drums.tb)"
                );
                expect(widget._borrowedProject()).toBeNull();
            });

            test("Do it for me sends the dropped project", async () => {
                global.fetch.mockResolvedValueOnce({
                    ok: true,
                    json: async () => ({ response: "Done.", project: fixed })
                });
                widget.chatHistory.push({ type: "user", content: "can you use these drums?" });
                const bubble = document.createElement("div");
                bubble.appendChild(document.createElement("div"));
                widget._offerChange(bubble);
                widget._addBorrowFile("drums.tb", drums);

                bubble.querySelector(".aidebugger-do-it").onclick();
                await flushPromises();

                expect(JSON.parse(global.fetch.mock.calls[0][1].body).source_code).toBe(drums);
                expect(widget.chatHistory.at(-2).content).toBe(
                    "Do it for me\n(Borrowing from: drums.tb)"
                );
                expect(widget._borrowedProject()).toBeNull();
            });

            test("a starter that changes the project sends the dropped project", async () => {
                global.fetch.mockResolvedValueOnce({
                    ok: true,
                    json: async () => ({ response: "Done.", project: fixed })
                });
                widget._showStart();
                widget._addBorrowFile("drums.tb", drums);

                widget.chatLog.querySelectorAll(".aidebugger-starter")[1].onclick();
                await flushPromises();

                expect(JSON.parse(global.fetch.mock.calls[0][1].body).source_code).toBe(drums);
                expect(widget._borrowedProject()).toBeNull();
            });

            test("does not send a dropped project removed before consent", async () => {
                global.fetch.mockResolvedValueOnce({
                    ok: true,
                    json: async () => ({ response: "Done.", project: fixed })
                });
                widget._lifecycle.hasConsent = () => false;
                widget._showConsentBanner = jest.fn();
                widget._addBorrowFile("drums.tb", drums);

                widget._fixProject("add drums");
                widget._clearBorrowFile();
                expect(global.fetch).not.toHaveBeenCalled();
                widget._lifecycle.hasConsent = () => true;
                widget._showConsentBanner.mock.calls[0][0]();
                await flushPromises();

                expect(JSON.parse(global.fetch.mock.calls[0][1].body)).not.toHaveProperty(
                    "source_code"
                );
                expect(widget.chatHistory.at(-2).content).toBe("add drums");
            });

            test("sends the project that is there once consent is given", async () => {
                global.fetch.mockResolvedValueOnce({
                    ok: true,
                    json: async () => ({ response: "Done.", project: fixed })
                });
                widget._lifecycle.hasConsent = () => false;
                widget._showConsentBanner = jest.fn();

                widget._fixProject("add drums");
                widget._addBorrowFile("drums.tb", drums);
                widget._lifecycle.hasConsent = () => true;
                widget._showConsentBanner.mock.calls[0][0]();
                await flushPromises();

                expect(JSON.parse(global.fetch.mock.calls[0][1].body).source_code).toBe(drums);
                expect(widget.chatHistory.at(-2).content).toBe(
                    "add drums\n(Borrowing from: drums.tb)"
                );
                expect(widget._borrowedProject()).toBeNull();
            });

            test("a change without a dropped project sends none", async () => {
                global.fetch.mockResolvedValueOnce({
                    ok: true,
                    json: async () => ({ response: "Done.", project: fixed })
                });

                widget._fixProject("make it louder");
                await flushPromises();

                expect(JSON.parse(global.fetch.mock.calls[0][1].body)).not.toHaveProperty(
                    "source_code"
                );
            });

            test("a new project never sends it and keeps it", async () => {
                global.fetch.mockResolvedValueOnce({
                    ok: true,
                    json: async () => ({ response: "I made **Drums**.", project: fixed })
                });
                widget._addBorrowFile("drums.tb", drums);

                widget._makeProject("a rock drum beat");
                await flushPromises();

                expect(JSON.parse(global.fetch.mock.calls[0][1].body)).not.toHaveProperty(
                    "source_code"
                );
                expect(widget._borrowedProject().name).toBe("drums.tb");
            });
        });

        test("makes a new project and keeps the old one for Undo", async () => {
            global.fetch.mockResolvedValueOnce({
                ok: true,
                json: async () => ({ response: "I made **Drums**.", project: fixed })
            });

            widget._makeProject("a rock drum beat");
            await flushPromises();

            expect(global.fetch).toHaveBeenCalledWith(
                "http://localhost:8000/make",
                expect.objectContaining({
                    body: JSON.stringify({ description: "a rock drum beat", code: before })
                })
            );
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith(fixed);
            expect(widget._projectBeforeFix).toBe(before);
        });

        test("makes a new project after consent without analyzing the old one", async () => {
            aiWidgetConsent.given = false;
            const loadProjectSpy = jest.spyOn(widget, "_loadProjectAndInitialize");
            global.fetch.mockResolvedValueOnce({
                ok: true,
                json: async () => ({ response: "I made **Drums**.", project: fixed })
            });

            widget._makeProject("a rock drum beat");
            expect(global.fetch).not.toHaveBeenCalled();
            const buttons = widget.chatLog.querySelectorAll(".aidebugger-consent-banner button");
            expect(buttons[0].textContent).toBe("Agree and continue");
            buttons[0].onclick();
            await flushPromises();

            expect(loadProjectSpy).not.toHaveBeenCalled();
            expect(global.fetch).toHaveBeenCalledTimes(1);
            expect(global.fetch.mock.calls[0][0]).toBe("http://localhost:8000/make");
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith(fixed);
        });

        test("asks what to make when the description is empty", () => {
            widget._makeProject("  ");
            expect(global.fetch).not.toHaveBeenCalled();
            expect(widget.chatLog.textContent).toContain("Tell me what project to make");
        });

        test("a second Make press while the first is running says it is still working", () => {
            global.fetch.mockImplementation(() => new Promise(() => {}));
            widget.messageInput = document.createElement("input");
            widget.messageInput.value = "a rock drum beat";

            widget._makeProject(widget.messageInput.value);
            // The first press emptied the box, so the second one reads "".
            widget._makeProject(widget.messageInput.value);

            expect(global.fetch).toHaveBeenCalledTimes(1);
            expect(widget.chatLog.textContent).not.toContain("Tell me what project to make");
            expect(widget.chatLog.textContent).toContain("still working");
        });

        test("a chat sent while a change is running says it is still working", () => {
            global.fetch.mockImplementation(() => new Promise(() => {}));
            widget.messageInput = document.createElement("input");

            widget._fixProject("make it faster");
            widget.messageInput.value = "Why is it quiet?";
            widget._sendMessage();

            expect(global.fetch).toHaveBeenCalledTimes(1);
            expect(widget.chatHistory.map(message => message.content)).not.toContain(
                "Why is it quiet?"
            );
            // Kept, so the child can send it once the change is done.
            expect(widget.messageInput.value).toBe("Why is it quiet?");
            expect(widget.chatLog.textContent).toContain("still working");
        });

        test("loads the fixed project and keeps the old one for Undo", async () => {
            global.fetch.mockResolvedValueOnce({
                ok: true,
                json: async () => ({ response: "I changed repeat to 3.", project: fixed })
            });

            widget._fixProject();
            await flushPromises();

            expect(global.fetch).toHaveBeenCalledWith(
                "http://localhost:8000/fix",
                expect.objectContaining({
                    body: expect.stringContaining("It should play three times")
                })
            );
            expect(activity.sendAllToTrash).toHaveBeenCalledWith(false, true, false);
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith(fixed);
            expect(widget._projectBeforeFix).toBe(before);
            expect(widget._undoButton.style.display).toBe("");
            expect(widget.chatHistory[widget.chatHistory.length - 1].content).toBe(
                "I changed repeat to 3."
            );
            expect(widget._isProcessing).toBe(false);

            widget._undoFix();
            expect(activity.blocks.loadNewBlocks).toHaveBeenLastCalledWith(JSON.parse(before));
            expect(widget._projectBeforeFix).toBeNull();
            expect(widget._undoButton.style.display).toBe("none");
        });

        test("Undo sits under the reply to a change, and goes once used", async () => {
            global.fetch.mockResolvedValue({
                ok: true,
                json: async () => ({ response: "I changed repeat to 3.", project: fixed })
            });

            widget._fixProject("make it play three times");
            await flushPromises();
            widget._fixProject("make it louder");
            await flushPromises();

            const offers = widget.chatLog.querySelectorAll(".aidebugger-undo");
            // Only the last change can be undone.
            expect(offers.length).toBe(1);
            expect(widget.chatLog.lastChild.contains(offers[0])).toBe(true);
            offers[0].onclick();
            expect(widget._projectBeforeFix).toBeNull();
            expect(widget.chatLog.querySelector(".aidebugger-undo")).toBeNull();
        });

        test("a typed change empties the box, and Do it for me leaves it", async () => {
            global.fetch.mockResolvedValue({
                ok: true,
                json: async () => ({ response: "Done.", project: fixed })
            });
            widget.messageInput = document.createElement("input");

            widget.messageInput.value = "make it louder";
            widget._fixProject(widget.messageInput.value);
            await flushPromises();
            expect(widget.messageInput.value).toBe("");

            widget.messageInput.value = "and then";
            widget._fixProject("", "Do it for me");
            await flushPromises();
            expect(widget.messageInput.value).toBe("and then");
        });

        test("block names in a reply light up the matching blocks on hover", () => {
            const block = (name, label) => ({
                name: name,
                trash: false,
                protoblock: { staticLabels: [label] },
                highlight: jest.fn(),
                unhighlight: jest.fn()
            });
            activity.refreshCanvas = jest.fn();
            activity.blocks.blockList = [
                block("repeat", "repeat"),
                block("settimbre", "set instrument"),
                block("pitch", "pitch"),
                { ...block("repeat", "repeat"), trash: true },
                block("setmasterbpm2", "beats per minute"),
                block("octave", "octave")
            ];

            expect(widget._blocksNamedBy("repeat 4")).toEqual([0]);
            expect(widget._blocksNamedBy("set instrument guitar")).toEqual([1]);
            expect(widget._blocksNamedBy("pitch name E, octave 5")).toEqual([2]);
            expect(widget._blocksNamedBy("master beats per minute bpm 180")).toEqual([4]);
            expect(widget._blocksNamedBy("forever")).toEqual([]);

            const body = document.createElement("div");
            body.innerHTML = "<p>Use <code>repeat 4</code> and <code>forever</code>.</p>";
            widget._linkBlockNames(body);
            const [linked, plain] = body.querySelectorAll("code");
            expect(linked.classList.contains("ai-block-link")).toBe(true);
            expect(plain.classList.contains("ai-block-link")).toBe(false);

            linked.dispatchEvent(new Event("mouseenter"));
            expect(activity.blocks.blockList[0].highlight).toHaveBeenCalled();
            linked.dispatchEvent(new Event("mouseleave"));
            expect(activity.blocks.blockList[0].unhighlight).toHaveBeenCalled();

            expect(linked.tabIndex).toBe(0);
            expect(linked.title).toBe("Hover to see this block in your project");
            expect(linked.getAttribute("aria-label")).toBe(
                "repeat 4: Hover to see this block in your project"
            );
            linked.dispatchEvent(new Event("focus"));
            expect(activity.blocks.blockList[0].highlight).toHaveBeenCalledTimes(2);
            linked.dispatchEvent(new Event("blur"));
            expect(activity.blocks.blockList[0].unhighlight).toHaveBeenCalledTimes(2);
            expect(activity.blocks.blockList[3].highlight).not.toHaveBeenCalled();
        });

        test("keeps focused block highlighted across pointer hover until blur", () => {
            const makeBlock = (name, label) => ({
                name: name,
                trash: false,
                protoblock: { staticLabels: [label] },
                highlight: jest.fn(),
                unhighlight: jest.fn()
            });
            activity.refreshCanvas = jest.fn();
            const repeatBlock = makeBlock("repeat", "repeat");
            const pitchBlock = makeBlock("pitch", "pitch");
            activity.blocks.blockList = [repeatBlock, pitchBlock];

            const body = document.createElement("div");
            body.innerHTML = "<p>Check <code>repeat 4</code> and <code>pitch name E</code>.</p>";
            widget._linkBlockNames(body);
            const [repeatLink, pitchLink] = body.querySelectorAll("code");

            // Focus -> mouseenter -> mouseleave on the same reference keeps highlight until blur.
            repeatLink.dispatchEvent(new Event("focus"));
            expect(repeatBlock.highlight).toHaveBeenCalledTimes(1);
            expect(repeatBlock.unhighlight).not.toHaveBeenCalled();

            repeatLink.dispatchEvent(new Event("mouseenter"));
            repeatLink.dispatchEvent(new Event("mouseleave"));
            expect(repeatBlock.unhighlight).not.toHaveBeenCalled();

            repeatLink.dispatchEvent(new Event("blur"));
            expect(repeatBlock.unhighlight).toHaveBeenCalledTimes(1);

            // Moving pointer over another link while focused temporarily switches, then restores focus.
            repeatLink.dispatchEvent(new Event("focus"));
            expect(repeatBlock.highlight).toHaveBeenCalledTimes(2);

            pitchLink.dispatchEvent(new Event("mouseenter"));
            expect(repeatBlock.unhighlight).toHaveBeenCalledTimes(2);
            expect(pitchBlock.highlight).toHaveBeenCalledTimes(1);

            pitchLink.dispatchEvent(new Event("mouseleave"));
            expect(pitchBlock.unhighlight).toHaveBeenCalledTimes(1);
            expect(repeatBlock.highlight).toHaveBeenCalledTimes(3);

            repeatLink.dispatchEvent(new Event("blur"));
            expect(repeatBlock.unhighlight).toHaveBeenCalledTimes(3);

            // Blurring while still hovering keeps highlight until pointer exits.
            repeatLink.dispatchEvent(new Event("mouseenter"));
            repeatLink.dispatchEvent(new Event("focus"));
            repeatLink.dispatchEvent(new Event("blur"));
            expect(repeatBlock.unhighlight).toHaveBeenCalledTimes(3);
            repeatLink.dispatchEvent(new Event("mouseleave"));
            expect(repeatBlock.unhighlight).toHaveBeenCalledTimes(4);

            // Clearing chat while a block reference remains focused drops stale state.
            const clearDiv = document.createElement("div");
            clearDiv.innerHTML = "<p>First <code>repeat 4</code>.</p>";
            widget._linkBlockNames(clearDiv);
            const [detachedLink] = clearDiv.querySelectorAll("code");
            widget.chatLog.appendChild(clearDiv);

            detachedLink.dispatchEvent(new Event("focus"));
            expect(widget._focusedBlockLink).toBe(detachedLink);

            widget._clearChat();

            expect(widget._focusedBlockLink).toBeNull();
            expect(widget._hoveredBlockLink).toBeNull();
            expect(repeatBlock.unhighlight).toHaveBeenCalledTimes(5);

            // Hovering and leaving a new reference must not restore the detached highlight.
            const newDiv = document.createElement("div");
            newDiv.innerHTML = "<p>Next <code>pitch name E</code>.</p>";
            widget._linkBlockNames(newDiv);
            const [freshLink] = newDiv.querySelectorAll("code");

            freshLink.dispatchEvent(new Event("mouseenter"));
            expect(pitchBlock.highlight).toHaveBeenCalledTimes(2);
            freshLink.dispatchEvent(new Event("mouseleave"));
            expect(pitchBlock.unhighlight).toHaveBeenCalledTimes(2);
            expect(repeatBlock.highlight).toHaveBeenCalledTimes(5);
        });

        test("shows the backend's error and leaves the project alone", async () => {
            global.fetch.mockResolvedValueOnce({
                ok: false,
                json: async () => ({ error: "I can't change this project automatically." })
            });

            widget._fixProject();
            await flushPromises();

            expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
            expect(widget.chatLog.textContent).toContain(
                "I can't change this project automatically."
            );
            expect(widget._projectBeforeFix).toBeNull();
        });

        test("waits for a loading project before changing it or undoing", () => {
            activity.blocks.isLoading = () => true;
            widget._projectBeforeFix = before;

            widget._undoFix();
            widget._fixProject("make it faster");

            expect(activity.sendAllToTrash).not.toHaveBeenCalled();
            expect(activity.blocks.loadNewBlocks).not.toHaveBeenCalled();
            expect(global.fetch).not.toHaveBeenCalled();
            expect(widget._projectBeforeFix).toBe(before);
            expect(widget.chatLog.textContent).toContain("still loading");
        });

        test("offers to make the change a chat reply suggests", async () => {
            widget.messageInput = document.createElement("input");
            global.fetch
                .mockResolvedValueOnce({
                    ok: true,
                    json: async () => ({ response: "Set `repeat 2` to 3.", can_change: true })
                })
                .mockResolvedValueOnce({
                    ok: true,
                    json: async () => ({ response: "Done.", project: fixed })
                });

            widget.messageInput.value = "Can it play three times?";
            widget._sendMessage();
            await flushPromises();

            const offers = widget.chatLog.querySelectorAll(".aidebugger-do-it");
            expect(offers).toHaveLength(1);
            offers[0].onclick();
            await flushPromises();

            expect(global.fetch.mock.calls[1][0]).toBe("http://localhost:8000/fix");
            const body = JSON.parse(global.fetch.mock.calls[1][1].body);
            // No new request: the backend makes the change the chat talked about.
            expect(body.prompt).toBe("");
            expect(body.history.map(message => message.content)).toContain("Set `repeat 2` to 3.");
            expect(widget.chatHistory.map(message => message.content)).toContain("Do it for me");
            expect(widget.chatLog.querySelectorAll(".aidebugger-do-it")).toHaveLength(0);
            expect(activity.blocks.loadNewBlocks).toHaveBeenCalledWith(fixed);
        });

        test("offers a change only under the latest reply that suggests one", async () => {
            widget.messageInput = document.createElement("input");
            global.fetch
                .mockResolvedValueOnce({
                    ok: true,
                    json: async () => ({ response: "Set `repeat 2` to 3.", can_change: true })
                })
                .mockResolvedValueOnce({
                    ok: true,
                    json: async () => ({ response: "A repeat plays its blocks again." })
                });

            widget.messageInput.value = "Can it play three times?";
            widget._sendMessage();
            await flushPromises();
            widget.messageInput.value = "What does repeat do?";
            widget._sendMessage();
            await flushPromises();

            expect(widget.chatLog.querySelectorAll(".aidebugger-do-it")).toHaveLength(0);
        });

        test("finds the blocks a change added or edited, not the ones it kept", () => {
            const old = [
                [0, "start", 100, 100, [null, 1, null]],
                [1, "repeat", 0, 0, [0, 2, null, null]],
                [2, ["number", { value: 2 }], 0, 0, [1]],
                [3, "hidden", 0, 0, [1, null]]
            ];
            const changed = [
                [0, "start", 300, 100, [null, 1, null]],
                [1, "settimbre", 0, 0, [0, 2, 3, null]],
                [2, ["voicename", { value: "guitar" }], 0, 0, [1]],
                [3, "repeat", 0, 0, [1, 4, null, null]],
                [4, ["number", { value: 3 }], 0, 0, [3]],
                [5, "hidden", 0, 0, [3, null]]
            ];

            // The start block moved and the repeat moved inside the new
            // instrument block, so neither counts. The 2 became a 3.
            expect(widget._changedBlocks(old, changed)).toEqual([1, 2, 4]);
        });

        test("lights the blocks a change added once they are loaded", async () => {
            const canvasBlock = () => ({ highlight: jest.fn(), unhighlight: jest.fn() });
            // Two blocks are already in the list, so the loaded ones start at id 2.
            activity.blocks.blockList = [canvasBlock(), canvasBlock()];
            activity.blocks.loadNewBlocks.mockImplementation(project =>
                project.forEach(() => activity.blocks.blockList.push(canvasBlock()))
            );
            const withInstrument = [
                [0, "start", 100, 100, [null, 1, null]],
                [1, "settimbre", 0, 0, [0, 2, null, null]],
                [2, ["voicename", { value: "guitar" }], 0, 0, [1]]
            ];
            global.fetch.mockResolvedValueOnce({
                ok: true,
                json: async () => ({ response: "Added a guitar.", project: withInstrument })
            });

            widget._fixProject("play it on a guitar");
            await flushPromises();

            const lit = activity.blocks.blockList.map(block => block.highlight.mock.calls.length);
            expect(lit).toEqual([0, 0, 0, 1, 1]);
            widget._clearBlockHighlights();
            expect(activity.blocks.blockList[3].unhighlight).toHaveBeenCalled();
        });

        test("a new project lights nothing, since all of it is new", async () => {
            global.fetch.mockResolvedValueOnce({
                ok: true,
                json: async () => ({ response: "I made **Drums**.", project: fixed })
            });

            widget._makeProject("a rock drum beat");
            await flushPromises();

            expect(activity.blocks.runAfterLoad).not.toHaveBeenCalled();
        });

        test("the light on changed blocks goes off after a few seconds", () => {
            jest.useFakeTimers();
            const lit = { highlight: jest.fn(), unhighlight: jest.fn() };
            activity.blocks.blockList = [lit];

            widget._showChangedBlocks([0]);
            expect(lit.highlight).toHaveBeenCalled();
            jest.advanceTimersByTime(5000);
            expect(lit.unhighlight).toHaveBeenCalled();
            jest.useRealTimers();
        });

        test("restores focused or hovered block highlight when change glow expires", () => {
            jest.useFakeTimers();
            try {
                const changedBlock = {
                    name: "play",
                    trash: false,
                    protoblock: { staticLabels: ["play"] },
                    highlight: jest.fn(),
                    unhighlight: jest.fn()
                };
                const focusedBlock = {
                    name: "repeat",
                    trash: false,
                    protoblock: { staticLabels: ["repeat"] },
                    highlight: jest.fn(),
                    unhighlight: jest.fn()
                };
                const hoveredBlock = {
                    name: "pitch",
                    trash: false,
                    protoblock: { staticLabels: ["pitch"] },
                    highlight: jest.fn(),
                    unhighlight: jest.fn()
                };
                activity.blocks.blockList = [changedBlock, focusedBlock, hoveredBlock];

                const body = document.createElement("div");
                body.innerHTML = "<p><code>repeat 4</code> and <code>pitch name E</code></p>";
                widget._linkBlockNames(body);
                const [repeatLink, pitchLink] = body.querySelectorAll("code");

                // Focused link highlight is restored after the change glow expires.
                repeatLink.dispatchEvent(new Event("focus"));
                expect(focusedBlock.highlight).toHaveBeenCalledTimes(1);

                widget._showChangedBlocks([0]);
                expect(changedBlock.highlight).toHaveBeenCalledTimes(1);

                jest.advanceTimersByTime(5000);
                expect(changedBlock.unhighlight).toHaveBeenCalledTimes(1);
                expect(focusedBlock.highlight).toHaveBeenCalledTimes(2);

                // Hovered link takes precedence over focused link when both are active.
                pitchLink.dispatchEvent(new Event("mouseenter"));
                expect(hoveredBlock.highlight).toHaveBeenCalledTimes(1);

                widget._showChangedBlocks([0]);
                jest.advanceTimersByTime(5000);
                expect(changedBlock.unhighlight).toHaveBeenCalledTimes(2);
                expect(hoveredBlock.highlight).toHaveBeenCalledTimes(2);
                expect(focusedBlock.highlight).toHaveBeenCalledTimes(2);
            } finally {
                jest.useRealTimers();
            }
        });

        test("shows a message when a change comes back without one", async () => {
            global.fetch.mockResolvedValueOnce({
                ok: true,
                json: async () => ({ project: fixed })
            });

            widget._fixProject("make it faster");
            await flushPromises();

            const reply = widget.chatHistory[widget.chatHistory.length - 1];
            expect(reply.content).toBe("I changed your project. Press Undo to go back.");
            expect(widget.chatLog.textContent).not.toContain("undefined");
        });
    });

    describe("Everyday use", () => {
        const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0));
        let widget;
        let activity;
        let widgetWindow;
        let originalFetch;
        let originalWidgetWindows;

        beforeEach(() => {
            originalFetch = global.fetch;
            global.fetch = jest.fn();
            const body = document.createElement("div");
            widgetWindow = {
                clear: jest.fn(),
                show: jest.fn(),
                destroy: jest.fn(),
                sendToCenter: jest.fn(),
                isMaximized: jest.fn(() => false),
                getWidgetBody: jest.fn(() => body),
                addButton: jest.fn(() => document.createElement("button")),
                onclose: null,
                onmaximize: null
            };
            originalWidgetWindows = window.widgetWindows;
            window.widgetWindows = { windowFor: jest.fn(() => widgetWindow) };
            activity = {
                isInputON: false,
                textMsg: jest.fn(),
                prepareExport: jest.fn(() => "[]")
            };
            widget = new AIDebuggerWidget();
            widget._lifecycle.giveConsent();
        });

        afterEach(() => {
            global.fetch = originalFetch;
            window.widgetWindows = originalWidgetWindows;
        });

        test("running the block again while a reply is on its way leaves Send working", () => {
            global.fetch.mockImplementation(() => new Promise(() => {}));
            widget.init(activity);
            widget.messageInput.value = "Why is it quiet?";
            widget._sendMessage();
            const pending = [...widget._lifecycle.pendingRequests][0];
            expect(widget._isProcessing).toBe(true);

            widget.init(activity);

            expect(pending.signal.aborted).toBe(true);
            expect(widget._isProcessing).toBe(false);
            expect(widget.chatLog.querySelector(".typing-indicator")).toBeNull();
            widget.messageInput.value = "Hello again";
            widget._sendMessage();
            expect(global.fetch).toHaveBeenCalledTimes(2);
        });

        test("caps the input at the server's 2000 characters", () => {
            widget.init(activity);
            expect(widget.messageInput.maxLength).toBe(2000);
        });

        test("shows the server's reason when it refuses a question", async () => {
            const errorSpy = jest.spyOn(console, "error").mockImplementation(() => {});
            global.fetch.mockResolvedValueOnce({
                ok: false,
                status: 429,
                statusText: "Too Many Requests",
                json: async () => ({
                    error: "That is a lot of requests in one minute. Please wait a little."
                })
            });
            widget.init(activity);
            widget.messageInput.value = "Why is it quiet?";
            widget._sendMessage();
            await flushPromises();

            expect(widget.chatLog.textContent).toContain(
                "That is a lot of requests in one minute. Please wait a little."
            );
            expect(widget.chatLog.textContent).not.toContain("check your connection");
            expect(widget._isProcessing).toBe(false);
            errorSpy.mockRestore();
        });

        test("Change my project and Make a new project use the words in the box", () => {
            const fix = jest.spyOn(widget, "_fixProject").mockImplementation(() => {});
            const make = jest.spyOn(widget, "_makeProject").mockImplementation(() => {});
            widget.init(activity);
            const button = label =>
                [...widgetWindow.getWidgetBody().querySelectorAll("button")].find(
                    b => b.textContent === label
                );

            widget.messageInput.value = "add drums";
            button("Change my project").onclick();
            expect(fix).toHaveBeenCalledWith("add drums");
            button("Make a new project").onclick();
            expect(make).toHaveBeenCalledWith("add drums");
        });

        test("the starters ask, change and make what they say", () => {
            const send = jest.spyOn(widget, "_sendMessage").mockImplementation(() => {});
            const fix = jest.spyOn(widget, "_fixProject").mockImplementation(() => {});
            const make = jest.spyOn(widget, "_makeProject").mockImplementation(() => {});
            widget.init(activity);

            const starters = widget.chatLog.querySelectorAll(".aidebugger-starter");
            expect(starters.length).toBe(3);
            starters[0].onclick();
            expect(widget.messageInput.value).toBe("Why won't my project play?");
            expect(send).toHaveBeenCalled();
            starters[1].onclick();
            expect(fix).toHaveBeenCalledWith("Add drums to my song");
            starters[2].onclick();
            expect(make).toHaveBeenCalledWith("a song about rain");
        });

        test("a project file dropped anywhere on the debugger is borrowed from", () => {
            const read = jest.spyOn(widget, "_readBorrowFile").mockImplementation(() => {});
            widget.init(activity);
            const area = widget.chatLog.parentElement;
            const file = { name: "drums.html" };
            const event = {
                preventDefault: jest.fn(),
                stopPropagation: jest.fn(),
                dataTransfer: { files: [file] }
            };

            area.ondrop(event);

            expect(read).toHaveBeenCalledWith(file);
            // Or the canvas would open it in place of the project.
            expect(event.stopPropagation).toHaveBeenCalled();
            expect(widget._borrowChip.style.display).toBe("none");
        });
    });
});
