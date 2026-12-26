/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2024 ravjot07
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
global._ = msg => msg;

global.window = {
    btoa: str => Buffer.from(str, "utf8").toString("base64"),
    outerHeight: 600,
    outerWidth: 800,
    innerHeight: 400,
    innerWidth: 600,
    devicePixelRatio: 2,
    widgetWindows: {
        hideAllWindows: jest.fn(),
        hideWindow: jest.fn(),
        closeWindow: jest.fn()
    },
    server: "http://localhost/",
    onload: null,
    addEventListener: jest.fn(),
    setInterval: jest.fn(),
    clearInterval: jest.fn()
};

global.navigator = { userAgent: "NodeTest" };

global.document = {
    getElementById: jest.fn(() => null),
    getElementsByClassName: jest.fn(() => []),
    getElementsByName: jest.fn(() => []),
    getElementsByTagName: jest.fn(() => []),
    querySelector: jest.fn(() => ({
        getContext: jest.fn(() => ({ measureText: () => ({ width: 42 }) }))
    })),
    body: {
        innerHTML: "",
        appendChild: jest.fn()
    },
    createElement: jest.fn(tagName => ({
        getContext: jest.fn(() => ({ measureText: () => ({ width: 42 }) })),
        setAttribute: jest.fn(),
        getAttribute: jest.fn(),
        style: {},
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        tagName: tagName ? tagName.toUpperCase() : ""
    }))
};

global.localStorage = {
    getItem: jest.fn(),
    setItem: jest.fn(),
    removeItem: jest.fn(),
    clear: jest.fn(),
    kanaPreference: ""
};

global.XMLHttpRequest = class {
    open() {}
    setRequestHeader() {}
    send() {
        this.status = 200;
        this.responseText = "Mock response";
    }
};

global.self = {
    location: { href: "file:///" },
    console: console
};

global.i18next = {
    language: "en",
    t: jest.fn(key => key)
};

global.base64Encode = jest.fn(str => str);

global.fetch = jest.fn();

const {
    toTitleCase,
    fileExt,
    fileBasename,
    last,
    safeSVG,
    toFixed2,
    mixedNumber,
    nearestBeat,
    oneHundredToFraction,
    rationalToFraction,
    rationalSum,
    rgbToHex,
    hexToRGB,
    hex2rgb,
    format,
    delayExecution,
    closeWidgets,
    resolveObject,
    importMembers,
    changeImage,
    fnBrowserDetect,
    canvasPixelRatio,
    windowHeight,
    windowWidth,
    httpGet,
    httpPost,
    HttpRequest,
    docByClass,
    docByTagName,
    docById,
    docByName,
    docBySelector,
    getTextWidth,
    doSVG,
    isSVGEmpty,
    hideDOMLabel,
    displayMsg,
    makeKeyboardAccessible,
    announceToScreenReader,
    _,
    _resetKanaCache
} = require("../utils.js");

const { processMacroData, prepareMacroExports } = require("../macro-utils.js");
const {
    updatePluginObj,
    processPluginData,
    processRawPluginData,
    preparePluginExports
} = require("../plugin-utils.js");

describe("makeKeyboardAccessible()", () => {
    test("adds button semantics and activates on Enter and Space", () => {
        const element = {
            id: "tempoButton",
            setAttribute: jest.fn(),
            getAttribute: jest.fn(() => ""),
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            click: jest.fn()
        };

        makeKeyboardAccessible(element, "Tempo");

        expect(element.setAttribute).toHaveBeenCalledWith("role", "button");
        expect(element.setAttribute).toHaveBeenCalledWith("tabindex", "0");
        expect(element.setAttribute).toHaveBeenCalledWith("aria-label", "Tempo");

        const handler = element.addEventListener.mock.calls[0][1];
        const event = {
            key: " ",
            preventDefault: jest.fn(),
            stopPropagation: jest.fn()
        };
        handler(event);

        expect(event.preventDefault).toHaveBeenCalled();
        expect(event.stopPropagation).toHaveBeenCalled();
        expect(element.click).toHaveBeenCalled();
    });

    test("replaces an existing keyboard listener when reused", () => {
        const element = {
            id: "button",
            setAttribute: jest.fn(),
            getAttribute: jest.fn(() => ""),
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            click: jest.fn()
        };

        makeKeyboardAccessible(element, "Button");
        const firstHandler = element.addEventListener.mock.calls[0][1];
        makeKeyboardAccessible(element, "Button");

        expect(element.removeEventListener).toHaveBeenCalledWith("keydown", firstHandler);
        expect(element.addEventListener).toHaveBeenCalledTimes(2);
    });
});

