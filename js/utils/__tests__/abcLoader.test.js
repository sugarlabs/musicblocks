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

describe("ensureABCJS", () => {
    let ensureABCJS;

    beforeEach(() => {
        // Reset require module cache to ensure clean state per test if needed
        jest.resetModules();

        // Load the module properly
        ensureABCJS = require("../abcLoader");

        // Clean up mutations on window and document
        delete window.ABCJS;
        document.head.innerHTML = "";
    });

    it("should resolve immediately and do nothing if window.ABCJS already exists", async () => {
        window.ABCJS = {}; // Mock ABCJS being already present

        const appendChildSpy = jest.spyOn(document.head, "appendChild");

        await expect(ensureABCJS()).resolves.toBeUndefined();
        expect(appendChildSpy).not.toHaveBeenCalled();

        appendChildSpy.mockRestore();
    });

    it("should create and append a script tag if one doesn't exist", async () => {
        // We capture the script element that gets added
        let injectedScript = null;
        const appendChildSpy = jest.spyOn(document.head, "appendChild").mockImplementation(node => {
            injectedScript = node;
            // Native append child logic bypasses actual loading in jsdom, but we capture the element
        });

        const promise = ensureABCJS();

        // It should have created the script
        expect(appendChildSpy).toHaveBeenCalled();
        expect(injectedScript).not.toBeNull();
        expect(injectedScript.tagName).toBe("SCRIPT");
        expect(injectedScript.src).toMatch(/lib\/abc\.min\.js$/);

        // Simulate successful load
        injectedScript.onload();

        await expect(promise).resolves.toBeUndefined();
        expect(injectedScript.getAttribute("data-loaded")).toBe("true");

        appendChildSpy.mockRestore();
    });

    it("should reject if the script fails to load", async () => {
        let injectedScript = null;
        const appendChildSpy = jest.spyOn(document.head, "appendChild").mockImplementation(node => {
            injectedScript = node;
        });

        const promise = ensureABCJS();

        const mockError = new Error("Failed to load script");
        injectedScript.onerror(mockError);

        await expect(promise).rejects.toBe(mockError);

        appendChildSpy.mockRestore();
    });

    it("should reuse an existing script tag that has already loaded", async () => {
        // Pre-inject a loaded script into the head
        const existingScript = document.createElement("script");
        existingScript.src = "lib/abc.min.js";
        existingScript.setAttribute("data-loaded", "true");
        document.head.appendChild(existingScript);

        const appendChildSpy = jest.spyOn(document.head, "appendChild");

        // Should resolve immediately without adding a new script
        await expect(ensureABCJS()).resolves.toBeUndefined();

        expect(appendChildSpy).not.toHaveBeenCalled();

        appendChildSpy.mockRestore();
    });

    it("should wait for an existing script tag to load if it's not loaded yet", async () => {
        // Pre-inject an existing script that is currently loading
        const existingScript = document.createElement("script");
        existingScript.src = "lib/abc.min.js";
        document.head.appendChild(existingScript);

        const appendChildSpy = jest.spyOn(document.head, "appendChild");
        const addEventListenerSpy = jest.spyOn(existingScript, "addEventListener");
        const removeEventListenerSpy = jest.spyOn(existingScript, "removeEventListener");

        const promise = ensureABCJS();

        // Should not append another script
        expect(appendChildSpy).not.toHaveBeenCalled();

        // Should attach load and error listeners with once: true
        expect(addEventListenerSpy).toHaveBeenCalledWith("load", expect.any(Function), {
            once: true
        });
        expect(addEventListenerSpy).toHaveBeenCalledWith("error", expect.any(Function), {
            once: true
        });

        // Get the registered callbacks and trigger load manually
        const onloadCallback = addEventListenerSpy.mock.calls.find(call => call[0] === "load")[1];
        const onerrorCallback = addEventListenerSpy.mock.calls.find(call => call[0] === "error")[1];
        onloadCallback();

        await expect(promise).resolves.toBeUndefined();
        expect(removeEventListenerSpy).toHaveBeenCalledWith("error", onerrorCallback);

        appendChildSpy.mockRestore();
        addEventListenerSpy.mockRestore();
        removeEventListenerSpy.mockRestore();
    });

    it("should reject a caller waiting on an existing script tag when it errors and remove it", async () => {
        const existingScript = document.createElement("script");
        existingScript.src = "lib/abc.min.js";
        document.head.appendChild(existingScript);

        const removeEventListenerSpy = jest.spyOn(existingScript, "removeEventListener");
        const errorEvent = new Event("error");

        const promise = ensureABCJS();
        existingScript.dispatchEvent(errorEvent);

        await expect(promise).rejects.toBe(errorEvent);
        expect(document.querySelector('script[src="lib/abc.min.js"]')).toBeNull();
        expect(removeEventListenerSpy).toHaveBeenCalledWith("load", expect.any(Function));

        removeEventListenerSpy.mockRestore();
    });

    it("should reject all concurrent callers on script error and allow a subsequent retry", async () => {
        const firstPromise = ensureABCJS();
        const secondPromise = ensureABCJS();

        const scripts = document.querySelectorAll('script[src="lib/abc.min.js"]');
        expect(scripts).toHaveLength(1);

        const failedScript = scripts[0];
        const errorEvent = new Event("error");
        failedScript.dispatchEvent(errorEvent);

        await expect(firstPromise).rejects.toBe(errorEvent);
        await expect(secondPromise).rejects.toBe(errorEvent);
        expect(document.querySelector('script[src="lib/abc.min.js"]')).toBeNull();

        const retryPromise = ensureABCJS();
        const replacementScript = document.querySelector('script[src="lib/abc.min.js"]');
        expect(replacementScript).not.toBeNull();
        expect(replacementScript).not.toBe(failedScript);

        replacementScript.dispatchEvent(new Event("load"));
        await expect(retryPromise).resolves.toBeUndefined();
        expect(replacementScript.getAttribute("data-loaded")).toBe("true");
    });

    describe("when RequireJS is present", () => {
        afterEach(() => {
            delete window.requirejs;
        });

        it("should load through RequireJS instead of injecting a script tag", async () => {
            const abcjs = { parseOnly: jest.fn() };
            window.requirejs = jest.fn((deps, onLoad) => onLoad(abcjs));

            const appendChildSpy = jest.spyOn(document.head, "appendChild");

            await expect(ensureABCJS()).resolves.toBeUndefined();

            expect(window.requirejs).toHaveBeenCalledWith(
                ["abcjs"],
                expect.any(Function),
                expect.any(Function)
            );
            expect(appendChildSpy).not.toHaveBeenCalled();

            appendChildSpy.mockRestore();
        });

        it("should publish the resolved module as window.ABCJS", async () => {
            const abcjs = { parseOnly: jest.fn(), renderAbc: jest.fn() };
            window.requirejs = jest.fn((deps, onLoad) => onLoad(abcjs));

            await ensureABCJS();

            expect(window.ABCJS).toBe(abcjs);
        });

        it("should reject if RequireJS fails to load the module", async () => {
            const mockError = new Error('Script error for "abcjs"');
            window.requirejs = jest.fn((deps, onLoad, onError) => onError(mockError));

            await expect(ensureABCJS()).rejects.toBe(mockError);
            expect(window.ABCJS).toBeUndefined();
        });
    });
});
