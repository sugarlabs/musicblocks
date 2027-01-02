/**
 * @file This contains the prototype of the Turtles component.
 * @author Walter Bender
 *
 * @copyright 2014-2020 Walter Bender
 * @copyright 2020 Anindya Kundu
 *
 * @license
 * This program is free software; you can redistribute it and/or
 * modify it under the terms of the The GNU Affero General Public
 * License as published by the Free Software Foundation; either
 * version 3 of the License, or (at your option) any later version.
 *
 * You should have received a copy of the GNU Affero General Public
 * License along with this library; if not, write to the Free Software
 * Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA.
 */

/*
   global createjs, platformColor, last, importMembers, setupRhythmActions, setupMeterActions,
   setupPitchActions, setupIntervalsActions, setupToneActions, setupOrnamentActions,
   setupVolumeActions, setupDrumActions, setupDictActions, _, Turtle, TURTLESVG, METRONOMESVG,
   FILLCOLORS, STROKECOLORS, getMunsellColor, DEFAULTVALUE, DEFAULTCHROMA,
   jQuery, docById, LEADING, CARTESIANBUTTON, piemenuGrid, CLEARBUTTON, COLLAPSEBUTTON,
   EXPANDBUTTON, MBOUNDARY, makeKeyboardAccessible, ManagedTimer
 */

/* exported Turtles */

// What is the scale factor when stage is shrunk?
const CONTAINERSCALEFACTOR = 4;

/**
 * Class for managing all the turtles.
 *
 * @class
 * @classdesc This is the prototype of the Turtles controller which
 * acts as a bridge between the Turtles model and the Turtles view,
 * and serves as a gateway to any external code.
 *
 * External code instantiates this class, and can access all the members
 * of TurtlesView and TurtlesModel.
 *
 * This component contains properties and controls relevant to the set
 * of all turtles like maintaining the canvases on which turtles draw.
 */
class Turtles {
    /**
     * @constructor
     */
    constructor(activity) {
        // Import members of model and view (arguments only for model)
        importMembers(this, "", [activity]);
        // Inititalize all actions related to blocks executed by Turtle objects
        this.initActions();
    }

    /**
     * Inititalizes all supporting action related classes & methods of Turtle.
     *
     * @returns {void}
     */
    initActions() {
        setupRhythmActions(this.activity);
        setupMeterActions(this.activity);
        setupPitchActions(this.activity);
        setupIntervalsActions(this.activity);
        setupToneActions(this.activity);
        setupOrnamentActions(this.activity);
        setupVolumeActions(this.activity);
        setupDrumActions(this.activity);
        setupDictActions(this.activity);
    }

    /**
     * Adds turtle to start block.
     *
     * @param {Object} startBlock - name of startBlock
     * @param {Object} infoDict - contains turtle color, shade, pensize, x, y, heading, etc.
     * @returns {void}
     */
    addTurtle(startBlock, infoDict) {
        this.add(startBlock, infoDict);
        if (this.isShrunk()) {
            const lastTurtle = this.getTurtle(this.getTurtleCount() - 1);
            lastTurtle.container.scaleX = CONTAINERSCALEFACTOR;
            lastTurtle.container.scaleY = CONTAINERSCALEFACTOR;
            lastTurtle.container.scale = CONTAINERSCALEFACTOR;
        }
    }

    /**
     * Add a new turtle for each start block.
     * Creates container for each turtle.
     *
     * @param startBlock - name of startBlock
     * @param infoDict - contains turtle color, shade, pensize, x, y, heading, etc.
     * @returns {void}
     */
    add(startBlock, infoDict) {
        if (startBlock !== null) {
            if (startBlock.value !== this.getTurtleCount()) {
                startBlock.value = this.getTurtleCount();
            }
        }

        const blkInfoAvailable =
            infoDict !== null && typeof infoDict === "object" && Object.keys(infoDict).length > 0;

        // Unique ID of turtle is time of instantiation for the first time
        const id =
            blkInfoAvailable && "id" in infoDict && infoDict["id"] !== Infinity
                ? infoDict["id"]
                : Date.now();

        const turtleName = blkInfoAvailable && "name" in infoDict ? infoDict["name"] : _("start");

        // Instantiate a new Turtle object
        const turtle = new Turtle(this.activity, id, turtleName, this, startBlock);
        // The companion that plays a mouse's "on every beat" action follows
        // that mouse (which already points to the index it is about to get).
        // Otherwise, a mouse saved as muted loads muted, and a mouse added
        // while another one is soloed is muted, so the solo goes on.
        let owner = null;
        for (let j = 0; j < this.getTurtleCount(); j++) {
            if (this.getTurtle(j).companionTurtle === this.getTurtleCount()) {
                owner = this.getTurtle(j);
                break;
            }
        }
        const soloed = this._soloTurtle;
        if (owner) {
            turtle.muted = owner.muted;
        } else if (
            (blkInfoAvailable && infoDict["muted"] === true) ||
            (soloed && !soloed.inTrash && this.turtleList.includes(soloed))
        ) {
            this._mute(turtle, true);
        }

        // Add turtle model properties and store color index for turtle
        this.addTurtleStageProps(turtle, blkInfoAvailable, infoDict);

        const turtlesStage = this.activity.stage;

        let i = this.getTurtleCount() % 10; // used for turtle (mouse) skin color
        this.pushTurtle(turtle); // add new turtle to turtle list

        if (startBlock === null) {
            // Hidden start block for when there are no start blocks
            return;
        }

        if (startBlock.name === "start") {
            this.createArtwork(turtle, i, true);
        } else {
            // Search for companion and use that turtle's colors.
            for (let j = 0; j < this.getTurtleCount(); j++) {
                if (this.getTurtle(j).companionTurtle === this.getTurtleCount() - 1) {
                    i = j % 10;
                    break;
                }
            }
            this.createArtwork(turtle, i, false);
        }

        this.createHitArea(turtle);

        /*
        ===================================================
         Add event handlers
        ===================================================
        */

        turtle.container.on("mousedown", event => {
            // stageX is in canvas pixels.
            const scale = this.activity.turtleBlocksScale * this.scale;
            const offset = {
                x: turtle.container.x - event.stageX / scale,
                y: turtle.container.y - event.stageY / scale
            };

            turtlesStage.dispatchEvent("CursorDown" + turtle.id);

            turtle.container.removeAllEventListeners("pressmove");
            turtle.container.on("pressmove", event => {
                if (this.isShrunk() || turtle.running) {
                    return;
                }

                turtle.container.x = event.stageX / scale + offset.x;
                turtle.container.y = event.stageY / scale + offset.y;
                turtle.x = this.screenX2turtleX(turtle.container.x);
                turtle.y = this.screenY2turtleY(turtle.container.y);
                this.activity.refreshCanvas();
            });
        });

        turtle.container.on("pressup", () => {
            turtlesStage.dispatchEvent("CursorUp" + turtle.id);
        });

        turtle.container.on("click", () => {
            // If turtles listen for clicks then they can be used as buttons
            turtlesStage.dispatchEvent("click" + turtle.id);
        });

        turtle.container.on("mouseover", () => {
            turtlesStage.dispatchEvent("CursorOver" + turtle.id);

            if (turtle.running || turtle._isHovered) {
                return;
            }

            turtle._isHovered = true;
            turtle._baseScale = turtle.container.scaleX;
            turtle.container.scaleX *= 1.2;
            turtle.container.scaleY = turtle.container.scaleX;
            turtle.container.scale = turtle.container.scaleX;
            this.activity.refreshCanvas();
        });

        turtle.container.on("mouseout", () => {
            turtlesStage.dispatchEvent("CursorOut" + turtle.id);

            if (!turtle._isHovered) {
                return;
            }

            turtle._isHovered = false;
            const targetScale =
                turtle._baseScale !== undefined ? turtle._baseScale : turtle.container.scaleX / 1.2;
            turtle.container.scaleX = targetScale;
            turtle.container.scaleY = targetScale;
            turtle.container.scale = targetScale;
            this.activity.refreshCanvas();
        });

        document.getElementById("loader").className = "";

        this.addTurtleGraphicProps(turtle, blkInfoAvailable, infoDict);
        this.activity.refreshCanvas();
    }

