// Copyright (c) 2016-20 Walter Bender
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

// This widget makes displays the status of selected parameters and
// notes as they are being played.

/*
   global

   _, _THIS_IS_MUSIC_BLOCKS_, MATRIXBUTTONHEIGHT, MATRIXSOLFEHEIGHT, toFixed2,
   mixedNumber, rationalToFraction, frequencyToPitch, HarmonyUtils, announceToScreenReader
 */

/* exported StatusMatrix */
class StatusMatrix {
    static BUTTONDIVWIDTH = 128;
    static BUTTONSIZE = 53;
    static ICONSIZE = 32;
    static OUTERWINDOWWIDTH = 620;
    static INNERWINDOWWIDTH = this.OUTERWINDOWWIDTH - this.BUTTONSIZE * 1.5;
    static FONTSCALEFACTOR = 75;
    // Milliseconds a note is listed in the Harmony row before it starts and
    // after it stops sounding, so the row does not flicker between notes.
    static HARMONY_GRACE = 100;
    // Note groups kept per mouse to find parallel motion between the mice.
    static VOICE_MOMENTS = 8;

    /**
     * Initializes the status matrix. First removes the
     * previous matrix and them make another one in DOM (document
     * object model)
     */
    init(activity) {
        this.activity = activity;
        this.isOpen = true;
        this.isMaximized = false;
        this._watches = this._watches || [];
        this._cellScale = window.innerWidth / 1200;
        let iconSize = StatusMatrix.ICONSIZE * this._cellScale;
        this._clearHarmonyTimer();
        this._harmonyCell = null;
        this._voices = new Map();
        this._parallels = [];

        this.widgetWindow = window.widgetWindows.windowFor(this, "status", "status");
        this.widgetWindow.clear();
        this.widgetWindow.show();
        announceToScreenReader(_("Status opened"));
        this._createWatchPanel();
        // For the button callbacks
        let cell;

        // The status table
        this._statusTable = document.createElement("table");
        const widgetBody = this.widgetWindow.getWidgetBody();
        widgetBody.append(this._watchPanel, this._statusTable);
        this.widgetWindow.onclose = () => {
            this.isOpen = false;
            this._clearHarmonyTimer();
            announceToScreenReader(_("Status closed"));
            this.widgetWindow.destroy();
        };

        // Each row in the status table contains a field label in the
        // first column and a table of values (one per mouse) in the
        // remaining columns.
        // The first row contains the mice icons.
        const header = this._statusTable.createTHead();
        const row = header.insertRow();

        iconSize = Math.floor(this._cellScale * 24);

        cell = row.insertCell();
        cell.style.backgroundColor = "#FFFFFF";
        cell.className = "headcol";
        cell.style.height = Math.floor(MATRIXBUTTONHEIGHT * this._cellScale) + "px";
        // cell.style.width = StatusMatrix.BUTTONSIZE * this._cellScale*2 + "px";
        cell.style.width = "212.5px";

        cell.textContent = "\u00A0";
        // One column per mouse/turtle
        const turtleList = this.activity?.turtles?.turtleList || [];
        for (const turtle of turtleList) {
            if (turtle.inTrash) {
                continue;
            }

            cell = row.insertCell();
            cell.style.backgroundColor = "#FFFFFF";

            if (_THIS_IS_MUSIC_BLOCKS_) {
                cell.textContent = "\u00A0\u00A0";
                const img = document.createElement("img");
                img.src = "images/mouse.svg";
                img.title = turtle.name;
                img.alt = turtle.name;
                img.setAttribute("height", iconSize);
                img.setAttribute("width", iconSize);
                cell.appendChild(img);
                cell.appendChild(document.createTextNode("\u00A0\u00A0"));
            } else {
                cell.textContent = "\u00A0\u00A0";
                const img = document.createElement("img");
                img.src = "header-icons/turtle-button.svg";
                img.title = turtle.name;
                img.alt = turtle.name;
                img.setAttribute("height", iconSize);
                img.setAttribute("width", iconSize);
                cell.appendChild(img);
                cell.appendChild(document.createTextNode("\u00A0\u00A0"));
            }
            cell.style.width = "212.5px";
            // cell.style.width = StatusMatrix.BUTTONSIZE * this._cellScale*2 + "px";
            cell.style.height = Math.floor(MATRIXSOLFEHEIGHT * this._cellScale) + "px";
            cell.className = "headcol";
        }

        this.widgetWindow.onmaximize = () => {
            this.isMaximized = !this.isMaximized;
            const headerFontSize =
                Math.floor(this._cellScale * StatusMatrix.FONTSCALEFACTOR) * 0.9 + "%";
            const headerCells = this._statusTable.querySelectorAll("thead .headcol");
            headerCells.forEach(headerCell => {
                if (this.isMaximized) {
                    headerCell.style.width = "100vw";
                    headerCell.style.paddingLeft = "30px";
                    headerCell.style.fontSize = headerFontSize;
                } else {
                    headerCell.style.width = "212.5px";
                    headerCell.style.paddingLeft = "";
                    headerCell.style.fontSize = "";
                }
            });
        };

        const body = this._statusTable.createTBody();

        // One row per field, one column per mouse (plus the labels)
        let label;
        const statusFields = this.activity?.logo?.statusFields || [];
        const blockList = this.activity?.blocks?.blockList || {};
        for (const statusField of statusFields) {
            const row = body.insertRow();

            cell = row.insertCell(); // i + 1);
            cell.style.fontSize =
                Math.floor(this._cellScale * StatusMatrix.FONTSCALEFACTOR) * 0.9 + "%";

            const block = blockList[statusField[0]];

            switch (statusField[1]) {
                case "plus":
                case "minus":
                case "neg":
                case "divide":
                case "power":
                case "multiply":
                case "sqrt":
                case "int":
                case "mod":
                    label = "";
                    break;
                case "namedbox":
                    label = block?.privateData || "";
                    break;
                case "heap":
                    label = _("heap");
                    break;
                case "bpm":
                case "bpmfactor":
                    if (localStorage.languagePreference === "ja") {
                        label = _("beats per minute2");
                    } else {
                        label = block?.protoblock?.staticLabels?.[0] || "";
                    }
                    break;
                case "outputtools":
                    // Do not add || "" here; label must stay undefined/null if unset
                    // so the staticLabels fallback below remains reachable.
                    label = block?.privateData;
                    if (typeof label === "object" && label !== null && label.value) {
                        label = label.value;
                    }
                    if (label === null || label === undefined) {
                        label = block?.protoblock?.staticLabels?.[0] || "";
                    }
                    label = _(label);
                    break;
                default: {
                    label = block?.protoblock?.staticLabels?.[0] || "";
                    break;
                }
            }

            const str =
                typeof label === "string" && label.length > 0
                    ? label.charAt(0).toUpperCase() + label.slice(1)
                    : "";

            const selectorBg = "var(--color-selector-bg)";
            const selectorText = "var(--color-selector-text)";
            cell.textContent = "\u00A0";
            const b = document.createElement("b");
            b.textContent = str;
            cell.appendChild(b);
            cell.style.height = Math.floor(MATRIXBUTTONHEIGHT * this._cellScale) + "px";
            cell.style.backgroundColor = selectorBg;
            cell.style.color = selectorText;
            cell.style.paddingLeft = "10px";
            for (const turtle of turtleList) {
                if (turtle.inTrash) {
                    continue;
                }
                cell = row.insertCell();
                cell.style.backgroundColor = selectorBg;
                cell.style.color = selectorText;
                cell.style.fontSize =
                    Math.floor(this._cellScale * StatusMatrix.FONTSCALEFACTOR) * 0.9 + "%";
                cell.textContent = "";
                cell.style.height = Math.floor(MATRIXSOLFEHEIGHT * this._cellScale) + "px";
                cell.style.textAlign = "center";
            }
        }

        if (_THIS_IS_MUSIC_BLOCKS_) {
            const selectorBg = "var(--color-selector-bg)";
            const selectorText = "var(--color-selector-text)";
            const row = body.insertRow();
            cell = row.insertCell();
            cell.style.fontSize =
                Math.floor(this._cellScale * StatusMatrix.FONTSCALEFACTOR) * 0.9 + "%";
            const str = _("note");
            const label = str.charAt(0).toUpperCase() + str.slice(1);
            cell.textContent = "\u00A0";
            const b = document.createElement("b");
            b.textContent = label;
            cell.appendChild(b);
            cell.style.height = Math.floor(MATRIXBUTTONHEIGHT * this._cellScale) + "px";
            cell.style.backgroundColor = selectorBg;
            cell.style.color = selectorText;
            cell.style.paddingLeft = "10px";
            for (const turtle of turtleList) {
                if (turtle.inTrash) {
                    continue;
                }
                cell = row.insertCell();
                cell.style.backgroundColor = selectorBg;
                cell.style.color = selectorText;
                cell.style.fontSize =
                    Math.floor(this._cellScale * StatusMatrix.FONTSCALEFACTOR) * 0.9 + "%";
                cell.textContent = "";
                cell.style.height = Math.floor(MATRIXSOLFEHEIGHT * this._cellScale) + "px";
                cell.style.textAlign = "center";
            }

            // The chord and intervals sounding across all the mice, in one wide cell.
            const harmonyRow = body.insertRow();
            cell = harmonyRow.insertCell();
            cell.style.fontSize =
                Math.floor(this._cellScale * StatusMatrix.FONTSCALEFACTOR) * 0.9 + "%";
            const harmonyStr = _("harmony");
            cell.textContent = "\u00A0";
            const harmonyLabel = document.createElement("b");
            harmonyLabel.textContent = harmonyStr.charAt(0).toUpperCase() + harmonyStr.slice(1);
            cell.appendChild(harmonyLabel);
            cell.style.height = Math.floor(MATRIXBUTTONHEIGHT * this._cellScale) + "px";
            cell.style.backgroundColor = selectorBg;
            cell.style.color = selectorText;
            cell.style.paddingLeft = "10px";

            this._harmonyCell = harmonyRow.insertCell();
            this._harmonyCell.colSpan = Math.max(
                1,
                turtleList.filter(turtle => !turtle.inTrash).length
            );
            this._harmonyCell.style.backgroundColor = selectorBg;
            this._harmonyCell.style.color = selectorText;
            this._harmonyCell.style.fontSize =
                Math.floor(this._cellScale * StatusMatrix.FONTSCALEFACTOR) * 0.9 + "%";
            this._harmonyCell.style.textAlign = "center";
            this._shownHarmony = null;
        }
        this.widgetWindow.sendToCenter();
    }

