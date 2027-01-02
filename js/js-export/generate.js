/**
 * @file This contains the utilities for generating code from block stacks for JS Editor widget.
 * @author Anindya Kundu
 *
 * @copyright 2020 Anindya Kundu
 *
 * @license
 * This program is free software; you can redistribute it and/or modify it under the terms of the
 * The GNU Affero General Public License as published by the Free Software Foundation; either
 * version 3 of the License, or (at your option) any later version.
 *
 * You should have received a copy of the GNU Affero General Public License along with this
 * library; if not, write to the Free Software Foundation, 51 Franklin Street, Suite 500 Boston,
 * MA 02110-1335 USA.
 */

/* global globalActivity, JSInterface, last, ASTUtils, astring, deepClone, BooleanBlock */

/* exported JSGenerate */

/**
 * @class
 * @classdesc
 * Contains data structures that store the list of start blocks and actions blocks.
 * Conatins utility methods to generate block stack trees of start and action blocks.
 * Contains utility method that generates AST for the corresponding code for the trees.
 *
 * Code is generated from the Abstract Syntax Tree using a library called "Astring".
 *
 * * Internal functions' names are in PascalCase.
 */

class JSGenerate {
    /** list of the Block index numbers of all start blocks */
    static startBlocks = [];
    /** list of the Block index numbers of all action blocks */
    static actionBlocks = [];
    /** list of all the generated trees of start blocks */
    static startTrees = [];
    /** list of all the generated trees of action blocks */
    static actionTrees = [];
    /** list of all the action names corresponding to the generated trees of action blocks */
    static actionNames = [];
    /** Abstract Syntax Tree for the corresponding code to be generated from the stack trees */
    static AST = {};
    /** final output code generated from the AST of the block stack trees */
    static code = "";
    /** whether code generation has failed */
    static generateFailed = false;
    /** list of the Block index numbers of the stacks the generated code stands for */
    static convertedStacks = [];
    /** stacks left out of the code because they can't be written in JavaScript */
    static skippedStacks = [];
    /** action names by the JavaScript identifiers the code calls them by */
    static actionIdentifiers = new Map();
    /** Abstract Syntax Tree of each stack in the code as JSON, by its top block */
    static stackASTs = new Map();
    /** methods that run an action named by a string argument on each note or beat */
    static EVENT_METHODS = ["onEveryNoteDo", "onEveryBeatDo", "onStrongBeatDo", "onWeakBeatDo"];

