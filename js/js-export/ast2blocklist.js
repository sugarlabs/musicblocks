/**
 * MusicBlocks v3.6.2
 *
 * @author Elwin Li
 *
 * @copyright 2025 Elwin Li
 *
 * @license
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

/**
 * This class provides two static methods to convert an AST generated from JavaScript code
 * to a blockList (https://github.com/sugarlabs/musicblocks/blob/master/js/README.md#about-the-internal-block-format)
 * which can be loaded into the musicblocks UI by calling `blocks.loadNewBlocks(blockList)`.
 *
 * Usage:
 *   let blockList = AST2BlockList.toBlockList(AST, config);
 */
class AST2BlockList {
    /**
     * Returns whether a string names an interval (e.g. "major 3"), which the
     * intervalname block turns into a number of semitones.
     *
     * @param {String} name - candidate interval name
     * @returns {Boolean} whether name is an interval name
     */
    static _isIntervalName(name) {
        const intervals =
            (typeof window !== "undefined" && window.INTERVALVALUES) ||
            (typeof INTERVALVALUES !== "undefined" && INTERVALVALUES) ||
            require("../utils/musicutils-constants").INTERVALVALUES;
        return Object.prototype.hasOwnProperty.call(intervals, name);
    }

    /**
     * Returns whether a value can be shown by the picker block of an argument type. The
     * accidentalname and invertmode blocks only know the values in their pie menus.
     *
     * @param {String} type - argument type, which is also the name of its block
     * @param {*} value - candidate value
     * @returns {Boolean} false if the block is a picker that does not have the value
     */
    static _isPickerValue(type, value) {
        if (type === "accidentalname") {
            const constants =
                (typeof window !== "undefined" && window.MusicUtilsConstants) ||
                require("../utils/musicutils-constants");
            return constants.ACCIDENTALNAMES.includes(value);
        }
        if (type === "invertmode") {
            const i18n =
                (typeof window !== "undefined" && window.MusicUtilsI18n) ||
                require("../utils/musicutils-i18n");
            return i18n.INVERTMODES.some(mode => mode[1] === value);
        }
        return true;
    }

    /**
     * Returns whether a pitch name is solfege (sol, ti♭, ...) rather than a note name (G, B♭, ...),
     * using the same test as the rest of Music Blocks. Microtonal prefixes (e.g. "^C", "vvD♭")
     * are stripped first, so a note name keeps its block.
     *
     * @param {String} note - pitch name
     * @returns {Boolean} whether note is solfege
     */
    static _isSolfege(note) {
        const solfege =
            (typeof window !== "undefined" && window.MusicUtilsSolfege) ||
            require("../utils/musicutils-solfege");
        const pitch =
            (typeof window !== "undefined" && window.MusicUtilsPitch) ||
            require("../utils/musicutils-pitch");
        const constants =
            (typeof window !== "undefined" && window.MusicUtilsConstants) ||
            require("../utils/musicutils-constants");
        const stripped = pitch.stripMicrotonalPrefix(note);
        // noteIsSolfege only knows the spellings in SOLFEGECONVERSIONTABLE, so check every note
        // spelling first (E♯, F♭, C𝄪, ...), in the ASCII form ALLNOTENAMES uses.
        const ascii = stripped
            .replace(constants.DOUBLESHARP, "x")
            .replace(constants.DOUBLEFLAT, "bb")
            .replace(constants.SHARP, "#")
            .replace(constants.FLAT, "b");
        if (constants.ALLNOTENAMES.includes(ascii)) {
            return false;
        }
        return solfege.noteIsSolfege(stripped);
    }

    /**
     * Returns a deep copy of an AST. Regular expression literal values are
     * shared, since nothing here changes them.
     *
     * @param {*} node - Acorn-generated AST (or part of one)
     * @returns {*} copy of node
     */
    static _copyAST(node) {
        if (Array.isArray(node)) return node.map(AST2BlockList._copyAST);
        if (node === null || typeof node !== "object" || node instanceof RegExp) return node;
        const copy = {};
        for (const [key, value] of Object.entries(node)) {
            copy[key] = AST2BlockList._copyAST(value);
        }
        return copy;
    }

    /**
     * An action that reports its Stop block takes a third parameter that is true when it is
     * called from a loop, and ends early at a Stop that has blocks after it otherwise:
     * `if (inLoop) { f = true; } else { return mouse.ENDFLOW; }`. Puts back the plain
     * `f = true` and drops the parameter, leaving the code the importer already reads.
     * Anything else that reads the parameter is left alone.
     *
     * @static
     * @param {Object} fn - function node, changed in place
     * @returns {void}
     */
    static _dropInLoopParam(fn) {
        const param = fn.params && fn.params[2];
        if (
            !param ||
            param.type !== "AssignmentPattern" ||
            param.left.type !== "Identifier" ||
            !/^stop\d+$/.test(param.left.name) ||
            param.right.value !== false ||
            !fn.body ||
            fn.body.type !== "BlockStatement"
        ) {
            return;
        }
        const name = param.left.name;
        const generated = statement =>
            statement.type === "IfStatement" &&
            statement.test.type === "Identifier" &&
            statement.test.name === name &&
            statement.consequent.type === "BlockStatement" &&
            statement.consequent.body.length === 1 &&
            statement.alternate &&
            statement.alternate.type === "BlockStatement" &&
            statement.alternate.body.length === 1 &&
            statement.alternate.body[0].type === "ReturnStatement" &&
            statement.alternate.body[0].argument &&
            statement.alternate.body[0].argument.type === "MemberExpression" &&
            statement.alternate.body[0].argument.object.name === "mouse" &&
            statement.alternate.body[0].argument.property.name === "ENDFLOW";
        let uses = 0;
        const count = node => {
            if (Array.isArray(node)) {
                node.forEach(count);
            } else if (node !== null && typeof node === "object") {
                if (node.type === "Identifier" && node.name === name) uses++;
                Object.values(node).forEach(count);
            }
        };
        count(fn.body);
        const found = fn.body.body.filter(generated);
        if (found.length !== uses) return;
        fn.body.body = fn.body.body.map(statement =>
            generated(statement) ? statement.consequent.body[0] : statement
        );
        fn.params.splice(2, 1);
    }

    /**
     * Whether control can't run past the end of a statement: it is a break, return,
     * continue or throw, or a block or if/else whose every path ends in one. Only an
     * if/else with a block on each side counts, as that is the only form converted.
     *
     * @param {Object} statement - Acorn-generated AST statement, or undefined
     * @returns {Boolean}
     */
    static _endsWithExit(statement) {
        if (!statement) return false;
        if (statement.type === "BlockStatement") {
            return AST2BlockList._endsWithExit(statement.body[statement.body.length - 1]);
        }
        if (statement.type === "IfStatement") {
            return (
                statement.consequent.type === "BlockStatement" &&
                statement.alternate !== null &&
                statement.alternate.type === "BlockStatement" &&
                AST2BlockList._endsWithExit(statement.consequent) &&
                AST2BlockList._endsWithExit(statement.alternate)
            );
        }
        return [
            "BreakStatement",
            "ReturnStatement",
            "ContinueStatement",
            "ThrowStatement"
        ].includes(statement.type);
    }

