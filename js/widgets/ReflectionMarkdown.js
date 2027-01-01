/**
 * MusicBlocks
 *
 * @copyright 2025 Diwangshu Kakoty
 * @copyright 2026 Music Blocks contributors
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

/* global escapeHTML, isSafeUrl */
/*
    Globals location
    - js/utils/utils-logic.js
        escapeHTML, isSafeUrl
*/

/* exported ReflectionMarkdown */

/**
 * @file ReflectionMarkdown.js
 * @description Reflection Markdown: turning a mentor's Markdown reply into sanitized HTML.
 *
 * The methods are moved as they were from the ReflectionMatrix class, which copies them onto
 * ReflectionMatrix.prototype (see ReflectionMatrix.installModules), so `this` is still the
 * widget.
 */
const FORBIDDEN_TAGS = new Set([
    "script",
    "style",
    "iframe",
    "object",
    "embed",
    "base",
    "form",
    "meta",
    "link",
    "noscript",
    "template",
    "foreignobject",
    "animate",
    "animatetransform",
    "animatemotion",
    "set",
    "use"
]);

const URL_ATTRIBUTES = new Set(["href", "xlink:href", "src", "poster", "background", "lowsrc"]);

const SENSITIVE_ATTRIBUTES = new Set(["action", "formaction", "data", "codebase", "ping"]);

/**
 * Strips CSS block comments in a single linear pass while respecting quoted strings and
 * backslash escapes so comment-like sequences inside strings or escaped quotes cannot
 * mask following CSS declarations.
 * @param {string} cssText
 * @param {boolean} [replaceStrings=false] - When true, replace quoted string contents with a space.
 * @returns {string}
 */
const _stripCssComments = (cssText, replaceStrings = false) => {
    const str = String(cssText);
    let result = "";
    let i = 0;
    let quote = null;

    while (i < str.length) {
        const ch = str[i];
        if (quote !== null) {
            if (!replaceStrings) {
                result += ch;
            }
            if (ch === "\\" && i + 1 < str.length) {
                if (str[i + 1] === "\r" && str[i + 2] === "\n") {
                    if (!replaceStrings) {
                        result += "\r\n";
                    }
                    i += 3;
                    continue;
                }
                if (!replaceStrings) {
                    result += str[i + 1];
                }
                i += 2;
                continue;
            }
            if (ch === "\n" || ch === "\r" || ch === "\f") {
                quote = null;
                if (replaceStrings) {
                    result += ch;
                }
                i += 1;
                continue;
            }
            if (ch === quote) {
                quote = null;
                if (replaceStrings) {
                    result += " ";
                }
            }
            i += 1;
            continue;
        }
        if (ch === "\\" && i + 1 < str.length) {
            result += ch + str[i + 1];
            i += 2;
            continue;
        }
        if (ch === '"' || ch === "'") {
            quote = ch;
            if (!replaceStrings) {
                result += ch;
            }
            i += 1;
            continue;
        }
        if (ch === "/" && str[i + 1] === "*") {
            const commentEnd = str.indexOf("*/", i + 2);
            if (commentEnd === -1) {
                break;
            }
            i = commentEnd + 2;
            continue;
        }
        result += ch;
        i += 1;
    }

    return result;
};

/**
 * Decodes CSS hexadecimal and single-character escape sequences.
 * @param {string} cssText
 * @returns {string}
 */
const _decodeCssEscapes = cssText =>
    cssText
        .replace(/\\([0-9a-fA-F]{1,6})(?:\r\n|[ \t\n\r\f])?/g, (_, hex) => {
            const cp = parseInt(hex, 16);
            return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : "\uFFFD";
        })
        .replace(/\\(.)/g, "$1");

/**
 * Validates every candidate URL in an HTML srcset attribute using the HTML srcset grammar
 * so commas inside URLs are preserved while every candidate URL is still verified.
 * @param {string} srcsetValue
 * @returns {boolean}
 */
