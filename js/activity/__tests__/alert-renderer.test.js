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

"use strict";

const { setupAlertRenderer, AlertRenderer } = require("../alert-renderer.js");
const { setupAlertController } = require("../alert-controller.js");

// Setup globals before loading or running the tests
global.MSGBLOCK = "fill_color stroke_color";
global.base64Encode = s => s;
global.NOMICERRORMSG = "nomic";
global.NOSTRINGERRORMSG = "nostring";
global.EMPTYHEAPERRORMSG = "emptyheap";
global.NOSQRTERRORMSG = "nosqrt";
global.NOACTIONERRORMSG = "noaction";
global.NOBOXERRORMSG = "nobox";
global.ZERODIVIDEERRORMSG = "zerodivide";
global.NANERRORMSG = "nan";
global.NOINPUTERRORMSG = "noinput";

// Mock window.btoa
global.window = {
    btoa: s => s
};

// Mock Image
global.Image = class {
    constructor() {
        this.onload = null;
        this._src = "";
    }
    get src() {
        return this._src;
    }
    set src(val) {
        this._src = val;
        // Instantly trigger onload asynchronously
        setTimeout(() => {
            if (this.onload) this.onload();
        }, 0);
    }
};

// Mock createjs
global.createjs = {
    Container: class {
        constructor() {
            this.children = [];
            this.visible = true;
            this.x = 0;
            this.y = 0;
            this.hitArea = null;
            this._listeners = {};
            this.cache = jest.fn();
        }
        addChild(child) {
            child.parent = this;
            this.children.push(child);
        }
        removeChild(child) {
            const idx = this.children.indexOf(child);
            if (idx > -1) {
                this.children.splice(idx, 1);
                child.parent = null;
            }
        }
        removeAllChildren() {
            this.children.forEach(c => {
                c.parent = null;
            });
            this.children = [];
        }
        getBounds() {
            return { x: 0, y: 0, width: 100, height: 100 };
        }
        setChildIndex(child, index) {
            const idx = this.children.indexOf(child);
            if (idx > -1) {
                this.children.splice(idx, 1);
                this.children.splice(index, 0, child);
            }
        }
        on(evt, handler) {
            this._listeners[evt] = handler;
        }
        trigger(evt) {
            if (this._listeners[evt]) {
                this._listeners[evt]();
            }
        }
    },
    Bitmap: class {
        constructor(img) {
            this.image = img;
            this.parent = null;
        }
    },
    Text: class {
        constructor(text, font, color) {
            this.text = text;
            this.font = font;
            this.color = color;
            this.parent = null;
            this.x = 0;
            this.y = 0;
            this.lineWidth = null;
            this.lineHeight = 0;
        }
        _getMeasuredWidth(value) {
            return String(value).length * 10;
        }
        getMetrics() {
            const maxChars = Math.max(1, Math.floor((this.lineWidth || 1000) / 10));
            const lines = [];
            String(this.text || "")
                .split(/\r\n|\r|\n/)
                .forEach(paragraph => {
                    const words = paragraph.split(/\s+/).filter(Boolean);
                    if (words.length === 0) {
                        lines.push("");
                        return;
                    }
                    let line = words[0];
                    for (let i = 1; i < words.length; i++) {
                        if ((line + " " + words[i]).length <= maxChars) {
                            line += " " + words[i];
                        } else {
                            lines.push(line);
                            line = words[i];
                        }
                    }
                    lines.push(line);
                });
            return { lines, lineHeight: this.lineHeight || 20 };
        }
    },
    Shape: class {
        constructor() {
            this.parent = null;
            this.x = 0;
            this.y = 0;
            this.rotation = 0;
            this.bounds = null;
            this.graphics = {
                clear: () => this.graphics,
                beginFill: () => this.graphics,
                drawRect: (x, y, width, height) => {
                    this.bounds = { x, y, width, height };
                    return this.graphics;
                },
                setStrokeStyle: () => this.graphics,
                beginStroke: () => this.graphics,
                moveTo: jest.fn(() => this.graphics),
                lineTo: () => this.graphics
            };
        }
    }
};

function makeMockActivity() {
    return {
        stage: new global.createjs.Container(),
        canvas: { width: 1000, height: 1000 },
        turtleBlocksScale: 1,
        msgText: null,
        errorMsgText: null,
        errorArtwork: {},
        errorMsgArrow: null,
        blocksContainer: { x: 10, y: 20 },
        blocks: {
            blockList: {
                "block-1": {
                    collapsed: false,
                    container: { x: 100, y: 200 }
                },
                "block-collapsed": {
                    collapsed: true,
                    container: { x: 300, y: 400 }
                }
            }
        },
        printText: { classList: { add: jest.fn(), remove: jest.fn() } },
        printTextContent: {
            replaceChildren: jest.fn(),
            appendChild: jest.fn(),
            textContent: ""
        },
        errorText: { classList: { add: jest.fn(), remove: jest.fn() }, style: { display: "" } },
        errorTextContent: { textContent: "" },
        refreshCanvas: jest.fn()
    };
}

