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
/* exported isPlayOnlyScreenSize, getDrawingScale */

// Shared across the DOMContentLoaded listener below and the Jest tests;
// kept as a plain function (not inlined) so it is independently testable.
function isPlayOnlyScreenSize(width, height) {
    return width < 768 || height < 600;
}

// Projects are drawn for a screen of at least 1200x900. In play-only mode the
// drawing is shrunk so that this area fits; on larger screens it keeps its size.
function getDrawingScale(width, height) {
    return isPlayOnlyScreenSize(width, height) ? Math.min(width / 1200, height / 900) : 1;
}

document.addEventListener("DOMContentLoaded", function () {
    var RESIZE_DEBOUNCE_MS = 150;
    var resizeTimeout = null;
    let persistentNotification = null;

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

        if (isSmallScreen) {
            // Enable play-only mode
            body.classList.add("play-only");
            showPersistentNotification();

            // Hide certain elements
            hideElementById("Show/hide blocks");
            hideElementById("Expand/collapse blocks");
            hideElementById("Decrease block size");
            hideElementById("Increase block size");
            hideElementById("grid");
            hideElementById("palette");
        } else {
            // Disable play-only mode
            body.classList.remove("play-only");
            removePersistentNotification();

            showElementById("Show/hide blocks");
            showElementById("Expand/collapse blocks");
            showElementById("Decrease block size");
            showElementById("Increase block size");
            showElementById("grid");
            showElementById("palette");
        }
    }

    togglePlayOnlyMode();

    window.addEventListener("resize", function () {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(togglePlayOnlyMode, RESIZE_DEBOUNCE_MS);
    });
});

if (typeof module !== "undefined" && module.exports) {
    module.exports = { isPlayOnlyScreenSize, getDrawingScale };
}
