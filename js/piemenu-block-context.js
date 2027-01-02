// Copyright (c) 2014-23 Walter Bender
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/*
   global

   platformColor, docById, slicePath, wheelnav, HelpWidget, _, _THIS_IS_MUSIC_BLOCKS_
*/

/* exported piemenuBlockContext */

/**
 * Creates the per-block right-click/long-press context wheel (duplicate,
 * extract, trash, close, and, conditionally, save-stack and help).
 *
 * @param {object} block - The Block instance the context wheel is opened for.
 * @returns {void}
 */
const piemenuBlockContext = block => {
    if (block.blocks.activeBlock === null) {
        return;
    }

    let pasteDx = 0;
    let pasteDy = 0;

    const that = block;
    const blockBlock = block.blockIndex;

    const contextWheel = docById("contextWheelDiv");
    contextWheel.style.position = "absolute";
    contextWheel.style.display = "";

    const x = block.blocks.blockList[blockBlock].container.x;
    const y = block.blocks.blockList[blockBlock].container.y;

    const canvasLeft = block.activity.canvas.offsetLeft + 28 * block.activity.getStageScale();
    const canvasTop = block.activity.canvas.offsetTop + 6 * block.activity.getStageScale();

    contextWheel.style.left =
        Math.round(
            (x + block.activity.blocksContainer.x) * block.activity.getStageScale() + canvasLeft
        ) -
        150 +
        "px";
    const desiredTop =
        Math.round(
            (y + block.activity.blocksContainer.y) * block.activity.getStageScale() + canvasTop
        ) - 150;
    const toolbarBounds = docById("toolbars")?.getBoundingClientRect();
    const offsetParent = contextWheel.offsetParent;
    // Convert the toolbar's viewport position to the wheel's positioning coordinates.
    const minTop =
        toolbarBounds?.bottom > 0 && offsetParent
            ? Math.ceil(
                  toolbarBounds.bottom -
                      offsetParent.getBoundingClientRect().top -
                      offsetParent.clientTop +
                      offsetParent.scrollTop
              )
            : desiredTop;
    contextWheel.style.top = Math.max(desiredTop, minTop) + "px";

    // The long-press release can land on a wheel item because the wheel opens
    // under the pointer. Stop only that menu event before wheelnav can select
    // an item; releases elsewhere still reach the rest of the application.
    if (window._contextWheelIgnoreNextMouseUp) {
        const ignoreLongPressRelease = event => {
            window._contextWheelIgnoreNextMouseUp = false;
            document.removeEventListener("mouseup", ignoreLongPressRelease, true);
            if (contextWheel.contains(event.target)) {
                event.stopPropagation();
            }
        };
        document.addEventListener("mouseup", ignoreLongPressRelease, true);
    }

    const labels = [
        "imgsrc:header-icons/copy-button.svg",
        "imgsrc:header-icons/extract-button.svg",
        "imgsrc:header-icons/empty-trash-button.svg",
        "imgsrc:header-icons/cancel-button.svg"
    ];

    const topBlock = block.blocks.findTopBlock(blockBlock);
    if (
        ["customsample", "temperament1", "definemode", "show", "turtleshell", "action"].includes(
            block.name
        )
    ) {
        labels.push("imgsrc:header-icons/save-blocks-button.svg");
    }

    // Mute and Solo the mouse of a Start block.
    const mouse =
        typeof _THIS_IS_MUSIC_BLOCKS_ !== "undefined" &&
        _THIS_IS_MUSIC_BLOCKS_ &&
        ["start", "drum"].includes(block.name) &&
        block.value !== null &&
        block.value !== undefined
            ? block.activity.turtles.getTurtle(block.value)
            : null;
    let muteButton = null;
    let soloButton = null;
    if (mouse) {
        labels.push(
            mouse.muted ? "imgsrc:header-icons/volume-up.svg" : "imgsrc:header-icons/volume-off.svg"
        );
        muteButton = labels.length - 1;
        labels.push("imgsrc:header-icons/headphones.svg");
        soloButton = labels.length - 1;
    }

    const activeBlockEntry = block.blocks.blockList[blockBlock];
    const protoblock = (activeBlockEntry && activeBlockEntry.protoblock) || block.protoblock || {};
    const blockStyle = protoblock.style;
    const dockTypes = Array.isArray(protoblock.dockTypes) ? protoblock.dockTypes : [];
    const isReporter =
        (typeof block.isArgBlock === "function" && block.isArgBlock()) ||
        ["value", "arg", "argclamparg"].includes(blockStyle) ||
        (dockTypes.length > 0 && dockTypes[0] !== "out");
    const isTrashed = !!(block.trash || (activeBlockEntry && activeBlockEntry.trash));
    const canPlayFromHere =
        topBlock !== null &&
        topBlock !== undefined &&
        blockBlock !== topBlock &&
        !isReporter &&
        !isTrashed &&
        !!(
            block.activity &&
            block.activity.logo &&
            typeof block.activity.logo.runLogoCommands === "function"
        );
    let playFromHereButton = null;
    if (canPlayFromHere) {
        labels.push("imgsrc:header-icons/play-button.svg");
        playFromHereButton = labels.length - 1;
    }

    const message = block.blocks.blockList[block.blocks.activeBlock].protoblock.helpString;

    let helpButton;
    if (message) {
        labels.push("imgsrc:header-icons/help-button.svg");
        helpButton = labels.length - 1;
    } else {
        helpButton = null;
    }

    const wheel = new wheelnav("contextWheelDiv", null, 250, 250);
    wheel.colors = platformColor.wheelcolors;
    wheel.slicePathFunction = slicePath().DonutSlice;
    wheel.slicePathCustom = slicePath().DonutSliceCustomization();
    wheel.slicePathCustom.minRadiusPercent = 0.2;
    wheel.slicePathCustom.maxRadiusPercent = 0.6;
    wheel.sliceSelectedPathCustom = wheel.slicePathCustom;
    wheel.sliceInitPathCustom = wheel.slicePathCustom;
    wheel.clickModeRotate = false;
    wheel.initWheel(labels);
    wheel.createWheel();

    wheel.navItems[0].setTooltip(_("Duplicate"));
    wheel.navItems[1].setTooltip(_("Extract"));
    wheel.navItems[2].setTooltip(_("Move to trash"));
    wheel.navItems[3].setTooltip(_("Close"));
    const saveStackIndex = labels.indexOf("imgsrc:header-icons/save-blocks-button.svg");

    if (saveStackIndex !== -1) {
        wheel.navItems[saveStackIndex].setTooltip(_("Save stack"));
    }

    if (helpButton !== null) {
        wheel.navItems[helpButton].setTooltip(_("Help"));
    }

    const setWheelItemAriaLabel = (wheelItem, label) => {
        if (!wheelItem) return;
        const applyAriaLabel = el => {
            if (el && el.node && typeof el.node.setAttribute === "function") {
                el.node.setAttribute("aria-label", label);
            }
        };
        applyAriaLabel(wheelItem.navSlice);
        applyAriaLabel(wheelItem.navTitle);
        applyAriaLabel(wheelItem.navClickableSlice);
        if (wheelItem.navItem && typeof wheelItem.navItem.forEach === "function") {
            wheelItem.navItem.forEach(applyAriaLabel);
        }
    };

    if (playFromHereButton !== null) {
        //.TRANS: run the stack starting from this block
        const playFromHereLabel = _("Play from here");
        wheel.navItems[playFromHereButton].setTooltip(playFromHereLabel);
        setWheelItemAriaLabel(wheel.navItems[playFromHereButton], playFromHereLabel);
        wheel.navItems[playFromHereButton].navigateFunction = () => {
            docById("contextWheelDiv").style.display = "none";
            const runFromHere = () => {
                that.activity.runMode = "normal";
                that.activity.logo.turtleDelay = 0;
                if (
                    that.activity.logo.synth &&
                    typeof that.activity.logo.synth.resume === "function"
                ) {
                    that.activity.logo.synth.resume();
                }
                that.activity.logo.runLogoCommands(blockBlock);
                if (
                    that.activity.toolbar &&
                    typeof that.activity.toolbar.highlightStop === "function"
                ) {
                    that.activity.toolbar.highlightStop(platformColor.stopIconcolor);
                }
            };
            const isRunningOrPending =
                (that.activity.turtles && that.activity.turtles.running()) ||
                !!that.activity.logo._startBlocksPending;
            if (isRunningOrPending) {
                that.activity.logo.doStopTurtles();
                const runGeneration = that.activity.logo.runGeneration;
                const guardedRunFromHere = () => {
                    if (that.activity.logo.runGeneration === runGeneration) {
                        runFromHere();
                    }
                };
                const timerManager = that.activity.logo._timerManager;
                if (timerManager && typeof timerManager.setTimeout === "function") {
                    timerManager.setTimeout(guardedRunFromHere, 250);
                } else {
                    setTimeout(guardedRunFromHere, 250);
                }
            } else {
                runFromHere();
            }
        };
    }

    if (mouse) {
        //.TRANS: play this mouse silently, or hear it again
        const muteLabel = mouse.muted ? _("Unmute") : _("Mute");
        wheel.navItems[muteButton].setTooltip(muteLabel);
        setWheelItemAriaLabel(wheel.navItems[muteButton], muteLabel);
        //.TRANS: hear only this mouse, or hear all the mice again
        const soloLabel = block.activity.turtles.isSoloed(mouse) ? _("Unsolo") : _("Solo");
        wheel.navItems[soloButton].setTooltip(soloLabel);
        setWheelItemAriaLabel(wheel.navItems[soloButton], soloLabel);
        wheel.navItems[muteButton].navigateFunction = () => {
            block.activity.turtles.setMuted(mouse, !mouse.muted);
            docById("contextWheelDiv").style.display = "none";
        };
        wheel.navItems[soloButton].navigateFunction = () => {
            block.activity.turtles.toggleSolo(mouse);
            docById("contextWheelDiv").style.display = "none";
        };
    }

    wheel.navItems[0].selected = false;

    const stackPasting = function () {
        that.blocks.activeBlock = blockBlock;
        that.blocks.prepareStackForCopy();
        that.blocks.pasteDx = pasteDx;
        that.blocks.pasteDy = pasteDy;
        that.blocks.pasteStack();
        pasteDx += 21;
        pasteDy += 21;

        that.activity.helpfulWheelItems.forEach(ele => {
            if (ele.label === "Paste previous stack") {
                ele.display = true;
                ele.fn = stackPasting.bind(that);
            }
        });
    };

    wheel.navItems[0].navigateFunction = () => {
        if ("customsample" === block.blocks.blockList[topBlock].name) {
            that.activity.errorMsg(
                _(
                    "In order to copy a sample, you must reload the widget, import the sample again, and export it."
                )
            );
        } else {
            stackPasting();
            docById("contextWheelDiv").style.display = "none";
        }
    };

    wheel.navItems[1].navigateFunction = () => {
        that.blocks.activeBlock = blockBlock;
        that.blocks.extract();
        docById("contextWheelDiv").style.display = "none";
    };

    wheel.navItems[2].navigateFunction = () => {
        that.blocks.activeBlock = blockBlock;
        that.blocks.extract();
        that.blocks.sendStackToTrash(that.blocks.blockList[blockBlock]);
        docById("contextWheelDiv").style.display = "none";
        // prompting a notification on deleting any block
        that.activity.textMsg(
            _("You can restore deleted blocks from the trash with the Restore From Trash button."),
            3000
        );
    };

    wheel.navItems[3].navigateFunction = () => {
        docById("contextWheelDiv").style.display = "none";
    };

    // Use a named handler stored globally so we can remove the previous one
    // before adding a new one, preventing accumulation of click listeners.
    if (window._contextWheelClickHandler) {
        document.body.removeEventListener("click", window._contextWheelClickHandler);
    }

    window._contextWheelClickHandler = event => {
        const wheelElement = document.getElementById("contextWheelDiv");
        if (window._contextWheelIgnoreNextClick) {
            const clickedInsideWheel =
                event.target &&
                typeof wheelElement.contains === "function" &&
                wheelElement.contains(event.target);
            window._contextWheelIgnoreNextClick = false;
            if (!clickedInsideWheel) {
                return;
            }
        }

        const displayStyle = window.getComputedStyle(wheelElement).display;
        if (displayStyle === "block") {
            wheelElement.style.display = "none";
            document.body.removeEventListener("click", window._contextWheelClickHandler);
        }
    };

    document.body.addEventListener("click", window._contextWheelClickHandler);

    if (saveStackIndex !== -1) {
        wheel.navItems[saveStackIndex].navigateFunction = () => {
            that.blocks.activeBlock = blockBlock;
            that.blocks.prepareStackForCopy();
            that.blocks.saveStack();
        };
    }

    if (helpButton !== null) {
        wheel.navItems[helpButton].navigateFunction = () => {
            that.blocks.activeBlock = blockBlock;
            if (typeof HelpWidget === "undefined") {
                if (typeof require !== "undefined") {
                    require(["widgets/help"], function () {
                        new HelpWidget(that, true);
                    });
                }
            } else {
                new HelpWidget(that, true);
            }
            docById("contextWheelDiv").style.display = "none";
        };
    }

    setTimeout(() => {
        that.blocks.stageClick = false;
    }, 500);
};

// All browser execution goes through RequireJS (AMD). The module.exports branch
// is present solely for Jest/Node test environments and is never exercised at
// runtime in the browser.
if (typeof define === "function" && define.amd) {
    define(function () {
        window.piemenuBlockContext = piemenuBlockContext;
        return { piemenuBlockContext };
    });
} else if (typeof module !== "undefined" && module.exports) {
    // Jest / Node environment
    module.exports = { piemenuBlockContext };
}
