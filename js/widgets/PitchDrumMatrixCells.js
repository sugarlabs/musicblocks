/**
 * MusicBlocks
 *
 * @copyright 2016-21 Walter Bender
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

/*
   global

   platformColor, _, getNote, getDrumSynthName, Singer, normalizeNoteAccidentals, DEFAULTVOICE
*/
/*
    Globals location
    - js/utils/platformstyle.js
        platformColor
    - js/utils/utils.js
        _
    - js/utils/musicutils.js
        getNote, getDrumSynthName, normalizeNoteAccidentals
    - js/utils/musicutils-constants.js
        DEFAULTVOICE
    - js/turtle-singer.js
        Singer
*/

/* exported PitchDrumMatrixCells */

/**
 * @file PitchDrumMatrixCells.js
 * @description Pitch-Drum Matrix cells: clicking a cell to map a pitch to a drum (one drum for each
 * pitch), marking the pairs from an earlier run, and sounding a pair.
 *
 * The methods are moved as they were from the PitchDrumMatrix class, which copies them onto
 * PitchDrumMatrix.prototype (see PitchDrumMatrix.installModules), so `this` is still the widget.
 */
class PitchDrumMatrixCells {
    /**
     * Makes the matrix clickable, enabling user interaction.
     *
     * @public
     * @returns {void}
     */
    makeClickable() {
        const pdmTable = this._pdmTable;
        let table;
        let cellRow;
        let cell;
        // The grid is a single Tab stop; the arrow keys move between its cells.
        let tabStop = null;
        const moves = {
            ArrowUp: [-1, 0],
            ArrowDown: [1, 0],
            ArrowLeft: [0, -1],
            ArrowRight: [0, 1]
        };
        for (let i = 0; i < pdmTable.rows.length - 1; i++) {
            table = this._pdmCellTables[i];
            cellRow = table.rows[0];

            for (let j = 0; j < cellRow.cells.length; j++) {
                cell = cellRow.cells[j];

                cell.onclick = e => {
                    const currCell = e.target;
                    const rowcol = currCell.id.split(",");
                    if (currCell.style.backgroundColor === "black") {
                        currCell.style.backgroundColor = platformColor.selectorBackground;
                        this._setCellPitchDrum(rowcol[1], rowcol[0], false);
                    } else {
                        currCell.style.backgroundColor = "black";
                        this._setCellPitchDrum(rowcol[1], rowcol[0], true);
                    }
                };

                if (typeof cell.setAttribute === "function") {
                    cell.setAttribute("role", "button");
                    const name = this._cellAccessibleName(i, j);
                    if (name) {
                        cell.setAttribute("aria-label", name);
                    }
                    this._setCellPressed(cell, cell.style.backgroundColor === "black");
                }

                cell.tabIndex = tabStop ? -1 : 0;
                tabStop = tabStop || cell;
                cell.onfocus = e => {
                    tabStop.tabIndex = -1;
                    tabStop = e.currentTarget;
                    tabStop.tabIndex = 0;
                };
                cell.onkeydown = e => {
                    const move = moves[e.key];
                    if (!move && e.key !== "Enter" && e.key !== " ") {
                        return;
                    }
                    // Keep these keys from also reaching the workspace shortcuts.
                    e.preventDefault();
                    e.stopPropagation();
                    if (move) {
                        const nextTable = this._pdmCellTables[i + move[0]];
                        const nextCell = nextTable && nextTable.rows[0].cells[j + move[1]];
                        if (nextCell) {
                            nextCell.focus();
                        }
                    } else if (!e.repeat) {
                        e.currentTarget.click();
                    }
                };
            }
        }

        this.selectBlockMap();

        // Mark any cells found in the blockMap from previous
        // instances of the matrix.
        let obj;
        let row;
        let col;
        for (let i = 0; i < this._blockMap.length; i++) {
            obj = this._blockMap[i];
            if (obj[0] !== -1) {
                // Look for this note in the pitch and drum blocks.
                row = this._rowOf(obj[0], obj[2] || 0);
                col = -1;
                for (let j = 0; j < this._colBlocks.length; j++) {
                    if (this._colBlocks[j] === obj[1]) {
                        col = j;
                        break;
                    }
                }

                if (row === -1 || col === -1) {
                    continue;
                }

                // If we found a match, mark this cell and add this
                // note to the play list.
                table = this._pdmCellTables[row];
                cellRow = table.rows[0];

                cell = cellRow.cells[col];

                if (cell !== undefined) {
                    cell.style.backgroundColor = "black";
                    this._setCellPressed(cell, true);
                    this._setPairCell(row, col, cell, false);
                }
            }
        }
    }

