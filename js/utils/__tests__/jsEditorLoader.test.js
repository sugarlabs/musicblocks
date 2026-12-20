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

/**
 * @jest-environment jsdom
 */

describe("ensureJSEditorLibs", () => {
    let ensureJSEditorLibs;

    beforeEach(() => {
        jest.resetModules();
        ensureJSEditorLibs = require("../jsEditorLoader");

        delete window.acorn;
        delete window.astring;
        delete window.CodeJar;
        delete window.hljs;
        delete window.requirejs;
        document.head.innerHTML = "";
    });

    it("resolves immediately when all libraries are already on window", async () => {
        window.acorn = { parse: jest.fn() };
        window.astring = { generate: jest.fn() };
        window.CodeJar = jest.fn();
        window.hljs = { highlightElement: jest.fn() };

        const appendChildSpy = jest.spyOn(document.head, "appendChild");

        await expect(ensureJSEditorLibs()).resolves.toBeUndefined();
        expect(appendChildSpy).not.toHaveBeenCalled();

        appendChildSpy.mockRestore();
    });

    it("loads libraries through RequireJS and publishes globals on window", async () => {
        const fakeModules = {
            acorn: { parse: jest.fn() },
            astring: { generate: jest.fn() },
            codejar: jest.fn(),
            highlight: { highlightElement: jest.fn() }
        };

        window.requirejs = jest.fn((ids, onLoad) => {
            onLoad(fakeModules[ids[0]]);
        });

        await ensureJSEditorLibs();

        expect(window.requirejs).toHaveBeenCalledTimes(4);
        expect(window.acorn).toBe(fakeModules.acorn);
        expect(window.astring).toBe(fakeModules.astring);
        expect(window.CodeJar).toBe(fakeModules.codejar);
        expect(window.hljs).toBe(fakeModules.highlight);
    });

    it("deduplicates concurrent calls into a single load", async () => {
        const callbacks = [];
        window.requirejs = jest.fn((ids, onLoad) => {
            callbacks.push({ id: ids[0], onLoad });
        });

        const p1 = ensureJSEditorLibs();
        const p2 = ensureJSEditorLibs();

        expect(window.requirejs).toHaveBeenCalledTimes(4);
        callbacks.forEach(({ id, onLoad }) => onLoad({ name: id }));

        await Promise.all([p1, p2]);
        expect(window.acorn).toEqual({ name: "acorn" });
    });

    it("treats highlight.js load failure as non-fatal", async () => {
        const warnSpy = jest.spyOn(console, "warn").mockImplementation(() => {});
        const fakeModules = {
            acorn: { parse: jest.fn() },
            astring: { generate: jest.fn() },
            codejar: jest.fn()
        };

        window.requirejs = jest.fn((ids, onLoad, onError) => {
            const id = ids[0];
            if (id === "highlight") {
                onError(new Error("highlight offline"));
            } else {
                onLoad(fakeModules[id]);
            }
        });
        window.requirejs.undef = jest.fn();

        await expect(ensureJSEditorLibs()).resolves.toBeUndefined();
        expect(window.acorn).toBe(fakeModules.acorn);
        expect(window.astring).toBe(fakeModules.astring);
        expect(window.CodeJar).toBe(fakeModules.codejar);
        expect(window.hljs).toBeUndefined();
        expect(window.requirejs.undef).toHaveBeenCalledWith("highlight");
        expect(warnSpy).toHaveBeenCalled();

        warnSpy.mockRestore();
    });

    it("rejects, undefs, and clears cache when a required library fails so callers can retry", async () => {
        let failAcorn = true;
        window.requirejs = jest.fn((ids, onLoad, onError) => {
            const id = ids[0];
            if (id === "acorn" && failAcorn) {
                onError(new Error("acorn failed"));
                return;
            }
            onLoad({ name: id });
        });
        window.requirejs.undef = jest.fn();

        await expect(ensureJSEditorLibs()).rejects.toThrow("acorn failed");
        expect(window.requirejs.undef).toHaveBeenCalledWith("acorn");

        failAcorn = false;
        await expect(ensureJSEditorLibs()).resolves.toBeUndefined();
        expect(window.acorn).toEqual({ name: "acorn" });
    });

    it("falls back to script tags when requirejs is not present", async () => {
        const injected = [];
        const appendChildSpy = jest.spyOn(document.head, "appendChild").mockImplementation(node => {
            injected.push(node);
        });

        const promise = ensureJSEditorLibs();

        expect(injected.map(s => s.getAttribute("src"))).toEqual([
            "lib/acorn.min.js",
            "lib/astring.min.js",
            "lib/codejar/codejar.min.js",
            "lib/codejar/highlight.pack.js"
        ]);

        injected.forEach(script => script.onload());
        await expect(promise).resolves.toBeUndefined();
        injected.forEach(script => {
            expect(script.getAttribute("data-loaded")).toBe("true");
        });

        appendChildSpy.mockRestore();
    });
});
