// Copyright (c) 2026 Harihara Vardhan
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global clampNumber */

/**
 * mb-dialog.js
 *
 * Lightweight, dependency-free dialog helper for Music Blocks.
 *
 * Goals:
 * - Provide non-blocking alert/prompt dialogs without browser `alert()`/`prompt()`.
 * - Use a modal overlay that blocks background interaction (prompt-like behavior).
 * - Allow dragging via the title bar for better usability.
 * - Reuse existing widget window styles for visual consistency.
 * - Respect light/dark themes via CSS variables.
 * - Be safe to call early (before Activity or i18n are fully initialized).
 *
 * Public API:
 * - window.MBDialog.alert(message, title?, options?)
 *   Shows a modal dialog with an OK button.
 *
 * - window.MBDialog.prompt(options)
 *   Returns a Promise resolving to the input string, or null if canceled.
 *   Options: { title, message, defaultValue, okText, cancelText }
 */

(function () {
    "use strict";

    const DIALOG_CLASS = "mb-system-dialog";
    const DEFAULT_TITLE = "Music Blocks";

    const t = text => (typeof window._ === "function" ? window._(text) : text);

    const getPreferredTheme = () => {
        try {
            const stored = localStorage.getItem("themePreference");
            if (stored) return stored;
        } catch (e) {
            // Ignore storage errors
        }
        if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
            return "dark";
        }
        return "light";
    };

    const ensureThemeClass = () => {
        if (!document.body) return;
        if (document.body.classList.contains("dark") || document.body.classList.contains("light")) {
            return;
        }
        const theme = getPreferredTheme();
        document.body.classList.add(theme);
    };

    let activeCleanup = null;

    const removeExistingDialogs = () => {
        document.querySelectorAll(`.${DIALOG_CLASS}`).forEach(el => el.remove());
    };

    const centerDialog = frame => {
        const rect = frame.getBoundingClientRect();
        const left = Math.max(
            8,
            Math.min((window.innerWidth - rect.width) / 2, window.innerWidth - rect.width - 8)
        );
        const top = Math.max(
            8,
            Math.min(
                Math.max((window.innerHeight - rect.height) / 2, 72),
                window.innerHeight - rect.height - 8
            )
        );
        frame.style.left = `${left}px`;
        frame.style.top = `${top}px`;
    };

    const createDialog = options => {
        ensureThemeClass();
        if (typeof activeCleanup === "function") {
            activeCleanup();
            // A close callback may have opened a newer dialog.
            if (activeCleanup) return null;
        }
        removeExistingDialogs();

        const previouslyFocused =
            document.activeElement && typeof document.activeElement.focus === "function"
                ? document.activeElement
                : null;

        const container = document.getElementById("floatingWindows") || document.body;
        const previousZIndex = container.style.getPropertyValue("z-index");
        const previousZPriority = container.style.getPropertyPriority("z-index");
        // On mobile, floatingWindows is a stacking context below the toolbar.
        // Raise the modal's context, not just the frame inside it.
        if (container !== document.body)
            container.style.setProperty("z-index", "10006", "important");

        const overlay = document.createElement("div");
        overlay.className = `mb-dialog-overlay ${DIALOG_CLASS}`;
        overlay.setAttribute("aria-hidden", "true");
        overlay.style.position = "fixed";
        overlay.style.left = "0";
        overlay.style.top = "0";
        overlay.style.width = "100vw";
        overlay.style.height = "100vh";
        overlay.style.backgroundColor = "var(--color-overlay-backdrop)";
        overlay.style.zIndex = "10000";

        const dialogId = `mb-dialog-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const titleId = `${dialogId}-title`;
        const messageId = `${dialogId}-message`;

        const frame = document.createElement("div");
        frame.className = `windowFrame ${DIALOG_CLASS}`;
        const isAlert = !options.showCancel && !options.input;
        frame.setAttribute("role", options.role || (isAlert ? "alertdialog" : "dialog"));
        frame.setAttribute("aria-modal", "true");
        frame.setAttribute("aria-label", options.title || DEFAULT_TITLE);
        frame.setAttribute("aria-labelledby", titleId);
        frame.setAttribute("aria-describedby", messageId);
        frame.style.position = "fixed";
        frame.style.width = "min(640px, calc(100vw - 16px))";
        frame.style.maxWidth = "calc(100vw - 16px)";
        frame.style.maxHeight = "calc(100vh - 16px)";
        frame.style.display = "flex";
        frame.style.flexDirection = "column";
        frame.style.zIndex = "10001";
        frame.style.backgroundColor = "var(--color-widget-frame-bg)";
        frame.style.borderColor = "var(--color-widget-frame-border)";

        const topBar = document.createElement("div");
        topBar.className = "wfTopBar";

        const closeButton = document.createElement("div");
        closeButton.className = "wftButton close";
        closeButton.title = t("Close");
        closeButton.setAttribute("aria-label", t("Close"));
        closeButton.setAttribute("role", "button");
        closeButton.setAttribute("tabindex", "0");
        closeButton.addEventListener("keydown", event => {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                closeButton.click();
            }
        });

        const titleEl = document.createElement("div");
        titleEl.id = titleId;
        titleEl.className = "wftTitle";
        titleEl.textContent = options.title || DEFAULT_TITLE;

        const spacer = document.createElement("div");
        spacer.style.width = "21px";

        topBar.appendChild(closeButton);
        topBar.appendChild(titleEl);
        topBar.appendChild(spacer);

        const body = document.createElement("div");
        body.className = "wfWinBody";
        body.style.minHeight = "0";
        body.style.overflowY = "auto";

        const widget = document.createElement("div");
        widget.className = "wfbWidget";
        widget.style.padding = "16px";
        widget.style.display = "flex";
        widget.style.flexDirection = "column";
        widget.style.gap = "16px";
        widget.style.minWidth = "0";
        widget.style.flexShrink = "0";
        widget.style.maxWidth = "100%";
        widget.style.overflow = "visible";
        widget.style.backgroundColor = "var(--color-panel-bg)";
        widget.style.color = "var(--color-text-primary)";

        const message = document.createElement("div");
        message.id = messageId;
        message.textContent = options.message || "";
        message.style.whiteSpace = "pre-wrap";

        const actions = document.createElement("div");
        actions.style.display = "flex";
        actions.style.justifyContent = "center";
        actions.style.gap = "8px";

        const okButton = document.createElement("button");
        okButton.className = "confirm-button";
        okButton.type = "button";
        okButton.textContent = options.okText || t("OK");

        const cancelButton = document.createElement("button");
        cancelButton.className = "cancel-button";
        cancelButton.type = "button";
        cancelButton.textContent = options.cancelText || t("Cancel");

        if (options.showCancel) {
            actions.appendChild(cancelButton);
        }
        actions.appendChild(okButton);

        widget.appendChild(message);
        if (options.input) {
            widget.appendChild(options.input);
        }
        widget.appendChild(actions);
        body.appendChild(widget);

        frame.appendChild(topBar);
        frame.appendChild(body);
        container.appendChild(overlay);
        container.appendChild(frame);

        let cleaned = false;
        const cleanup = () => {
            if (cleaned) return;
            cleaned = true;
            if (activeCleanup === cleanup) activeCleanup = null;
            window.removeEventListener("resize", onResize);
            if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
                window.removeEventListener("keydown", onKeyDown, true);
            }
            document.removeEventListener("keydown", onKeyDown, true);
            document.removeEventListener("mousemove", onMouseMove, true);
            document.removeEventListener("mouseup", onMouseUp, true);
            frame.remove();
            overlay.remove();
            if (container !== document.body) {
                if (previousZIndex) {
                    container.style.setProperty("z-index", previousZIndex, previousZPriority);
                } else {
                    container.style.removeProperty("z-index");
                }
            }
            if (typeof options.onClose === "function") {
                options.onClose();
            }
            if (
                !activeCleanup &&
                previouslyFocused &&
                typeof previouslyFocused.focus === "function" &&
                document.contains(previouslyFocused)
            ) {
                previouslyFocused.focus();
            }
        };

        const getFocusableElements = () => {
            const focusableSelectors = [
                "button:not([disabled])",
                "input:not([disabled])",
                "select:not([disabled])",
                "textarea:not([disabled])",
                "[tabindex]:not([tabindex='-1'])",
                "[role='button']:not([tabindex='-1'])"
            ];
            return Array.from(frame.querySelectorAll(focusableSelectors.join(",")));
        };

        const onResize = () => centerDialog(frame);
        const onKeyDown = event => {
            if (event.key === "Escape") {
                event.preventDefault();
                if (typeof event.stopImmediatePropagation === "function") {
                    event.stopImmediatePropagation();
                } else if (typeof event.stopPropagation === "function") {
                    event.stopPropagation();
                }
                if (typeof options.onCancel === "function") {
                    options.onCancel();
                }
                cleanup();
                return;
            }

            if (event.key === "Tab") {
                const focusables = getFocusableElements();
                if (focusables.length === 0) return;

                const currentIndex = focusables.indexOf(document.activeElement);
                if (event.shiftKey) {
                    if (currentIndex <= 0) {
                        event.preventDefault();
                        focusables[focusables.length - 1].focus();
                    }
                } else {
                    if (currentIndex === -1 || currentIndex >= focusables.length - 1) {
                        event.preventDefault();
                        focusables[0].focus();
                    }
                }
            }
        };

        let dragging = false;
        let dragDx = 0;
        let dragDy = 0;
        let dragRafId = null;
        let latestClientX = 0;
        let latestClientY = 0;

        const onMouseMove = event => {
            if (!dragging) return;

            latestClientX = event.clientX;
            latestClientY = event.clientY;

            if (dragRafId) return;

            dragRafId = requestAnimationFrame(() => {
                if (!dragging) {
                    dragRafId = null;
                    return;
                }

                const clientX = latestClientX;
                const clientY = latestClientY;

                const x = clientX - dragDx;
                const y = clientY - dragDy;
                const maxLeft = Math.max(window.innerWidth - frame.offsetWidth, 8);
                const maxTop = Math.max(window.innerHeight - frame.offsetHeight, 8);
                frame.style.left = `${clampNumber(x, 8, maxLeft)}px`;
                frame.style.top = `${clampNumber(y, Math.min(64, maxTop), maxTop)}px`;
                dragRafId = null;
            });
        };

        const onMouseUp = () => {
            dragging = false;
            if (dragRafId) {
                cancelAnimationFrame(dragRafId);
                dragRafId = null;
            }
        };

        topBar.addEventListener("mousedown", event => {
            if (event.target && event.target.closest && event.target.closest(".wftButton")) {
                return;
            }
            dragging = true;
            const rect = frame.getBoundingClientRect();
            dragDx = event.clientX - rect.left;
            dragDy = event.clientY - rect.top;
            event.preventDefault();
        });

        closeButton.onclick = () => {
            if (typeof options.onCancel === "function") {
                options.onCancel();
            }
            cleanup();
        };
        cancelButton.onclick = () => {
            if (typeof options.onCancel === "function") {
                options.onCancel();
            }
            cleanup();
        };
        okButton.onclick = () => {
            if (typeof options.onConfirm === "function") {
                options.onConfirm();
            }
            cleanup();
        };

        overlay.addEventListener(
            "wheel",
            event => {
                event.preventDefault();
            },
            { passive: false }
        );

        document.addEventListener("mousemove", onMouseMove, true);
        document.addEventListener("mouseup", onMouseUp, true);
        window.addEventListener("resize", onResize);
        if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
            window.addEventListener("keydown", onKeyDown, true);
        }
        document.addEventListener("keydown", onKeyDown, true);

        centerDialog(frame);
        frame.tabIndex = -1;
        if (options.input) {
            // Handled by caller (prompt): input.focus(); input.select();
        } else if (okButton && typeof okButton.focus === "function") {
            okButton.focus();
        } else {
            frame.focus();
        }

        activeCleanup = cleanup;
        return { okButton, cancelButton, cleanup };
    };

    window.MBDialog = {
        alert(message, title, options = {}) {
            createDialog({
                message,
                title: title || DEFAULT_TITLE,
                okText: options.okText,
                onClose: options.onClose
            });
        },
        prompt(options = {}) {
            const title = options.title || DEFAULT_TITLE;
            const message = options.message || "";
            const defaultValue = options.defaultValue || "";
            return new Promise(resolve => {
                let resolved = false;
                const input = document.createElement("input");
                input.type = "text";
                input.value = defaultValue;
                input.style.width = "100%";
                input.style.padding = "8px";
                input.style.borderRadius = "4px";
                input.style.border = "1px solid var(--color-border-primary)";
                input.style.backgroundColor = "var(--color-bg-primary)";
                input.style.color = "var(--color-text-primary)";
                input.style.boxSizing = "border-box";

                const finish = value => {
                    if (resolved) return;
                    resolved = true;
                    resolve(value);
                };

                const dialog = createDialog({
                    title,
                    message,
                    input,
                    okText: options.okText || t("OK"),
                    cancelText: options.cancelText || t("Cancel"),
                    showCancel: true,
                    onConfirm: () => finish(input.value),
                    onCancel: () => finish(null)
                });

                if (!dialog) {
                    finish(null);
                    return;
                }
                input.addEventListener("keydown", event => {
                    event.stopPropagation();
                    if (event.key === "Enter") {
                        event.preventDefault();
                        if (dialog && dialog.okButton) {
                            dialog.okButton.click();
                        } else {
                            finish(input.value);
                        }
                    }
                });
                input.addEventListener("keyup", event => event.stopPropagation());
                input.addEventListener("keypress", event => event.stopPropagation());
                input.focus();
                input.select();
            });
        }
    };
})();
