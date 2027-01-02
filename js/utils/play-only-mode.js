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
/* exported isPlayOnlyScreenSize, getDrawingArea */

// Shared across the DOMContentLoaded listener below and the Jest tests;
// kept as a plain function (not inlined) so it is independently testable.
function isPlayOnlyScreenSize(width, height) {
    return width < 768 || height < 600;
}

// Projects are drawn for a screen of at least 1200x900. In play-only mode the
// drawing is shrunk so that this area fits below the toolbar. It also stays above
// the floating buttons, unless it would have to shrink more for that.
// On larger screens the drawing keeps its size and has the whole screen.
function getDrawingArea(width, height) {
    if (!isPlayOnlyScreenSize(width, height)) {
        return { scale: 1, top: 0, bottom: 0 };
    }

    // Heights in CSS pixels, see play-only-mode.css. The floating buttons are
    // a row, counted here with the space below it.
    const toolbar = 64;
    const floatingButtons = 72;

    const available = Math.max(1, height - toolbar);
    const scale = Math.min(width / 1200, available / 900);
    const bottom = Math.min(floatingButtons, available - 900 * scale);
    return { scale, top: toolbar, bottom };
}

document.addEventListener("DOMContentLoaded", function () {
    var RESIZE_DEBOUNCE_MS = 150;
    var resizeTimeout = null;
    let persistentNotification = null;
    let hasPlayed = false;

    function showPersistentNotification() {
        // The notification covers the bottom of the drawing, so it goes away with Play.
        if (!persistentNotification && !hasPlayed) {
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

    const playButton = document.getElementById("play");
    if (playButton) {
        playButton.addEventListener("click", function () {
            hasPlayed = true;
            removePersistentNotification();
        });
    }

    window.addEventListener("resize", function () {
        clearTimeout(resizeTimeout);
        resizeTimeout = setTimeout(togglePlayOnlyMode, RESIZE_DEBOUNCE_MS);
    });
});

if (typeof module !== "undefined" && module.exports) {
    module.exports = { isPlayOnlyScreenSize, getDrawingArea };
}
