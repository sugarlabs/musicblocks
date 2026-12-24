// Copyright (c) 2026 Sugarlabs
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global debugLog, ErrorHandler, processPluginData, processRawPluginData, preparePluginExports, updatePluginObj, safeJSONParse */

/* exported setupPluginController, PluginController */

/**
 * Manages the plugin lifecycle for Music Blocks.
 *
 * Owns: plugin state initialization, storage persistence, XHR/file
 * loading, and storage-level deletion.
 *
 * Does NOT own: UI dialogs, palette refresh, toolbar callbacks,
 * loading cursors, or user-facing messages. Those remain in activity.js.
 */
class PluginController {
    /**
     * @param {object} activity - The Activity instance.
     */
    constructor(activity) {
        this.activity = activity;
    }

    // -------------------------------------------------------------------------
    // State initialization
    // -------------------------------------------------------------------------

    /**
     * Resets the plugin object registry and image cache on the Activity instance.
     * Called once from doPluginsAndPaletteCols() during startup and on reset.
     */
    initializePluginState() {
        this.activity.pluginObjs = {
            PALETTEPLUGINS: {},
            PALETTEFILLCOLORS: {},
            PALETTESTROKECOLORS: {},
            PALETTEHIGHLIGHTCOLORS: {},
            HIGHLIGHTSTROKECOLORS: {},
            FLOWPLUGINS: {},
            ARGPLUGINS: {},
            BLOCKPLUGINS: {},
            MACROPLUGINS: {},
            SETTERPLUGINS: {},
            PARAMETERPLUGINS: {},
            ONLOAD: {},
            ONSTART: {},
            ONSTOP: {}
        };
        this.activity.pluginsImages = {};
    }

    // -------------------------------------------------------------------------
    // Startup persistence loading
    // -------------------------------------------------------------------------

    /**
     * Loads and registers plugins persisted in localStorage.
     * Must be called after initBasicProtoBlocks() so that proto-block
     * infrastructure exists before plugins attempt to register blocks.
     * @returns {Promise<void>}
     */
    async loadStoredPlugins() {
        const pluginData = this.activity.storage.plugins;
        if (pluginData !== null && pluginData !== "null" && pluginData !== undefined) {
            const obj = await processPluginData(this.activity, pluginData, "localStorage:plugins");
            if (obj !== null && obj !== undefined) {
                updatePluginObj(this.activity, obj);
            }
        }
    }

    // -------------------------------------------------------------------------
    // Runtime plugin loading
    // -------------------------------------------------------------------------

    /**
     * Fetches a built-in plugin by name via XHR, processes it, and persists it.
     * Resolves true when plugin data is loaded and processed, false on HTTP/network
     * error or invalid/rejected plugin data.
     * Palette refresh is the caller's responsibility (kept in activity.js).
     * @param {string} name - Plugin name (alphanumeric, hyphens, underscores only).
     * @returns {Promise<boolean>}
     */
    loadBuiltInPluginFromXHR(name) {
        const activity = this.activity;
        const url = "plugins/" + name + ".json";
        return new Promise(resolve => {
            const xhr = new XMLHttpRequest();
            xhr.open("GET", url, true);
            xhr.onload = async () => {
                const isLocalFile =
                    typeof self !== "undefined" &&
                    self.location &&
                    self.location.protocol === "file:";
                const ok =
                    (xhr.status >= 200 && xhr.status < 300) ||
                    (isLocalFile && xhr.status === 0 && Boolean(xhr.responseText));
                if (!ok) {
                    resolve(false);
                    return;
                }
                try {
                    const obj = await processRawPluginData(activity, xhr.responseText, url);
                    if (obj !== null && obj !== undefined) {
                        activity.storage.plugins = preparePluginExports(activity, obj);
                        resolve(true);
                    } else {
                        resolve(false);
                    }
                } catch (error) {
                    if (typeof ErrorHandler !== "undefined" && ErrorHandler.recoverable) {
                        ErrorHandler.recoverable(error, { operation: "loadBuiltInPlugin" });
                    }
                    resolve(false);
                }
            };
            xhr.onerror = () => resolve(false);
            xhr.onabort = () => resolve(false);
            try {
                xhr.send();
            } catch (error) {
                if (typeof ErrorHandler !== "undefined" && ErrorHandler.recoverable) {
                    ErrorHandler.recoverable(error, { operation: "loadBuiltInPlugin" });
                }
                resolve(false);
            }
        });
    }

