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
   _, last, FlowBlock, ValueBlock, LeftBlock, NOINPUTERRORMSG,
   NANERRORMSG, mixedNumber, DEFAULTDELAY, StackClampBlock,
   StatusMatrix
*/

/* exported setupExtrasBlocks */

function setupExtrasBlocks(activity) {
    /**
     * Represents a FloatToStringBlock.
     * Extends LeftBlock.
     * @class
     * @extends LeftBlock
     */
    class FloatToStringBlock extends LeftBlock {
        /**
         * Creates an instance of FloatToStringBlock.
         */
        constructor() {
            super("float2string", _("fraction"));
            this.setPalette("extras", activity);
            this.setHelpString([
                `${_("Convert a float to a fraction")}: 0.5 -> 1/2`,
                "documentation",
                null,
                "float2stringhelp"
            ]);
            this.parameter = true;

            this.formBlock({
                args: 1,
                argTypes: ["anyin"]
            });
        }

        /**
         * Retrieves the argument values of the FloatToStringBlock.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {Block} blk - The block instance.
         * @param {Object} receivedArg - The received argument.
         * @returns {string} - The string representation of the converted float.
         */
        arg(logo, turtle, blk, receivedArg) {
            const cblk = activity.blocks.blockList[blk].connections[1];
            if (cblk === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return "0/1";
            } else {
                const a = logo.parseArg(logo, turtle, cblk, blk, receivedArg);
                if (typeof a === "number") {
                    return mixedNumber(a);
                }
                activity.errorMsg(NANERRORMSG, blk);
                return "0/1";
            }
        }
    }

    // Save as ... from the toolbar runs the whole program again to write its
    // notation, so the save blocks in it wait for a real run.
    const exportingNotation = logo =>
        logo.runningLilypond || logo.runningAbc || logo.runningMxml || logo.runningMIDI;

    /**
     * Represents a RecordNotationBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class RecordNotationBlock extends FlowBlock {
        /**
         * Creates an instance of RecordNotationBlock.
         */
        constructor() {
            super("recordnotation", _("record notation"));
            this.setPalette("extras", activity);
            this.setHelpString([
                _(
                    "The Record notation block captures music as it plays so that it can be saved as sheet music."
                ),
                "documentation",
                ""
            ]);
        }

        /**
         * Handles the flow of the RecordNotationBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         */
        flow(args, logo, turtle) {
            activity.turtles.ithTurtle(turtle).singer.recordingNotation = true;
        }
    }

    /**
     * Represents a SaveABCBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class SaveABCBlock extends FlowBlock {
        /**
         * Creates an instance of SaveABCBlock.
         */
        constructor() {
            super("saveabc");
            this.setPalette("extras", activity);
            this.setHelpString([
                _(
                    "The Save as ABC block saves the notes recorded with the Record notation block as an ABC file."
                ),
                "documentation",
                ""
            ]);

            this.formBlock({
                name: _("save as ABC"),
                args: 1,
                argTypes: ["textin"],
                defaults: [`${_("title")}.abc`]
            });
        }

        /**
         * Handles the flow of the SaveABCBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         */
        flow(args, logo) {
            if (exportingNotation(logo)) return;
            if (args.length === 1) {
                activity.save.afterSaveAbc(args[0]);
            }
        }
    }

    /**
     * Represents a SaveLilypondBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class SaveLilypondBlock extends FlowBlock {
        /**
         * Creates an instance of SaveLilypondBlock.
         */
        constructor() {
            super("savelilypond");
            this.setPalette("extras", activity);
            this.setHelpString([
                _(
                    "The Save as Lilypond block saves the notes recorded with the Record notation block as a Lilypond file."
                ),
                "documentation",
                ""
            ]);

            this.formBlock({
                name: _("save as Lilypond"),
                args: 1,
                argTypes: ["textin"],
                defaults: [`${_("title")}.ly`]
            });
        }

        /**
         * Handles the flow of the SaveLilypondBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         */
        flow(args, logo) {
            if (exportingNotation(logo)) return;
            if (args.length === 1) {
                activity.save.saveLilypondFromBlock(args[0]);
            }
        }
    }

    /**
     * Represents a SaveSVGBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class SaveSVGBlock extends FlowBlock {
        /**
         * Creates an instance of SaveSVGBlock.
         */
        constructor() {
            super("savesvg");
            this.setPalette("extras", activity);
            this.setHelpString([
                _("The Save as SVG block saves the mouse artwork as an SVG file."),
                "documentation",
                ""
            ]);

            this.formBlock({
                name: _("save as SVG"),
                args: 1,
                argTypes: ["textin"],
                defaults: [`${_("title")}.svg`]
            });
        }

        /**
         * Handles the flow of the SaveSVGBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {Block} blk - The block instance.
         */
        flow(args, logo, turtle, blk) {
            if (exportingNotation(logo)) return;
            if (args[0] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            if (args.length === 1) {
                if (logo.svgBackground) {
                    logo.svgOutput =
                        '<rect x="0" y="0" height="' +
                        activity.canvas.height / activity.turtleBlocksScale +
                        '" width="' +
                        activity.canvas.width / activity.turtleBlocksScale +
                        '" fill="' +
                        (getComputedStyle(document.body)
                            .getPropertyValue("--color-bg-primary")
                            .trim() || "#ffffff") +
                        '"/> ' +
                        logo.svgOutput;
                }

                activity.save.saveSVG(activity, args[0]);
            }
        }
    }

    /**
     * Represents a SaveMxmlBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class SaveMxmlBlock extends FlowBlock {
        /**
         * Creates an instance of SaveMxmlBlock.
         */
        constructor() {
            super("savemxml");
            this.setPalette("extras", activity);
            this.setHelpString([
                _(
                    "The Save as MusicXML block saves the notes recorded with the Record notation block as a MusicXML file."
                ),
                "documentation",
                ""
            ]);

            this.formBlock({
                name: _("save as MusicXML"),
                args: 1,
                argTypes: ["textin"],
                defaults: [`${_("title")}.xml`]
            });
        }

        /**
         * Handles the flow of the SaveMxmlBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         */
        flow(args, logo) {
            if (exportingNotation(logo)) return;
            if (args.length === 1) {
                activity.save.afterSaveMxml(args[0]);
            }
        }
    }

    /**
     * Represents a NoBackgroundBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class NoBackgroundBlock extends FlowBlock {
        /**
         * Creates an instance of NoBackgroundBlock.
         */
        constructor() {
            super("nobackground", _("no background"));
            this.setPalette("extras", activity);
            this.setHelpString([
                _("The No background block eliminates the background from the saved SVG output."),
                "documentation",
                "",
                "makehelp"
            ]);
        }

        /**
         * Handles the flow of the NoBackgroundBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         */
        flow(args, logo) {
            logo.svgBackground = false;
        }
    }

    /**
     * Represents a ShowBlocksBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class ShowBlocksBlock extends FlowBlock {
        /**
         * Creates an instance of ShowBlocksBlock.
         */
        constructor() {
            super("showblocks", _("show blocks"));
            this.setPalette("extras", activity);
            this.setHelpString([_("The Show blocks block shows the blocks."), "documentation", ""]);
        }

        /**
         * Handles the flow of the ShowBlocksBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         */
        flow(args, logo) {
            activity.blocks.showBlocks();
            logo.activity.showBlocksAfterRun = true;
            logo.turtleDelay = DEFAULTDELAY;
        }
    }

    /**
     * Represents a HideBlocksBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class HideBlocksBlock extends FlowBlock {
        /**
         * Creates an instance of HideBlocksBlock.
         */
        constructor() {
            super("hideblocks", _("Hide blocks").toLowerCase());
            this.setPalette("extras", activity);
            this.setHelpString([_("The Hide blocks block hides the blocks."), "documentation", ""]);
        }

        /**
         * Handles the flow of the HideBlocksBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         */
        flow(args, logo) {
            activity.blocks.hideBlocks();
            logo.activity.showBlocksAfterRun = false;
            logo.turtleDelay = 0;
        }
    }

    /**
     * Represents a VSpaceBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class VSpaceBlock extends FlowBlock {
        /**
         * Creates an instance of VSpaceBlock.
         */
        constructor() {
            super("vspace", "↓");
            this.setPalette("extras", activity);
            this.setHelpString([
                _("The Space block is used to add space between blocks."),
                "documentation",
                ""
            ]);

            this.extraWidth = -10;
            // Update the dock value for vspace
            this.updateDockValue(0, "vspaceout");
            this.updateDockValue(1, "vspacein");
        }

        /**
         * Handles the flow of the VSpaceBlock.
         */
        flow() {
            // No specific logic for flow in VSpaceBlock
        }
    }

    /**
     * Represents an HSpaceBlock.
     * Extends LeftBlock.
     * @class
     * @extends LeftBlock
     */
    class HSpaceBlock extends LeftBlock {
        /**
         * Creates an instance of HSpaceBlock.
         */
        constructor() {
            super("hspace", "←");
            this.setPalette("extras", activity);
            this.setHelpString([
                _("The Space block is used to add space between blocks."),
                "documentation",
                ""
            ]);

            this.extraWidth = -10;
            this.formBlock({
                args: 1,
                argTypes: ["anyin"],
                outType: "anyout"
            });
        }

        /**
         * Gets the argument value for HSpaceBlock.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {Block} blk - The block instance.
         * @param {Object} receivedArg - The received argument.
         * @returns {Object} - The parsed argument.
         */
        arg(logo, turtle, blk, receivedArg) {
            const cblk = activity.blocks.blockList[blk].connections[1];
            return logo.parseArg(logo, turtle, cblk, blk, receivedArg);
        }
    }

    /**
     * Represents a WaitBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class WaitBlock extends FlowBlock {
        /**
         * Creates an instance of WaitBlock.
         */
        constructor() {
            super("wait", _("wait"));
            this.setPalette("extras", activity);
            this.setHelpString([
                _("The Wait block pauses the program for a specified number of seconds."),
                "documentation",
                ""
            ]);

            this.formBlock({
                args: 1,
                defaults: [1]
            });
        }

        /**
         * Handles the flow of the WaitBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         */
        flow(args, logo, turtle) {
            const tur = activity.turtles.ithTurtle(turtle);

            if (args.length === 1) {
                // The wait is in seconds, not beats, so the music clock moves on by
                // the same time the turtle waits, whatever the tempo. A box can hold
                // the seconds as text, so read them as a number for both.
                const seconds = Number(args[0]);
                tur.singer.previousTurtleTime = tur.singer.turtleTime;
                tur.singer.turtleTime += seconds;
                tur.doWait(seconds);
            }
        }
    }

    /**
     * Represents a CommentBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class CommentBlock extends FlowBlock {
        /**
         * Creates an instance of CommentBlock.
         */
        constructor() {
            super("comment");
            this.setPalette("extras", activity);
            this.setHelpString([
                _(
                    "The Comment block prints a comment at the top of the screen when the program is running in slow mode."
                ),
                "documentation",
                ""
            ]);

            this.formBlock({
                name: _("comment"),
                args: 1,
                defaults: ["Music Blocks"],
                argTypes: ["anyin"]
            });
        }

        /**
         * Handles the flow of the CommentBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         */
        flow(args, logo, turtle) {
            if (args[0] !== null) {
                if (
                    !activity.turtles.ithTurtle(turtle).singer.suppressOutput &&
                    logo.turtleDelay > 0
                ) {
                    activity.textMsg(args[0].toString());
                }
            }
        }
    }

    /**
     * Represents a PrintBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class PrintBlock extends FlowBlock {
        /**
         * Creates an instance of PrintBlock.
         */
        constructor() {
            super("print", _("print"));
            if (activity.beginnerMode) this.setPalette("media", activity);
            else this.setPalette("extras", activity);

            this.beginnerBlock(true);

            this.setHelpString([
                _("The Print block displays text at the top of the screen."),
                "documentation",
                ""
            ]);

            this.formBlock({
                args: 1,
                defaults: ["Music Blocks"],
                argTypes: ["anyin"]
            });
        }

        /**
         * Handles the flow of the PrintBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {Block} blk - The block instance.
         */
        flow(args, logo, turtle, blk) {
            const cblk = activity.blocks.blockList[blk].connections[1];
            if (logo.inOscilloscope && cblk !== null) {
                const name = activity.blocks.blockList[cblk].value;
                let turtleIndex = -1;
                for (let i = 0; i < activity.turtles.getTurtleCount(); i++) {
                    const turtle = activity.turtles.getTurtle(i);
                    if (!turtle.inTrash) {
                        const turtleName = turtle.name;
                        if (turtleName === name) turtleIndex = i;
                    }
                }
                if (
                    turtleIndex > -1 &&
                    logo.oscilloscopeTurtles.indexOf(activity.turtles.getTurtle(turtleIndex)) < 0
                )
                    logo.oscilloscopeTurtles.push(activity.turtles.getTurtle(turtleIndex));
            } else if (logo.inMatrix) {
                logo.phraseMaker.lyricsON = true;
            } else if (!logo.inStatusMatrix) {
                if (args.length === 1) {
                    if (args[0] !== null && args[0] !== undefined) {
                        const tur = activity.turtles.ithTurtle(turtle);

                        if (!tur.singer.suppressOutput) {
                            if (activity.blocks.blockList[cblk].name === "grid") {
                                const temp = new DisplayGridBlock();
                                temp.flow(args, logo, turtle, blk);
                            } else {
                                if (tur.singer.inNoteBlock.length > 0) {
                                    tur.singer.embeddedGraphics[last(tur.singer.inNoteBlock)].push(
                                        blk
                                    );
                                } else {
                                    activity.textMsg(args[0].toString());
                                }
                            }
                        } else if (logo.runningMxml && tur.singer.inNoteBlock.length > 0) {
                            const text = args[0].toString();
                            const block = activity.blocks.blockList[blk];
                            if (text && block.isLyric === true) {
                                logo.notation.queueLyric(turtle, last(tur.singer.inNoteBlock), {
                                    number: block.lyricNumber,
                                    syllabic: block.lyricSyllabic,
                                    text:
                                        block.lyricAddedHyphen && text.endsWith("-")
                                            ? text.slice(0, -1)
                                            : text
                                });
                            } else if (text) {
                                logo.notation.notationMarkup(turtle, text);
                            }
                        } else if (logo.runningLilypond || logo.runningAbc || logo.runningMxml) {
                            if (tur.singer.inNoteBlock.length > 0) {
                                logo.notation.notationMarkup(turtle, args[0].toString());
                            }
                        }
                    }
                }
            }
        }
    }

    /**
     * Represents a DrumBlock.
     * Extends StackClampBlock.
     * @class
     * @extends StackClampBlock
     */
    class DrumBlock extends StackClampBlock {
        /**
         * Creates an instance of DrumBlock.
         */
        constructor() {
            super("drum");
            this.setCapability("collapsible");
            this.setPalette("extras", activity);
            this.setHelpString();

            this.formBlock({ name: _("start drum"), canCollapse: true });
            this.hidden = this.deprecated = true;
        }

        /**
         * Handles the flow of the DrumBlock.
         * @param {Array} args - The arguments passed to the block.
         * @returns {Array} - The result of the flow.
         */
        flow(args) {
            if (args.length === 1) return [args[0], 1];
        }
    }

    // DEPRECATED grid: now used with print block.
    /**
     * Represents a DisplayGridBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class DisplayGridBlock extends FlowBlock {
        /**
         * Creates an instance of DisplayGridBlock.
         */
        constructor() {
            super("displaygrid", _("display grid"));
            this.setPalette("extras", activity);
            this.beginnerBlock(true);

            this.setHelpString([
                _("The Display Grid Block changes the grid type"),
                "documentation",
                null
            ]);

            this.formBlock({
                args: 1,
                defaults: ["Cartesian"],
                argTypes: ["gridin"]
            });
            this.makeMacro((x, y) => [
                [0, "displaygrid", x, y, [null, 1, null]],
                [1, ["grid", { value: "Cartesian" }], 0, 0, [0]]
            ]);
            this.hidden = this.deprecated = true;
        }

        /**
         * Handles the flow of the DisplayGridBlock.
         * @param {Array} args - The arguments passed to the block.
         */
        flow(args) {
            if (!args || !args[0]) {
                args = ["Cartesian"];
            }
            const act = activity.blocks.activity;
            activity.hideGrids();
            switch (args[0]) {
                case _("Cartesian"):
                case "Cartesian":
                    act._showCartesian();
                    break;
                case _("polar"):
                case "polar":
                    act._showPolar();
                    break;
                case _("Cartesian/Polar"):
                case "Cartesian/Polar":
                    act._showPolar();
                    act._showCartesian();
                    break;
                case _("treble"):
                case "treble":
                    act._showTreble();
                    break;
                case _("grand staff"):
                case "grand staff":
                    act._showGrand();
                    break;
                case _("mezzo-soprano"):
                case "mezzo-soprano":
                    act._showSoprano();
                    break;
                case _("alto"):
                case "alto":
                    act._showAlto();
                    break;
                case _("tenor"):
                case "tenor":
                    act._showTenor();
                    break;
                case _("bass"):
                case "bass":
                    act._showBass();
                    break;
                case _("none"):
                case "none":
                    break;
            }
        }
    }

    /**
     * Represents a GridBlock.
     * Extends ValueBlock.
     * @class
     * @extends ValueBlock
     */
    class GridBlock extends ValueBlock {
        /**
         * Creates an instance of GridBlock.
         */
        constructor() {
            super("grid");
            this.setCapability("valueDrivenLabel");
            this.setCapability("discreteChoice");
            this.setPalette("extras", activity);
            this.setHelpString();
            this.formBlock({ outType: "gridout" });
        }
    }

    // NOP blocks (used as placeholders when loaded blocks not found)
    /**
     * Represents a NOPValueBlock.
     * Extends ValueBlock.
     * @class
     * @extends ValueBlock
     */
    class NOPValueBlock extends ValueBlock {
        /**
         * Creates an instance of NOPValueBlock.
         */
        constructor() {
            super("nopValueBlock", _("unknown"));
            this.setPalette("extras", activity);
            this.setHelpString();
            this.formBlock({ outType: "anyout" });
            this.hidden = true;
        }
    }

    /**
     * Represents a NOPOneArgMathBlock.
     * Extends LeftBlock.
     * @class
     * @extends LeftBlock
     */
    class NOPOneArgMathBlock extends LeftBlock {
        /**
         * Creates an instance of NOPOneArgMathBlock.
         */
        constructor() {
            super("nopOneArgMathBlock", _("unknown"));
            this.setPalette("extras", activity);
            this.setHelpString();
            this.formBlock({
                args: 1,
                argTypes: ["anyin"],
                outType: "anyout"
            });
            this.hidden = true;
        }
    }

    /**
     * Represents a NOPTwoArgMathBlock.
     * Extends LeftBlock.
     * @class
     * @extends LeftBlock
     */
    class NOPTwoArgMathBlock extends LeftBlock {
        /**
         * Creates an instance of NOPTwoArgMathBlock.
         */
        constructor() {
            super("nopTwoArgMathBlock", _("unknown"));
            this.setPalette("extras", activity);
            this.setHelpString();
            this.formBlock({
                args: 2,
                argTypes: ["anyin", "anyin"],
                outType: "anyout"
            });
            this.hidden = true;
        }
    }

    /**
     * Represents a NOPZeroArgBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class NOPZeroArgBlock extends FlowBlock {
        /**
         * Creates an instance of NOPZeroArgBlock.
         */
        constructor() {
            super("nopZeroArgBlock", _("unknown"));
            this.setPalette("extras", activity);
            this.setHelpString();
            this.hidden = true;
        }
    }

    /**
     * Represents a NOPOneArgBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class NOPOneArgBlock extends FlowBlock {
        /**
         * Creates an instance of NOPOneArgBlock.
         */
        constructor() {
            super("nopOneArgBlock", _("unknown"));
            this.setPalette("extras", activity);
            this.setHelpString();
            this.formBlock({ args: 1, argTypes: ["anyin"] });
            this.hidden = true;
        }
    }

    /**
     * Represents a NOPTwoArgBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class NOPTwoArgBlock extends FlowBlock {
        /**
         * Creates an instance of NOPTwoArgBlock.
         */
        constructor() {
            super("nopTwoArgBlock", _("unknown"));
            this.setPalette("extras", activity);
            this.setHelpString();
            this.formBlock({ args: 2, argTypes: ["anyin", "anyin"] });
            this.hidden = true;
        }
    }

    /**
     * Represents a NOPThreeArgBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class NOPThreeArgBlock extends FlowBlock {
        /**
         * Creates an instance of NOPThreeArgBlock.
         */
        constructor() {
            super("nopThreeArgBlock", _("unknown"));
            this.setPalette("extras", activity);
            this.setHelpString();
            this.formBlock({ args: 3, argTypes: ["anyin", "anyin", "anyin"] });
            this.hidden = true;
        }
    }

    /**
     * Represents a NOPFourArgBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class NOPFourArgBlock extends FlowBlock {
        /**
         * Creates an instance of NOPFourArgBlock.
         */
        constructor() {
            super("nopFourArgBlock", _("unknown"));
            this.setPalette("extras", activity);
            this.setHelpString();
            this.formBlock({
                args: 4,
                argTypes: ["anyin", "anyin", "anyin", "anyin"]
            });
            this.hidden = true;
        }
    }

    /**
     * Represents a DebuggerBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class DebuggerBlock extends FlowBlock {
        /**
         * Creates an instance of DebuggerBlock.
         */
        constructor() {
            super("debugger", _("debugger"));
            this.setPalette("extras", activity);
            this.setHelpString([
                _(
                    "The Debug block adds a debug point in your code. When reached, execution will pause and you can inspect variables."
                ),
                "documentation",
                ""
            ]);

            this.formBlock({
                name: _("debugger")
            });
        }

        /**
         * Handles the flow of the DebuggerBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {Block} blk - The block instance.
         */
        flow(args, logo, turtle, blk) {
            const mode = activity.runMode;

            // Only run debugger statement if normal playmode (final product)
            // All other run methods are for debugging only and should be used as such
            if (mode !== "slow" && mode !== "step") {
                return;
            }
            // Stop all turtles and pause execution
            activity.logo.turtleDelay = -1;
        }
    }

    new RecordNotationBlock().setup(activity);
    new SaveABCBlock().setup(activity);
    new SaveLilypondBlock().setup(activity);
    new SaveMxmlBlock().setup(activity);
    new SaveSVGBlock().setup(activity);
    new NoBackgroundBlock().setup(activity);
    new ShowBlocksBlock().setup(activity);
    new HideBlocksBlock().setup(activity);
    new FloatToStringBlock().setup(activity);
    new DrumBlock().setup(activity);
    new DisplayGridBlock().setup(activity);
    new GridBlock().setup(activity);
    new VSpaceBlock().setup(activity);
    new HSpaceBlock().setup(activity);
    new WaitBlock().setup(activity);
    new CommentBlock().setup(activity);
    new PrintBlock().setup(activity);
    new DebuggerBlock().setup(activity);
    // NOP blocks
    new NOPValueBlock().setup(activity);
    new NOPOneArgMathBlock().setup(activity);
    new NOPTwoArgMathBlock().setup(activity);
    new NOPZeroArgBlock().setup(activity);
    new NOPOneArgBlock().setup(activity);
    new NOPTwoArgBlock().setup(activity);
    new NOPThreeArgBlock().setup(activity);
    new NOPFourArgBlock().setup(activity);
}
if (typeof module !== "undefined" && module.exports) {
    module.exports = { setupExtrasBlocks };
}
