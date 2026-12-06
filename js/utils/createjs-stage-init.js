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

/* global createjs */

// createjs (EaselJS) is loaded via RequireJS asynchronously (see js/loader.js),
// so it is not guaranteed to be defined yet by DOMContentLoaded. Retry on a
// short timer until it is, then create the stage once.
let canvas, stage;

function initStage() {
    if (typeof createjs === "undefined") {
        setTimeout(initStage, 50);
        return;
    }

    canvas = document.getElementById("canvas");
    stage = new createjs.Stage(canvas);

    createjs.Ticker.framerate = 60;
    // createjs.Ticker.addEventListener("tick", stage); // Managed by Activity class
}

document.addEventListener("DOMContentLoaded", initStage);