describe("Utility Functions (logic-only)", () => {
    describe("toTitleCase()", () => {
        it("converts first character to uppercase", () => {
            expect(toTitleCase("hello")).toBe("Hello");
        });

        it("returns undefined if not a string", () => {
            expect(toTitleCase(123)).toBeUndefined();
        });
    });

    describe("fileExt()", () => {
        it("returns file extension", () => {
            expect(fileExt("image.png")).toBe("png");
            expect(fileExt("archive.tar.gz")).toBe("gz");
        });

        it("returns empty string if no extension", () => {
            expect(fileExt("filename")).toBe("");
            expect(fileExt(null)).toBe("");
        });
    });

    describe("fileBasename()", () => {
        it("returns basename without extension", () => {
            expect(fileBasename("image.png")).toBe("image");
            expect(fileBasename("archive.tar.gz")).toBe("archive.tar");
        });

        it("handles files without extension", () => {
            expect(fileBasename("filename")).toBe("filename");
        });

        it("handles hidden files like .env", () => {
            expect(fileBasename(".env")).toBe(".env");
        });
    });

    describe("last()", () => {
        it("returns last element of array", () => {
            expect(last([1, 2, 3])).toBe(3);
            expect(last(["a", "b", "c"])).toBe("c");
        });

        it("returns null if empty array", () => {
            expect(last([])).toBeNull();
        });
    });

    describe("safeSVG()", () => {
        it("escapes HTML entities", () => {
            expect(safeSVG("<svg>")).toBe("&lt;svg&gt;");
            expect(safeSVG("Hello & goodbye")).toBe("Hello &amp; goodbye");
        });

        it("returns non-string as is", () => {
            expect(safeSVG(123)).toBe(123);
        });

        it("escapes &, < and >", () => {
            expect(safeSVG("<div>&</div>")).toBe("&lt;div&gt;&amp;&lt;/div&gt;");
        });
    });

    describe("toFixed2()", () => {
        it("formats number to two decimals if needed", () => {
            expect(toFixed2(3.14159)).toBe("3.14");
            expect(toFixed2(3)).toBe("3");
        });

        it("returns input as is if not a number", () => {
            expect(toFixed2("abc")).toBe("abc");
        });
    });

    describe("mixedNumber()", () => {
        it("returns mixed fraction for fractional numbers", () => {
            expect(mixedNumber(2.25)).toBe("2 1/4");
            expect(mixedNumber(1)).toBe("1/1");
        });

        it("returns number/1 for integer", () => {
            expect(mixedNumber(2)).toBe("2/1");
        });
        it("handles negative fraction", () => {
            // The sign is carried on the front and the whole/fractional parts
            // come from the magnitude, so this reads as -1.5 and not -2.5.
            expect(mixedNumber(-1.5)).toBe("-1 1/2");
            expect(mixedNumber(-2.75)).toBe("-2 3/4");
        });

        it("keeps a negative proper fraction below one", () => {
            expect(mixedNumber(-0.25)).toBe("-1/4");
            expect(mixedNumber(-0.5)).toBe("-1/2");
            expect(mixedNumber(-0.875)).toBe("-7/8");
        });

        it("handles negative integers", () => {
            expect(mixedNumber(-2)).toBe("-2/1");
            expect(mixedNumber(-1)).toBe("-1/1");
        });

        it("formats negatives as the mirror of their positive counterpart", () => {
            for (const n of [0.25, 0.5, 0.875, 1.5, 2.25, 2.75, 3, 1.9999999999, 2.123456]) {
                expect(mixedNumber(-n)).toBe("-" + mixedNumber(n));
            }
        });

        it("treats negative zero as zero", () => {
            expect(mixedNumber(-0)).toBe("0/1");
        });

        it("handles zero", () => {
            expect(mixedNumber(0)).toBe("0/1");
        });

        it("returns fraction only if floor is 0", () => {
            expect(mixedNumber(0.5)).toBe("1/2");
        });

        it("returns d if not number", () => {
            expect(mixedNumber("abc")).toBe("abc");
        });
    });

    describe("nearestBeat()", () => {
        it("finds nearest beat", () => {
            expect(nearestBeat(50, 8)).toEqual([4, 8]);
        });
        it("handles large numbers", () => {
            expect(nearestBeat(123.456, 8)).toEqual([10, 8]);
        });
        it("returns zero beat when very small", () => {
            expect(nearestBeat(1, 8)).toEqual([0, 8]);
        });
    });

    describe("oneHundredToFraction()", () => {
        it("returns fraction for given number", () => {
            expect(oneHundredToFraction(50)).toEqual([1, 2]);
            expect(oneHundredToFraction(1)).toEqual([1, 64]);
            expect(oneHundredToFraction(100)).toEqual([1, 1]);
        });

        it("handles mid range values", () => {
            expect(oneHundredToFraction(75)).toEqual([3, 4]);
            expect(oneHundredToFraction(30)).toEqual([5, 16]);
        });

        it("handles <1", () => {
            expect(oneHundredToFraction(0)).toEqual([1, 64]);
        });

        it("handles >99", () => {
            expect(oneHundredToFraction(150)).toEqual([1, 1]);
        });

        it("handles 2", () => {
            expect(oneHundredToFraction(2)).toEqual([1, 48]);
        });

        it("handles 6-8 range", () => {
            expect(oneHundredToFraction(7)).toEqual([1, 16]);
        });

        it("handles 18-19", () => {
            expect(oneHundredToFraction(18)).toEqual([3, 16]);
        });

        it("handles 40-41", () => {
            expect(oneHundredToFraction(40)).toEqual([2, 5]);
        });

        it("handles 53-54", () => {
            expect(oneHundredToFraction(53)).toEqual([17, 32]);
        });

        it("handles 66-67", () => {
            expect(oneHundredToFraction(66)).toEqual([2, 3]);
        });

        it("handles 81-82", () => {
            expect(oneHundredToFraction(81)).toEqual([13, 16]);
        });

        it("handles 91-92", () => {
            expect(oneHundredToFraction(91)).toEqual([11, 12]);
        });

        it("handles 96", () => {
            expect(oneHundredToFraction(96)).toEqual([31, 32]);
        });

        it("handles 99", () => {
            expect(oneHundredToFraction(99)).toEqual([63, 64]);
        });

        it("handles default case", () => {
            expect(oneHundredToFraction(55)).toEqual([9, 16]);
            expect(oneHundredToFraction(97)).toEqual([31, 32]);
        });
    });

    describe("rationalToFraction()", () => {
        it("converts float to fraction", () => {
            expect(rationalToFraction(0.5)).toEqual([1, 2]);
        });

        it("handles 0, NaN, Infinity", () => {
            expect(rationalToFraction(0)).toEqual([0, 1]);
            expect(rationalToFraction(NaN)).toEqual([0, 1]);
            expect(rationalToFraction(Infinity)).toEqual([0, 1]);
        });

        it("handles numbers greater than 1", () => {
            expect(rationalToFraction(2)).toEqual([2, 1]);
            expect(rationalToFraction(4 / 3)).toEqual([4, 3]);
        });

        it("handles negative numbers", () => {
            expect(rationalToFraction(-0.5)).toEqual([-1, 2]);
            expect(rationalToFraction(-2.5)).toEqual([-5, 2]);
        });

        it("handles numbers exceeding iteration cap without returning reciprocal", () => {
            const [n, d] = rationalToFraction(Math.PI);
            expect(n / d).toBeGreaterThan(1);
            expect(Math.abs(n / d - Math.PI)).toBeLessThan(0.001);
            expect(d).toBeGreaterThan(0);
        });
    });

    describe("rgbToHex()", () => {
        it("converts rgb to hex", () => {
            expect(rgbToHex(255, 0, 0)).toBe("#ff0000");
            expect(rgbToHex(0, 255, 0)).toBe("#00ff00");
            expect(rgbToHex(0, 0, 255)).toBe("#0000ff");
        });

        it("handles zero values", () => {
            expect(rgbToHex(0, 0, 0)).toBe("#000000");
        });

        it("handles max values", () => {
            expect(rgbToHex(255, 255, 255)).toBe("#ffffff");
        });
    });

    describe("hexToRGB()", () => {
        it("converts hex to rgb object", () => {
            expect(hexToRGB("#ff0000")).toEqual({ r: 255, g: 0, b: 0 });
            expect(hexToRGB("#00ff00")).toEqual({ r: 0, g: 255, b: 0 });
        });

        it("returns null for invalid hex", () => {
            expect(hexToRGB("#zzz")).toBeNull();
        });
    });

    describe("hex2rgb()", () => {
        it("converts hex to rgba string", () => {
            expect(hex2rgb("ff0000")).toBe("rgba(255,0,0,1)");
        });

        it("handles leading hash prefix", () => {
            expect(hex2rgb("#ff0000")).toBe("rgba(255,0,0,1)");
        });
    });

    describe("format() function logic", () => {
        it("should replace simple placeholders", () => {
            const result = format("Hello {name}!", { name: "World" });
            expect(result).toBe("Hello World!");
        });

        it("should replace multiple placeholders", () => {
            const result = format("{greeting} {name}!", { greeting: "Hi", name: "User" });
            expect(result).toBe("Hi User!");
        });

        it("should handle nested property access", () => {
            const result = format("Name: {user.name}", { user: { name: "Alice" } });
            expect(result).toBe("Name: Alice");
        });

        it("should replace undefined values with empty string", () => {
            const result = format("Value: {missing}", { other: "data" });
            expect(result).toBe("Value: ");
        });

        it("should handle empty data object", () => {
            const result = format("Static text", {});
            expect(result).toBe("Static text");
        });

        it("handles numeric values", () => {
            expect(format("{num}", { num: 42 })).toBe("42");
        });

        it("handles null values", () => {
            expect(format("{val}", { val: null })).toBe("null");
        });

        it("ignores unmatched braces", () => {
            expect(format("Hello {name", { name: "A" })).toBe("Hello {name");
        });

        it("should return empty string for missing nested property", () => {
            const result = format("User: {user.age}", { user: { name: "Alice" } });
            expect(result).toBe("User: ");
        });

        it("should return original string if no placeholders exist", () => {
            const result = format("Hello world", { name: "User" });
            expect(result).toBe("Hello world");
        });

        it("should handle deeply nested missing properties without throwing", () => {
            expect(format("Street: {user.address.street}", { user: {} })).toBe("Street: ");
            expect(format("Value: {a.b.c.d}", {})).toBe("Value: ");
        });

        it("should handle null or undefined data safely", () => {
            expect(format("Hello {name}!", null)).toBe("Hello !");
            expect(format("Hello {name}!", undefined)).toBe("Hello !");
        });

        it("should handle non-string template input safely", () => {
            expect(format(null, { name: "test" })).toBe("");
            expect(format(undefined, { name: "test" })).toBe("");
        });
    });
    describe("rationalSum()", () => {
        it("adds simple fractions", () => {
            expect(rationalSum([1, 2], [1, 2])).toEqual([[2, 2], null]);
        });

        it("handles zero input", () => {
            const [result] = rationalSum(0, [1, 2]);
            expect(result).toEqual([0, 1]);
        });
        it("adds different denominators", () => {
            expect(rationalSum([1, 3], [1, 6])).toEqual([[3, 6], null]);
        });

        it("handles both zero", () => {
            const [result] = rationalSum(0, 0);
            expect(result).toEqual([0, 1]);
        });

        it("handles negative values", () => {
            expect(rationalSum([-1, 2], [1, 2])).toEqual([[0, 2], null]);
        });

        it("adds unequal denominators", () => {
            expect(rationalSum([2, 5], [1, 10])).toEqual([[5, 10], null]);
        });

        it("handles negative + positive", () => {
            expect(rationalSum([-1, 3], [1, 3])).toEqual([[0, 3], null]);
        });

        describe("rationalSum zero denominator", () => {
            it("logs error and returns [0,1] for zero first denominator", () => {
                const spy = jest.spyOn(console, "error").mockImplementation(() => {});
                const [result, err] = rationalSum([1, 0], [2, 3]);
                expect(result).toEqual([0, 1]);
                expect(err).not.toBeNull();
                expect(spy).toHaveBeenCalled();
                spy.mockRestore();
            });

            it("rejects non-finite and NaN values", () => {
                const spy = jest.spyOn(console, "warn").mockImplementation(() => {});
                const [res1, err1] = rationalSum([1, NaN], [1, 4]);
                expect(res1).toEqual([0, 1]);
                expect(err1).not.toBeNull();

                const [res2, err2] = rationalSum([1, 4], [1, NaN]);
                expect(res2).toEqual([0, 1]);
                expect(err2).not.toBeNull();

                const [res3, err3] = rationalSum([NaN, 2], [1, 4]);
                expect(res3).toEqual([0, 1]);
                expect(err3).not.toBeNull();

                const [res4, err4] = rationalSum([1, Infinity], [1, 4]);
                expect(res4).toEqual([0, 1]);
                expect(err4).not.toBeNull();
                spy.mockRestore();
            });

            it("logs error and returns [0,1] for zero second denominator", () => {
                const spy = jest.spyOn(console, "error").mockImplementation(() => {});
                const [result, err] = rationalSum([2, 3], [1, 0]);
                expect(result).toEqual([0, 1]);
                expect(err).not.toBeNull();
                expect(spy).toHaveBeenCalled();
                spy.mockRestore();
            });
        });
    });
    describe("hexToRGB() without hash", () => {
        it("parses hex without #", () => {
            expect(hexToRGB("ff0000")).toEqual({ r: 255, g: 0, b: 0 });
        });
    });
    describe("closeWidgets()", () => {
        beforeEach(() => {
            window.widgetWindows = {
                openWindows: { RhythmRuler: {}, PhraseMarker: {} },
                hideAllWindows: jest.fn(),
                hideWindow: jest.fn(),
                closeWindow: jest.fn()
            };
        });
        it("calls window.widgetWindows.hideAllWindows", () => {
            closeWidgets();
            expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("RhythmRuler");
            expect(window.widgetWindows.closeWindow).toHaveBeenCalledWith("PhraseMarker");
            expect(window.widgetWindows.hideAllWindows).not.toHaveBeenCalled();
        });
        it("does not throw when openWindows is empty", () => {
            window.widgetWindows.openWindows = {};
            expect(() => closeWidgets()).not.toThrow();
        });
    });
    describe("resolveObject()", () => {
        beforeAll(() => {
            global.TestNamespace = {
                Sub: {
                    value: 42
                }
            };
        });

        afterAll(() => {
            delete global.TestNamespace;
        });

        it("resolves nested path", () => {
            expect(resolveObject("TestNamespace.Sub.value")).toBe(42);
        });

        it("returns undefined for invalid path", () => {
            expect(resolveObject("TestNamespace.Invalid.prop")).toBeUndefined();
        });

        it("returns undefined for null input", () => {
            expect(resolveObject(null)).toBeUndefined();
        });

        it("returns undefined for non-string input", () => {
            expect(resolveObject(123)).toBeUndefined();
        });
        it("returns undefined for empty string", () => {
            expect(resolveObject("")).toBeUndefined();
        });
        it("returns undefined for boolean input", () => {
            expect(resolveObject(true)).toBeUndefined();
        });
        it("returns undefined for object input", () => {
            expect(resolveObject({})).toBeUndefined();
        });
        it("returns undefined when null encountered in path", () => {
            global.TestNull = { A: null };
            expect(resolveObject("TestNull.A.B")).toBeUndefined();
            delete global.TestNull;
        });
        it("returns undefined and warns if an error occurs during resolution", () => {
            const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});

            const originalSplit = String.prototype.split;
            String.prototype.split = () => {
                throw new Error("forced error");
            };
            expect(resolveObject("Any.Path")).toBeUndefined();
            expect(warnSpy).toHaveBeenCalled();
            String.prototype.split = originalSplit;
            warnSpy.mockRestore();
        });
    });
    describe("delayExecution()", () => {
        beforeEach(() => {
            jest.useFakeTimers();
        });
        afterEach(() => {
            jest.useRealTimers();
        });
        it("resolves after the specified duration", async () => {
            const promise = delayExecution(1000);
            jest.advanceTimersByTime(1000);
            await expect(promise).resolves.toBe(true);
        });
        it("does not resolve before duration", async () => {
            const promise = delayExecution(1000);

            let resolved = false;
            promise.then(() => {
                resolved = true;
            });
            jest.advanceTimersByTime(500);
            await Promise.resolve();
            expect(resolved).toBe(false);
            jest.advanceTimersByTime(500);
        });
        it("resolves immediately when duration is 0", async () => {
            const promise = delayExecution(0);
            jest.advanceTimersByTime(0);
            await expect(promise).resolves.toBe(true);
        });
    });
    describe("importMembers()", () => {
        class DummyModel {
            constructor() {
                this.modelVar = 10;
            }

            modelMethod() {
                return "model";
            }
        }

        class DummyView {
            constructor() {
                this.viewVar = 20;
            }

            viewMethod() {
                return "view";
            }
        }

        beforeAll(() => {
            global.TestController = {
                TestControllerModel: DummyModel,
                TestControllerView: DummyView
            };
        });

        afterAll(() => {
            delete global.TestController;
        });

        it("imports model and view members into object", () => {
            class TestController {}

            const obj = new TestController();

            importMembers(obj);

            expect(obj.modelVar).toBe(10);
            expect(obj.viewVar).toBe(20);
            expect(obj.modelMethod()).toBe("model");
            expect(obj.viewMethod()).toBe("view");
        });
    });
});

