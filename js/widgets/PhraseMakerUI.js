// Copyright (c) 2026 Music Blocks contributors
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/**
 * @file PhraseMakerUI.js
 * @description UI and rendering logic for PhraseMaker widget.
 */

/* global MATRIXSOLFEHEIGHT, MATRIXSOLFEWIDTH, EIGHTHNOTEWIDTH */

const PhraseMakerUI = {
    /**
     * Styles the appearance of the PhraseMaker widget to fit within the screen dimensions.
     * @param {Object} pm - The PhraseMaker instance.
     */
    stylePhraseMaker(pm) {
        const screenWidth = window.innerWidth;
        const screenHeight = window.innerHeight;
        const floatingWindowsDiv = document.getElementById("floatingWindows");
        if (!floatingWindowsDiv) return;

        const targetFrame = pm && pm.widgetWindow && pm.widgetWindow._frame;
        const windowFrameElements = targetFrame
            ? [targetFrame]
            : floatingWindowsDiv.getElementsByClassName("windowFrame");

        const maxWidth = screenWidth * 0.8;
        const maxHeight = screenHeight * 0.8;

        for (let i = 0; i < windowFrameElements.length; i++) {
            const windowFrame = windowFrameElements[i];
            const totalWidth =
                windowFrame.offsetWidth ||
                parseFloat(window.getComputedStyle(windowFrame).width) ||
                0;
            const totalHeight =
                windowFrame.offsetHeight ||
                parseFloat(window.getComputedStyle(windowFrame).height) ||
                0;

            if (totalWidth > screenWidth || totalHeight > screenHeight) {
                const wfWinBody = windowFrame.getElementsByClassName("wfWinBody")[0];
                const wfbWidget = windowFrame.getElementsByClassName("wfbWidget")[0];

                windowFrame.style.height = Math.min(totalHeight, maxHeight) + "px";
                windowFrame.style.width = Math.min(totalWidth, maxWidth) + "px";

                if (wfbWidget) {
                    wfbWidget.style.overflowY = totalHeight > maxHeight ? "auto" : "hidden";
                    wfbWidget.style.overflowX = totalWidth > maxWidth ? "auto" : "hidden";
                    wfbWidget.classList.add("pm-widget-container");
                }
                if (wfWinBody) {
                    wfWinBody.classList.add("pm-win-body");
                    wfWinBody.style.overflowY = totalHeight > maxHeight ? "auto" : "hidden";
                    wfWinBody.style.overflowX = totalWidth > maxWidth ? "auto" : "hidden";
                }
            }
        }
    },

    /**
     * Resets the matrix UI by clearing highlighted backgrounds.
     * @param {Object} pm - The PhraseMaker instance.
     */
    resetMatrix(pm) {
        const resetRow = (targetRow, bgColor) => {
            if (!targetRow) return;
            for (let i = 0; i < targetRow.cells.length; i++) {
                const c = targetRow.cells[i];
                c.style.backgroundColor = bgColor;
                if (c.classList) {
                    c.classList.remove("pm-note-playing");
                }
            }
        };

        resetRow(pm._noteValueRow, pm.platformColor.rhythmcellcolor);
        if (pm._matrixHasTuplets) {
            resetRow(pm._tupletNoteValueRow, pm.platformColor.tupletBackground);
        }
    },

    /**
     * Updates the play button UI.
     * @param {Object} pm - The PhraseMaker instance.
     * @param {boolean} isPlaying - Whether playback is active.
     */
    updatePlayButton(pm, isPlaying) {
        if (!pm._playButton) return;

        if (isPlaying) {
            pm._playButton.replaceChildren(
                document.createTextNode("\u00a0\u00a0"),
                (() => {
                    const img = document.createElement("img");
                    img.src = "header-icons/stop-button.svg";
                    img.title = pm._("Stop");
                    img.alt = pm._("Stop");
                    img.height = pm.constructor.ICONSIZE;
                    img.width = pm.constructor.ICONSIZE;
                    img.style.verticalAlign = "middle";
                    return img;
                })(),
                document.createTextNode("\u00a0\u00a0")
            );
        } else {
            pm._playButton.replaceChildren(
                document.createTextNode("\u00a0\u00a0"),
                (() => {
                    const img = document.createElement("img");
                    img.src = "header-icons/play-button.svg";
                    img.title = pm._("Play");
                    img.alt = pm._("Play");
                    img.height = pm.constructor.ICONSIZE;
                    img.width = pm.constructor.ICONSIZE;
                    img.style.verticalAlign = "middle";
                    return img;
                })(),
                document.createTextNode("\u00a0\u00a0")
            );
        }
    },

    /**
     * Highlights a cell in the matrix during playback.
     * @param {Object} pm - The PhraseMaker instance.
     * @param {number} colIndex - Column index of the cell.
     * @param {number} rowIndex - Row index of the cell.
     */
    highlightCell(pm, colIndex, rowIndex) {
        if (!pm._rows[rowIndex]) return;

        const cell = pm._rows[rowIndex].cells[colIndex];
        if (cell) {
            cell.style.backgroundColor = pm.platformColor.selectorBackground;
        }
    },

    /**
     * Removes highlight from a cell in the matrix.
     * @param {Object} pm - The PhraseMaker instance.
     * @param {number} colIndex - Column index of the cell.
     * @param {number} rowIndex - Row index of the cell.
     */
    unhighlightCell(pm, colIndex, rowIndex) {
        if (!pm._rows[rowIndex]) return;

        const cell = pm._rows[rowIndex].cells[colIndex];
        if (cell && cell.style.backgroundColor === pm.platformColor.selectorBackground) {
            cell.style.backgroundColor = pm.platformColor.rhythmcellcolor;
        }
    },

    /**
     * Updates the visual state of a note cell.
     * @param {Object} pm - The PhraseMaker instance.
     * @param {HTMLElement} cell - The cell element to update.
     * @param {boolean} isActive - Whether the cell should be marked as active.
     */
    updateNoteCellVisual(pm, cell, isActive) {
        if (!cell) return;

        if (isActive) {
            cell.style.backgroundColor = pm.platformColor.selectorBackground;
            cell.textContent = "\u00a0\u2713"; // checkmark
            cell.className = "active";
        } else {
            cell.style.backgroundColor = pm.platformColor.rhythmcellcolor;
            cell.textContent = "";
            cell.className = "";
        }
    },

    /**
     * Calculates the width of a note cell based on its note value.
     * @param {Object} pm - The PhraseMaker instance.
     * @param {number} noteValue - The value of the note.
     * @returns {number} The calculated width of the note cell.
     */
    calculateNoteWidth(pm, noteValue) {
        return Math.max(Math.floor(EIGHTHNOTEWIDTH * (8 / noteValue) * pm._cellScale), 15);
    }
};

// Export for global use
window.PhraseMakerUI = PhraseMakerUI;

// Export for RequireJS/AMD
if (typeof define === "function" && define.amd) {
    define([], function () {
        return PhraseMakerUI;
    });
}

// Export for Node.js/CommonJS (for testing)
if (typeof module !== "undefined" && module.exports) {
    module.exports = PhraseMakerUI;
}