    /**
     * Whether a node holds an unlabeled `break` that would leave the switch around it, that
     * is, one not inside a loop, a switch or a function of its own.
     *
     * @param {Object} node - Acorn-generated AST (or part of one)
     * @returns {Boolean}
     */
    static _hasSwitchBreak(node) {
        if (node === null || typeof node !== "object") return false;
        if (Array.isArray(node)) return node.some(child => AST2BlockList._hasSwitchBreak(child));
        if (node.type === "BreakStatement") return node.label === null;
        if (
            [
                "ForStatement",
                "ForInStatement",
                "ForOfStatement",
                "WhileStatement",
                "DoWhileStatement",
                "SwitchStatement",
                "FunctionDeclaration",
                "FunctionExpression",
                "ArrowFunctionExpression"
            ].includes(node.type)
        ) {
            return false;
        }
        return Object.values(node).some(child => AST2BlockList._hasSwitchBreak(child));
    }

    /**
     * Calls visit for every identifier in a node that can name a variable, with the node that
     * holds it. Names of properties, as in `mouse.i` or `{ i: 1 }`, are left out. When visit
     * returns false for a node, what is inside it is skipped.
     *
     * @param {Object} node - Acorn-generated AST (or part of one)
     * @param {Function} visit - called with each node and the node around it
     * @param {Object} [parent] - node around this one
     * @returns {void}
     */
    static _walkVariables(node, visit, parent = null) {
        if (Array.isArray(node)) {
            node.forEach(child => AST2BlockList._walkVariables(child, visit, parent));
            return;
        }
        if (node === null || typeof node !== "object") return;
        if (visit(node, parent) === false) return;
        for (const [key, value] of Object.entries(node)) {
            if ((key === "property" || key === "key") && !node.computed) continue;
            AST2BlockList._walkVariables(value, visit, node);
        }
    }

    /**
     * Returns the counter of a for loop.
     *
     * @param {Object} node - Acorn-generated AST node
     * @returns {Object|null} identifier the loop declares first, or null
     */
    static _loopCounter(node) {
        if (node.type !== "ForStatement" || node.init?.type !== "VariableDeclaration") return null;
        const { id } = node.init.declarations[0];
        return id.type === "Identifier" ? id : null;
    }

    /**
     * Whether a function has a variable of its own with a name, so that the name can't mean a
     * variable from outside it.
     *
     * @param {Object} node - Acorn-generated AST of a function
     * @param {String} name - name of the variable
     * @returns {Boolean}
     */
    static _declaresVariable(node, name) {
        let declared = node.params.some(
            param => param.type === "Identifier" && param.name === name
        );
        AST2BlockList._walkVariables(node.body, child => {
            if (/Function/.test(child.type)) return false;
            // `let` and `const` count only at the top of the function, `var` also in a block
            if (
                child.type === "VariableDeclaration" &&
                (child.kind === "var" || (node.body.body || []).includes(child)) &&
                child.declarations.some(({ id }) => id.type === "Identifier" && id.name === name)
            ) {
                declared = true;
            }
            return !declared;
        });
        return declared;
    }

    /**
     * Returns the places where a loop reads its counter, in its body or to set how often it
     * runs. A loop inside it that declares a counter of the same name has its own, so it is
     * skipped. A Repeat block sets how often it runs beforehand, so a body that changes its
     * counter is rejected.
     *
     * @param {Object} loop - for loop with a counter
     * @returns {Object[]} identifiers that are the counter
     */
    static _loopCounterUses(loop) {
        const { name } = AST2BlockList._loopCounter(loop);
        const uses = [];
        const inFunction = new Set();
        let changed = false;
        const parts = [...loop.init.declarations.slice(1), loop.body];
        AST2BlockList._walkVariables(parts, (node, parent) => {
            if (AST2BlockList._loopCounter(node)?.name === name) {
                // `var` declares the same counter again, unless the loop is in a function
                if (node.init.kind === "var" && !inFunction.has(node)) changed = true;
                return false;
            }
            if (/Function/.test(node.type)) {
                // The name means another variable in a function that declares it
                if (AST2BlockList._declaresVariable(node, name)) return false;
                AST2BlockList._walkVariables(node, child => {
                    inFunction.add(child);
                    return true;
                });
            }
            if (node.type !== "Identifier" || node.name !== name) return true;
            uses.push(node);
            if (
                (parent.type === "AssignmentExpression" && parent.left === node) ||
                parent.type === "UpdateExpression" ||
                (parent.type === "VariableDeclarator" && parent.id === node) ||
                (parent.params || []).includes(node)
            ) {
                changed = true;
            }
            return true;
        });
        if (changed) {
            throw { prefix: "Unsupported statement: ", start: loop.start, end: loop.end };
        }
        return uses;
    }

    /**
     * A Repeat block has no counter, so a counter that is used becomes a box. Boxes are shared by
     * the whole project, unlike a counter, so gives every such counter a name of its own:
     * otherwise the loop would overwrite a variable, or a counter in an action or another
     * mouse, that has the same name. Renames in place.
     *
     * @param {Object} AST - Acorn-generated AST of the program
     * @returns {void}
     */
    static _nameLoopCounters(AST) {
        const loops = [];
        const inLoops = new Set();
        const original = new Set();
        const find = (node, scope) => {
            AST2BlockList._walkVariables(node, child => {
                if (child !== node && /Function/.test(child.type)) {
                    find(child, child);
                    return false;
                }
                const counter = AST2BlockList._loopCounter(child);
                if (counter) {
                    const uses = AST2BlockList._loopCounterUses(child);
                    const own = [counter, child.test?.left, child.update?.argument, ...uses].filter(
                        id => id?.type === "Identifier" && id.name === counter.name
                    );
                    own.forEach(id => inLoops.add(id));
                    original.add(counter.name);
                    if (uses.length > 0) loops.push({ loop: child, own, scope });
                }
                return true;
            });
        };
        find(AST, AST);
        if (loops.length === 0) return;

        // Names of everything else, including boxes named by a string
        const taken = new Set();
        AST2BlockList._walkVariables(AST, node => {
            if (node.type === "Identifier" && !inLoops.has(node)) taken.add(node.name);
            if (node.type === "Literal" && typeof node.value === "string") taken.add(node.value);
            return true;
        });

        for (const { loop, own, scope } of loops) {
            const { name } = own[0];
            if (loop.init.kind === "var") {
                // Unlike `let`, `var` can be read outside the loop, where it is not renamed
                AST2BlockList._walkVariables(scope, node => {
                    if (
                        node !== scope &&
                        /Function/.test(node.type) &&
                        AST2BlockList._declaresVariable(node, name)
                    ) {
                        return false;
                    }
                    if (node.type === "Identifier" && node.name === name && !inLoops.has(node)) {
                        throw {
                            prefix: "Unsupported statement: ",
                            start: loop.start,
                            end: loop.end
                        };
                    }
                    return true;
                });
            }
            let unique = name;
            for (let n = 2; taken.has(unique) || (n > 2 && original.has(unique)); n++) {
                unique = `${name}${n}`;
            }
            taken.add(unique);
            own.forEach(id => {
                id.name = unique;
            });
        }
    }