    _createWatchPanel() {
        this._watchPanel = document.createElement("section");
        this._watchPanel.className = "status-watch-panel";

        const heading = document.createElement("h3");
        heading.textContent = _("Variable watch");

        this._watchSelect = document.createElement("select");
        this._watchSelect.setAttribute("aria-label", _("Select a box or heap to watch"));

        this._watchAddButton = document.createElement("button");
        this._watchAddButton.type = "button";
        this._watchAddButton.textContent = _("Add");
        this._watchAddButton.addEventListener("click", () => this._addSelectedWatch());

        const controls = document.createElement("div");
        controls.className = "status-watch-controls";
        controls.append(this._watchSelect, this._watchAddButton);

        this._watchList = document.createElement("div");
        this._watchList.className = "status-watch-list";

        this._watchPanel.append(heading, controls, this._watchList);
        this._watchOptions = new Map();
        this._watchOptionsSignature = null;
        this._knownBoxNames = this._collectBoxNames();
        this._refreshWatchOptions();
        this._renderWatchList();
        this._renderWatchValues();
    }

    _watchLabel(watch) {
        if (watch.type === "box") {
            return _("Box") + ": " + watch.name;
        }

        const turtle = this.activity?.turtles?.turtleList?.[Number(watch.turtleId)];
        return (
            _("Heap") + ": " + (turtle?.name || _("Turtle") + " " + (Number(watch.turtleId) + 1))
        );
    }