describe("_() i18n translation", () => {
    let getItemSpy;

    beforeEach(() => {
        i18next.language = "en";
        i18next.t.mockReset();
        i18next.t.mockImplementation(key => key);
        getItemSpy = jest.spyOn(Storage.prototype, "getItem").mockReturnValue(null);
    });

    afterEach(() => {
        getItemSpy.mockRestore();
        if (typeof _resetKanaCache === "function") {
            _resetKanaCache();
        }
    });

    it("returns empty string for falsy input", () => {
        expect(_("")).toBe("");
        expect(_(null)).toBe("");
        expect(_(undefined)).toBe("");
    });

    it("returns translated text for non-Japanese language", () => {
        i18next.t.mockImplementation(() => "translated");
        expect(_("hello")).toBe("translated");
    });

    it("returns original text when translation returns empty string", () => {
        i18next.t.mockImplementation(() => "");
        expect(_("hello")).toBe("hello");
    });

    it("returns original text when i18next throws", () => {
        i18next.t.mockImplementation(() => {
            throw new Error("i18next failure");
        });
        expect(_("hello")).toBe("hello");
    });

    it("resolves Japanese kanji translation when lang is ja", () => {
        i18next.language = "ja";
        getItemSpy.mockReturnValue("kanji");
        i18next.t.mockReturnValue({ kanji: "漢字テキスト", kana: "かなテキスト" });
        expect(_("test")).toBe("漢字テキスト");
    });

    it("resolves Japanese kana translation when preference is kana", () => {
        i18next.language = "ja";
        getItemSpy.mockReturnValue("kana");
        i18next.t.mockReturnValue({ kanji: "漢字テキスト", kana: "かなテキスト" });
        expect(_("test")).toBe("かなテキスト");
    });

    it("defaults to kanji when kanaPreference is not set", () => {
        i18next.language = "ja-JP";
        getItemSpy.mockReturnValue(null);
        i18next.t.mockReturnValue({ kanji: "漢字", kana: "かな" });
        expect(_("test")).toBe("漢字");
    });

    it("returns key when Japanese translation object lacks the script key", () => {
        i18next.language = "ja";
        getItemSpy.mockReturnValue("kanji");
        i18next.t.mockReturnValue({ other: "value" });
        expect(_("test")).toBe("test");
    });

    it("returns string translation directly for Japanese when result is a string", () => {
        i18next.language = "ja";
        getItemSpy.mockReturnValue("kanji");
        i18next.t.mockReturnValue("simple string");
        expect(_("test")).toBe("simple string");
    });

    it("returns key when Japanese translation returns non-object non-string", () => {
        i18next.language = "ja";
        getItemSpy.mockReturnValue("kanji");
        i18next.t.mockReturnValue(null);
        expect(_("test")).toBe("test");
    });

    it("passes options to i18next.t for non-Japanese", () => {
        i18next.language = "fr";
        i18next.t.mockReturnValue("bonjour");
        _("hello", { ns: "custom" });
        expect(i18next.t).toHaveBeenCalledWith("hello", { ns: "custom" });
    });

    it("caches kanaPreference so repeated calls do not query localStorage again", () => {
        i18next.language = "ja";
        getItemSpy.mockReturnValue("kana");
        i18next.t.mockReturnValue({ kanji: "漢字テキスト", kana: "かなテキスト" });
        expect(_("first")).toBe("かなテキスト");
        expect(getItemSpy).toHaveBeenCalledWith("kanaPreference");
        expect(getItemSpy).toHaveBeenCalledTimes(1);

        expect(_("second")).toBe("かなテキスト");
        expect(getItemSpy).toHaveBeenCalledTimes(1);
    });

    it("resets cached kanaPreference when _resetKanaCache is called directly or via window", () => {
        i18next.language = "ja";
        getItemSpy.mockReturnValue("kana");
        i18next.t.mockReturnValue({ kanji: "漢字テキスト", kana: "かなテキスト" });
        expect(_("first")).toBe("かなテキスト");
        expect(getItemSpy).toHaveBeenCalledTimes(1);

        expect(typeof window._resetKanaCache).toBe("function");
        window._resetKanaCache();

        expect(_("second")).toBe("かなテキスト");
        expect(getItemSpy).toHaveBeenCalledTimes(2);

        _resetKanaCache();
        expect(_("third")).toBe("かなテキスト");
        expect(getItemSpy).toHaveBeenCalledTimes(3);
    });

    it("invalidates cached kanaPreference on storage event for kanaPreference", () => {
        i18next.language = "ja";
        getItemSpy.mockReturnValue("kana");
        i18next.t.mockReturnValue({ kanji: "漢字テキスト", kana: "かなテキスト" });
        expect(_("first")).toBe("かなテキスト");
        expect(getItemSpy).toHaveBeenCalledTimes(1);

        const event = new Event("storage");
        event.key = "kanaPreference";
        window.dispatchEvent(event);

        expect(_("second")).toBe("かなテキスト");
        expect(getItemSpy).toHaveBeenCalledTimes(2);
    });

    it("invalidates cached kanaPreference on storage event with null key (clear)", () => {
        i18next.language = "ja";
        getItemSpy.mockReturnValue("kana");
        i18next.t.mockReturnValue({ kanji: "漢字テキスト", kana: "かなテキスト" });
        expect(_("first")).toBe("かなテキスト");
        expect(getItemSpy).toHaveBeenCalledTimes(1);

        const event = new Event("storage");
        event.key = null;
        window.dispatchEvent(event);

        expect(_("second")).toBe("かなテキスト");
        expect(getItemSpy).toHaveBeenCalledTimes(2);
    });

    it("does not invalidate cache on storage event for an unrelated key", () => {
        i18next.language = "ja";
        getItemSpy.mockReturnValue("kana");
        i18next.t.mockReturnValue({ kanji: "漢字テキスト", kana: "かなテキスト" });
        expect(_("first")).toBe("かなテキスト");
        expect(getItemSpy).toHaveBeenCalledTimes(1);

        const event = new Event("storage");
        event.key = "otherSetting";
        window.dispatchEvent(event);

        expect(_("second")).toBe("かなテキスト");
        expect(getItemSpy).toHaveBeenCalledTimes(1);
    });
});