    /**
     * Rewrites, in place, the code JSGenerate writes for Stop blocks back to
     * plain `break` statements, which the config maps to the Stop block:
     * - `{ let f = false; loop { ...; f = true; ...; if (f) break; } }` becomes
     *   the loop, with `break` for each `f = true`;
     * - an action that reports its Stop block (`let f = false; ...; f = true; ...;
     *   return f ? mouse.STOPFLOW : mouse.ENDFLOW`) becomes the action with `break` and
     *   `return mouse.ENDFLOW`, and `if ((await action(mouse)) === "STOPFLOW") <Stop>`
     *   becomes the plain action call;
     * - `return mouse.ENDFLOW` / `return mouse.ENDMOUSE` that is not the last
     *   statement of a function (a Stop with no loop around it) becomes `break`;
     * - `let f = false; <clamp>; if (f) <leave>` drops the flag and the check,
     *   with `break` for each `f = true` inside the clamp;
     * - a labeled block (`stop0: { ... }`) becomes the plain block, and its
     *   labeled `break` stays a Stop block;
     * - the `break` that ends every switch case is dropped, since cases don't
     *   fall through and it isn't a Stop block.
     *
     * @param {Object} node - Acorn-generated AST (or part of one)
     * @param {Boolean} [isFunctionBody=false] - whether node is a function body
     * @returns {void}
     */
    static _normalizeStops(node, isFunctionBody = false) {
        if (node === null || typeof node !== "object") return;

        // Only the names ASTUtils generates for Stop blocks (and `let`, which
        // exported boxes don't use), so hand-written flags and labels are
        // left alone.
        const isStopLabel = label => /^stop\d+$/.test(label.name);
        const isStopFlag = declaration =>
            declaration.kind === "let" &&
            /^(?:_*stopLoop|stop\d+)$/.test(declaration.declarations[0].id.name);

        // A Case block never falls through: only the matching Case runs. A JavaScript case
        // that falls into the next one would lose that code, so report it as unsupported.
        if (node.type === "SwitchStatement") {
            for (const switchCase of node.cases.slice(0, -1)) {
                const lastStatement = switchCase.consequent[switchCase.consequent.length - 1];
                if (!AST2BlockList._endsWithExit(lastStatement)) {
                    throw {
                        prefix: "Unsupported statement: ",
                        start: switchCase.start,
                        end: switchCase.end
                    };
                }
            }
            // A `break` nested in a case (in an if, say) only leaves the switch, but it would
            // become a Stop block, which ends the loop or stack around the Switch. The exporter
            // never writes one there: a Stop in a case is a flag, a return or a labeled break.
            for (const switchCase of node.cases) {
                if (
                    switchCase.consequent.some(
                        statement =>
                            statement.type !== "BreakStatement" &&
                            AST2BlockList._hasSwitchBreak(statement)
                    )
                ) {
                    throw {
                        prefix: "Unsupported statement: ",
                        start: switchCase.start,
                        end: switchCase.end
                    };
                }
            }
        }

        const isFunction = ["ArrowFunctionExpression", "FunctionExpression"].includes(node.type);
        if (isFunction) AST2BlockList._dropInLoopParam(node);
        // The Stop flags this function declares, for the call-site check below: setting
        // any other variable in that branch is the user's own code.
        const declared = new Set();
        if (isFunction) {
            const find = child => {
                if (Array.isArray(child)) {
                    child.forEach(find);
                } else if (child !== null && typeof child === "object") {
                    if (
                        child.type === "VariableDeclaration" &&
                        child.declarations.length === 1 &&
                        child.declarations[0].id.type === "Identifier" &&
                        child.declarations[0].init !== null &&
                        child.declarations[0].init.value === false &&
                        isStopFlag(child)
                    ) {
                        declared.add(child.declarations[0].id.name);
                    }
                    Object.values(child).forEach(find);
                }
            };
            find(node.body);
        }
        if (isFunction) AST2BlockList._declaredStopFlags.push(declared);
        for (const [key, value] of Object.entries(node)) {
            if (Array.isArray(value)) {
                value.forEach(child => AST2BlockList._normalizeStops(child));
            } else {
                AST2BlockList._normalizeStops(value, isFunction && key === "body");
            }
        }
        const visibleFlags = new Set(AST2BlockList._declaredStopFlags.flatMap(set => [...set]));
        if (isFunction) AST2BlockList._declaredStopFlags.pop();

        let list = null;
        if (node.type === "Program" || node.type === "BlockStatement") {
            list = node.body;
        } else if (node.type === "SwitchCase") {
            list = node.consequent;
            const lastStatement = list[list.length - 1];
            if (lastStatement && lastStatement.type === "BreakStatement" && !lastStatement.label) {
                list.pop();
            }
        }
        if (node.type === "IfStatement") {
            for (const key of ["consequent", "alternate"]) {
                const branch = node[key];
                if (branch && branch.type === "LabeledStatement") {
                    // Any other label here would reach the if mapping, which
                    // expects a block, so report it like other unsupported code.
                    if (!isStopLabel(branch.label) || branch.body.type !== "BlockStatement") {
                        throw {
                            prefix: "Unsupported statement: ",
                            start: branch.start,
                            end: branch.end
                        };
                    }
                    node[key] = branch.body;
                }
            }
        }
        if (list === null) return;

        const toBreak = statement => ({
            type: "BreakStatement",
            label: null,
            start: statement.start,
            end: statement.end
        });

        // Labeled blocks that only exist so a Stop can leave them.
        for (let i = list.length - 1; i >= 0; i--) {
            const statement = list[i];
            if (
                statement.type === "LabeledStatement" &&
                isStopLabel(statement.label) &&
                statement.body.type === "BlockStatement"
            ) {
                if (node.type === "SwitchCase") {
                    list.splice(i, 1, ...statement.body.body);
                } else {
                    list[i] = statement.body;
                }
            }
        }

        // Only the statements the exporter writes for a Stop: a break, the end of the
        // action, or the flag assignment. Anything else in the branch is the user's code.
        const isGeneratedStop = consequent => {
            const only =
                consequent.type === "BlockStatement"
                    ? consequent.body.length === 1
                        ? consequent.body[0]
                        : null
                    : consequent;
            if (only === null) return false;
            if (only.type === "BreakStatement") return true;
            if (only.type === "ReturnStatement") {
                return (
                    only.argument !== null &&
                    only.argument.type === "MemberExpression" &&
                    only.argument.object.name === "mouse" &&
                    ["ENDFLOW", "ENDMOUSE"].includes(only.argument.property.name)
                );
            }
            return (
                only.type === "ExpressionStatement" &&
                only.expression.type === "AssignmentExpression" &&
                only.expression.operator === "=" &&
                only.expression.left.type === "Identifier" &&
                visibleFlags.has(only.expression.left.name) &&
                only.expression.right.value === true
            );
        };

        // True when the flag appears only where the exporter puts it: its declaration, the
        // `flag = true` Stop assignments and the final return. A hand-written read of the
        // flag would lose its value if the importer dropped the declaration.
        const onlyGeneratedFlagUses = (body, flag) => {
            let total = 0;
            let generated = 0;
            const visit = child => {
                if (Array.isArray(child)) {
                    child.forEach(visit);
                } else if (child !== null && typeof child === "object") {
                    if (child.type === "Identifier" && child.name === flag) total++;
                    if (
                        child.type === "AssignmentExpression" &&
                        child.operator === "=" &&
                        child.left.type === "Identifier" &&
                        child.left.name === flag &&
                        child.right.value === true
                    ) {
                        generated++; // the assigned flag itself
                    }
                    Object.values(child).forEach(visit);
                }
            };
            visit(body);
            // declaration + final return test + every `flag = true`
            return total === 2 + generated;
        };

        // `f = true` statements for flag f, anywhere inside node, become break.
        const replaceFlagSets = (inside, flag) => {
            const setsFlag = child =>
                child.type === "ExpressionStatement" &&
                child.expression.type === "AssignmentExpression" &&
                child.expression.operator === "=" &&
                child.expression.left.type === "Identifier" &&
                child.expression.left.name === flag &&
                child.expression.right.value === true;
            const visit = child => {
                if (Array.isArray(child)) {
                    child.forEach((item, j) => {
                        if (item && typeof item === "object" && setsFlag(item)) {
                            child[j] = toBreak(item);
                        } else {
                            visit(item);
                        }
                    });
                } else if (child !== null && typeof child === "object") {
                    Object.values(child).forEach(visit);
                }
            };
            visit(inside);
        };
        const falseFlag = statement =>
            statement.type === "VariableDeclaration" &&
            statement.declarations.length === 1 &&
            statement.declarations[0].id.type === "Identifier" &&
            statement.declarations[0].init !== null &&
            statement.declarations[0].init.value === false &&
            isStopFlag(statement)
                ? statement.declarations[0].id.name
                : null;

        // let f = false; ...; f = true; ...; return f ? mouse.STOPFLOW : mouse.ENDFLOW
        // is an action with a Stop block: back to `break` and a plain return.
        if (isFunctionBody && list.length > 1) {
            const last = list[list.length - 1];
            const flag = falseFlag(list[0]);
            const value = last.type === "ReturnStatement" ? last.argument : null;
            if (
                flag !== null &&
                value !== null &&
                value.type === "ConditionalExpression" &&
                value.test.type === "Identifier" &&
                value.test.name === flag &&
                value.consequent.type === "MemberExpression" &&
                value.consequent.object.name === "mouse" &&
                value.consequent.property.name === "STOPFLOW" &&
                onlyGeneratedFlagUses(list, flag)
            ) {
                last.argument = value.alternate;
                list.shift();
                replaceFlagSets(list, flag);
            }
        }

        // if ((await action(mouse)) === "STOPFLOW") <Stop>; is a plain action call, the
        // Stop being the one inside the action.
        list.forEach((statement, i) => {
            if (
                statement.type === "IfStatement" &&
                !statement.alternate &&
                statement.test.type === "BinaryExpression" &&
                statement.test.operator === "===" &&
                statement.test.left.type === "AwaitExpression" &&
                statement.test.right.value === "STOPFLOW" &&
                isGeneratedStop(statement.consequent)
            ) {
                const callArgs = statement.test.left.argument.arguments;
                if (
                    callArgs &&
                    callArgs.length === 3 &&
                    callArgs[2].type === "Literal" &&
                    callArgs[2].value === true
                ) {
                    // The "called from a loop" flag; an action without arguments has [null].
                    const empty =
                        callArgs[1].type === "ArrayExpression" &&
                        callArgs[1].elements.length === 1 &&
                        callArgs[1].elements[0] !== null &&
                        callArgs[1].elements[0].type === "Literal" &&
                        callArgs[1].elements[0].value === null;
                    callArgs.splice(empty ? 1 : 2, empty ? 2 : 1);
                }
                list[i] = {
                    type: "ExpressionStatement",
                    expression: statement.test.left,
                    start: statement.start,
                    end: statement.end
                };
            }
        });

        // let f = false; <clamp>; if (f) return mouse.END... / break label;
        for (let i = list.length - 3; i >= 0; i--) {
            const flag = falseFlag(list[i]);
            const check = list[i + 2];
            if (
                flag !== null &&
                check.type === "IfStatement" &&
                check.test.type === "Identifier" &&
                check.test.name === flag &&
                !check.alternate &&
                ["ReturnStatement", "BreakStatement"].includes(check.consequent.type)
            ) {
                replaceFlagSets(list[i + 1], flag);
                list.splice(i + 2, 1);
                list.splice(i, 1);
            }
        }

        list.forEach((statement, i) => {
            const returnsEnd =
                statement.type === "ReturnStatement" &&
                statement.argument &&
                statement.argument.type === "MemberExpression" &&
                statement.argument.object.name === "mouse" &&
                ["ENDFLOW", "ENDMOUSE"].includes(statement.argument.property.name);
            if (returnsEnd && !(isFunctionBody && i === list.length - 1)) {
                list[i] = toBreak(statement);
                return;
            }

            // { let f = false; loop { ...; if (f) break; } }
            if (statement.type !== "BlockStatement" || statement.body.length !== 2) return;
            const [declaration, loop] = statement.body;
            const flag = falseFlag(declaration);
            if (
                flag === null ||
                !["ForStatement", "WhileStatement", "DoWhileStatement"].includes(loop.type) ||
                loop.body.type !== "BlockStatement"
            ) {
                return;
            }
            const check = loop.body.body[loop.body.body.length - 1];
            if (
                !check ||
                check.type !== "IfStatement" ||
                check.test.type !== "Identifier" ||
                check.test.name !== flag ||
                check.consequent.type !== "BreakStatement" ||
                check.consequent.label ||
                check.alternate
            ) {
                return;
            }

            loop.body.body.pop();
            replaceFlagSets(loop.body, flag);
            list[i] = loop;
        });
    }