    _collectBoxNames() {
        const names = new Set(Object.keys(this.activity?.logo?.boxes || {}));
        const blockList = this.activity?.blocks?.blockList || {};

        for (const block of Object.values(blockList)) {
            if (
                (block?.name === "namedbox" || block?.name === "storein2") &&
                typeof block.privateData === "string"
            ) {
                names.add(block.privateData);
            } else if (block?.name === "storein") {
                const nameBlock = blockList[block.connections?.[1]];
                if (nameBlock?.name === "text" && typeof nameBlock.value === "string") {
                    names.add(nameBlock.value);
                }
            } else if (block?.name === "box1" || block?.name === "storebox1") {
                names.add("box1");
            } else if (block?.name === "box2" || block?.name === "storebox2") {
                names.add("box2");
            }
        }

        return names;
    }

    _refreshWatchOptions() {
        if (!this._watchSelect) {
            return;
        }

        const logo = this.activity?.logo;
        for (const name of Object.keys(logo?.boxes || {})) {
            this._knownBoxNames.add(name);
        }

        const options = Array.from(this._knownBoxNames)
            .sort((a, b) => a.localeCompare(b))
            .map(name => ({
                value: JSON.stringify(["box", name]),
                label: this._watchLabel({ type: "box", name }),
                watch: { type: "box", name }
            }));

        const turtles = this.activity?.turtles?.turtleList || [];
        for (let index = 0; index < turtles.length; index++) {
            if (turtles[index]?.inTrash) {
                continue;
            }

            const watch = { type: "heap", turtleId: String(index) };
            options.push({
                value: JSON.stringify(["heap", watch.turtleId]),
                label: this._watchLabel(watch),
                watch
            });
        }

        const signature = JSON.stringify(options.map(({ value, label }) => [value, label]));
        if (signature === this._watchOptionsSignature) {
            return;
        }

        const selectedValue = this._watchSelect.value;
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = _("Select a box or heap");
        this._watchSelect.replaceChildren(placeholder);
        this._watchOptions.clear();

        for (const optionData of options) {
            const option = document.createElement("option");
            option.value = optionData.value;
            option.textContent = optionData.label;
            this._watchSelect.append(option);
            this._watchOptions.set(optionData.value, optionData.watch);
        }

        this._watchSelect.value = this._watchOptions.has(selectedValue) ? selectedValue : "";
        this._watchOptionsSignature = signature;
        this._watchAddButton.disabled = this._watchOptions.size === 0;
    }

    _addSelectedWatch() {
        this._refreshWatchOptions();
        const value = this._watchSelect.value;
        const watch = this._watchOptions.get(value);
        if (!watch || this._watches.some(item => item.value === value)) {
            return;
        }

        this._watches.push({ ...watch, value });
        this._watchSelect.value = "";
        this._renderWatchList();
        this._renderWatchValues();
    }

