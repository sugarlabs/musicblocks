/**
 * MusicBlocks v3.4.1
 *
 * @author Sapnil Biswas
 *
 * @copyright 2026 Music Blocks contributors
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

const { makeKeyboardAccessible } = require("../utils/dom-helpers");
const { openSvgAssetSelector } = require("../svgAssetSelector");
const FocusCycleManager = require("../focus-cycle-manager");

global.makeKeyboardAccessible = makeKeyboardAccessible;

describe("svgAssetSelector", () => {
    let originalFetch;

    beforeEach(() => {
        // Clear DOM
        document.body.innerHTML = "";

        // Mock fetch for svgAssets.json
        originalFetch = global.fetch;
        global.fetch = jest.fn(() =>
            Promise.resolve({
                ok: true,
                json: () =>
                    Promise.resolve({
                        svgs: [
                            { name: "Test Icon 1", path: "assets/test1.svg" },
                            { name: "Test Icon 2", path: "assets/test2.svg" }
                        ]
                    })
            })
        );

        // Mock requestAnimationFrame
        jest.spyOn(window, "requestAnimationFrame").mockImplementation(cb => {
            cb();
        });
    });

    afterEach(() => {
        global.fetch = originalFetch;
        jest.restoreAllMocks();
    });

    it("should render the modal with built-in images when fetch succeeds", async () => {
        const onSelect = jest.fn();
        const onUpload = jest.fn();

        openSvgAssetSelector(onSelect, onUpload);

        // Wait for fetch to complete and DOM to update
        await new Promise(process.nextTick);

        const overlay = document.getElementById("svgAssetSelectorOverlay");
        expect(overlay).toBeTruthy();

        const grid = document.querySelector(".svg-selector-grid");
        expect(grid).toBeTruthy();

        const items = document.querySelectorAll(".svg-asset-item");
        expect(items.length).toBe(2);
        expect(items[0].querySelector(".asset-name").textContent).toBe("Test Icon 1");
    });

    it("should handle fetch errors gracefully and trigger onUploadFromDevice fallback", async () => {
        global.fetch = jest.fn(() => Promise.reject(new Error("Network Error")));

        // Suppress console.error for this test
        const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});

        const onSelect = jest.fn();
        const onUpload = jest.fn();

        openSvgAssetSelector(onSelect, onUpload);

        await new Promise(process.nextTick);

        expect(consoleSpy).toHaveBeenCalledWith("Failed to load SVG assets:", expect.any(Error));
        expect(onUpload).toHaveBeenCalled();

        consoleSpy.mockRestore();
    });

    it("should switch tabs correctly", async () => {
        openSvgAssetSelector(jest.fn(), jest.fn());
        await new Promise(process.nextTick);

        const tabBuiltIn = document.getElementById("svgTabBuiltIn");
        const tabUpload = document.getElementById("svgTabUpload");
        const gridContainer = document.getElementById("svgGridPanel");
        const uploadPanel = document.getElementById("svgUploadPanel");

        expect(tabBuiltIn.classList.contains("active")).toBe(true);
        expect(uploadPanel.style.display).toBe("none");

        // Click Upload tab
        tabUpload.click();

        expect(tabUpload.classList.contains("active")).toBe(true);
        expect(tabBuiltIn.classList.contains("active")).toBe(false);
        expect(gridContainer.style.display).toBe("none");
        expect(uploadPanel.style.display).toBe("");

        // Click Built-in tab again
        tabBuiltIn.click();

        expect(tabBuiltIn.classList.contains("active")).toBe(true);
        expect(gridContainer.style.display).toBe("");
    });

    it("should prevent duplicate overlays when called twice", async () => {
        openSvgAssetSelector(jest.fn(), jest.fn());
        await new Promise(process.nextTick);

        expect(document.querySelectorAll("#svgAssetSelectorOverlay").length).toBe(1);

        openSvgAssetSelector(jest.fn(), jest.fn());
        await new Promise(process.nextTick);

        expect(document.querySelectorAll("#svgAssetSelectorOverlay").length).toBe(1);
    });

    it("should open only one picker when it is opened again while still loading", async () => {
        const responses = [];
        global.fetch = jest.fn(() => new Promise(resolve => responses.push(resolve)));
        const data = { svgs: [{ name: "Test Icon 1", path: "assets/test1.svg" }] };
        const uploads = [jest.fn(), jest.fn()];
        openSvgAssetSelector(jest.fn(), uploads[0]);
        openSvgAssetSelector(jest.fn(), uploads[1]);

        // The latest one wins, whichever response comes back first.
        responses[1]({ ok: true, json: () => Promise.resolve(data) });
        await new Promise(process.nextTick);
        responses[0]({ ok: true, json: () => Promise.resolve(data) });
        await new Promise(process.nextTick);
        expect(document.querySelectorAll("#svgAssetSelectorOverlay").length).toBe(1);

        // A second picker would treat this one as outside itself and take the focus.
        document.getElementById("svgTabUpload").focus();
        const tab = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
        expect(document.activeElement.dispatchEvent(tab)).toBe(true);
        expect(document.activeElement.id).toBe("svgTabUpload");

        document.getElementById("svgTabUpload").click();
        document.querySelector(".svg-upload-btn").click();
        expect(uploads[0]).not.toHaveBeenCalled();
        expect(uploads[1]).toHaveBeenCalledTimes(1);
    });

    it("should select item on grid click and enable apply button", async () => {
        openSvgAssetSelector(jest.fn(), jest.fn());
        await new Promise(process.nextTick);

        const items = document.querySelectorAll(".svg-asset-item");
        const applyBtn = document.querySelector(".svg-apply-btn");

        expect(applyBtn.disabled).toBe(true);

        items[0].click();
        expect(items[0].classList.contains("selected")).toBe(true);
        expect(applyBtn.disabled).toBe(false);

        // Click second item
        items[1].click();
        expect(items[0].classList.contains("selected")).toBe(false);
        expect(items[1].classList.contains("selected")).toBe(true);
    });

    it("should close modal when close button, cancel button, or overlay background is clicked", async () => {
        const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

        // 1. Close button
        openSvgAssetSelector(jest.fn(), jest.fn());
        await new Promise(process.nextTick);

        const closeBtn = document.querySelector(".svg-selector-close");
        closeBtn.click();
        await delay(300);

        expect(document.getElementById("svgAssetSelectorOverlay")).toBeNull();

        // 2. Cancel button
        openSvgAssetSelector(jest.fn(), jest.fn());
        await new Promise(process.nextTick);

        const cancelBtn = document.querySelector(".svg-cancel-btn");
        cancelBtn.click();
        await delay(300);

        expect(document.getElementById("svgAssetSelectorOverlay")).toBeNull();

        // 3. Overlay background click
        openSvgAssetSelector(jest.fn(), jest.fn());
        await new Promise(process.nextTick);

        const overlay = document.getElementById("svgAssetSelectorOverlay");
        overlay.click();
        await delay(300);

        expect(document.getElementById("svgAssetSelectorOverlay")).toBeNull();
    });

    it("should invoke onUploadFromDevice when upload button is clicked inside upload panel", async () => {
        const onUpload = jest.fn();
        openSvgAssetSelector(jest.fn(), onUpload);
        await new Promise(process.nextTick);

        const tabUpload = document.getElementById("svgTabUpload");
        tabUpload.click();

        const uploadBtn = document.querySelector(".svg-upload-btn");
        uploadBtn.click();

        expect(onUpload).toHaveBeenCalled();
    });

    it("should open as a dialog with keyboard focus inside it", async () => {
        openSvgAssetSelector(jest.fn(), jest.fn());
        await new Promise(process.nextTick);

        // FocusCycleManager only leaves Tab alone inside a role="dialog".
        const dialog = document.activeElement.closest('[role="dialog"]');
        expect(dialog).toBe(document.getElementById("svgAssetSelectorModal"));
        expect(dialog.getAttribute("aria-label")).toBe("Choose an image");
    });

    it.each(["Enter", " "])("should select a focused image with the %p key", async key => {
        openSvgAssetSelector(jest.fn(), jest.fn());
        await new Promise(process.nextTick);

        const items = document.querySelectorAll(".svg-asset-item");
        expect(items[1].tabIndex).toBe(0);
        expect(items[1].getAttribute("aria-label")).toBe("Test Icon 2");
        expect(items[1].getAttribute("aria-pressed")).toBe("false");

        const applyBtn = document.querySelector(".svg-apply-btn");
        const press = item =>
            item.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
        expect(applyBtn.disabled).toBe(true);
        press(items[0]);
        expect(items[0].getAttribute("aria-pressed")).toBe("true");
        expect(applyBtn.disabled).toBe(false);

        press(items[1]);
        expect(items[1].classList.contains("selected")).toBe(true);
        expect(items[1].getAttribute("aria-pressed")).toBe("true");
        expect(items[0].getAttribute("aria-pressed")).toBe("false");
    });

    it.each(["Enter", " "])("should keep %p away from the workspace shortcuts", async key => {
        openSvgAssetSelector(jest.fn(), jest.fn());
        await new Promise(process.nextTick);
        const workspaceShortcut = jest.fn();
        document.addEventListener("keydown", workspaceShortcut);
        // Returns false when the browser's own handling was cancelled.
        const press = (selector, repeat) =>
            document
                .querySelector(selector)
                .dispatchEvent(
                    new KeyboardEvent("keydown", { key, repeat, bubbles: true, cancelable: true })
                );

        // The buttons still need the browser to activate them.
        expect(press(".svg-selector-close", false)).toBe(true);
        expect(press(".svg-asset-item", true)).toBe(false);
        document.removeEventListener("keydown", workspaceShortcut);

        expect(workspaceShortcut).not.toHaveBeenCalled();
    });

    it("should wrap Tab inside the dialog while FocusCycleManager is active", async () => {
        const focusCycleManager = new FocusCycleManager();
        focusCycleManager.init();
        try {
            openSvgAssetSelector(jest.fn(), jest.fn());
            await new Promise(process.nextTick);
            const tab = (shiftKey = false) =>
                document.activeElement.dispatchEvent(
                    new KeyboardEvent("keydown", {
                        key: "Tab",
                        shiftKey,
                        bubbles: true,
                        cancelable: true
                    })
                );
            const closeBtn = document.querySelector(".svg-selector-close");
            const applyBtn = document.querySelector(".svg-apply-btn");

            // Apply is disabled until an image is selected, so Cancel is last.
            tab(true);
            expect(document.activeElement).toBe(document.querySelector(".svg-cancel-btn"));
            tab();
            expect(document.activeElement).toBe(closeBtn);

            document.querySelector(".svg-asset-item").click();
            tab(true);
            expect(document.activeElement).toBe(applyBtn);

            // The upload panel hides the images and the footer.
            document.getElementById("svgTabUpload").click();
            closeBtn.focus();
            tab(true);
            expect(document.activeElement).toBe(document.querySelector(".svg-upload-btn"));

            // Between the ends, the browser moves the focus.
            document.getElementById("svgTabUpload").focus();
            expect(tab()).toBe(true);

            document.activeElement.blur();
            tab();
            expect(document.activeElement).toBe(closeBtn);
        } finally {
            focusCycleManager.dispose();
        }
    });

    it("should give focus back when it closes, unless it has already moved on", async () => {
        document.body.innerHTML = '<button id="opener"></button><input id="next" />';
        const opener = document.getElementById("opener");
        const next = document.getElementById("next");
        const escape = () =>
            document.activeElement.dispatchEvent(
                new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
            );

        opener.focus();
        openSvgAssetSelector(jest.fn(), jest.fn());
        await new Promise(process.nextTick);
        expect(document.activeElement).not.toBe(opener);
        escape();
        expect(document.activeElement).toBe(opener);

        openSvgAssetSelector(jest.fn(), jest.fn());
        await new Promise(process.nextTick);
        next.focus();
        escape();
        expect(document.activeElement).toBe(next);
    });

    it("should close on Escape before an open widget window sees the key", async () => {
        const widgetShortcut = jest.fn();
        document.addEventListener("keydown", widgetShortcut, true);
        openSvgAssetSelector(jest.fn(), jest.fn());
        await new Promise(process.nextTick);

        const overlay = document.getElementById("svgAssetSelectorOverlay");
        document.activeElement.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Escape", bubbles: true })
        );
        document.removeEventListener("keydown", widgetShortcut, true);
        expect(widgetShortcut).not.toHaveBeenCalled();
        expect(overlay.classList.contains("visible")).toBe(false);
        await new Promise(resolve => setTimeout(resolve, 300));

        expect(document.getElementById("svgAssetSelectorOverlay")).toBeNull();
    });

    it("should handle image onError gracefully", async () => {
        openSvgAssetSelector(jest.fn(), jest.fn());
        await new Promise(process.nextTick);

        const img = document.querySelector(".svg-asset-item img");
        expect(img).not.toBeNull();

        img.onerror();
        expect(img.style.display).toBe("none");
    });
});
