/**
 * MusicBlocks v3.8.0
 *
 * @author Sugar Labs Contributors
 *
 * @copyright 2027 Sugar Labs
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

/* exported activateStylesheet, initAsyncStylesheets */

function activateStylesheet(link) {
    if (link && link.rel !== "stylesheet") {
        link.rel = "stylesheet";
    }
}

function initAsyncStylesheets(doc) {
    if (!doc || typeof doc.querySelectorAll !== "function") {
        return;
    }

    var links = doc.querySelectorAll("link[data-async-stylesheet]");
    links.forEach(function (link) {
        var onLoad = function () {
            link.removeEventListener("load", onLoad);
            activateStylesheet(link);
        };

        link.addEventListener("load", onLoad);

        // If the preload already finished (e.g. from cache) before this listener
        // attached, the load event will not fire again.
        if (
            link.href &&
            typeof performance !== "undefined" &&
            typeof performance.getEntriesByName === "function" &&
            performance.getEntriesByName(link.href).length > 0
        ) {
            link.removeEventListener("load", onLoad);
            activateStylesheet(link);
        }
    });

    // Fallback on window load in case a preload timing entry was cleared or unavailable.
    if (doc.defaultView) {
        var onWindowLoad = function () {
            links.forEach(activateStylesheet);
        };
        if (doc.readyState === "complete") {
            onWindowLoad();
        } else {
            doc.defaultView.addEventListener("load", onWindowLoad, { once: true });
        }
    }
}

if (typeof document !== "undefined" && typeof module === "undefined") {
    initAsyncStylesheets(document);
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { activateStylesheet, initAsyncStylesheets };
}