    _removeWatch(value) {
        this._watches = this._watches.filter(watch => watch.value !== value);
        this._renderWatchList();
        this._renderWatchValues();
    }

    _renderWatchList() {
        if (!this._watchList) {
            return;
        }

        this._watchList.replaceChildren();
        if (this._watches.length === 0) {
            const emptyMessage = document.createElement("p");
            emptyMessage.textContent = _("No variables are being watched.");
            this._watchList.append(emptyMessage);
            return;
        }

        for (const watch of this._watches) {
            const row = document.createElement("div");
            row.className = "status-watch-row";

            const label = document.createElement("span");
            label.textContent = this._watchLabel(watch);

            watch.valueElement = document.createElement("output");
            watch.valueElement.className = "status-watch-value";

            const removeButton = document.createElement("button");
            removeButton.type = "button";
            removeButton.textContent = _("Remove");
            removeButton.setAttribute("aria-label", _("Remove") + " " + this._watchLabel(watch));
            removeButton.addEventListener("click", () => this._removeWatch(watch.value));

            row.append(label, watch.valueElement, removeButton);
            this._watchList.append(row);
        }
    }

    _formatWatchValue(value) {
        if (value === undefined) {
            return _("undefined");
        }
        if (typeof value === "string" || value === null || typeof value !== "object") {
            return String(value);
        }

        try {
            return JSON.stringify(value);
        } catch (error) {
            if (error instanceof TypeError) {
                return String(value);
            }
            throw error;
        }
    }

    _renderWatchValues() {
        const logo = this.activity?.logo;
        const boxes = logo?.boxes || {};
        const heaps = logo?.turtleHeaps || {};

        for (const watch of this._watches) {
            let value;
            if (watch.type === "box") {
                value = Object.prototype.hasOwnProperty.call(boxes, watch.name)
                    ? boxes[watch.name]
                    : undefined;
            } else {
                value = heaps[watch.turtleId] || [];
            }

            if (watch.valueElement) {
                watch.valueElement.textContent = this._formatWatchValue(value);
            }
        }
    }

    /**
     * @public
     * @returns {void}
     */
    updateAll() {
        if (!this.isOpen || !this._statusTable) {
            return;
        }

        // The interpreter calls this after every executed block; coalesce
        // those requests into at most one DOM render per animation frame.
        if (this._updateQueued) {
            return;
        }
        this._updateQueued = true;

        const render = () => {
            this._updateQueued = false;
            this._renderAll();
        };

        if (typeof requestAnimationFrame === "function") {
            requestAnimationFrame(render);
        } else {
            // 100 ms is still shorter than a typical 1/16th note, so no
            // audible-note state change is skipped in rAF-less environments.
            setTimeout(render, 100);
        }
    }

