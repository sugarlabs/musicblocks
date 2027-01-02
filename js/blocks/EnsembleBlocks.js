// Copyright (c) 2019 Bottersnike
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

   _, last, FlowBlock, ValueBlock, FlowClampBlock, LeftBlock, BooleanBlock,
   NOINPUTERRORMSG, NANERRORMSG, INVALIDPITCH, getNote, pitchToNumber,
   TURTLESVG, _THIS_IS_MUSIC_BLOCKS_, getMunsellColor, pubsub, noteToObj,
   frequencyToPitch
*/

/* exported setupEnsembleBlocks, getTargetTurtle, _blockFindTurtle */

/**
 * The target-turtle name can be a string or an int. Makes sure there is a turtle by this name and then finds the associated start block.
 * @param   turtles instance
 * @param   {number|string} targetTurtle
 * @returns {number|null}
 */
function getTargetTurtle(turtles, targetTurtle) {
    if (!turtles || !turtles.turtleList || targetTurtle === null || targetTurtle === undefined) {
        return null;
    }

    // We'll compare the names as strings so convert to "string" if "number".
    targetTurtle = targetTurtle.toString();

    for (const i of Object.keys(turtles.turtleList)) {
        const turtle = turtles.ithTurtle(i);
        if (!turtle.inTrash) {
            // Convert to string incase of type "number".
            const turtleName = turtle.name.toString();
            if (turtleName === targetTurtle) return i;
        }
    }

    //Debug: `turtle "${targetTurtle}" not found` returning null
    return null;
}

function _blockFindTurtle(activity, turtle, blk, receivedArg) {
    if (!activity.blocks.blockList[blk]) return null;
    const cblk = activity.blocks.blockList[blk].connections[1];
    if (cblk === null) {
        //Debug: connecting block not found, returning null
        return null;
    }
    const targetTurtle = activity.logo.parseArg(activity.logo, turtle, cblk, blk, receivedArg);
    if (targetTurtle === null) {
        //Debug: target turtleName from arg not found, returning null
        return null;
    }
    const targetTurtleId = getTargetTurtle(activity.turtles, targetTurtle);
    if (targetTurtleId === null) {
        activity.errorMsg(_("Cannot find turtle") + " " + targetTurtle, blk);
        return null;
    }
    return activity.turtles.getTurtle(targetTurtleId);
}

/**
 * Returns the present time on the music clock, in seconds. A turtle that starts to play again
 * needs it: with its old time it would play too fast to catch up, or its sound would be late.
 * @param   activity instance
 * @param   {number|string} turtle - the turtle that runs the block
 * @returns {number}
 */
function _presentTime(activity, turtle) {
    const { logo } = activity;
    if (logo._exportingNotation) return logo._exportTime;
    if (logo.firstNoteTime === null) return 0;

    // A block can run slightly early. Then the turtle's own clock keeps the two in step.
    return Math.max(
        activity.turtles.ithTurtle(turtle).singer.turtleTime,
        (Date.now() - logo.firstNoteTime) / 1000
    );
}