    /**
     * Generates a tree representation of the "start" and "action" block stacks.
     *
     * @static
     * @returns {void}
     */
    static generateStacksTree() {
        JSGenerate.startBlocks = [];
        JSGenerate.actionBlocks = [];
        JSGenerate.startTrees = [];
        JSGenerate.actionTrees = [];
        JSGenerate.actionNames = [];

        globalActivity.blocks.findStacks();

        for (const blk of globalActivity.blocks.stackList) {
            if (
                globalActivity.blocks.blockList[blk].name === "start" &&
                !globalActivity.blocks.blockList[blk].trash
            ) {
                JSGenerate.startBlocks.push(blk);
            } else if (
                globalActivity.blocks.blockList[blk].name === "action" &&
                !globalActivity.blocks.blockList[blk].trash
            ) {
                // does the action stack have a name?
                const c = globalActivity.blocks.blockList[blk].connections[1];
                // is there a block in the action clamp?
                const b = globalActivity.blocks.blockList[blk].connections[2];
                if (
                    c !== null &&
                    b !== null &&
                    globalActivity.blocks.blockList[c].value !== null &&
                    globalActivity.blocks.blockList[c].value !== undefined
                ) {
                    JSGenerate.actionBlocks.push(blk);
                }
            }
        }

        /**
         * Recursively generates a tree representation of the block stack starting with blk.
         *
         * @param {Number} blk - Block representation in blocks.blockList
         * @param {Object} tree - list structure to store tree from blk
         * @param {Number} level - for clamp/doubleclamp blocks: 0/undefined for first flow, 1 for second flow
         * @returns {[*]} tree from blk
         */
        function GenerateStackTree(blk, tree, level, inAction = false) {
            /**
             * Recursively generates a tree representation of the arguments starting with blk.
             *
             * @param {Object} blk - Block object
             * @returns {[*]} tree representation
             */
            function ParseArg(blk) {
                if (!blk || !blk.protoblock) {
                    return [];
                }

                let argLen = blk.protoblock.args;
                if (blk.protoblock.style === "clamp") {
                    argLen -= 1;
                } else if (blk.protoblock.style === "doubleclamp") {
                    argLen -= 2;
                }

                const args = [];
                for (let i = 1; i <= argLen; i++) {
                    let arg = globalActivity.blocks.blockList[blk.connections[i]];
                    if (arg === undefined) {
                        args.push(null);
                        continue;
                    }

                    if (!arg.protoblock) {
                        args.push(null);
                        continue;
                    }

                    if (
                        arg.protoblock.style === "clamp" &&
                        arg.protoblock._style.flows.left === true
                    ) {
                        console.warn(`CANNOT PROCESS "${arg.name}" BLOCK`);
                        args.push(null);
                        continue;
                    }

                    // ignore horizontal spacers
                    while (arg && arg.name === "hspace") {
                        arg = globalActivity.blocks.blockList[arg.connections[1]];
                    }

                    if (!arg || !arg.protoblock) {
                        args.push(null);
                        continue;
                    }

                    if (arg.protoblock.style === "value") {
                        if (arg.name === "namedarg") {
                            // The "arg N" block is a value style block in the
                            // live codebase: its index lives in privateData
                            // (as loaded from e.g. ["namedarg", {"value": "1"}])
                            // and its value is null, so export it like the
                            // generic arg block, which becomes actionArgs[N]
                            // downstream. Fall back to value in case the index
                            // ended up there instead of privateData.
                            args.push(["arg", [Number(arg.privateData ?? arg.value)]]);
                        } else if (JSInterface.isGetter(arg.name)) {
                            args.push([arg.name, null]);
                        } else if (
                            // protoblocks.js is a classic script, so its top-level classes are
                            // global bindings but never properties of window.
                            typeof BooleanBlock !== "undefined" &&
                            arg.protoblock instanceof BooleanBlock
                        ) {
                            if (arg.name === "boolean") {
                                args.push(["bool", String(arg.value) === "true"]);
                            } else {
                                args.push([arg.name, ParseArg(arg)]);
                            }
                        } else {
                            if (arg.name === "namedbox") {
                                args.push(["box", String(arg.privateData)]);
                            } else if (arg.name === "namedarg" && inAction) {
                                const isNumeric =
                                    typeof arg.privateData === "number" ||
                                    (typeof arg.privateData === "string" &&
                                        arg.privateData.trim() !== "");
                                const index = isNumeric ? Number(arg.privateData) : NaN;
                                args.push([
                                    "arg",
                                    Number.isInteger(index) && index >= 0 ? [index] : []
                                ]);
                            } else {
                                args.push(arg.value);
                            }
                        }
                    } else if (arg.protoblock.style === "arg") {
                        if (arg.name === "namedarg") {
                            // The "arg N" palette block keeps its index in privateData
                            // and its value is null, so export it like the generic
                            // arg block, which becomes actionArgs[N] downstream.
                            // Fall back to value in case the index ended up there.
                            args.push(["arg", [Number(arg.privateData ?? arg.value)]]);
                        } else {
                            args.push([arg.name, ParseArg(arg)]);
                        }
                    }
                }

                return args;
            }

            /**
             * Returns the action name of a "do" block whose name slot holds a text block, or
             * null. A name computed at run time (a box, a join) can't become a static call.
             *
             * @param {Object} blk - Block object
             * @returns {?String} action name
             */
            function GetDoActionName(blk) {
                if (blk.name !== "do") return null;
                const arg = globalActivity.blocks.blockList[blk.connections[1]];
                if (arg === undefined || arg === null || arg.name !== "text") return null;
                return typeof arg.value === "string" && arg.value !== "" ? arg.value : null;
            }

            if (level === undefined) level = 0;

            let nextBlk = blk.connections[blk.connections.length - 2 - level];
            nextBlk = globalActivity.blocks.blockList[nextBlk];
            while (nextBlk !== undefined) {
                // ignore vertical spacers and hidden blocks
                if (nextBlk.name !== "hidden" && nextBlk.name !== "vspace") {
                    // The beginner "do" block names its action in a text slot, where nameddo
                    // keeps it in privateData. With a literal name it is the same call.
                    const doName = GetDoActionName(nextBlk);

                    if (["storein2", "nameddo", "nameddoArg"].includes(nextBlk.name)) {
                        tree.push([nextBlk.name + "_" + nextBlk.privateData]);
                    } else if (doName !== null) {
                        tree.push(["nameddo_" + doName]);
                    } else {
                        tree.push([nextBlk.name]);
                    }

                    const args = doName !== null ? [] : ParseArg(nextBlk);
                    last(tree).push(args.length === 0 ? null : args);

                    if (nextBlk.protoblock && nextBlk.protoblock.style === "clamp") {
                        last(tree).push(GenerateStackTree(nextBlk, [], 0, inAction));
                    } else if (nextBlk.protoblock && nextBlk.protoblock.style === "doubleclamp") {
                        last(tree).push(GenerateStackTree(nextBlk, [], 1, inAction));
                        last(tree).push(GenerateStackTree(nextBlk, [], 0, inAction));
                    } else {
                        last(tree).push(null);
                    }
                }

                if (nextBlk.connections.length > 0) {
                    nextBlk = globalActivity.blocks.blockList[last(nextBlk.connections)];
                    if (nextBlk === undefined) break;
                } else {
                    break;
                }
            }

            return tree;
        }

        for (const blk of JSGenerate.startBlocks) {
            JSGenerate.startTrees.push(
                GenerateStackTree(globalActivity.blocks.blockList[blk], [], 0, false)
            );
        }

        for (const blk of JSGenerate.actionBlocks) {
            JSGenerate.actionNames.push(
                globalActivity.blocks.blockList[globalActivity.blocks.blockList[blk].connections[1]]
                    .value
            );
            JSGenerate.actionTrees.push(
                GenerateStackTree(globalActivity.blocks.blockList[blk], [], 0, true)
            );
        }
    }

