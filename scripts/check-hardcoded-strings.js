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
const TEXT_ATTRIBUTES = new Set(["title", "placeholder", "alt", "aria-label"]);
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
 * @returns {string|null} - The name, or null when it is computed.
 */
function nameOf(node) {
    if (node.type === "Identifier") return node.name;
    if (node.type === "MemberExpression" || node.type === "OptionalMemberExpression") {
        return node.computed ? null : node.property.name;
    }
    return null;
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
            found.push({ line: node.loc.start.line, text: text.join(" ").trim() });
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
        AssignmentExpression({ node }) {
            if (node.left.type !== "MemberExpression") return;
            const name = nameOf(node.left);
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
 * Lists the files with more hardcoded strings than the baseline allows.
 * Counting per file stops a fix in one file from hiding a new string in another.
 *
 * @param {Object} results - Output of scan().
 * @param {Object} baseline - Map of relative file path to allowed count.
 * @returns {Array<string>} - Files over their baseline.
 */
function filesOverBaseline(results, baseline) {
    return Object.keys(results).filter(file => results[file].length > (baseline[file] || 0));
}

function main(argv) {
    const results = scan(ROOT_DIR, SCAN_DIRS);
    const total = Object.values(results).reduce((sum, found) => sum + found.length, 0);
    const baselineName = path.relative(process.cwd(), BASELINE_FILE);

    if (argv.includes("--update")) {
        const counts = {};
        Object.keys(results).forEach(file => {
            counts[file] = results[file].length;
        });
        fs.writeFileSync(BASELINE_FILE, JSON.stringify(counts, null, 4) + "\n");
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

    const over = filesOverBaseline(results, baseline);
    if (over.length > 0) {
        console.error("New hardcoded UI strings found. All candidates in the affected files:");
        over.forEach(file => {
            console.error(
                "  " + file + ": " + results[file].length + " > " + (baseline[file] || 0)
            );
            results[file].forEach(({ line, text }) => {
                console.error("    " + file + ":" + line + " " + JSON.stringify(text));
            });
        });
        console.error('Wrap user-visible text in _("...") so it can be translated.');
        console.error("If the text should not be translated, run this script with --update.");
        return 1;
    }

    console.log("Hardcoded UI strings: " + total + " (none above baseline).");
    return 0;
}

if (require.main === module) {
    process.exitCode = main(process.argv.slice(2));
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { findInText, scan, filesOverBaseline, main };
}