const _isSafeSrcset = srcsetValue => {
    const str = String(srcsetValue);
    const len = str.length;
    const urls = [];
    let pos = 0;

    while (pos < len) {
        while (pos < len && /[\t\n\f\r ,]/.test(str[pos])) {
            pos++;
        }
        if (pos >= len) {
            break;
        }

        const urlStart = pos;
        while (pos < len && !/[\t\n\f\r ]/.test(str[pos])) {
            pos++;
        }
        let url = str.slice(urlStart, pos);

        if (url.endsWith(",")) {
            let end = url.length;
            while (end > 0 && url[end - 1] === ",") {
                end -= 1;
            }
            url = url.slice(0, end);
            if (!url) {
                return false;
            }
            urls.push(url);
            continue;
        }

        urls.push(url);

        let inParens = false;
        while (pos < len) {
            const ch = str[pos];
            pos++;
            if (ch === "(") {
                inParens = true;
            } else if (ch === ")") {
                inParens = false;
            } else if (ch === "," && !inParens) {
                break;
            }
        }
    }

    return urls.length > 0 && urls.every(url => isSafeUrl(url));
};

/**
 * Normalizes CSS comments, quoted strings, and escape sequences before checking for dangerous constructs.
 * @param {string} styleValue
 * @returns {boolean}
 */