    /**
     * Prints all the tree representations of start and action block stacks.
     *
     * @static
     * @returns {void}
     */
    static printStacksTree() {
        /**
         * Recursively prints a tree starting from level.
         *
         * @param {[*]} tree - block stack tree
         * @param {Number} level - nesting level
         */
        function PrintTree(tree, level) {
            /**
             * Recursively generates the string of arguments.
             *
             * @param {[*]} args - arguments list
             * @returns {String} serialized arguments
             */
            function PrintArgs(args) {
                if (args === null || args.length === 0) return "none";

                let str = "(";
                for (const arg of args) {
                    if (arg === null) {
                        str += "null";
                    } else if (
                        Array.isArray(arg) &&
                        ((arg[0] === "bool" && typeof arg[1] === "boolean") ||
                            (arg[0] === "box" && typeof arg[1] === "string"))
                    ) {
                        // Tagged scalar from ParseArg, not a nested arg list.
                        str += arg[0] + "(" + arg[1] + ")";
                    } else if (typeof arg === "object") {
                        str += arg[0] + PrintArgs(arg[1]);
                    } else {
                        str += arg;
                    }
                    str += ", ";
                }
                str = str.substring(0, str.length - 2) + ")";
                return str;
            }

            if (level === undefined) level = 0;

            for (const i of tree) {
                let spaces = "";
                for (let j = 0; j < 4 * level; j++) spaces += " ";
                console.log(
                    "%c" + spaces + "%c" + i[0] + " : " + "%c" + PrintArgs(i[1]),
                    "background: mediumslateblue",
                    "background; none",
                    "color: dodgerblue"
                );
                if (i[2] !== null) {
                    PrintTree(i[2], level + 1);
                    if (i.length === 4 && i[3] !== null) {
                        console.log("%c" + spaces + "** NEXTFLOW **", "color: green");
                        PrintTree(i[3], level + 1);
                    }
                }
            }
        }

        if (JSGenerate.startTrees.length === 0) {
            console.log("%cno start trees generated", "color: tomato");
        } else {
            for (const tree of JSGenerate.startTrees) {
                console.log(
                    "\n   " + "%c START ",
                    "background: navy; color: white; font-weight: bold"
                );
                PrintTree(tree);
                console.log("\n");
            }
        }

        if (JSGenerate.startTrees.length === 0) {
            console.log("%cno action trees generated", "color: tomato");
        } else {
            for (const tree of JSGenerate.actionTrees) {
                console.log(
                    "\n   " + "%c ACTION ",
                    "background: green; color: white; font-weight: bold"
                );
                PrintTree(tree);
                console.log("\n");
            }
        }
    }

