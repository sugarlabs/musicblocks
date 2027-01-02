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

/* exported openFullscreen, closeFullscreen, setIcon, handleFullscreenChange */

var elem = document.documentElement;

function openFullscreen() {
    if (elem.requestFullscreen) {
        elem.requestFullscreen();
    } else if (elem.webkitRequestFullscreen) {
        elem.webkitRequestFullscreen();
    } else if (elem.msRequestFullscreen) {
        elem.msRequestFullscreen();
    } else if (elem.mozRequestFullscreen) {
        elem.mozRequestFullscreen();
    }
}

function closeFullscreen() {
    if (document.exitFullscreen) {
        document.exitFullscreen();
    } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
    } else if (document.msExitFullscreen) {
        document.msExitFullscreen();
    } else if (document.mozExitFullscreen) {
        document.mozExitFullscreen();
    }
}

// Bound to #FullScreen click events below (and Enter/Space keydown for
// non-button role="button" markup) without an inline onclick attribute, and
// also exposed on window for compatibility with existing callers/tests.
window.setIcon = setIcon;
function setIcon() {
    var iconCode = document.querySelector("#FullScrIcon");
    // Determine fullscreen state using the browser fullscreen API
    // instead of relying on a manual counter. This keeps the icon
    // in sync when fullscreen is exited via ESC or browser controls.
    var isFullscreen =
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement;

    if (!isFullscreen) {
        openFullscreen();
        iconCode.textContent = ""; // fullscreen_exit icon
    } else {
        closeFullscreen();
        iconCode.textContent = ""; // fullscreen icon
    }
}

function handleFullscreenChange() {
    var iconCode = document.querySelector("#FullScrIcon");
    var fullScreenBtn = document.querySelector("#FullScreen");
    var isFullscreen =
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement;

    iconCode.textContent = isFullscreen ? "" : "";

    if (fullScreenBtn && typeof _ === "function") {
        var tooltipText = isFullscreen ? _("Exit Fullscreen") : _("Enter Fullscreen");
        fullScreenBtn.setAttribute("data-tooltip", tooltipText);
        if (window.jQuery) {
            window.jQuery(fullScreenBtn).tooltip({
                html: true,
                delay: 100
            });
        }
    }
}

var fullScreenButton = document.querySelector("#FullScreen");
if (fullScreenButton) {
    fullScreenButton.addEventListener("click", setIcon);
    // In index.html #FullScreen is an <a role="button" tabindex="0"> without href,
    // which does not synthesize click events for Enter/Space like a native <button>.
    if (fullScreenButton.tagName !== "BUTTON") {
        fullScreenButton.addEventListener("keydown", function (event) {
            if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                // Prevent duplicate activation from toolbar-ui's makeKeyboardAccessible
                // handler and keep repeated keys from bubbling to the parent handler.
                event.stopImmediatePropagation();
                if (!event.repeat) {
                    setIcon();
                }
            }
        });
    }
}

document.addEventListener("fullscreenchange", handleFullscreenChange);
document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
document.addEventListener("mozfullscreenchange", handleFullscreenChange);
document.addEventListener("MSFullscreenChange", handleFullscreenChange);

if (typeof module !== "undefined" && module.exports) {
    module.exports = { openFullscreen, closeFullscreen, setIcon, handleFullscreenChange };
}