function setupEnsembleBlocks(activity) {
    // Extract common block setup logic
    function setupBlock(blockClass) {
        new blockClass().setup(activity);
    }

    // Extract common form block logic
    function createFormBlock(blockInstance, options) {
        blockInstance.formBlock(options);
    }

    // Extract common help string logic
    function setHelpString(blockInstance, helpText) {
        blockInstance.setHelpString(helpText);
    }

    // New function to initialize block with common properties
    function initializeBlock(blockInstance, paletteName, helpText) {
        blockInstance.setPalette(paletteName, activity);
        setHelpString(blockInstance, helpText);
    }

    // Refactor TurtleHeapBlock
    class TurtleHeapBlock extends LeftBlock {
        constructor() {
            super(
                "turtleheap",
                _THIS_IS_MUSIC_BLOCKS_ ? _("mouse index heap") : _("turtle index heap")
            );
            initializeBlock(
                this,
                "ensemble",
                _THIS_IS_MUSIC_BLOCKS_
                    ? [
                          _(
                              "The Mouse index heap block returns a value in the heap at a specified location for a specified mouse."
                          ),
                          "documentation",
                          ""
                      ]
                    : [
                          _(
                              "The Turtle index heap block returns a value in the heap at a specified location for a specified turtle."
                          ),
                          "documentation",
                          ""
                      ]
            );

            const formOptions = {
                args: 2,
                defaults: [_THIS_IS_MUSIC_BLOCKS_ ? _("Mr. Mouse") : _("Yertle"), 1],
                argTypes: ["anyin", "numberin"],
                argLabels: [_THIS_IS_MUSIC_BLOCKS_ ? _("mouse name") : _("turtle name"), _("index")]
            };
            createFormBlock(this, formOptions);
        }

        arg(logo, turtle, blk, receivedArg) {
            const cblk1 = activity.blocks.blockList[blk].connections[1];
            if (cblk1 === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return -1;
            }

            const targetTurtle = logo.parseArg(logo, turtle, cblk1, blk, receivedArg);
            if (targetTurtle === null) return -1;

            const i = getTargetTurtle(activity.turtles, targetTurtle);
            if (i === null) {
                activity.errorMsg(_("Cannot find turtle") + " " + targetTurtle, blk);
                return -1;
            }

            const cblk2 = activity.blocks.blockList[blk].connections[2];
            if (cblk2 === null) {
                activity.errorMsg(NANERRORMSG, blk);
                return 0;
            } else {
                let a = logo.parseArg(logo, turtle, cblk2, blk, receivedArg);
                if (Number.isFinite(a)) {
                    if (!(i in logo.turtleHeaps)) {
                        logo.turtleHeaps[i] = [];
                    }

                    a = Math.floor(a);
                    const heapLen = logo.turtleHeaps[i].length;

                    if (a < 0) {
                        if (heapLen === 0) {
                            activity.errorMsg(_("empty heap"));
                            return 0;
                        }
                        if (-a <= heapLen) {
                            a = heapLen + a + 1;
                        } else {
                            a = 1;
                            activity.errorMsg(_("Index must be > 0."));
                        }
                    } else if (a < 1) {
                        a = 1;
                        activity.errorMsg(_("Index must be > 0."));
                    }

                    if (a > 1000 && a > heapLen) {
                        a = 1000;
                        activity.errorMsg(_("Maximum heap size is 1000."));
                    }

                    // If index > heap length, grow the heap.
                    while (logo.turtleHeaps[i].length < a) {
                        logo.turtleHeaps[i].push(0);
                    }
                    return logo.turtleHeaps[i][a - 1];
                } else {
                    activity.errorMsg(NANERRORMSG, blk);
                    return 0;
                }
            }
        }
    }

    class StopTurtleBlock extends FlowBlock {
        constructor() {
            if (_THIS_IS_MUSIC_BLOCKS_) {
                super("stopTurtle", _("stop mouse"));
                this.setHelpString([
                    _("The Stop mouse block stops the specified mouse."),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    defaults: [_("Mr. Mouse")],
                    argTypes: ["anyin"]
                });
            } else {
                super("stopTurtle", _("stop turtle"));
                this.setHelpString([
                    _("The Stop turtle block stops the specified turtle."),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    defaults: [_("Yertle")],
                    argTypes: ["anyin"]
                });
            }

            this.setPalette("ensemble", activity);
        }

        flow(args, logo, turtle, blk) {
            if (args[0] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            const targetTurtle = getTargetTurtle(activity.turtles, args[0]);
            if (targetTurtle === null) {
                if (_THIS_IS_MUSIC_BLOCKS_) {
                    activity.errorMsg(_("Cannot find mouse") + " " + args[0], blk);
                } else {
                    activity.errorMsg(_("Cannot find turtle") + " " + args[0], blk);
                }
            } else if (String(targetTurtle) !== String(turtle)) {
                logo.stopTurtleRun(targetTurtle);
            } else {
                const tur = activity.turtles.ithTurtle(targetTurtle);

                tur.queue = [];
                tur.parentFlowQueue = [];
                tur.unhighlightQueue = [];
                tur.parameterQueue = [];

                tur.running = false;
                logo.doBreak(tur);
            }
        }
    }

    class StartTurtleBlock extends FlowBlock {
        constructor() {
            if (_THIS_IS_MUSIC_BLOCKS_) {
                super("startTurtle", _("start mouse"));
                this.setPalette("ensemble", activity);
                this.setHelpString([
                    _("The Start mouse block starts the specified mouse."),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    defaults: [_("Mr. Mouse")],
                    argTypes: ["anyin"]
                });
            } else {
                super("startTurtle", _("start turtle"));
                this.setPalette("ensemble", activity);
                this.setHelpString([
                    _("The Start turtle block starts the specified turtle."),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    defaults: [_("Yertle")],
                    argTypes: ["anyin"]
                });
            }
        }

        flow(args, logo, turtle, blk, receivedArg, actionArgs, isflow) {
            if (args[0] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            const targetTurtle = getTargetTurtle(activity.turtles, args[0]);
            if (targetTurtle === null) {
                if (_THIS_IS_MUSIC_BLOCKS_) {
                    activity.errorMsg(_("Cannot find mouse") + " " + args[0], blk);
                } else {
                    activity.errorMsg(_("Cannot find turtle") + " " + args[0], blk);
                }
            } else {
                const tur = activity.turtles.ithTurtle(targetTurtle);

                if (tur.running) {
                    if (_THIS_IS_MUSIC_BLOCKS_) {
                        activity.errorMsg(_("Mouse is already running."), blk);
                    } else {
                        activity.errorMsg(_("Turtle is already running."), blk);
                    }
                    return;
                }
                tur.queue = [];
                tur.running = true;
                tur.parentFlowQueue = [];
                tur.unhighlightQueue = [];
                tur.parameterQueue = [];
                // Find the start block associated with this turtle.
                let foundStartBlock = false;
                let startBlk = null;
                for (let i = 0; i < activity.blocks.blockList.length; i++) {
                    if (activity.blocks.blockList[i] === tur.startBlock) {
                        foundStartBlock = true;
                        startBlk = i;
                        break;
                    }
                }
                if (foundStartBlock) {
                    tur.singer.turtleTime = _presentTime(activity, turtle);
                    if (logo._exportingNotation) {
                        // It may still be at the end of the note the turtle was stopped in.
                        logo._exportClock[targetTurtle] = logo._exportTime;
                    }
                    logo.runFromBlock(logo, targetTurtle, startBlk, isflow, receivedArg);
                } else {
                    activity.errorMsg(_("Cannot find start block") + " " + args[0], blk);
                }
            }
        }
    }

    class TurtleColorBlock extends LeftBlock {
        constructor() {
            if (_THIS_IS_MUSIC_BLOCKS_) {
                //.TRANS: pen color for this mouse
                super("turtlecolor", _("mouse color"));
                this.setHelpString([
                    _("The Mouse color block returns the pen color of the specified mouse."),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Mr. Mouse")]
                });
            } else {
                //.TRANS: pen color for this turtle
                super("turtlecolor", _("turtle color"));
                this.setHelpString([
                    _("The Turtle color block returns the pen color of the specified turtle."),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Yertle")]
                });
            }

            this.setPalette("ensemble", activity);

            // Replaced by the dictionary get value block.
            this.hidden = this.deprecated = true;
        }

        arg(logo, turtle, blk, receivedArg) {
            const thisTurtle = _blockFindTurtle(activity, turtle, blk, receivedArg);

            if (thisTurtle) return thisTurtle.painter.color;
            return activity.turtles.getTurtle(turtle).painter.color;
        }
    }

    class TurtleHeadingBlock extends LeftBlock {
        constructor() {
            if (_THIS_IS_MUSIC_BLOCKS_) {
                //.TRANS: heading (compass direction) for this mouse
                super("turtleheading", _("mouse heading"));
                this.setHelpString([
                    _("The Mouse heading block returns the heading of the specified mouse."),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Mr. Mouse")]
                });
            } else {
                //.TRANS: heading (compass direction) for this turtle
                super("turtleheading", _("turtle heading"));
                this.setHelpString([
                    _("The Turtle heading block returns the heading of the specified turtle."),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Yertle")]
                });
            }

            this.setPalette("ensemble", activity);

            // Replaced by the dictionary get value block.
            this.hidden = this.deprecated = true;
        }

        arg(logo, turtle, blk, receivedArg) {
            const thisTurtle = _blockFindTurtle(activity, turtle, blk, receivedArg);

            if (thisTurtle) return thisTurtle.orientation;
            return activity.turtles.getTurtle(turtle).orientation;
        }
    }

    class SetXYTurtleBlock extends FlowBlock {
        constructor() {
            if (_THIS_IS_MUSIC_BLOCKS_) {
                //.TRANS: set xy position for this mouse
                super("setxyturtle", _("set mouse"));
                this.setHelpString([
                    _(
                        "The Set mouse block places the specified mouse at a specific x and y coordinate."
                    ),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 3,
                    defaults: [_("Mr. Mouse"), 0, 0],
                    argTypes: ["anyin", "numberin", "numberin"],
                    argLabels: [this.lang === "ja" ? _("name1") : _("name"), _("x"), _("y")]
                });
            } else {
                //.TRANS: set xy position for this turtle
                super("setxyturtle", _("set turtle"));
                this.setHelpString([
                    _(
                        "The Set turtle block places the specified turtle at a specific x and y coordinate."
                    ),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 3,
                    defaults: [_("Yertle"), 0, 0],
                    argTypes: ["anyin", "numberin", "numberin"],
                    argLabels: [this.lang === "ja" ? _("name1") : _("name"), _("x"), _("y")]
                });
            }

            this.setPalette("ensemble", activity);
        }

        flow(args, logo, turtle, blk) {
            if (args[0] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            const targetTurtle = getTargetTurtle(activity.turtles, args[0]);
            if (targetTurtle === null) {
                if (_THIS_IS_MUSIC_BLOCKS_) {
                    activity.errorMsg(_("Cannot find mouse") + " " + args[0], blk);
                } else {
                    activity.errorMsg(_("Cannot find turtle") + " " + args[0], blk);
                }
            } else if (args.length === 3) {
                if (typeof args[1] === "string" || typeof args[2] === "string") {
                    activity.errorMsg(NANERRORMSG, blk);
                    logo.stopTurtle = true;
                } else {
                    activity.turtles.getTurtle(targetTurtle).painter.doSetXY(args[1], args[2]);
                }
            }
        }
    }

    class SetTurtleBlock extends FlowClampBlock {
        constructor() {
            super("setturtle");
            if (_THIS_IS_MUSIC_BLOCKS_) {
                this.setHelpString([
                    _(
                        "The Set mouse block sends a stack of blocks to be run by the specified mouse."
                    ),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    name: _("set mouse"),
                    args: 1,
                    defaults: [_("Mr. Mouse")],
                    argTypes: ["anyin"]
                });
            } else {
                this.setHelpString([
                    _(
                        "The Set turtle block sends a stack of blocks to be run by the specified turtle."
                    ),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    name: _("set turtle"),
                    args: 1,
                    defaults: [_("Yertle")],
                    argTypes: ["anyin"]
                });
            }

            this.setPalette("ensemble", activity);
        }

        flow(args, logo, turtle, blk, receivedArg, actionArgs, isflow) {
            if (args[0] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            const targetTurtle = getTargetTurtle(activity.turtles, args[0]);
            if (targetTurtle !== null) {
                const tur = activity.turtles.ithTurtle(targetTurtle);
                if (!tur.running) {
                    // Never go back: notes from another Set mouse block may still be playing.
                    tur.singer.turtleTime = Math.max(
                        tur.singer.turtleTime,
                        _presentTime(activity, turtle)
                    );
                }
                logo.runFromBlock(logo, targetTurtle, args[1], isflow, receivedArg);
            } else {
                if (_THIS_IS_MUSIC_BLOCKS_) {
                    activity.errorMsg(_("Cannot find mouse") + " " + args[0], blk);
                } else {
                    activity.errorMsg(_("Cannot find turtle") + " " + args[0], blk);
                }
            }
        }
    }

    class YTurtleBlock extends LeftBlock {
        constructor() {
            if (_THIS_IS_MUSIC_BLOCKS_) {
                //.TRANS: y position for this mouse
                super("yturtle", _("mouse y"));
                this.setHelpString([
                    _("The Y mouse block returns the Y position of the specified mouse."),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Mr. Mouse")]
                });
            } else {
                //.TRANS: y position for this turtle
                super("yturtle", _("turtle y"));
                this.setHelpString([
                    _("The Y turtle block returns the Y position of the specified turtle."),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Yertle")]
                });
            }

            this.setPalette("ensemble", activity);
        }

        arg(logo, turtle, blk, receivedArg) {
            let thisTurtle = _blockFindTurtle(activity, turtle, blk, receivedArg);

            if (thisTurtle) return activity.turtles.screenY2turtleY(thisTurtle.container.y);
            thisTurtle = activity.turtles.getTurtle(turtle);
            // Debug: Mouse not found. Using current mouse value instead (fallback behavior)
            return activity.turtles.screenY2turtleY(thisTurtle.container.y);
        }
    }

    class XTurtleBlock extends LeftBlock {
        constructor() {
            if (_THIS_IS_MUSIC_BLOCKS_) {
                //.TRANS: x position for this mouse
                super("xturtle", _("mouse x"));
                this.setHelpString([
                    _("The X mouse block returns the X position of the specified mouse."),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Mr. Mouse")]
                });
            } else {
                //.TRANS: x position for this turtle
                super("xturtle", _("turtle x"));
                this.setHelpString([
                    _("The X turtle block returns the X position of the specified turtle."),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Yertle")]
                });
            }

            this.setPalette("ensemble", activity);
        }

        arg(logo, turtle, blk, receivedArg) {
            let thisTurtle = _blockFindTurtle(activity, turtle, blk, receivedArg);

            if (thisTurtle) return activity.turtles.screenX2turtleX(thisTurtle.container.x);

            thisTurtle = activity.turtles.getTurtle(turtle);
            // Debug: Mouse not found. Using current mouse value instead (fallback behavior)
            return activity.turtles.screenX2turtleX(thisTurtle.container.x);
        }
    }

    class TurtleElapsedNotesBlock extends LeftBlock {
        constructor() {
            if (_THIS_IS_MUSIC_BLOCKS_) {
                //.TRANS: notes played by this mouse
                super("turtleelapsednotes", _("mouse notes played"));
                this.setHelpString([
                    _(
                        "The Mouse elapse notes block returns the number of notes played by the specified mouse."
                    ),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Mr. Mouse")]
                });
            } else {
                //.TRANS: notes played by this turtle
                super("turtleelapsednotes", _("turtle notes played"));
                this.setHelpString([
                    _(
                        "The Turtle elapse notes block returns the number of notes played by the specified turtle."
                    ),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Yertle")]
                });
            }

            this.setPalette("ensemble", activity);

            // Replaced by the dictionary get value block.
            this.hidden = this.deprecated = true;
        }

        arg(logo, turtle, blk, receivedArg) {
            const thisTurtle = _blockFindTurtle(activity, turtle, blk, receivedArg);

            if (thisTurtle) {
                return thisTurtle.singer.notesPlayed[0] / thisTurtle.singer.notesPlayed[1];
            }

            const tur = activity.turtles.ithTurtle(turtle);
            return tur.singer.notesPlayed[0] / tur.singer.notesPlayed[1];
        }
    }

    class TurtlePitchBlock extends LeftBlock {
        constructor() {
            if (_THIS_IS_MUSIC_BLOCKS_) {
                //.TRANS: convert current note for this turtle to piano key (1-88)
                super("turtlepitch", _("mouse pitch number"));
                this.setHelpString([
                    _(
                        "The Mouse pitch block returns the current pitch number being played by the specified mouse."
                    ),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Mr. Mouse")]
                });
            } else {
                //.TRANS: convert current note for this turtle to piano key (1-88)
                super("turtlepitch", _("turtle pitch number"));
                this.setHelpString([
                    _(
                        "The Turtle pitch block returns the current pitch number being played by the specified turtle."
                    ),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Yertle")]
                });
            }

            this.setPalette("ensemble", activity);

            // Replaced by the dictionary get value block.
            this.hidden = this.deprecated = true;
        }

        arg(logo, turtle, blk, receivedArg) {
            let value = null;
            const cblk = activity.blocks.blockList[blk].connections[1];
            const targetTurtle = logo.parseArg(logo, turtle, cblk, blk, receivedArg);

            const tur = activity.turtles.ithTurtle(turtle);

            for (let i = 0; i < activity.turtles.getTurtleCount(); i++) {
                const thisTurtle = activity.turtles.getTurtle(i);
                if (targetTurtle === thisTurtle.name) {
                    let obj;
                    if (thisTurtle.singer.lastNotePlayed !== null) {
                        const lastNote = thisTurtle.singer.lastNotePlayed[0];
                        obj =
                            typeof lastNote === "number"
                                ? frequencyToPitch(lastNote)
                                : noteToObj(lastNote);
                    } else if (thisTurtle.singer.notePitches.length > 0) {
                        obj = getNote(
                            thisTurtle.singer.notePitches[0],
                            thisTurtle.singer.noteOctaves[0],
                            0,
                            thisTurtle.singer.keySignature,
                            tur.singer.movable,
                            null,
                            activity.errorMsg,
                            logo.synth.inTemperament
                        );
                    } else {
                        //Debug: note for mouse not found + turtle
                        activity.errorMsg(INVALIDPITCH, blk);
                        obj = ["G", 4];
                    }

                    value =
                        pitchToNumber(
                            obj[0],
                            obj[1],
                            thisTurtle.singer.keySignature,
                            logo.synth.inTemperament
                        ) - tur.singer.pitchNumberOffset;
                    activity.blocks.blockList[blk].value = value;
                    break;
                }
            }

            if (value === null) {
                if (_THIS_IS_MUSIC_BLOCKS_) {
                    activity.errorMsg(`${_("Cannot find mouse")} ${targetTurtle}`, blk);
                } else {
                    activity.errorMsg(`${_("Cannot find turtle")} ${targetTurtle}`, blk);
                }

                let obj;
                if (tur.singer.lastNotePlayed !== null) {
                    const lastNote = tur.singer.lastNotePlayed[0];
                    obj =
                        typeof lastNote === "number"
                            ? frequencyToPitch(lastNote)
                            : noteToObj(lastNote);
                } else if (tur.singer.notePitches.length > 0) {
                    obj = getNote(
                        tur.singer.notePitches[last(tur.singer.inNoteBlock)][0],
                        tur.singer.noteOctaves[last(tur.singer.inNoteBlock)][0],
                        0,
                        tur.singer.keySignature,
                        tur.singer.movable,
                        null,
                        activity.errorMsg,
                        logo.synth.inTemperament
                    );
                } else {
                    //Debug: note for mouse not found + turtle
                    activity.errorMsg(INVALIDPITCH, blk);
                    obj = ["G", 4];
                }

                value =
                    pitchToNumber(
                        obj[0],
                        obj[1],
                        tur.singer.keySignature,
                        logo.synth.inTemperament
                    ) - tur.singer.pitchNumberOffset;
                activity.blocks.blockList[blk].value = value;
            }
            return activity.blocks.blockList[blk].value;
        }
    }

    class TurtleNoteBlock extends LeftBlock {
        constructor(name, displayName) {
            if (_THIS_IS_MUSIC_BLOCKS_) {
                //.TRANS: note value is the duration of the note played by this mouse
                super(name || "turtlenote", displayName || _("mouse note value"));
                this.setHelpString();

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Mr. Mouse")]
                });
            } else {
                //.TRANS: note value is the duration of the note played by this turtle
                super(name || "turtlenote", displayName || _("turtle note value"));
                this.setHelpString();

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Yertle")]
                });
            }

            this.setPalette("ensemble", activity);

            // Replaced by the dictionary get value block.
            this.hidden = this.deprecated = true;
        }

        arg(logo, turtle, blk, receivedArg) {
            let value = null;
            const cblk = activity.blocks.blockList[blk].connections[1];
            const targetTurtle = logo.parseArg(logo, turtle, cblk, blk, receivedArg);

            for (let i = 0; i < activity.turtles.getTurtleCount(); i++) {
                const thisTurtle = activity.turtles.ithTurtle(i);
                if (targetTurtle === thisTurtle.name) {
                    if (
                        thisTurtle.singer.inNoteBlock.length > 0 &&
                        last(thisTurtle.singer.inNoteBlock) in thisTurtle.singer.noteValue
                    ) {
                        value =
                            1 / thisTurtle.singer.noteValue[last(thisTurtle.singer.inNoteBlock)];
                    } else if (thisTurtle.singer.lastNotePlayed !== null) {
                        value = thisTurtle.singer.lastNotePlayed[1];
                    } else if (thisTurtle.singer.notePitches.length > 0) {
                        value = thisTurtle.singer.noteBeat[last(thisTurtle.singer.inNoteBlock)];
                    } else {
                        value = -1;
                    }

                    if (activity.blocks.blockList[blk].name === "turtlenote") {
                        activity.blocks.blockList[blk].value = value;
                    } else if (value !== 0) {
                        activity.blocks.blockList[blk].value = 1 / value;
                    } else {
                        activity.blocks.blockList[blk].value = 0;
                    }
                    break;
                }
            }

            if (value === null) {
                if (_THIS_IS_MUSIC_BLOCKS_) {
                    activity.errorMsg(`${_("Cannot find mouse")} ${targetTurtle}`, blk);
                } else {
                    activity.errorMsg(`${_("Cannot find turtle")} ${targetTurtle}`, blk);
                }
                activity.blocks.blockList[blk].value = -1;
            }
            return activity.blocks.blockList[blk].value;
        }
    }

    class TurtleNote2Block extends TurtleNoteBlock {
        constructor() {
            super("turtlenote2", _("mouse note value"));
            this.setHelpString();
            // Replaced by the dictionary get value block.
            this.hidden = this.deprecated = true;
        }
    }

    class TurtleSyncBlock extends FlowBlock {
        constructor() {
            if (_THIS_IS_MUSIC_BLOCKS_) {
                //.TRANS: sync is short for synchronization
                super("turtlesync", _("mouse sync"));
                this.setHelpString([
                    _("The Mouse sync block aligns the beat count between mice."),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Mr. Mouse")]
                });
            } else {
                //.TRANS: sync is short for synchronization
                super("turtlesync", _("turtle sync"));
                this.setHelpString([
                    _("The Turtle sync block aligns the beat count between turtles."),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Yertle")]
                });
            }

            this.setPalette("ensemble", activity);
        }

        flow(args, logo, turtle, blk) {
            if (args[0] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            const targetTurtle = getTargetTurtle(activity.turtles, args[0]);
            if (targetTurtle === null) {
                if (_THIS_IS_MUSIC_BLOCKS_) {
                    activity.errorMsg(`${_("Cannot find mouse")} ${args[0]}`, blk);
                } else {
                    activity.errorMsg(`${_("Cannot find turtle")} ${args[0]}`, blk);
                }
            } else {
                activity.turtles.ithTurtle(turtle).singer.turtleTime =
                    activity.turtles.ithTurtle(targetTurtle).singer.turtleTime;
            }
        }
    }

    class FoundTurtleBlock extends BooleanBlock {
        constructor() {
            super("foundturtle");
            if (_THIS_IS_MUSIC_BLOCKS_) {
                this.setHelpString([
                    _(
                        "The Found mouse block will return true if the specified mouse can be found."
                    ),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    name: _("found mouse"),
                    flows: {
                        left: "bool"
                    },
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Mr. Mouse")]
                });
            } else {
                this.setHelpString([
                    _(
                        "The Found turtle block will return true if the specified turtle can be found."
                    ),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    name: _("found turtle"),
                    flows: {
                        left: "bool"
                    },
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Yertle")]
                });
            }

            this.setPalette("ensemble", activity);
        }

        arg(logo, turtle, blk, receivedArg) {
            const cblk = activity.blocks.blockList[blk].connections[1];
            const targetTurtle = logo.parseArg(logo, turtle, cblk, blk, receivedArg);
            // parseArg has already reported the empty slot.
            if (targetTurtle === null) return false;
            return getTargetTurtle(activity.turtles, targetTurtle) !== null;
        }
    }

    class NewTurtleBlock extends FlowBlock {
        constructor() {
            if (_THIS_IS_MUSIC_BLOCKS_) {
                super("newturtle", _("new mouse"));
                this.setHelpString([
                    _("The New mouse block will create a new mouse."),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Mr. Mouse")]
                });
            } else {
                super("newturtle", _("new turtle"));
                this.setHelpString([
                    _("The New turtle block will create a new turtle."),
                    "documentation",
                    ""
                ]);

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Yertle")]
                });
            }

            this.setPalette("ensemble", activity);
        }

        flow(args, logo, turtle, blk, receivedArg) {
            // The interpreter already evaluated the input. Repeating it can pop twice.
            const turtleName = args[0];
            if (turtleName === null) return;

            if (getTargetTurtle(activity.turtles, turtleName) === null) {
                const blockNumber = activity.blocks.blockList.length;

                const x = activity.turtles.turtleX2screenX(activity.turtles.getTurtle(turtle).x);
                const y = activity.turtles.turtleY2screenY(activity.turtles.getTurtle(turtle).y);

                const newBlock = [
                    [0, "start", x, y, [null, 1, null]],
                    [1, "setturtlename2", 0, 0, [0, 2, null]],
                    [2, ["text", { value: turtleName }], 0, 0, [1]]
                ];
                const __afterLoad = () => {
                    const thisTurtle = activity.blocks.blockList[blockNumber].value;
                    const tur = activity.turtles.ithTurtle(thisTurtle);

                    logo.initTurtle(thisTurtle);
                    tur.queue = [];
                    tur.parentFlowQueue = [];
                    tur.unhighlightQueue = [];
                    tur.parameterQueue = [];
                    tur.running = true;
                    logo.runFromBlock(logo, thisTurtle, blockNumber, 0, receivedArg);
                    // Dispatch an event to indicate logo this turtle is running
                    activity.stage.dispatchEvent(turtleName);
                    pubsub.off("finishedLoading", __afterLoad);
                };

                pubsub.on("finishedLoading", __afterLoad);

                activity.blocks.loadNewBlocks(newBlock);
            } else {
                // Debug: Attempted to create turtle that already exists
                activity.stage.dispatchEvent(turtleName);
            }
        }
    }

    class SetTurtleColorBlock extends FlowBlock {
        constructor() {
            if (_THIS_IS_MUSIC_BLOCKS_) {
                super("setturtlecolor", _("set mouse color"));

                this.setHelpString([
                    _("The Set-mouse-color block is used to set the color of a mouse."),
                    "documentation",
                    null,
                    "clickhelp"
                ]);
            } else {
                super("setturtlecolor", _("set turtle color"));

                this.setHelpString([
                    _("The Set-turtle-color block is used to set the color of a turtle."),
                    "documentation",
                    null,
                    "clickhelp"
                ]);
            }

            this.setPalette("ensemble", activity);
            this.beginnerBlock(true);
            this.piemenuValuesC1 = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90];

            this.formBlock({
                args: 1,
                argTypes: ["anyin"],
                defaults: [0]
            });
        }

        flow(args, logo, turtle, blk) {
            if (args[0] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            const tur = activity.turtles.ithTurtle(activity.turtles.companionTurtle(turtle));
            const heading = tur.orientation;
            // Heading needs to be set to 0 when we update the graphic.
            if (heading !== 0) {
                tur.painter.doSetHeading(0);
            }

            let fillColor;
            let strokeColor;
            // A non-finite number gets the default colour, like a non-number.
            if (Number.isFinite(args[0])) {
                fillColor = getMunsellColor(args[0], 50, 100);
                strokeColor = getMunsellColor(args[0], 70, 80);
            } else {
                fillColor = getMunsellColor(0, 50, 100);
                strokeColor = getMunsellColor(0, 70, 80);
            }
            const artwork = TURTLESVG.replace(/fill_color/g, fillColor).replace(
                /stroke_color/g,
                strokeColor
            );

            tur.doTurtleShell(
                55,
                "data:image/svg+xml;base64," + window.btoa(base64Encode(artwork))
            );

            // Restore the heading.
            if (heading !== 0) {
                tur.painter.doSetHeading(heading);
            }
        }
    }

    class TurtleNameBlock extends ValueBlock {
        constructor() {
            if (_THIS_IS_MUSIC_BLOCKS_) {
                super("turtlename", _("mouse name"));

                this.setHelpString([
                    _("The Mouse-name block returns the name of a mouse."),
                    "documentation",
                    null,
                    "clickhelp"
                ]);
            } else {
                super("turtlename", _("turtle name"));

                this.setHelpString([
                    _("The Turtle-name block returns the name of a turtle."),
                    "documentation",
                    null,
                    "clickhelp"
                ]);
            }

            this.setPalette("ensemble", activity);
            this.beginnerBlock(true);

            this.formBlock({
                outType: "textout"
            });
        }

        arg(logo, turtle) {
            return activity.turtles.getTurtle(turtle).name;
        }
    }

    class NumberOfTurtlesBlock extends ValueBlock {
        constructor() {
            if (_THIS_IS_MUSIC_BLOCKS_) {
                super("turtlecount", _("mouse count"));

                this.setHelpString([
                    _("The Mouse-count block returns the number of mice."),
                    "documentation",
                    null,
                    "clickhelp"
                ]);
            } else {
                super("turtlecount", _("turtle count"));

                this.setHelpString([
                    _("The Turtle-count block returns the number of turtles."),
                    "documentation",
                    null,
                    "clickhelp"
                ]);
            }

            this.setPalette("ensemble", activity);

            this.formBlock({
                outType: "numberout"
            });
        }

        arg() {
            return activity.turtles.turtleCount();
        }
    }

    class NthTurtleNameBlock extends LeftBlock {
        constructor() {
            if (_THIS_IS_MUSIC_BLOCKS_) {
                super("nthturtle", _("nth mouse name"));

                this.setHelpString([
                    _("The Nth-Mouse name block returns the name of the nth mouse."),
                    "documentation",
                    null,
                    "clickhelp"
                ]);
            } else {
                super("nthturtle", _("nth turtle name"));

                this.setHelpString([
                    _("The Nth-Turtle name block returns the name of the nth turtle."),
                    "documentation",
                    null,
                    "clickhelp"
                ]);
            }

            this.setPalette("ensemble", activity);

            this.formBlock({
                outType: "textout",
                args: 1,
                defaults: [1]
            });
        }

        arg(logo, turtle, blk, receivedArg) {
            const cblk = activity.blocks.blockList[blk].connections[1];
            if (cblk === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return 0;
            }
            let a = logo.parseArg(logo, turtle, cblk, blk, receivedArg);
            if (typeof a === "number") {
                a = Math.floor(a) - 1; // Internally, we count from 0
                // Enumerate the same mice mouse count counts, so a trashed
                // or companion turtle neither takes a slot nor is returned.
                const countable = activity.turtles.getCountableTurtles();
                if (a >= 0 && a < countable.length) {
                    return countable[a].name;
                } else {
                    if (_THIS_IS_MUSIC_BLOCKS_) {
                        activity.errorMsg(_("Cannot find mouse"));
                    } else {
                        activity.errorMsg(_("Cannot find turtle"));
                    }
                    return "";
                }
            } else {
                activity.errorMsg(_("Index must be > 0."));
                return "";
            }
        }
    }

    class SetTurtleNameBlock extends FlowBlock {
        constructor() {
            super("setturtlename", _("set name"));
            this.setPalette("ensemble", activity);
            this.setHelpString();

            if (_THIS_IS_MUSIC_BLOCKS_) {
                this.formBlock({
                    args: 2,
                    defaults: [-1, _("Mr. Mouse")],
                    argTypes: ["anyin", "anyin"],
                    argLabels: [_("source"), _("target")]
                });
            } else {
                this.formBlock({
                    args: 2,
                    defaults: [-1, _("Yertle")],
                    argTypes: ["anyin", "anyin"],
                    argLabels: [_("source"), _("target")]
                });
            }
            this.hidden = this.deprecated = true;
        }

        flow(args, logo, turtle, blk) {
            let foundTargetTurtle = false;
            if (args[0] === null || args[1] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            } else if (args[0] === -1) {
                activity.turtles.getTurtle(turtle).rename(args[1]);
                foundTargetTurtle = true;
            } else if (typeof args[0] === "number") {
                const i = Math.floor(args[0]);
                if (i >= 0 && i < activity.turtles.getTurtleCount()) {
                    activity.turtles.getTurtle(i).rename(args[1]);
                    foundTargetTurtle = true;
                }
            } else {
                for (let i = 0; i < activity.turtles.getTurtleCount(); i++) {
                    if (activity.turtles.getTurtle(i).name === args[0]) {
                        activity.turtles.getTurtle(i).rename(args[1]);
                        foundTargetTurtle = true;
                        break;
                    }
                }
            }

            if (!foundTargetTurtle) {
                if (_THIS_IS_MUSIC_BLOCKS_) {
                    activity.errorMsg(`${_("Cannot find mouse")} ${args[0]}`, blk);
                } else {
                    activity.errorMsg(`${_("Cannot find turtle")} ${args[0]}`, blk);
                }
            }
        }
    }

    class SetTurtleName2Block extends FlowBlock {
        constructor() {
            super("setturtlename2", _("set name"));
            this.setPalette("ensemble", activity);
            this.beginnerBlock(true);

            if (_THIS_IS_MUSIC_BLOCKS_) {
                this.setHelpString([
                    _("The Set-name block is used to name a mouse."),
                    "documentation",
                    null,
                    "clickhelp"
                ]);

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Mr. Mouse")]
                });
            } else {
                this.setHelpString([
                    _("The Set-name block is used to name a turtle."),
                    "documentation",
                    null,
                    "clickhelp"
                ]);

                this.formBlock({
                    args: 1,
                    argTypes: ["anyin"],
                    defaults: [_("Yertle")]
                });
            }
        }

        flow(args, logo, turtle, blk) {
            if (args[0] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            activity.turtles.getTurtle(turtle).rename(args[0]);
        }
    }

    // initialize all blocks
    const blockClasses = [
        TurtleHeapBlock,
        StopTurtleBlock,
        StartTurtleBlock,
        TurtleColorBlock,
        TurtleHeadingBlock,
        SetXYTurtleBlock,
        SetTurtleBlock,
        YTurtleBlock,
        XTurtleBlock,
        TurtleElapsedNotesBlock,
        TurtlePitchBlock,
        TurtleNoteBlock,
        TurtleNote2Block,
        TurtleSyncBlock,
        NthTurtleNameBlock,
        NumberOfTurtlesBlock,
        FoundTurtleBlock,
        NewTurtleBlock,
        TurtleNameBlock,
        SetTurtleColorBlock,
        SetTurtleNameBlock,
        SetTurtleName2Block
    ];

    blockClasses.forEach(setupBlock);
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { setupEnsembleBlocks, getTargetTurtle, _blockFindTurtle };
}