    /**
     * Generates the corresponding code to the generated from the stack trees by structuring the
     * different Abstract Syntax Trees.
     *
     * @static
     * @param {Object} [options] - generation options
     * @param {Boolean} [options.skipUnsupportedBlocks=false] - skip unmapped blocks inside stacks
     * @returns {void}
     */
    static generateCode(options = {}) {
        const skipUnsupportedBlocks = Boolean(options?.skipUnsupportedBlocks);
        JSGenerate.generateFailed = false;
        JSGenerate.convertedStacks = [];
        JSGenerate.skippedStacks = [];
        JSGenerate.actionIdentifiers = new Map();
        JSGenerate.stackASTs = new Map();
        ASTUtils.skippedBlocks?.clear?.();

        JSGenerate.AST = ASTUtils.BAREBONE_AST;

        // A stack with a block JavaScript can't express is left out, not the whole program.
        const stacks = [];
        const addStack = (blk, name, getAST) => {
            try {
                stacks.push({ blk, name, ast: getAST() });
            } catch (e) {
                console.error("CANNOT GENERATE ABSTRACT SYNTAX TREE\nError:", e);
                JSGenerate.skippedStacks.push({
                    blk,
                    name,
                    error: e instanceof Error ? e.message : String(e)
                });
            }
        };

        try {
            ASTUtils.setActionNames(
                JSGenerate.actionNames,
                ASTUtils.getBoxNames([...JSGenerate.actionTrees, ...JSGenerate.startTrees])
            );
            JSGenerate.actionIdentifiers = new Map(
                JSGenerate.actionNames.map(name => [ASTUtils._getActionIdentifier(name), name])
            );
            ASTUtils.setStoppingActions(JSGenerate.actionNames, JSGenerate.actionTrees);
            ASTUtils.setSharedBoxes([...JSGenerate.actionTrees, ...JSGenerate.startTrees]);
            JSGenerate.actionTrees.forEach((tree, i) =>
                addStack(JSGenerate.actionBlocks[i], JSGenerate.actionNames[i], () =>
                    skipUnsupportedBlocks
                        ? ASTUtils.getMethodAST(JSGenerate.actionNames[i], tree, {
                              skipUnsupportedBlocks: true
                          })
                        : ASTUtils.getMethodAST(JSGenerate.actionNames[i], tree)
                )
            );
            JSGenerate.startTrees.forEach((tree, i) =>
                addStack(JSGenerate.startBlocks[i], null, () =>
                    skipUnsupportedBlocks
                        ? ASTUtils.getMouseAST(tree, { skipUnsupportedBlocks: true })
                        : ASTUtils.getMouseAST(tree)
                )
            );

            // A stack calling a left out action stays as blocks with it, so the code calls
            // only what it defines.
            for (let i = 0; i < JSGenerate.skippedStacks.length; i++) {
                const { name } = JSGenerate.skippedStacks[i];
                if (name === null) continue;
                for (const stack of stacks.filter(({ ast }) => JSGenerate._calls(ast, name))) {
                    stacks.splice(stacks.indexOf(stack), 1);
                    JSGenerate.skippedStacks.push({
                        blk: stack.blk,
                        name: stack.name,
                        error: `CALLS "${name}" WHICH IS KEPT AS BLOCKS`
                    });
                }
            }
            JSGenerate.AST["body"].splice(0, 0, ...stacks.map(({ ast }) => ast));
            JSGenerate.convertedStacks = stacks.map(({ blk }) => blk);
            // An action's identifier hangs on every other action name, so keep its name instead.
            // Boxes may share an action's identifier, so only definitions and calls are named.
            function named(key, node) {
                const action =
                    (key === "callee" && this.type === "CallExpression") ||
                    (key === "id" && this.init?.type === "ArrowFunctionExpression");
                return action && JSGenerate.actionIdentifiers.has(node.name)
                    ? { ...node, name: JSGenerate.actionIdentifiers.get(node.name) }
                    : node;
            }
            JSGenerate.stackASTs = new Map(
                stacks.map(({ blk, ast }) => [blk, JSON.stringify(ast, named)])
            );
        } catch (e) {
            JSGenerate.generateFailed = true;
            console.error("CANNOT GENERATE ABSTRACT SYNTAX TREE\nError:", e);
        }

        if (!JSGenerate.generateFailed) {
            try {
                JSGenerate.code = astring.generate(JSGenerate.AST, { indent: "    " });
            } catch (e) {
                JSGenerate.generateFailed = true;
                console.error("CANNOT GENERATE CODE\nError: INVALID ABSTRACT SYNTAX TREE");
            }
        }

        if (JSGenerate.generateFailed) {
            JSGenerate.convertedStacks = [];
            JSGenerate.stackASTs = new Map();
            const AST = ASTUtils.BAREBONE_AST;
            AST["body"].splice(0, 0, ASTUtils.getMouseAST([]));
            JSGenerate.code = astring.generate(AST);
        } else if (ASTUtils.skippedBlocks?.size > 0) {
            console.warn(
                "JAVASCRIPT EXPORT IS INCOMPLETE\nNo mapping for: " +
                    [...ASTUtils.skippedBlocks].sort().join(", ")
            );
        }
    }