    /**
     * Processes raw plugin JSON content (from a file upload), registers the
     * plugin, and persists it to localStorage.
     * Palette refresh is the caller's responsibility (kept in activity.js).
     * @param {string} rawContent - Raw plugin JSON string from FileReader.
     * @param {string} source - Descriptive label for error reporting (e.g. "file:weather.json").
     * @returns {Promise<boolean>} True if plugin data was processed and registered; false otherwise.
     */
    async loadPluginFromFileContent(rawContent, source) {
        const obj = await processRawPluginData(this.activity, rawContent, source);
        if (obj !== null && obj !== undefined) {
            this.activity.storage.plugins = preparePluginExports(this.activity, obj);
            return true;
        }
        return false;
    }

    /**
     * Reads a selected plugin file with FileReader and processes its contents.
     * Rejects if reading fails or is aborted.
     * @param {File} file - Selected plugin file.
     * @returns {Promise<boolean>} True if loaded; false if rejected/invalid.
     */
    loadPluginFromFile(file) {
        if (!file) {
            return Promise.resolve(false);
        }
        const label = file.name || "local-file";
        const source = "file:" + label;
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onerror = () => {
                reject(reader.error || new Error("Failed to read plugin file: " + label));
            };
            reader.onabort = () => {
                reject(new Error("Plugin file read was aborted: " + label));
            };
            reader.onload = () => {
                setTimeout(async () => {
                    try {
                        resolve(await this.loadPluginFromFileContent(reader.result, source));
                    } catch (error) {
                        reject(error);
                    }
                }, 200);
            };
            reader.readAsText(file);
        });
    }

    // -------------------------------------------------------------------------
    // Storage-level deletion
    // -------------------------------------------------------------------------

    /**
     * Removes all localStorage entries for the given plugin palette.
     * Does NOT modify activity.palettes, emit UI messages, or trigger redraws.
     * @param {string} paletteName - The name of the palette being deleted.
     * @param {Array<{name: string}>} protoList - The palette's protoList
     *   (from palettes.dict[paletteName].protoList), used to remove per-block keys.
     * @returns {boolean} True if storage was updated; false if no stored plugin data found.
     */
    deletePluginFromStorage(paletteName, protoList) {
        const obj = safeJSONParse(this.activity.storage.plugins);
        if (!obj) {
            return false;
        }

        let actuallyDeleted = false;

        if (obj["PALETTEPLUGINS"] && paletteName in obj["PALETTEPLUGINS"]) {
            delete obj["PALETTEPLUGINS"][paletteName];
            actuallyDeleted = true;
        }
        if (obj["PALETTEFILLCOLORS"] && paletteName in obj["PALETTEFILLCOLORS"]) {
            delete obj["PALETTEFILLCOLORS"][paletteName];
            actuallyDeleted = true;
        }
        if (obj["PALETTESTROKECOLORS"] && paletteName in obj["PALETTESTROKECOLORS"]) {
            delete obj["PALETTESTROKECOLORS"][paletteName];
            actuallyDeleted = true;
        }
        if (obj["PALETTEHIGHLIGHTCOLORS"] && paletteName in obj["PALETTEHIGHLIGHTCOLORS"]) {
            delete obj["PALETTEHIGHLIGHTCOLORS"][paletteName];
            actuallyDeleted = true;
        }
        if (obj["HIGHLIGHTSTROKECOLORS"] && paletteName in obj["HIGHLIGHTSTROKECOLORS"]) {
            delete obj["HIGHLIGHTSTROKECOLORS"][paletteName];
            actuallyDeleted = true;
        }

        if (protoList && Array.isArray(protoList)) {
            for (let i = 0; i < protoList.length; i++) {
                const name = protoList[i]["name"];
                if (obj["FLOWPLUGINS"] && name in obj["FLOWPLUGINS"]) {
                    delete obj["FLOWPLUGINS"][name];
                    actuallyDeleted = true;
                }
                if (obj["BLOCKPLUGINS"] && name in obj["BLOCKPLUGINS"]) {
                    delete obj["BLOCKPLUGINS"][name];
                    actuallyDeleted = true;
                }
                if (obj["ARGPLUGINS"] && name in obj["ARGPLUGINS"]) {
                    delete obj["ARGPLUGINS"][name];
                    actuallyDeleted = true;
                }
                if (obj["SETTERPLUGINS"] && name in obj["SETTERPLUGINS"]) {
                    delete obj["SETTERPLUGINS"][name];
                    actuallyDeleted = true;
                }
                if (obj["PARAMETERPLUGINS"] && name in obj["PARAMETERPLUGINS"]) {
                    delete obj["PARAMETERPLUGINS"][name];
                    actuallyDeleted = true;
                }
            }
        }

        if (obj["MACROPLUGINS"] && paletteName in obj["MACROPLUGINS"]) {
            delete obj["MACROPLUGINS"][paletteName];
            actuallyDeleted = true;
        }
        if (obj["ONLOAD"] && paletteName in obj["ONLOAD"]) {
            delete obj["ONLOAD"][paletteName];
            actuallyDeleted = true;
        }
        if (obj["ONSTART"] && paletteName in obj["ONSTART"]) {
            delete obj["ONSTART"][paletteName];
            actuallyDeleted = true;
        }
        if (obj["ONSTOP"] && paletteName in obj["ONSTOP"]) {
            delete obj["ONSTOP"][paletteName];
            actuallyDeleted = true;
        }

        if (actuallyDeleted) {
            this.activity.storage.plugins = JSON.stringify(obj);
        }
        return actuallyDeleted;
    }

    /**
     * Removes a deleted plugin palette's entries from activity.pluginObjs, so that the
     * next plugin save does not write them back to localStorage. Clears the same
     * sections as deletePluginFromStorage.
     * @param {string} paletteName - The name of the palette being deleted.
     * @param {Array<{name: string}>} protoList - The palette's protoList, used to remove
     *   per-block entries.
     */
    deletePluginFromSession(paletteName, protoList) {
        const pluginObjs = this.activity.pluginObjs;
        if (!pluginObjs) {
            return;
        }

        const paletteSections = [
            "PALETTEPLUGINS",
            "PALETTEFILLCOLORS",
            "PALETTESTROKECOLORS",
            "PALETTEHIGHLIGHTCOLORS",
            "HIGHLIGHTSTROKECOLORS",
            "MACROPLUGINS",
            "ONLOAD",
            "ONSTART",
            "ONSTOP"
        ];
        for (const section of paletteSections) {
            if (pluginObjs[section]) {
                delete pluginObjs[section][paletteName];
            }
        }

        const blockSections = [
            "FLOWPLUGINS",
            "BLOCKPLUGINS",
            "ARGPLUGINS",
            "SETTERPLUGINS",
            "PARAMETERPLUGINS"
        ];
        if (protoList && Array.isArray(protoList)) {
            for (const proto of protoList) {
                for (const section of blockSections) {
                    if (pluginObjs[section]) {
                        delete pluginObjs[section][proto["name"]];
                    }
                }
            }
        }
    }
}

/**
 * Attaches a PluginController instance to the activity.
 * Called once from the Activity constructor, before setupDependencies().
 * @param {object} activity - The Activity instance.
 */
const setupPluginController = activity => {
    const controller = new PluginController(activity);
    activity.pluginController = controller;
};

// All browser execution goes through RequireJS (AMD). The module.exports branch
// is present solely for Jest/Node test environments and is never exercised at
// runtime in the browser.
if (typeof define === "function" && define.amd) {
    define(function () {
        window.setupPluginController = setupPluginController;
        return { setupPluginController, PluginController };
    });
} else if (typeof module !== "undefined" && module.exports) {
    // Jest / Node environment
    module.exports = { setupPluginController, PluginController };
}