    /**
     * Converts a JavaScript AST into an array of block specifications for Music Blocks.
     *
     * @param {Object} AST - Acorn-generated AST object representing the JavaScript code
     * @param {Object} config - Mapping configuration between AST nodes and blocks
     * @returns {Array} List of block specifications ready to be loaded via loadNewBlocks
     */
    static toBlockList(AST, config) {
        // Normalize a copy, so the caller's AST is untouched and converting it
        // again gives the same blocks.
        AST = AST2BlockList._copyAST(AST);
        // A rejected conversion throws before its functions pop their Stop flags.
        AST2BlockList._declaredStopFlags = [];
        AST2BlockList._normalizeStops(AST);
        AST2BlockList._nameLoopCounters(AST);
        let trees = _astToTree(AST, config);
        return _treeToBlockList(trees, config);

        /**
         * Given a musicblocks AST ("type": "Program"), return an array of trees.
         * Each AST contains one to multiple top level blocks, each to be converted to a tree.
         * For example:
         *   {
         *     name: "start",
         *     children: [ {
         *       name: "settimbre",
         *       args: ["guitar"],
         *       children: [
         *         child1,
         *         child2 ]
         *       }
         *     ]
         *   }
         * Each tree node contains up to three properties: name, args, and children. Each child
         * is another tree node. For example, child1 could be something like:
         *   {
         *     name: "newnote"
         *     args: [1]
         *     children: [ {
         *       name: "pitch"
         *       args: ["sol", 3]
         *     } ]
         *   }
         * The entire block is to play a whole note Sol on guitar in the third octave.
         *
         * @param {Object} AST - AST generated from JavaScript code
         * @param {Array} config - JSON config that maps AST to corresponding blocks
         * @returns {Array} trees, see example above
         */
        function _astToTree(AST, config) {
            // Load argument properties configuration
            const argConfigs = config.argument_blocks;

            // Implementation of toTrees(AST).
            let root = {};
            for (let body of AST.body) {
                _createNodeAndAddToTree(body, root);
            }
            return root["children"] ?? [];

            //
            // Helper functions
            //

            function _getPropertyValue(obj, path) {
                const steps = path.split(".");
                let current = obj;
                for (let step of steps) {
                    // A missing node (e.g. the null init of `for (;;)`) means the
                    // path doesn't exist, so the entry just doesn't match.
                    if (current === null || current === undefined) {
                        return undefined;
                    }
                    // Regex matching to handle array case such as arguments[0]
                    const matchStep = step.match(/(\w+)\[(\d+)\]/);
                    if (matchStep) {
                        // Following the example above, the output of matchStep will have
                        // 'arguments' at index 1 and the index (0) will be at index 2
                        current = current[matchStep[1]];
                        current =
                            current === null || current === undefined
                                ? undefined
                                : current[matchStep[2]];
                    } else {
                        current = current[step];
                    }
                }
                return current;
            }

            function _matchBody(bodyAST) {
                for (const entry of config.body_blocks) {
                    if (!("ast" in entry)) continue;

                    // Group identifiers by property path
                    const propertyGroups = {};
                    for (const identifier of entry.ast.identifiers) {
                        if (!propertyGroups[identifier.property]) {
                            propertyGroups[identifier.property] = [];
                        }
                        propertyGroups[identifier.property].push(identifier);
                    }
                    // Check if all property groups match
                    let matched = true;
                    for (const [property, identifiers] of Object.entries(propertyGroups)) {
                        const value = _getPropertyValue(bodyAST, property);
                        let groupMatched = false;

                        // Check if any identifier in this group matches
                        for (const identifier of identifiers) {
                            if ("value" in identifier) {
                                if (value === identifier.value) {
                                    groupMatched = true;
                                    break;
                                }
                            } else if ("same_as" in identifier) {
                                // Two parts of the statement must be the same
                                // node, e.g. the loop variable in init, test and update.
                                if (
                                    value !== undefined &&
                                    value === _getPropertyValue(bodyAST, identifier.same_as)
                                ) {
                                    groupMatched = true;
                                    break;
                                }
                            } else if ("integer" in identifier) {
                                if (Number.isInteger(value) === identifier.integer) {
                                    groupMatched = true;
                                    break;
                                }
                            } else if (
                                "has_value" in identifier &&
                                ((!identifier.has_value && value === null) ||
                                    (identifier.has_value && value !== null))
                            ) {
                                groupMatched = true;
                                break;
                            } else if (
                                !("has_value" in identifier) &&
                                identifier.size === value.length
                            ) {
                                groupMatched = true;
                                break;
                            }
                        }
                        if (!groupMatched) {
                            matched = false;
                            break;
                        }
                    }
                    if (matched) {
                        // If there's no name property but there is a name_map, try to get the name from the map
                        if (entry.name_map) {
                            const calleePropertyName = _getPropertyValue(
                                bodyAST,
                                "expression.argument.callee.property.name"
                            );
                            if (
                                calleePropertyName &&
                                Object.prototype.hasOwnProperty.call(
                                    entry.name_map,
                                    calleePropertyName
                                )
                            ) {
                                return { ...entry, name: entry.name_map[calleePropertyName] };
                            }
                            continue;
                        }
                        return entry;
                    }
                }
                return null;
            }

            function _matchArgument(arg) {
                for (const entry of argConfigs) {
                    let arg_type = entry.ast;
                    let matched = true;
                    for (const identifier of arg_type.identifiers) {
                        let value = _getPropertyValue(arg, identifier.property);
                        if ("size" in identifier) {
                            if (value.length !== identifier.size) {
                                matched = false;
                                break;
                            }
                        } else if (value !== identifier.value) {
                            matched = false;
                            break;
                        }
                    }
                    if (matched) {
                        return entry;
                    }
                }
                return null;
            }

            function _createNodeAndAddToTree(bodyAST, parent) {
                // The config only reads the first variable of a declaration, so handle
                // `let a = 1, b = 2;` as `let a = 1; let b = 2;`.
                if (bodyAST.type === "VariableDeclaration" && bodyAST.declarations.length > 1) {
                    for (const declaration of bodyAST.declarations) {
                        _createNodeAndAddToTree(
                            {
                                ...bodyAST,
                                start: declaration.start,
                                end: declaration.end,
                                declarations: [declaration]
                            },
                            parent
                        );
                    }
                    return;
                }

                let pair = _matchBody(bodyAST);
                if (pair === null) {
                    throw {
                        prefix: "Unsupported statement: ",
                        start: bodyAST.start,
                        end: bodyAST.end
                    };
                }
                if (!("name" in pair)) {
                    return;
                }

                // Keep a counter that the loop body reads in a box: set it to 0 before the
                // Repeat block and add 1 to it at the end of the body.
                if (pair.name === "repeat" && AST2BlockList._loopCounterUses(bodyAST).length > 0) {
                    const { start, end } = bodyAST;
                    const counter = bodyAST.init.declarations[0];
                    _createNodeAndAddToTree(
                        {
                            type: "VariableDeclaration",
                            kind: "var",
                            declarations: [counter],
                            start,
                            end
                        },
                        parent
                    );
                    const addOne = {
                        type: "ExpressionStatement",
                        expression: {
                            type: "AssignmentExpression",
                            operator: "=",
                            left: counter.id,
                            right: {
                                type: "BinaryExpression",
                                operator: "+",
                                left: counter.id,
                                right: { type: "Literal", value: 1, raw: "1" }
                            }
                        },
                        start,
                        end
                    };
                    bodyAST = {
                        ...bodyAST,
                        body: { ...bodyAST.body, body: [...bodyAST.body.body, addOne] }
                    };
                }

                let node = {};
                // Set block name
                if ("name_property" in pair.ast) {
                    node["name"] = {
                        [pair.name]: _getPropertyValue(bodyAST, pair.ast.name_property)
                    };
                } else {
                    node["name"] = pair.name;
                }

                // Set arguments
                if (pair.arguments !== undefined) {
                    let argArray = [];
                    if ("arguments_property" in pair.ast) {
                        let args = _getPropertyValue(bodyAST, pair.ast.arguments_property) || [];
                        if (!Array.isArray(args)) {
                            args = [args];
                        }
                        const offset = pair.ast.arguments_offset || 0;
                        argArray = args.slice(offset);
                    } else {
                        for (const argPath of pair.ast.argument_properties) {
                            argArray.push(_getPropertyValue(bodyAST, argPath));
                        }
                    }
                    // The `until` block repeats while its condition is FALSE, so a
                    // JavaScript `do { ... } while (test)` maps to `until (!test)`.
                    // Negate the condition, collapsing an existing `!x` back to `x`
                    // so a blocks -> JS -> blocks round-trip is stable.
                    if (pair.name === "until" && argArray.length > 0) {
                        const test = argArray[0];
                        argArray[0] =
                            test && test.type === "UnaryExpression" && test.operator === "!"
                                ? test.argument
                                : {
                                      type: "UnaryExpression",
                                      operator: "!",
                                      prefix: true,
                                      argument: test
                                  };
                    }
                    let args = _createArgNode(argArray);
                    // `incrementBox(name, delta)` takes a name, but the `increment` block takes
                    // the box itself, so a computed name goes in a `box` block.
                    if (
                        bodyAST.expression?.argument?.callee?.property?.name === "incrementBox" &&
                        args[0] !== null &&
                        typeof args[0] === "object"
                    ) {
                        args[0] = { name: "box", arguments: [args[0]] };
                    }
                    if (args.length > 0) {
                        node["arguments"] = args;
                    }
                }
                // Set children
                if (pair.ast.children_properties !== undefined) {
                    for (const child of _getPropertyValue(
                        bodyAST,
                        pair.ast.children_properties[0]
                    )) {
                        if (child.type !== "ReturnStatement") {
                            _createNodeAndAddToTree(child, node);
                        }
                    }
                    if (pair.ast.children_properties.length > 1) {
                        node["children"].push({ name: "else" });
                        for (const child of _getPropertyValue(
                            bodyAST,
                            pair.ast.children_properties[1]
                        )) {
                            if (child.type !== "ReturnStatement") {
                                _createNodeAndAddToTree(child, node);
                            }
                        }
                    }
                }
                // Add the node to the children list of the parent.
                if (parent["children"] === undefined) {
                    parent["children"] = [];
                }
                parent["children"].push(node);
            }

            function _createArgNode(argASTNodes) {
                let argNodes = [];
                for (const arg of argASTNodes) {
                    let argNode = null;

                    // Find matching configuration for this argument type
                    let argConfig = _matchArgument(arg);
                    if (!argConfig) {
                        throw {
                            prefix: `Unsupported argument type ${arg.type}: `,
                            start: arg.start,
                            end: arg.end
                        };
                    }

                    if ("value_property" in argConfig.ast) {
                        argNode = _getPropertyValue(arg, argConfig.ast.value_property);
                    } else if (argConfig.ast.identifier_property) {
                        argNode = {
                            identifier: _getPropertyValue(arg, argConfig.ast.identifier_property)
                        };
                    } else {
                        const name = _getPropertyValue(arg, argConfig.ast.name_property);
                        if (name in argConfig.name_map) {
                            let blockName = argConfig.name_map[name];
                            let args = [];
                            if ("arguments_property" in argConfig.ast) {
                                args = _getPropertyValue(arg, argConfig.ast.arguments_property);
                            } else {
                                for (const property of argConfig.ast.argument_properties) {
                                    args.push(_getPropertyValue(arg, property));
                                }
                            }
                            if (typeof blockName === "object") {
                                blockName = blockName[args.length];
                            }
                            if (blockName === undefined) {
                                throw {
                                    prefix: `Unsupported argument count for ${name}: `,
                                    start: arg.start,
                                    end: arg.end
                                };
                            }
                            argNode = {
                                name: blockName,
                                arguments: _createArgNode(args)
                            };
                        } else {
                            throw {
                                prefix: `Unsupported operator ${name}: `,
                                start: arg.start,
                                end: arg.end
                            };
                        }
                    }

                    argNodes.push(argNode);
                }
                return argNodes;
            }
        }

        /**
         * @param {Object} trees - trees generated from JavaScript AST by toTrees(AST)
         * @param {Array} config - JSON config that maps AST to corresponding blocks
         * @returns {Array} a blockList that can loaded by musicblocks by calling `blocks.loadNewBlocks(blockList)`
         */
        function _treeToBlockList(trees, config) {
            // [1,"settimbre",0,0,[0,2,3,null]] or
            // [21,["nameddo",{"value":"action"}],421,82,[20]]
            function _propertyOf(block) {
                const block_name = Array.isArray(block[1]) ? block[1][0] : block[1];
                for (const entry of config.body_blocks) {
                    if (
                        ("name" in entry && entry.name === block_name) ||
                        ("name_map" in entry && Object.values(entry.name_map).includes(block_name))
                    ) {
                        // Use default_connections if blocklist_connections is not specified
                        const connections = {
                            count: entry.blocklist_connections
                                ? entry.blocklist_connections.length
                                : config.default_connections.length
                        };

                        // Get the connections array to use
                        const connectionsArray =
                            entry.blocklist_connections || config.default_connections;

                        // Only add connection indices that exist
                        const prevIndex = connectionsArray.indexOf("parent_or_previous_sibling");
                        if (prevIndex !== -1) connections.prev = prevIndex;

                        const childIndex = connectionsArray.indexOf("first_child");
                        if (childIndex !== -1) connections.child = childIndex;

                        const nextIndex = connectionsArray.indexOf("next_sibling");
                        if (nextIndex !== -1) connections.next = nextIndex;

                        const secondChildIndex = connectionsArray.indexOf("second_child");
                        if (secondChildIndex !== -1) connections.second_child = secondChildIndex;

                        // Use default_vspaces if not specified in the block
                        const vspaces = entry.default_vspaces ||
                            config.default_vspaces || { body: 1 };
                        return "body" in vspaces
                            ? {
                                  type: "block",
                                  connections: connections,
                                  vspaces: vspaces.body
                              }
                            : {
                                  type: "block",
                                  connections: connections,
                                  argument_v_spaces: vspaces.argument
                              };
                    }
                }
                // doesn't match means it is a vspace block
                return {
                    type: "block",
                    connections: {
                        count: 2,
                        prev: 0,
                        next: 1
                    },
                    vspaces: 1,
                    argument_v_spaces: 0
                };
            }

            // Implementation of toBlockList(trees).
            let blockList = [];
            let x = 200;
            for (let tree of trees) {
                let blockNumber = _createBlockAndAddToList(tree, blockList)["blockNumber"];
                // Set (x, y) for the top level blocks.
                blockList[blockNumber][2] = x;
                blockList[blockNumber][3] = 200;
                x += 300;
            }
            return blockList;

            /**
             * Create a block for the tree node and add the block to the blockList.
             * Each block is [block number, block descriptor, x position, y position, [connections]], where
             * the actual number of connections and the meaning of each connection varies from block type to block type.
             * For example, for a settimbre block, connection 0 is the parent or the previous sibling of the node,
             * connection 1 is the arguments of the node, connection 2 is the first child of the node, and connection 3
             * is the next sibling of the node.
             * For a pitch block, connection 0 is the parent or the previous sibling of the node, connection 1 is the
             * first argument of the node - solfege, connection 2 is the second argument of the node - octave, and
             * connection 3 is the next sibling of the node.
             * For a number block (always as an argument), such as a divide block, connection 0 is the node that this
             * divide is its argument (e.g. a newnote block), connection 1 is numerator, and connection 2 is denominator.
             *
             * @param {Object} node - the tree node for which a new block is to be created
             * @param {Array} blockList - where the new block is going to be added to
             * @returns {Number} the number (index in blockList) of the newly created block
             */

            function _createBlockAndAddToList(node, blockList) {
                let block = [];
                let blockNumber = blockList.length;
                block.push(blockNumber);
                blockList.push(block);
                if (typeof node.name === "object") {
                    let blockName = Object.keys(node.name)[0];
                    block.push([blockName, { value: node.name[blockName] }]);
                } else if (node.name !== "else") {
                    block.push(node.name);
                }
                block.push(0); // x
                block.push(0); // y

                let property = _propertyOf(block);
                let connections = new Array(property.connections.count).fill(null);
                block.push(connections);

                // Process arguments
                let argVSpaces = _createArgBlockAndAddToList(node, blockList, blockNumber);
                let vspaces = Math.max(1, argVSpaces); // A node takes at least 1 vertical space

                // Process children
                if (node["children"] !== undefined && node["children"].length > 0) {
                    let elseIndex = node.children.findIndex(child => child.name === "else");

                    // Split children into if/else groups if applies (most cases first group will contain all children)
                    let firstGroup =
                        elseIndex !== -1 ? node.children.slice(0, elseIndex) : node.children;
                    let secondGroup = elseIndex !== -1 ? node.children.slice(elseIndex + 1) : [];

                    // Process first children group
                    let ret = _processChildren(
                        firstGroup,
                        argVSpaces - property.argument_v_spaces,
                        blockList
                    );
                    vspaces += ret.vspaces;

                    // Set child-parent connection for first group
                    if (property.connections.child !== undefined) {
                        connections[property.connections.child] = ret.firstChildBlockNumber;
                        let childBlock = blockList[ret.firstChildBlockNumber];
                        let childProperty = _propertyOf(childBlock);
                        if (childProperty.connections.prev !== undefined) {
                            childBlock[4][childProperty.connections.prev] = blockNumber;
                        }
                    }

                    // Process second children group (else case in ifelse block)
                    if (elseIndex !== -1) {
                        let ret = _processChildren(secondGroup, 0, blockList);
                        vspaces += ret.vspaces;
                        // Set child-parent connection for second group
                        if (property.connections.second_child !== undefined) {
                            connections[property.connections.second_child] =
                                ret.firstChildBlockNumber;
                            let childBlock = blockList[ret.firstChildBlockNumber];
                            let childProperty = _propertyOf(childBlock);
                            if (childProperty.connections.prev !== undefined) {
                                childBlock[4][childProperty.connections.prev] = blockNumber;
                            }
                        }
                    }
                }

                return { blockNumber: blockNumber, vspaces: vspaces };
            }

            // Helper to process a group of children (create and establish connections between them)
            function _processChildren(children, padding, blockList) {
                let childBlockNumbers = [];
                let vspaces = 0;

                // Add vertical spacers if the arguments take too much vertical spaces
                for (let i = 0; i < padding; i++) {
                    childBlockNumbers.push(_addVSpacer(blockList));
                    vspaces++;
                }

                // Add the children
                for (const child of children) {
                    let ret = _createBlockAndAddToList(child, blockList);
                    childBlockNumbers.push(ret.blockNumber);
                    vspaces += ret.vspaces;

                    let childProperty = _propertyOf(blockList[ret.blockNumber]);
                    for (let i = 0; i < ret.vspaces - childProperty.vspaces; i++) {
                        childBlockNumbers.push(_addVSpacer(blockList));
                    }
                }

                // Establish connections between children
                // Parent of children is their previous sibling, except the first one
                for (let i = 1; i < childBlockNumbers.length; i++) {
                    let childBlock = blockList[childBlockNumbers[i]];
                    let property = _propertyOf(childBlock);
                    if (property.connections.prev !== undefined) {
                        childBlock[4][property.connections.prev] = childBlockNumbers[i - 1];
                    }
                }
                // Set the next sibling block number for the children, except the last one
                for (let i = 0; i < childBlockNumbers.length - 1; i++) {
                    let childBlock = blockList[childBlockNumbers[i]];
                    let property = _propertyOf(childBlock);
                    if (property.connections.next !== undefined) {
                        childBlock[4][property.connections.next] = childBlockNumbers[i + 1];
                    }
                }
                return { firstChildBlockNumber: childBlockNumbers[0], vspaces: vspaces };
            }

            function _addVSpacer(blockList) {
                let block = []; // A block for the vertical spacer
                let blockNumber = blockList.length;
                block.push(blockNumber);
                blockList.push(block);
                block.push("vspace");
                block.push(0); // x
                block.push(0); // y
                block.push([null, null]); // connections, prev and next
                return blockNumber;
            }

            function _createArgBlockAndAddToList(node, blockList, parentBlockNumber) {
                if (node.arguments === undefined || node.arguments.length === 0) {
                    return 0;
                }

                let block = blockList[parentBlockNumber];
                let property = _propertyOf(block);
                let vspaces = 0;

                // Find the block configuration
                const block_name = Array.isArray(block[1]) ? block[1][0] : block[1];
                let blockConfig = null;
                for (const entry of config.body_blocks) {
                    if (entry.name === block_name) {
                        blockConfig = entry;
                        break;
                    } else if (entry.name_map) {
                        for (const name in entry.name_map) {
                            if (block_name === entry.name_map[name]) {
                                blockConfig = entry;
                                break;
                            }
                        }
                        if (blockConfig) {
                            break;
                        }
                    }
                }

                if (!blockConfig || !blockConfig.arguments) {
                    throw new Error(`Cannot find argument configuration for: ${block_name}`);
                }

                // Process each argument with its corresponding configuration
                for (let i = 0; i < node.arguments.length; i++) {
                    const arg = node.arguments[i];
                    if (arg === null) {
                        continue;
                    }
                    let argConfig = blockConfig.arguments[i];
                    if (!argConfig && blockConfig.arguments_repeat) {
                        argConfig = blockConfig.arguments[blockConfig.arguments.length - 1];
                    }
                    if (!argConfig) {
                        throw new Error(`Missing argument configuration for: ${block_name}`);
                    }
                    if (argConfig.type === "note_or_solfege" && typeof arg === "string") {
                        // Handle pitch notes (solfege or note names). A pitch read from a box
                        // or computed is handled below like any other value.
                        vspaces += _addNthArgToBlockList(
                            [
                                AST2BlockList._isSolfege(arg) ? "solfege" : "notename",
                                { value: arg }
                            ],
                            i + 1,
                            blockList,
                            parentBlockNumber
                        );
                    } else if (argConfig.type === "ValueExpression" || arg.name === "box") {
                        // Handle value expressions (like storein2), and a box block, which can
                        // supply the value of any argument
                        vspaces += _addNthValueArgToBlockList(
                            arg,
                            i + 1,
                            blockList,
                            parentBlockNumber
                        );
                    } else if (
                        argConfig.type === "note_or_solfege" ||
                        argConfig.type === "NumberExpression" ||
                        argConfig.type === "BooleanExpression" ||
                        argConfig.type === "IntervalExpression"
                    ) {
                        // Handle number/boolean expressions. In an interval expression, a string
                        // naming an interval (as the exporter writes an intervalname block) becomes
                        // an intervalname block again.
                        vspaces += _addNthValueArgToBlockList(
                            arg,
                            i + 1,
                            blockList,
                            parentBlockNumber,
                            argConfig.type === "IntervalExpression"
                        );
                    } else {
                        // A value its picker block does not have stays editable as text.
                        vspaces += _addNthArgToBlockList(
                            [
                                AST2BlockList._isPickerValue(argConfig.type, arg)
                                    ? argConfig.type
                                    : "text",
                                { value: typeof arg === "object" ? arg.identifier : arg }
                            ],
                            i + 1,
                            blockList,
                            parentBlockNumber
                        );
                    }
                }
                return vspaces;
            }

            // Add a new block to the blockList for the nth argument (1-indexed) of the parent block.
            function _addNthArgToBlockList(arg, nth, blockList, parentBlockNumber) {
                let block = []; // A block for the argument
                let blockNumber = blockList.length;
                block.push(blockNumber);
                blockList.push(block);
                block.push(arg);
                block.push(0); // x
                block.push(0); // y
                block.push([parentBlockNumber]); // connections
                let parentConnections = blockList[parentBlockNumber][4];
                parentConnections[nth] = blockNumber;
                return 1; // vspaces
            }

            /**
             * Examples:
             *
             * args: [2] =>
             *   [5,["number",{"value":2}],0,0,[4]],
             *
             * args: [{"name": "divide",
             *         "args": [1,4]}] =>
             *   [5,"divide",0,0,[4,6,7]],
             *   [6,["number",{"value":1}],0,0,[5]],
             *   [7,["number",{"value":4}],0,0,[5]]
             *
             * args: [{"name": "abs",
             *         "args": [{"name": "neg",
             *                   "args": [1]}]}] =>
             *   [5,"abs",0,0,[4,6,7]],
             *   [6,["neg",0,0,[5,7]],
             *   [7,["number",{"value":1}],0,0,[6]]
             *
             * @param {Object} args - the args property of a tree node
             * @param {Array} blockList - the blockList to which the new argument blocks will be added
             * @param {Number} parentBlockNumber - the number of the parent block of the new argument blocks
             */
            function _addValueArgsToBlockList(args, blockList, parentBlockNumber, intervals) {
                let vspaces = 0;
                for (let i = 0; i < args.length; i++) {
                    vspaces += _addNthValueArgToBlockList(
                        args[i],
                        i + 1,
                        blockList,
                        parentBlockNumber,
                        intervals
                    );
                }
                return vspaces;
            }

            function _addNthValueArgToBlockList(arg, nth, blockList, parentBlockNumber, intervals) {
                let vspaces = 0;
                let block = [];
                let blockNumber = blockList.length;
                block.push(blockNumber);
                blockList.push(block);
                let type = typeof arg;
                if (type === "string") {
                    type =
                        intervals && AST2BlockList._isIntervalName(arg) ? "intervalname" : "text";
                }
                if (
                    type === "number" ||
                    type === "boolean" ||
                    type === "text" ||
                    type === "intervalname" ||
                    (type === "object" && arg.identifier !== undefined)
                ) {
                    // variables can be in number or boolean expressions
                    block.push(
                        type === "object"
                            ? ["namedbox", { value: arg.identifier }]
                            : [type, { value: arg }]
                    );
                    block.push(0); // x
                    block.push(0); // y
                    // Initialize connections with just the parent.
                    block.push([parentBlockNumber]);
                    vspaces = 1;
                } else if (type === "object") {
                    block.push(arg.name);
                    block.push(0); // x
                    block.push(0); // y
                    let connections = new Array(1 + arg.arguments.length).fill(null);
                    connections[0] = parentBlockNumber;
                    block.push(connections);
                    vspaces = _addValueArgsToBlockList(
                        arg.arguments,
                        blockList,
                        blockNumber,
                        intervals
                    );
                    if (arg.arguments.length === 0) {
                        vspaces += 1;
                    }
                } else {
                    throw new Error(`Unsupported value argument: ${arg}`);
                }
                let parentConnections = blockList[parentBlockNumber][4];
                parentConnections[nth] = blockNumber;
                return vspaces;
            }
        }
    }
}

// The Stop flags declared by the functions being converted, innermost last.
AST2BlockList._declaredStopFlags = [];

if (typeof module !== "undefined" && module.exports) {
    module.exports = { AST2BlockList };
}
