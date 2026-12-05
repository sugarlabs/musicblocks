const fs = require("fs");
const path = require("path");

let createjs;

function loadEaselJS() {
    if (createjs) {
        return createjs;
    }

    const canvasPrototype = window.HTMLCanvasElement.prototype;
    const originalGetContext = canvasPrototype.getContext;
    canvasPrototype.getContext = () => ({});

    try {
        const easeljsPath = path.join(__dirname, "../../lib/easeljs.min.js");
        window.eval(fs.readFileSync(easeljsPath, "utf8"));
        createjs = window.createjs;
    } finally {
        canvasPrototype.getContext = originalGetContext;
    }

    return createjs;
}

module.exports = { loadEaselJS };