describe("format() additional branches", () => {
    it("resolves {_item} placeholders using the _ translation function", () => {
        i18next.language = "en";
        i18next.t.mockImplementation(key => key.toUpperCase());
        const result = format("Label: {_greeting}", {});
        expect(result).toBe("Label: GREETING");
    });
});

describe("fnBrowserDetect()", () => {
    const originalUserAgent = navigator.userAgent;

    afterEach(() => {
        Object.defineProperty(navigator, "userAgent", {
            value: originalUserAgent,
            configurable: true
        });
    });

    it("detects Chrome", () => {
        Object.defineProperty(navigator, "userAgent", {
            value: "Mozilla/5.0 Chrome/120.0",
            configurable: true
        });
        expect(fnBrowserDetect()).toBe("chrome");
    });

    it("detects Firefox", () => {
        Object.defineProperty(navigator, "userAgent", {
            value: "Mozilla/5.0 Firefox/121.0",
            configurable: true
        });
        expect(fnBrowserDetect()).toBe("firefox");
    });

    it("detects Safari", () => {
        Object.defineProperty(navigator, "userAgent", {
            value: "Mozilla/5.0 Safari/605.1.15",
            configurable: true
        });
        expect(fnBrowserDetect()).toBe("safari");
    });

    it("detects Opera", () => {
        Object.defineProperty(navigator, "userAgent", {
            value: "Mozilla/5.0 OPR/106.0",
            configurable: true
        });
        expect(fnBrowserDetect()).toBe("opera");
    });

    it("detects Edge", () => {
        Object.defineProperty(navigator, "userAgent", {
            value: "Mozilla/5.0 Edg/120.0",
            configurable: true
        });
        expect(fnBrowserDetect()).toBe("edge");
    });

    it("returns fallback for unknown browsers", () => {
        Object.defineProperty(navigator, "userAgent", {
            value: "CustomBot/1.0",
            configurable: true
        });
        expect(fnBrowserDetect()).toBe("No browser detection");
    });
});

describe("canvasPixelRatio()", () => {
    it("returns the ratio of device pixel ratio to backing store ratio", () => {
        window.devicePixelRatio = 2;
        document.querySelector = jest.fn(() => ({
            getContext: jest.fn(() => ({
                backingStorePixelRatio: 1
            }))
        }));
        expect(canvasPixelRatio()).toBe(2);
    });

    it("falls back to 1 when devicePixelRatio is undefined", () => {
        const saved = window.devicePixelRatio;
        window.devicePixelRatio = undefined;
        document.querySelector = jest.fn(() => ({
            getContext: jest.fn(() => ({}))
        }));
        expect(canvasPixelRatio()).toBe(1);
        window.devicePixelRatio = saved;
    });
});

describe("windowHeight()", () => {
    const originalUserAgent = navigator.userAgent;

    afterEach(() => {
        Object.defineProperty(navigator, "userAgent", {
            value: originalUserAgent,
            configurable: true
        });
    });

    it("returns outerHeight on Android", () => {
        Object.defineProperty(navigator, "userAgent", {
            value: "Android 13; Pixel 7",
            configurable: true
        });
        expect(windowHeight()).toBe(window.outerHeight);
    });

    it("returns innerHeight on non-Android", () => {
        Object.defineProperty(navigator, "userAgent", {
            value: "NodeTest",
            configurable: true
        });
        expect(windowHeight()).toBe(window.innerHeight);
    });
});

describe("windowWidth()", () => {
    const originalUserAgent = navigator.userAgent;

    afterEach(() => {
        Object.defineProperty(navigator, "userAgent", {
            value: originalUserAgent,
            configurable: true
        });
    });

    it("returns outerWidth on Android", () => {
        Object.defineProperty(navigator, "userAgent", {
            value: "Android 13; Pixel 7",
            configurable: true
        });
        expect(windowWidth()).toBe(window.outerWidth);
    });

    it("returns innerWidth on non-Android", () => {
        Object.defineProperty(navigator, "userAgent", {
            value: "NodeTest",
            configurable: true
        });
        expect(windowWidth()).toBe(window.innerWidth);
    });
});

describe("httpGet()", () => {
    const savedServer = window.server;

    beforeEach(() => {
        fetch.mockReset();
        window.server = "http://localhost/";
    });

    afterEach(() => {
        window.server = savedServer;
    });

    it("fetches from server with project name", async () => {
        fetch.mockResolvedValue({ ok: true, text: () => Promise.resolve("data") });
        const result = await httpGet("myproject");
        expect(fetch).toHaveBeenCalledWith("http://localhost/myproject", expect.any(Object));
        expect(result).toBe("data");
    });

    it("fetches from base server URL when project is null", async () => {
        fetch.mockResolvedValue({ ok: true, text: () => Promise.resolve("root") });
        await httpGet(null);
        expect(fetch).toHaveBeenCalledWith("http://localhost/", expect.any(Object));
    });

    it("throws on non-ok response", async () => {
        fetch.mockResolvedValue({ ok: false, status: 500 });
        await expect(httpGet("bad")).rejects.toThrow("Error from server");
    });
});

describe("httpPost()", () => {
    const savedServer = window.server;

    beforeEach(() => {
        fetch.mockReset();
        window.server = "http://localhost/";
    });

    afterEach(() => {
        window.server = savedServer;
    });

    it("posts data to server", async () => {
        fetch.mockResolvedValue({ ok: true, text: () => Promise.resolve("ok") });
        const result = await httpPost("project", "payload");
        expect(fetch).toHaveBeenCalledWith(
            "http://localhost/project",
            expect.objectContaining({ method: "POST", body: "payload" })
        );
        expect(result).toBe("ok");
    });

    it("throws on non-ok response", async () => {
        fetch.mockResolvedValue({ ok: false, status: 403 });
        await expect(httpPost("project", "data")).rejects.toThrow("Error from server");
    });
});

describe("HttpRequest()", () => {
    it("creates a request with handler and url", () => {
        const handler = jest.fn();
        const req = new HttpRequest("http://example.com", handler);
        expect(req.url).toBe("http://example.com");
        expect(req.handler).toBe(handler);
    });

    it("sets localmode for file protocol", () => {
        global.self = { location: { href: "file:///index.html" }, console: console };
        const req = new HttpRequest("http://example.com", jest.fn());
        expect(req.localmode).toBe(true);
    });

    it("stores optional user callback", () => {
        const cb = jest.fn();
        const req = new HttpRequest("http://example.com", jest.fn(), cb);
        expect(req.userCallback).toBe(cb);
    });

    it("calls userCallback on network error", () => {
        const userCb = jest.fn();
        global.XMLHttpRequest = class {
            open() {
                throw new Error("network");
            }
        };
        const req = new HttpRequest("http://bad.com", jest.fn(), userCb);
        expect(userCb).toHaveBeenCalledWith(false, "network error");
        expect(req.request).toBeNull();

        global.XMLHttpRequest = class {
            open() {}
            setRequestHeader() {}
            send() {}
        };
    });
});

describe("DOM query helpers", () => {
    beforeEach(() => {
        document.getElementById = jest.fn(() => null);
        document.getElementsByClassName = jest.fn(() => []);
        document.getElementsByTagName = jest.fn(() => []);
        document.getElementsByName = jest.fn(() => []);
        document.querySelector = jest.fn(() => null);
    });

    it("docById delegates to getElementById", () => {
        docById("test");
        expect(document.getElementById).toHaveBeenCalledWith("test");
    });

    it("docByClass delegates to getElementsByClassName", () => {
        docByClass("myClass");
        expect(document.getElementsByClassName).toHaveBeenCalledWith("myClass");
    });

    it("docByTagName delegates to getElementsByTagName", () => {
        docByTagName("div");
        expect(document.getElementsByTagName).toHaveBeenCalledWith("div");
    });

    it("docByName delegates to getElementsByName", () => {
        docByName("field");
        expect(document.getElementsByName).toHaveBeenCalledWith("field");
    });

    it("docBySelector delegates to querySelector", () => {
        docBySelector("#app > .main");
        expect(document.querySelector).toHaveBeenCalledWith("#app > .main");
    });
});

describe("getTextWidth()", () => {
    it("measures text width using canvas context", () => {
        document.createElement = jest.fn(() => ({
            getContext: jest.fn(() => ({
                font: "",
                measureText: () => ({ width: 100 })
            }))
        }));
        expect(getTextWidth("hello", "16px Arial")).toBe(100);
    });
});

describe("changeImage()", () => {
    it("replaces image source with the new SVG", () => {
        const from = "<svg>old</svg>";
        const to = "<svg>new</svg>";
        const oldSrc = "data:image/svg+xml;base64," + window.btoa(from);
        const newSrc = "data:image/svg+xml;base64," + window.btoa(to);
        const img = { src: oldSrc };
        changeImage(img, from, to);
        expect(img.src).toBe(newSrc);
    });
});