    /**
     * Whether an Abstract Syntax Tree calls the named action, directly or on each note or beat.
     *
     * @static
     * @param {Object} node - Abstract Syntax Tree node
     * @param {String} name - action name
     * @param {String} id - identifier the code calls the action by
     * @returns {Boolean}
     */
    static _calls(node, name, id = ASTUtils._getActionIdentifier(name)) {
        if (node === null || typeof node !== "object") return false;
        if (node.type === "CallExpression") {
            if (node.callee.name === id) return true;
            if (
                JSGenerate.EVENT_METHODS.includes(node.callee.property?.name) &&
                node.arguments.some(arg => arg.value === name)
            ) {
                return true;
            }
        }
        return Object.values(node).some(child => JSGenerate._calls(child, name, id));
    }

    /**
     * Runs the code generator
     * * Runs the blocks stacks tree generator
     * * Generates Abstract Syntax Trees from the blocks stacks trees
     * * Serializes the Abstract Syntax Tree into JavaScript code
     *
     * @static
     * @param {Object} activity - the Activity object
     * @param {Boolean} printStacksTree - whether to print the stacks tree in the browser console
     * @param {Boolean} printCode - whether to print the generated code in the browser console
     * @param {Object} [options] - options forwarded to JSGenerate.generateCode
     * @returns {void}
     */
    static run(printStacksTree, printCode, options = {}) {
        JSGenerate.generateStacksTree();
        if (printStacksTree) {
            console.log(
                "\n   " + "%c STACK TREES ",
                "background: greenyellow; color: midnightblue; font-weight: bold"
            );
            JSGenerate.printStacksTree();
        }

        JSGenerate.generateCode(options);

        if (printStacksTree & printCode) {
            console.log("%c _______________________________________", "color: darkorange");
        }

        if (printCode) {
            console.log(
                "\n   " + "%c CODE ",
                "background: greenyellow; color: midnightblue; font-weight: bold"
            );
            console.log(JSGenerate.code);
        }
    }
}
if (typeof module !== "undefined" && module.exports) {
    module.exports = { JSGenerate };
}
