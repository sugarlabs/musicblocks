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

   _, last, ZERODIVIDEERRORMSG, Queue, FlowBlock, ValueBlock,
   FlowClampBlock, NOINPUTERRORMSG, POSNUMBER, BaseBlock
*/

/* exported setupFlowBlocks */

function setupFlowBlocks(activity) {
    // Marks a Default entry in a Switch's case list. A Symbol, not a
    // string: a selector holding that text used to match the first
    // Default as if it were a Case with that value, while the
    // JavaScript exporter keeps only the last Default.
    const SWITCH_DEFAULT = Symbol("switch default");

    /**
     * Represents a block for running code in reverse order (Musical retrograde).
     * @extends {FlowClampBlock}
     */
    class BackwardBlock extends FlowClampBlock {
        /**
         * Constructs a BackwardBlock instance.
         */
        constructor() {
            // Call the constructor of the parent class
            super("backward");

            // Set the palette and activity for the block
            this.setPalette("flow", activity);
            // Set the block as a beginner block
            this.beginnerBlock(true);

            // Set the help string for the block
            this.setHelpString([
                _("The Backward block runs code in reverse order (Musical retrograde)."),
                "documentation",
                ""
            ]);

            // Form the block with specific parameters
            this.formBlock({
                name: _("backward")
            });

            // Define the macro for creating the block
            this.makeMacro((x, y) => [
                [0, "backward", x, y, [null, 1, null]],
                [1, "hidden", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of the backward block.
         * @param {Array} args - The arguments for the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {number} blk - The block number.
         * @returns {Array} - An array containing the child flow and child flow count.
         */
        flow(args, logo, turtle, blk) {
            const tur = activity.turtles.ithTurtle(turtle);

            // Set up the listener for the backward block before pushing onto
            // tur.singer.backward so nested backward blocks resolve their
            // dispatch target against the enclosing backward block.
            const listenerName = "_backward_" + turtle + "_" + blk;
            const __listener = event => tur.singer.backward.pop();
            logo.setTurtleListener(turtle, listenerName, __listener);
            logo.setDispatchBlock(blk, turtle, listenerName);

            // If setDispatchBlock did not register listenerName on a reachable
            // continuation block (e.g. backward is the last block in a stack
            // or repeat body, or its reverse-order predecessor is an enclosing
            // backward/action boundary), track the enclosing queue boundary so
            // runFromBlockNow pops this frame as soon as childFlow finishes.
            let hasReachableDispatch = false;
            for (const targetBlk in tur.endOfClampSignals) {
                const signals = tur.endOfClampSignals[targetBlk];
                const idx = signals ? signals.lastIndexOf(listenerName) : -1;
                if (idx !== -1) {
                    const target = activity.blocks.blockList[targetBlk];
                    if (target && (target.name === "backward" || target.name === "action")) {
                        signals.splice(idx, 1);
                        if (signals.length === 0) {
                            delete tur.endOfClampSignals[targetBlk];
                        }
                    } else {
                        hasReachableDispatch = true;
                    }
                    break;
                }
            }

            if (!hasReachableDispatch) {
                if (!tur._backwardClampBoundaries) {
                    tur._backwardClampBoundaries = [];
                }
                tur._backwardClampBoundaries.push({
                    boundary: tur.queue ? tur.queue.length : 0,
                    listenerName,
                    runDepth: logo._runDepth || 0
                });
            }

            // Push the current block to the backward stack
            tur.singer.backward.push(blk);

            // Set child to bottom block inside clamp
            const childFlow = activity.blocks.findBottomBlock(args[0]);
            const childFlowCount = 1;

            // Return the child flow and child flow count
            return [childFlow, childFlowCount];
        }
    }

    /**
     * Represents a block for running each block multiple times (Musical duplication).
     * @extends {FlowClampBlock}
     */
    class DuplicateBlock extends FlowClampBlock {
        /**
         * Constructs a DuplicateBlock instance.
         */
        constructor() {
            // Call the constructor of the parent class
            super("duplicatenotes");

            // Set the palette, piemenuValuesC1, and activity for the block
            this.setPalette("flow", activity);
            this.piemenuValuesC1 = [2, 3, 4, 5, 6, 7, 8];

            // Set the help string for the block
            this.setHelpString([
                _("The Duplicate block will run each block multiple times.") +
                    " " +
                    _(
                        "The output of the example is: Sol, Sol, Sol, Sol, Re, Re, Re, Re, Sol, Sol, Sol, Sol."
                    ),
                "documentation",
                null,
                "duphelp"
            ]);

            // Form the block with specific parameters
            this.formBlock({
                name: _("Duplicate").toLowerCase(),
                args: 1,
                defaults: [2]
            });

            // Define the macro for creating the block
            this.makeMacro((x, y) => [
                [0, "duplicatenotes", x, y, [null, 1, null, 2]],
                [1, ["number", { value: 2 }], 0, 0, [0]],
                [2, "hidden", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of the duplicate block.
         * @param {Array} args - The arguments for the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {number} blk - The block number.
         * @param {object} receivedArg - The received arguments.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            if (args[1] === undefined) return;

            let arg0;
            if (!Number.isFinite(args[0])) {
                // Handle missing or non-numeric input for the number of duplicates
                activity.errorMsg(NOINPUTERRORMSG, blk);
                arg0 = 2;
            } else if (args[0] < 1) {
                activity.errorMsg(_("Duplicate value must be at least 1."), blk);
                arg0 = 2;
            } else {
                arg0 = args[0];
            }

            const factor = Math.floor(arg0);
            if (factor < 1) {
                // Handle invalid input for the duplication factor
                activity.errorMsg(ZERODIVIDEERRORMSG, blk);
                logo.stopTurtle = true;
            } else {
                const tur = activity.turtles.ithTurtle(turtle);

                // Update the duplicate factor in the turtle singer
                tur.singer.duplicateFactor *= factor;

                // Queue each block in the clamp
                const listenerName = logo.constructListenerName("duplicate", blk, turtle);
                logo.setDispatchBlock(blk, turtle, listenerName);

                // Function to look for other turtles in the connection store
                const __lookForOtherTurtles = (blk, turtle) => {
                    for (const t in logo.connectionStore) {
                        if (t !== turtle.toString()) {
                            for (const b in logo.connectionStore[t]) {
                                if (b === blk.toString()) {
                                    return t;
                                }
                            }
                        }
                    }
                    return null;
                };

                const reentry = Boolean(logo.connectionStore[turtle][blk]?.length);

                // Listener function for handling the end of duplication
                const __listener = event => {
                    tur.singer.duplicateFactor /= factor;
                    if (reentry) return;

                    logo.connectionStoreLock = true;
                    try {
                        // The last turtle should restore the broken connections
                        const connections = logo.connectionStore[turtle][blk];
                        if (connections && __lookForOtherTurtles(blk, turtle) === null) {
                            const n = connections.length;
                            for (let i = 0; i < n; i++) {
                                const obj = connections.pop();
                                activity.blocks.blockList[obj[0]].connections[obj[1]] = obj[2];
                                if (obj[2] !== null && obj[2] !== undefined) {
                                    activity.blocks.blockList[obj[2]].connections[0] = obj[0];
                                }
                            }
                        }
                        delete logo.connectionStore[turtle][blk];
                    } finally {
                        logo.connectionStoreLock = false;
                    }
                };

                // Set the turtle listener
                logo.setTurtleListener(turtle, listenerName, __listener);

                logo.connectionStoreLock = true;

                try {
                    // Reuse the outer call's links until its listener restores them.
                    const source = reentry ? turtle : __lookForOtherTurtles(blk, turtle);
                    if (source !== null) {
                        if (!reentry) {
                            logo.connectionStore[turtle][blk] = logo.connectionStore[source][
                                blk
                            ].map(link => link.slice());
                        }
                        const links = logo.connectionStore[turtle][blk];
                        const blockList = activity.blocks.blockList;
                        for (let i = links.length - 1; i >= 0; i--) {
                            let child = links[i][0];
                            const childBlk = blockList[child];
                            if (childBlk.name === "hidden") {
                                child = childBlk.connections[0];
                            }

                            const queueBlock = new Queue(child, factor, blk, receivedArg);
                            tur.parentFlowQueue.push(blk);
                            tur.queue.push(queueBlock);
                        }
                    } else {
                        const blockList = activity.blocks.blockList;
                        let child = activity.blocks.findBottomBlock(args[1]);
                        while (child !== blk) {
                            const childBlk = blockList[child];
                            if (childBlk.name !== "hidden") {
                                const queueBlock = new Queue(child, factor, blk, receivedArg);
                                tur.parentFlowQueue.push(blk);
                                tur.queue.push(queueBlock);
                            }

                            child = childBlk.connections[0];
                        }

                        // Break the connections between blocks in the clamp so
                        // that when we run the queues, only the individual blocks
                        // run
                        logo.connectionStore[turtle][blk] = [];
                        child = args[1];
                        while (child !== null && child !== undefined) {
                            const childBlk = blockList[child];
                            const childConnections = childBlk.connections;
                            const lastConnection = childConnections.length - 1;
                            const nextBlk = childConnections[lastConnection];
                            // Don't disconnect a hidden block from its parent
                            if (
                                nextBlk !== null &&
                                nextBlk !== undefined &&
                                blockList[nextBlk].name === "hidden"
                            ) {
                                const nextBlkObj = blockList[nextBlk];
                                logo.connectionStore[turtle][blk].push([
                                    nextBlk,
                                    1,
                                    nextBlkObj.connections[1]
                                ]);
                                child = nextBlkObj.connections[1];
                                nextBlkObj.connections[1] = null;
                            } else {
                                logo.connectionStore[turtle][blk].push([
                                    child,
                                    lastConnection,
                                    nextBlk
                                ]);
                                childConnections[lastConnection] = null;
                                child = nextBlk;
                            }

                            if (child !== null && child !== undefined) {
                                blockList[child].connections[0] = null;
                            }
                        }
                    }
                } finally {
                    logo.connectionStoreLock = false;
                }
            }
        }
    }

    /**
     * Represents a block for defining the default action inside a Switch block.
     * @extends {FlowClampBlock}
     */
    class DefaultCaseBlock extends FlowClampBlock {
        /**
         * Constructs a DefaultCaseBlock instance.
         */
        constructor() {
            // Call the constructor of the parent class
            super("defaultcase");

            // Set the palette and activity for the block
            this.setPalette("flow", activity);

            // Set the help string for the block
            this.setHelpString([
                _("The Default block is used inside of a Switch to define the default action."),
                "documentation",
                null,
                "switchhelp"
            ]);

            // Form the block with specific parameters
            this.formBlock({
                name: _("default")
            });

            // Update the dock values for caseout and casein
            this.updateDockValue(0, "caseout");
            this.updateDockValue(2, "casein");
        }

        /**
         * Handles the flow of the default case block.
         * @param {Array} args - The arguments for the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {number} blk - The block number.
         */
        flow(args, logo, turtle, blk) {
            const switchBlk = last(logo.switchBlocks[turtle]);
            if (switchBlk === null) {
                // Handle the case when the Default Case block is not inside a Switch block
                activity.errorMsg(_("The Case Block must be used inside of a Switch Block."), blk);
                logo.stopTurtle = true;
                return;
            }

            const cases = logo.switchCases[turtle][switchBlk];
            const i = cases.length;
            cases[i - 1].push([SWITCH_DEFAULT, args[0]]);
        }
    }

    /**
     * Represents a block for defining matches inside a Switch block.
     * @extends {FlowClampBlock}
     */
    class CaseBlock extends FlowClampBlock {
        /**
         * Constructs a CaseBlock instance.
         */
        constructor() {
            // Call the constructor of the parent class
            super("case");

            // Set the palette and activity for the block
            this.setPalette("flow", activity);

            // Set the help string for the block
            this.setHelpString([
                _("The Case block is used inside of a Switch to define matches."),
                "documentation",
                null,
                "switchhelp"
            ]);

            // Form the block with specific parameters
            this.formBlock({
                name: _("case"),
                args: 1,
                argTypes: ["anyin"]
            });

            // Update the dock values for caseout and casein
            this.updateDockValue(0, "caseout");
            this.updateDockValue(3, "casein");
        }

        /**
         * Handles the flow of the case block.
         * @param {Array} args - The arguments for the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {number} blk - The block number.
         */
        flow(args, logo, turtle, blk) {
            const switchBlk = last(logo.switchBlocks[turtle]);
            if (switchBlk === null) {
                // Handle the case when the Case block is not inside a Switch block
                activity.errorMsg(_("The Case Block must be used inside of a Switch Block."), blk);
                logo.stopTurtle = true;
                return;
            }

            const cases = logo.switchCases[turtle][switchBlk];
            const i = cases.length;
            cases[i - 1].push([args[0], args[1]]);
        }
    }

    /**
     * Represents a block for implementing switch-case functionality.
     * @extends {FlowClampBlock}
     */
    class SwitchBlock extends FlowClampBlock {
        /**
         * Constructs a SwitchBlock instance.
         */
        constructor() {
            // Call the constructor of the parent class
            super("switch");

            // Set the palette and activity for the block
            this.setPalette("flow", activity);

            // Set the help string for the block
            this.setHelpString([
                _("The Switch block will run the code in the matching Case."),
                "documentation",
                null,
                "switchhelp"
            ]);

            // Form the block with specific parameters
            this.formBlock({
                name: _("switch"),
                args: 1,
                argTypes: ["anyin"]
            });

            // Create the macro for the block
            this.makeMacro((x, y) => [
                [0, "switch", x, y, [null, 1, 2, 5]],
                [1, ["number", { value: 1 }], 0, 0, [0]],
                [2, "case", 0, 0, [0, 3, null, 4]],
                [3, ["number", { value: 1 }], 0, 0, [2]],
                [4, "defaultcase", 0, 0, [2, null, null]],
                [5, "hidden", 0, 0, [0, null]]
            ]);

            // Update the dock value for casein
            this.updateDockValue(2, "casein");
        }

        /**
         * Handles the flow of the switch block.
         * @param {Array} args - The arguments for the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {number} blk - The block number.
         * @param {*} receivedArg - Argument forwarded from an enclosing action call
         *     (e.g. the actionArgs array), needed to resolve an `arg` block used as
         *     the switch's selector.
         * @returns {Array} - An array containing the next block and its count.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            const tur = activity.turtles.ithTurtle(turtle);

            // Push the current switch block and create an empty case for it
            const casesForTurtle = logo.switchCases[turtle];
            logo.switchBlocks[turtle].push(blk);
            if (blk in casesForTurtle) {
                casesForTurtle[blk].push([]);
            } else {
                casesForTurtle[blk] = [[]];
            }

            // Set up the listener for the switch block. The name must be
            // unique to this invocation: re-entering the same Switch before
            // it exits would otherwise replace the outer listener (and the
            // selector/receivedArg it captured) with the inner one.
            const listenerName = logo.constructListenerName("switch", blk, turtle);
            logo.setDispatchBlock(blk, turtle, listenerName);

            // Logo has already evaluated the selector and passed it as
            // args[0]; capture that value. Evaluating the selector again in
            // the listener would repeat any side effect it has (a heap pop,
            // a random roll) and match on the second result instead.
            // receivedArg is likewise captured here, at the point the switch
            // actually ran, rather than read back later off logo.receivedArg,
            // which may have been overwritten by the time this listener fires
            // (it only runs once the switch's clamp queue drains).
            const selectorValue = args[0];
            const __listener = () => {
                const switchBlk = last(logo.switchBlocks[turtle]);

                // Run the cases here.
                let switchCase;
                const argBlk = activity.blocks.blockList[switchBlk].connections[1];
                if (argBlk === null || argBlk === undefined) {
                    switchCase = SWITCH_DEFAULT;
                } else {
                    switchCase = selectorValue;
                }

                let caseFlow = null;
                const switchCases = logo.switchCases[turtle][switchBlk];
                const activeCases = last(switchCases);
                const activeCasesLength = activeCases.length;
                for (let i = 0; i < activeCasesLength; i++) {
                    const currentCase = activeCases[i];
                    if (currentCase[0] === SWITCH_DEFAULT) {
                        // Record it and keep scanning: a matching Case
                        // wins, and with more than one Default the
                        // last one is the one that runs.
                        caseFlow = currentCase[1];
                    } else if (currentCase[0] === switchCase) {
                        caseFlow = currentCase[1];
                        break;
                    }
                }

                if (caseFlow !== null && caseFlow !== undefined) {
                    const queueBlock = new Queue(caseFlow, 1, switchBlk, receivedArg);
                    tur.parentFlowQueue.push(switchBlk);
                    tur.queue.push(queueBlock);
                }

                // Clean up afterward.
                switchCases.pop();
                logo.switchBlocks[turtle].pop();
            };

            // Set the turtle listener
            logo.setTurtleListener(turtle, listenerName, __listener);

            // Return the next block and its count
            return [args[1], 1];
        }
    }

    /**
     * Represents a hidden clamp block for controlling flow.
     * @extends {FlowClampBlock}
     */
    class ClampBlock extends FlowClampBlock {
        /**
         * Constructs a ClampBlock instance.
         */
        constructor() {
            // Call the constructor of the parent class
            super("clamp");

            // Set the palette and activity for the block
            this.setPalette("flow", activity);

            // Set the help string for the block
            this.setHelpString();

            // Mark the block as hidden
            this.hidden = true;

            // Form the block with specific parameters
            this.formBlock(
                {
                    name: ""
                },
                false
            );
        }

        /**
         * Handles the flow of the clamp block.
         * @param {Array} args - The arguments for the block.
         * @returns {Array} - An array containing the next block and its count.
         */
        flow(args) {
            if (args.length === 1) return [args[0], 1];
        }
    }

    /**
     * Represents a block for breaking out of a loop.
     * @extends {BaseBlock}
     */
    class BreakBlock extends BaseBlock {
        /**
         * Constructs a BreakBlock instance.
         */
        constructor() {
            // Call the constructor of the parent class
            super("break");

            // Set the palette and activity for the block
            this.setPalette("flow", activity);

            // Set the help string for the block
            this.setHelpString([
                _("The Stop block will stop a loop") +
                    ": " +
                    _("Forever, Repeat, While, or Until."),
                "documentation",
                ""
            ]);

            // Form the block with specific parameters
            this.formBlock({
                name: _("Stop").toLowerCase(),
                flows: {
                    top: true,
                    bottom: "tail",
                    type: ""
                }
            });
        }

        /**
         * Handles the flow of the break block.
         * @param {Array} _ - The arguments for the block (not used).
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {number} blk - The block number.
         */
        flow(_, logo, turtle, blk) {
            const tur = activity.turtles.ithTurtle(turtle);

            // Perform the break operation
            logo.doBreak(tur);

            // Since we pop the queue, we need to unhighlight our parent
            const connections = activity.blocks.blockList[blk].connections;
            const parentBlk = connections[0];
            if (parentBlk !== null && parentBlk !== undefined) {
                if (!tur.singer.suppressOutput && tur.singer.justCounting.length === 0) {
                    tur.unhighlightQueue.push(parentBlk);
                }
            }
        }
    }

    /**
     * Represents a block for waiting until a condition is true.
     * @extends {FlowBlock}
     */
    class WaitForBlock extends FlowBlock {
        /**
         * Constructs a WaitForBlock instance.
         */
        constructor() {
            // Call the constructor of the parent class
            super("waitFor");

            // Set the palette and activity for the block
            this.setPalette("flow", activity);

            // Set the help string for the block
            this.setHelpString([
                _("The Waitfor block will wait until the condition is true."),
                "documentation",
                null,
                "waitforhelp"
            ]);

            // Form the block with specific parameters
            this.formBlock({
                name: _("wait for"),
                args: 1,
                argTypes: ["booleanin"]
            });
        }

        /**
         * Handles the flow of the wait-for block.
         * @param {Array} args - The arguments for the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {number} blk - The block number.
         * @param {*} receivedArg - Argument forwarded from an enclosing action call,
         *     needed so the condition can still resolve an `arg` block correctly on
         *     every requeued re-check, not just the first one.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            if (args.length !== 1) return;

            const tur = activity.turtles.ithTurtle(turtle);
            const queue = tur.queue;
            const parentFlowQueue = tur.parentFlowQueue;

            if (!args[0]) {
                // Requeue.
                const connections = activity.blocks.blockList[blk].connections;
                const parentBlk = connections[0];
                const queueBlock = new Queue(blk, 1, parentBlk, receivedArg);
                parentFlowQueue.push(parentBlk);
                queue.push(queueBlock);
                tur.doWait(0.05);
            } else {
                // Keep only the most recent wait-for requeue; remove older
                // duplicates. Stop at the innermost action boundary — entries
                // below it belong to a nested action call and must not be
                // touched (the return block restores the queue to that index).
                const boundary =
                    tur.actionBoundaries && tur.actionBoundaries.length > 0
                        ? tur.actionBoundaries[tur.actionBoundaries.length - 1]
                        : 0;
                let keptOne = false;
                for (let i = queue.length - 1; i >= boundary; i--) {
                    if (queue[i].parentBlk === blk) {
                        if (keptOne) {
                            queue.splice(i, 1);
                        } else {
                            keptOne = true;
                        }
                    }
                }

                // We need to reset the turtle time
                const currentTime = Date.now();
                if (logo.firstNoteTime === null) {
                    logo.firstNoteTime = currentTime;
                }

                const elapsedTime = logo._exportingNotation
                    ? logo._exportTime
                    : (currentTime - logo.firstNoteTime) / 1000;
                tur.singer.turtleTime = elapsedTime;
                tur.singer.previousTurtleTime = elapsedTime;
            }
        }
    }

    /**
     * Represents a block for repeating until a condition is true.
     * @extends {FlowClampBlock}
     */
    class UntilBlock extends FlowClampBlock {
        /**
         * Constructs an UntilBlock instance.
         */
        constructor() {
            // Call the constructor of the parent class
            super("until");

            // Set the palette and activity for the block
            this.setPalette("flow", activity);

            // Set the help string for the block
            this.setHelpString([
                _("The Until block will repeat until the condition is true."),
                "documentation",
                null,
                "untilhelp"
            ]);

            // Form the block with specific parameters
            this.formBlock({
                name: _("until"),
                flows: {
                    labels: [this.lang === "ja" ? _("do2") : _("do")]
                },
                args: 1,
                argTypes: ["booleanin"]
            });
        }

        /**
         * Handles the flow of the until block.
         * @param {Array} args - The arguments for the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {number} blk - The block number.
         * @param {*} receivedArg - Argument forwarded from an enclosing action call,
         *     needed so the condition can still resolve an `arg` block correctly on
         *     every requeued re-check, not just the first one.
         * @returns {Array} - An array containing the next block and its count.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            if (args.length !== 2) return;

            const tur = activity.turtles.ithTurtle(turtle);
            const queue = tur.queue;
            const parentFlowQueue = tur.parentFlowQueue;

            if (!args[0]) {
                // We will add the outflow of the until block
                // each time through, so we pop it off so as
                // to not accumulate multiple copies.
                const queueLength = queue.length;
                if (queueLength > 0) {
                    if (queue[queueLength - 1].parentBlk === blk) {
                        queue.pop();
                    }
                }
                // Requeue
                const connections = activity.blocks.blockList[blk].connections;
                const parentBlk = connections[0];
                const queueBlock = new Queue(blk, 1, parentBlk, receivedArg);
                parentFlowQueue.push(parentBlk);
                queue.push(queueBlock);

                // and queue the interior child flow.
                return [args[1], 1];
            } else {
                // Preserve the newly scheduled outflow.
                for (let i = queue.length - 2; i >= 0; i--) {
                    if (queue[i].parentBlk === blk) {
                        queue.splice(i, 1);
                    }
                }
            }
        }
    }

    /**
     * Represents a block for repeating while a condition is true.
     * @extends {FlowClampBlock}
     */
    class WhileBlock extends FlowClampBlock {
        /**
         * Constructs a WhileBlock instance.
         */
        constructor() {
            // Call the constructor of the parent class
            super("while");

            // Set the palette and activity for the block
            this.setPalette("flow", activity);

            // Set the help string for the block
            this.setHelpString([
                _("The While block will repeat while the condition is true."),
                "documentation",
                null,
                "whilehelp"
            ]);

            // Form the block with specific parameters
            this.formBlock({
                name: _("while"),
                flows: {
                    labels: [this.lang === "ja" ? _("do2") : _("do")]
                },
                args: 1,
                argTypes: ["booleanin"]
            });
        }

        /**
         * Handles the flow of the while block.
         * @param {Array} args - The arguments for the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {number} blk - The block number.
         * @param {*} receivedArg - Argument forwarded from an enclosing action call,
         *     needed so the condition can still resolve an `arg` block correctly on
         *     every requeued re-check, not just the first one.
         * @returns {Array} - An array containing the next block and its count.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            // While is tricky because we need to recalculate
            // args[0] each time, so we requeue the While block
            // itself.
            if (args.length !== 2) return;

            const tur = activity.turtles.ithTurtle(turtle);
            const queue = tur.queue;
            const parentFlowQueue = tur.parentFlowQueue;

            if (args[0]) {
                // We will add the outflow of the while block
                // each time through, so we pop it off so as
                // to not accumulate multiple copies.
                const queueLength = queue.length;
                if (queueLength > 0) {
                    if (queue[queueLength - 1].parentBlk === blk) {
                        queue.pop();
                    }
                }

                const connections = activity.blocks.blockList[blk].connections;
                const parentBlk = connections[0];
                const queueBlock = new Queue(blk, 1, parentBlk, receivedArg);
                parentFlowQueue.push(parentBlk);
                queue.push(queueBlock);

                // and queue the interior child flow.
                return [args[1], 1];
            } else {
                // Preserve the newly scheduled outflow.
                for (let i = queue.length - 2; i >= 0; i--) {
                    if (queue[i].parentBlk === blk) {
                        queue.splice(i, 1);
                    }
                }
            }
        }
    }

    /**
     * Represents a block for conditionally executing one of two flows.
     * @extends {FlowClampBlock}
     */
    class IfThenElseBlock extends FlowClampBlock {
        /**
         * Constructs an IfThenElseBlock instance.
         */
        constructor() {
            // Call the constructor of the parent class
            super("ifthenelse");

            // Set the palette and activity for the block
            this.setPalette("flow", activity);
            this.beginnerBlock(true);

            if (activity.beginnerMode && this.lang === "ja") {
                this.setHelpString([
                    _(
                        "Conditionals lets your program take different actions depending on the condition."
                    ) +
                        " " +
                        _("In this example if the mouse button is pressed a snare drum will play."),
                    "documentation",
                    null,
                    "elifhelp"
                ]);
            } else {
                this.setHelpString([
                    _(
                        "Conditionals lets your program take different actions depending on the condition."
                    ) +
                        " " +
                        _(
                            "In this example if the mouse button is pressed a snare drum will play, else a kick drum will play."
                        ),
                    "documentation",
                    null,
                    "elifhelp"
                ]);
            }

            // Form the block with specific parameters
            this.formBlock({
                name: _("if"),
                flows: {
                    labels: [_("then"), _("else")]
                },
                args: 1,
                argTypes: ["booleanin"]
            });
        }

        /**
         * Handles the flow of the if-then-else block.
         * @param {Array} args - The arguments for the block.
         * @returns {Array} - An array containing the next block and its count.
         */
        flow(args) {
            if (args.length !== 3) return;
            if (args[0]) return [args[1], 1];
            return [args[2], 1];
        }
    }

    /**
     * Represents a block for conditionally executing a flow.
     * @extends {FlowClampBlock}
     */
    class IfBlock extends FlowClampBlock {
        /**
         * Constructs an IfBlock instance.
         */
        constructor() {
            // Call the constructor of the parent class
            super("if");

            // Set the palette and activity for the block
            this.setPalette("flow", activity);
            this.beginnerBlock(true);

            if (activity.beginnerMode && this.lang === "ja") {
                this.setHelpString([
                    _(
                        "Conditionals lets your program take different actions depending on the condition."
                    ) +
                        " " +
                        _("In this example if the mouse button is pressed a snare drum will play."),
                    "documentation",
                    null,
                    "ifhelp"
                ]);
            } else {
                this.setHelpString([
                    _(
                        "Conditionals lets your program take different actions depending on the condition."
                    ) +
                        " " +
                        _("In this example if the mouse button is pressed a snare drum will play."),
                    "documentation",
                    null,
                    "ifhelp"
                ]);
            }

            // Form the block with specific parameters
            this.formBlock({
                name: _("if"),
                flows: {
                    labels: [_("then")]
                },
                args: 1,
                argTypes: ["booleanin"]
            });
        }

        /**
         * Handles the flow of the if block.
         * @param {Array} args - The arguments for the block.
         * @returns {Array} - An array containing the next block and its count.
         */
        flow(args) {
            if (args.length === 2 && args[0]) return [args[1], 1];
        }
    }

    // Blocks that run an action stack.
    const ACTIONCALLS = [
        "do",
        "nameddo",
        "doArg",
        "nameddoArg",
        "calc",
        "namedcalc",
        "calcArg",
        "namedcalcArg"
    ];

    // Loops a Stop block breaks out of; it exits only the nearest one.
    const LOOPS = ["forever", "repeat", "while", "until"];

    /**
     * Checks whether a Stop block can be reached from a stack, including
     * through any action it calls. A forever that can stop is not infinite.
     * A Stop inside a nested loop only exits that loop, but Stop mouse ends the
     * whole turtle, so only Stop mouse counts inside nested loop bodies.
     * @param {number} blk - The first block of the stack.
     * @param {object} logo - The logo object.
     * @returns {boolean} - True if a Stop or Stop mouse block is reachable.
     */
    const canReachStop = (blk, logo) => {
        const blockList = activity.blocks.blockList;
        const actions = logo.actions || {};
        const stack = [[blk, false]];
        const seen = new Set();
        while (stack.length > 0) {
            const [b, nested] = stack.pop();
            const key = `${b}:${nested}`;
            if (b === null || b === undefined || seen.has(key) || !blockList[b]) continue;
            seen.add(key);
            const block = blockList[b];
            if (block.name === "stopTurtle" || (block.name === "break" && !nested)) return true;
            if (ACTIONCALLS.includes(block.name)) {
                const arg = blockList[block.connections[1]];
                const name = block.name.startsWith("named")
                    ? block.privateData
                    : arg && arg.name === "text"
                      ? arg.value
                      : undefined;
                // A computed action name could be any action.
                const targets = name === undefined ? Object.values(actions) : [actions[name]];
                stack.push(...targets.map(t => [t, nested]));
            }
            const next = block.connections.slice(1).map(c => [c, nested]);
            // The body is the second-to-last connection; args still run first.
            if (LOOPS.includes(block.name)) next[next.length - 2][1] = true;
            stack.push(...next);
        }
        return false;
    };

    /**
     * Represents a block for repeating a flow forever.
     * @extends {FlowClampBlock}
     */
    class ForeverBlock extends FlowClampBlock {
        /**
         * Constructs a ForeverBlock instance.
         */
        constructor() {
            // Call the constructor of the parent class
            super("forever");

            // Set the palette and activity for the block
            this.setPalette("flow", activity);
            this.beginnerBlock(true);

            // Set the help string for the block
            this.setHelpString([
                _("The Forever block will repeat the contained blocks forever.") +
                    " " +
                    _(
                        "In this example of a simple drum machine a kick drum will play 1/4 notes forever."
                    ),
                "documentation",
                null,
                "foreverhelp"
            ]);

            // Form the block with specific parameters
            this.formBlock({
                name: _("forever")
            });
        }

        /**
         * Handles the flow of the forever block.
         * @param {Array} args - The arguments for the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @returns {Array} - An array containing the next block and its count.
         */
        flow(args, logo, turtle) {
            if (args.length !== 1) return;

            const tur = activity.turtles.ithTurtle(turtle);

            // Write out the passes during notation export and let the exporter
            // collapse them to a repeat only when every pass is the same. Nothing
            // queued after a forever ever runs, so drop it and end the voice here.
            // A forever that can reach a Stop is unrolled as before.
            if (
                (logo.runningLilypond || logo.runningAbc || logo.runningMxml) &&
                tur.singer.justCounting.length === 0 &&
                !canReachStop(args[0], logo)
            ) {
                logo.notation.notationBeginForever(turtle);
                tur.queue = [];
                return [args[0], 20];
            }

            return [args[0], tur.singer.suppressOutput ? 20 : -1];
        }
    }

    /**
     * Represents a block for repeating a flow a specified number of times.
     * @extends {FlowClampBlock}
     */
    class RepeatBlock extends FlowClampBlock {
        /**
         * Constructs a RepeatBlock instance.
         */
        constructor() {
            // Call the constructor of the parent class
            super("repeat");

            // Set the palette and activity for the block
            this.setPalette("flow", activity);
            this.beginnerBlock(true);

            // Set the help string for the block
            this.setHelpString([
                _("The Repeat block will repeat the contained blocks.") +
                    " " +
                    _("In this example the note will be played 4 times."),
                "documentation",
                null,
                "repeathelp"
            ]);

            // Form the block with specific parameters
            this.formBlock({
                name: _("repeat"),
                args: 1,
                argLabels: [""],
                defaults: [4]
            });
        }

        /**
         * Handles the flow of the repeat block.
         * @param {Array} args - The arguments for the block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {number} blk - The block number.
         * @returns {Array} - An array containing the next block and its count.
         */
        flow(args, logo, turtle, blk) {
            if (args[1] === undefined) return;

            let arg;
            if (!Number.isFinite(args[0]) || args[0] < 1) {
                if (args[0] < 0) activity.errorMsg(POSNUMBER, blk);
                return [null, 0];
            } else {
                arg = args[0];
            }

            return [args[1], Math.floor(arg)];
        }
    }

    /**
     * Represents a block for providing a duplicate factor value.
     * @extends {ValueBlock}
     */
    class DuplicateFactorBlock extends ValueBlock {
        /**
         * Constructs a DuplicateFactorBlock instance.
         */
        constructor() {
            // Call the constructor of the parent class
            super("duplicatefactor", _("duplicate factor"));

            // Set the palette and activity for the block
            this.setPalette("flow", activity);

            // Set the help string for the block
            this.setHelpString();
            this.hidden = true;
        }

        /**
         * Handles the argument for the duplicate factor block.
         * @param {object} logo - The logo object.
         * @param {object} turtle - The turtle object.
         * @param {number} blk - The block number.
         * @returns {number|undefined} The duplicate factor, or undefined in status matrix print registration.
         */
        arg(logo, turtle, blk) {
            const blockList = activity.blocks.blockList;
            const connections = blockList[blk]?.connections;
            const parentId = connections?.[0];
            if (
                logo.inStatusMatrix &&
                parentId !== null &&
                parentId !== undefined &&
                parentId in blockList &&
                blockList[parentId]?.name === "print"
            ) {
                logo.statusFields.push([blk, "duplicate"]);
            } else {
                return (blockList[blk].value =
                    activity.turtles.ithTurtle(turtle).singer.duplicateFactor);
            }
        }
    }

    /**
     * Represents a hidden block without flow.
     * @extends {FlowBlock}
     */
    class HiddenNoFlowBlock extends FlowBlock {
        /**
         * Constructs a HiddenNoFlowBlock instance.
         */
        constructor() {
            // Call the constructor of the parent class
            super("hiddennoflow");
            this.setCapability("noHit");

            // Set the palette and activity for the block
            this.setPalette("flow", activity);

            // Set the help string for the block
            this.setHelpString();
            this.dockTypes[this.dockTypes.length - 1] = "unavailable";
            this.size = 0;
            this.hidden = true;
        }

        /**
         * Does not handle any flow for the hidden no flow block.
         */
        flow() {}
    }

    /**
     * Represents a hidden block with flow.
     * @extends {FlowBlock}
     */
    class HiddenBlock extends FlowBlock {
        /**
         * Constructs a HiddenBlock instance.
         */
        constructor() {
            // Call the constructor of the parent class
            super("hidden");
            this.setCapability("noHit");

            // Set the palette and activity for the block
            this.setPalette("flow", activity);

            // Set the help string for the block
            this.setHelpString();
            this.size = 0;
            this.hidden = true;
        }

        /**
         * Does not handle any flow for the hidden block.
         */
        flow() {}
    }

    new BackwardBlock().setup(activity);
    new DuplicateBlock().setup(activity);
    new DefaultCaseBlock().setup(activity);
    new CaseBlock().setup(activity);
    new SwitchBlock().setup(activity);
    new ClampBlock().setup(activity);
    new BreakBlock().setup(activity);
    new WaitForBlock().setup(activity);
    new UntilBlock().setup(activity);
    new WhileBlock().setup(activity);
    new IfThenElseBlock().setup(activity);
    new IfBlock().setup(activity);
    new ForeverBlock().setup(activity);
    new RepeatBlock().setup(activity);
    new DuplicateFactorBlock().setup(activity);
    new HiddenNoFlowBlock().setup(activity);
    new HiddenBlock().setup(activity);
}

if (typeof module !== "undefined") {
    module.exports = { setupFlowBlocks };
}