describe("doSVG()", () => {
    it("returns SVG string when turtles have output", () => {
        const turtles = {
            turtleList: { 0: {} },
            getTurtle: jest.fn(() => ({
                painter: {
                    closeSVG: jest.fn(),
                    svgOutput: "<circle/>"
                }
            }))
        };
        const logo = { svgOutput: "<rect/>" };
        const result = doSVG({}, logo, turtles, 800, 600, 1);
        expect(result).toContain("<svg");
        expect(result).toContain("<rect/>");
        expect(result).toContain("<circle/>");
        expect(result).toContain("</svg>");
    });

    it("returns empty string when turtle SVG is empty", () => {
        const turtles = {
            turtleList: { 0: {} },
            getTurtle: jest.fn(() => ({
                painter: {
                    closeSVG: jest.fn(),
                    svgOutput: ""
                }
            }))
        };
        const logo = { svgOutput: "<rect/>" };
        expect(doSVG({}, logo, turtles, 800, 600, 1)).toBe("");
    });
});

describe("isSVGEmpty()", () => {
    it("returns true when all turtles have empty SVG output", () => {
        const turtles = {
            turtleList: { 0: {}, 1: {} },
            getTurtle: jest.fn(() => ({
                painter: { closeSVG: jest.fn(), svgOutput: "" }
            }))
        };
        expect(isSVGEmpty(turtles)).toBe(true);
    });

    it("returns false when any turtle has SVG output", () => {
        const outputs = ["<line/>", ""];
        let callCount = 0;
        const turtles = {
            turtleList: { 0: {}, 1: {} },
            getTurtle: jest.fn(() => ({
                painter: {
                    closeSVG: jest.fn(),
                    svgOutput: outputs[callCount++]
                }
            }))
        };
        expect(isSVGEmpty(turtles)).toBe(false);
    });
});

describe("processMacroData()", () => {
    it("parses macro JSON and adds entries to the dictionary", () => {
        const macroDict = {};
        const palettes = {
            add: jest.fn(),
            makePalettes: jest.fn()
        };
        const blocks = { addToMyPalette: jest.fn() };
        const data = JSON.stringify({ myMacro: [[0, "start", 100, 100, [null, 1]]] });
        processMacroData(data, palettes, blocks, macroDict);
        expect(macroDict.myMacro).toBeDefined();
        expect(palettes.add).toHaveBeenCalledWith("myblocks", "black", "#a0a0a0");
        expect(blocks.addToMyPalette).toHaveBeenCalled();
        expect(palettes.makePalettes).toHaveBeenCalledWith(1);
    });

    it("does nothing when macroData is undefined", () => {
        const macroDict = {};
        const palettes = { add: jest.fn(), makePalettes: jest.fn() };
        const blocks = { addToMyPalette: jest.fn() };
        processMacroData(undefined, palettes, blocks, macroDict);
        expect(palettes.add).not.toHaveBeenCalled();
    });

    it("does nothing when macroData is an empty object string", () => {
        const macroDict = {};
        const palettes = { add: jest.fn(), makePalettes: jest.fn() };
        const blocks = { addToMyPalette: jest.fn() };
        processMacroData("{}", palettes, blocks, macroDict);
        expect(palettes.add).not.toHaveBeenCalled();
    });

    it("handles invalid JSON gracefully", () => {
        const macroDict = {};
        const palettes = { add: jest.fn(), makePalettes: jest.fn() };
        const blocks = { addToMyPalette: jest.fn() };
        const spy = jest.spyOn(console, "debug").mockImplementation(() => {});
        processMacroData("{invalid", palettes, blocks, macroDict);
        expect(palettes.makePalettes).not.toHaveBeenCalled();
        spy.mockRestore();
    });

    it("does not pollute Object.prototype when macroData contains a __proto__ key", () => {
        const macroDict = {};
        const palettes = { add: jest.fn(), makePalettes: jest.fn() };
        const blocks = { addToMyPalette: jest.fn() };
        const maliciousData = JSON.stringify({
            __proto__: { polluted: true },
            constructor: { polluted: true }
        });

        processMacroData(maliciousData, palettes, blocks, macroDict);

        expect({}.polluted).toBeUndefined();
        expect(Object.prototype.polluted).toBeUndefined();
        expect(Object.prototype.hasOwnProperty.call(macroDict, "__proto__")).toBe(false);
        expect(Object.prototype.hasOwnProperty.call(macroDict, "constructor")).toBe(false);
    });
});

describe("prepareMacroExports()", () => {
    it("adds stack to macroDict under given name and returns JSON", () => {
        const macroDict = {};
        const stack = [[0, "start", 100, 100, [null, 1]]];
        const result = prepareMacroExports("testMacro", stack, macroDict);
        expect(macroDict.testMacro).toEqual(stack);
        expect(JSON.parse(result)).toEqual({ testMacro: stack });
    });

    it("returns existing dict as JSON when name is null", () => {
        const macroDict = { existing: [1, 2, 3] };
        const result = prepareMacroExports(null, [], macroDict);
        expect(JSON.parse(result)).toEqual({ existing: [1, 2, 3] });
    });
});

describe("hideDOMLabel()", () => {
    it("hides textLabel, numberLabel, and wheelDiv when they exist", () => {
        const textLabel = { style: { display: "block" } };
        const numberLabel = { style: { display: "block" } };
        const piemenu = { style: { display: "block" } };
        document.getElementById = jest.fn(id => {
            if (id === "textLabel") return textLabel;
            if (id === "numberLabel") return numberLabel;
            if (id === "wheelDiv") return piemenu;
            return null;
        });
        hideDOMLabel();
        expect(textLabel.style.display).toBe("none");
        expect(numberLabel.style.display).toBe("none");
        expect(piemenu.style.display).toBe("none");
    });

    it("does not throw when elements are missing", () => {
        document.getElementById = jest.fn(() => null);
        expect(() => hideDOMLabel()).not.toThrow();
    });
});

describe("displayMsg()", () => {
    it("returns undefined", () => {
        expect(displayMsg()).toBeUndefined();
    });
});

describe("importMembers() additional branches", () => {
    it("imports members using explicit className", () => {
        class ExplicitModel {
            constructor() {
                this.val = 99;
            }
            method() {
                return "explicit";
            }
        }
        global.ExplicitModel = ExplicitModel;
        class Ctrl {}
        const obj = new Ctrl();
        importMembers(obj, "ExplicitModel");
        expect(obj.val).toBe(99);
        expect(obj.method()).toBe("explicit");
        delete global.ExplicitModel;
    });

    it("passes constructor arguments to model and view", () => {
        class ArgModel {
            constructor(x) {
                this.x = x;
            }
        }
        class ArgView {
            constructor(y) {
                this.y = y;
            }
        }
        global.ArgCtrl = {
            ArgCtrlModel: ArgModel,
            ArgCtrlView: ArgView
        };
        class ArgCtrl {}
        const obj = new ArgCtrl();
        importMembers(obj, "", [10], [20]);
        expect(obj.x).toBe(10);
        expect(obj.y).toBe(20);
        delete global.ArgCtrl;
    });

    it("handles missing model or view class gracefully", () => {
        global.Lonely = {};
        class Lonely {}
        const obj = new Lonely();
        expect(() => importMembers(obj)).not.toThrow();
        delete global.Lonely;
    });
});

describe("announceToScreenReader()", () => {
    let mockElement;
    let appendedRegion;
    let freshAnnounceToScreenReader;

    beforeEach(() => {
        appendedRegion = null;
        mockElement = { setAttribute: jest.fn(), style: {} };
        // Mimic a real DOM: getElementById only finds the region once
        // appendChild has actually inserted it.
        document.getElementById = jest.fn(() => appendedRegion);
        document.createElement = jest.fn(() => mockElement);
        document.body.appendChild = jest.fn(el => {
            appendedRegion = el;
        });
        // Reset modules so each test gets its own live-region-ready state,
        // instead of sharing it with whichever test ran first.
        jest.resetModules();
        freshAnnounceToScreenReader = require("../utils.js").announceToScreenReader;
    });

    it("creates and appends a live region before setting its first textContent", () => {
        jest.useFakeTimers();

        freshAnnounceToScreenReader("Test message 1");
        expect(document.createElement).toHaveBeenCalledWith("div");
        expect(mockElement.id).toBe("mbA11yLiveRegion");
        expect(mockElement.setAttribute).toHaveBeenCalledWith("aria-live", "polite");
        expect(document.body.appendChild).toHaveBeenCalledWith(mockElement);
        // The region must exist in the DOM for at least a tick before its
        // content changes, or some screen readers miss the announcement.
        expect(mockElement.textContent).toBeUndefined();

        jest.runAllTimers();
        expect(mockElement.textContent).toBe("Test message 1");

        jest.useRealTimers();
    });

    it("announces back-to-back messages in order instead of dropping one", () => {
        jest.useFakeTimers();

        freshAnnounceToScreenReader("Help closed");
        freshAnnounceToScreenReader("Start by dragging a block");
        // Neither message is lost: the first call establishes the region,
        // the second just joins the queue behind it.
        expect(mockElement.textContent).toBeUndefined();

        // The first tick registers the region and announces the first message.
        jest.runOnlyPendingTimers();
        expect(mockElement.textContent).toBe("Help closed");

        // The second message replaces it only after the first had its turn.
        jest.advanceTimersByTime(300);
        expect(mockElement.textContent).toBe("Start by dragging a block");

        jest.useRealTimers();
    });

    it("re-announces an identical repeated message by clearing it first", () => {
        jest.useFakeTimers();
        freshAnnounceToScreenReader("Setup message");
        jest.runAllTimers();

        freshAnnounceToScreenReader("Repeat message");
        freshAnnounceToScreenReader("Repeat message");
        // The first write happens right away, since the region is ready and idle.
        expect(mockElement.textContent).toBe("Repeat message");

        // Some browsers won't re-announce a live region whose text doesn't
        // actually change, so the identical repeat clears it first...
        jest.advanceTimersByTime(300);
        expect(mockElement.textContent).toBe("");

        // ...then writes the message again on a later tick.
        jest.runOnlyPendingTimers();
        expect(mockElement.textContent).toBe("Repeat message");

        jest.useRealTimers();
    });

    it("drops queued messages when a newer one interrupts", () => {
        jest.useFakeTimers();
        freshAnnounceToScreenReader("Setup message");
        jest.runAllTimers();

        freshAnnounceToScreenReader("First choice");
        freshAnnounceToScreenReader("Second choice");
        freshAnnounceToScreenReader("Third choice");
        freshAnnounceToScreenReader("Newest choice", { interrupt: true });

        // "First choice" was already being read; the two still waiting are gone.
        expect(mockElement.textContent).toBe("First choice");
        jest.advanceTimersByTime(300);
        expect(mockElement.textContent).toBe("Newest choice");
        jest.advanceTimersByTime(300);
        expect(mockElement.textContent).toBe("Newest choice");

        jest.useRealTimers();
    });

    it("reuses the existing live region instead of creating a new one", () => {
        jest.useFakeTimers();
        freshAnnounceToScreenReader("First message");
        jest.runAllTimers();
        document.createElement.mockClear();

        freshAnnounceToScreenReader("Second message");

        expect(document.createElement).not.toHaveBeenCalled();
        expect(mockElement.textContent).toBe("Second message");

        jest.useRealTimers();
    });

    it("writes synchronously once the region is established and idle", () => {
        jest.useFakeTimers();
        freshAnnounceToScreenReader("First message");
        jest.runAllTimers();

        freshAnnounceToScreenReader("Next message");
        expect(mockElement.textContent).toBe("Next message");

        jest.useRealTimers();
    });
});

