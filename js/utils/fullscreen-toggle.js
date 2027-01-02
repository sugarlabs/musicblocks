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

// Called from the inline onclick="setIcon()" on the fullscreen toolbar
// button (index.html). Assigned to window explicitly (rather than relying on
// top-level function declarations becoming window properties) so it stays
// reachable the same way in both a classic <script> and under CommonJS tests.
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

document.addEventListener("fullscreenchange", handleFullscreenChange);
document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
document.addEventListener("mozfullscreenchange", handleFullscreenChange);
document.addEventListener("MSFullscreenChange", handleFullscreenChange);

if (typeof module !== "undefined" && module.exports) {
    module.exports = { openFullscreen, closeFullscreen, setIcon, handleFullscreenChange };
}
