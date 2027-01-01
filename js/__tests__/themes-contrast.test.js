/**
 * @license
 * MusicBlocks v3.6.2
 * Copyright (C) 2026 Rakshit Yadav
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

const fs = require("fs");
const path = require("path");

const CSS_DIR = path.join(__dirname, "..", "..", "css");
const tokensCss = fs.readFileSync(path.join(CSS_DIR, "tokens.css"), "utf8");
const themesCss = fs.readFileSync(path.join(CSS_DIR, "themes.css"), "utf8");
const playOnlyCss = fs.readFileSync(path.join(CSS_DIR, "play-only-mode.css"), "utf8");

/**
 * Collects the custom properties declared in one selector block.
 *
 * @param {string} css Stylesheet source
 * @param {string} selector Selector whose block should be read
 * @returns {Object} Map of custom property name to declared value
 */
const readTokenBlock = (css, selector) => {
    const start = css.indexOf(selector + " {");
    if (start === -1) {
        throw new Error(`no token block for ${selector}`);
    }
    const block = css.slice(start, css.indexOf("}", start));
    const tokens = {};
    const pattern = /(--[\w-]+)\s*:\s*([^;]+);/g;
    let match;
    while ((match = pattern.exec(block)) !== null) {
        tokens[match[1]] = match[2].trim();
    }
    return tokens;
};

const THEMES = {
    light: readTokenBlock(tokensCss, ":root"),
    dark: { ...readTokenBlock(tokensCss, ":root"), ...readTokenBlock(tokensCss, "body.dark") },
    highcontrast: {
        ...readTokenBlock(tokensCss, ":root"),
        ...readTokenBlock(tokensCss, "body.highcontrast")
    }
};

/**
 * Splits a stylesheet into { selector, declarations } pairs. Good enough for
 * these flat theme files, which have no nested at-rules around the rules we
 * care about.
 *
 * @param {string} css Stylesheet source
 * @returns {Array} Parsed rules
 */
const parseRules = css => {
    const rules = [];
    const pattern = /([^{}]+)\{([^{}]*)\}/g;
    let match;
    while ((match = pattern.exec(css)) !== null) {
        rules.push({ selector: match[1].trim(), body: match[2] });
    }
    return rules;
};

/**
 * Reads one declaration out of a rule body.
 *
 * @param {string} body Declarations of a rule
 * @param {string} property Property to read
 * @returns {string|null} The declared value, or null when absent
 */
const declaration = (body, property) => {
    const match = new RegExp(`(?:^|[;{\\s])${property}\\s*:\\s*([^;]+);`).exec(body);
    return match ? match[1].replace("!important", "").trim() : null;
};

/**
 * Resolves a colour value to #rrggbb, following one level of var().
 *
 * @param {string} value Declared value
 * @param {Object} tokens Token map for the theme
 * @returns {string|null} A hex colour, or null when it cannot be resolved
 */
const resolveColor = (value, tokens) => {
    if (!value) return null;
    const varMatch = /^var\((--[\w-]+)\)$/.exec(value);
    const resolved = varMatch ? tokens[varMatch[1]] : value;
    return resolved && /^#[0-9a-f]{6}$/i.test(resolved) ? resolved.toLowerCase() : null;
};

/**
 * WCAG 2.1 relative luminance.
 *
 * @param {string} hex Colour as #rrggbb
 * @returns {number} Relative luminance
 */