    /**
     * Sets the pitch and drum combination for a specific cell in the matrix and plays the combination if specified.
     *
     * @private
     * @param {number} colIndex - The column index of the cell.
     * @param {number} rowIndex - The row index of the cell.
     * @param {number} playNote - A flag indicating whether to play the note or not.
     * @returns {void}
     */
    _setCellPitchDrum(colIndex, rowIndex, playNote) {
        // Sets corresponding pitch/drum when user clicks on any cell and
        // plays them.
        const coli = Number(colIndex);
        const rowi = Number(rowIndex);

        // Find the drum cell
        const drumTable = this._pdmDrumTable;
        let row = drumTable.rows[0];
        let table = this._pdmCellTables[rowi];
        row = table.rows[0];

        // For the moment, we can only have one drum per pitch, so
        // clear the row.
        let pitchBlock;
        let drumBlock;
        let cell;
        if (playNote) {
            for (let i = 0; i < row.cells.length; i++) {
                if (i === coli) {
                    continue;
                }

                cell = row.cells[i];
                if (cell.style.backgroundColor === "black") {
                    pitchBlock = this._rowBlocks[rowi];
                    drumBlock = this._colBlocks[i];
                    this.removeNode(pitchBlock, drumBlock, this._rowRepeat(rowi));
                    cell.style.backgroundColor = platformColor.selectorBackground;
                    this._setCellPressed(cell, false);
                }
            }
        }

        pitchBlock = this._rowBlocks[rowi];
        drumBlock = this._colBlocks[coli];

        if (playNote) {
            this.addNode(pitchBlock, drumBlock, this._rowRepeat(rowi));
        } else {
            this.removeNode(pitchBlock, drumBlock, this._rowRepeat(rowi));
        }

        table = this._pdmCellTables[rowi];
        row = table.rows[0];
        for (let i = 0; i < row.cells.length; i++) {
            cell = row.cells[i];
            const pressed = cell.style.backgroundColor === "black";
            this._setCellPressed(cell, pressed);
            if (pressed) {
                this._setPairCell(rowi, i, cell, playNote);
            }
        }
    }

    /**
     * Localized pitch and drum name for a matrix cell.
     *
     * @private
     * @param {number} rowIndex - The row index of the cell.
     * @param {number} colIndex - The column index of the cell.
     * @returns {string} The accessible name, or an empty string when labels are missing.
     */
    _cellAccessibleName(rowIndex, colIndex) {
        const pdmTable = this._pdmTable;
        const labelRow = pdmTable && pdmTable.rows && pdmTable.rows[rowIndex];
        const labelCell = labelRow && labelRow.cells && labelRow.cells[0];
        const pitch = labelCell && labelCell.dataset ? labelCell.dataset.noteArg : "";
        const octave = labelCell && labelCell.dataset ? labelCell.dataset.octave : "";

        let drum = "";
        const drumTable = this._pdmDrumTable;
        const drumRow = drumTable && drumTable.rows && drumTable.rows[0];
        const drumCell = drumRow && drumRow.cells && drumRow.cells[colIndex];
        if (drumCell && typeof drumCell.querySelector === "function") {
            const drumImg = drumCell.querySelector("img");
            drum = drumImg ? drumImg.title || drumImg.alt || "" : "";
        }
        if (!drum && this.drums && this.drums[colIndex]) {
            drum = this.drums[colIndex];
        }

        const parts = [];
        if (pitch) {
            parts.push(_(pitch) + (octave || ""));
        }
        if (drum) {
            parts.push(_(drum));
        }
        return parts.join(", ");
    }

    /**
     * Keeps a cell's toggle state in sync with its mapping.
     *
     * @private
     * @param {HTMLElement} cell - The HTML element representing the matrix cell.
     * @param {boolean} pressed - Whether the cell is selected.
     * @returns {void}
     */
    _setCellPressed(cell, pressed) {
        if (cell && typeof cell.setAttribute === "function") {
            cell.setAttribute("aria-pressed", pressed ? "true" : "false");
        }
    }

    /**
     * Sets the pair of pitch and drum for a specific cell in the matrix and plays the combination if specified.
     *
     * @private
     * @param {number} rowIndex - The row index of the cell.
     * @param {number} colIndex - The column index of the cell.
     * @param {HTMLElement} cell - The HTML element representing the matrix cell.
     * @param {boolean} playNote - A flag indicating whether to play the note or not.
     * @param {number|null} [run] - The playback run when called from playback, so a stopped
     *     run doesn't play its delayed drum. Omitted for clicks in the grid.
     * @returns {void}
     */
    _setPairCell(rowIndex, colIndex, cell, playNote, run = null) {
        const pdmTable = this._pdmTable;
        let row = pdmTable.rows[rowIndex];
        const noteArg = row.cells[0].dataset.noteArg;
        const octave = parseInt(row.cells[0].dataset.octave, 10);

        const drumTable = this._pdmDrumTable;
        row = drumTable.rows[0];
        const drumImg = row.cells[colIndex].querySelector("img");
        const drumName = getDrumSynthName(drumImg ? drumImg.title : "");

        const noteObj = getNote(
            noteArg,
            octave,
            0,
            this.activity.turtles.ithTurtle(0).singer.keySignature,
            false,
            null,
            this.activity.errorMsg
        );
        const note = noteObj[0] + noteObj[1];

        if (playNote) {
            const waitTime = Singer.defaultBPMFactor * 1000 * 0.25;
            this.activity.logo.synth.trigger(
                0,
                normalizeNoteAccidentals(note),
                0.125,
                DEFAULTVOICE,
                null,
                null
            );

            this.widgetWindow.timerManager.setTimeout(() => {
                if (run !== null && (!this._playing || run !== this._playRun)) {
                    return;
                }
                this.activity.logo.synth.trigger(0, "C2", 0.125, drumName, null, null);
            }, waitTime);
        }
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = PitchDrumMatrixCells;
}
