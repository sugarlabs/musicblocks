/**
 * MusicBlocks
 *
 * @copyright 2026 Music Blocks Contributors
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
 * Play only mode is meant to hide the block palette at a phone sized window.
 * css/activities.css imports css/play-only-mode.css at the top, then sets
 * `#palette.flex-palette { display: flex !important }` further down. The
 * play-only hide rule was `.play-only #palette { display: none !important }`,
 * which has the same specificity, so the later flex rule won and the palette
 * stayed on screen. The fix adds `.play-only #palette.flex-palette`, one class
 * more specific, so it wins wherever it is declared.
 *
 * These tests read the real stylesheets and pick the winning declaration the
 * way a browser does, because that is where the bug is. jsdom cannot lay the
 * page out, so pixels are checked in the browser, not here:
 * cypress/e2e/play-only-palette.cy.js does that.
 */

const fs = require("fs");
const path = require("path");

const CSS_DIR = path.join(__dirname, "../../css");

// The palette element, as js/palette.js builds it.
const PALETTE_ID = "palette";
const PALETTE_CLASSES = ["flex-palette"];

const readStylesheet = name => fs.readFileSync(path.join(CSS_DIR, name), "utf8");

/**
 * The stylesheets a stylesheet imports, in order. Their rules come before its own.
 *
 * @param {string} css - Stylesheet text.
 * @returns {string[]}
 */
const importedStylesheets = css =>
    [...css.matchAll(/@import\s+url\(\s*["']?([^"')]+)["']?\s*\)/g)].map(match => match[1].trim());

/**
 * Splits a stylesheet into top-level rules. Anything inside @media or another
 * at-rule is skipped, so only declarations that always apply are considered.
 *
 * @param {string} css - Stylesheet text.
 * @returns {Array<{selectors: string[], declarations: Array<{property: string, value: string}>}>}
 */
const parseRules = css => {
    const rules = [];
    const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
    let preludeStart = 0;
    let blockStart = -1;
    let depth = 0;

    for (let index = 0; index < text.length; index++) {
        const character = text[index];
        if (character === "{") {
            if (depth === 0) blockStart = index;
            depth++;
        } else if (character === "}") {
            depth--;
            if (depth === 0 && blockStart !== -1) {
                const prelude = text.slice(preludeStart, blockStart).trim();
                const body = text.slice(blockStart + 1, index);
                preludeStart = index + 1;
                blockStart = -1;
                if (prelude.startsWith("@")) continue;
                rules.push({
                    selectors: prelude.split(",").map(selector => selector.trim()),
                    declarations: body
                        .split(";")
                        .map(part => part.trim())
                        .filter(Boolean)
                        .map(part => {
                            const colon = part.indexOf(":");
                            return {
                                property: part.slice(0, colon).trim(),
                                value: part.slice(colon + 1).trim()
                            };
                        })
                });
            }
        }
    }
    return rules;
};

/**
 * Specificity of a selector as [ids, classes, elements].
 *
 * @param {string} selector - One selector.
 * @returns {number[]}
 */
