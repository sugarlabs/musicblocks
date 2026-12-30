/**
 * SPDX-License-Identifier: MIT
 * Copyright (c) 2026 Sugar Labs
 */

const fs = require("fs");
const path = require("path");
const babel = require("@babel/core");

const ROOT_DIR = path.join(__dirname, "..");
const SCAN_DIRS = ["js", "planet/js"];
const BASELINE_FILE = path.join(__dirname, "hardcoded-strings-baseline.json");
const SKIP_DIRS = new Set(["__tests__", "node_modules"]);

const TEXT_PROPERTIES = new Set([
    "textContent",
    "innerText",
    "title",
    "placeholder",
    "alt",
    "ariaLabel"
]);
const TEXT_ATTRIBUTES = new Set(["title", "placeholder", "alt", "aria-label", "data-tooltip"]);
const MESSAGE_FUNCTIONS = new Set(["textMsg", "errorMsg", "alert", "confirm"]);

// Material icon ligatures ("search", "arrow_drop_down") are set through
// textContent but are glyph names, not text to translate.
const ICON_LIGATURE = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/;
const WORD = /\p{L}{2,}/u;

/**
 * Collects the literal text an expression can contribute to the UI. Calls are
 * not entered, so anything wrapped in _() is ignored.
 *
 * @param {Object} node - Expression AST node.
 * @returns {Array<string>} - Literal text fragments.
 */
function literalParts(node) {
    switch (node.type) {
        case "StringLiteral":
            return [node.value];
        case "TemplateLiteral":
            return node.quasis
                .map(quasi => quasi.value.cooked)
                .concat(...node.expressions.map(literalParts));
        case "BinaryExpression":
            return node.operator === "+"
                ? literalParts(node.left).concat(literalParts(node.right))
                : [];
        case "LogicalExpression":
            return literalParts(node.left).concat(literalParts(node.right));
        case "ConditionalExpression":
            return literalParts(node.consequent).concat(literalParts(node.alternate));
        default:
            return [];
    }
}

/**
 * Returns the name of a member expression's property or of an identifier.
 *
 * @param {Object} node - AST node.
 * @returns {string|null} - The name, or null when it is only known at runtime.
 */
function nameOf(node) {
    if (node.type === "Identifier") return node.name;
    if (node.type === "MemberExpression" || node.type === "OptionalMemberExpression") {
        if (!node.computed) return node.property.name;
        return node.property.type === "StringLiteral" ? node.property.value : null;
    }
    return null;
}

/**
 * Tells whether an expression is a variable declared as
 * document.createElement("style"), whose text is CSS and not UI text.
 *
 * @param {Object} node - Expression AST node.
 * @param {Object} scope - Babel scope the expression is in.
 * @returns {boolean} - True for a style element.
 */
function isStyleElement(node, scope) {
    const binding = node.type === "Identifier" && scope.getBinding(node.name);
    const init = binding && binding.path.node.init;
    return Boolean(
        init &&
        init.type === "CallExpression" &&
        nameOf(init.callee) === "createElement" &&
        init.arguments.length > 0 &&
        init.arguments[0].value === "style"
    );
}

/**
 * Finds hardcoded UI strings in a piece of source code.
 *
 * @param {string} source - JavaScript source to scan.
 * @returns {Array<Object>} - Entries of the form { line, text }.
 */
function findInText(source) {
    const ast = babel.parseSync(source, {
        babelrc: false,
        configFile: false,
        sourceType: "unambiguous"
    });
    const found = [];

    const check = (node, isTextContent) => {
        const text = literalParts(node).filter(
            part => WORD.test(part) && !(isTextContent && ICON_LIGATURE.test(part))
        );
        if (text.length > 0) {
            found.push({
                line: node.loc.start.line,
                text: text.join(" ").replace(/\s+/g, " ").trim()
            });
        }
    };

    const visitCall = ({ node }) => {
        const name = nameOf(node.callee);
        const args = node.arguments;
        if (MESSAGE_FUNCTIONS.has(name) && args.length > 0) {
            check(args[0], false);
        } else if (
            name === "setAttribute" &&
            args.length > 1 &&
            args[0].type === "StringLiteral" &&
            TEXT_ATTRIBUTES.has(args[0].value)
        ) {
            check(args[1], false);
        }
    };

    babel.traverse(ast, {
        AssignmentExpression({ node, scope }) {
            if (node.left.type !== "MemberExpression") return;
            const name = nameOf(node.left);
            if (name === "textContent" && isStyleElement(node.left.object, scope)) return;
            if (TEXT_PROPERTIES.has(name)) check(node.right, name === "textContent");
        },
        CallExpression: visitCall,
        OptionalCallExpression: visitCall
    });

    return found;
}