    /**
     * Toggles 'running' boolean value for all turtles.
     *
     * @returns {void}
     */
    markAllAsStopped() {
        for (let i = 0; i < this.getTurtleCount(); i++) {
            const turtle = this.getTurtle(i);
            turtle.running = false;
            // Stop's clearAll() cancels managed timers, including a pending blink's
            // "show the turtle again", so restore visibility explicitly.
            turtle.stopBlink();
        }

        this.activity.refreshCanvas();
    }

    /**
     * Mutes or unmutes a mouse. A muted mouse still runs and keeps time, so it
     * stays in step with the others, but its notes and drums are not heard.
     * Its Start block is drawn faded.
     *
     * @param {Object} turtle - Turtle object
     * @param {Boolean} muted
     * @returns {void}
     */
    setMuted(turtle, muted) {
        this._mute(turtle, muted);
        // Muting by hand ends a solo, so the next Solo solos again.
        this._soloTurtle = null;
    }

    /**
     * @private
     * @param {Object} turtle - Turtle object
     * @param {Boolean} muted
     * @returns {void}
     */
    _mute(turtle, muted) {
        turtle.muted = muted;
        // The companion that plays this mouse's "on every beat" action follows
        // it. Read the list directly, since getTurtle() throws for a bad index.
        const companion = this.turtleList?.[turtle.companionTurtle];
        if (companion) {
            companion.muted = muted;
        }
        const startBlock = turtle.startBlock;
        if (startBlock?.container && ["start", "drum"].includes(startBlock.name)) {
            startBlock.container.alpha = muted ? 0.5 : 1;
        }
        this.activity.refreshCanvas();
    }

    /**
     * @private
     * @param {Object} turtle - Turtle object
     * @returns {Boolean} Whether this is the companion that plays another
     *     mouse's "on every beat" action.
     */
    _isCompanion(turtle) {
        const index = this.turtleList.indexOf(turtle);
        return index !== -1 && this.turtleList.some(other => other.companionTurtle === index);
    }

    /**
     * @param {Object} turtle - Turtle object
     * @returns {Boolean} Whether this mouse was soloed and nothing was muted by hand since.
     */
    isSoloed(turtle) {
        return this._soloTurtle === turtle;
    }

    /**
     * Solo: hears only this mouse by muting every other one. Soloing the same
     * mouse again unmutes them all.
     *
     * @param {Object} turtle - Turtle object
     * @returns {void}
     */
    toggleSolo(turtle) {
        const unsolo = this.isSoloed(turtle);
        this._mute(turtle, false);
        // Companions are muted and unmuted with their mouse.
        for (const other of this.turtleList) {
            if (other !== turtle && !other.inTrash && !this._isCompanion(other)) {
                this._mute(other, !unsolo);
            }
        }
        this._soloTurtle = unsolo ? null : turtle;
    }

    // ================================ MODEL =================================
    // ========================================================================

    /**
     * @param {Object} stage
     */
    set masterStage(stage) {
        this._masterStage = stage;
    }

    /**
     * @returns {Object} - master stage object
     */
    get masterStage() {
        return this._masterStage;
    }

    /**
     * @param {Object} stage
     */
    set stage(stage) {
        this._stage = stage;
        this._stage.addChild(this._borderContainer);
    }

    /**
     * @returns {Object} - stage object
     */
    get stage() {
        return this._stage;
    }

    /**
     * @param {Object} canvas
     */
    set canvas(canvas) {
        this._canvas = canvas;
    }

    /**
     * @return {Object} canvas object
     */
    get canvas() {
        return this._canvas;
    }

    /**
     * @returns {Object} border container object
     */
    get borderContainer() {
        return this._borderContainer;
    }

    /**
     * @param {Function} hideMenu - hide auxiliary menu
     */
    set hideMenu(hideMenu) {
        this._hideMenu = hideMenu;
    }

    /**
     * @returns {Function} hide auxiliary menu
     */
    get hideMenu() {
        return this._hideMenu;
    }

    /**
     * @param {Function} doClear - reset canvas and turtles
     */
    set doClear(doClear) {
        this._doClear = doClear;
    }

    /**
     * @returns {Function} reset canvas and turtles
     */
    get doClear() {
        return this._doClear;
    }

    /**
     * @param {Function} hideGrids - hide canvas gridwork
     */
    set hideGrids(hideGrids) {
        this._hideGrids = hideGrids;
    }

