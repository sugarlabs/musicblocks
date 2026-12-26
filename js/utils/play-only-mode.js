// Copyright (c) 2026 Sugar Labs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global _ */
/* exported isPlayOnlyScreenSize */

// Shared across the DOMContentLoaded listener below and the Jest tests;
// kept as a plain function (not inlined) so it is independently testable.
function isPlayOnlyScreenSize(width, height) {
    return width < 768 || height < 600;
}

document.addEventListener("DOMContentLoaded", function () {
    var RESIZE_DEBOUNCE_MS = 150;
    var resizeTimeout = null;
    let persistentNotification = null;
    let compactEdit = false;
    const modeToggle = document.getElementById("compactModeToggle");

    function showPersistentNotification() {
        if (!persistentNotification) {
            persistentNotification = document.createElement("div");
            persistentNotification.id = "persistentNotification";
            persistentNotification.textContent =
                typeof _ === "function"
                    ? _(
                          "Play only mode enabled. For full Music Blocks experience, use a larger display."
                      )
                    : "Play only mode enabled. For full Music Blocks experience, use a larger display.";
            document.body.appendChild(persistentNotification);
        }
    }

    function removePersistentNotification() {
        if (persistentNotification) {
            persistentNotification.remove();
            persistentNotification = null;
        }
    }

    function hideElementById(elementId) {
        const elem = document.getElementById(elementId);
        if (elem) {
            elem.style.display = "none";
        }
    }

    function showElementById(elementId) {
        const elem = document.getElementById(elementId);
        if (elem) {
            elem.style.display = "";
        }
    }

    function togglePlayOnlyMode() {
        const isSmallScreen = isPlayOnlyScreenSize(window.innerWidth, window.innerHeight);
        const body = document.body;
        if (!isSmallScreen) {
            compactEdit = false;
        }
        body.classList.toggle("compact-screen", isSmallScreen);
        body.classList.toggle("compact-edit", isSmallScreen && compactEdit);
        if (modeToggle) {
            const label = compactEdit ? "Play" : "edit";
            modeToggle.setAttribute("data-i18n", label);
            modeToggle.textContent = typeof _ === "function" ? _(label) : label;
        }

        if (isSmallScreen && !compactEdit) {
            // Enable play-only mode
            if (!body.classList.contains("play-only") && document.getElementById("palette")) {
                window.ActivityContext?.getActivity()?.palettes?.resetKeyboardNavigation({
                    closeMenus: true,
                    blur: true
                });
            }
            body.classList.add("play-only");
            showPersistentNotification();

            // Hide certain elements
            hideElementById("showHideBlocksButton");
            hideElementById("expandCollapseBlocksButton");
            hideElementById("decreaseBlockSizeButton");
            hideElementById("increaseBlockSizeButton");
            hideElementById("grid");
            hideElementById("palette");
            hideElementById("contextWheelDiv");
        } else {
            // Disable play-only mode
            body.classList.remove("play-only");
            removePersistentNotification();

            showElementById("showHideBlocksButton");
            showElementById("expandCollapseBlocksButton");
            showElementById("decreaseBlockSizeButton");
            showElementById("increaseBlockSizeButton");
            showElementById("grid");
            showElementById("palette");
        }
    }

    togglePlayOnlyMode();

    modeToggle?.addEventListener("click", function (event) {
        event.stopPropagation();
        compactEdit = !compactEdit;
        togglePlayOnlyMode();
    });

    modeToggle?.addEventListener("keydown", function (event) {
        if (event.key === " " || event.key === "Enter") {
            event.stopPropagation();
        }
        if (event.key === " ") {
            event.preventDefault();
        }
    });

    modeToggle?.addEventListener("keyup", function (event) {
        if (event.key === " ") {
            event.preventDefault();
            event.stopPropagation();
            modeToggle.click();
        }
    });

    window.addEventListener("resize", function () {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(togglePlayOnlyMode, RESIZE_DEBOUNCE_MS);
    });
});

if (typeof module !== "undefined" && module.exports) {
    module.exports = { isPlayOnlyScreenSize };
}