describe("Plugin and Macro Utilities", () => {
    let mockActivity;

    beforeEach(() => {
        mockActivity = {
            pluginObjs: {
                PALETTEPLUGINS: {},
                PALETTEFILLCOLORS: {},
                PALETTESTROKECOLORS: {},
                PALETTEHIGHLIGHTCOLORS: {},
                FLOWPLUGINS: {},
                ARGPLUGINS: {},
                BLOCKPLUGINS: {},
                MACROPLUGINS: {},
                ONLOAD: {},
                ONSTART: {},
                ONSTOP: {}
            },
            errorMsg: jest.fn()
        };
    });

    describe("updatePluginObj()", () => {
        it("returns early when obj is null", () => {
            updatePluginObj(mockActivity, null);
            expect(mockActivity.pluginObjs.PALETTEPLUGINS).toEqual({});
        });

        it("updates plugin object maps for valid plugin properties", () => {
            const pluginData = {
                PALETTEPLUGINS: { testPal: "icon.svg" },
                PALETTEFILLCOLORS: { testPal: "#ff0000" },
                PALETTESTROKECOLORS: { testPal: "#00ff00" },
                PALETTEHIGHLIGHTCOLORS: { testPal: "#0000ff" },
                FLOWPLUGINS: { customFlow: "flowFunc" },
                ARGPLUGINS: { customArg: "argFunc" },
                BLOCKPLUGINS: { customBlock: "blockFunc" },
                MACROPLUGINS: { customMacro: "macroFunc" },
                GLOBALS: "var x = 10;",
                IMAGES: { img1: "data:image/png" },
                ONLOAD: { loadHook: "onLoadFunc" },
                ONSTART: { startHook: "onStartFunc" },
                ONSTOP: { stopHook: "onStopFunc" }
            };

            updatePluginObj(mockActivity, pluginData);

            expect(mockActivity.pluginObjs.PALETTEPLUGINS.testPal).toBe("icon.svg");
            expect(mockActivity.pluginObjs.PALETTEFILLCOLORS.testPal).toBe("#ff0000");
            expect(mockActivity.pluginObjs.PALETTESTROKECOLORS.testPal).toBe("#00ff00");
            expect(mockActivity.pluginObjs.PALETTEHIGHLIGHTCOLORS.testPal).toBe("#0000ff");
            expect(mockActivity.pluginObjs.FLOWPLUGINS.customFlow).toBe("flowFunc");
            expect(mockActivity.pluginObjs.ARGPLUGINS.customArg).toBe("argFunc");
            expect(mockActivity.pluginObjs.BLOCKPLUGINS.customBlock).toBe("blockFunc");
            expect(mockActivity.pluginObjs.MACROPLUGINS.customMacro).toBe("macroFunc");
            expect(mockActivity.pluginObjs.GLOBALS).toBe("var x = 10;");
            expect(mockActivity.pluginObjs.IMAGES).toEqual({ img1: "data:image/png" });
            expect(mockActivity.pluginObjs.ONLOAD.loadHook).toBe("onLoadFunc");
            expect(mockActivity.pluginObjs.ONSTART.startHook).toBe("onStartFunc");
            expect(mockActivity.pluginObjs.ONSTOP.stopHook).toBe("onStopFunc");
        });

        it("appends GLOBALS string if GLOBALS already exists", () => {
            mockActivity.pluginObjs.GLOBALS = "var a = 1;";
            updatePluginObj(mockActivity, { GLOBALS: "var b = 2;" });
            expect(mockActivity.pluginObjs.GLOBALS).toBe("var a = 1;var b = 2;");
        });

        it("filters out unsafe keys to prevent prototype pollution", () => {
            const unsafeData = {
                PALETTEPLUGINS: JSON.parse(`{
                    "__proto__": "malicious",
                    "constructor": "malicious",
                    "safeKey": "valid"
                }`)
            };
            updatePluginObj(mockActivity, unsafeData);
            expect(mockActivity.pluginObjs.PALETTEPLUGINS.safeKey).toBe("valid");
            expect(
                Object.prototype.hasOwnProperty.call(
                    mockActivity.pluginObjs.PALETTEPLUGINS,
                    "__proto__"
                )
            ).toBe(false);
            expect(
                Object.prototype.hasOwnProperty.call(
                    mockActivity.pluginObjs.PALETTEPLUGINS,
                    "constructor"
                )
            ).toBe(false);
        });
    });

    describe("processRawPluginData()", () => {
        it("strips blank lines and comment lines starting with /", async () => {
            const rawData = '// Comment line\n\n{"PALETTEPLUGINS": {"test": "val"}}';
            const res = await processRawPluginData(mockActivity, rawData, "plugin.json");
            expect(res).toBeDefined();
        });

        it("handles invalid JSON data gracefully", async () => {
            const spy = jest.spyOn(console, "error").mockImplementation(() => {});
            const invalidData = "// Comment\n{ invalid json content";
            const res = await processRawPluginData(mockActivity, invalidData, "plugin.json");
            expect(res).toBeNull();
            expect(spy).toHaveBeenCalled();
            spy.mockRestore();
        });

        it("handles unexpected errors gracefully", async () => {
            const spy = jest.spyOn(console, "debug").mockImplementation(() => {});
            mockActivity.palettes = null;
            const rawData = JSON.stringify({ PALETTEPLUGINS: { test: "icon" } });
            const res = await processRawPluginData(mockActivity, rawData, "localStorage:plugins");
            expect(res).toBeNull();
            expect(spy).toHaveBeenCalledWith(rawData);
            expect(mockActivity.errorMsg).toHaveBeenCalled();
            spy.mockRestore();
        });
    });

    describe("processPluginData()", () => {
        // processPluginData compiles trusted plugin code into dedicated Blob
        // URLs and loads them as <script> tags to satisfy CSP (no unsafe-eval).
        // There's no real script loading/network in Node, so this fake
        // document.createElement("script")/head.appendChild pair captures the
        // most recently constructed Blob's source and eval()s it immediately
        // (synchronously, from inside appendChild) instead of waiting for a
        // "load" event that would never fire — that's what actually runs the
        // `window.__mb_plugin_registry[...] = function(...) {...}` assignment
        // the production code depends on, so the mapping-back-into-dicts logic
        // downstream of it is exercised with real functions, not stand-ins.
        let pluginActivity;
        let lastBlobContent;
        let headChildren;
        let realConsoleWarn;
        let realConsoleError;
        let realConsoleDebug;

        beforeEach(() => {
            pluginActivity = {
                palettes: {
                    buttons: {},
                    add: jest.fn(),
                    makePalettes: jest.fn(),
                    updatePalettes: jest.fn(),
                    show: jest.fn(),
                    pluginMacros: {}
                },
                pluginsImages: {},
                logo: {
                    evalFlowDict: {},
                    evalArgDict: {},
                    evalSetterDict: {},
                    evalParameterDict: {},
                    evalOnStartList: {},
                    evalOnStopList: {}
                },
                blocks: {
                    protoBlockDict: {}
                }
            };

            global.PALETTEICONS = {};
            global.PALETTEFILLCOLORS = {};
            global.PALETTESTROKECOLORS = {};
            global.PALETTEHIGHLIGHTCOLORS = {};
            global.HIGHLIGHTSTROKECOLORS = {};
            global.MULTIPALETTES = { 2: [] };
            global.platformColor = { paletteColors: {} };
            global.confirm = jest.fn(() => true);

            lastBlobContent = null;
            global.Blob = class Blob {
                constructor(parts) {
                    lastBlobContent = parts.join("");
                }
            };
            global.URL.createObjectURL = jest.fn(() => "blob:mock-url");
            global.URL.revokeObjectURL = jest.fn();

            // document.head is a real jsdom element with a read-only accessor
            // (no setter), so it can't be reassigned wholesale -- spy on its
            // methods instead of replacing the element.
            headChildren = [];
            jest.spyOn(document.head, "appendChild").mockImplementation(script => {
                headChildren.push(script);
                try {
                    eval(lastBlobContent);
                } catch (e) {
                    script.onerror && script.onerror(e);
                    return script;
                }
                script.onload && script.onload();
                return script;
            });
            jest.spyOn(document.head, "removeChild").mockImplementation(script => script);
            jest.spyOn(document, "createElement").mockImplementation(tag => ({
                tagName: tag.toUpperCase(),
                set src(v) {
                    this._src = v;
                },
                get src() {
                    return this._src;
                },
                onload: null,
                onerror: null,
                parentNode: document.head
            }));

            realConsoleWarn = console.warn;
            realConsoleError = console.error;
            realConsoleDebug = console.debug;
            console.warn = jest.fn();
            console.error = jest.fn();
            console.debug = jest.fn();
        });

        afterEach(() => {
            document.createElement.mockRestore();
            document.head.appendChild.mockRestore();
            document.head.removeChild.mockRestore();
            console.warn = realConsoleWarn;
            console.error = realConsoleError;
            console.debug = realConsoleDebug;
        });

        it("returns null when pluginData is undefined", async () => {
            const res = await processPluginData(pluginActivity, undefined, "plugins/test.json");
            expect(res).toBeNull();
        });

        it("returns null and logs an error when JSON.parse fails", async () => {
            const res = await processPluginData(pluginActivity, "{ not json", "plugins/test.json");
            expect(res).toBeNull();
            expect(console.error).toHaveBeenCalled();
        });

        it("skips the confirm() prompt for a vetted plugin source", async () => {
            await processPluginData(pluginActivity, "{}", "plugins/trusted.json");
            expect(global.confirm).not.toHaveBeenCalled();
        });

        it("returns null without processing when the user declines an unvetted plugin", async () => {
            global.confirm.mockReturnValue(false);
            const res = await processPluginData(
                pluginActivity,
                JSON.stringify({ IMAGES: { foo: "data:x" } }),
                "https://example.com/plugin.json"
            );
            expect(res).toBeNull();
            expect(console.warn).toHaveBeenCalled();
            expect(pluginActivity.pluginsImages.foo).toBeUndefined();
        });

        it("proceeds when the user accepts an unvetted plugin", async () => {
            global.confirm.mockReturnValue(true);
            const res = await processPluginData(
                pluginActivity,
                JSON.stringify({ IMAGES: { foo: "data:x" } }),
                "https://example.com/plugin.json"
            );
            expect(res).not.toBeNull();
            expect(pluginActivity.pluginsImages.foo).toBe("data:x");
        });

        it("creates a new palette entry with default and custom colors", async () => {
            const pluginData = JSON.stringify({
                PALETTEPLUGINS: { myPalette: "icon.svg" },
                PALETTEFILLCOLORS: { myPalette: "#111111" }
            });
            await processPluginData(pluginActivity, pluginData, "plugins/test.json");

            expect(global.PALETTEICONS.myPalette).toBe("icon.svg");
            expect(global.PALETTEFILLCOLORS.myPalette).toBe("#111111");
            // Colors not supplied fall back to the hard-coded defaults.
            expect(global.PALETTESTROKECOLORS.myPalette).toBe("#ef003e");
            expect(global.platformColor.paletteColors.myPalette).toEqual([
                "#111111",
                "#ef003e",
                "#ffb1b3",
                "#404040"
            ]);
            expect(pluginActivity.palettes.add).toHaveBeenCalledWith("myPalette");
            expect(pluginActivity.palettes.makePalettes).toHaveBeenCalledWith(1);
            expect(pluginActivity.palettes.updatePalettes).toHaveBeenCalledWith("myPalette");
        });

        it("does not re-add a palette that already exists", async () => {
            pluginActivity.palettes.buttons.existing = {};
            const pluginData = JSON.stringify({ PALETTEPLUGINS: { existing: "icon.svg" } });
            await processPluginData(pluginActivity, pluginData, "plugins/test.json");

            expect(pluginActivity.palettes.add).not.toHaveBeenCalled();
            expect(pluginActivity.palettes.makePalettes).not.toHaveBeenCalled();
        });

        it("filters out unsafe object keys to prevent prototype pollution", async () => {
            const pluginData =
                '{"PALETTEPLUGINS": {"__proto__": "bad", "constructor": "bad", "safe": "icon.svg"}}';
            await processPluginData(pluginActivity, pluginData, "plugins/test.json");

            expect(global.PALETTEICONS.safe).toBe("icon.svg");
            expect(Object.prototype.hasOwnProperty.call(global.PALETTEICONS, "__proto__")).toBe(
                false
            );
            expect(Object.prototype.hasOwnProperty.call(global.PALETTEICONS, "constructor")).toBe(
                false
            );
        });

        it("compiles a FLOWPLUGINS entry from a vetted source into a real callable function", async () => {
            const pluginData = JSON.stringify({
                FLOWPLUGINS: { myFlow: "logo.__flowRan = true;" }
            });
            await processPluginData(pluginActivity, pluginData, "plugins/test.json");

            const fn = pluginActivity.logo.evalFlowDict.myFlow;
            expect(typeof fn).toBe("function");
            fn(pluginActivity.logo, 0, 1, null, null, null, true);
            expect(pluginActivity.logo.__flowRan).toBe(true);
        });

        it("compiles ARGPLUGINS, SETTERPLUGINS, PARAMETERPLUGINS, ONSTART and ONSTOP entries into real functions", async () => {
            const pluginData = JSON.stringify({
                ARGPLUGINS: { myArg: "return 42;" },
                SETTERPLUGINS: { mySetter: "logo.__setterValue = value;" },
                PARAMETERPLUGINS: { myParam: "return logo.__paramValue;" },
                ONSTART: { myStart: "logo.__startRan = true;" },
                ONSTOP: { myStop: "logo.__stopRan = true;" }
            });
            await processPluginData(pluginActivity, pluginData, "plugins/test.json");

            expect(typeof pluginActivity.logo.evalArgDict.myArg).toBe("function");
            expect(pluginActivity.logo.evalArgDict.myArg()).toBe(42);

            expect(typeof pluginActivity.logo.evalSetterDict.mySetter).toBe("function");
            // Called as Logo.safePluginExecute calls it: (logo, turtle, blk, value).
            pluginActivity.logo.evalSetterDict.mySetter(pluginActivity.logo, 0, null, "hi");
            expect(pluginActivity.logo.__setterValue).toBe("hi");

            expect(typeof pluginActivity.logo.evalParameterDict.myParam).toBe("function");
            pluginActivity.logo.__paramValue = "seen";
            expect(pluginActivity.logo.evalParameterDict.myParam(pluginActivity.logo)).toBe("seen");

            expect(typeof pluginActivity.logo.evalOnStartList.myStart).toBe("function");
            pluginActivity.logo.evalOnStartList.myStart(pluginActivity.logo);
            expect(pluginActivity.logo.__startRan).toBe(true);

            expect(typeof pluginActivity.logo.evalOnStopList.myStop).toBe("function");
            pluginActivity.logo.evalOnStopList.myStop(pluginActivity.logo);
            expect(pluginActivity.logo.__stopRan).toBe(true);
        });

        it("applies custom PALETTESTROKECOLORS, PALETTEHIGHLIGHTCOLORS and HIGHLIGHTSTROKECOLORS when supplied", async () => {
            const pluginData = JSON.stringify({
                PALETTEPLUGINS: { myPalette: "icon.svg" },
                PALETTESTROKECOLORS: { myPalette: "#222222" },
                PALETTEHIGHLIGHTCOLORS: { myPalette: "#333333" },
                HIGHLIGHTSTROKECOLORS: { myPalette: "#444444" }
            });
            await processPluginData(pluginActivity, pluginData, "plugins/test.json");

            expect(global.PALETTESTROKECOLORS.myPalette).toBe("#222222");
            expect(global.PALETTEHIGHLIGHTCOLORS.myPalette).toBe("#333333");
            expect(global.HIGHLIGHTSTROKECOLORS.myPalette).toBe("#444444");
        });

        it("logs an error and rejects when the bulk plugin script fails to load", async () => {
            document.head.appendChild.mockImplementation(script => {
                script.onerror && script.onerror(new Error("blob load failed"));
                return script;
            });

            const pluginData = JSON.stringify({ FLOWPLUGINS: { myFlow: "1;" } });
            await expect(
                processPluginData(pluginActivity, pluginData, "plugins/test.json")
            ).rejects.toBeDefined();
            expect(console.error).toHaveBeenCalled();
        });

        it("rejects without running the code when a setup script fails to load", async () => {
            document.head.appendChild.mockImplementation(script => {
                script.onerror && script.onerror(new Error("setup script failed"));
                return script;
            });

            const pluginData = JSON.stringify({ GLOBALS: "activity.__globalsRan = true;" });
            await expect(
                processPluginData(pluginActivity, pluginData, "plugins/test.json")
            ).rejects.toThrow("Failed to execute plugin script: setup script failed");
            expect(pluginActivity.__globalsRan).toBeUndefined();
        });

        it("stores an unvetted (but confirmed) FLOWPLUGINS entry as a raw string, not compiled", async () => {
            global.confirm.mockReturnValue(true);
            const pluginData = JSON.stringify({ FLOWPLUGINS: { myFlow: "some code" } });
            await processPluginData(pluginActivity, pluginData, "https://example.com/plugin.json");

            expect(pluginActivity.logo.evalFlowDict.myFlow).toBe("some code");
        });

        it("parses a valid MACROPLUGINS entry into pluginMacros", async () => {
            const pluginData = JSON.stringify({
                MACROPLUGINS: { myMacro: JSON.stringify([["note", {}]]) }
            });
            await processPluginData(pluginActivity, pluginData, "plugins/test.json");

            expect(pluginActivity.palettes.pluginMacros.myMacro).toEqual([["note", {}]]);
        });

        it("skips an invalid MACROPLUGINS entry without throwing", async () => {
            const pluginData = JSON.stringify({ MACROPLUGINS: { badMacro: "{ not json" } });
            const res = await processPluginData(pluginActivity, pluginData, "plugins/test.json");

            expect(res).not.toBeNull();
            expect(pluginActivity.palettes.pluginMacros.badMacro).toBeUndefined();
        });

        it("runs GLOBALS setup code with activity and globalActivity as arguments", async () => {
            const pluginData = JSON.stringify({
                GLOBALS: "activity.__globalsRan = globalActivity;"
            });
            await processPluginData(pluginActivity, pluginData, "plugins/test.json");

            expect(pluginActivity.__globalsRan).toBe(pluginActivity);
        });

        it("registers protoblocks onto their palette and tolerates a missing palette", async () => {
            const addToPalette = jest.fn();
            pluginActivity.blocks.protoBlockDict = {
                withPalette: { palette: { add: addToPalette } },
                withoutPalette: { palette: undefined },
                withNullPalette: { palette: null }
            };

            const res = await processPluginData(pluginActivity, "{}", "plugins/test.json");

            expect(res).not.toBeNull();
            expect(addToPalette).toHaveBeenCalledWith(
                pluginActivity.blocks.protoBlockDict.withPalette
            );
        });

        it("shows the palettes after the 2-second post-load delay", async () => {
            jest.useFakeTimers();
            const promise = processPluginData(pluginActivity, "{}", "plugins/test.json");
            await Promise.resolve();
            jest.runAllTimers();
            await promise;

            expect(pluginActivity.palettes.show).toHaveBeenCalled();
            jest.useRealTimers();
        });
    });

    describe("preparePluginExports()", () => {
        it("updates plugin object and returns stringified JSON", () => {
            const pluginData = { PALETTEPLUGINS: { demo: "icon" } };
            const jsonString = preparePluginExports(mockActivity, pluginData);
            expect(typeof jsonString).toBe("string");
            expect(JSON.parse(jsonString).PALETTEPLUGINS.demo).toBe("icon");
        });
    });

    describe("processMacroData() and prepareMacroExports()", () => {
        it("does nothing if macroData is undefined or empty json", () => {
            const palettes = { add: jest.fn(), makePalettes: jest.fn() };
            const blocks = { addToMyPalette: jest.fn() };
            const macroDict = {};

            processMacroData(undefined, palettes, blocks, macroDict);
            processMacroData("{}", palettes, blocks, macroDict);

            expect(palettes.add).not.toHaveBeenCalled();
        });

        it("parses valid macro JSON and updates macroDict and palettes/blocks", () => {
            const palettes = { add: jest.fn(), makePalettes: jest.fn() };
            const blocks = { addToMyPalette: jest.fn() };
            const macroDict = {};
            const validData = JSON.stringify({
                macro1: { palette: "custom", block: "customBlock" }
            });

            processMacroData(validData, palettes, blocks, macroDict);
            expect(macroDict.macro1).toBeDefined();
            expect(palettes.add).toHaveBeenCalledWith("myblocks", "black", "#a0a0a0");
            expect(blocks.addToMyPalette).toHaveBeenCalledWith("macro1", macroDict.macro1);
            expect(palettes.makePalettes).toHaveBeenCalledWith(1);
        });

        it("handles invalid macro JSON gracefully", () => {
            const palettes = { add: jest.fn(), makePalettes: jest.fn() };
            const blocks = { addToMyPalette: jest.fn() };
            const macroDict = {};

            const spy = jest.spyOn(console, "debug").mockImplementation(() => {});
            processMacroData("invalid json", palettes, blocks, macroDict);
            expect(spy).toHaveBeenCalledWith("invalid json");
            spy.mockRestore();
        });

        it("prepareMacroExports encodes macro dictionary as JSON", () => {
            const macroDict = {};
            const stack = { id: 1 };
            const json = prepareMacroExports("testMacro", stack, macroDict);
            expect(JSON.parse(json)).toEqual({ testMacro: stack });
        });
    });
});

