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

(function () {
    function setAppHeight() {
        const vh = window.innerHeight * 0.01;
        document.documentElement.style.setProperty("--vh", `${vh}px`);
    }

    window.addEventListener("resize", setAppHeight);
    document.addEventListener("fullscreenchange", setAppHeight);
    setAppHeight();
})();

(function () {
    function resizeCanvasesToScreen() {
        const canvases = document.querySelectorAll("canvas");

        canvases.forEach(c => {
            c.style.width = "100%";
            c.style.height = "100%";
        });
    }
    window.addEventListener("resize", resizeCanvasesToScreen);
    document.addEventListener("fullscreenchange", resizeCanvasesToScreen);

    setTimeout(resizeCanvasesToScreen, 150);
})();