    _renderAll() {
        // The widget may have closed between scheduling and the frame firing.
        if (!this.isOpen || !this._statusTable) {
            return;
        }

        // Update status of all of the voices in the matrix.
        if (this.activity?.logo) {
            this.activity.logo.updatingStatusMatrix = true;
        }

        let activeTurtles = 0;
        let cell;
        const turtleList = this.activity?.turtles?.turtleList || [];
        const blockList = this.activity?.blocks?.blockList || {};
        const statusFields = this.activity?.logo?.statusFields || [];

        for (let t = 0; t < turtleList.length; t++) {
            const turtle = turtleList[t];
            const tur = this.activity?.turtles?.ithTurtle
                ? this.activity.turtles.ithTurtle(t)
                : turtle;
            if (turtle?.inTrash) {
                continue;
            }

            let saveStatus;
            let blk, cblk;
            let name;
            let value;
            let notes;
            let noteValue;
            let freq;
            let i = 0;
            for (const statusField of statusFields) {
                const block = blockList[statusField[0]];
                if (!block) {
                    cell = this._statusTable.rows?.[i + 1]?.cells?.[activeTurtles + 1];
                    if (cell !== null && cell !== undefined) {
                        cell.textContent = "";
                    }
                    i++;
                    continue;
                }

                saveStatus = this.activity?.logo?.inStatusMatrix;
                if (this.activity?.logo) {
                    this.activity.logo.inStatusMatrix = false;
                    if (typeof this.activity.logo.parseArg === "function") {
                        this.activity.logo.parseArg(this.activity.logo, t, statusField[0]);
                    }
                }

                switch (block.name) {
                    case "x":
                    case "y":
                    case "heading":
                        value = typeof block.value === "number" ? block.value.toFixed(0) : "";
                        break;
                    case "mynotevalue":
                        value = mixedNumber(block.value);
                        break;
                    case "elapsednotes2":
                        blk = statusField[0];
                        cblk = block.connections?.[1];
                        noteValue =
                            cblk !== undefined &&
                            cblk !== null &&
                            typeof this.activity?.logo?.parseArg === "function"
                                ? this.activity.logo.parseArg(
                                      this.activity.logo,
                                      t,
                                      cblk,
                                      blk,
                                      null
                                  )
                                : 0;
                        value = mixedNumber(block.value) + " × " + mixedNumber(noteValue);
                        break;
                    case "elapsednotes":
                        value = mixedNumber(block.value);
                        break;
                    case "namedbox":
                        name = block.privateData;
                        if (
                            name &&
                            this.activity?.logo?.boxes &&
                            Object.prototype.hasOwnProperty.call(this.activity.logo.boxes, name)
                        ) {
                            value = this.activity.logo.boxes[name];
                        } else {
                            value = "";
                        }
                        break;
                    case "beatvalue":
                        value = tur?.singer ? mixedNumber(tur.singer.currentBeat) : "";
                        break;
                    case "measurevalue":
                        value = tur?.singer?.currentMeasure ?? "";
                        break;
                    case "pitchinhertz":
                        value = "";
                        if (tur?.singer?.noteStatus) {
                            notes = tur.singer.noteStatus[0];
                            if (Array.isArray(notes)) {
                                for (let j = 0; j < notes.length; j++) {
                                    if (j > 0) {
                                        value += " ";
                                    }
                                    freq =
                                        typeof this.activity?.logo?.synth?.getFrequency ===
                                        "function"
                                            ? this.activity.logo.synth.getFrequency(
                                                  notes[j],
                                                  this.activity.logo.synth.changeInTemperament
                                              )
                                            : null;
                                    if (typeof freq === "number") {
                                        value += freq.toFixed(2);
                                    }
                                }
                            }
                        } else {
                            value = "";
                        }
                        break;
                    case "heap":
                        value = block.value;
                        break;
                    default:
                        value = block.value;
                        break;
                }

                if (this.activity?.logo) {
                    this.activity.logo.inStatusMatrix = saveStatus;
                }

                cell = this._statusTable.rows?.[i + 1]?.cells?.[activeTurtles + 1];
                if (cell !== null && cell !== undefined) {
                    cell.textContent =
                        value === "__INVALID_INPUT__" || value === undefined || value === null
                            ? ""
                            : value;
                }
                i++;
            }

            let obj;
            let note;
            if (_THIS_IS_MUSIC_BLOCKS_) {
                note = "";
                value = "";
                if (tur?.singer?.noteStatus) {
                    notes = tur.singer.noteStatus[0];
                    if (Array.isArray(notes)) {
                        const displayedNotes = [];
                        const seenNotes = new Set();
                        for (let j = 0; j < notes.length; j++) {
                            const noteKey =
                                typeof notes[j] === "number"
                                    ? "number:" + notes[j]
                                    : "note:" + notes[j];
                            if (seenNotes.has(noteKey)) {
                                continue;
                            }

                            seenNotes.add(noteKey);
                            displayedNotes.push(notes[j]);
                        }

                        for (let j = 0; j < displayedNotes.length; j++) {
                            if (typeof displayedNotes[j] === "number") {
                                note += toFixed2(displayedNotes[j]);
                                note += "Hz ";
                            } else {
                                note += displayedNotes[j];
                                note += " ";
                            }
                        }
                    }

                    value = tur.singer.noteStatus[1];
                    if (value !== undefined && value !== null) {
                        obj = rationalToFraction(value);
                        if (obj && obj.length >= 2) {
                            // noteStatus[1] stores noteBeatValue (1 / duration, e.g. 4 for quarter note,
                            // 2 for half note, 8/3 for dotted quarter). rationalToFraction(noteBeatValue)
                            // returns [numerator, denominator], so the duration fraction (1 / beatValue)
                            // is denominator / numerator (obj[1] / obj[0]).
                            note += obj[1] + "/" + obj[0];
                        }
                    }
                }

                cell = this._statusTable.rows?.[i + 1]?.cells?.[activeTurtles + 1];
                if (cell !== null && cell !== undefined) {
                    cell.textContent = note.replace(/#/g, "♯").replace(/b/g, "♭");
                }
            }

            activeTurtles += 1;
        }

        if (_THIS_IS_MUSIC_BLOCKS_) {
            this._renderHarmony();
        }

        if (this.activity?.logo) {
            this.activity.logo.updatingStatusMatrix = false;
        }

        this._refreshWatchOptions();
        this._renderWatchValues();
    }

    /**
     * @private
     * @returns {void}
     */
    _clearHarmonyTimer() {
        if (this._harmonyTimer) {
            clearTimeout(this._harmonyTimer);
            this._harmonyTimer = null;
        }
    }

    /**
     * Collects the pitches the mice are sounding now.
     * @private
     * @returns {{notes: Array<string|number>, starts: Map<number, number>, nextChange: number}}
     *     The note names (e.g. "E4") or frequencies, the start in turtle time of
     *     the notes each mouse is sounding (by column number), and the time (ms)
     *     at which that set next changes.
     */
    _soundingNotes() {
        const notes = [];
        const starts = new Map();
        let nextChange = Infinity;
        if (this.activity?.logo?.stopTurtle) {
            return { notes, starts, nextChange };
        }

        const now = Date.now();
        const grace = StatusMatrix.HARMONY_GRACE;
        const turtleList = this.activity?.turtles?.turtleList || [];
        let column = 0;
        for (let t = 0; t < turtleList.length; t++) {
            if (turtleList[t]?.inTrash) {
                continue;
            }
            // Mice are numbered as in the columns of the table.
            column += 1;
            const tur = this.activity.turtles.ithTurtle
                ? this.activity.turtles.ithTurtle(t)
                : turtleList[t];
            const singer = tur?.singer;
            if (!singer?.pitchStatus) {
                continue;
            }

            for (const sound of singer.pitchStatus) {
                // A rest or a drum-only note moves previousTurtleTime past the
                // start of the last pitched notes, so they are no longer sounding.
                if (sound.start !== singer.previousTurtleTime) {
                    continue;
                }
                if (now < sound.startsAt - grace) {
                    nextChange = Math.min(nextChange, sound.startsAt - grace);
                } else if (now <= sound.endsAt + grace) {
                    notes.push(...sound.notes);
                    starts.set(column, sound.start);
                    nextChange = Math.min(nextChange, sound.endsAt + grace);
                }
            }
        }
        return { notes, starts, nextChange };
    }

    /**
     * Label and frequency of a sounding note, as shown in the Harmony row.
     * @private
     * @param {string|number} note - A note name (e.g. "E4") or a frequency.
     * @returns {{label: string, frequency: number}}
     */
    _voiceNote(note) {
        const synth = this.activity.logo.synth;
        return {
            label: typeof note === "number" ? toFixed2(note) + "Hz" : note,
            frequency: synth.getFrequency(note, synth.changeInTemperament)
        };
    }

    /**
     * Records each mouse's latest note group and finds the parallel fifths,
     * octaves and unisons between the mice. Note groups are matched by their
     * start in turtle time, because the interpreter moves the mice on one block
     * at a time, so two mice that change notes together are seen one by one.
     * @private
     * @returns {void}
     */
    _trackVoices() {
        const turtleList = this.activity?.turtles?.turtleList || [];
        const latest = [];
        let column = 0;
        let restarted = false;
        for (let t = 0; t < turtleList.length; t++) {
            if (turtleList[t]?.inTrash) {
                continue;
            }
            // Mice are numbered as in the columns of the table.
            column += 1;
            const tur = this.activity.turtles.ithTurtle
                ? this.activity.turtles.ithTurtle(t)
                : turtleList[t];
            const singer = tur?.singer;
            if (!singer) {
                continue;
            }

            // A rest or a drum-only note starts a group with no pitches.
            const start = singer.previousTurtleTime;
            const sounds = (singer.pitchStatus || []).filter(sound => sound.start === start);
            const notes = sounds.flatMap(sound => sound.notes);
            // When the group stops sounding, in turtle time (staccato included).
            const end =
                start + Math.max(0, ...sounds.map(sound => (sound.endsAt - sound.startsAt) / 1000));
            const moments = this._voices.get(t)?.moments || [];
            if (moments.length > 0 && start < moments[moments.length - 1].start) {
                restarted = true;
            }
            // busyUntil: when the mouse's latest note or rest ends, so whether
            // it has reached a later time yet.
            latest.push({
                t,
                column,
                start,
                end,
                notes,
                busyUntil: singer.turtleTime,
                running: tur.running === true
            });
        }

        // Turtle time starts again from 0 when the project is played again.
        if (restarted) {
            this._voices.clear();
        }
        // Forget mice that are gone or in the trash, so they do not hold up
        // hidden fifths or keep an old column number.
        for (const t of [...this._voices.keys()]) {
            if (!latest.some(entry => entry.t === t)) {
                this._voices.delete(t);
            }
        }

        const synth = this.activity?.logo?.synth;
        const canMeasure = Boolean(synth) && typeof synth.getFrequency === "function";
        for (const { t, column, start, end, notes, busyUntil, running } of latest) {
            const voice = this._voices.get(t) || { column, moments: [] };
            voice.column = column;
            voice.busyUntil = busyUntil;
            voice.running = running;
            let moment = voice.moments[voice.moments.length - 1];
            if (!moment || moment.start !== start) {
                moment = { start, end, notes: [], note: null, frequencies: [] };
                voice.moments.push(moment);
                if (voice.moments.length > StatusMatrix.VOICE_MOMENTS) {
                    voice.moments.shift();
                }
            }
            moment.end = end;

            // Notes nested in a note join the group that starts with it. A voice
            // is a mouse that plays one note at a time, so `note` is only set
            // for a single note: a chord has no single line to follow, and a
            // rest breaks the line. Each note is measured once, as it is played;
            // the frequencies of a chord help to find the outer voices.
            if (moment.notes.join() !== notes.join()) {
                const measured = canMeasure ? notes.map(note => this._voiceNote(note)) : [];
                moment.notes = notes;
                moment.note = measured.length === 1 ? measured[0] : null;
                moment.frequencies = measured.map(note => note.frequency);
            }
            this._voices.set(t, voice);
        }

        this._parallels = [];
        const voices = [...this._voices.values()];
        const note = (voice, moment) => Object.assign({ voice: voice.column }, moment.note);
        // The frequencies sounding at a time, in turtle time: each mouse's
        // latest note group that started by then and has not ended.
        const soundingAt = time => {
            const frequencies = [];
            for (const voice of voices) {
                const started = voice.moments.filter(moment => moment.start <= time + 1e-6);
                const moment = started[started.length - 1];
                if (moment && moment.end > time + 1e-6) {
                    frequencies.push(...moment.frequencies);
                }
            }
            return frequencies;
        };
        const same = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(a, b);
        // The interpreter moves the mice on one at a time, so a running mouse
        // whose last note or rest ends at this time may not have started its
        // next one yet. The outer voices are not known until it has.
        const waiting = time =>
            voices.some(
                voice =>
                    voice.running &&
                    !(voice.busyUntil > time + 1e-6) &&
                    !voice.moments.some(moment => Math.abs(moment.start - time) < 1e-6)
            );
        for (let i = 0; i < voices.length; i++) {
            for (let j = i + 1; j < voices.length; j++) {
                const [a, b] = [voices[i], voices[j]];
                for (let k = 1; k < a.moments.length; k++) {
                    const start = a.moments[k].start;
                    const m = b.moments.findIndex(
                        (moment, index) => index > 0 && Math.abs(moment.start - start) < 1e-6
                    );
                    if (m === -1) {
                        continue;
                    }

                    const steps = [a.moments[k - 1], a.moments[k], b.moments[m - 1], b.moments[m]];
                    if (steps.some(moment => !moment.note)) {
                        continue;
                    }

                    const before = [note(a, steps[0]), note(b, steps[2])];
                    const after = [note(a, steps[1]), note(b, steps[3])];
                    for (const parallel of HarmonyUtils.findParallels(before, after)) {
                        this._parallels.push(Object.assign({ start, rule: "parallel" }, parallel));
                    }
                    // Hidden fifths and octaves only count between the outer
                    // voices: the lowest and highest notes sounding then.
                    for (const hidden of HarmonyUtils.findHiddenPerfects(before, after)) {
                        if (waiting(start)) {
                            continue;
                        }
                        const sounding = soundingAt(start);
                        if (
                            same(hidden.frequencies[0], Math.min(...sounding)) &&
                            same(hidden.frequencies[1], Math.max(...sounding))
                        ) {
                            this._parallels.push(Object.assign({ start, rule: "hidden" }, hidden));
                        }
                    }
                }
            }
        }
    }

    /**
     * Translated name of an interval, e.g. "major 3 + 1 octave".
     * @private
     * @param {Object} interval - An entry of HarmonyUtils.analyze().intervals.
     * @returns {string}
     */
    _intervalName(interval) {
        let name;
        if (interval.name === "perfect 1") {
            name = _("unison");
        } else if (interval.name === "perfect 8") {
            name = _("octave");
        } else {
            const [quality, number] = interval.name.split(" ");
            name = _(quality) + " " + number;
        }

        if (interval.octaves > 0) {
            name += " + " + interval.octaves + " " + _("octave");
        }
        return name;
    }

    /**
     * Shows the chord and the interval from the lowest sounding note to each
     * other one, with the just ratio, the played ratio and the difference.
     * @private
     * @returns {void}
     */
    _renderHarmony() {
        if (!this._harmonyCell || typeof HarmonyUtils === "undefined") {
            return;
        }

        this._trackVoices();
        const synth = this.activity?.logo?.synth;
        const { notes, starts, nextChange } = this._soundingNotes();
        // Show parallel and hidden motion while both mice are still sounding
        // the notes it leads to.
        const parallels = this._parallels.filter(parallel =>
            parallel.voices.every(
                column => starts.has(column) && Math.abs(starts.get(column) - parallel.start) < 1e-6
            )
        );

        // The interpreter only refreshes the Status between blocks, so refresh
        // again when a note starts or stops in between (e.g. a staccato note).
        this._clearHarmonyTimer();
        if (nextChange !== Infinity) {
            this._harmonyTimer = setTimeout(
                () => this.updateAll(),
                Math.max(0, nextChange - Date.now())
            );
        }

        const turtles = this.activity?.turtles;
        let activeTurtle = null;
        if (turtles) {
            const list = turtles.turtleList || [];
            const activeIndex = list.findIndex(t => !t.inTrash);
            if (activeIndex >= 0 && typeof turtles.ithTurtle === "function") {
                activeTurtle = turtles.ithTurtle(activeIndex);
            } else if (list.length > 0 && typeof turtles.ithTurtle === "function") {
                activeTurtle = turtles.ithTurtle(0);
            } else if (list.length > 0) {
                activeTurtle = list[0];
            }
        }
        const keySig = activeTurtle?.singer?.keySignature || "";

        const key = [
            synth?.inTemperament || "",
            keySig,
            notes.join("|"),
            parallels
                .map(parallel =>
                    [parallel.rule, parallel.kind, parallel.voices, parallel.to].join()
                )
                .join(";")
        ].join("|");
        if (key === this._shownHarmony) {
            return;
        }
        this._shownHarmony = key;
        this._harmonyCell.textContent = "";

        if (!synth || typeof synth.getFrequency !== "function") {
            return;
        }

        const analysis = HarmonyUtils.analyze(notes.map(note => this._voiceNote(note)));
        if (analysis.intervals.length === 0) {
            return;
        }

        if (analysis.chord) {
            const root =
                analysis.voices.find(voice => voice.label === analysis.chord.root) ||
                analysis.voices[0];
            const rootName =
                typeof root.label === "string" && !root.label.endsWith("Hz")
                    ? root.label.replace(/-?\d+$/, "")
                    : frequencyToPitch(root.frequency)[0];
            const bass = analysis.voices[0];
            const bassName =
                typeof bass.label === "string" && !bass.label.endsWith("Hz")
                    ? bass.label.replace(/-?\d+$/, "")
                    : frequencyToPitch(bass.frequency)[0];

            let chordText = rootName + " " + _(analysis.chord.name);
            if (bassName && bassName !== rootName) {
                chordText = rootName + "/" + bassName + " " + _(analysis.chord.name);
            }

            const roman = HarmonyUtils.romanNumeral(
                rootName,
                analysis.chord.name,
                keySig,
                bassName
            );
            if (roman && roman.formatted) {
                chordText += " \u2014 " + roman.formatted;
            }

            const chord = document.createElement("div");
            chord.style.fontWeight = "bold";
            chord.textContent = chordText;
            this._harmonyCell.appendChild(chord);
        }

        const table = document.createElement("table");
        table.style.margin = "0 auto";
        const header = document.createElement("tr");
        for (const label of [
            _("notes"),
            _("interval"),
            //.TRANS: the frequency ratio of the interval in just intonation, e.g. 5:4
            _("just ratio"),
            //.TRANS: the frequency ratio of the interval as it is actually played
            _("played ratio"),
            //.TRANS: how far the played interval is from its just-intonation ratio, in cents
            _("cents from just"),
            //.TRANS: whether an interval above the bass is a perfect or imperfect consonance, or a dissonance
            _("consonance")
        ]) {
            const th = document.createElement("th");
            th.textContent = label;
            th.style.padding = "2px 6px";
            th.style.whiteSpace = "nowrap";
            header.appendChild(th);
        }
        table.appendChild(header);

        const consonances = {
            //.TRANS: a perfect consonance: unison, fifth or octave
            perfect: _("perfect"),
            //.TRANS: an imperfect consonance: a third or a sixth
            imperfect: _("imperfect"),
            //.TRANS: a dissonant interval, e.g. a second, a seventh, or a fourth above the bass
            dissonant: _("dissonant")
        };
        for (const interval of analysis.intervals) {
            const [numerator, denominator] = rationalToFraction(interval.ideal);
            // Avoid showing "-0.0" for an exactly tuned interval.
            const cents = Math.abs(interval.cents) < 0.05 ? "0.0" : interval.cents.toFixed(1);
            const row = document.createElement("tr");
            for (const value of [
                interval.from + " → " + interval.to,
                this._intervalName(interval),
                numerator + ":" + denominator,
                interval.played.toFixed(3),
                interval.cents > 0 ? "+" + cents : cents,
                consonances[HarmonyUtils.classifyConsonance(interval)] || ""
            ]) {
                const td = document.createElement("td");
                td.textContent = value;
                td.style.padding = "2px 6px";
                td.style.whiteSpace = "nowrap";
                row.appendChild(td);
            }
            table.appendChild(row);
        }
        this._harmonyCell.appendChild(table);

        const kinds = {
            parallel: {
                //.TRANS: two voices moving in the same direction a perfect fifth apart
                fifths: _("parallel fifths"),
                //.TRANS: two voices moving in the same direction an octave apart
                octaves: _("parallel octaves"),
                //.TRANS: two voices moving in the same direction on the same note
                unisons: _("parallel unisons")
            },
            hidden: {
                //.TRANS: the outer voices move the same way into a fifth, the upper one by a leap
                fifths: _("hidden fifths"),
                //.TRANS: the outer voices move the same way into an octave, the upper one by a leap
                octaves: _("hidden octaves")
            }
        };
        for (const parallel of parallels) {
            const moves = [0, 1].map(
                i => `${_("mouse")} ${parallel.voices[i]} ${parallel.from[i]} → ${parallel.to[i]}`
            );
            const warning = document.createElement("div");
            warning.style.fontWeight = "bold";
            warning.textContent = kinds[parallel.rule][parallel.kind] + ": " + moves.join(", ");
            this._harmonyCell.appendChild(warning);
        }
    }
}
if (typeof module !== "undefined") {
    module.exports = StatusMatrix;
}