describe("SVG Utilities", () => {
    describe("isSVGEmpty()", () => {
        it("returns true when all turtles have empty SVG output", () => {
            const mockTurtles = {
                turtleList: { 0: {} },
                getTurtle: jest.fn(() => ({
                    painter: { closeSVG: jest.fn(), svgOutput: "" }
                }))
            };
            expect(isSVGEmpty(mockTurtles)).toBe(true);
        });

        it("returns false when any turtle has SVG output", () => {
            const mockTurtles = {
                turtleList: { 0: {} },
                getTurtle: jest.fn(() => ({
                    painter: { closeSVG: jest.fn(), svgOutput: "<path d='M0,0 L10,10'/>" }
                }))
            };
            expect(isSVGEmpty(mockTurtles)).toBe(false);
        });
    });
});

describe("UtilsLogic re-exports in utils.js", () => {
    it("exports formatSeconds function from utils-logic", () => {
        const utils = require("../utils");
        expect(typeof utils.formatSeconds).toBe("function");
        expect(utils.formatSeconds(0)).toBe("00:00");
        expect(utils.formatSeconds(125)).toBe("02:05");
        expect(utils.formatSeconds(3665)).toBe("01:01:05");
        expect(utils.formatSeconds(null)).toBe("00:00");
    });
});