describe("setupAlertRenderer", () => {
    test("attaches alertRenderer instance and wraps functions on activity", () => {
        const activity = makeMockActivity();
        setupAlertRenderer(activity);

        expect(activity.alertRenderer).toBeInstanceOf(AlertRenderer);
        expect(typeof activity._createMsgContainer).toBe("function");
        expect(typeof activity._createErrorContainers).toBe("function");
        expect(typeof activity._makeErrorArtwork).toBe("function");
        expect(typeof activity._hideAlertUI).toBe("function");
        expect(typeof activity._hideArrows).toBe("function");
    });
});

describe("AlertRenderer creation and caching", () => {
    let activity;
    let renderer;

    beforeEach(() => {
        activity = makeMockActivity();
        setupAlertRenderer(activity);
        renderer = activity.alertRenderer;
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    test("createMsgContainer loads image and registers message callback", () => {
        const callback = jest.fn();
        renderer.createMsgContainer("#ffffff", "#7a7a7a", callback, 130);

        jest.advanceTimersByTime(1);

        expect(callback).toHaveBeenCalled();
        expect(activity.msgText).toBeInstanceOf(global.createjs.Text);
        expect(activity.stage.children.length).toBe(1);

        const container = activity.stage.children[0];
        expect(container.x).toBe(12);
        expect(container.y).toBe(130);
        expect(container.scaleX).toBe(1);
        expect(container.scaleY).toBe(1);
        expect(container.msgBlock.scaleX).toBeCloseTo(0.976);
        expect(container.msgBlock.scaleY).toBe(1);
        expect(activity.msgText.lineWidth).toBe(936);
    });

    test("createMsgContainer centers the 1000px box in the canvas", () => {
        activity.canvas.width = 1280;
        renderer.createMsgContainer("#ffffff", "#7a7a7a", jest.fn(), 130);
        jest.advanceTimersByTime(1);

        const container = activity.stage.children[0];
        expect(container.x).toBe(140);
        expect(container.scaleX).toBe(1);
        expect(container.scaleY).toBe(1);
        expect(container.msgBlock.scaleX).toBe(1);
        expect(container.msgBlock.scaleY).toBe(1);
    });

    test("createMsgContainer resizes the box to fit a narrow canvas", () => {
        activity.canvas.width = 800;
        renderer.createMsgContainer("#ffffff", "#7a7a7a", jest.fn(), 130);
        jest.advanceTimersByTime(1);

        const container = activity.stage.children[0];
        expect(container.x).toBe(12);
        expect(container.scaleX).toBe(1);
        expect(container.scaleY).toBe(1);
        expect(container.msgBlock.scaleX).toBeCloseTo(0.776);
        expect(container.msgBlock.scaleY).toBe(1);
        expect(container.x + 1000 * container.msgBlock.scaleX).toBeCloseTo(788);
    });

    test.each([
        [320, 0.296, 256],
        [375, 0.351, 311]
    ])(
        "createMsgContainer keeps 20px text and centers the box on a %ipx canvas",
        (width, boxScale, lineWidth) => {
            activity.canvas.width = width;
            renderer.createMsgContainer("#ffffff", "#7a7a7a", jest.fn(), 130);
            jest.advanceTimersByTime(1);

            const container = activity.stage.children[0];
            const boxWidth = 1000 * container.msgBlock.scaleX;

            expect(container.scaleX).toBe(1);
            expect(container.scaleY).toBe(1);
            expect(activity.msgText.font).toBe("20px Arial");
            expect(container.msgBlock.scaleX).toBeCloseTo(boxScale);
            expect(container.msgBlock.scaleY).toBe(1);
            expect(activity.msgText.lineWidth).toBeCloseTo(lineWidth);
            expect(activity.msgText.x).toBeCloseTo(boxWidth / 2);
            expect(container.x + boxWidth / 2).toBeCloseTo(width / 2);
        }
    );

    test("showErrorMsg keeps 20px text and grows or shrinks the box when text wraps", () => {
        activity.canvas.width = 320;
        renderer.createMsgContainer(
            "#ffcbc4",
            "#ff0031",
            text => {
                activity.errorMsgText = text;
            },
            130
        );
        jest.advanceTimersByTime(1);

        const longMessage =
            "Missing argument (NOINPUTERRORMSG): a required input is empty (e.g. many math/boolean/action/box blocks with an unplugged slot).";
        renderer.showErrorMsg(longMessage);

        const container = activity.errorMsgText.parent;
        const lines = activity.errorMsgText.getMetrics().lines.length;
        const expectedHeight = 42 + (lines - 1) * 26;

        expect(lines).toBeGreaterThan(1);
        expect(activity.errorMsgText.font).toBe("20px Arial");
        expect(activity.errorMsgText.lineWidth).toBe(256);
        expect(container.scaleX).toBe(1);
        expect(container.scaleY).toBe(1);
        expect(container.msgBlock.scaleX).toBeCloseTo(0.296);
        expect(container.msgBlock.scaleY).toBeCloseTo(expectedHeight / 42);
        expect(container.x + (1000 * container.msgBlock.scaleX) / 2).toBeCloseTo(160);

        renderer.showErrorMsg("Short message.");
        expect(container.msgBlock.scaleY).toBe(1);
        expect(container.msgBlock.scaleX).toBeCloseTo(0.296);
    });

    test("showErrorMsg splits an oversized unbroken name before measuring lines", () => {
        activity.canvas.width = 320;
        renderer.createMsgContainer(
            "#ffcbc4",
            "#ff0031",
            text => {
                activity.errorMsgText = text;
            },
            130
        );
        jest.advanceTimersByTime(1);

        renderer.showErrorMsg("Cannot find mouse " + "W".repeat(40));

        const text = activity.errorMsgText;
        const container = text.parent;
        const lines = text.getMetrics().lines;
        const expectedHeight = 42 + (lines.length - 1) * 26;

        expect(text.font).toBe("20px Arial");
        expect(text.lineWidth).toBe(256);
        expect(text.text).toContain("\n");
        expect(lines.length).toBeGreaterThan(1);
        expect(lines.every(line => text._getMeasuredWidth(line) <= text.lineWidth)).toBe(true);
        expect(container.scaleX).toBe(1);
        expect(container.scaleY).toBe(1);
        expect(container.msgBlock.scaleX).toBeCloseTo(0.296);
        expect(container.msgBlock.scaleY).toBeCloseTo(expectedHeight / 42);
        expect(container.x + (1000 * container.msgBlock.scaleX) / 2).toBeCloseTo(160);
    });

    test("showErrorMsg keeps wrapped text inside the box when canvas height is limited", () => {
        activity.canvas.width = 320;
        activity.canvas.height = 250;
        renderer.createMsgContainer(
            "#ffcbc4",
            "#ff0031",
            text => {
                activity.errorMsgText = text;
            },
            130
        );
        jest.advanceTimersByTime(1);

        const message = "word ".repeat(200).trim();
        renderer.showErrorMsg(message);

        const container = activity.errorMsgText.parent;
        const visibleLines = activity.errorMsgText.getMetrics().lines;
        const availableHeight = 250 - 130;
        const textBottom =
            activity.errorMsgText.y + visibleLines.length * activity.errorMsgText.lineHeight;

        expect(visibleLines.length).toBeLessThanOrEqual(4);
        expect(activity.errorMsgText.text.endsWith("...")).toBe(true);
        expect(textBottom).toBeLessThanOrEqual(container.hitArea.bounds.height);
        expect(container.y + textBottom * container.scaleY).toBeLessThanOrEqual(
            activity.canvas.height
        );
        expect(activity.errorTextContent.textContent).toBe(message);
        expect(container.msgBlock.scaleY).toBeCloseTo(availableHeight / 42);
        expect(container.scaleX).toBe(1);
        expect(container.scaleY).toBe(1);
    });

    test("showErrorMsg scales the box when remaining height is below the minimum", () => {
        activity.canvas.width = 1000;
        activity.canvas.height = 150;
        renderer.createMsgContainer(
            "#ffcbc4",
            "#ff0031",
            text => {
                activity.errorMsgText = text;
            },
            130
        );
        jest.advanceTimersByTime(1);

        renderer.showErrorMsg("Missing argument.");

        const container = activity.errorMsgText.parent;
        const expectedScale = (150 - 130) / 42;
        const renderedWidth = 1000 * container.msgBlock.scaleX * container.scaleX;

        expect(container.hitArea.bounds.height).toBe(42);
        expect(container.scaleX).toBeCloseTo(expectedScale);
        expect(container.scaleY).toBeCloseTo(expectedScale);
        expect(container.x + renderedWidth / 2).toBeCloseTo(activity.canvas.width / 2);
        expect(container.y + container.hitArea.bounds.height * container.scaleY).toBeCloseTo(150);
        expect(
            container.y + container.hitArea.bounds.height * container.scaleY
        ).toBeLessThanOrEqual(activity.canvas.height);
    });

    test("showErrorMsg collapses the box when no height remains", () => {
        activity.canvas.width = 1000;
        activity.canvas.height = 130;
        renderer.createMsgContainer(
            "#ffcbc4",
            "#ff0031",
            text => {
                activity.errorMsgText = text;
            },
            130
        );
        jest.advanceTimersByTime(1);

        renderer.showErrorMsg("Missing argument.");

        const container = activity.errorMsgText.parent;

        expect(container.hitArea.bounds.height).toBe(42);
        expect(container.scaleX).toBe(0);
        expect(container.scaleY).toBe(0);
        expect(container.x).toBeCloseTo(activity.canvas.width / 2);
        expect(container.y + container.hitArea.bounds.height * container.scaleY).toBe(130);
        expect(
            container.y + container.hitArea.bounds.height * container.scaleY
        ).toBeLessThanOrEqual(activity.canvas.height);
    });

    test("showErrorMsg wraps an oversized token on a very narrow canvas", () => {
        activity.canvas.width = 50;
        renderer.createMsgContainer(
            "#ffcbc4",
            "#ff0031",
            text => {
                activity.errorMsgText = text;
            },
            130
        );
        jest.advanceTimersByTime(1);

        renderer.showErrorMsg("W".repeat(20));

        const text = activity.errorMsgText;
        const container = text.parent;
        const lines = text.getMetrics().lines;
        const boxWidth = 1000 * container.msgBlock.scaleX;
        const renderedWidth = boxWidth * container.scaleX;

        expect(text.lineWidth).toBe(40);
        expect(lines.length).toBeGreaterThan(1);
        expect(lines.every(line => text._getMeasuredWidth(line) <= text.lineWidth)).toBe(true);
        expect(container.x).toBeCloseTo((activity.canvas.width - renderedWidth) / 2);
        expect(container.x).toBeGreaterThanOrEqual(0);
        expect(container.x + renderedWidth).toBeLessThanOrEqual(activity.canvas.width);
        expect(
            container.y + container.hitArea.bounds.height * container.scaleY
        ).toBeLessThanOrEqual(activity.canvas.height);
    });

    test("clicking container hides it and clears error arrow", () => {
        const callback = jest.fn();
        renderer.createMsgContainer("#ffffff", "#7a7a7a", callback, 130);
        activity.errorMsgArrow = { removeAllChildren: jest.fn() };

        jest.advanceTimersByTime(1);

        const container = activity.stage.children[0];
        container.visible = true;

        container.trigger("click");
        expect(container.visible).toBe(false);
        expect(activity.errorMsgArrow.removeAllChildren).toHaveBeenCalled();
        expect(activity.update).toBe(true);
    });

    test("createErrorContainers creates no legacy error artwork containers", () => {
        renderer.createErrorContainers();
        jest.advanceTimersByTime(1);

        expect(Object.keys(activity.errorArtwork)).toEqual([]);
    });
});

describe("AlertRenderer at device pixel ratio 2", () => {
    let activity;
    let renderer;

    beforeEach(() => {
        // A 1000 CSS-pixel-wide canvas with a 2000-pixel backing store.
        activity = makeMockActivity();
        activity.canvas.width = 2000;
        activity.turtleBlocksScale = 2;
        setupAlertRenderer(activity);
        renderer = activity.alertRenderer;
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    test("centres the message container in CSS pixels and caches it at the ratio", () => {
        renderer.createMsgContainer("#ffffff", "#7a7a7a", jest.fn(), 130);
        jest.advanceTimersByTime(1);

        const container = activity.stage.children[0];
        expect(container.x).toBe(12);
        expect(container.cache).toHaveBeenCalledWith(0, 0, 100, 100, 2);
    });

    test("centres error artwork in CSS pixels and caches it at the ratio", () => {
        renderer.makeErrorArtwork("noinput");
        jest.advanceTimersByTime(1);

        const artwork = activity.errorArtwork.noinput;
        expect(artwork.x).toBe(500);
        expect(artwork.cache).toHaveBeenCalledWith(0, 0, 100, 100, 2);
    });

    test("starts the error arrow at the CSS centre of the canvas", () => {
        activity.errorMsgText = { parent: { visible: false } };
        activity.errorArtwork = { nomicrophone: { visible: false } };

        renderer.showErrorMsg("nomic", "block-1");

        const line = activity.errorMsgArrow.children[0];
        expect(line.graphics.moveTo).toHaveBeenCalledWith(500, 128);
    });

    function createErrorBox() {
        renderer.createMsgContainer(
            "#ffcbc4",
            "#ff0031",
            text => {
                activity.errorMsgText = text;
            },
            130
        );
        jest.advanceTimersByTime(1);
    }

    test("showErrorMsg centres a full-width box in stage units and caches it at the ratio", () => {
        activity.canvas.width = 2800;
        createErrorBox();
        const container = activity.errorMsgText.parent;
        container.cache.mockClear();

        renderer.showErrorMsg("Not a number.");

        expect(container.x).toBe(200);
        expect(container.cache).toHaveBeenCalledWith(0, 0, 100, 100, 2);
    });

    test("showErrorMsg limits the lines by the canvas height in stage units", () => {
        activity.canvas.height = 500;
        createErrorBox();

        renderer.showErrorMsg("word ".repeat(400).trim());

        expect(activity.errorMsgText.getMetrics().lines.length).toBeLessThanOrEqual(4);
        expect(activity.errorMsgText.text.endsWith("...")).toBe(true);
    });
});

describe("AlertRenderer message display logic", () => {
    let activity;
    let renderer;

    beforeEach(() => {
        activity = makeMockActivity();
        setupAlertRenderer(activity);
        renderer = activity.alertRenderer;
    });

    test("showTextMsg guards against uninitialized msgText", () => {
        activity.msgText = null;
        renderer.showTextMsg("test");
        expect(activity.printText.classList.add).not.toHaveBeenCalled();
    });

    test("showTextMsg displays simple string msg", () => {
        activity.msgText = {};
        renderer.showTextMsg("test-message");
        expect(activity.printText.classList.add).toHaveBeenCalledWith("show");
        expect(activity.printTextContent.replaceChildren).toHaveBeenCalled();
        expect(activity.printTextContent.textContent).toBe("test-message");
    });

    test("showTextMsg displays HTML element / fragment", () => {
        activity.msgText = {};
        const div = document.createElement("div");
        renderer.showTextMsg(div);
        expect(activity.printText.classList.add).toHaveBeenCalledWith("show");
        expect(activity.printTextContent.replaceChildren).toHaveBeenCalled();
        expect(activity.printTextContent.appendChild).toHaveBeenCalledWith(div);
    });

    test("showTextMsg parses links safely", () => {
        activity.msgText = {};
        renderer.showTextMsg('<a class="custom-link">Reload</a>');
        expect(activity.printText.classList.add).toHaveBeenCalledWith("show");
        expect(activity.printTextContent.appendChild).toHaveBeenCalled();
    });

    test("hideTextMsg removes show class", () => {
        renderer.hideTextMsg();
        expect(activity.printText.classList.remove).toHaveBeenCalledWith("show");
    });
});

describe("AlertRenderer error message display logic", () => {
    let activity;
    let renderer;

    beforeEach(() => {
        activity = makeMockActivity();
        setupAlertRenderer(activity);
        renderer = activity.alertRenderer;
        activity.errorMsgText = { parent: { visible: false } };
        activity.errorArtwork = {
            nomicrophone: { visible: false },
            notastring: { visible: false },
            emptyheap: { visible: false },
            negroot: { visible: false },
            nostack: { visible: false, children: [{}, { text: "" }], updateCache: jest.fn() },
            emptybox: { visible: false, children: [{}, { text: "" }], updateCache: jest.fn() },
            zerodivide: { visible: false },
            notanumber: { visible: false },
            noinput: { visible: false }
        };
    });

    test("showErrorMsg displays arrow pointing to uncollapsed block", () => {
        renderer.showErrorMsg("nomic", "block-1");
        expect(activity.errorMsgArrow).toBeInstanceOf(global.createjs.Container);
        expect(activity.errorMsgArrow.children.length).toBe(2); // line and head
    });

    test("showErrorMsg does not show arrow pointing to collapsed block", () => {
        renderer.showErrorMsg("nomic", "block-collapsed");
        expect(activity.errorMsgArrow).toBeNull();
    });

    test("showErrorMsg draws the arrow behind the error box", () => {
        const container = new global.createjs.Container();
        activity.stage.addChild(container);
        activity.errorMsgText = { parent: container, text: "" };

        renderer.showErrorMsg("nomic", "block-1");

        const boxIndex = activity.stage.children.indexOf(container);
        const arrowIndex = activity.stage.children.indexOf(activity.errorMsgArrow);
        expect(boxIndex).toBeGreaterThan(arrowIndex);
        expect(boxIndex).toBe(activity.stage.children.length - 1);
    });

    test("showErrorMsg does not show legacy artwork for removed error types", () => {
        renderer.showErrorMsg("nomic");
        expect(activity.errorArtwork.nomicrophone.visible).toBe(false);
        expect(activity.errorMsgText.text).toBe("nomic");
        expect(activity.errorTextContent.textContent).toBe("nomic");

        renderer.showErrorMsg("nan");
        expect(activity.errorArtwork.notanumber.visible).toBe(false);
        expect(activity.errorMsgText.text).toBe("nan");
        expect(activity.errorTextContent.textContent).toBe("nan");
    });

    test("showErrorMsg includes missing action name in text without legacy artwork", () => {
        renderer.showErrorMsg("noaction", null, "custom-action-err");
        expect(activity.errorArtwork.nostack.visible).toBe(false);
        expect(activity.errorMsgText.text).toBe("noaction: custom-action-err");
        expect(activity.errorTextContent.textContent).toBe("noaction: custom-action-err");
    });

    test("showErrorMsg strips trailing period when appending missing action or box name", () => {
        const previous = global.NOACTIONERRORMSG;
        global.NOACTIONERRORMSG = "Cannot find action.";
        try {
            renderer.showErrorMsg("Cannot find action.", null, "chorus");
            expect(activity.errorMsgText.text).toBe("Cannot find action: chorus");
            expect(activity.errorTextContent.textContent).toBe("Cannot find action: chorus");
        } finally {
            global.NOACTIONERRORMSG = previous;
        }
    });

    test("showErrorMsg includes missing box name without legacy artwork", () => {
        renderer.showErrorMsg("nobox", null, "score");
        expect(activity.errorArtwork.emptybox.visible).toBe(false);
        expect(activity.errorMsgText.text).toBe("nobox: score");
        expect(activity.errorTextContent.textContent).toBe("nobox: score");
    });

    test.each([
        ["noaction", null],
        ["noaction", undefined],
        ["noaction", ""],
        ["noaction", " \t "],
        ["nobox", null],
        ["nobox", undefined],
        ["nobox", ""],
        ["nobox", " \t "]
    ])("showErrorMsg keeps plain %s message when name is %j", (msg, name) => {
        renderer.showErrorMsg(msg, null, name);
        expect(activity.errorMsgText.text).toBe(msg);
        expect(activity.errorTextContent.textContent).toBe(msg);
    });

    test("showErrorMsg preserves numeric missing action and box names", () => {
        renderer.showErrorMsg("nobox", null, 5);
        expect(activity.errorMsgText.text).toBe("nobox: 5");
        expect(activity.errorTextContent.textContent).toBe("nobox: 5");

        renderer.showErrorMsg("noaction", null, 0);
        expect(activity.errorMsgText.text).toBe("noaction: 0");
        expect(activity.errorTextContent.textContent).toBe("noaction: 0");
    });

    test("showErrorMsg does not display artwork for NOINPUTERRORMSG", () => {
        renderer.showErrorMsg("noinput");
        expect(activity.errorArtwork.noinput.visible).toBe(false);
        expect(activity.errorMsgText.text).toBe("noinput");
        expect(activity.errorTextContent.textContent).toBe("noinput");
    });

    test("showErrorMsg falls back to text block for unknown error", () => {
        renderer.showErrorMsg("An unknown error occurred");
        expect(activity.errorText.classList.add).toHaveBeenCalledWith("show");
        expect(activity.errorTextContent.textContent).toBe("An unknown error occurred");
    });

    test("showErrorMsg restores a previously hidden DOM error banner", () => {
        activity.errorText.style.display = "none";
        renderer.showErrorMsg("Missing argument.");
        expect(activity.errorText.style.display).toBe("");
        expect(activity.errorText.classList.add).toHaveBeenCalledWith("show");
    });

    test("showErrorMsg re-centers the box for the current canvas width", () => {
        activity.errorMsgText = { parent: new global.createjs.Container(), text: "" };
        activity.canvas.width = 1280;
        renderer.showErrorMsg("Random bounds must produce a finite range.");

        expect(activity.errorMsgText.parent.x).toBe(140);
        expect(activity.errorMsgText.parent.scaleX).toBe(1);
    });
});

describe("AlertRenderer hide methods", () => {
    let activity;
    let renderer;

    beforeEach(() => {
        activity = makeMockActivity();
        setupAlertRenderer(activity);
        renderer = activity.alertRenderer;
        activity.msgText = { parent: { visible: true } };
        activity.errorMsgText = { parent: { visible: true } };
        activity.errorMsgArrow = { removeAllChildren: jest.fn() };
        activity.errorArtwork = {
            nomicrophone: { visible: true },
            notastring: { visible: true }
        };
    });

    test("hideAlertUI clears all visibility states and arrows", () => {
        renderer.hideAlertUI();

        expect(activity.msgText.parent.visible).toBe(false);
        expect(activity.errorMsgText.parent.visible).toBe(false);
        expect(activity.errorText.classList.remove).toHaveBeenCalledWith("show");
        expect(activity.printText.classList.remove).toHaveBeenCalledWith("show");
        expect(activity.errorArtwork.nomicrophone.visible).toBe(false);
        expect(activity.errorArtwork.notastring.visible).toBe(false);
        expect(activity.errorMsgArrow.removeAllChildren).toHaveBeenCalled();
        expect(activity.refreshCanvas).toHaveBeenCalled();
    });

    test("hideErrorMsg leaves the text notification visible", () => {
        renderer.hideErrorMsg();

        expect(activity.errorMsgText.parent.visible).toBe(false);
        expect(activity.errorText.classList.remove).toHaveBeenCalledWith("show");
        expect(activity.errorArtwork.nomicrophone.visible).toBe(false);
        expect(activity.errorArtwork.notastring.visible).toBe(false);
        expect(activity.errorMsgArrow.removeAllChildren).toHaveBeenCalled();
        expect(activity.msgText.parent.visible).toBe(true);
        expect(activity.printText.classList.remove).not.toHaveBeenCalled();
        expect(activity.refreshCanvas).toHaveBeenCalled();
    });
});

// ---------------------------------------------------------------------------
// Controller & Renderer Architectural Boundary Integration
// ---------------------------------------------------------------------------

describe("AlertController and AlertRenderer architectural boundary integration", () => {
    let activity;
    let controller;
    let renderer;

    beforeEach(() => {
        jest.useFakeTimers();

        // 1. Build an activity instance similar to activity.js
        activity = {
            stage: new global.createjs.Container(),
            canvas: { width: 1000 },
            turtleBlocksScale: 1,
            msgText: {},
            errorMsgText: { parent: { visible: false } },
            errorArtwork: {},
            errorMsgArrow: null,
            blocksContainer: { x: 10, y: 20 },
            blocks: { blockList: {} },
            printText: { classList: { add: jest.fn(), remove: jest.fn() } },
            printTextContent: { replaceChildren: jest.fn(), textContent: "" },
            errorText: { classList: { add: jest.fn(), remove: jest.fn() } },
            errorTextContent: { textContent: "" },
            refreshCanvas: jest.fn(),

            textMsg(msg, duration) {
                if (this.msgText === null) return;
                const showMsg = () => {
                    this.alertRenderer.showTextMsg(msg);
                };
                const hideMsg = () => {
                    this.alertRenderer.hideTextMsg();
                };
                if (this.alertController) {
                    this.alertController.showText(duration, showMsg, hideMsg);
                } else {
                    showMsg();
                }
            },

            errorMsg(msg, blk, text, timeout) {
                if (this.errorMsgText === null) return;
                const showMsg = () => {
                    this.alertRenderer.showErrorMsg(msg, blk, text);
                };
                const hideMsg = () => {
                    this.alertRenderer.hideErrorMsg();
                };
                if (this.alertController) {
                    this.alertController.showError(timeout, showMsg, hideMsg);
                } else {
                    showMsg();
                }
            },

            hideMsgs() {
                if (this.alertController) {
                    this.alertController.hideAll();
                }
                this._hideAlertUI();
            }
        };

        // 2. Initialize both controller and renderer
        setupAlertController(activity);
        setupAlertRenderer(activity);

        controller = activity.alertController;
        renderer = activity.alertRenderer;

        // Spy on prototype methods so own-property keys on the instance remain unchanged
        jest.spyOn(AlertRenderer.prototype, "showTextMsg").mockImplementation(() => {});
        jest.spyOn(AlertRenderer.prototype, "hideTextMsg").mockImplementation(() => {});
        jest.spyOn(AlertRenderer.prototype, "showErrorMsg").mockImplementation(() => {});
        jest.spyOn(AlertRenderer.prototype, "hideErrorMsg").mockImplementation(() => {});
        jest.spyOn(AlertRenderer.prototype, "hideAlertUI").mockImplementation(() => {});
        jest.spyOn(AlertRenderer.prototype, "hideArrows").mockImplementation(() => {});
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    test("AlertRenderer contains no internal state and does not manage timeouts/visibility flags", () => {
        // Own-property keys must be only "activity" — spies live on the prototype, not the instance
        const rendererKeys = Object.keys(renderer);
        expect(rendererKeys).toEqual(["activity"]);
        expect(renderer.activity).toBe(activity);

        // Renderer must not have any own timeout or visibility state
        expect(renderer.msgTimeoutID).toBeUndefined();
        expect(renderer.errorMsgTimeoutID).toBeUndefined();
        expect(renderer._isAlertVisible).toBeUndefined();
        expect(renderer.currentError).toBeUndefined();
    });

    test("Showing a text alert updates controller timer state, invokes renderer via callbacks, and does not mutate controller state during rendering", () => {
        expect(controller.msgTimeoutID).toBeNull();
        expect(renderer.showTextMsg).not.toHaveBeenCalled();

        activity.textMsg("Hello World", 5000);

        // Controller state updated (timer scheduled)
        expect(controller.msgTimeoutID).not.toBeNull();
        const initialTimeoutID = controller.msgTimeoutID;

        // Renderer invoked via controller callbacks
        expect(renderer.showTextMsg).toHaveBeenCalledWith("Hello World");

        // Verify renderer invocation did not alter the scheduled controller state
        expect(controller.msgTimeoutID).toBe(initialTimeoutID);
    });

    test("Showing an error alert updates controller state and calls renderer showErrorMsg", () => {
        expect(controller.errorMsgTimeoutID).toBeNull();
        expect(renderer.showErrorMsg).not.toHaveBeenCalled();

        activity.errorMsg("Error details", "block-x", "context", 3000);

        // Controller state updated (timer scheduled)
        expect(controller.errorMsgTimeoutID).not.toBeNull();
        const initialErrorTimeoutID = controller.errorMsgTimeoutID;

        // Renderer invoked via controller callbacks
        expect(renderer.showErrorMsg).toHaveBeenCalledWith("Error details", "block-x", "context");

        // Verify renderer invocation did not alter the scheduled controller state
        expect(controller.errorMsgTimeoutID).toBe(initialErrorTimeoutID);
    });

    test("Hiding alerts clears controller state first and schedules renderer cleanup", () => {
        activity.textMsg("Message", 1000);
        activity.errorMsg("Error", null, null, 1000);

        expect(controller.msgTimeoutID).not.toBeNull();
        expect(controller.errorMsgTimeoutID).not.toBeNull();

        activity.hideMsgs();

        // Controller timeouts are cleared (source of truth updated)
        expect(controller.msgTimeoutID).toBeNull();
        expect(controller.errorMsgTimeoutID).toBeNull();

        // Renderer hide/cleanup called
        expect(renderer.hideAlertUI).toHaveBeenCalledTimes(1);
    });

    test("Closing alert by timeout triggers callbacks and flows through controller", () => {
        activity.textMsg("Message", 1000);
        expect(renderer.hideTextMsg).not.toHaveBeenCalled();

        // Advancing time triggers the timeout callback owned by controller
        jest.advanceTimersByTime(1000);

        expect(controller.msgTimeoutID).toBeNull();
        expect(renderer.hideTextMsg).toHaveBeenCalledTimes(1);
    });
});

describe("AlertRenderer NOINPUTERRORMSG handling (#6843)", () => {
    let activity;
    let renderer;

    beforeEach(() => {
        activity = makeMockActivity();
        activity.blocks.blockList["block-note"] = {
            name: "newnote",
            collapsed: false,
            container: { x: 120, y: 240 },
            protoblock: { staticLabels: ["note"] }
        };
        activity.blocks.blockList["block-null"] = null;
        setupAlertRenderer(activity);
        renderer = activity.alertRenderer;
        activity.errorMsgText = { parent: { visible: false, updateCache: jest.fn() }, text: "" };
        activity.errorArtwork = {
            nomicrophone: { visible: false },
            notastring: { visible: false },
            emptyheap: { visible: false },
            negroot: { visible: false },
            nostack: { visible: false, children: [{}, { text: "" }], updateCache: jest.fn() },
            emptybox: { visible: false, children: [{}, { text: "" }], updateCache: jest.fn() },
            zerodivide: { visible: false },
            notanumber: { visible: false },
            noinput: { visible: false, updateCache: jest.fn() }
        };
        activity.stage.addChild(activity.errorMsgText.parent);
        activity.stage.addChild(activity.errorArtwork.nostack);
        activity.stage.addChild(activity.errorArtwork.emptybox);
        activity.stage.addChild(activity.errorArtwork.noinput);
    });

    test("showErrorMsg(NOINPUTERRORMSG, blk) shows only the text banner and arrow without legacy SVG", () => {
        renderer.showErrorMsg(global.NOINPUTERRORMSG, "block-note");

        expect(activity.errorArtwork.noinput.visible).toBe(false);
        expect(activity.errorArtwork.noinput.updateCache).not.toHaveBeenCalled();
        expect(activity.errorMsgText.parent.visible).toBe(true);
        expect(activity.errorMsgText.text).toBe(global.NOINPUTERRORMSG);
        expect(activity.errorMsgText.parent.updateCache).toHaveBeenCalledTimes(1);
        expect(activity.errorText.classList.add).toHaveBeenCalledWith("show");
        expect(activity.errorTextContent.textContent).toBe(global.NOINPUTERRORMSG);
        expect(activity.errorMsgArrow).toBeInstanceOf(global.createjs.Container);
        expect(activity.errorMsgArrow.children.length).toBe(2);
        expect(activity.refreshCanvas).toHaveBeenCalledTimes(1);
    });

    test("showErrorMsg(NOINPUTERRORMSG, blk, text) keeps the message without appending block or override text", () => {
        renderer.showErrorMsg(global.NOINPUTERRORMSG, "block-note", "duration");

        expect(activity.errorArtwork.noinput.visible).toBe(false);
        expect(activity.errorMsgText.text).toBe(global.NOINPUTERRORMSG);
        expect(activity.errorTextContent.textContent).toBe(global.NOINPUTERRORMSG);
    });

    test("showErrorMsg(NOINPUTERRORMSG) handles null block slots, missing blk, and missing noinput artwork safely", () => {
        expect(() => renderer.showErrorMsg(global.NOINPUTERRORMSG, "block-null")).not.toThrow();
        expect(activity.errorMsgArrow).toBeNull();
        expect(activity.errorArtwork.noinput.visible).toBe(false);
        expect(activity.errorMsgText.text).toBe(global.NOINPUTERRORMSG);

        delete activity.errorArtwork.noinput;
        expect(() => renderer.showErrorMsg(global.NOINPUTERRORMSG)).not.toThrow();
        expect(activity.errorMsgText.parent.visible).toBe(true);
        expect(activity.errorTextContent.textContent).toBe(global.NOINPUTERRORMSG);
    });

    test("preserves NOACTIONERRORMSG, NOBOXERRORMSG, and AlertRenderer statelessness", () => {
        renderer.showErrorMsg(global.NOACTIONERRORMSG, null, null);
        expect(activity.errorArtwork.nostack.visible).toBe(false);
        expect(activity.errorMsgText.text).toBe(global.NOACTIONERRORMSG);
        expect(activity.errorTextContent.textContent).toBe(global.NOACTIONERRORMSG);

        renderer.showErrorMsg(global.NOBOXERRORMSG, null, "myBox");
        expect(activity.errorArtwork.emptybox.visible).toBe(false);
        expect(activity.errorMsgText.text).toBe(`${global.NOBOXERRORMSG}: myBox`);
        expect(activity.errorTextContent.textContent).toBe(`${global.NOBOXERRORMSG}: myBox`);

        expect(Object.keys(renderer)).toEqual(["activity"]);
    });
});