/**
 * Lists the JavaScript files under a directory, skipping test directories.
 *
 * @param {string} dir - Directory to walk.
 * @returns {Array<string>} - File paths.
 */
function listFiles(dir) {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
        const entryPath = path.join(dir, entry.name);
        if (entry.isDirectory()) return SKIP_DIRS.has(entry.name) ? [] : listFiles(entryPath);
        return entry.isFile() && entry.name.endsWith(".js") ? [entryPath] : [];
    });
}

/**
 * Scans directories and groups the findings by file.
 *
 * @param {string} root - Directory that reported paths are relative to.
 * @param {Array<string>} dirs - Directories to scan, relative to root.
 * @returns {Object} - Map of relative file path to its findings.
 */
function scan(root, dirs) {
    const results = {};
    dirs.flatMap(dir => listFiles(path.join(root, dir)))
        .map(file => ({ file, key: path.relative(root, file).split(path.sep).join("/") }))
        .sort((a, b) => (a.key < b.key ? -1 : 1))
        .forEach(({ file, key }) => {
            const found = findInText(fs.readFileSync(file, "utf8"));
            if (found.length > 0) results[key] = found;
        });
    return results;
}

/**
 * Counts how often each text occurs in a file's findings.
 *
 * @param {Array<Object>} found - Findings of one file.
 * @returns {Map<string, number>} - Occurrences by text, sorted by text.
 */
function countTexts(found) {
    const counts = new Map();
    found
        .map(({ text }) => text)
        .sort()
        .forEach(text => counts.set(text, (counts.get(text) || 0) + 1));
    return counts;
}

/**
 * Finds the strings that the baseline does not allow. Comparing the text, not
 * only a count, stops a translated string from hiding a new one in the same file.
 *
 * @param {Object} results - Output of scan().
 * @param {Object} baseline - Map of relative file path to allowed count by text.
 * @returns {Object} - Map of relative file path to its findings over the baseline.
 */
function findNewStrings(results, baseline) {
    const added = {};
    Object.keys(results).forEach(file => {
        const counts = countTexts(results[file]);
        const allowed = new Map(Object.entries(baseline[file] || {}));
        const over = results[file].filter(
            ({ text }) => counts.get(text) > (allowed.get(text) || 0)
        );
        if (over.length > 0) added[file] = over;
    });
    return added;
}

function main(argv) {
    const results = scan(ROOT_DIR, SCAN_DIRS);
    const total = Object.values(results).reduce((sum, found) => sum + found.length, 0);
    const baselineName = path.relative(process.cwd(), BASELINE_FILE);

    if (argv.includes("--update")) {
        const texts = {};
        Object.keys(results).forEach(file => {
            texts[file] = Object.fromEntries(countTexts(results[file]));
        });
        fs.writeFileSync(BASELINE_FILE, JSON.stringify(texts, null, 4) + "\n");
        console.log("Updated " + baselineName + " (" + total + " strings).");
        return 0;
    }

    let baseline;
    try {
        baseline = JSON.parse(fs.readFileSync(BASELINE_FILE, "utf8"));
    } catch (e) {
        console.error("Missing or invalid " + baselineName + ".");
        console.error("Run: node scripts/check-hardcoded-strings.js --update");
        return 1;
    }

    const added = findNewStrings(results, baseline);
    if (Object.keys(added).length > 0) {
        console.error("New hardcoded UI strings found:");
        Object.keys(added).forEach(file => {
            added[file].forEach(({ line, text }) => {
                console.error("  " + file + ":" + line + " " + JSON.stringify(text));
            });
        });
        console.error('Wrap user-visible text in _("...") so it can be translated.');
        console.error("If the text should not be translated, run this script with --update.");
        return 1;
    }

    console.log("Hardcoded UI strings: " + total + " (none new).");
    return 0;
}

if (require.main === module) {
    process.exitCode = main(process.argv.slice(2));
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { findInText, scan, findNewStrings, main };
}