describe("extractProjectDataFromHTML()", () => {
    const { extractProjectDataFromHTML } = require("../utils");

    it("extracts project JSON from div#codeBlock", () => {
        const html =
            '<html><body><div class="code" id="codeBlock">[[0,"start",0,0,[]]]</div></body></html>';
        expect(extractProjectDataFromHTML(html)).toBe('[[0,"start",0,0,[]]]');
    });

    it('falls back to <div class="code"> when id="codeBlock" is absent', () => {
        const html = '<div>header</div><div class="code">[1,2,3]</div>';
        expect(extractProjectDataFromHTML(html)).toBe("[1,2,3]");
    });

    it("returns null when the project data div is empty or absent", () => {
        expect(extractProjectDataFromHTML('<div class="code" id="codeBlock"></div>')).toBeNull();
        expect(extractProjectDataFromHTML("<div>no project data</div>")).toBeNull();
    });
});

describe("waitForReadiness()", () => {
    const { waitForReadiness } = require("../utils");
    let origRaf;
    let origCreatejs;
    let origHowler;
    let origJQuery;

    beforeEach(() => {
        origRaf = global.requestAnimationFrame;
        origCreatejs = global.createjs;
        origHowler = global.Howler;
        origJQuery = global.jQuery;
    });

    afterEach(() => {
        global.requestAnimationFrame = origRaf;
        global.createjs = origCreatejs;
        global.Howler = origHowler;
        global.jQuery = origJQuery;
        jest.restoreAllMocks();
    });

    it("polls until minWait and dependencies/DOM are ready, then invokes callback", () => {
        const frames = [];
        global.requestAnimationFrame = jest.fn(cb => frames.push(cb));
        let now = 1000;
        jest.spyOn(Date, "now").mockImplementation(() => now);
        global.createjs = { Stage: jest.fn() };
        global.Howler = {};
        global.jQuery = jest.fn();
        global.document.getElementById = jest.fn(id =>
            ["myCanvas", "loader", "toolbars"].includes(id) ? {} : null
        );
        const logSpy = jest.spyOn(console, "log").mockImplementation(() => {});
        const cb = jest.fn();

        waitForReadiness(cb, { minWait: 500, maxWait: 5000 });
        expect(frames).toHaveLength(1);

        // Before minWait, keeps polling
        now = 1200;
        frames.shift()();
        expect(cb).not.toHaveBeenCalled();
        expect(frames).toHaveLength(1);

        // Once minWait elapses and deps/DOM exist, invokes callback
        now = 1600;
        frames.shift()();
        expect(cb).toHaveBeenCalledTimes(1);
        expect(logSpy).toHaveBeenCalledWith("[Firefox] Initialized in 600ms (readiness-based)");
    });

    it("invokes callback as fallback when maxWait elapses without readiness", () => {
        const frames = [];
        global.requestAnimationFrame = jest.fn(cb => frames.push(cb));
        let now = 2000;
        jest.spyOn(Date, "now").mockImplementation(() => now);
        delete global.createjs;
        delete global.Howler;
        delete global.jQuery;
        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
        const cb = jest.fn();

        waitForReadiness(cb, { minWait: 100, maxWait: 1000 });
        now = 3100;
        frames.shift()();

        expect(cb).toHaveBeenCalledTimes(1);
        expect(warnSpy).toHaveBeenCalledWith(
            "[Firefox] Initialization timed out after 1000ms, proceeding anyway"
        );
    });
});