const _isUnsafeStyle = styleValue => {
    // Preserve literal url(...) rejection without relying on quote parsing.
    const rawDecoded = _decodeCssEscapes(_stripCssComments(styleValue, false)).toLowerCase();
    if (/\burl\s*\(/i.test(rawDecoded)) {
        return true;
    }

    const unquoted = _decodeCssEscapes(_stripCssComments(styleValue, true)).toLowerCase();

    const dangerousKeywords = [
        "javascript:",
        "vbscript:",
        "data:",
        "@import",
        "-moz-binding",
        "behavior:"
    ];
    if (dangerousKeywords.some(kw => unquoted.includes(kw))) {
        return true;
    }
    return /\b(?:url|src|image|image-set|cross-fade|expression|eval)\s*\(/i.test(unquoted);
};

/**
 * Replaces Markdown links one line at a time so lines with repeated "[" or "]("
 * stay linear instead of backtracking.
 * @param {string} text
 * @param {(label: string) => string} formatLabel
 * @returns {{ text: string, links: string[] }}
 */
const _extractMarkdownLinks = (text, formatLabel) => {
    const links = [];
    const parts = text.split(/(\r\n|\r|\n|\u2028|\u2029)/);

    for (let i = 0; i < parts.length; i += 2) {
        const line = parts[i];
        if (!line.includes("[")) continue;

        const out = [];
        let pos = 0;

        while (pos < line.length) {
            const open = line.indexOf("[", pos);
            if (open === -1) {
                out.push(line.slice(pos));
                break;
            }
            const mid = line.indexOf("](", open + 1);
            if (mid === -1) {
                out.push(line.slice(pos));
                break;
            }
            const close = line.indexOf(")", mid + 2);
            if (close === -1) {
                out.push(line.slice(pos));
                break;
            }
            out.push(line.slice(pos, open));
            const label = line.slice(open + 1, mid);
            const url = line.slice(mid + 2, close);
            links.push(`<a href='${url}'>${formatLabel(label)}</a>`);
            out.push(`\uE000${links.length - 1}\uE000`);
            pos = close + 1;
        }

        parts[i] = out.join("");
    }

    return { text: parts.join(""), links };
};

class ReflectionMarkdown {
    /**
     * Sanitizes HTML content using DOMParser to prevent XSS.
     * Removes unsafe tags and attributes and ensures links are safe.
     * @param {string} htmlString - The HTML string to sanitize.
     * @returns {string} - The sanitized HTML string.
     */
    sanitizeHTML(htmlString) {
        if (typeof htmlString !== "string") {
            return "";
        }
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlString, "text/html");

        // Sanitize all elements
        const elements = doc.body.querySelectorAll("*");
        for (const el of elements) {
            const tagName = el.tagName.toLowerCase();

            // Remove forbidden tags that can execute code, inject CSS, or alter document behavior
            if (FORBIDDEN_TAGS.has(tagName)) {
                el.remove();
                continue;
            }

            const attrs = el.attributes;

            for (let i = attrs.length - 1; i >= 0; i--) {
                const rawAttrName = attrs[i].name;
                const attrName = rawAttrName.toLowerCase();
                const attrValue = attrs[i].value;

                // Remove all event handlers
                if (attrName.startsWith("on")) {
                    el.removeAttribute(rawAttrName);
                    continue;
                }

                if (attrName === "srcset") {
                    if (!_isSafeSrcset(attrValue)) {
                        el.removeAttribute(rawAttrName);
                    }
                    continue;
                }

                // Sanitize URL attributes (href, xlink:href, src, poster, etc.)
                if (URL_ATTRIBUTES.has(attrName) || attrName.endsWith(":href")) {
                    if (!isSafeUrl(attrValue)) {
                        el.removeAttribute(rawAttrName);
                    } else if (tagName === "a" && attrName === "href") {
                        // Enforce security attributes for external links
                        el.setAttribute("target", "_blank");
                        el.setAttribute("rel", "noopener noreferrer");
                    }
                    continue;
                }

                // Sanitize style attribute
                if (attrName === "style") {
                    if (_isUnsafeStyle(attrValue)) {
                        el.removeAttribute(rawAttrName);
                    }
                    continue;
                }

                // Remove other potentially dangerous attributes (action, formaction, data, etc.)
                if (SENSITIVE_ATTRIBUTES.has(attrName)) {
                    el.removeAttribute(rawAttrName);
                }
            }
        }

        return doc.body.innerHTML;
    }

    /**
     * Checks if a URL is unsafe.
     * @param {string} url - The URL to check.
     * @returns {boolean} - True if unsafe, false otherwise.
     */
    isUnsafeUrl(url) {
        return !isSafeUrl(url);
    }

    /**
     * Converts Markdown text to HTML.
     * @param {string} md - The Markdown text.
     * @returns {string} - The converted HTML text.
     */
    mdToHTML(md) {
        // Step 1: Escape HTML first to prevent XSS attacks from raw tags
        let html = escapeHTML(md);

        // Step 2: Convert Markdown syntax to HTML

        // Headings
        html = html.replace(/^###### (.*$)/gim, "<h6>$1</h6>");
        html = html.replace(/^##### (.*$)/gim, "<h5>$1</h5>");
        html = html.replace(/^#### (.*$)/gim, "<h4>$1</h4>");
        html = html.replace(/^### (.*$)/gim, "<h3>$1</h3>");
        html = html.replace(/^## (.*$)/gim, "<h2>$1</h2>");
        html = html.replace(/^# (.*$)/gim, "<h1>$1</h1>");

        // Links are set aside first, so that a "*" in a URL is not read as italic. They are put
        // back below as raw anchor tags; sanitization happens in Step 3.
        const emphasize = text =>
            text.replace(/\*\*(.*?)\*\*/gim, "<b>$1</b>").replace(/\*(.*?)\*/gim, "<i>$1</i>");
        const { text: withoutLinks, links } = _extractMarkdownLinks(
            html.replace(/\uE000/g, ""),
            emphasize
        );

        // Bold & Italic
        html = emphasize(withoutLinks);
        html = html.replace(/\uE000(\d+)\uE000/g, (match, index) => links[Number(index)]);

        // Line breaks
        html = html.replace(/\n/gim, "<br>");

        // Step 3: Sanitize the generated HTML using DOMParser
        return this.sanitizeHTML(html);
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = ReflectionMarkdown;
}