const specificity = selector => {
    const ids = (selector.match(/#[A-Za-z0-9_-]+/g) || []).length;
    const classes = (selector.match(/\.[A-Za-z0-9_-]+/g) || []).length;
    const elements = (selector.match(/(^|[\s>+~])[a-zA-Z][A-Za-z0-9]*/g) || []).length;
    return [ids, classes, elements];
};

/**
 * Orders two declarations by the cascade: importance, then specificity, then
 * the order they appear in, rule by rule and, inside one rule, declaration by
 * declaration. Positive means the left one wins.
 *
 * @param {object} left - Declaration candidate.
 * @param {object} right - Declaration candidate.
 * @returns {number}
 */
const compareCandidates = (left, right) => {
    if (left.important !== right.important) return left.important ? 1 : -1;
    for (let index = 0; index < 3; index++) {
        if (left.specificity[index] !== right.specificity[index]) {
            return left.specificity[index] - right.specificity[index];
        }
    }
    if (left.order !== right.order) return left.order - right.order;
    return left.declarationOrder - right.declarationOrder;
};

/**
 * The id tokens a selector names, so `#paletteToggle` is not read as `#palette`.
 *
 * @param {string} selector - One selector.
 * @returns {string[]}
 */
const idTokens = selector =>
    (selector.match(/#[A-Za-z0-9_-]+/g) || []).map(token => token.slice(1));

/**
 * Whether one selector picks out the palette inside a body with the given
 * classes. Only the shapes these stylesheets use are handled: a chain of
 * ancestors that are plain class selectors, then the palette itself as
 * #palette with an optional list of its own classes.
 *
 * @param {string} selector - One selector from a rule.
 * @param {string[]} bodyClasses - Classes on <body>.
 * @returns {boolean}
 */
const selectorMatchesPalette = (selector, bodyClasses) => {
    const parts = selector.trim().split(/\s+/);
    const target = parts[parts.length - 1];

    // The whole id has to be the palette's: #paletteToggle is a different element.
    const targetIds = idTokens(target);
    if (targetIds.length !== 1 || targetIds[0] !== PALETTE_ID) return false;

    const wantedClasses = (target.match(/\.[A-Za-z0-9_-]+/g) || []).map(name => name.slice(1));
    if (!wantedClasses.every(name => PALETTE_CLASSES.includes(name))) return false;

    return parts.slice(0, -1).every(ancestor => {
        if (ancestor.match(/#[A-Za-z0-9_-]+/g)) return false;
        const required = (ancestor.match(/\.[A-Za-z0-9_-]+/g) || []).map(name => name.slice(1));
        return required.every(name => bodyClasses.includes(name));
    });
};

/**
 * The display value the browser ends up with for the palette, given the rules
 * in cascade order.
 *
 * @param {Array<object>} rules - Parsed rules, earliest first.
 * @param {string[]} bodyClasses - Classes on <body>.
 * @returns {string|null}
 */
const winningDisplay = (rules, bodyClasses) => {
    let winner = null;
    rules.forEach((rule, ruleIndex) => {
        rule.selectors.forEach(selector => {
            if (!selectorMatchesPalette(selector, bodyClasses)) return;
            rule.declarations
                .filter(declaration => declaration.property === "display")
                .forEach((declaration, declarationIndex) => {
                    const candidate = {
                        value: declaration.value.replace(/\s*!important\s*$/, ""),
                        important: declaration.value.includes("!important"),
                        specificity: specificity(selector),
                        order: ruleIndex,
                        declarationOrder: declarationIndex
                    };
                    if (!winner || compareCandidates(candidate, winner) > 0) {
                        winner = candidate;
                    }
                });
        });
    });
    return winner ? winner.value : null;
};

/**
 * The rules the app's stylesheets contribute, in cascade order.
 *
 * @returns {Array<object>}
 */
const appRules = () => {
    // A browser applies an imported stylesheet's rules before the importing
    // sheet's own rules, so play-only-mode.css comes first.
    const activities = readStylesheet("activities.css");
    return [
        ...importedStylesheets(activities).flatMap(name => parseRules(readStylesheet(name))),
        ...parseRules(activities)
    ];
};

const winningPaletteDisplay = bodyClasses => winningDisplay(appRules(), bodyClasses);

describe("block palette in play only mode", () => {
    test("the palette element carries the classes these rules target", () => {
        // The palette is built at runtime, so read where its id and class are set.
        const paletteSource = fs.readFileSync(path.join(__dirname, "../palette.js"), "utf8");
        expect(paletteSource).toContain(`element.id = "${PALETTE_ID}"`);
        PALETTE_CLASSES.forEach(name => {
            expect(paletteSource).toContain(`element.classList.add("${name}")`);
        });
    });

    test("the palette is hidden at a phone sized window in play only mode", () => {
        expect(winningPaletteDisplay(["play-only"])).toBe("none");
    });

    test("the palette stays visible at desktop size", () => {
        expect(winningPaletteDisplay([])).toBe("flex");
    });

    test("a selector that only starts with the palette id does not match it", () => {
        // #paletteToggle is a different element: a rule for it must not stand in
        // for a rule that hides the palette.
        const rules = parseRules(
            ".play-only #paletteToggle.flex-palette { display: none !important; }"
        );
        expect(winningDisplay(rules, ["play-only"])).toBe(null);
        expect(winningPaletteDisplay(["play-only"])).toBe("none");
    });

    test("the later of two display declarations in one rule wins, as in a browser", () => {
        const hiddenLast = parseRules(
            "#palette.flex-palette { display: flex !important; display: none !important; }"
        );
        const shownLast = parseRules(
            "#palette.flex-palette { display: none !important; display: flex !important; }"
        );
        expect(winningDisplay(hiddenLast, [])).toBe("none");
        expect(winningDisplay(shownLast, [])).toBe("flex");
    });
});