    /**
     * @returns {Function} hide canvas gridwork
     */
    get hideGrids() {
        return this._hideGrids;
    }

    /**
     * @param {Function} doGrid - show canvas gridwork
     */
    set doGrid(doGrid) {
        this._doGrid = doGrid;
    }

    /**
     * @returns {Function} show canvas gridwork
     */
    get doGrid() {
        return this._doGrid;
    }

    /**
     * @returns {Object[]} list of Turtle objects
     */
    get turtleList() {
        return this._turtleList;
    }

    // ================================ VIEW ==================================
    // ========================================================================

    /**
     * @returns {Number} scale factor
     */
    get scale() {
        return this._scale;
    }

    /**
     * @returns {Number} screen above the drawing, in CSS pixels
     */
    get topMargin() {
        return this._topMargin;
    }

    /**
     * @returns {Number} screen above and below the drawing, in CSS pixels
     */
    get marginHeight() {
        return this._topMargin + this._bottomMargin;
    }
}

/**
 * Class pertaining to Turtles Model.
 *
 * @class
 * @classdesc This is the prototype of the Model for the Turtles component.
 * It should store the data structures that control behavior of the model,
 * and the methods to interact with them.
 */
Turtles.TurtlesModel = class {
    /**
     * @constructor
     */
    constructor(activity) {
        this.activity = activity;
        this._masterStage = null; // createjs stage
        this._stage = null; // createjs container for turtle

        this._canvas = null; // DOM canvas element

        // These functions are directly called by TurtlesView
        this._hideMenu = null; // function to hide aux menu
        this._doClear = null; // function to clear the canvas
        this._hideGrids = null; // function to hide all grids
        this._doGrid = null; // function that renders Cartesian/Polar
        //  grids and changes button labels

        // createjs border container
        this._borderContainer = new createjs.Container();

        this._masterStage = this.activity.stage;
        this._stage = this.activity.turtleContainer;
        this._stage.addChild(this._borderContainer);
        this._canvas = this.activity.canvas;
        this._hideMenu = this.activity.hideAuxMenu;
        this._hideGrids = this.activity.hideGrids;
        this._doGrid = this.activity._doCartesianPolar;

        // List of all of the turtles, one for each start block
        this._turtleList = [];
    }

    /**
     * Initializes the turtleList with a given list of turtles.
     *
     * @param {Array} turtles - Array of turtle objects to initialize the list.
     * @returns {void}
     */
    initializeTurtleList(turtles) {
        this._turtleList = turtles;
    }

    /**
     * Returns the turtle at the specified index.
     *
     * @param {Number} index - The index of the turtle to retrieve.
     * @returns {Object} The turtle object at the specified index.
     */
    getTurtle(index) {
        const turtle = this._turtleList[index];
        if (!turtle) {
            throw new Error(`Turtle ${index} not found`);
        }
        return turtle;
    }

    /**
     * Returns the number of turtles in the turtleList.
     *
     * @returns {Number} The number of turtles.
     */
    getTurtleCount() {
        return this._turtleList.length;
    }

    /**
     * Save the Turtle object to the TurtleList.
     *
     * @returns {void}
     * @param {Object} turtle
     */
    pushTurtle(turtle) {
        if (!this._turtleList.includes(turtle)) this._turtleList.push(turtle);
    }

    /**
     * Returns the index of the turtle in the turtleList.
     *
     * @param {Object} turtle
     * @returns {Number} index
     */
    getIndexOfTurtle(turtle) {
        return this._turtleList.indexOf(turtle);
    }

    /**
     * Removes the turtle at the specified index from the turtleList.
     *
     * @param {Number} index - The index of the turtle to remove.
     * @returns {void}
     */
    removeTurtle(index) {
        if (index >= 0 && index < this._turtleList.length) {
            const turtle = this._turtleList[index];

            // Clear any active intervals/timeouts to prevent memory leaks
            turtle.everyBeatActive = false;
            turtle.everyBeatSyncPending = false;
            if (turtle.interval !== undefined) {
                const intervalId = turtle.interval;
                clearInterval(intervalId);
                turtle.interval = undefined;
            }
            if (turtle.everyBeatTimeout !== undefined) {
                clearTimeout(turtle.everyBeatTimeout);
                turtle.everyBeatTimeout = undefined;
            }
            if (turtle.everyBeatPendingSyncTimeout !== undefined) {
                clearTimeout(turtle.everyBeatPendingSyncTimeout);
                turtle.everyBeatPendingSyncTimeout = undefined;
            }

            // Reject image loads still in flight and release an active GIF
            // before its image container is detached from the stage.
            if (typeof turtle._imageRequestId === "number") {
                turtle._imageRequestId += 1;
            }
            if (typeof turtle._stopActiveGif === "function") {
                turtle._stopActiveGif();
            }

            // addTurtle() attaches three children to the stage for every
            // turtle: imageContainer, penstrokes and container. Detach them
            // here, otherwise a removed turtle keeps costing a display-list
            // walk on every frame and cannot be garbage collected. Anything
            // the turtle drew or displayed also stays on screen.
            const turtlesStage = this._stage;
            if (turtlesStage) {
                for (const child of [turtle.imageContainer, turtle.penstrokes, turtle.container]) {
                    if (child) {
                        turtlesStage.removeChild(child);
                    }
                }
            }

            for (const remainingTurtle of this._turtleList) {
                if (remainingTurtle === turtle || remainingTurtle.companionTurtle === undefined) {
                    continue;
                }

                if (remainingTurtle.companionTurtle === index) {
                    delete remainingTurtle.companionTurtle;
                } else if (remainingTurtle.companionTurtle > index) {
                    remainingTurtle.companionTurtle -= 1;
                }
            }

            this._turtleList.splice(index, 1);
        }
    }

    /**
     * Adds createjs related properties of turtles and turtlesStage.
     *
     * @param {Object} turtle
     * @param {Boolean} blkInfoAvailable
     * @param {Object} infoDict
     * @returns {void}
     */
    addTurtleStageProps(turtle, blkInfoAvailable, infoDict) {
        // Add x- and y- coordinates
        if (blkInfoAvailable) {
            if ("xcor" in infoDict) {
                turtle.x = infoDict["xcor"];
            }
            if ("ycor" in infoDict) {
                turtle.y = infoDict["ycor"];
            }
        }

        const turtlesStage = this._stage;

        // Each turtle needs its own canvas
        turtle.imageContainer = new createjs.Container();
        turtlesStage.addChild(turtle.imageContainer);
        turtle.penstrokes = new createjs.Bitmap();
        turtlesStage.addChild(turtle.penstrokes);

        turtle.container = new createjs.Container();
        turtlesStage.addChild(turtle.container);
        turtle.container.x = this.turtleX2screenX(turtle.x);
        turtle.container.y = this.turtleY2screenY(turtle.y);
    }

    /**
     * Creates sensor area for Turtle body.
     *
     * @param {*} turtle - Turtle object
     * @returns {void}
     */
    createHitArea(turtle) {
        const hitArea = new createjs.Shape();
        hitArea.graphics.beginFill("#FFF").drawEllipse(-27, -27, 55, 55);
        hitArea.x = 0;
        hitArea.y = 0;
        turtle.container.hitArea = hitArea;
    }

    /**
     * Adds graphic specific properties of Turtle object.
     *
     * @param {Object} turtle
     * @param {Boolean} blkInfoAvailable
     * @param {Object} infoDict
     * @returns {void}
     */
    addTurtleGraphicProps(turtle, blkInfoAvailable, infoDict) {
        requestAnimationFrame(() => {
            if (blkInfoAvailable) {
                if ("heading" in infoDict) {
                    turtle.painter.doSetHeading(infoDict["heading"]);
                }

                if ("pensize" in infoDict) {
                    turtle.painter.doSetPensize(infoDict["pensize"]);
                }

                // Setting the color also sets the shade and grey that go with it, so
                // restore the color first and the saved grey and shade after it.
                if ("color" in infoDict) {
                    turtle.painter.doSetColor(infoDict["color"]);
                }

                if ("grey" in infoDict) {
                    turtle.painter.doSetChroma(infoDict["grey"]);
                }

                if ("shade" in infoDict) {
                    turtle.painter.doSetValue(infoDict["shade"]);
                }

                if ("name" in infoDict) {
                    turtle.rename(infoDict["name"]);
                }
            }
        });
    }

    /**
     * Returns boolean value depending on whether turtle is running.
     *
     * @return {Boolean} - running
     */
    running() {
        const turtleCount = this.getTurtleCount();
        for (let i = 0; i < turtleCount; i++) {
            if (this.getTurtle(i).running) {
                return true;
            }
        }
        return false;
    }

    /**
     * @param {Number} i - index number
     * @returns {Object} ith Turtle object
     */
    ithTurtle(i) {
        return this.getTurtle(i);
    }

    /**
     * @param {Number} i - index number
     * @returns index number of companion turtle or i
     */
    companionTurtle(i) {
        const turtleCount = this.getTurtleCount();
        for (let t = 0; t < turtleCount; t++) {
            if (this.getTurtle(t).companionTurtle === i) {
                return t;
            }
        }
        return i;
    }

    /**
     * The turtles a user can address as mice, in list order: every turtle
     * except those in the trash and the companion turtles that play another
     * mouse's "on every beat" action. Mouse count and nth mouse name both
     * read this list, so the nth name always exists for n up to the count.
     *
     * @returns {Object[]} countable turtles
     */
    getCountableTurtles() {
        const totalTurtles = this.getTurtleCount();
        const firstClaimer = new Int32Array(totalTurtles).fill(-1);

        for (let t = 0; t < totalTurtles; t++) {
            const c = this.getTurtle(t).companionTurtle;
            if (c !== undefined && firstClaimer[c] === -1) {
                firstClaimer[c] = t;
            }
        }

        const countable = [];
        for (let t = 0; t < totalTurtles; t++) {
            const comp = firstClaimer[t] !== -1 ? firstClaimer[t] : t;
            if (comp === t && !this.getTurtle(t).inTrash) {
                countable.push(this.getTurtle(t));
            }
        }
        return countable;
    }

    /**
     * @returns number of turtles
     * (excluding turtles in the trash and companion turtles)
     */
    turtleCount() {
        return this.getCountableTurtles().length;
    }
};

