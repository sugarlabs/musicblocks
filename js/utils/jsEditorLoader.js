/**
 * @file Lazy loader for the JavaScript Editor vendor libraries.
 *
 * Defers loading acorn, astring, CodeJar, and highlight.js until the user
 * actually opens the JavaScript Editor widget, keeping ~300 KB of script out
 * of the initial startup path.
 *
 * acorn and astring ship as UMD bundles whose first branch is `define.amd`.
 * When lib/require.js is present, loading them as plain <script> tags causes
 * an anonymous define() error instead of assigning window.acorn / window.astring.
 * Routing them through RequireJS matches each anonymous define() to its module
 * id, and the resolved exports are published onto window for existing callers.
 *
 * @license
 * This program is free software; you can redistribute it and/or modify it under the terms of
 * the GNU Affero General Public License as published by the Free Software Foundation; either
 * version 3 of the License, or (at your option) any later version.
 *
 * You should have received a copy of the GNU Affero General Public License along with this
 * library; if not, write to the Free Software Foundation, 51 Franklin Street, Suite 500 Boston,
 * MA 02110-1335 USA
 */

/* exported ensureJSEditorLibs */

const JS_EDITOR_REQUIRED_LIBS = [
    { id: "acorn", globalName: "acorn", src: "lib/acorn.min.js" },
    { id: "astring", globalName: "astring", src: "lib/astring.min.js" },
    { id: "codejar", globalName: "CodeJar", src: "lib/codejar/codejar.min.js" }
];

const JS_EDITOR_OPTIONAL_LIBS = [
    { id: "highlight", globalName: "hljs", src: "lib/codejar/highlight.pack.js" }
];

let jsEditorRequiredPromise = null;
let jsEditorOptionalPromise = null;

/**
 * Loads a single script via RequireJS and publishes its export on window.
 * @param {{ id: string, globalName: string }} lib - Library descriptor.
 * @returns {Promise<void>}
 */
function loadLibViaRequireJS(lib) {
    return new Promise((resolve, reject) => {
        window.requirejs(
            [lib.id],
            mod => {
                if (mod && !window[lib.globalName]) {
                    window[lib.globalName] = mod;
                }
                resolve();
            },
            err => {
                if (typeof window.requirejs.undef === "function") {
                    window.requirejs.undef(lib.id);
                }
                reject(err);
            }
        );
    });
}

/**
 * Loads a single script with a script tag when no AMD loader is present.
 * @param {{ src: string }} lib - Library descriptor.
 * @returns {Promise<void>}
 */
function loadLibViaScriptTag(lib) {
    return new Promise((resolve, reject) => {
        const existing = document.querySelector(`script[src="${lib.src}"]`);

        if (existing) {
            if (existing.hasAttribute("data-loaded")) {
                resolve();
            } else {
                existing.addEventListener("load", () => resolve(), { once: true });
                existing.addEventListener("error", err => reject(err), { once: true });
            }
            return;
        }

        const script = document.createElement("script");
        script.src = lib.src;

        script.onload = () => {
            script.setAttribute("data-loaded", "true");
            resolve();
        };

        script.onerror = err => {
            script.remove();
            reject(err);
        };

        document.head.appendChild(script);
    });
}

/**
 * Loads a library using RequireJS when available, or a script tag otherwise.
 * @param {{ id: string, globalName: string, src: string }} lib - Library descriptor.
 * @returns {Promise<void>}
 */
function loadJSEditorLib(lib) {
    if (window[lib.globalName]) {
        return Promise.resolve();
    }

    return typeof window.requirejs === "function"
        ? loadLibViaRequireJS(lib)
        : loadLibViaScriptTag(lib);
}

/**
 * Ensures required JS Editor libs (acorn, astring, CodeJar) are loaded, and
 * kicks off optional highlight.js loading in the background without blocking
 * editor activation. Concurrent calls share the same in-flight promises.
 * If a required library fails to load, the cached promise is cleared so the
 * caller can retry later.
 * @returns {Promise<void>}
 */
function ensureJSEditorLibs() {
    if (typeof window === "undefined") {
        return Promise.resolve();
    }

    const optionalMissing = JS_EDITOR_OPTIONAL_LIBS.some(lib => !window[lib.globalName]);
    if (optionalMissing && !jsEditorOptionalPromise) {
        jsEditorOptionalPromise = Promise.all(
            JS_EDITOR_OPTIONAL_LIBS.map(lib =>
                loadJSEditorLib(lib).catch(err => {
                    console.warn(`Optional JS Editor library "${lib.id}" failed to load:`, err);
                })
            )
        )
            .then(() => {
                if (
                    window.hljs &&
                    window.jsEditor &&
                    typeof window.jsEditor.refreshHighlight === "function"
                ) {
                    window.jsEditor.refreshHighlight();
                }
            })
            .finally(() => {
                jsEditorOptionalPromise = null;
            });
    }

    const requiredLoaded = JS_EDITOR_REQUIRED_LIBS.every(lib => Boolean(window[lib.globalName]));
    if (requiredLoaded) {
        return Promise.resolve();
    }

    if (jsEditorRequiredPromise) {
        return jsEditorRequiredPromise;
    }

    jsEditorRequiredPromise = Promise.all(JS_EDITOR_REQUIRED_LIBS.map(loadJSEditorLib))
        .then(() => undefined)
        .catch(err => {
            jsEditorRequiredPromise = null;
            throw err;
        });

    return jsEditorRequiredPromise;
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = ensureJSEditorLibs;
}
