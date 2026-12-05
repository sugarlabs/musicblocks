const fs = require("fs");
const path = require("path");
const vm = require("vm");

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
        const context = vm.createContext({
            window,
            document: window.document,
            navigator: window.navigator,
            createjs: {}
        });
        vm.runInContext(fs.readFileSync(easeljsPath, "utf8"), context);
        createjs = context.createjs;
        window.createjs = createjs;
    } finally {
        canvasPrototype.getContext = originalGetContext;
    }

    return createjs;
}

module.exports = { loadEaselJS };