/**
 * Class pertaining to Turtles View.
 *
 * @class
 * @classdesc This is the prototype of the View for the Turtles component.
 * It should make changes to the view, while using members of the Model
 * through Turtles (controller). An action may require updating the state
 * (of the Model), which it can do by calling methods of the Model, also
 * through Turtles (controller).
 */

Turtles.TurtlesView = class {
    /**
     * @constructor
     */
    constructor() {
        this._scale = 1.0; // scale factor in [0, 1]
        this._topMargin = 0; // screen above the drawing, in CSS pixels
        this._bottomMargin = 0; // screen below the drawing, in CSS pixels
        this._w = 1200; // stage width
        this._h = 900; // stage height

        this._isShrunk = false; // whether canvas is collapsed

        this._expandedBoundary = null; // The boundary when the canvas is expanded
        this._collapsedBoundary = null; // The boundry when the canvas is collapsed
        this._expandButton = null; // Button to expand the canvas
        this._collapseButton = null; // Button to collapse the canvas
        this._clearButton = null; // Button to clear the canvas
        this.gridButton = null; // Button to select the grid style
        this.collapse = null; // Function to collapse the canvas
        this.expand = null; // Function to expand the canvas

        // canvas background color
        this._backgroundColor = platformColor.background;

        this._locked = false; // whether the canvas is locked
        this._queue = []; // temporarily stores [w, h, scale]
        this._boundaryBuildId = 0; // generation counter to invalidate superseded builds
        this._resizeTimeout = null; // debounce timer for canvas resize boundary rebuilds
        if (typeof ManagedTimer !== "undefined") {
            this._timerManager = new ManagedTimer();
        } else if (typeof require !== "undefined") {
            try {
                const ManagedTimerCtor = require("./utils/ManagedTimer");
                this._timerManager = new ManagedTimerCtor();
            } catch (e) {
                this._timerManager = null;
            }
        } else {
            this._timerManager = null;
        }

        this.currentGrid = null; // currently selected grid

        // Debounce timer for resize events
        this._resizeTimer = null;

        // Attach a debounced event listener to the 'resize' event
        // This prevents rapid-fire resize calculations that can cause
        // crashes when toggling DevTools or switching tabs.
        window.addEventListener("resize", () => {
            if (this._resizeTimer) {
                clearTimeout(this._resizeTimer);
            }

            this._resizeTimer = setTimeout(() => {
                // Skip dimension updates when the tab is hidden
                // (canvas reports 0x0 in background tabs)
                if (document.hidden) {
                    return;
                }

                // Call the updateDimensions function when resizing occurs
                const screenWidth =
                    window.innerWidth ||
                    document.documentElement.clientWidth ||
                    document.body.clientWidth;
                const screenHeight =
                    window.innerHeight ||
                    document.documentElement.clientHeight ||
                    document.body.clientHeight;

                // Guard against zero or invalid dimensions
                if (screenWidth <= 0 || screenHeight <= 0) {
                    return;
                }

                // Set a scaling factor to adjust the dimensions based on the screen size
                const scale = Math.min(screenWidth / 1200, screenHeight / 900);

                // Calculate the new dimensions
                const newWidth = Math.round(1200 * scale);
                const newHeight = Math.round(900 * scale);

                // Update the dimensions
                this._w = newWidth;
                this._h = newHeight;
            }, 150);
        });
    }

    /**
     * Sets the scale of the turtle canvas, on top of the scale that fits the
     * drawing to the screen.
     *
     * @param {Number} scale - scale factor in [0, 1]
     * @returns {void}
     */
    setStageScale(scale) {
        this.stage.scaleX = scale * this._scale;
        this.stage.scaleY = scale * this._scale;
        this.activity.refreshCanvas();
    }

    /**
     * Scales the canvas.
     *
     * @param {Number} w - width
     * @param {Number} h - height
     * @param {Number} scale - scale factor in [0, 1]
     * @param {Number} top - screen above the drawing, in CSS pixels
     * @param {Number} bottom - screen below the drawing, in CSS pixels
     * @returns {void}
     */
    doScale(w, h, scale, top = 0, bottom = 0) {
        if (this._locked) {
            this._queue = [w, h, scale, top, bottom];
        } else {
            this._queue = [];
            // Keep the zoom of a collapsed drawing.
            const zoom = this.stage.scaleX / this._scale;
            this._scale = scale;
            this._w = w / scale;
            this._h = (h - top - bottom) / scale;
            this.setStageScale(zoom);

            // A collapsed drawing stays where it is.
            if (!this._isShrunk) {
                this.deltaY(top - this._topMargin);
            }
            this._topMargin = top;
            this._bottomMargin = bottom;

            // The same position in the drawing is now another one on the stage.
            for (let i = 0; i < this.getTurtleCount(); i++) {
                const turtle = this.getTurtle(i);
                turtle.container.x = this.turtleX2screenX(turtle.x);
                turtle.container.y = this.turtleY2screenY(turtle.y);
            }
        }

        this.makeBackground();
    }

    /**
     * @returns {Boolean} - whether canvas is collapsed
     */
    isShrunk() {
        return this._isShrunk;
    }

    /**
     * @param {String} text
     * @returns {void}
     */
    setGridLabel(text) {
        this._gridLabel = text;
    }

    /**
     * Changes body background in DOM to current colour.
     *
     * @param {Number} index - Turtle index in turtleList
     * @returns {void}
     */
    setBackgroundColor(index) {
        const color =
            index === -1 ? platformColor.background : this.getTurtle(index).painter.canvasColor;
        this._backgroundColor = color;
        this.makeBackground();
        this.activity.refreshCanvas();
    }

    /**
     * Adds y offset to stage.
     *
     * @param {Number} dy - delta y
     * @returns {void}
     */
    deltaY(dy) {
        this.stage.y += dy;
    }

    /**
     * Canvas size in CSS pixels (stage units). The canvas has turtleBlocksScale
     * (devicePixelRatio) pixels per CSS pixel.
     *
     * @private
     * @returns {Number}
     */
    _canvasWidth() {
        return this.canvas.width / (this.activity.turtleBlocksScale || 1);
    }

    /**
     * @private
     * @returns {Number} canvas height in CSS pixels (stage units)
     */
    _canvasHeight() {
        return this.canvas.height / (this.activity.turtleBlocksScale || 1);
    }

    /**
     * Invert y coordinate.
     *
     * @private
     * @param {Number} y - y coordinate
     * @returns {Number} inverted y coordinate
     */
    _invertY(y) {
        return (this._canvasHeight() - this.marginHeight) / (2.0 * this._scale) - y;
    }

    /**
     * Convert on screen x coordinate to turtle x coordinate.
     *
     * @param {Number} x - screen x coordinate
     * @returns {Number} turtle x coordinate
     */
    screenX2turtleX(x) {
        return x - this._canvasWidth() / (2.0 * this._scale);
    }

    /**
     * Convert on screen y coordinate to turtle y coordinate.
     *
     * @param {Number} y - screen y coordinate
     * @returns {Number} turtle y coordinate
     */
    screenY2turtleY(y) {
        return this._invertY(y);
    }

    /**
     * Convert turtle x coordinate to on screen x coordinate.
     *
     * @param {Number} x - turtle x coordinate
     * @returns {Number} screen x coordinate
     */
    turtleX2screenX(x) {
        return this._canvasWidth() / (2.0 * this._scale) + x;
    }

    /**
     * Convert turtle y coordinate to on screen y coordinate.
     *
     * @param {Number} y - turtle y coordinate
     * @returns {Number} screen y coordinate
     */
    turtleY2screenY(y) {
        return this._invertY(y);
    }

    /**
     * Creates the artwork for the turtle (mouse) 's skin.
     *
     * @param {Object} turtle
     * @param {Number} i
     * @returns {void}
     */
    createArtwork(turtle, i, useTurtleArtwork) {
        let artwork = useTurtleArtwork ? TURTLESVG : METRONOMESVG;
        artwork = artwork
            .replace(/fill_color/g, FILLCOLORS[i])
            .replace(/stroke_color/g, STROKECOLORS[i]);

        turtle.makeTurtleBitmap(artwork, this.activity, useTurtleArtwork);

        turtle.painter.color = i * 10;
        turtle.painter.canvasColor = getMunsellColor(
            turtle.painter.color,
            DEFAULTVALUE,
            DEFAULTCHROMA
        );
    }

    /**
     * Makes background for canvas: clears containers, renders buttons.
     *
     * @param setCollapsed - specify whether the background should be collapsed
     */
    makeBackground(setCollapsed) {
        const activity = this.activity;
        const getTopButtonY = () => 70 + LEADING + 6 + activity.toolbarHeight;
        // _w is in units of the drawing, the buttons are placed in CSS pixels.
        const getScreenWidth = () => this._w * this._scale;

        const _doCollapse = setCollapsed === undefined ? false : setCollapsed;

        const borderContainer = this.borderContainer;

        // Remove any old background containers
        borderContainer.removeAllChildren();

        // Update the canvas background color
        const canvas = this.canvas;
        if (canvas) {
            canvas.style.backgroundColor = this._backgroundColor;
        }

        const turtlesStage = this.stage;
        // We put the buttons on the stage so they will be on top

        const _makeButton = (svg, object, x, y) => {
            const container = document.createElement("div");
            container.setAttribute("id", "" + object.name);
            container.setAttribute("class", "tooltipped");
            container.setAttribute("data-tooltip", object.label);
            container.setAttribute("data-position", "bottom");
            makeKeyboardAccessible(container, object.label || object.name || "Canvas button");
            if (typeof container.addEventListener === "function") {
                container.addEventListener("keydown", event => {
                    const isEscape = event.key === "Escape" || event.key === "Esc";
                    if (!isEscape) return;

                    event.preventDefault();
                    event.stopPropagation();
                    if (
                        typeof window !== "undefined" &&
                        window._focusCycleManager &&
                        typeof window._focusCycleManager.exitKeyboardNavigation === "function"
                    ) {
                        window._focusCycleManager.exitKeyboardNavigation();
                    }
                    container.blur?.();
                });
            }
            window.jQuery(".tooltipped").tooltip({
                html: true,
                delay: 100
            });

            container.onmouseover = () => {
                if (!activity.loading) {
                    document.body.style.cursor = "pointer";
                    container.style.transition = "0.1s ease-out";
                    container.style.transform = "scale(1.15)";
                }
            };

            container.onmouseout = () => {
                if (!activity.loading) {
                    document.body.style.cursor = "default";
                    container.style.transition = "0.15s ease-out";
                    container.style.transform = "scale(1)";
                }
            };
            const img = new Image();
            img.src = "data:image/svg+xml;base64," + window.btoa(base64Encode(svg));
            img.setAttribute("alt", object.label || object.name || "Canvas button");

            // Batch DOM reads before writes to avoid forced synchronous layout
            const rightPos = document.body.clientWidth - x;
            container.appendChild(img);
            container.setAttribute(
                "style",
                "position: absolute; right:" + rightPos + "px;  top: " + y + "px;"
            );
            docById("buttoncontainerTOP").appendChild(container);
            return container;
        };

        /**
         * Setup dragging of smaller canvas .
         */
        const dragCanvas = () => {
            let offset;
            turtlesStage.removeAllEventListeners("pressmove");
            turtlesStage.removeAllEventListeners("mousedown");
            // stageX is in canvas pixels; turtlesStage is placed in stage units.
            // Read the ratio per drag: the window may have moved to another screen.
            let ratio = 1;
            turtlesStage.on("mousedown", event => {
                ratio = this.activity.turtleBlocksScale || 1;
                offset = {
                    y: event.stageY / ratio - turtlesStage.y,
                    x: event.stageX / ratio - turtlesStage.x
                };
            });
            turtlesStage.on("pressmove", event => {
                const x = event.stageX / ratio - offset.x;
                const y = event.stageY / ratio - offset.y;
                turtlesStage.x = Math.max(0, Math.min((getScreenWidth() * 3) / 4, x));
                turtlesStage.y = Math.max(55, Math.min((this._h * this._scale * 3) / 4, y));
                activity.refreshCanvas();
            });
        };

        /**
         * Hides the auxiliary toolbar and refreshes widget window geometry.
         *
         * @returns {void}
         */
        const __hideAuxToolbar = () => {
            const auxToolbar = docById("aux-toolbar");

            if (auxToolbar.style.display !== "block") return;

            const menuIcon = docById("menu");
            auxToolbar.style.display = "none";
            menuIcon.textContent = "menu";
            docById("toggleAuxBtn").classList.remove("blue", "darken-1");

            if (window.widgetWindows && typeof window.widgetWindows._handleResize === "function") {
                window.widgetWindows._handleResize();
            }
        };

        /**
         * Toggles visibility of menu and grids.
         * Scales down all 'turtles' in turtleList.
         * Removes the stage and adds it back at the top.
         */
        const __collapse = () => {
            this.hideMenu();
            this.activity.hideGrids();
            this.setStageScale(0.25);
            this._collapsedBoundary.visible = true;
            this._expandedBoundary.visible = false;
            turtlesStage.x = (getScreenWidth() * 3) / 4 - 10;
            turtlesStage.y = 55 + LEADING + 6;
            this._isShrunk = true;

            for (let i = 0; i < this.getTurtleCount(); i++) {
                const turtle = this.getTurtle(i);
                turtle.container.scaleX = CONTAINERSCALEFACTOR;
                turtle.container.scaleY = CONTAINERSCALEFACTOR;
                turtle.container.scale = CONTAINERSCALEFACTOR;
            }

            // remove the stage and add it back at the top
            this.masterStage.removeChild(turtlesStage);
            this.masterStage.addChild(turtlesStage);
            dragCanvas();

            this.activity.refreshCanvas();
        };

        /**
         * Makes 'cartesian' button by initailising 'CARTESIANBUTTON' SVG.
         * Assigns click listener function to doGrid() method.
         */
        const __makeGridButton = () => {
            this.gridButton = _makeButton(
                CARTESIANBUTTON,
                {
                    name: "Grid",
                    label: _("Grid")
                },
                getScreenWidth() - 10 - 3 * 55,
                getTopButtonY()
            );
            if (this.gridButton !== null) {
                this.gridButton.style.visibility = this._isShrunk ? "hidden" : "visible";
            }
            const that = this;
            this.gridButton.onclick = () => {
                piemenuGrid(that.activity);
            };
        };

        const __makeClearButton = () => {
            // Create the Clear button using the existing _makeButton helper
            this._clearButton = _makeButton(
                CLEARBUTTON,
                {
                    name: "Clear",
                    label: _("Clear")
                },
                getScreenWidth() - 5 - 2 * 55,
                getTopButtonY()
            );

            // Assign click listener to the Clear button
            this._clearButton.onclick = () => {
                this.activity._allClear();
            };
        };

        /**
         * Makes collapse button by initailising 'COLLAPSEBUTTON' SVG.
         * Assigns click listener function to call __collapse() method.
         */
        const __makeCollapseButton = () => {
            this._collapseButton = _makeButton(
                COLLAPSEBUTTON,
                {
                    name: "Collapse",
                    label: _("Collapse")
                },
                getScreenWidth() - 55,
                getTopButtonY()
            );
            if (this._collapseButton !== null) {
                this._collapseButton.style.visibility = this._isShrunk ? "hidden" : "visible";
            }

            this._collapseButton.onclick = () => {
                __hideAuxToolbar();
                this._expandButton.style.visibility = "visible";
                this._collapseButton.style.visibility = "hidden";
                this.activity.helpfulWheelItems.forEach(ele => {
                    if (ele.label === "Expand") {
                        ele.display = true;
                    } else if (ele.label === "Collapse") {
                        ele.display = false;
                    } else if (ele.label === "Grid") {
                        ele.display = false;
                    }
                });
                __collapse();
            };
        };

        this.collapse = () => {
            __hideAuxToolbar();

            this._expandButton.style.visibility = "visible";
            this._collapseButton.style.visibility = "hidden";
            this.gridButton.style.visibility = "hidden";
            this.activity.helpfulWheelItems.forEach(ele => {
                if (ele.label === "Expand") {
                    ele.display = true;
                } else if (ele.label === "Collapse") {
                    ele.display = false;
                } else if (ele.label === "Grid") {
                    ele.display = false;
                }
            });
            __collapse();

            if (this.activity.closeHelpfulWheel()) {
                this.activity.__tick();
            }
        };

        /**
         * Makes expand button by initailising 'EXPANDBUTTON' SVG.
         * Assigns click listener function to remove stage and add it at posiion 0.
         */
        const __makeExpandButton = () => {
            this._expandButton = _makeButton(
                EXPANDBUTTON,
                {
                    name: "Expand",
                    label: _("Expand")
                },
                getScreenWidth() - 55,
                getTopButtonY()
            );
            if (this._expandButton !== null) {
                this._expandButton.style.visibility = this._isShrunk ? "visible" : "hidden";
            }

            this._expandButton.onclick = () => {
                this.expand();
            };
        };

        this.expand = () => {
            __hideAuxToolbar();
            this.hideMenu();
            this.setStageScale(1.0);
            this._expandedBoundary.visible = true;
            this.gridButton.style.visibility = "visible";
            this._collapseButton.style.visibility = "visible";
            this._expandButton.style.visibility = "hidden";
            this.activity.helpfulWheelItems.forEach(ele => {
                if (ele.label === "Expand") {
                    ele.display = false;
                } else if (ele.label === "Collapse") {
                    ele.display = true;
                } else if (ele.label === "Grid") {
                    ele.display = true;
                }
            });
            this._collapsedBoundary.visible = false;
            turtlesStage.removeAllEventListeners("pressmove");
            turtlesStage.removeAllEventListeners("mousedown");

            turtlesStage.x = 0;
            turtlesStage.y = this._topMargin;
            this._isShrunk = false;

            for (let i = 0; i < this.getTurtleCount(); i++) {
                const turtle = this.getTurtle(i);
                turtle.container.scaleX = 1;
                turtle.container.scaleY = 1;
                turtle.container.scale = 1;
            }

            this._clearButton.scaleX = 1;
            this._clearButton.scaleY = 1;
            this._clearButton.scale = 1;
            this._clearButton.x = this._w - 5 - 2 * 55;

            if (this.gridButton !== null) {
                this.gridButton.scaleX = 1;
                this.gridButton.scaleY = 1;
                this.gridButton.scale = 1;
                this.gridButton.x = this._w - 10 - 3 * 55;
                this.gridButton.visible = true;
            }

            // Restore the previously selected grid
            if (this.currentGrid !== null) {
                this.activity.turtles.doGrid(0);
            }

            // remove the stage and add it back in position 0
            this.masterStage.removeChild(turtlesStage);
            this.masterStage.addChildAt(turtlesStage, 0);

            if (this.activity.closeHelpfulWheel()) {
                this.activity.__tick();
            }
        };

        /**
         * initializes all Buttons.
         */
        const __makeAllButtons = () => {
            let second = false;
            if (docById("buttoncontainerTOP")) {
                // "remove" is the only teardown Materialize recognises. It
                // deletes the tooltip nodes and unbinds the hover handlers,
                // which matters because the buttons below are about to be
                // destroyed and would otherwise leave their tooltip nodes
                // orphaned in the body. Every tooltipped element is
                // re-initialised at the end of this function.
                window.jQuery(".tooltipped").tooltip("remove");
                docById("buttoncontainerTOP").parentElement.removeChild(
                    docById("buttoncontainerTOP")
                );
                second = true;
            }
            const cont = document.createElement("div");
            document.body.appendChild(cont);
            // showContents() reveals only the buttons that exist when the loading screen goes away.
            const loaded = docById("load-container")?.style.display === "none";
            cont.style.display = second || loaded ? "block" : "none";
            cont.setAttribute("id", "buttoncontainerTOP");
            __makeCollapseButton();
            __makeExpandButton();
            __makeClearButton();
            __makeGridButton();
            jQuery
                .noConflict()(".tooltipped")
                .each(function () {
                    window.jQuery(this).tooltip({
                        html: true,
                        delay: 100
                    });
                });
            this._locked = false;
            if (this._queue && this._queue.length === 5 && typeof this.doScale === "function") {
                const [w, h, scale, top, bottom] = this._queue;
                this._queue = [];
                this.doScale(w, h, scale, top, bottom);
            }
        };

        /**
         * Makes second boundary for graphics (mouse) container by initialising 'MBOUNDARY' SVG.
         */

        const handleCanvasResize = () => {
            // Get the new canvas width and height after resizing
            const newCanvasWidth = window.innerWidth;
            const newCanvasHeight = window.innerHeight;

            // Update the canvas dimensions
            this._w = newCanvasWidth / this._scale;
            this._h = (newCanvasHeight - this.marginHeight) / this._scale;

            // Calculate new SVG container dimensions
            // const dx = newCanvasWidth - 20;
            // const dy = newCanvasHeight - 55 - LEADING;
            this.activity.refreshCanvas();
        };

        const __makeBoundary2 = buildId => {
            const img = new Image();
            img.onload = () => {
                if (buildId !== this._boundaryBuildId) {
                    return;
                }
                if (this._collapsedBoundary !== null) {
                    if (typeof borderContainer.removeChild === "function") {
                        borderContainer.removeChild(this._collapsedBoundary);
                    }
                    this._collapsedBoundary.visible = false;
                }

                this._collapsedBoundary = new createjs.Bitmap(img);
                this._collapsedBoundary.x = 0;
                this._collapsedBoundary.y = 55 + LEADING;
                borderContainer.addChild(this._collapsedBoundary);
                this._collapsedBoundary.visible = this._isShrunk;
                if (
                    this._expandedBoundary !== null &&
                    borderContainer.children &&
                    borderContainer.children.indexOf(this._expandedBoundary) === -1
                ) {
                    borderContainer.addChild(this._expandedBoundary);
                    this._expandedBoundary.visible = !this._isShrunk;
                }
                __makeAllButtons();
            };

            const dx = this._w - 20;
            const dy = this._h - 55 - LEADING;
            img.src =
                "data:image/svg+xml;base64," +
                window.btoa(
                    base64Encode(
                        MBOUNDARY.replace("HEIGHT", this._h)
                            .replace("WIDTH", this._w)
                            .replace("Y", 10)
                            .replace("X", 10)
                            .replace("DY", dy)
                            .replace("DX", dx)
                            .replace("stroke_color", platformColor.ruleColor)
                            .replace("fill_color", this._backgroundColor)
                            .replace("STROKE", 20)
                    )
                );
        };
        // Call the __makeBoundary2 function once the document is loaded
        /**
         * Makes boundary for graphics (mouse) container by initialising
         * 'MBOUNDARY' SVG.
         */
        const __makeBoundary = () => {
            this._locked = true;
            const currentBuildId = (this._boundaryBuildId = (this._boundaryBuildId || 0) + 1);
            const img = new Image();
            img.onload = () => {
                if (currentBuildId !== this._boundaryBuildId) {
                    return;
                }
                if (this._expandedBoundary !== null) {
                    if (typeof borderContainer.removeChild === "function") {
                        borderContainer.removeChild(this._expandedBoundary);
                    }
                    this._expandedBoundary.visible = false;
                }

                this._expandedBoundary = new createjs.Bitmap(img);
                this._expandedBoundary.x = 0;
                this._expandedBoundary.y = 55 + LEADING - this._topMargin / this._scale;
                this._expandedBoundary.visible = !this._isShrunk;
                borderContainer.addChild(this._expandedBoundary);
                __makeBoundary2(currentBuildId);
            };

            // This boundary goes around the whole screen, also around the margins.
            const screenHeight = this._h + this.marginHeight / this._scale;
            const dx = this._w - 5;
            const dy = screenHeight - 55 - LEADING;
            img.src =
                "data:image/svg+xml;base64," +
                window.btoa(
                    base64Encode(
                        MBOUNDARY.replace("HEIGHT", screenHeight)
                            .replace("WIDTH", this._w)
                            .replace("Y", 10 / CONTAINERSCALEFACTOR)
                            .replace("X", 10 / CONTAINERSCALEFACTOR)
                            .replace("DY", dy)
                            .replace("DX", dx)
                            .replace("stroke_color", platformColor.ruleColor)
                            .replace("fill_color", this._backgroundColor)
                            .replace("STROKE", 20 / CONTAINERSCALEFACTOR)
                    )
                );
        };

        if (!this._locked) {
            __makeBoundary();
        }

        if (this._timerManager === undefined) {
            if (typeof ManagedTimer !== "undefined") {
                this._timerManager = new ManagedTimer();
            } else if (typeof require !== "undefined") {
                try {
                    const ManagedTimerCtor = require("./utils/ManagedTimer");
                    this._timerManager = new ManagedTimerCtor();
                } catch (e) {
                    this._timerManager = null;
                }
            } else {
                this._timerManager = null;
            }
        }

        // Debounce expensive boundary and button rebuilds during resize
        // to prevent DOM layout thrashing and tooltip teardown on every frame.
        if (this._resizeTimeout) {
            if (this._timerManager !== null) {
                this._timerManager.clearTimeout(this._resizeTimeout);
            } else {
                clearTimeout(this._resizeTimeout);
            }
            this._resizeTimeout = null;
        }
        let ticking = false;

        const resizeHandler = () => {
            const scheduleRaf =
                typeof window !== "undefined" && typeof window.requestAnimationFrame === "function"
                    ? window.requestAnimationFrame
                    : typeof requestAnimationFrame === "function"
                      ? requestAnimationFrame
                      : null;

            if (scheduleRaf) {
                if (!ticking) {
                    scheduleRaf(() => {
                        handleCanvasResize();
                        ticking = false;
                    });
                    ticking = true;
                }
            } else {
                handleCanvasResize();
            }

            if (this._timerManager !== null) {
                if (this._resizeTimeout) {
                    this._timerManager.clearTimeout(this._resizeTimeout);
                }
                this._resizeTimeout = this._timerManager.setTimeout(() => {
                    this._resizeTimeout = null;
                    handleCanvasResize();
                    __makeBoundary();
                }, 150);
            } else {
                if (this._resizeTimeout) {
                    clearTimeout(this._resizeTimeout);
                }
                this._resizeTimeout = setTimeout(() => {
                    this._resizeTimeout = null;
                    handleCanvasResize();
                    __makeBoundary();
                }, 150); // Wait 150ms after the last resize event to execute
            }
        };

        if (this._resizeHandler) {
            window.removeEventListener("resize", this._resizeHandler);
        }

        this._resizeHandler = resizeHandler;
        window.addEventListener("resize", this._resizeHandler);

        return this;
    }
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = Turtles;
}

if (typeof window !== "undefined") {
    window.Turtles = Turtles;
}
