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

   LeftBlock, FlowBlock, NOINPUTERRORMSG, getTargetTurtle, Turtle, isSafeUrl, isUnsafeObjectKey,
   i18next
 */

/* exported setupProgramBlocks */

function setupProgramBlocks(activity) {
    /**
     * Determines whether a dictionary key is a built-in turtle status property, in any language.
     *
     * @param {string} key - The dictionary key to check.
     * @returns {boolean} True if the key represents a turtle status property, false otherwise.
     */
    function isTurtleStatusKey(key) {
        return Turtle.DictActions.IsTurtleKey(key);
    }
    /**
     * Represents a block that loads the heap from a web page in the logo programming language.
     * @extends {FlowBlock}
     */
    class LoadHeapFromAppBlock extends FlowBlock {
        /**
         * Constructs a new LoadHeapFromAppBlock instance.
         */
        constructor() {
            super("loadHeapFromApp");
            this.setPalette("program", activity);
            this.setHelpString([
                _("The Load-heap-from-app block loads the heap from a web page."),
                "documentation",
                ""
            ]);

            this.formBlock({
                /**
                 * The name of the block.
                 * @type {string}
                 */
                //.TRANS: load the heap contents from a URL
                name: _("load heap from App"),

                /**
                 * The number of arguments expected by the block.
                 * @type {number}
                 */
                args: 2,

                /**
                 * The types of arguments expected by the block.
                 * @type {string[]}
                 */
                argTypes: ["textin", "textin"],

                /**
                 * The default values for arguments.
                 * @type {string[]}
                 */
                defaults: ["appName", "localhost"]
            });
        }

        /**
         * Executes the flow of the LoadHeapFromAppBlock.
         * Uses async fetch to avoid blocking the UI during network requests.
         * @param {string[]} args - The arguments passed to the block.
         * @param {Object} logo - The logo object.
         * @param {Object} turtle - The turtle object.
         * @param {Object} blk - The block object.
         */
        flow(args, logo, turtle, blk) {
            if (args[0] === null || args[1] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            const url = args[1];
            const name = String(args[0]);
            if (isUnsafeObjectKey(name)) {
                activity.errorMsg(_("The heap name is reserved."), blk);
                return;
            }

            const ensureHeap = () => {
                if (!Object.prototype.hasOwnProperty.call(logo.turtleHeaps, name)) {
                    logo.turtleHeaps[name] = [];
                }
            };

            // Use async fetch to avoid blocking the UI
            if (!isSafeUrl(url)) {
                activity.errorMsg(_("Invalid URL"), blk);
                return;
            }

            // A response that arrives after a stop or a restart is stale.
            const generation = logo.runGeneration;

            fetch(url)
                .then(response => {
                    if (!response.ok) {
                        activity.errorMsg(_("404: Page not found"), blk);
                        throw new Error("Network response was not ok");
                    }
                    return response.text();
                })
                .then(responseText => {
                    if (logo.runGeneration !== generation) return;
                    try {
                        const data = JSON.parse(responseText);
                        if (!Array.isArray(data)) {
                            throw new Error("is not array");
                        }
                        logo.turtleHeaps[name] = data;
                        // The Heap blocks read the heap of the turtle, not the named one.
                        // Copy it, as the name may be the index of another turtle.
                        logo.turtleHeaps[turtle] = name === String(turtle) ? data : data.slice();
                    } catch (e) {
                        activity.errorMsg(`${_("Error parsing JSON data:")} ${e}`, blk);
                        ensureHeap();
                    }
                })
                .catch(error => {
                    console.error("Fetch error:", error);
                    if (logo.runGeneration === generation) ensureHeap();
                });
        }
    }

    /**
     * Represents a block that saves the heap to a web page in the logo programming language.
     * @extends {FlowBlock}
     */
    class SaveHeapToAppBlock extends FlowBlock {
        /**
         * Constructs a new SaveHeapToAppBlock instance.
         */
        constructor() {
            super("saveHeapToApp");
            this.setPalette("program", activity);
            this.setHelpString([
                _("The Save-heap-to-app block saves the heap to a web page."),
                "documentation",
                ""
            ]);

            this.formBlock({
                /**
                 * The name of the block.
                 * @type {string}
                 */
                //.TRANS: save the heap contents to a URL
                name: _("save heap to App"),

                /**
                 * The number of arguments expected by the block.
                 * @type {number}
                 */
                args: 2,

                /**
                 * The types of arguments expected by the block.
                 * @type {string[]}
                 */
                argTypes: ["textin", "textin"],

                /**
                 * The default values for arguments.
                 * @type {string[]}
                 */
                defaults: ["appName", "localhost"]
            });
        }

        /**
         * Executes the flow of the SaveHeapToAppBlock.
         * @param {string[]} args - The arguments passed to the block.
         * @param {Object} logo - The logo object.
         * @param {Object} turtle - The turtle object.
         * @param {Object} blk - The block object.
         */
        flow(args, logo, turtle, blk) {
            if (args[0] === null || args[1] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            const name = String(args[0]);
            const url = args[1];
            if (isUnsafeObjectKey(name)) {
                activity.errorMsg(_("The heap name is reserved."), blk);
                return;
            }

            // Prefer the heap the Heap blocks of this turtle work on.
            const key = Object.prototype.hasOwnProperty.call(logo.turtleHeaps, turtle)
                ? turtle
                : name;
            if (Object.prototype.hasOwnProperty.call(logo.turtleHeaps, key)) {
                const data = JSON.stringify(logo.turtleHeaps[key]);
                if (!isSafeUrl(url)) {
                    activity.errorMsg(_("Invalid URL"), blk);
                    return;
                }

                const xmlHttp = new XMLHttpRequest();
                xmlHttp.open("POST", url, true);
                xmlHttp.setRequestHeader("Content-Type", "application/json;charset=UTF-8");
                xmlHttp.send(data);
            } else {
                activity.errorMsg(`${_("Cannot find a valid heap for")} ${name}`, blk);
            }
        }
    }

    /**
     * Represents a block that loads the heap from a file in the logo programming language.
     * @extends {FlowBlock}
     */
    class LoadHeapBlock extends FlowBlock {
        /**
         * Constructs a new LoadHeapBlock instance.
         */
        constructor() {
            super("loadHeap");
            this.setPalette("program", activity);
            this.setHelpString([
                _("The Load-heap block loads the heap from a file."),
                "documentation",
                ""
            ]);

            this.formBlock({
                /**
                 * The name of the block.
                 * @type {string}
                 */
                //.TRANS: load the heap from a file
                name: _("load heap"),

                /**
                 * The number of arguments expected by the block.
                 * @type {number}
                 */
                args: 1,

                /**
                 * The types of arguments expected by the block.
                 * @type {string[]}
                 */
                argTypes: ["filein"],

                /**
                 * The default values for arguments.
                 * @type {Array.<Array<null|null>>}
                 */
                defaults: [[null, null]]
            });
        }

        /**
         * Executes the flow of the LoadHeapBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Object} logo - The logo object.
         * @param {Object} turtle - The turtle object.
         * @param {number} blk - The block identifier.
         */
        flow(args, logo, turtle, blk) {
            const block = activity.blocks.blockList[blk];
            let oldHeap;
            if (turtle in logo.turtleHeaps) {
                oldHeap = logo.turtleHeaps[turtle];
            } else {
                oldHeap = [];
            }

            const c = block.connections[1];
            if (c !== null && activity.blocks.blockList[c].name === "loadFile") {
                if (args.length !== 1) {
                    activity.errorMsg(_("You must select a file."), blk);
                } else {
                    try {
                        logo.turtleHeaps[turtle] = JSON.parse(
                            activity.blocks.blockList[c].value[1]
                        );
                        if (!Array.isArray(logo.turtleHeaps[turtle])) {
                            throw new Error("is not array");
                        }
                    } catch (e) {
                        logo.turtleHeaps[turtle] = oldHeap;
                        activity.errorMsg(
                            _("The file you selected does not contain a valid heap."),
                            blk
                        );
                    }
                }
            } else {
                activity.errorMsg(_("The loadHeap block needs a loadFile block."), blk);
            }
        }
    }

    /**
     * Represents a block that loads the heap from a JSON encoding in the logo programming language.
     * @extends {FlowBlock}
     */
    class SetHeapBlock extends FlowBlock {
        /**
         * Constructs a new SetHeapBlock instance.
         */
        constructor() {
            super("setHeap");
            this.setPalette("program", activity);
            this.setHelpString([_("The Set-heap block loads the heap."), "documentation", ""]);

            this.formBlock({
                /**
                 * The name of the block.
                 * @type {string}
                 */
                //.TRANS: load the heap from a JSON encoding
                name: _("set heap"),

                /**
                 * The number of arguments expected by the block.
                 * @type {number}
                 */
                args: 1,

                /**
                 * The types of arguments expected by the block.
                 * @type {string[]}
                 */
                argTypes: ["anyin"]
            });
        }

        /**
         * Executes the flow of the SetHeapBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Object} logo - The logo object.
         * @param {Object} turtle - The turtle object.
         * @param {number} blk - The block identifier.
         */
        flow(args, logo, turtle, blk) {
            const block = activity.blocks.blockList[blk];
            let oldHeap;
            if (turtle in logo.turtleHeaps) {
                oldHeap = logo.turtleHeaps[turtle];
            } else {
                oldHeap = [];
            }

            const c = block.connections[1];
            if (c !== null) {
                try {
                    logo.turtleHeaps[turtle] = JSON.parse(activity.blocks.blockList[c].value);
                    if (!Array.isArray(logo.turtleHeaps[turtle])) {
                        throw new Error("is not array");
                    }
                } catch (e) {
                    logo.turtleHeaps[turtle] = oldHeap;
                    activity.errorMsg(
                        _("The block you selected does not contain a valid heap."),
                        blk
                    );
                }
            } else {
                activity.errorMsg(_("The Set heap block needs a heap."), blk);
            }
        }
    }

    /**
     * Represents a block that loads a dictionary from a file in the logo programming language.
     * @extends {FlowBlock}
     */
    class LoadDictBlock extends FlowBlock {
        /**
         * Constructs a new LoadDictBlock instance.
         */
        constructor() {
            super("loadDict");
            this.setPalette("program", activity);
            this.setHelpString([
                _("The Load-dictionary block loads a dictionary from a file."),
                "documentation",
                ""
            ]);

            this.formBlock({
                /**
                 * The name of the block.
                 * @type {string}
                 */
                //.TRANS: load a dictionary from a file
                name: _("load dictionary"),

                /**
                 * The number of arguments expected by the block.
                 * @type {number}
                 */
                args: 2,

                /**
                 * The types of arguments expected by the block.
                 * @type {string[]}
                 */
                argTypes: ["textin", "filein"],

                /**
                 * The labels for the arguments.
                 * @type {string[]}
                 */
                argLabels: [_("name"), _("file")],

                /**
                 * The default values for arguments.
                 * @type {Array}
                 */
                defaults: [_("My Dictionary"), [null, null]]
            });
        }

        /**
         * Executes the flow of the LoadDictBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Object} logo - The logo object.
         * @param {Object} turtle - The turtle object.
         * @param {number} blk - The block identifier.
         */
        flow(args, logo, turtle, blk) {
            const block = activity.blocks.blockList[blk];
            if (args[0] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }
            if (args[1] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            const a = args[0];
            if (isUnsafeObjectKey(a)) {
                activity.errorMsg(_("The dictionary name is reserved."), blk);
                return;
            }
            // Not sure this can happen.
            if (!(turtle in logo.turtleDicts)) {
                logo.turtleDicts[turtle] = {};
            }

            const c = block.connections[2];
            if (c !== null && activity.blocks.blockList[c].name === "loadFile") {
                if (args.length !== 2) {
                    activity.errorMsg(_("You must select a file."), blk);
                } else {
                    try {
                        const d = JSON.parse(activity.blocks.blockList[c].value[1]);
                        if (typeof d !== "object" || d === null || Array.isArray(d)) {
                            throw new Error("not an object");
                        }
                        // Is the dictionary the same as a turtle name?
                        const target = getTargetTurtle(activity.turtles, a);
                        if (target !== null) {
                            // Copy any internal entries now.
                            const k = Object.keys(d);
                            for (let i = 0; i < k.length; i++) {
                                if (isUnsafeObjectKey(k[i])) {
                                    continue;
                                }
                                Turtle.DictActions.SetDictValue(target, turtle, k[i], d[k[i]]);
                                if (!isTurtleStatusKey(k[i])) {
                                    if (
                                        !Object.prototype.hasOwnProperty.call(
                                            logo.turtleDicts[turtle],
                                            target
                                        )
                                    ) {
                                        logo.turtleDicts[turtle][target] = {};
                                    }
                                    logo.turtleDicts[turtle][target][k[i]] = d[k[i]];
                                }
                            }
                        } else {
                            logo.turtleDicts[turtle][a] = d;
                        }
                    } catch (e) {
                        activity.errorMsg(
                            _("The file you selected does not contain a valid dictionary."),
                            blk
                        );
                    }
                }
            } else {
                activity.errorMsg(_("The load dictionary block needs a load file block."), blk);
            }
        }
    }

    /**
     * Represents a block that loads a dictionary from a JSON encoding in the logo programming language.
     * @extends {FlowBlock}
     */
    class SetDictBlock extends FlowBlock {
        /**
         * Constructs a new SetDictBlock instance.
         */
        constructor() {
            super("setDictionary");
            this.setPalette("program", activity);
            this.setHelpString([
                _("The Set-dictionary block loads a dictionary."),
                "documentation",
                ""
            ]);

            this.formBlock({
                /**
                 * The name of the block.
                 * @type {string}
                 */
                //.TRANS: load a dictionary from a JSON
                name: _("set dictionary"),

                /**
                 * The number of arguments expected by the block.
                 * @type {number}
                 */
                args: 2,

                /**
                 * The types of arguments expected by the block.
                 * @type {string[]}
                 */
                argTypes: ["textin", "anyin"],

                /**
                 * The labels for the arguments.
                 * @type {string[]}
                 */
                argLabels: [_("name"), _("dictionary")],

                /**
                 * The default values for arguments.
                 * @type {Array}
                 */
                defaults: [_("My Dictionary")]
            });
        }

        /**
         * Executes the flow of the SetDictBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Object} logo - The logo object.
         * @param {Object} turtle - The turtle object.
         * @param {number} blk - The block identifier.
         */
        flow(args, logo, turtle, blk) {
            const block = activity.blocks.blockList[blk];
            if (args[0] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }
            if (args[1] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            const a = args[0];
            if (isUnsafeObjectKey(a)) {
                activity.errorMsg(_("The dictionary name is reserved."), blk);
                return;
            }
            // Not sure this can happen.
            if (!(turtle in logo.turtleDicts)) {
                logo.turtleDicts[turtle] = {};
            }

            const c = block.connections[2];
            if (c !== null) {
                try {
                    const d = JSON.parse(activity.blocks.blockList[c].value);
                    if (typeof d !== "object" || d === null || Array.isArray(d)) {
                        throw new Error("not an object");
                    }
                    // Is the dictionary the same as a turtle name?
                    const target = getTargetTurtle(activity.turtles, a);
                    if (target !== null) {
                        // Copy any internal entries now.
                        const k = Object.keys(d);
                        for (let i = 0; i < k.length; i++) {
                            if (isUnsafeObjectKey(k[i])) {
                                continue;
                            }
                            Turtle.DictActions.SetDictValue(target, turtle, k[i], d[k[i]]);
                            if (!isTurtleStatusKey(k[i])) {
                                if (
                                    !Object.prototype.hasOwnProperty.call(
                                        logo.turtleDicts[turtle],
                                        target
                                    )
                                ) {
                                    logo.turtleDicts[turtle][target] = {};
                                }
                                logo.turtleDicts[turtle][target][k[i]] = d[k[i]];
                            }
                        }
                    } else {
                        logo.turtleDicts[turtle][a] = d;
                    }
                } catch (e) {
                    activity.errorMsg(
                        _("The block you selected does not contain a valid dictionary."),
                        blk
                    );
                }
            } else {
                activity.errorMsg(_("The set dictionary block needs a dictionary."), blk);
            }
        }
    }

    /**
     * Represents a block that saves the heap to a file in the logo programming language.
     * @extends {FlowBlock}
     */
    class SaveHeapBlock extends FlowBlock {
        /**
         * Constructs a new SaveHeapBlock instance.
         */
        constructor() {
            super("saveHeap");
            this.setPalette("program", activity);
            this.setHelpString([
                _("The Save-heap block saves the heap to a file."),
                "documentation",
                ""
            ]);

            this.formBlock({
                /**
                 * The name of the block.
                 * @type {string}
                 */
                //.TRANS: save the heap to a file
                name: _("save heap"),

                /**
                 * The number of arguments expected by the block.
                 * @type {number}
                 */
                args: 1,

                /**
                 * The types of arguments expected by the block.
                 * @type {string[]}
                 */
                argTypes: ["textin"],

                /**
                 * The default values for arguments.
                 * @type {string[]}
                 */
                defaults: ["heap.json"]
            });
        }

        /**
         * Executes the flow of the SaveHeapBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Object} logo - The logo object.
         * @param {Object} turtle - The turtle object.
         */
        flow(args, logo, turtle) {
            if (args[0] !== null && turtle in logo.turtleHeaps) {
                activity.save.download(
                    "json",
                    "data:application/json;charset=utf-8," +
                        encodeURIComponent(JSON.stringify(logo.turtleHeaps[turtle])),
                    args[0]
                );
            }
        }
    }

    /**
     * Represents a block that saves a dictionary to a file in the logo programming language.
     * @extends {FlowBlock}
     */
    class SaveDictBlock extends FlowBlock {
        /**
         * Constructs a new SaveDictBlock instance.
         */
        constructor() {
            super("saveDict");
            this.setPalette("program", activity);
            this.setHelpString([
                _("The Save-dictionary block saves a dictionary to a file."),
                "documentation",
                ""
            ]);

            this.formBlock({
                /**
                 * The name of the block.
                 * @type {string}
                 */
                //.TRANS: save a dictionary to a file
                name: _("save dictionary"),

                /**
                 * The number of arguments expected by the block.
                 * @type {number}
                 */
                args: 2,

                /**
                 * The types of arguments expected by the block.
                 * @type {string[]}
                 */
                argTypes: ["textin", "textin"],

                /**
                 * The labels for the arguments.
                 * @type {string[]}
                 */
                argLabels: [_("name"), _("file")],

                /**
                 * The default values for arguments.
                 * @type {Array}
                 */
                defaults: [_("My Dictionary"), "dictionary.json"]
            });
        }

        /**
         * Executes the flow of the SaveDictBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Object} logo - The logo object.
         * @param {Object} turtle - The turtle object.
         * @param {number} blk - The block identifier.
         */
        flow(args, logo, turtle, blk) {
            const showOpenProjectError = message => {
                activity.errorMsg(message, blk);
                // Show a visible banner message in addition to the arrow highlight.
                if (typeof activity.textMsg === "function") {
                    activity.textMsg(message, 5000);
                }
            };

            if (args[0] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }
            if (args[1] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            const a = args[0];
            // Not sure this can happen.
            if (!(turtle in logo.turtleDicts)) {
                logo.turtleDicts[turtle] = {};
            }
            // Is the dictionary the same as a turtle name?
            const target = getTargetTurtle(activity.turtles, a);
            if (target === null) {
                const dictData =
                    Object.prototype.hasOwnProperty.call(logo.turtleDicts[turtle], a) &&
                    logo.turtleDicts[turtle][a] !== undefined
                        ? logo.turtleDicts[turtle][a]
                        : {};
                activity.save.download(
                    "json",
                    "data:application/json;charset=utf-8," +
                        encodeURIComponent(JSON.stringify(dictData)),
                    args[1]
                );
            } else {
                activity.save.download(
                    "json",
                    "data:application/json;charset=utf-8," +
                        encodeURIComponent(Turtle.DictActions.SerializeDict(target, turtle)),
                    args[1]
                );
            }
        }
    }

    /**
     * Represents a block that opens a palette in the logo programming language.
     * @extends {FlowBlock}
     */
    class OpenPaletteBlock extends FlowBlock {
        /**
         * Constructs a new OpenPaletteBlock instance.
         */
        constructor() {
            super("openpalette");
            this.setPalette("program", activity);
            this.setHelpString([_("The Open palette block opens a palette."), "documentation", ""]);

            this.formBlock({
                /**
                 * The name of the block.
                 * @type {string}
                 */
                name: _("open palette"),

                /**
                 * The number of arguments expected by the block.
                 * @type {number}
                 */
                args: 1,

                /**
                 * The types of arguments expected by the block.
                 * @type {string[]}
                 */
                argTypes: ["textin"],

                /**
                 * The default values for arguments.
                 * @type {string[]}
                 */
                defaults: [_("rhythm")]
            });
        }

        /**
         * Executes the flow of the OpenPaletteBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Object} logo - The logo object.
         * @param {Object} turtle - The turtle object.
         * @param {number} blk - The block identifier.
         */
        flow(args, logo, turtle, blk) {
            if (!args || args.length < 1 || args[0] === null || args[0] === undefined) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            if (!activity.blocks || !activity.blocks.palettes || !activity.blocks.palettes.dict) {
                return;
            }

            let input;
            try {
                input = String(args[0]).trim();
            } catch {
                return;
            }
            if (input === "") {
                return;
            }

            const locale =
                typeof i18next !== "undefined" && typeof i18next.language === "string"
                    ? i18next.language.replace(/_/g, "-")
                    : typeof window !== "undefined" &&
                        window.i18next &&
                        typeof window.i18next.language === "string"
                      ? window.i18next.language.replace(/_/g, "-")
                      : undefined;
            const target = input.toLowerCase();
            const targetLocale = input.toLocaleLowerCase(locale);

            for (const p in activity.blocks.palettes.dict) {
                const palette = activity.blocks.palettes.dict[p];
                if (!palette) {
                    continue;
                }
                const paletteName = palette.name || p;
                const localizedName = typeof _ === "function" ? _(paletteName) : paletteName;

                const matches = value =>
                    typeof value === "string" &&
                    (value.toLowerCase() === target ||
                        value.toLocaleLowerCase(locale) === targetLocale);

                const matchLocalized = matches(localizedName);
                const matchRaw = matches(paletteName);
                const matchKey = matches(p);

                if (matchLocalized || matchRaw || matchKey) {
                    activity.blocks.palettes.hide();
                    if (typeof palette.show === "function") {
                        palette.show();
                    } else if (typeof activity.blocks.palettes.dict[p].show === "function") {
                        activity.blocks.palettes.dict[p].show();
                    }
                    activity.blocks.palettes.show();
                    return;
                }
            }
        }
    }

    /**
     * Represents a block that removes a block in the logo programming language.
     * @extends {FlowBlock}
     */
    class DeleteBlockBlock extends FlowBlock {
        /**
         * Constructs a new DeleteBlockBlock instance.
         */
        constructor() {
            super("deleteblock");
            this.setPalette("program", activity);
            this.setHelpString([
                _("The Delete block block removes a block."),
                "documentation",
                "",
                "deletehelp"
            ]);

            this.formBlock({
                /**
                 * The name of the block.
                 * @type {string}
                 */
                //.TRANS: Move this block to the trash.
                name: _("delete block"),

                /**
                 * The number of arguments expected by the block.
                 * @type {number}
                 */
                args: 1
            });
        }

        /**
         * Executes the flow of the DeleteBlockBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Object} logo - The logo object.
         * @param {Object} turtle - The turtle object.
         * @param {number} blk - The block identifier.
         */
        flow(args, logo, turtle, blk) {
            if (args.length < 1) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                logo.stopTurtle = true;
                return;
            }

            // An empty slot arrives as null, which slips past the range check.
            if (
                !Number.isInteger(args[0]) ||
                args[0] < 0 ||
                args[0] > activity.blocks.blockList.length - 1
            ) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            // Is the block already in the trash?
            if (activity.blocks.blockList[args[0]].trash) {
                return;
            }

            // Disconnect the block.
            const c = activity.blocks.blockList[args[0]].connections[0];
            activity.blocks.blockList[args[0]].connections[0] = null;
            if (c !== null) {
                for (let i = 0; i < activity.blocks.blockList[c].connections.length; i++) {
                    if (activity.blocks.blockList[c].connections[i] === args[0]) {
                        activity.blocks.blockList[c].connections[i] = null;
                    }
                }
            }

            // Send it to the trash.
            activity.blocks.sendStackToTrash(activity.blocks.blockList[args[0]]);

            // And adjust the docs of the former connection
            activity.blocks.adjustDocks(c, true);
        }
    }

    /**
     * Represents a block that moves a block's position on the screen in the logo programming language.
     * @extends {FlowBlock}
     */
    class MoveBlockBlock extends FlowBlock {
        /**
         * Constructs a new MoveBlockBlock instance.
         */
        constructor() {
            super("moveblock");
            this.setPalette("program", activity);
            this.setHelpString([_("The Move block block moves a block."), "documentation", ""]);

            this.formBlock({
                /**
                 * The name of the block.
                 * @type {string}
                 */
                //.TRANS: Move the position of a block on the screen.
                name: _("move block"),

                /**
                 * The number of arguments expected by the block.
                 * @type {number}
                 */
                args: 3,

                /**
                 * The labels for the arguments.
                 * @type {string[]}
                 */
                argLabels: [_("block number"), _("x"), _("y")]
            });
        }

        /**
         * Executes the flow of the MoveBlockBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Object} logo - The logo object.
         * @param {Object} turtle - The turtle object.
         * @param {number} blk - The block identifier.
         */
        flow(args, logo, turtle, blk) {
            if (args.length < 3) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            if (
                !Number.isInteger(args[0]) ||
                args[0] < 0 ||
                args[0] > activity.blocks.blockList.length - 1
            ) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            const x = activity.turtles.turtleX2screenX(args[1]);
            const y = activity.turtles.turtleY2screenY(args[2]);
            activity.blocks.moveBlock(args[0], x, y);
        }
    }

    /**
     * Represents a block that runs a block in the logo programming language.
     * It accepts two types of arguments: block number or block name.
     * @extends {FlowBlock}
     */
    class RunBlockBlock extends FlowBlock {
        /**
         * Constructs a new RunBlockBlock instance.
         */
        constructor() {
            super("runblock");
            this.setPalette("program", activity);
            this.setHelpString([
                _(
                    "The Run block block runs a block. It accepts two types of arguments: block number or block name."
                ),
                "documentation",
                ""
            ]);

            this.formBlock({
                /**
                 * The name of the block.
                 * @type {string}
                 */
                //.TRANS: Run program beginning at this block.
                name: _("run block"),

                /**
                 * The number of arguments expected by the block.
                 * @type {number}
                 */
                args: 1,

                /**
                 * The types of arguments expected by the block.
                 * @type {string[]}
                 */
                argTypes: ["anyin"],

                /**
                 * The default values for arguments.
                 * @type {number[]}
                 */
                defaults: [0]
            });
        }

        /**
         * Executes the flow of the RunBlockBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Object} logo - The logo object.
         * @param {Object} turtle - The turtle object.
         * @param {number} blk - The block identifier.
         * @param {any} receivedArg - The received argument.
         * @returns {Array|undefined} - Returns an array or undefined based on the execution.
         */
        flow(args, logo, turtle, blk, receivedArg) {
            if (args.length < 1) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            if (typeof args[0] === "string") {
                // Look for a block with logo name
                let staticMatch = -1;
                for (let i = 0; i < activity.blocks.blockList.length; i++) {
                    const candidate = activity.blocks.blockList[i];
                    if (!candidate || candidate.trash) {
                        continue;
                    }

                    let matchesName;

                    if (candidate.name === "action") {
                        matchesName =
                            logo.actions &&
                            Object.prototype.hasOwnProperty.call(logo.actions, args[0]) &&
                            candidate.connections[2] === logo.actions[args[0]];
                    } else {
                        matchesName =
                            candidate.protoblock.staticLabels.length > 0 &&
                            candidate.protoblock.staticLabels[0] === args[0];
                    }

                    if (matchesName) {
                        if (candidate.name === "action") {
                            args[0] = i;
                            break;
                        }
                        if (staticMatch === -1) {
                            staticMatch = i;
                        }
                    }
                }

                if (typeof args[0] === "string" && staticMatch !== -1) {
                    args[0] = staticMatch;
                }
            }

            if (typeof args[0] === "string") {
                args[0] = -1;
            }

            if (
                !Number.isInteger(args[0]) ||
                args[0] < 0 ||
                args[0] > activity.blocks.blockList.length - 1
            ) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            if (activity.blocks.blockList[args[0]].name === "start") {
                const thisTurtle = activity.blocks.blockList[args[0]].value;
                const tur = activity.turtles.ithTurtle(thisTurtle);

                logo.initTurtle(thisTurtle);
                tur.queue = [];
                tur.parentFlowQueue = [];
                tur.unhighlightQueue = [];
                tur.parameterQueue = [];
                tur.running = true;
                logo.runFromBlock(logo, thisTurtle, args[0], 0, receivedArg);
            } else {
                return [args[0], 1];
            }
        }
    }

    /**
     * Represents a block that connects two blocks in the logo programming language.
     * @extends {FlowBlock}
     */
    class DockBlockBlock extends FlowBlock {
        /**
         * Constructs a new DockBlockBlock instance.
         */
        constructor() {
            super("dockblock");
            this.setPalette("program", activity);
            this.setHelpString([_("The Dock block connects two blocks."), "documentation", ""]);

            this.formBlock({
                /**
                 * The name of the block.
                 * @type {string}
                 */
                //.TRANS: We can connect a block to another block.
                name: _("connect blocks"),

                /**
                 * The number of arguments expected by the block.
                 * @type {number}
                 */
                args: 3,

                /**
                 * The labels for the arguments.
                 * @type {string[]}
                 */
                argLabels: [_("target block"), _("connection number"), _("block number")]
            });
        }

        /**
         * Executes the flow of the DockBlockBlock.
         * @param {Array} args - The arguments passed to the block.
         * @param {Object} logo - The logo object.
         * @param {Object} turtle - The turtle object.
         * @param {number} blk - The block identifier.
         */
        flow(args, logo, turtle, blk) {
            if (args.length < 3) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            if (
                !Number.isInteger(args[0]) ||
                args[0] < 0 ||
                args[0] > activity.blocks.blockList.length - 1
            ) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            if (args[0] === args[2]) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            if (
                !Number.isInteger(args[2]) ||
                args[2] < 0 ||
                args[2] > activity.blocks.blockList.length - 1
            ) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            if (args[1] === -1) {
                // Find the last connection.
                args[1] = activity.blocks.blockList[args[0]].connections.length - 1;
            } else if (
                args[1] < 1 ||
                args[1] > activity.blocks.blockList[args[0]].connections.length - 1
            ) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            const hasDescendantTarget = (rootIdx, targets) => {
                const stack = [rootIdx];
                const visited = new Set();
                while (stack.length > 0) {
                    const currentIdx = stack.pop();
                    if (visited.has(currentIdx)) {
                        continue;
                    }
                    visited.add(currentIdx);
                    const current = activity.blocks.blockList[currentIdx];
                    if (!current || !Array.isArray(current.connections)) {
                        continue;
                    }
                    // Scan child docks only (index >= 1); index 0 is the parent back-pointer.
                    for (let i = 1; i < current.connections.length; i++) {
                        const childIdx = current.connections[i];
                        if (!Number.isInteger(childIdx)) {
                            continue;
                        }
                        if (targets.has(childIdx)) {
                            return true;
                        }
                        stack.push(childIdx);
                    }
                }
                return false;
            };

            const clearConnection = (ownerIdx, targetIdx) => {
                const owner = activity.blocks.blockList[ownerIdx];
                if (!owner || !Array.isArray(owner.connections)) {
                    return;
                }
                for (let i = 0; i < owner.connections.length; i++) {
                    if (owner.connections[i] === targetIdx) {
                        owner.connections[i] = null;
                        break;
                    }
                }
            };

            // Reject replacing with an ancestor (or the target itself after hidden-block lookup).
            const c = activity.blocks.blockList[args[0]].connections[args[1]];
            const targets = new Set([args[0]]);
            const hasHiddenTarget =
                c !== null &&
                activity.blocks.blockList[c] &&
                activity.blocks.blockList[c].name === "hidden";
            if (hasHiddenTarget) {
                targets.add(c);
            }
            if (targets.has(args[2]) || hasDescendantTarget(args[2], targets)) {
                activity.errorMsg(_("Cannot connect a block to its own ancestor."), blk);
                return;
            }

            // Redirect to the hidden block first so any block already after it is disconnected.
            if (hasHiddenTarget) {
                args[0] = c;
                args[1] = 1;
            }

            const occupant = activity.blocks.blockList[args[0]].connections[args[1]];
            if (Number.isInteger(occupant)) {
                clearConnection(occupant, args[0]);
                activity.blocks.blockList[args[0]].connections[args[1]] = null;
            }

            // Disconnect the incoming block from its previous parent and record any enclosing clamp.
            const prevParent = activity.blocks.blockList[args[2]].connections[0];
            const hasClampHelpers =
                typeof activity.blocks.insideExpandableBlock === "function" &&
                Array.isArray(activity.blocks.clampBlocksToCheck) &&
                typeof activity.blocks.adjustExpandableClampBlock === "function";
            const prevClamp =
                Number.isInteger(prevParent) && hasClampHelpers
                    ? activity.blocks.insideExpandableBlock(args[2])
                    : null;
            if (Number.isInteger(prevParent)) {
                clearConnection(prevParent, args[2]);
            }

            activity.blocks.blockList[args[0]].connections[args[1]] = args[2];
            activity.blocks.blockList[args[2]].connections[0] = args[0];

            const targetClamp = hasClampHelpers
                ? activity.blocks.insideExpandableBlock(args[2])
                : null;
            if (Number.isInteger(prevClamp) || Number.isInteger(targetClamp)) {
                const queuedClamps = new Set();
                const queueEnclosingClamps = startClamp => {
                    for (
                        let clamp = startClamp;
                        Number.isInteger(clamp);
                        clamp = activity.blocks.insideExpandableBlock(clamp)
                    ) {
                        if (queuedClamps.has(clamp)) {
                            continue;
                        }
                        queuedClamps.add(clamp);
                        activity.blocks.clampBlocksToCheck.push([clamp, 0]);
                        const clampBlock = activity.blocks.blockList[clamp];
                        if (clampBlock && clampBlock.name === "ifthenelse") {
                            activity.blocks.clampBlocksToCheck.push([clamp, 1]);
                        }
                    }
                };

                queueEnclosingClamps(prevClamp);
                queueEnclosingClamps(targetClamp);
                activity.blocks.adjustExpandableClampBlock();
            }

            const resolveDockRoot = blockIdx => {
                if (typeof activity.blocks.findTopBlock !== "function") {
                    return blockIdx;
                }
                const topIdx = activity.blocks.findTopBlock(blockIdx);
                return Number.isInteger(topIdx) ? topIdx : blockIdx;
            };

            if (Number.isInteger(prevParent) && prevParent !== args[0]) {
                activity.blocks.adjustDocks(resolveDockRoot(prevParent), true);
            }

            activity.blocks.adjustDocks(resolveDockRoot(args[0]), true);
        }
    }

    /**
     * Represents a block that creates a new block in the logo programming language.
     * @extends {LeftBlock}
     */
    class MakeBlockBlock extends LeftBlock {
        /**
         * Constructs a new MakeBlockBlock instance.
         */
        constructor() {
            super("makeblock");
            this.setCapability("argumentLike");
            this.setPalette("program", activity);
            this.setHelpString([
                _("The Make block block creates a new block."),
                "documentation",
                "",
                "makehelp"
            ]);

            this.formBlock({
                /**
                 * The name of the block.
                 * @type {string}
                 */
                //.TRANS: Create a new block
                name: _("make block"),

                /**
                 * The number of arguments expected by the block.
                 * @type {number}
                 */
                args: 1,

                /**
                 * The type of the argument.
                 * @type {string}
                 */
                argTypes: ["anyin"],

                /**
                 * The output type of the block.
                 * @type {string}
                 */
                outType: "numberout",

                /**
                 * Flows for the block.
                 * @type {Object}
                 */
                flows: {
                    type: "arg",
                    types: ["anyin"],
                    labels: [""]
                },

                /**
                 * The default values for the arguments.
                 * @type {Array}
                 */
                defaults: [_("note")]
            });
        }

        /**
         * Handles the arguments for the MakeBlockBlock.
         * @param {Object} logo - The logo object.
         * @param {Object} turtle - The turtle object.
         * @param {number} blk - The block identifier.
         * @param {Object} receivedArg - The received argument.
         * @returns {number} The block number.
         */
        arg(logo, turtle, blk, receivedArg) {
            activity.blocks.showBlocks(); // Force blocks to be visible.
            const blockArgs = [null];
            if (activity.blocks.blockList[blk].argClampSlots.length > 0) {
                for (let i = 0; i < activity.blocks.blockList[blk].argClampSlots.length; i++) {
                    const t = logo.parseArg(
                        logo,
                        turtle,
                        activity.blocks.blockList[blk].connections[i + 2],
                        blk,
                        receivedArg
                    );
                    blockArgs.push(t);
                }
            }
            const cblk = activity.blocks.blockList[blk].connections[1];
            const name = logo.parseArg(logo, turtle, cblk, blk, receivedArg);
            const blockNumber = activity.blocks.blockList.length;

            const tur = activity.turtles.ithTurtle(turtle);

            const x = activity.turtles.turtleX2screenX(tur.x);
            const y = activity.turtles.turtleY2screenY(tur.y);

            // We need to wait for the new block to load before continuing
            tur.doWait(1);

            // We special case note blocks. The name may be typed in English or
            // in the current language.
            //.TRANS: a musical note consisting of pitch and duration
            if (name === "note" || name === _("note")) {
                let p, o, v;
                switch (blockArgs.length) {
                    case 1:
                        p = "sol";
                        o = 4;
                        v = 4;
                        break;
                    case 2:
                        p = blockArgs[1];
                        o = 4;
                        v = 4;
                        break;
                    case 3:
                        p = blockArgs[1];
                        o = blockArgs[2];
                        v = 4;
                        break;
                    default:
                        p = blockArgs[1];
                        o = blockArgs[2];
                        v = blockArgs[3];
                        break;
                }

                const newNote = [
                    [0, "newnote", x, y, [null, 1, 4, 8]],
                    [1, "divide", 0, 0, [0, 2, 3]],
                    [2, ["number", { value: 1 }], 0, 0, [1]],
                    [3, ["number", { value: v }], 0, 0, [1]],
                    [4, "vspace", 0, 0, [0, 5]],
                    [5, "pitch", 0, 0, [4, 6, 7, null]],
                    [6, ["solfege", { value: p }], 0, 0, [5]],
                    [7, ["number", { value: o }], 0, 0, [5]],
                    [8, "hidden", 0, 0, [0, null]]
                ];
                activity.blocks.loadNewBlocks(newNote);
                return blockNumber;
            } else if (name === "start" || name === _("start")) {
                const newBlock = [[0, "start", x, y, [null, null, null]]];
                activity.blocks.loadNewBlocks(newBlock);
                return blockNumber;
            } else if (name === "silence" || name === _("silence")) {
                const newBlock = [[0, "rest2", x, y, [null, null]]];
                activity.blocks.loadNewBlocks(newBlock);
                return blockNumber;
            } else if (name === "tempo" || name === _("tempo")) {
                let bpm, beat;
                switch (blockArgs.length) {
                    case 1:
                        bpm = 90;
                        beat = 4;
                        break;
                    case 2:
                        bpm = blockArgs[1];
                        beat = 4;
                        break;
                    default:
                        bpm = blockArgs[1];
                        beat = blockArgs[2];
                        break;
                }
                const newTempo = [
                    [0, "setbpm3", x, y, [null, 1, 2, 5]],
                    [1, ["number", { value: bpm }], 0, 0, [0]],
                    [2, "divide", 0, 0, [0, 3, 4]],
                    [3, ["number", { value: 1 }], 0, 0, [2]],
                    [4, ["number", { value: beat }], 0, 0, [2]],
                    [5, "vspace", 0, 0, [0, null]]
                ];
                activity.blocks.loadNewBlocks(newTempo);
                return blockNumber;
            } else if (name === "volume" || name === _("volume")) {
                let synth, vol;
                switch (blockArgs.length) {
                    case 1:
                        synth = "piano";
                        vol = 50;
                        break;
                    case 2:
                        synth = blockArgs[1];
                        vol = 50;
                        break;
                    default:
                        synth = blockArgs[1];
                        vol = blockArgs[2];
                        break;
                }
                const newVolume = [
                    [0, "setsynthvolume", x, y, [null, 1, 2, null]],
                    [1, ["voicename", { value: synth }], 0, 0, [0]],
                    [2, ["number", { value: vol }], 0, 0, [0]]
                ];
                activity.blocks.loadNewBlocks(newVolume);
                return blockNumber;
            } else if (name === "instrument" || name === _("instrument")) {
                let instr = blockArgs.length > 1 ? blockArgs[1] : "piano";
                const newInstrument = [
                    [0, "settimbre", x, y, [null, 1, null, 2]],
                    [1, ["voicename", { value: instr }], 0, 0, [0]],
                    [2, "hidden", 0, 0, [0, null]]
                ];
                activity.blocks.loadNewBlocks(newInstrument);
                return blockNumber;
            } else {
                const obj = activity.blocks.palettes.getProtoNameAndPalette(name);
                const protoblk = obj[0];
                const protoName = obj[2];
                if (protoblk === null) {
                    activity.errorMsg(`${_("Cannot find block")} ${name}`, blk);
                    return 0;
                } else {
                    const newBlock = [[0, protoName, x, y, [null]]];
                    for (
                        let i = 1;
                        i < activity.blocks.protoBlockDict[protoblk].dockTypes.length;
                        i++
                    ) {
                        // Type check and handle args
                        if (i < blockArgs.length) {
                            const arg = blockArgs[i];
                            const dockType = activity.blocks.protoBlockDict[protoblk].dockTypes[i];

                            if (typeof arg === "number") {
                                if (!["anyin", "numberin"].includes(dockType)) {
                                    activity.errorMsg(
                                        _("Warning: block argument type mismatch"),
                                        blk
                                    );
                                }
                                newBlock.push([i, ["number", { value: arg }], 0, 0, [0]]);
                                newBlock[0][4].push(i);
                            } else if (typeof arg === "string") {
                                if (!["anyin", "textin"].includes(dockType)) {
                                    activity.errorMsg(
                                        _("Warning: block argument type mismatch"),
                                        blk
                                    );
                                }
                                newBlock.push([i, ["string", { value: arg }], 0, 0, [0]]);
                                newBlock[0][4].push(i);
                            } else if (typeof arg === "boolean") {
                                if (!["anyin", "booleanin"].includes(dockType)) {
                                    activity.errorMsg(
                                        _("Warning: block argument type mismatch"),
                                        blk
                                    );
                                }
                                newBlock.push([i, ["boolean", { value: arg }], 0, 0, [0]]);
                                newBlock[0][4].push(i);
                            } else {
                                activity.errorMsg(
                                    _("Warning: block argument type unhandled:") + " " + typeof arg,
                                    blk
                                );

                                console.warn("Unhandled argument type", arg);
                                newBlock[0][4].push(null);
                            }
                        } else {
                            newBlock[0][4].push(null);
                        }
                    }

                    activity.blocks.loadNewBlocks(newBlock);
                    return blockNumber;
                }
            }
        }
    }

    /**
     * Represents a block that is used to open a project from a web page in the logo programming language.
     * @extends {FlowBlock}
     */
    class OpenProjectBlock extends FlowBlock {
        /**
         * Constructs a new OpenProjectBlock instance.
         */
        constructor() {
            super("openProject");
            this.setPalette("program", activity);
            this.setHelpString([
                _("The Open project block is used to open a project from a web page."),
                "documentation",
                ""
            ]);

            this.formBlock({
                /**
                 * The name of the block.
                 * @type {string}
                 */
                name: _("open project"),

                /**
                 * The number of arguments expected by the block.
                 * @type {number}
                 */
                args: 1,

                /**
                 * The type of the argument.
                 * @type {string}
                 */
                argTypes: ["textin"],

                /**
                 * The default values for the arguments.
                 * @type {Array}
                 */
                defaults: ["url"]
            });
        }

        /**
         * Handles the flow of the OpenProjectBlock.
         * @param {Array} args - The arguments provided to the block.
         * @param {Object} logo - The logo object.
         * @param {Object} turtle - The turtle object.
         * @param {number} blk - The block identifier.
         */
        flow(args, logo, turtle, blk) {
            const showOpenProjectError = message => {
                activity.errorMsg(message, blk);
                // Keep the block arrow indicator and also show a visible text banner.
                if (typeof activity.textMsg === "function") {
                    activity.textMsg(message, 5000);
                }
            };

            if (args[0] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                return;
            }

            const url = args[0];

            // We only allow opening Music Blocks project hosts (and the current host).
            // This prevents untrusted projects from opening arbitrary external sites.
            const trimmedUrl = String(url).trim();
            // Disallow bare domains like "evil.com" (treated as a relative path by URL()).
            // Accept either absolute http(s) URLs or explicit relative paths (starting with '/').
            if (!/^https?:\/\//i.test(trimmedUrl) && !/^\//.test(trimmedUrl)) {
                showOpenProjectError(
                    _(
                        "Please enter a valid project URL (for example: /index.html?id=123&run=true)."
                    )
                );
                return;
            }

            let parsedUrl;
            try {
                // Allow relative URLs by resolving against the current page.
                parsedUrl = new URL(trimmedUrl, window.location.href);
            } catch (e) {
                showOpenProjectError(
                    _(
                        "Please enter a valid project URL (for example: /index.html?id=123&run=true)."
                    )
                );
                return;
            }

            // Use the centralized isSafeUrl utility (from utils.js) to enforce
            // only http: and https: protocols, preventing open redirect attacks
            // via javascript:, data:, vbscript:, or other dangerous URI schemes.
            if (!isSafeUrl(parsedUrl.href)) {
                showOpenProjectError(
                    _(
                        "Please enter a valid project URL (for example: /index.html?id=123&run=true)."
                    )
                );
                return;
            }

            const allowedHosts = new Set([
                window.location.hostname,
                "musicblocks.sugarlabs.org",
                "musicblocks.net",
                "www.musicblocks.net"
            ]);
            if (!allowedHosts.has(parsedUrl.hostname)) {
                showOpenProjectError(
                    _(
                        "Only Music Blocks project links are allowed (same site, musicblocks.sugarlabs.org, musicblocks.net)."
                    )
                );
                return;
            }

            const win = window.open(parsedUrl.href, "_blank", "noopener,noreferrer");
            if (win === null) {
                // Browser has blocked it.
                activity.errorMsg(_("Please allow popups for this site"), 3000);
            }
        }
    }

    new DeleteBlockBlock().setup(activity);
    new MoveBlockBlock().setup(activity);
    new RunBlockBlock().setup(activity);
    new DockBlockBlock().setup(activity);
    new MakeBlockBlock().setup(activity);
    new OpenProjectBlock().setup(activity);
    new OpenPaletteBlock().setup(activity);
    new LoadHeapFromAppBlock().setup(activity);
    new SaveHeapToAppBlock().setup(activity);
    new SaveDictBlock().setup(activity);
    new LoadDictBlock().setup(activity);
    new SetDictBlock().setup(activity);
    new SaveHeapBlock().setup(activity);
    new LoadHeapBlock().setup(activity);
    new SetHeapBlock().setup(activity);
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { setupProgramBlocks };
}
