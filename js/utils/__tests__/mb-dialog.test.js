/**
 * MusicBlocks v3.6.2
 *
 * @author eyeaadil
 *
 * @copyright 2026 eyeaadil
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

global.clampNumber = require("../utils-logic").clampNumber;

// Load the file which attaches MBDialog to window
require("../mb-dialog");

describe("MBDialog", () => {
    let originalInnerWidth;
    let originalInnerHeight;

    beforeEach(() => {
        // Save viewport dimensions so tests that mutate them don't leak state
        originalInnerWidth = window.innerWidth;
        originalInnerHeight = window.innerHeight;

        // Clear DOM and classes before each test
        document.body.innerHTML = "";
        document.body.className = "";

        // Reset translation mock
        delete window._;

        // Mock matchMedia
        Object.defineProperty(window, "matchMedia", {
            writable: true,
            value: jest.fn().mockImplementation(query => ({
                matches: false,
                media: query,
                onchange: null,
                addListener: jest.fn(),
                removeListener: jest.fn(),
                addEventListener: jest.fn(),
                removeEventListener: jest.fn(),
                dispatchEvent: jest.fn()
            }))
        });

        // Mock localStorage
        const localStorageMock = {
            getItem: jest.fn(),
            setItem: jest.fn(),
            clear: jest.fn()
        };
        Object.defineProperty(window, "localStorage", {
            value: localStorageMock,
            writable: true,
            configurable: true
        });

        // Mock requestAnimationFrame and cancelAnimationFrame
        window.requestAnimationFrame = jest.fn().mockImplementation(cb => {
            cb();
            return 1;
        });
        window.cancelAnimationFrame = jest.fn();
    });

    afterEach(() => {
        window.innerWidth = originalInnerWidth;
        window.innerHeight = originalInnerHeight;
        jest.clearAllMocks();
        // Remove left-over dialogs if any
        document.querySelectorAll(".mb-system-dialog").forEach(el => el.remove());
    });

    describe("MBDialog.alert()", () => {
        test("creates an alert dialog with message and default title", () => {
            window.MBDialog.alert("Test Alert Message");

            const overlay = document.querySelector(".mb-dialog-overlay");
            const frame = document.querySelector(".windowFrame");
            const title = document.querySelector(".wftTitle");
            const message = document.querySelector(".wfbWidget > div");
            const okButton = document.querySelector(".confirm-button");

            expect(overlay).toBeTruthy();
            expect(frame).toBeTruthy();
            expect(title.textContent).toBe("Music Blocks"); // Default title
            expect(message.textContent).toBe("Test Alert Message");
            expect(okButton).toBeTruthy();
            expect(okButton.textContent).toBe("OK");
        });

        test("creates an alert dialog with custom title and OK text", () => {
            window.MBDialog.alert("Hello", "Custom Title", { okText: "Got it" });

            expect(document.querySelector(".wftTitle").textContent).toBe("Custom Title");
            expect(document.querySelector(".confirm-button").textContent).toBe("Got it");
        });

        test("closes the dialog when OK is clicked", () => {
            const onCloseMock = jest.fn();
            window.MBDialog.alert("Message", "Title", { onClose: onCloseMock });

            expect(document.querySelector(".windowFrame")).toBeTruthy();

            const okButton = document.querySelector(".confirm-button");
            okButton.click();

            expect(document.querySelector(".windowFrame")).toBeNull();
            expect(onCloseMock).toHaveBeenCalledTimes(1);
        });

        test("closes the dialog when top-bar close button is clicked", () => {
            window.MBDialog.alert("Message");
            const closeBtn = document.querySelector(".wftButton.close");
            closeBtn.click();
            expect(document.querySelector(".windowFrame")).toBeNull();
        });

        test("closes the dialog when Escape key is pressed", () => {
            window.MBDialog.alert("Message");
            expect(document.querySelector(".windowFrame")).toBeTruthy();

            const escapeEvent = new KeyboardEvent("keydown", { key: "Escape" });
            document.dispatchEvent(escapeEvent);

            expect(document.querySelector(".windowFrame")).toBeNull();
        });

        test("ignores other key presses", () => {
            window.MBDialog.alert("Message");

            const enterEvent = new KeyboardEvent("keydown", { key: "Enter" });
            document.dispatchEvent(enterEvent);

            expect(document.querySelector(".windowFrame")).toBeTruthy(); // Should still be open
        });
    });

    describe("MBDialog.prompt()", () => {
        test("creates a prompt dialog with an input field", () => {
            window.MBDialog.prompt({
                title: "Prompt Title",
                message: "Enter name",
                defaultValue: "Default Name",
                okText: "Submit",
                cancelText: "Abort"
            });

            const input = document.querySelector("input[type='text']");
            const confirmBtn = document.querySelector(".confirm-button");
            const cancelBtn = document.querySelector(".cancel-button");

            expect(input).toBeTruthy();
            expect(input.value).toBe("Default Name");
            expect(document.querySelector(".wftTitle").textContent).toBe("Prompt Title");
            expect(confirmBtn.textContent).toBe("Submit");
            expect(cancelBtn.textContent).toBe("Abort");
        });

        test("resolves the promise with input value when OK is clicked", async () => {
            const promptPromise = window.MBDialog.prompt({ defaultValue: "My Input" });

            const confirmBtn = document.querySelector(".confirm-button");
            confirmBtn.click();

            const result = await promptPromise;
            expect(result).toBe("My Input");
            expect(document.querySelector(".windowFrame")).toBeNull(); // ensures closed
        });

        test("resolves the promise with input value when Enter key is pressed in input field", async () => {
            const promptPromise = window.MBDialog.prompt({ defaultValue: "Typing..." });

            const input = document.querySelector("input[type='text']");
            const enterEvent = new KeyboardEvent("keydown", { key: "Enter", bubbles: true });
            input.dispatchEvent(enterEvent);

            const result = await promptPromise;
            expect(result).toBe("Typing...");
            expect(document.querySelector(".windowFrame")).toBeNull();
        });

        test("stops propagation of keyup and keypress events on prompt input", () => {
            const promptPromise = window.MBDialog.prompt();
            const input = document.querySelector("input[type='text']");

            const keyupSpy = jest.fn();
            const keypressSpy = jest.fn();
            document.addEventListener("keyup", keyupSpy);
            document.addEventListener("keypress", keypressSpy);

            try {
                input.dispatchEvent(new KeyboardEvent("keyup", { bubbles: true }));
                input.dispatchEvent(new KeyboardEvent("keypress", { bubbles: true }));

                expect(keyupSpy).not.toHaveBeenCalled();
                expect(keypressSpy).not.toHaveBeenCalled();
            } finally {
                document.removeEventListener("keyup", keyupSpy);
                document.removeEventListener("keypress", keypressSpy);
                const cancelBtn = document.querySelector(".cancel-button");
                if (cancelBtn) cancelBtn.click();
            }

            return promptPromise;
        });

        test("resolves with null when Cancel button is clicked", async () => {
            const promptPromise = window.MBDialog.prompt({});

            const cancelBtn = document.querySelector(".cancel-button");
            cancelBtn.click();

            const result = await promptPromise;
            expect(result).toBeNull();
        });

        test("resolves with null when Escape key is pressed", async () => {
            const promptPromise = window.MBDialog.prompt({});

            const escapeEvent = new KeyboardEvent("keydown", { key: "Escape" });
            document.dispatchEvent(escapeEvent);

            const result = await promptPromise;
            expect(result).toBeNull();
        });

        test("resolves with null when top-bar close button is clicked", async () => {
            const promptPromise = window.MBDialog.prompt({});

            const closeBtn = document.querySelector(".wftButton.close");
            closeBtn.click();

            const result = await promptPromise;
            expect(result).toBeNull();
        });
    });

    describe("Theme Management", () => {
        test("uses localStorage theme preference if available", () => {
            window.localStorage.getItem.mockReturnValue("dark");
            window.MBDialog.alert("Dark Mode Test");
            expect(document.body.classList.contains("dark")).toBe(true);
        });

        test("falls back to matchMedia preferred-color-scheme if no localStorage", () => {
            window.matchMedia.mockImplementation(query => ({
                matches: query === "(prefers-color-scheme: dark)", // true for dark mode
                addListener: jest.fn(),
                removeListener: jest.fn()
            }));

            window.MBDialog.alert("Media Query Dark Mode Test");
            expect(document.body.classList.contains("dark")).toBe(true);
        });

        test("defaults to light theme if no preferences found", () => {
            window.MBDialog.alert("Light Mode Test");
            expect(document.body.classList.contains("light")).toBe(true);
        });

        test("does not add a stored theme on top of high contrast", () => {
            document.body.classList.add("highcontrast");
            window.localStorage.getItem.mockReturnValueOnce("light");
            window.MBDialog.alert("Theme test");

            expect(document.body.classList.contains("highcontrast")).toBe(true);
            expect(document.body.classList.contains("light")).toBe(false);
        });

        test("does not override existing theme on body", () => {
            document.body.classList.add("dark");
            window.localStorage.getItem.mockReturnValue("light"); // Should ignore this

            window.MBDialog.alert("Keep Existing Theme Test");
            expect(document.body.classList.contains("dark")).toBe(true);
            expect(document.body.classList.contains("light")).toBe(false);
        });

        test("handles localStorage.getItem throwing an exception gracefully", () => {
            window.localStorage.getItem.mockImplementation(() => {
                throw new Error("QuotaExceeded or SecurityError");
            });
            window.MBDialog.alert("Storage error test");
            expect(document.body.classList.contains("light")).toBe(true);
        });
    });

    describe("Dialog lifecycle constraints & DOM containers", () => {
        test("creating a new dialog removes active ones", () => {
            window.MBDialog.alert("First Alert");
            expect(document.querySelectorAll(".windowFrame").length).toBe(1);

            window.MBDialog.alert("Second Alert");
            expect(document.querySelectorAll(".windowFrame").length).toBe(1);
            expect(document.querySelector(".wfbWidget > div").textContent).toBe("Second Alert");
        });

        test("attaches dialog to #floatingWindows if present", () => {
            const fw = document.createElement("div");
            fw.id = "floatingWindows";
            document.body.appendChild(fw);

            window.MBDialog.alert("Floating container test");
            expect(fw.querySelector(".windowFrame")).toBeTruthy();
            expect(fw.querySelector(".mb-dialog-overlay")).toBeTruthy();
        });

        test("prevents default on wheel events over the overlay", () => {
            window.MBDialog.alert("Overlay wheel test");
            const overlay = document.querySelector(".mb-dialog-overlay");
            const wheelEvent = new WheelEvent("wheel", { cancelable: true });
            const defaultPrevented = !overlay.dispatchEvent(wheelEvent);
            expect(defaultPrevented).toBe(true);
        });

        test("recenters dialog on window resize", () => {
            window.MBDialog.alert("Resize test");
            const frame = document.querySelector(".windowFrame");
            frame.getBoundingClientRect = jest.fn(() => ({
                top: 0,
                left: 0,
                width: 200,
                height: 100
            }));
            window.innerWidth = 800;
            window.innerHeight = 600;

            window.dispatchEvent(new Event("resize"));
            expect(frame.style.left).toBe("300px"); // (800 - 200) / 2
            expect(frame.style.top).toBe("282px"); // 64 + (600 - 64 - 100) / 2
        });
    });

    describe("Internationalization (i18n)", () => {
        test("translates default texts when window._ is available", () => {
            window._ = jest.fn(key => {
                if (key === "OK") return "D'accord";
                if (key === "Cancel") return "Annuler";
                if (key === "Close") return "Fermer";
                return key;
            });

            window.MBDialog.prompt({});

            const okBtn = document.querySelector(".confirm-button");
            const cancelBtn = document.querySelector(".cancel-button");
            const closeBtn = document.querySelector(".wftButton.close");

            expect(okBtn.textContent).toBe("D'accord");
            expect(cancelBtn.textContent).toBe("Annuler");
            expect(closeBtn.title).toBe("Fermer");
            expect(closeBtn.getAttribute("aria-label")).toBe("Fermer");
        });
    });

    describe("Dragging functionality", () => {
        test("allows dragging the dialog via the title bar", () => {
            window.MBDialog.alert("Draggable Alert");
            const frame = document.querySelector(".windowFrame");
            const topBar = document.querySelector(".wfTopBar");

            // Mock getBoundingClientRect
            frame.getBoundingClientRect = jest.fn(() => ({
                top: 100,
                left: 100,
                width: 300,
                height: 200
            }));

            // Mouse down on top bar
            topBar.dispatchEvent(
                new MouseEvent("mousedown", { clientX: 150, clientY: 110, bubbles: true })
            );

            // Mouse move on document
            document.dispatchEvent(new MouseEvent("mousemove", { clientX: 200, clientY: 150 }));

            // Dialog should have moved
            expect(frame.style.left).toBe("150px"); // 100 + (200 - 150)
            expect(frame.style.top).toBe("140px"); // 100 + (150 - 110)

            // Mouse up stops dragging
            document.dispatchEvent(new MouseEvent("mouseup"));

            // Subsequent moves shouldn't affect position
            document.dispatchEvent(new MouseEvent("mousemove", { clientX: 500, clientY: 500 }));
            expect(frame.style.left).toBe("150px");
        });

        test("does not initiate drag if mousedown targets a button inside topBar", () => {
            window.MBDialog.alert("Button click in topBar");
            const frame = document.querySelector(".windowFrame");
            const closeBtn = document.querySelector(".wftButton.close");

            frame.getBoundingClientRect = jest.fn(() => ({
                top: 100,
                left: 100,
                width: 300,
                height: 200
            }));

            const initialLeft = frame.style.left;
            const initialTop = frame.style.top;

            closeBtn.dispatchEvent(
                new MouseEvent("mousedown", { clientX: 100, clientY: 100, bubbles: true })
            );

            document.dispatchEvent(new MouseEvent("mousemove", { clientX: 200, clientY: 200 }));

            expect(window.requestAnimationFrame).not.toHaveBeenCalled();
            expect(frame.style.left).toBe(initialLeft);
            expect(frame.style.top).toBe(initialTop);
        });

        test("cancels active animation frame if dragging ends while animation frame is pending", () => {
            let rafCb = null;
            window.requestAnimationFrame = jest.fn(cb => {
                rafCb = cb;
                return 42;
            });

            window.MBDialog.alert("Cancel RAF test");
            const frame = document.querySelector(".windowFrame");
            const topBar = document.querySelector(".wfTopBar");

            frame.getBoundingClientRect = jest.fn(() => ({
                top: 50,
                left: 50,
                width: 200,
                height: 100
            }));

            const initialLeft = frame.style.left;
            const initialTop = frame.style.top;

            topBar.dispatchEvent(
                new MouseEvent("mousedown", { clientX: 60, clientY: 60, bubbles: true })
            );
            document.dispatchEvent(new MouseEvent("mousemove", { clientX: 70, clientY: 70 }));

            // Mouseup while RAF is pending
            document.dispatchEvent(new MouseEvent("mouseup"));
            expect(window.cancelAnimationFrame).toHaveBeenCalledWith(42);

            // If the pending callback still runs after dragging was set to false, position must remain unchanged
            expect(rafCb).toBeInstanceOf(Function);
            rafCb();
            expect(frame.style.left).toBe(initialLeft);
            expect(frame.style.top).toBe(initialTop);
        });

        test("ignores mousemove if dragging is false", () => {
            window.MBDialog.alert("Not dragging test");
            const frame = document.querySelector(".windowFrame");
            const initialLeft = frame.style.left;
            const initialTop = frame.style.top;

            document.dispatchEvent(new MouseEvent("mousemove", { clientX: 300, clientY: 300 }));
            expect(window.requestAnimationFrame).not.toHaveBeenCalled();
            expect(frame.style.left).toBe(initialLeft);
            expect(frame.style.top).toBe(initialTop);
        });

        test("clamps dragging position within window bounds", () => {
            // Queue RAF callbacks so dragRafId is assigned before the callback runs,
            // matching real browser behavior without relying on timers.
            let rafQueue = [];
            window.requestAnimationFrame = jest.fn(cb => {
                rafQueue.push(cb);
                return rafQueue.length;
            });
            const flushRaf = () => {
                const callbacks = rafQueue;
                rafQueue = [];
                callbacks.forEach(cb => cb());
            };

            window.innerWidth = 500;
            window.innerHeight = 400;

            window.MBDialog.alert("Clamp test");
            const frame = document.querySelector(".windowFrame");
            const topBar = document.querySelector(".wfTopBar");

            Object.defineProperty(frame, "offsetWidth", { value: 200, configurable: true });
            Object.defineProperty(frame, "offsetHeight", { value: 100, configurable: true });

            frame.getBoundingClientRect = jest.fn(() => ({
                top: 100,
                left: 100,
                width: 200,
                height: 100
            }));

            topBar.dispatchEvent(
                new MouseEvent("mousedown", { clientX: 100, clientY: 100, bubbles: true })
            );

            // Drag far into negative space
            document.dispatchEvent(new MouseEvent("mousemove", { clientX: -100, clientY: -100 }));
            flushRaf();
            expect(frame.style.left).toBe("8px"); // clamp min 8
            expect(frame.style.top).toBe("64px"); // clamp min 64

            // Drag far beyond window bounds
            document.dispatchEvent(new MouseEvent("mousemove", { clientX: 1000, clientY: 1000 }));
            flushRaf();
            // maxLeft = 500 - 200 = 300, maxTop = 400 - 100 = 300
            expect(frame.style.left).toBe("300px");
            expect(frame.style.top).toBe("300px");
        });
    });

    describe("Responsive positioning", () => {
        test("centers the dialog within the canvas below the toolbar", () => {
            const originalWidth = window.innerWidth;
            const originalHeight = window.innerHeight;
            document.documentElement.style.setProperty("--toolbar-total-height", "100px");
            Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
            Object.defineProperty(window, "innerHeight", { configurable: true, value: 844 });
            const rectSpy = jest
                .spyOn(HTMLElement.prototype, "getBoundingClientRect")
                .mockReturnValue({ top: 0, left: 0, width: 340, height: 200 });

            try {
                window.MBDialog.alert("Centered Alert");
                const frame = document.querySelector(".windowFrame");

                expect(frame.style.left).toBe("25px");
                expect(frame.style.top).toBe("372px");
            } finally {
                rectSpy.mockRestore();
                document.documentElement.style.removeProperty("--toolbar-total-height");
                Object.defineProperty(window, "innerWidth", {
                    configurable: true,
                    value: originalWidth
                });
                Object.defineProperty(window, "innerHeight", {
                    configurable: true,
                    value: originalHeight
                });
            }
        });

        test("windows.css keeps system dialogs compact and excludes overlays from full-screen mobile widget rules", () => {
            const fs = require("fs");
            const path = require("path");
            const windowsCss = fs.readFileSync(
                path.join(__dirname, "..", "..", "..", "dist", "css", "windows.css"),
                "utf8"
            );
            const playOnlyCss = fs.readFileSync(
                path.join(__dirname, "..", "..", "..", "css", "play-only-mode.css"),
                "utf8"
            );

            const fullScreenRule =
                /#floatingWindows > \.windowFrame:not\(\.windowOverlay\):where\(:not\(\.mb-system-dialog\)\) \{\s*border-radius: 0;\s*border: none;\s*width: 100vw;\s*height: 100vh;/g;
            expect(windowsCss.match(fullScreenRule) || []).toHaveLength(3);
            for (const breakpoint of ["600px", "450px", "320px"]) {
                const mediaStart = windowsCss.indexOf(`@media (max-width: ${breakpoint})`);
                expect(mediaStart).toBeGreaterThan(-1);
                const nextMedia = windowsCss.indexOf("@media ", mediaStart + 1);
                const mediaBlock = windowsCss.slice(
                    mediaStart,
                    nextMedia === -1 ? undefined : nextMedia
                );
                expect(mediaBlock).toMatch(
                    /#floatingWindows > \.windowFrame:not\(\.windowOverlay\):where\(:not\(\.mb-system-dialog\)\) \{\s*border-radius: 0;\s*border: none;\s*width: 100vw;\s*height: 100vh;/
                );
            }
            // No full-screen widget rule may match system dialogs.
            expect(windowsCss).not.toMatch(
                /#floatingWindows > \.windowFrame:not\(\.windowOverlay\) \{/
            );
            expect(windowsCss).not.toMatch(
                /#floatingWindows > \.windowFrame:not\(\.mb-system-dialog\)/
            );
            expect(windowsCss).toMatch(
                /#floatingWindows > \.windowFrame\.mb-system-dialog\s*\{[^}]*width:\s*min\(340px,\s*calc\(100vw - 24px\)\)/
            );
            expect(windowsCss).toMatch(
                /#floatingWindows > \.windowFrame\.mb-system-dialog\s*\{[^}]*max-height:\s*calc\(100vh - var\(--toolbar-total-height, 64px\) - 24px\)/
            );
            // The height cap and body scrolling must also apply on wide, short
            // landscape viewports, outside the narrow-width media query.
            const baseCss = windowsCss.slice(0, windowsCss.indexOf("@media (max-width: 600px)"));
            expect(baseCss).toMatch(
                /#floatingWindows > \.windowFrame\.mb-system-dialog\s*\{[^}]*max-height:\s*calc\(100vh - var\(--toolbar-total-height, 64px\) - 24px\)/
            );
            expect(baseCss).toMatch(
                /#floatingWindows > \.windowFrame\.mb-system-dialog > \.wfWinBody\s*\{[^}]*overflow-y:\s*auto/
            );
            expect(playOnlyCss).toMatch(
                /\.play-only #floatingWindows > \.windowFrame:not\(\.windowOverlay\):where\(:not\(\.mb-system-dialog\)\) \{\s*top: 0 !important;/
            );
            expect(playOnlyCss).toMatch(
                /\.play-only #floatingWindows > \.windowOverlay \{\s*pointer-events: none !important;\s*\}/
            );
            expect(playOnlyCss).toMatch(
                /\.play-only\s+#floatingWindows\s+>\s+\.windowFrame:not\(\.windowOverlay\):where\(:not\(\.mb-system-dialog\)\)\s+>\s+\.wfTopBar\s*\{\s*position: sticky !important;/
            );
            // Every play-only sizing rule on a widget frame must exclude system
            // dialogs (and overlays), so alerts and prompts stay compact.
            const frameRules =
                playOnlyCss.match(
                    /\.play-only\s+#floatingWindows\s+>\s+\.windowFrame[^{]*\{[^}]*\}/g
                ) || [];
            const sizingRules = frameRules.filter(rule =>
                /\b(top|left|width|max-width|height|max-height):[^;]*!important/.test(rule)
            );
            expect(sizingRules.length).toBeGreaterThan(0);
            for (const rule of sizingRules) {
                const selector = rule.slice(0, rule.indexOf("{")).trim();
                expect(selector).toContain(":not(.windowOverlay)");
                // Use :where() so the dialog exclusion adds no specificity; a
                // plain :not(.mb-system-dialog) would tie with the themes.css
                // rule that keeps a rolled-up shortcuts frame short.
                expect(selector).toContain(":where(:not(.mb-system-dialog))");
            }
        });
    });

    describe("Accessibility and Keyboard Navigation", () => {
        test("sets W3C ARIA semantics, aria-modal, and labelledby/describedby IDs for alert and prompt", () => {
            window.MBDialog.alert("Alert Message", "Alert Title");
            const alertFrame = document.querySelector(".windowFrame");
            const alertTitle = document.querySelector(".wftTitle");
            const alertMessage = alertFrame.querySelector(".wfbWidget > div");

            expect(alertFrame.getAttribute("role")).toBe("alertdialog");
            expect(alertFrame.getAttribute("aria-modal")).toBe("true");
            expect(alertFrame.getAttribute("aria-labelledby")).toBe(alertTitle.id);
            expect(alertFrame.getAttribute("aria-describedby")).toBe(alertMessage.id);
            expect(alertTitle.id).toMatch(/^mb-dialog-\d+-\d+-title$/);
            expect(alertMessage.id).toMatch(/^mb-dialog-\d+-\d+-message$/);

            // Opening prompt replaces alert
            window.MBDialog.prompt({ title: "Prompt Title", message: "Prompt Message" });
            const promptFrame = document.querySelector(".windowFrame");
            const promptTitle = document.querySelector(".wftTitle");
            const promptMessage = promptFrame.querySelector(".wfbWidget > div");

            expect(promptFrame.getAttribute("role")).toBe("dialog");
            expect(promptFrame.getAttribute("aria-modal")).toBe("true");
            expect(promptFrame.getAttribute("aria-labelledby")).toBe(promptTitle.id);
            expect(promptFrame.getAttribute("aria-describedby")).toBe(promptMessage.id);
        });

        test("moves initial focus to okButton on alert and restores focus on close", () => {
            const triggerButton = document.createElement("button");
            triggerButton.id = "triggerBtn";
            document.body.appendChild(triggerButton);
            triggerButton.focus();
            expect(document.activeElement).toBe(triggerButton);

            window.MBDialog.alert("Focus Alert");
            const okButton = document.querySelector(".confirm-button");
            expect(document.activeElement).toBe(okButton);

            okButton.click();
            expect(document.querySelector(".windowFrame")).toBeNull();
            expect(document.activeElement).toBe(triggerButton);
        });

        test("makes top-bar close button keyboard-accessible with role, tabindex, and Enter/Space activation", () => {
            const onCloseMock = jest.fn();
            window.MBDialog.alert("Accessible Close", "Title", { onClose: onCloseMock });

            const closeBtn = document.querySelector(".wftButton.close");
            expect(closeBtn.getAttribute("role")).toBe("button");
            expect(closeBtn.getAttribute("tabindex")).toBe("0");

            // Enter key activation
            const enterEvent = new KeyboardEvent("keydown", { key: "Enter", bubbles: true });
            closeBtn.dispatchEvent(enterEvent);

            expect(document.querySelector(".windowFrame")).toBeNull();
            expect(onCloseMock).toHaveBeenCalledTimes(1);

            // Re-open and test Space key activation
            window.MBDialog.alert("Space Close");
            const closeBtn2 = document.querySelector(".wftButton.close");
            const spaceEvent = new KeyboardEvent("keydown", { key: " ", bubbles: true });
            closeBtn2.dispatchEvent(spaceEvent);

            expect(document.querySelector(".windowFrame")).toBeNull();
        });

        test("intercepts Escape and stops immediate propagation so document capture handlers are not triggered", () => {
            const parentCaptureHandler = jest.fn();
            document.addEventListener("keydown", parentCaptureHandler, true);

            try {
                window.MBDialog.alert("Escape Intercept");
                expect(document.querySelector(".windowFrame")).toBeTruthy();

                const escapeEvent = new KeyboardEvent("keydown", {
                    key: "Escape",
                    bubbles: true,
                    cancelable: true
                });
                const stopImmediateSpy = jest.spyOn(escapeEvent, "stopImmediatePropagation");

                window.dispatchEvent(escapeEvent);

                expect(stopImmediateSpy).toHaveBeenCalled();
                expect(document.querySelector(".windowFrame")).toBeNull();
                expect(parentCaptureHandler).not.toHaveBeenCalled();
            } finally {
                document.removeEventListener("keydown", parentCaptureHandler, true);
            }
        });

        test("traps focus cyclically inside alert dialog on Tab and Shift+Tab", () => {
            window.MBDialog.alert("Tab Trap Alert");
            const closeBtn = document.querySelector(".wftButton.close");
            const okButton = document.querySelector(".confirm-button");

            // Initial focus is on okButton (the last focusable element in alert)
            expect(document.activeElement).toBe(okButton);

            // Tab forward from last element wraps to first element (closeBtn)
            const forwardTab = new KeyboardEvent("keydown", {
                key: "Tab",
                bubbles: true,
                cancelable: true
            });
            document.dispatchEvent(forwardTab);
            expect(document.activeElement).toBe(closeBtn);

            // Shift+Tab backward from first element wraps to last element (okButton)
            const backwardTab = new KeyboardEvent("keydown", {
                key: "Tab",
                shiftKey: true,
                bubbles: true,
                cancelable: true
            });
            document.dispatchEvent(backwardTab);
            expect(document.activeElement).toBe(okButton);
        });

        test("traps focus cyclically inside prompt dialog across input, buttons, and close button", () => {
            window.MBDialog.prompt({ title: "Prompt Trap", message: "Enter value" });
            const closeBtn = document.querySelector(".wftButton.close");
            const input = document.querySelector("input[type='text']");
            const cancelBtn = document.querySelector(".cancel-button");
            const confirmBtn = document.querySelector(".confirm-button");

            // Focus on confirmBtn (last element)
            confirmBtn.focus();
            expect(document.activeElement).toBe(confirmBtn);

            // Tab from last element wraps to closeBtn (first element)
            const tabEvent = new KeyboardEvent("keydown", {
                key: "Tab",
                bubbles: true,
                cancelable: true
            });
            document.dispatchEvent(tabEvent);
            expect(document.activeElement).toBe(closeBtn);

            // Shift+Tab from closeBtn wraps to confirmBtn (last element)
            const shiftTabEvent = new KeyboardEvent("keydown", {
                key: "Tab",
                shiftKey: true,
                bubbles: true,
                cancelable: true
            });
            document.dispatchEvent(shiftTabEvent);
            expect(document.activeElement).toBe(confirmBtn);
        });
    });
});
