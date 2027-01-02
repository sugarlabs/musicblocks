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

/*
   global

   noteToFrequency, convertFromSolfegeWithOctave
*/
/*
   Global locations
    - js/utils/musicutils.js
        noteToFrequency, convertFromSolfegeWithOctave
*/

/* exported MusicKeyboardLayout */

/**
 * @file MusicKeyboardLayout.js
 * @description Layout for the Music Keyboard widget: creating the keyboard and note table
 * containers, and building the sorted list of keys from the notes.
 */

const MusicKeyboardLayout = {
    /**
     * Adds the layout methods to a MusicKeyboard instance.
     *
     * Call it with the instance as `this`:
     * `MusicKeyboardLayout.install.call(keyboard, deps)`. The methods keep the same
     * `this` binding they had inside the MusicKeyboard constructor.
     *
     * @param {Object} deps - Values from the MusicKeyboard constructor's scope.
     * @param {Function} deps.fillChromaticGaps - Pads a note list out to a chromatic layout.
     * @returns {void}
     */
    install(deps) {
        const { fillChromaticGaps } = deps;

        /**
         * Creates the keyboard/table container divs, wires their scroll-propagation
         * guards, appends them to the widget body, and renders the initial keyboard
         * and note table.
         */
        this._createKeyboardContainers = function () {
            const widgetWindow = this.widgetWindow;

            // Append keyboard and div on widget windows
            /**
             * Keyboard div for displaying musical notes.
             * @type {HTMLDivElement}
             */
            this.keyboardDiv = document.createElement("div");
            const attr = document.createAttribute("id");
            attr.value = "mkbKeyboardDiv";
            this.keyboardDiv.setAttributeNode(attr);
            /**
             * Table div for the MusicKeyboard.
             * @type {HTMLDivElement}
             */
            this.keyTable = document.createElement("div");

            this._stopPropagationHandler = e => {
                e.stopPropagation();
            };
            this.keyboardDiv.addEventListener("wheel", this._stopPropagationHandler);
            this.keyboardDiv.addEventListener("DOMMouseScroll", this._stopPropagationHandler);
            this.keyTable.addEventListener("wheel", this._stopPropagationHandler);
            this.keyTable.addEventListener("DOMMouseScroll", this._stopPropagationHandler);

            // Focus this window explicitly so physical-key input follows the keyboard being played.
            this.keyboardDiv.addEventListener("pointerdown", () => {
                this.widgetWindow.takeFocus();
            });

            /**
             * Appends keyboard and table divs to the widget window body.
             */
            widgetWindow.getWidgetBody().append(this.keyboardDiv);
            widgetWindow.getWidgetBody().append(this.keyTable);
            widgetWindow.getWidgetBody().style.height = "550px";
            widgetWindow.getWidgetBody().style.width = "1000px";

            this._createKeyboard();

            this._createTable();
        };

        /**
         * Generates a sorted and filtered layout of keys based on note information.
         *
         * @returns {Object[]} An array of objects representing the layout of keys:
         * [
         *   {
         *     noteName: string,
         *     noteOctave: number,
         *     blockNumber: number,
         *     voice: string
         *   },
         *   ...
         * ]
         */
        this._keysLayout = function () {
            this.layout = [];
            const sortableList = [];
            for (let i = 0; i < this.noteNames.length; i++) {
                if (this.noteNames[i] === "drum") {
                    sortableList.push({
                        frequency: 1000000 + sortableList.length, // for sorting purposes
                        noteName: this.noteNames[i],
                        noteOctave: this.octaves[i],
                        blockNumber: this._rowBlocks[i],
                        voice: this.instruments[i]
                    });
                } else if (this.noteNames[i] === "hertz") {
                    sortableList.push({
                        frequency: this.octaves[i],
                        noteName: this.noteNames[i],
                        noteOctave: this.octaves[i],
                        blockNumber: this._rowBlocks[i],
                        voice: this.instruments[i]
                    });
                } else {
                    const [alphaName, adjOctave] = convertFromSolfegeWithOctave(
                        this.noteNames[i],
                        this.octaves[i]
                    );
                    sortableList.push({
                        frequency: noteToFrequency(
                            alphaName + adjOctave,
                            (this.turtle || this.activity.turtles.ithTurtle(0)).singer.keySignature
                        ),
                        noteName: this.noteNames[i],
                        noteOctave: this.octaves[i],
                        blockNumber: this._rowBlocks[i],
                        voice: this.instruments[i]
                    });
                }
            }

            let sortedList = sortableList.sort(function (a, b) {
                if (a.frequency === b.frequency) {
                    return a.blockNumber - b.blockNumber;
                }
                return a.frequency - b.frequency;
            });

            // Use Set for O(1) lookup instead of Array.includes() O(n)
            const unique = new Set();
            this.remove = [];

            sortedList = sortedList.filter(item => {
                const key = item.noteName + item.noteOctave;
                if (!unique.has(key)) {
                    unique.add(key);
                    return true;
                } else if (item.noteName === "drum") {
                    unique.add(key);
                    return true;
                }

                if (
                    item.blockNumber !== undefined &&
                    item.blockNumber !== null &&
                    this.activity &&
                    this.activity.blocks &&
                    this.activity.blocks.blockList &&
                    this.activity.blocks.blockList[item.blockNumber]
                ) {
                    this.remove.push(item.blockNumber);
                }
                return false;
            });

            for (const blockNumber of this.remove) {
                this._setWidgetTimeout(() => {
                    this._removePitchBlock(blockNumber);
                }, 200);
            }

            const sortedHertzList = sortedList.filter(note => note.noteName === "hertz");
            const sortedNotesList = sortedList.filter(note => note.noteName !== "hertz");
            sortedList = sortedNotesList.concat(sortedHertzList);
            let newList = fillChromaticGaps(sortedNotesList);
            newList = newList.concat(sortedHertzList);

            const originalNotesMap = {};
            for (const note of sortedList) {
                const [alphaName, adjOctave] = convertFromSolfegeWithOctave(
                    note.noteName,
                    note.noteOctave
                );
                originalNotesMap[alphaName + adjOctave] = note;
            }

            for (let i = 0; i < newList.length; i++) {
                const key = newList[i].noteName + newList[i].noteOctave;
                if (originalNotesMap[key]) {
                    newList[i].blockNumber = originalNotesMap[key].blockNumber;
                    this.layout.push({
                        noteName: originalNotesMap[key].noteName,
                        noteOctave: originalNotesMap[key].noteOctave,
                        blockNumber: originalNotesMap[key].blockNumber,
                        voice: originalNotesMap[key].voice
                    });
                } else {
                    this.layout.push({
                        noteName: newList[i].noteName,
                        noteOctave: newList[i].noteOctave,
                        blockNumber: newList[i].blockNumber,
                        voice: newList[i].voice
                    });
                }
            }

            return newList;
        };
    }
};

if (typeof module !== "undefined" && module.exports) {
    module.exports = MusicKeyboardLayout;
}