const luminance = hex => {
    const channels = [1, 3, 5].map(i => {
        const c = parseInt(hex.slice(i, i + 2), 16) / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
};

/**
 * WCAG 2.1 contrast ratio between two colours.
 *
 * @param {string} foreground Colour as #rrggbb
 * @param {string} background Colour as #rrggbb
 * @returns {number} Contrast ratio
 */
const contrastRatio = (foreground, background) => {
    const a = luminance(foreground);
    const b = luminance(background);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
};

const themeOf = selector => {
    if (selector.includes(".highcontrast")) return "highcontrast";
    if (selector.includes(".dark")) return "dark";
    return "light";
};

describe("themes.css colour tokens", () => {
    const rules = parseRules(themesCss);

    it("never paints text and background with the same token", () => {
        // A rule that resolves both to one token renders its text invisible.
        // This is how the widget body and the modal message were lost in the
        // high-contrast theme after the design-token migration.
        const collisions = rules
            .map(rule => {
                const color = declaration(rule.body, "color");
                const background = declaration(rule.body, "background-color");
                const isVar = value => value && /^var\(--[\w-]+\)$/.test(value);
                return isVar(color) && color === background ? `${rule.selector} -> ${color}` : null;
            })
            .filter(Boolean);

        expect(collisions).toEqual([]);
    });

    it.each(["dark", "highcontrast"])("keeps widget body text readable in the %s theme", theme => {
        const rule = rules.find(
            r => r.selector.includes(".wfbWidget") && themeOf(r.selector) === theme
        );
        expect(rule).toBeDefined();

        const tokens = THEMES[theme];
        const foreground = resolveColor(declaration(rule.body, "color"), tokens);
        const background = resolveColor(declaration(rule.body, "background-color"), tokens);
        expect(foreground).not.toBeNull();
        expect(background).not.toBeNull();

        // WCAG 2.1 AA for body text.
        expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(4.5);
    });

    it.each(["dark", "highcontrast"])("keeps modal messages readable in the %s theme", theme => {
        const rule = rules.find(
            r => r.selector.trim().endsWith(".modal-message") && themeOf(r.selector) === theme
        );
        expect(rule).toBeDefined();

        const tokens = THEMES[theme];
        const foreground = resolveColor(declaration(rule.body, "color"), tokens);
        const background = resolveColor(declaration(rule.body, "background-color"), tokens);
        expect(foreground).not.toBeNull();
        expect(background).not.toBeNull();

        expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(4.5);
    });

    it("keeps the new project confirmation readable in the highcontrast theme", () => {
        const dialogRule = rules.find(r => r.selector.trim() === ".highcontrast #newdropdown");
        const messageRule = rules.find(
            r => r.selector.trim() === ".highcontrast #confirmation-message"
        );
        expect(dialogRule).toBeDefined();
        expect(messageRule).toBeDefined();

        const tokens = THEMES.highcontrast;
        const foreground = resolveColor(declaration(messageRule.body, "color"), tokens);
        const background = resolveColor(declaration(dialogRule.body, "background-color"), tokens);
        expect(foreground).not.toBeNull();
        expect(background).not.toBeNull();
        expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(4.5);
    });

    it.each(["dark", "highcontrast"])("keeps modal content readable in the %s theme", theme => {
        const rule = rules.find(r => r.selector.trim() === ".modal-content");
        expect(rule).toBeDefined();

        const tokens = THEMES[theme];
        const foreground = resolveColor(declaration(rule.body, "color"), tokens);
        const background = resolveColor(declaration(rule.body, "background-color"), tokens);
        expect(foreground).not.toBeNull();
        expect(background).not.toBeNull();

        expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(4.5);
    });

    it("keeps widget title bar buttons and icons visible and accessible in dark mode", () => {
        const buttonRule = rules.find(
            r =>
                r.selector.includes(".wftButton") &&
                !r.selector.includes("::") &&
                !r.selector.includes(":") &&
                themeOf(r.selector) === "dark"
        );
        expect(buttonRule).toBeDefined();

        const iconRule = rules.find(
            r => r.selector.includes(".wftButton.close::before") && themeOf(r.selector) === "dark"
        );
        expect(iconRule).toBeDefined();

        const tokens = THEMES.dark;
        const buttonBg = resolveColor(declaration(buttonRule.body, "background-color"), tokens);
        const iconColor = resolveColor(declaration(iconRule.body, "background-color"), tokens);

        expect(buttonBg).not.toBeNull();
        expect(iconColor).not.toBeNull();

        // WCAG 2.1 AA requirement for UI icons/controls (3:1) and text (4.5:1).
        expect(contrastRatio(iconColor, buttonBg)).toBeGreaterThanOrEqual(4.5);
    });

    it("ensures themes.css does not declare or reference deleted legacy properties", () => {
        const legacyNames = ["--bg", "--fg", "--border", "--panel-bg", "--overlay-bg", "--accent"];
        legacyNames.forEach(depName => {
            const declRegex = new RegExp(`(?:^|[;{\\s])${depName}\\s*:`);
            const varRegex = new RegExp(`var\\(\\s*${depName}\\s*[,)]`);
            expect(declRegex.test(themesCss)).toBe(false);
            expect(varRegex.test(themesCss)).toBe(false);
        });
    });

    it.each(["dark", "highcontrast"])(
        "keeps reflection chat messages readable in the %s theme",
        theme => {
            const botRule = rules.find(r => r.selector.trim() === `.${theme} .message-container`);
            const userRule = rules.find(
                r => r.selector.trim() === `.${theme} .message-container.user`
            );
            expect(botRule).toBeDefined();
            expect(userRule).toBeDefined();

            const tokens = THEMES[theme];
            const botFg = resolveColor(declaration(botRule.body, "color"), tokens);
            const botBg = resolveColor(declaration(botRule.body, "background-color"), tokens);
            expect(botFg).not.toBeNull();
            expect(botBg).not.toBeNull();
            expect(contrastRatio(botFg, botBg)).toBeGreaterThanOrEqual(4.5);

            const userFg = resolveColor(declaration(userRule.body, "color"), tokens);
            const userBg = resolveColor(declaration(userRule.body, "background-color"), tokens);
            expect(userFg).not.toBeNull();
            expect(userBg).not.toBeNull();
            expect(contrastRatio(userFg, userBg)).toBeGreaterThanOrEqual(4.5);
        }
    );

    it.each(["dark", "highcontrast"])(
        "keeps reflection mentor select readable in the %s theme",
        theme => {
            const rule = rules.find(r => r.selector.trim() === `.${theme} .select-mentor`);
            expect(rule).toBeDefined();

            const tokens = THEMES[theme];
            const fg = resolveColor(declaration(rule.body, "color"), tokens);
            const bg = resolveColor(declaration(rule.body, "background-color"), tokens);
            expect(fg).not.toBeNull();
            expect(bg).not.toBeNull();
            expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
        }
    );

    it.each(["dark", "highcontrast"])(
        "keeps debugger chat messages readable in the %s theme",
        theme => {
            const botRule = rules.find(
                r => r.selector.trim() === `.${theme} .aidebugger-message-bot`
            );
            const userRule = rules.find(
                r => r.selector.trim() === `.${theme} .aidebugger-message-user`
            );
            expect(botRule).toBeDefined();
            expect(userRule).toBeDefined();

            const tokens = THEMES[theme];
            const botFg = resolveColor(declaration(botRule.body, "color"), tokens);
            const botBg = resolveColor(declaration(botRule.body, "background-color"), tokens);
            expect(botFg).not.toBeNull();
            expect(botBg).not.toBeNull();
            expect(contrastRatio(botFg, botBg)).toBeGreaterThanOrEqual(4.5);

            const userFg = resolveColor(declaration(userRule.body, "color"), tokens);
            const userBg = resolveColor(declaration(userRule.body, "background-color"), tokens);
            expect(userFg).not.toBeNull();
            expect(userBg).not.toBeNull();
            expect(contrastRatio(userFg, userBg)).toBeGreaterThanOrEqual(4.5);
        }
    );

    it.each(["dark", "highcontrast"])("keeps debugger input readable in the %s theme", theme => {
        const rule = rules.find(r => r.selector.trim() === `.${theme} .aidebugger-input`);
        expect(rule).toBeDefined();

        const tokens = THEMES[theme];
        const fg = resolveColor(declaration(rule.body, "color"), tokens);
        const bg = resolveColor(declaration(rule.body, "background-color"), tokens);
        expect(fg).not.toBeNull();
        expect(bg).not.toBeNull();
        expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
    });

    it.each(["dark", "highcontrast"])(
        "keeps shared AI consent buttons readable in the %s theme",
        theme => {
            const acceptRule = rules.find(
                r => r.selector.trim() === `.${theme} .ai-consent-accept`
            );
            const cancelRule = rules.find(
                r => r.selector.trim() === `.${theme} .ai-consent-cancel`
            );
            expect(acceptRule).toBeDefined();
            expect(cancelRule).toBeDefined();

            const tokens = THEMES[theme];
            const acceptFg = resolveColor(declaration(acceptRule.body, "color"), tokens);
            const acceptBg = resolveColor(declaration(acceptRule.body, "background-color"), tokens);
            expect(acceptFg).not.toBeNull();
            expect(acceptBg).not.toBeNull();
            expect(contrastRatio(acceptFg, acceptBg)).toBeGreaterThanOrEqual(4.5);

            const cancelFg = resolveColor(declaration(cancelRule.body, "color"), tokens);
            const cancelBg = resolveColor(declaration(cancelRule.body, "background-color"), tokens);
            expect(cancelFg).not.toBeNull();
            expect(cancelBg).not.toBeNull();
            expect(contrastRatio(cancelFg, cancelBg)).toBeGreaterThanOrEqual(4.5);
        }
    );

    it("keeps shared AI consent banner readable in the highcontrast theme", () => {
        const rule = rules.find(
            r => r.selector.includes(".ai-consent-banner") && themeOf(r.selector) === "highcontrast"
        );
        expect(rule).toBeDefined();

        const tokens = THEMES.highcontrast;
        const fg = resolveColor(declaration(rule.body, "color"), tokens);
        const bg = resolveColor(declaration(rule.body, "background-color"), tokens);
        expect(fg).not.toBeNull();
        expect(bg).not.toBeNull();
        expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
    });

    it.each(["dark", "highcontrast"])(
        "keeps music keyboard containers readable in the %s theme",
        theme => {
            const rule = rules.find(
                r => r.selector.includes("#mkbKeyboardDiv") && themeOf(r.selector) === theme
            );
            expect(rule).toBeDefined();

            const tokens = THEMES[theme];
            const fg = resolveColor(declaration(rule.body, "color"), tokens);
            const bg = resolveColor(declaration(rule.body, "background-color"), tokens);
            expect(fg).not.toBeNull();
            expect(bg).not.toBeNull();
            expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
        }
    );

    it("keeps label elements inside #timbreTable inheriting readable text color", () => {
        const labelInheritRule = rules.find(r => r.selector.trim() === "#timbreTable label");
        expect(labelInheritRule).toBeDefined();
        expect(declaration(labelInheritRule.body, "color")).toBe("inherit");
    });

    it.each(["dark", "highcontrast"])(
        "keeps timbre widget panels, badges, and controls readable in the %s theme",
        theme => {
            const tokens = THEMES[theme];
            const panelRule = rules.find(r => r.selector.trim().endsWith(`.${theme} #timbreTable`));
            expect(panelRule).toBeDefined();
            const panelBg = resolveColor(declaration(panelRule.body, "background-color"), tokens);
            const panelFg = resolveColor(declaration(panelRule.body, "color"), tokens);
            expect(panelFg).not.toBeNull();
            expect(panelBg).not.toBeNull();
            expect(contrastRatio(panelFg, panelBg)).toBeGreaterThanOrEqual(4.5);

            const labelRule = rules.find(
                r => r.selector.includes("#timbreTable #sOsc0") && themeOf(r.selector) === theme
            );
            expect(labelRule).toBeDefined();
            const labelFg = resolveColor(declaration(labelRule.body, "color"), tokens);
            expect(labelFg).not.toBeNull();
            expect(contrastRatio(labelFg, panelBg)).toBeGreaterThanOrEqual(4.5);

            [
                `.${theme} #timbreTable .circle`,
                `.${theme} #timbreTable .rangeslidervalue`,
                `.${theme} #timbreTable select`
            ].forEach(selector => {
                const rule = rules.find(r => r.selector.trim().endsWith(selector));
                expect(rule).toBeDefined();
                const fg = resolveColor(declaration(rule.body, "color"), tokens);
                const bg = resolveColor(declaration(rule.body, "background-color"), tokens);
                expect(fg).not.toBeNull();
                expect(bg).not.toBeNull();
                expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
            });
        }
    );

    it("keeps piano keys readable with high contrast and preserves transparent spacers", () => {
        const whiteRule = rules.find(r => r.selector.includes("table.white > tbody > tr > td"));
        expect(whiteRule).toBeDefined();
        const whiteBg = resolveColor(declaration(whiteRule.body, "background-color"), {});
        const whiteFg = resolveColor(declaration(whiteRule.body, "color"), {});
        expect(contrastRatio(whiteFg, whiteBg)).toBeGreaterThanOrEqual(4.5);

        const blackRule = rules.find(r =>
            r.selector.includes("table.black > tbody > tr > td:not(.spacer)")
        );
        expect(blackRule).toBeDefined();
        const blackBg = resolveColor(declaration(blackRule.body, "background-color"), {});
        const blackFg = resolveColor(declaration(blackRule.body, "color"), {});
        expect(contrastRatio(blackFg, blackBg)).toBeGreaterThanOrEqual(4.5);

        const spacerRule = rules.find(r =>
            r.selector.includes("table.black > tbody > tr > td.spacer")
        );
        expect(spacerRule).toBeDefined();
        expect(declaration(spacerRule.body, "background-color")).toBe("transparent");
        expect(declaration(spacerRule.body, "border")).toBe("none");
        expect(whiteRule.body).not.toMatch(/background-color\s*:[^;]*!important/);
        expect(blackRule.body).not.toMatch(/background-color\s*:[^;]*!important/);
    });
});

describe("play-only-mode.css colour tokens", () => {
    const playOnlyRules = parseRules(playOnlyCss);

    it.each(["light", "dark", "highcontrast"])(
        "keeps floating action buttons readable in the %s theme",
        theme => {
            const rule = playOnlyRules.find(
                r => r.selector.includes("#buttoncontainerBOTTOM") && r.selector.includes("div")
            );
            expect(rule).toBeDefined();

            const tokens = THEMES[theme];
            const fg = resolveColor(declaration(rule.body, "color"), tokens);
            const bg = resolveColor(declaration(rule.body, "background-color"), tokens);
            expect(fg).not.toBeNull();
            expect(bg).not.toBeNull();
            expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
            expect(rule.body).toContain("var(--color-border-primary)");
        }
    );

    it.each(["light", "dark", "highcontrast"])(
        "keeps keyboard holder readable in the %s theme",
        theme => {
            const rule = playOnlyRules.find(r => r.selector.includes("#keyboardHolder2"));
            expect(rule).toBeDefined();

            const tokens = THEMES[theme];
            const fg = resolveColor(declaration(rule.body, "color"), tokens);
            const bg = resolveColor(declaration(rule.body, "background-color"), tokens);
            expect(fg).not.toBeNull();
            expect(bg).not.toBeNull();
            expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
            expect(rule.body).toContain("var(--color-border-primary)");
        }
    );

    it("keeps piano keys readable and preserves transparent spacers in play-only mode", () => {
        const whiteRule = playOnlyRules.find(r =>
            r.selector.includes("#keyboardHolder2 table.white > tbody > tr > td")
        );
        expect(whiteRule).toBeDefined();
        const whiteBg = resolveColor(declaration(whiteRule.body, "background-color"), {});
        const whiteFg = resolveColor(declaration(whiteRule.body, "color"), {});
        expect(contrastRatio(whiteFg, whiteBg)).toBeGreaterThanOrEqual(4.5);

        const blackRule = playOnlyRules.find(r =>
            r.selector.includes("#keyboardHolder2 table.black > tbody > tr > td:not(.spacer)")
        );
        expect(blackRule).toBeDefined();
        const blackBg = resolveColor(declaration(blackRule.body, "background-color"), {});
        const blackFg = resolveColor(declaration(blackRule.body, "color"), {});
        expect(contrastRatio(blackFg, blackBg)).toBeGreaterThanOrEqual(4.5);

        const spacerRule = playOnlyRules.find(r =>
            r.selector.includes("#keyboardHolder2 table.black > tbody > tr > td.spacer")
        );
        expect(spacerRule).toBeDefined();
        expect(declaration(spacerRule.body, "background-color")).toBe("transparent");
        expect(declaration(spacerRule.body, "border")).toBe("none");
        expect(whiteRule.body).not.toMatch(/background-color\s*:[^;]*!important/);
        expect(blackRule.body).not.toMatch(/background-color\s*:[^;]*!important/);
    });

    it("anchors floating windows below the toolbar in play-only mode", () => {
        const rule = playOnlyRules.find(
            r => r.selector.includes(".play-only #floatingWindows") && !r.selector.includes(">")
        );
        expect(rule).toBeDefined();
        expect(rule.body).toContain("top: 64px");
        expect(rule.body).toContain("height: calc(100vh - 64px)");
    });

    it("pins floating window frame to left 0 and ensures close button is visible in play-only mode", () => {
        const frameRule = playOnlyRules.find(
            r =>
                r.selector.includes(".play-only #floatingWindows > .windowFrame") &&
                !r.selector.includes(".wf")
        );
        expect(frameRule).toBeDefined();
        expect(frameRule.body).toContain("left: 0");
        expect(frameRule.body).toContain("width: 100%");

        const closeRule = playOnlyRules.find(r => r.selector.includes(".wftButton.close"));
        expect(closeRule).toBeDefined();
        expect(closeRule.body).toContain("display: flex");
    });
});

describe("widget light-surface contrast in dark and highcontrast (#11075)", () => {
    const rules = parseRules(themesCss);
    const widgetSelectors = [
        "#bottomRow > td.headcol td",
        "#bottomRow td.pm-note-playing",
        "td.active",
        "#pdmTable td.headcol",
        "#arpeggioTable td.headcol",
        'table[id^="rulerCellTable"] td',
        "#editOctave .editMenus",
        "#userEdit",
        "#userEdit #preview",
        "#userEdit #done_"
    ];
    const themeSurfaces = {
        dark: ["#a0a0a0", "#8cc6ff", "#1a8cff", "#ffbf00"],
        highcontrast: ["#ffffff", "#00ffff", "#00cccc", "#ffff00"]
    };

    it.each(["dark", "highcontrast"])(
        "sets dark inverse text on light widget surfaces in %s theme (WCAG AA >= 4.5)",
        theme => {
            const rule = rules.find(r => {
                const normalized = r.selector.replace(/\s+/g, " ");
                return (
                    themeOf(r.selector) === theme &&
                    widgetSelectors.every(sel => normalized.includes(sel))
                );
            });
            expect(rule).toBeDefined();
            expect(rule.body).toMatch(/color:\s*var\(--color-text-inverse\)\s*!important/);

            const fg = resolveColor(declaration(rule.body, "color"), THEMES[theme]);
            expect(fg).not.toBeNull();
            for (const bg of themeSurfaces[theme]) {
                expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
            }
        }
    );

    it.each(["dark", "highcontrast"])("keeps #userEdit input text readable in %s theme", theme => {
        const rule = rules.find(
            r => themeOf(r.selector) === theme && r.selector.includes("#userEdit input")
        );
        expect(rule).toBeDefined();
        const fg = resolveColor(declaration(rule.body, "color"), THEMES[theme]);
        expect(fg).not.toBeNull();
        expect(contrastRatio(fg, "#8cc6ff")).toBeGreaterThanOrEqual(4.5);
    });

    describe("computed style & specificity verification across widget states", () => {
        const activitiesCss = fs.readFileSync(
            path.join(__dirname, "..", "..", "css", "activities.css"),
            "utf8"
        );
        let styleEl;

        /**
         * Resolves custom properties in a CSS stylesheet string to static values
         * for a given theme so jsdom's getComputedStyle computes exact colors.
         */
        const materializeThemeCss = (css, theme) => {
            const tokens = THEMES[theme] || THEMES.light;
            return css.replace(/var\((--[\w-]+)(?:,\s*[^)]+)?\)/g, (m, name) =>
                tokens[name] !== undefined ? tokens[name] : m
            );
        };

        const mountStyles = theme => {
            if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
            styleEl = document.createElement("style");
            // Match index.html order: tokens.css -> themes.css -> activities.css
            styleEl.textContent =
                materializeThemeCss(themesCss, theme) +
                "\n" +
                materializeThemeCss(activitiesCss, theme);
            document.head.appendChild(styleEl);
        };

        const buildRenderedWidgetsDom = () => {
            document.body.innerHTML = `
                <div id="floatingWindows">
                    <div class="windowFrame">
                        <div class="wfWinBody">
                            <div class="wfbWidget">
                                <p id="plainWidgetText">Regular widget body text</p>
                                <table class="pm-matrix-table">
                                    <tbody>
                                        <tr>
                                            <td id="gridActive" class="active">&#10003;</td>
                                            <td id="gridInactive"></td>
                                        </tr>
                                        <tr id="bottomRow">
                                            <td class="headcol">
                                                <table><tbody><tr><td id="noteValueLabel">note value</td></tr></tbody></table>
                                            </td>
                                            <td>
                                                <table><tbody><tr>
                                                    <td id="bottomNoteCell" class="pm-note-playing">1/4</td>
                                                    <td id="bottomIdleCell">1/4</td>
                                                </tr></tbody></table>
                                            </td>
                                        </tr>
                                    </tbody>
                                </table>
                                <table id="pdmTable">
                                    <tbody><tr><td id="pdmHeadcol" class="headcol">sol4</td></tr></tbody>
                                </table>
                                <table id="arpeggioTable">
                                    <tbody><tr><td id="arpeggioHeadcol" class="mb-bg-label headcol">12</td></tr></tbody>
                                </table>
                                <table id="rulerCellTable0">
                                    <tbody><tr><td id="rulerSubCell">1/2</td></tr></tbody>
                                </table>
                                <div id="editOctave">
                                    <span id="editMenuTab" class="editMenus">equal</span>
                                </div>
                                <div id="userEdit">
                                    <input id="tempInput" value="12" />
                                    <div id="preview">preview</div>
                                    <div id="done_">done</div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        };

        const expectedRgb = {
            dark: {
                inverse: "rgb(17, 24, 39)",
                selectorText: "rgb(0, 0, 0)",
                widgetBody: "rgb(209, 213, 219)"
            },
            highcontrast: {
                inverse: "rgb(0, 0, 0)",
                selectorText: "rgb(0, 0, 0)",
                widgetBody: "rgb(255, 255, 255)"
            }
        };

        afterEach(() => {
            if (styleEl && styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
            styleEl = null;
            document.body.innerHTML = "";
            document.body.className = "";
        });

        it.each(["dark", "highcontrast"])(
            "applies inverse text on light widget elements without regressing body text or stopped state in %s",
            theme => {
                document.body.className = theme;
                buildRenderedWidgetsDom();
                mountStyles(theme);

                const exp = expectedRgb[theme];
                // Active grid cell without needing overflow .pm-widget-container class
                expect(window.getComputedStyle(document.getElementById("gridActive")).color).toBe(
                    exp.inverse
                );
                // Active playback bottom note cell
                const bottomNote = document.getElementById("bottomNoteCell");
                expect(window.getComputedStyle(bottomNote).color).toBe(exp.inverse);
                // Stopped playback (resetMatrix removes pm-note-playing)
                bottomNote.classList.remove("pm-note-playing");
                expect(window.getComputedStyle(bottomNote).color).toBe(exp.widgetBody);
                expect(
                    window.getComputedStyle(document.getElementById("bottomIdleCell")).color
                ).toBe(exp.widgetBody);

                // Remaining widget surfaces & labels
                for (const id of [
                    "noteValueLabel",
                    "pdmHeadcol",
                    "arpeggioHeadcol",
                    "rulerSubCell",
                    "editMenuTab",
                    "preview",
                    "done_"
                ]) {
                    expect(window.getComputedStyle(document.getElementById(id)).color).toBe(
                        exp.inverse
                    );
                }
                expect(window.getComputedStyle(document.getElementById("tempInput")).color).toBe(
                    exp.selectorText
                );
                // Normal widget text outside target surfaces stays light
                expect(
                    window.getComputedStyle(document.getElementById("plainWidgetText")).color
                ).toBe(exp.widgetBody);
            }
        );

        it.each(["dark", "highcontrast"])(
            "keeps Arpeggio row and column numbers readable on their own backgrounds in %s",
            theme => {
                const arpeggioSource = fs.readFileSync(
                    path.join(__dirname, "..", "widgets", "arpeggio.js"),
                    "utf8"
                );
                const columnBackground = /headerCell\.style\.backgroundColor = "([^"]+)"/.exec(
                    arpeggioSource
                )[1];

                document.body.className = theme;
                buildRenderedWidgetsDom();
                const columnCell = document.getElementById("arpeggioHeadcol").cloneNode(true);
                columnCell.id = "arpeggioColumnHeadcol";
                columnCell.className = "headcol";
                columnCell.style.backgroundColor = resolveColor(columnBackground, THEMES[theme]);
                document.getElementById("arpeggioHeadcol").after(columnCell);
                mountStyles(theme);

                const toHex = rgb =>
                    "#" +
                    rgb
                        .match(/\d+/g)
                        .map(n => Number(n).toString(16).padStart(2, "0"))
                        .join("");
                for (const id of ["arpeggioHeadcol", "arpeggioColumnHeadcol"]) {
                    const style = window.getComputedStyle(document.getElementById(id));
                    expect(style.backgroundColor).toMatch(/^rgb\(/);
                    expect(
                        contrastRatio(toHex(style.color), toHex(style.backgroundColor))
                    ).toBeGreaterThanOrEqual(4.5);
                }
            }
        );

        it("updates computed colors dynamically when switching themes while widgets stay open", () => {
            buildRenderedWidgetsDom();

            document.body.className = "dark";
            mountStyles("dark");
            expect(window.getComputedStyle(document.getElementById("plainWidgetText")).color).toBe(
                expectedRgb.dark.widgetBody
            );
            expect(window.getComputedStyle(document.getElementById("gridActive")).color).toBe(
                expectedRgb.dark.inverse
            );

            document.body.className = "highcontrast";
            mountStyles("highcontrast");
            expect(window.getComputedStyle(document.getElementById("plainWidgetText")).color).toBe(
                expectedRgb.highcontrast.widgetBody
            );
            expect(window.getComputedStyle(document.getElementById("gridActive")).color).toBe(
                expectedRgb.highcontrast.inverse
            );
        });
    });
});
