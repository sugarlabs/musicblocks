// Copyright (c) 2018,19 Euan Ong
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
   globals

   TITLESTRING, GUIDEURL, docById, doSVG, makeKeyboardAccessible,
   fileExt, ABCHEADER, LILYPONDHEADER, platform, saveAbcOutput,
   saveLilypondOutput, escapeLilypondString, saveMxmlOutput, getMidiInstrument, getMidiDrum,
   Midi, activity, normalizeNoteAccidentals, debugLog, MIDI_MAJOR_KEY_SHARPS,
   MIDI_MODE_SHARPS, MIDI_MINOR_MODES
 */

/**
 * Class representing the SaveInterface.
 * @class
 */
const STR_MY_PROJECT = _("My Project");
const STR_SHOW = _("Show");
const STR_HIDE = _("Hide");

// The MIDI and guitar tablature sections of a Lilypond file, commented out.
const LY_MIDI_OFF =
    "% MIDI SECTION\n% Delete the %{ and %} below to include MIDI output.\n%{\n\\midi {\n   \\tempo 4=90\n}\n%}\n\n}\n\n";
const LY_GUITAR_HEAD_OFF =
    '\n\n% GUITAR TAB SECTION\n% Delete the %{ and %} below to include guitar tablature output.\n%{\n      \\new TabStaff = "guitar tab" \n      <<\n         \\clef moderntab\n';
const LY_GUITAR_END_OFF = "      >>\n%}\n";

/**
 * Environment-aware lazy module loader.
 * Uses AMD require() in the browser; calls callback synchronously in Node/Jest.
 */
function _lazyRequire(modules, callback) {
    if (typeof define === "function" && define.amd) {
        require(Array.isArray(modules) ? modules : [modules], callback);
    } else {
        callback();
    }
}

/**
 * A Music Blocks key as a MIDI key signature.
 * @param {string} key - e.g. "F major" or "B♭ minor"
 * @returns {{sharps: number, minor: boolean}|null} sharps counts flats as negative; null for a
 *     mode with no key signature, or one that needs more than seven sharps or flats.
 */
const keySignatureForMidi = key => {
    const match = /^\s*(\S+)\s+(.+?)\s*$/.exec(String(key ?? ""));
    if (!match) return null;
    const tonic = match[1].replace(/♯/g, "#").replace(/♭/g, "b");
    const major = MIDI_MAJOR_KEY_SHARPS.get(tonic.charAt(0).toUpperCase() + tonic.slice(1));
    const mode = match[2].toLowerCase();
    const offset = MIDI_MODE_SHARPS.get(mode);
    if (major === undefined || offset === undefined) return null;
    const sharps = major + offset;
    if (sharps < -7 || sharps > 7) return null;
    return { sharps, minor: MIDI_MINOR_MODES.has(mode) };
};

/**
 * Writes key signature events into the first track of a MIDI file. The bundled MIDI library
 * writes a key signature's sharps as its index in a list of key names plus seven, which readers
 * take for a different key, so key signatures are added to its output instead.
 * @param {Uint8Array} bytes - a MIDI file written by Midi.toArray(), whose first track holds
 *     only meta events
 * @param {Array<{ticks: number, sharps: number, minor: boolean}>} keySignatures
 * @returns {Uint8Array} the file with the key signatures, or unchanged if its first track is
 *     not as expected
 */
const addMidiKeySignatures = (bytes, keySignatures) => {
    if (keySignatures.length === 0) return bytes;

    const readUint32 = pos =>
        ((bytes[pos] << 24) | (bytes[pos + 1] << 16) | (bytes[pos + 2] << 8) | bytes[pos + 3]) >>>
        0;
    const readVarLen = pos => {
        let value = 0;
        let byte;
        do {
            byte = bytes[pos++];
            value = value * 128 + (byte & 0x7f);
        } while (byte & 0x80);
        return [value, pos];
    };
    const writeVarLen = value => {
        const out = [value & 0x7f];
        while ((value = Math.floor(value / 128)) > 0) out.unshift((value & 0x7f) | 0x80);
        return out;
    };

    const trackStart = 8 + readUint32(4);
    if (String.fromCharCode(...bytes.subarray(trackStart, trackStart + 4)) !== "MTrk") {
        return bytes;
    }
    const dataStart = trackStart + 8;
    const dataEnd = dataStart + readUint32(trackStart + 4);

    const events = [];
    let ticks = 0;
    let pos = dataStart;
    while (pos < dataEnd) {
        let delta;
        [delta, pos] = readVarLen(pos);
        ticks += delta;
        if (bytes[pos] !== 0xff) return bytes;
        const start = pos;
        let length;
        [length, pos] = readVarLen(pos + 2);
        pos += length;
        // End of track: written again after the last event.
        if (bytes[start + 1] === 0x2f) continue;
        events.push({ ticks, data: Array.from(bytes.subarray(start, pos)) });
    }

    keySignatures.forEach(({ ticks, sharps, minor }) => {
        events.push({ ticks, data: [0xff, 0x59, 0x02, sharps & 0xff, minor ? 1 : 0] });
    });
    // A stable sort keeps events at the same tick in the order they were written.
    events.sort((a, b) => a.ticks - b.ticks);

    const data = [];
    let lastTicks = 0;
    events.forEach(event => {
        data.push(...writeVarLen(event.ticks - lastTicks), ...event.data);
        lastTicks = event.ticks;
    });
    data.push(0, 0xff, 0x2f, 0);

    const result = new Uint8Array(bytes.length - (dataEnd - dataStart) + data.length);
    result.set(bytes.subarray(0, trackStart + 4));
    result.set(
        [
            data.length >>> 24,
            (data.length >>> 16) & 0xff,
            (data.length >>> 8) & 0xff,
            data.length & 0xff
        ],
        trackStart + 4
    );
    result.set(data, dataStart);
    result.set(bytes.subarray(dataEnd), dataStart + data.length);
    return result;
};

/**
 * Restore previously recorded notation from the recording buffer.
 *
 * @param {object} activity - The activity object.
 * @returns {void}
 */
function restoreRecordedNotation(activity) {
    if (!activity || !activity.logo || !activity.logo.recordingBuffer) {
        return;
    }
    const { recordingBuffer } = activity.logo;
    activity.logo.notationOutput = recordingBuffer.notationOutput;
    activity.logo.notationNotes = recordingBuffer.notationNotes;

    if (!activity.logo.notation) {
        activity.logo.notation = {
            notationStaging: {},
            notationDrumStaging: {}
        };
    }
    if (!activity.logo.notation.notationStaging) {
        activity.logo.notation.notationStaging = {};
    }
    if (!activity.logo.notation.notationDrumStaging) {
        activity.logo.notation.notationDrumStaging = {};
    }

    const turtleCount =
        activity.turtles && typeof activity.turtles.getTurtleCount === "function"
            ? activity.turtles.getTurtleCount()
            : 0;

    for (let t = 0; t < turtleCount; t++) {
        if (
            recordingBuffer.notationStaging &&
            Object.prototype.hasOwnProperty.call(recordingBuffer.notationStaging, t) &&
            recordingBuffer.notationStaging[t]
        ) {
            activity.logo.notation.notationStaging[t] = recordingBuffer.notationStaging[t];
        }
        if (
            recordingBuffer.notationDrumStaging &&
            Object.prototype.hasOwnProperty.call(recordingBuffer.notationDrumStaging, t) &&
            recordingBuffer.notationDrumStaging[t]
        ) {
            activity.logo.notation.notationDrumStaging[t] = recordingBuffer.notationDrumStaging[t];
        }
    }
}

/**
 * Prepare a fresh notation run by resetting notes, staging arrays, and clearing painters.
 *
 * @param {object} activity - The activity object.
 * @returns {void}
 */
function prepareFreshNotation(activity) {
    if (!activity) {
        return;
    }
    if (activity.logo) {
        activity.logo.notationNotes = {};
        if (!activity.logo.notation) {
            activity.logo.notation = {
                notationStaging: {},
                notationDrumStaging: {}
            };
        }
        if (!activity.logo.notation.notationStaging) {
            activity.logo.notation.notationStaging = {};
        }
        if (!activity.logo.notation.notationDrumStaging) {
            activity.logo.notation.notationDrumStaging = {};
        }
    }

    const turtleCount =
        activity.turtles && typeof activity.turtles.getTurtleCount === "function"
            ? activity.turtles.getTurtleCount()
            : 0;

    for (let t = 0; t < turtleCount; t++) {
        if (activity.logo && activity.logo.notation) {
            activity.logo.notation.notationStaging[t] = [];
            activity.logo.notation.notationDrumStaging[t] = [];
        }
        if (
            activity.turtles &&
            typeof activity.turtles.getTurtle === "function" &&
            activity.turtles.getTurtle(t) &&
            activity.turtles.getTurtle(t).painter &&
            typeof activity.turtles.getTurtle(t).painter.doClear === "function"
        ) {
            activity.turtles.getTurtle(t).painter.doClear(true, true, true);
        }
    }
}

class SaveInterface {
    /**
     * Creates an instance of SaveInterface.
     * @constructor
     * @param {*} activity - The main activity object.
     */
    constructor(activity) {
        /**
         * The main activity object.
         * @member {object}
         */
        this.activity = activity;
        /**
         * The file name of the saved project
         * @member {string}
         */
        this.filename = null;
        /**
         * The notation conversion type
         * @member {object}
         */
        this.notationConvert = "";
        /**
         * The timestamp of the last save
         * @member {number}
         */
        this.timeLastSaved = -100;

        /**
         * HTML template for saving projects.
         * @member {string}
         * @private
         */
        this.htmlSaveTemplate =
            '<!DOCTYPE html><html lang="en"><head> <meta charset="utf-8"> <meta http-equiv="X-UA-Compatible" content="IE=edge"> <meta name="description" content="{{ project_description }}"> <meta name="viewport" content="width=device-width, initial-scale=1.0, minimum-scale=1.0"> <title>{{ project_name }}</title> <meta property="og:site_name" content="Music Blocks"/> <meta property="og:type" content="website"/> <meta property="og:title" content="' +
            STR_MY_PROJECT +
            ' - {{ project_name }}"/> <meta property="og:description" content="{{ project_description }}"/> <style>body{background-color: #dbf0fb;}#main{background-color: white; padding: 5%; position: fixed; width: 80vw; height: max-content; margin: auto; top: 0; left: 0; bottom: 0; right: 0; display: flex; flex-direction: column; justify-content: center; text-align: center; color: #424242; box-shadow: 0 10px 20px rgba(0,0,0,0.19), 0 6px 6px rgba(0,0,0,0.23); font-family: "Roboto", "Helvetica","Arial",sans-serif;}h3{font-weight: 400; font-size: 36px; margin-top: 10px;}hr{border-top: 0px solid #ccc; margin: 1em;}.btn {display: inline-block; margin-left: 10px; cursor: pointer; font-size: 14px; border-radius: 12px; border: 1px solid #1678ad; padding: 3px 5px; line-height: 20px; color: #181818;}.btn:hover {transition: 0.4s; -webkit-transition: 0.3s; -moz-transition: 0.3s; background-color: #3eb7e7;}.code{word-break: break-all; height: 15vh; background: #f6f8fa; color: #494949; text-align: justify; margin-right: 10vw; margin-left: 10vw; padding: 16px; overflow: auto; line-height: 1.45; background-color: #f6f8fa; border-radius: 3px; font-family: "SFMono-Regular",Consolas,"Liberation Mono",Menlo,Courier,monospace;}.image{border-radius: 2px 2px 0 0; position: relative; background-color: #96D3F3;}.image-div{margin-bottom: 10px;}.moreinfo-div{margin-top: 20px;}h4{font-weight: 500; font-size: 1.4em; margin-top: 10px; margin-bottom: 10px;}.tbcode{margin-bottom: 10px;}</style></head><body> <div id="main"> <div class="image-div"><img class="image" id="project-image" src="{{ project_image }}"></div><h3 id="title">' +
            STR_MY_PROJECT +
            ' - {{ project_name }}</h3> <p>{{ project_description }}</p><hr> <div> <div style="color: #9E9E9E"><p>' +
            _("This project was created in Music Blocks") +
            ' (<a href="https://musicblocks.sugarlabs.org" target="_blank" rel="noopener noreferrer">https://musicblocks.sugarlabs.org</a>). ' +
            TITLESTRING +
            " " +
            _("Music Blocks is a Free/Libre Software application.") +
            " " +
            _("The source code can be accessed at") +
            ' <a href="https://github.com/sugarlabs/musicblocks" target="_blank" rel="noopener noreferrer">https://github.com/sugarlabs/musicblocks</a>.' +
            " " +
            _("For more information, please consult the") +
            ' <a href="' +
            GUIDEURL +
            '" target="_blank" rel="noopener noreferrer">' +
            _("Music Blocks Guide") +
            "</a>." +
            "</p><p>" +
            _(
                "To run this project, open Music Blocks in a web browser and drag and drop this file into the browser window."
            ) +
            " " +
            _("Alternatively, open the file in Music Blocks using the Load project button.") +
            '</p></div><div class="moreinfo-div"> <div class="tbcode"><h4>' +
            _("Project Code") +
            "</h4>" +
            _("This code stores data about the blocks in a project.") +
            '<a href="#" id="showhide">' +
            STR_SHOW +
            "</a>" +
            '<button class="btn" id="copyCodeBtn" style="margin-left: 10px;">' +
            _("Copy to Clipboard") +
            "</button>" +
            '</div> <div class="code" id="codeBlock">{{ data }}</div></div></div></div>' +
            '<script type="text/javascript">' +
            'window.addEventListener("load", function() {' +
            '  var codeBlock = document.getElementById("codeBlock");' +
            '  var showHideButton = document.getElementById("showhide");' +
            '  showHideButton.addEventListener("click", function(e) {' +
            "    e.preventDefault();" +
            '    if (codeBlock.style.display === "none") {' +
            '      codeBlock.style.display = "flex";' +
            '      showHideButton.textContent = "' +
            STR_HIDE +
            '";' +
            "    } else {" +
            '      codeBlock.style.display = "none";' +
            '      showHideButton.textContent = "' +
            STR_SHOW +
            '";' +
            "    }" +
            "  });" +
            '  codeBlock.style.display = "none";' +
            '  showHideButton.textContent = "' +
            STR_SHOW +
            '";' +
            '  document.getElementById("copyCodeBtn").addEventListener("click", function() {' +
            '    var text = document.getElementById("codeBlock").innerText;' +
            "    navigator.clipboard.writeText(text).then(function() {" +
            '      alert("' +
            _("Project code copied to clipboard!") +
            '");' +
            "    }).catch(function() {" +
            '      alert("' +
            _("Failed to copy.") +
            '");' +
            "    });" +
            "  });" +
            "});" +
            "</script>";

        this.timeLastSaved = -100;
        const $j = window.jQuery;
        $j(window).on("beforeunload", event => {
            let saveButton = "#saveButtonAdvanced";
            if (this.activity.beginnerMode) {
                saveButton = "#saveButton";
            }

            const planet = this.getPlanetInterface();
            if (
                planet &&
                typeof planet.getTimeLastSaved === "function" &&
                planet.getTimeLastSaved() !== this.timeLastSaved
            ) {
                event.preventDefault();
                // Will trigger when exit/reload cancelled.
                $j(saveButton).trigger("mouseenter");
                return "";
            }
        });
    }

    getPlanetInterface(activity = this.activity) {
        if (!activity) {
            return this.PlanetInterface;
        }

        return activity.planet || activity.PlanetInterface || this.PlanetInterface;
    }

    showToast(message) {
        const toast = document.createElement("div");
        toast.className = "toast";
        toast.innerText = message;

        const canvas = document.querySelector("#canvas");
        const container = canvas ? canvas.parentElement : document.body;

        container.appendChild(toast);

        toast.style.position = "absolute";
        toast.style.bottom = "20px";
        toast.style.right = "20px";
        toast.style.background = "#4caf50";
        toast.style.color = "white";
        toast.style.padding = "12px 16px";
        toast.style.borderRadius = "6px";
        toast.style.zIndex = "9999999";

        setTimeout(() => {
            toast.remove();
        }, 3000);
    }

    /**
     * Download a file to the user's computer.
     * Uses MBDialog prompt when available to collect a filename with a modal UI.
     * @param {string} extension - The file extension (including the dot).
     * @param {string} dataurl - The base64 data url of the file.
     * @param {string} defaultfilename - The default filename to be used.
     * @param {Function} [onSuccess] - Called after the user confirms the download.
     * @returns {void}
     */
    download(extension, dataurl, defaultfilename, onSuccess = null) {
        let message = _("Enter a filename to save your project:");
        let filename = null;
        //const self = this;
        const finishDownload = name => {
            const dotExtension = extension ? "." + extension.toLowerCase() : "";
            const trimmedName = typeof name === "string" ? name.trim() : "";
            const isDotOnly = /^\.+$/.test(trimmedName);
            const hasOnlyExtension =
                dotExtension !== "" && trimmedName.toLowerCase() === dotExtension;
            if (trimmedName === "" || isDotOnly || hasOnlyExtension) {
                console.debug("save cancelled");
                // downloadURL() won't run to free a Blob URL, so free it here.
                if (typeof URL.revokeObjectURL === "function") {
                    URL.revokeObjectURL(dataurl);
                }
                return;
            }
            name = trimmedName;

            if (fileExt(name) !== extension) {
                name += "." + extension;
            }

            this.downloadURL(name, dataurl);
            if (extension === "webm") {
                message = _("Recording saved! Check Downloads.");
            } else if (extension === "html") {
                message = _("Project saved! Check Downloads.");
            } else {
                message = _("File saved! Check Downloads.");
            }
            this.showToast(message);
            if (typeof onSuccess === "function") {
                onSuccess();
            }
        };

        if (defaultfilename === undefined || defaultfilename === null) {
            const planet = this.getPlanetInterface();
            const currentProjectName =
                planet && typeof planet.getCurrentProjectName === "function"
                    ? planet.getCurrentProjectName()
                    : "";
            defaultfilename =
                typeof currentProjectName === "string" && currentProjectName.trim().length > 0
                    ? currentProjectName.trim()
                    : STR_MY_PROJECT;

            if (fileExt(defaultfilename) !== extension) {
                defaultfilename += "." + extension;
            }

            if (window.isElectron === true) {
                filename = defaultfilename;
            } else if (window.MBDialog && typeof window.MBDialog.prompt === "function") {
                window.MBDialog.prompt({
                    title: _("Save file"),
                    message: _("Filename:"),
                    defaultValue: defaultfilename,
                    okText: _("Save"),
                    cancelText: _("Cancel")
                }).then(result => finishDownload(result));
                return;
            } else {
                filename = prompt(_("Filename:"), defaultfilename);
            }
        } else {
            const normalizedDefault =
                typeof defaultfilename === "string"
                    ? defaultfilename
                    : typeof defaultfilename === "number" && Number.isFinite(defaultfilename)
                      ? String(defaultfilename)
                      : "";
            filename = normalizedDefault.trim();
        }

        console.debug("saving to " + filename);
        finishDownload(filename);
    }

    /**
     * Saves the provided data as a file.
     * @param {string} filename - The name of the file to save.
     * @param {string} dataurl - The data to save in the file.
     * @returns {void}
     * @memberof SaveInterface
     */
    downloadURL(filename, dataurl) {
        const a = document.createElement("a");
        a.setAttribute("href", dataurl);
        a.setAttribute("download", filename);
        a.setAttribute("rel", "noopener noreferrer");
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

        if (typeof URL.revokeObjectURL === "function") {
            URL.revokeObjectURL(dataurl);
        }
    }

    /**
     * Prepare HTML content for export.
     *
     * This method generates HTML content for export, including project details, description, name,
     * data, and project image. It uses a template and replaces placeholders with actual values.
     *
     * @returns {string} The HTML content prepared for export.
     * @memberof SaveInterface
     * @method
     * @instance
     */
    prepareHTML() {
        const sanitizeImageURL = value => {
            if (value === null || value === undefined) return "";

            const raw = String(value).trim();
            if (raw === "") return "";

            const lower = raw.toLowerCase();
            if (lower.startsWith("data:")) {
                return /^data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=\s]+$/i.test(raw) ? raw : "";
            }

            if (lower.startsWith("http://") || lower.startsWith("https://")) return raw;

            if (/^[a-z][a-z0-9+.-]*:/i.test(raw)) return "";
            return raw;
        };

        let file = this.htmlSaveTemplate;
        let description = _("No description provided");
        const planet = this.getPlanetInterface();
        if (planet && typeof planet.getCurrentProjectDescription === "function") {
            description = planet.getCurrentProjectDescription();
        }
        // let author = '';
        // Currently we're using anonymous for authors - not storing names.
        let name = STR_MY_PROJECT;
        if (planet && typeof planet.getCurrentProjectName === "function") {
            name = planet.getCurrentProjectName();
        }
        const data = this.activity.prepareExport();
        let image = "";
        if (planet && typeof planet.getCurrentProjectImage === "function") {
            image = planet.getCurrentProjectImage();
        }

        // One pass, so placeholder text inside project text is left as written.
        // The function replacer also keeps "$&", "$$", etc. from being expanded.
        const values = {
            project_description: escapeHTML(description),
            project_name: escapeHTML(name),
            data: escapeHTML(data),
            project_image: escapeHTML(sanitizeImageURL(image))
        };
        file = file.replace(
            /{{ (project_description|project_name|data|project_image) }}/g,
            (match, key) => values[key]
        );

        return file;
    }

    /**
     * Save HTML representation of an activity.
     *
     * This method generates and downloads the HTML representation of the provided activity.
     *
     * @param {SaveInterface} activity - The activity object to save.
     * @returns {void}
     * @memberof SaveInterface
     * @method
     * @instance
     */
    saveHTML(activity) {
        const blob = new Blob([activity.save.prepareHTML()], { type: "text/html;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        activity.save.download("html", url, null);
    }

    /**
     * Save HTML representation of an activity without prompting the user.
     *
     * This method generates and downloads the HTML representation of the provided activity without
     * prompting the user.
     *
     * @param {SaveInterface} activity - The activity object to save.
     * @returns {void}
     * @memberof SaveInterface
     * @method
     * @instance
     */
    saveHTMLNoPrompt(activity) {
        const blob = new Blob([activity.save.prepareHTML()], {
            type: "text/html;charset=utf-8"
        });
        const url = URL.createObjectURL(blob);
        const planet = this.getPlanetInterface(activity);
        if (planet && typeof planet.getCurrentProjectName === "function") {
            activity.save.downloadURL(planet.getCurrentProjectName() + ".html", url);
        } else {
            activity.save.downloadURL(STR_MY_PROJECT.replace(" ", "_") + ".html", url);
        }
    }

    /**
     * Save MIDI file.
     *
     * This method generates required MIDI data.
     *
     * @param {SaveInterface} activity - The activity object to save.
     * @returns {void}
     * @memberof SaveInterface
     * @method
     * @instance
     */
    saveMIDI(activity) {
        // Suppress music and turtle output when generating
        activity.logo.runningMIDI = true;
        activity.logo.runLogoCommands();
        if (activity.logo.runningMIDI) {
            document.body.style.cursor = "wait";
        } else {
            document.body.style.cursor = "default";
        }
    }

    /**
     * Perform actions after generating MIDI data.
     *
     * This method generates a MIDI file using _midiData.
     *
     * @returns {void}
     * @memberof SaveInterface
     * @method
     * @instance
     */
    afterSaveMIDI() {
        const instrumentMIDI = getMidiInstrument();
        const drumMIDI = getMidiDrum();

        // Both count quarter notes per minute.
        const noteBpm = noteData =>
            typeof noteData.bpm === "number" && noteData.bpm > 0 && isFinite(noteData.bpm)
                ? noteData.bpm
                : 90;

        // How long a note plays, in seconds, or null for a note that is not written.
        const noteSeconds = noteData => {
            if (!noteData.note || noteData.note.length === 0) return null;
            if (
                typeof noteData.duration !== "number" ||
                noteData.duration <= 0 ||
                !isFinite(noteData.duration)
            ) {
                return null;
            }
            const duration = ((1 / noteData.duration) * 60 * 4) / noteBpm(noteData);
            return isFinite(duration) && duration > 0 ? duration : null;
        };

        // A note's velocity from the volume (0 to 100) it plays at, or the fallback when no
        // volume was recorded. A velocity of 0 would end the note, so a silent note gets the
        // lowest velocity. The MIDI library writes Math.floor(velocity * 127), hence the + 0.5.
        const noteVelocity = (volume, fallback) => {
            if (typeof volume !== "number" || !isFinite(volume)) return fallback;
            const velocity = Math.round((Math.min(Math.max(volume, 0), 100) * 127) / 100);
            return (Math.max(velocity, 1) + 0.5) / 127;
        };

        // A MIDI time signature's note value is a power of two.
        const isMidiMeter = meter =>
            Array.isArray(meter) &&
            Number.isInteger(meter[0]) &&
            meter[0] > 0 &&
            meter[0] < 256 &&
            Number.isInteger(meter[1]) &&
            meter[1] > 0 &&
            (meter[1] & (meter[1] - 1)) === 0;

        // Calls back with each note that is written and the second it starts at. Notes inside
        // a Note come before it, one after another from the second it starts at.
        const forEachWrittenNote = (notes, callback) => {
            const played = []; // the seconds played so far at each depth
            notes.forEach(noteData => {
                const duration = noteSeconds(noteData);
                if (duration === null) return;
                const depth = noteData.depth || 0;
                played.length = depth + 1;
                callback(
                    noteData,
                    played.reduce((sum, seconds) => sum + seconds, 0)
                );
                played[depth] = (played[depth] || 0) + duration;
            });
        };

        // Without a tempo and a time signature a MIDI file is read at 120 bpm in 4/4, so
        // notes played at any other tempo fall off the beat grid. A MIDI file has one tempo
        // map and one set of time signatures for all its tracks: take them from the first
        // track. Notes are placed by the time they play, so every track keeps its timing.
        const writeTempoAndMeter = (header, notes) => {
            // Notes inside a Note are listed before it but start with it. A tick is worked out
            // from the tempos before it, so add them in time order, the outer note first.
            const timed = [];
            forEachWrittenNote(notes, (noteData, time) => timed.push({ noteData, time }));
            timed.sort(
                (a, b) => a.time - b.time || (a.noteData.depth || 0) - (b.noteData.depth || 0)
            );

            // Of two changes at one tick, the later one holds.
            const add = (list, ticks, entry) => {
                const last = list[list.length - 1];
                if (last && last.ticks === ticks) Object.assign(last, entry);
                else list.push({ ticks, ...entry });
                header.update();
            };

            let lastMeter = null;
            timed.forEach(({ noteData, time }) => {
                const bpm = noteBpm(noteData);
                const tempos = header.tempos;
                if (tempos.length === 0 || tempos[tempos.length - 1].bpm !== bpm) {
                    add(tempos, header.secondsToTicks(time), { bpm });
                }

                const meter = noteData.meter;
                if (
                    isMidiMeter(meter) &&
                    (lastMeter === null || meter[0] !== lastMeter[0] || meter[1] !== lastMeter[1])
                ) {
                    add(header.timeSignatures, header.secondsToTicks(time), {
                        timeSignature: [meter[0], meter[1]]
                    });
                    lastMeter = meter;
                }
            });
        };

        // A MIDI file also has one set of key signatures. Drums have no key, so take them from
        // the first track that plays pitches, for addMidiKeySignatures() to write into the file.
        const keySignaturesOf = (header, notes) => {
            const keySignatures = [];
            forEachWrittenNote(notes, (noteData, time) => {
                const key = keySignatureForMidi(noteData.key);
                const lastKey = keySignatures[keySignatures.length - 1];
                if (
                    key !== null &&
                    (lastKey === undefined ||
                        key.sharps !== lastKey.sharps ||
                        key.minor !== lastKey.minor)
                ) {
                    keySignatures.push({ ticks: header.secondsToTicks(time), ...key });
                }
            });
            return keySignatures;
        };

        const hasPitch = noteData => noteData.note.some(pitch => !pitch.includes("R"));

        const generateMidi = data => {
            const midi = new Midi();
            midi.header.ticksPerBeat = 480;

            // The first track with a drum or pitch written to the file, not just rests.
            const firstTrack = Object.values(data).find(notes =>
                notes.some(
                    noteData =>
                        noteSeconds(noteData) !== null &&
                        (noteData.drum || noteData.note.some(pitch => !pitch.includes("R")))
                )
            );
            if (firstTrack) {
                writeTempoAndMeter(midi.header, firstTrack);
            }

            const firstPitchedTrack = Object.values(data).find(notes =>
                notes.some(noteData => noteSeconds(noteData) !== null && hasPitch(noteData))
            );
            const keySignatures = firstPitchedTrack
                ? keySignaturesOf(midi.header, firstPitchedTrack)
                : [];

            // A MIDI channel plays one instrument at a time, whichever track set it last, so
            // each instrument in the file gets its own channel. Channel 9 is for drums; past
            // 15 instruments the other channels are shared.
            const melodicChannels = [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15];
            const programChannels = new Map();
            const channelFor = program => {
                if (!programChannels.has(program)) {
                    const next = programChannels.size % melodicChannels.length;
                    programChannels.set(program, melodicChannels[next]);
                }
                return programChannels.get(program);
            };

            Object.entries(data).forEach(([blockIndex, notes]) => {
                const mainTrack = midi.addTrack();
                mainTrack.name = `Track ${parseInt(blockIndex, 10) + 1}`;

                // Kept apart, so an instrument named like a drum gets its own track.
                const drumTracks = new Map();
                const instrumentTracks = new Map();
                // The pitched notes the previous entry wrote, by pitch, so the second half of a
                // tie can hold them longer instead of striking them again. A pitch can have more
                // than one note when two chord voices round to the same name.
                let heldNotes = new Map();
                // The same pitch can be spelled C4 in one entry and C4♮ in the next, when a
                // courtesy natural is shown, so held notes are matched on one spelling.
                const pitchKey = pitch => normalizeNoteAccidentals(pitch).replace(/♮/g, "");
                // A track keeps its notes in time order, so the note just added is not always
                // the last one: a Note is added after the notes inside it but starts first.
                // Notes already seen are remembered, so the new one is the one not seen yet.
                const seenNotes = new WeakSet();
                const newestNote = track => {
                    for (let i = track.notes.length - 1; i >= 0; i--) {
                        if (!seenNotes.has(track.notes[i])) {
                            seenNotes.add(track.notes[i]);
                            return track.notes[i];
                        }
                    }
                    return undefined;
                };

                forEachWrittenNote(notes, (noteData, globalTime) => {
                    const duration = noteSeconds(noteData);
                    const instrument = noteData.instrument || "default";
                    const notesNowHeld = new Map();
                    const holdNote = (pitch, note, track) => {
                        const key = pitchKey(pitch);
                        if (!notesNowHeld.has(key)) notesNowHeld.set(key, []);
                        notesNowHeld.get(key).push({ note, track });
                    };

                    const drums = Array.isArray(noteData.drum)
                        ? noteData.drum
                        : noteData.drum
                          ? [noteData.drum]
                          : [];
                    for (const drum of drums) {
                        if (!drumTracks.has(drum)) {
                            const drumTrack = midi.addTrack();
                            drumTrack.name = `Track ${parseInt(blockIndex, 10) + 1} - ${drum}`;
                            drumTrack.channel = 9; // Drums must be on Channel 10
                            drumTracks.set(drum, drumTrack);
                        }
                        const drumTrack = drumTracks.get(drum);
                        const midiNumber =
                            Object.prototype.hasOwnProperty.call(drumMIDI, drum) && drumMIDI[drum]
                                ? drumMIDI[drum]
                                : 36; // default to Bass Drum
                        drumTrack.addNote({
                            midi: midiNumber,
                            time: globalTime,
                            duration: duration,
                            velocity: noteVelocity(noteData.volume?.drums?.[drum], 0.9)
                        });
                    }

                    // A note can play pitches together with drums: write those as well.
                    const pitches = noteData.note.filter(pitch => !pitch.includes("R"));
                    if (drums.length === 0 || pitches.length > 0) {
                        if (!instrumentTracks.has(instrument)) {
                            const instrumentTrack = midi.addTrack();
                            instrumentTrack.name = `Track ${
                                parseInt(blockIndex, 10) + 1
                            } - ${instrument}`;
                            instrumentTrack.instrument.number =
                                Object.prototype.hasOwnProperty.call(instrumentMIDI, instrument)
                                    ? instrumentMIDI[instrument]
                                    : instrumentMIDI["default"];
                            instrumentTrack.channel = channelFor(instrumentTrack.instrument.number);
                            instrumentTracks.set(instrument, instrumentTrack);
                        }

                        const instrumentTrack = instrumentTracks.get(instrument);

                        pitches.forEach(pitch => {
                            const held = noteData.tied ? heldNotes.get(pitchKey(pitch)) : undefined;
                            if (held && held.length > 0) {
                                const { note: tiedNote, track } = held.shift();
                                tiedNote.duration += duration;
                                if (track === instrumentTrack) {
                                    // Playback plays the whole note when this half starts, at
                                    // this half's volume.
                                    tiedNote.velocity = noteVelocity(noteData.volume?.note, 0.8);
                                    holdNote(pitch, tiedNote, track);
                                    return;
                                }
                                // The instrument changed inside the tie. Playback plays the whole
                                // note with the new one, so move the note to its track.
                                track.notes.splice(track.notes.indexOf(tiedNote), 1);
                                instrumentTrack.addNote({
                                    name: tiedNote.name,
                                    time: tiedNote.time,
                                    duration: tiedNote.duration,
                                    velocity: noteVelocity(noteData.volume?.note, 0.8)
                                });
                                holdNote(pitch, newestNote(instrumentTrack), instrumentTrack);
                                return;
                            }
                            const notesBefore = instrumentTrack.notes.length;
                            let noteName = normalizeNoteAccidentals(pitch);
                            if (noteName.includes("##")) {
                                noteName = noteName.replace(/##/g, "x");
                            }
                            try {
                                instrumentTrack.addNote({
                                    name: noteName,
                                    time: globalTime,
                                    duration: duration,
                                    velocity: noteVelocity(noteData.volume?.note, 0.8)
                                });
                            } catch (e) {
                                try {
                                    if (typeof parseNoteString === "function") {
                                        const parsed = parseNoteString(pitch);
                                        if (parsed && parsed[0]) {
                                            const clean =
                                                typeof normalizeNoteAccidentals === "function"
                                                    ? normalizeNoteAccidentals(parsed[0])
                                                    : String(parsed[0]);
                                            const letter = clean.charAt(0).toUpperCase();
                                            const naturalSteps = {
                                                C: 0,
                                                D: 2,
                                                E: 4,
                                                F: 5,
                                                G: 7,
                                                A: 9,
                                                B: 11
                                            };
                                            if (naturalSteps[letter] !== undefined) {
                                                let semitones = naturalSteps[letter];
                                                for (const char of clean.slice(1)) {
                                                    if (char === "#" || char === "♯")
                                                        semitones += 1;
                                                    else if (char === "b" || char === "♭")
                                                        semitones -= 1;
                                                    else if (char === "x" || char === "𝄪")
                                                        semitones += 2;
                                                    else if (char === "𝄫") semitones -= 2;
                                                }
                                                const oct =
                                                    typeof parsed[1] === "number" &&
                                                    !isNaN(parsed[1])
                                                        ? parsed[1]
                                                        : 4;
                                                const midiNumber = (oct + 1) * 12 + semitones;
                                                const noteNames = [
                                                    "C",
                                                    "C#",
                                                    "D",
                                                    "Eb",
                                                    "E",
                                                    "F",
                                                    "F#",
                                                    "G",
                                                    "Ab",
                                                    "A",
                                                    "Bb",
                                                    "B"
                                                ];
                                                const fallbackName =
                                                    noteNames[((midiNumber % 12) + 12) % 12] +
                                                    (Math.floor(midiNumber / 12) - 1);
                                                instrumentTrack.addNote({
                                                    name: fallbackName,
                                                    time: globalTime,
                                                    duration: duration,
                                                    velocity: noteVelocity(
                                                        noteData.volume?.note,
                                                        0.8
                                                    )
                                                });
                                            }
                                        }
                                    }
                                } catch (fallbackErr) {
                                    // Ignore fallback error
                                }
                            }
                            if (instrumentTrack.notes.length > notesBefore) {
                                holdNote(pitch, newestNote(instrumentTrack), instrumentTrack);
                            }
                        });
                    }
                    heldNotes = notesNowHeld;
                });

                // The empty track still writes a program change: give it the one its first
                // instrument part writes, or the drum channel's, so it changes no instrument.
                const firstPart = instrumentTracks.values().next().value;
                mainTrack.channel = firstPart ? firstPart.channel : 9;
                mainTrack.instrument.number = firstPart ? firstPart.instrument.number : 0;
            });

            // Generate the MIDI file and trigger download.
            const midiData = addMidiKeySignatures(midi.toArray(), keySignatures);
            const blob = new Blob([midiData], { type: "audio/midi" });
            const url = URL.createObjectURL(blob);
            this.activity.save.download("midi", url, null);
        };
        const data = this.activity.logo._midiData;
        setTimeout(() => {
            generateMidi(data);
            this.activity.logo._midiData = {};
            document.body.style.cursor = "default";
        }, 0);
    }

    /**
     * This method is to save SVG representation of an activity
     *
     * @param {SaveInterface} activity -The activity object to save
     * @param {string} [filename] - The file name to save to, without asking.
     * @returns {void}
     * @method
     * @instance
     */
    saveSVG(activity, filename) {
        const svg = doSVG(
            activity.canvas,
            activity.logo,
            activity.turtles,
            activity.canvas.width / activity.turtleBlocksScale,
            activity.canvas.height / activity.turtleBlocksScale,
            1.0
        );
        // Use a Blob, not a data URL: there the first "#" (a colour like
        // fill="#ffffff") starts the fragment and cuts the file off.
        const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        activity.save.download("svg", url, filename || null);
    }

    /**
     * This method is to save PNG representation of an activity
     *
     * @param {SaveInterface} activity -The activity object to save
     * @returns {void}
     * @method
     * @instance
     */
    savePNG(activity) {
        const png = docById("overlayCanvas").toDataURL("image/png");
        activity.save.download("png", png, null);
    }

    /**
     * This method is to save BlockArtwork and download the SVG representation of block artwork from the provided activity.
     *
     * @param {SaveInterface} activity - The activity object containing block artwork to save.
     * @returns {void}
     * @method
     * @instance
     */
    saveBlockArtwork(activity) {
        // printBlockSVG() returns the inside of the SVG URI-encoded.
        const svg = decodeURIComponent(activity.printBlockSVG());
        const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        activity.save.download("svg", url, null);
    }

    /**
     * This method is to save BlockArtwork and download the PNG representation of block artwork from the provided activity.
     *
     * @param {SaveInterface} activity - The activity object containing block artwork to save.
     * @returns {void}
     * @method
     * @instance
     */
    saveBlockArtworkPNG(activity) {
        activity.printBlockPNG().then(pngDataUrl => {
            activity.save.download("png", pngDataUrl, null);
        });
    }

    /**
     * Save audio recording in WAV format.
     *
     * This method initiates the process of recording audio in WAV format within the provided activity.
     *
     * @param {SaveInterface} activity - The activity object for which audio recording is to be saved.
     * @returns {void}
     * @memberof SaveInterface
     * @method
     * @instance
     */
    saveWAV(activity) {
        document.body.style.cursor = "wait";
        activity.logo.recording = true;
        try {
            activity.logo.synth.setupRecorder();
            activity.logo.synth.recorder.start();
            activity.logo.runLogoCommands();
            if (activity.logo.recording) {
                activity.textMsg(_("Your recording is in progress."));
            }
        } catch (e) {
            document.body.style.cursor = "default";
            activity.logo.recording = false;
            try {
                activity.logo.synth.abortRecorder();
            } catch (abortErr) {
                if (typeof debugLog === "function") {
                    debugLog("Could not abort recorder after start failure:", abortErr);
                }
            }
            activity.errorMsg(`${_("Failed to generate audio.")} ${e.message}`);
        }
    }

    /**
     * Restore previously recorded notation from the recording buffer.
     *
     * Copies recorded notation output, notes, and per-turtle note and drum staging
     * arrays from the recording buffer into the logo notation state.
     *
     * @param {object} [activity=this.activity] - The activity object.
     * @returns {void}
     * @memberof SaveInterface
     * @method
     * @instance
     */
    restoreRecordedNotation(activity = this.activity) {
        restoreRecordedNotation(activity);
    }

    /**
     * Prepare a fresh notation run.
     *
     * Resets notation notes, initializes empty note and drum staging arrays
     * for every turtle, and clears each turtle's painter canvas.
     *
     * @param {object} [activity=this.activity] - The activity object.
     * @returns {void}
     * @memberof SaveInterface
     * @method
     * @instance
     */
    prepareFreshNotation(activity = this.activity) {
        prepareFreshNotation(activity);
    }

    /**
     * Save ABC notation representation of an activity.
     *
     * This method generates and prepares ABC notation output for the provided activity.
     *
     * @param {SaveInterface} activity - The activity object to save as ABC notation.
     * @returns {void}
     * @memberof SaveInterface
     * @method
     * @instance
     */
    saveAbc(activity) {
        document.body.style.cursor = "wait";

        // Lazy-load abc module before using ABCHEADER

        _lazyRequire(["activity/abc"], () => {
            // Check if we have buffered notation data (Issue #2330)
            if (activity.logo.recordingBuffer.hasData) {
                // Use buffered data - restore it temporarily
                this.restoreRecordedNotation(activity);

                // Save immediately
                setTimeout(() => {
                    try {
                        activity.save.afterSaveAbc();
                    } catch (e) {
                        console.error("Error generating ABC output: ", e);
                        activity.errorMsg(`${_("Error generating ABC output.")} ${e.message}`);
                    } finally {
                        document.body.style.cursor = "default";
                    }
                }, 100);
            } else {
                // No buffered data - run the program to generate notation (original behavior)
                //Suppress music and turtle output when generating Abc output.
                activity.logo.runningAbc = true;
                activity.logo.notationOutput = ABCHEADER;
                this.prepareFreshNotation(activity);
                activity.logo.runLogoCommands();
            }
        });
    }

    /**
     * Perform actions after saving an ABC notation file.
     *
     * This method handles the post-processing steps after saving ABC notation.
     *
     * @param {string} [filename] - The file name to save to, without asking.
     * @returns {void}
     * @memberof SaveInterface
     * @method
     * @instance
     */
    afterSaveAbc(filename) {
        // Lazy-load abc module before using saveAbcOutput

        _lazyRequire(["activity/abc"], () => {
            try {
                const abc = encodeURIComponent(saveAbcOutput(this.activity));
                if (this.activity.logo?.abcExportWarnings?.length > 0) {
                    this.activity.save.download(
                        "abc",
                        "data:text;utf8," + abc,
                        filename || null,
                        () => {
                            this.activity.textMsg(
                                _(
                                    "ABC export rounded one or more Hertz pitches to the nearest note."
                                ),
                                5000
                            );
                        }
                    );
                } else {
                    this.activity.save.download("abc", "data:text;utf8," + abc, filename || null);
                }
            } catch (e) {
                console.error("Error in ABC output generation: ", e);
                this.activity.errorMsg(`${_("Error generating ABC output.")} ${e.message}`);
            } finally {
                if (this.activity && this.activity.logo) {
                    this.activity.logo.notationOutput = "";
                    if (this.activity.logo.recordingBuffer) {
                        this.activity.logo.recordingBuffer.hasData = false;
                    }
                }
                document.body.style.cursor = "default";
            }
        });
    }

    /**
     * Save Lilypond representation of an activity.
     *
     * This method initiates the process of saving Lilypond representation of the provided activity.
     *
     * @param {SaveInterface} activity - The activity object to save as Lilypond.
     * @returns {void}
     * @memberof SaveInterface
     * @method
     * @instance
     */
    saveLilypond(activity) {
        // Check if we have buffered notation data (Issue #2330)
        // If so, use it directly; otherwise run the program
        if (activity.logo.recordingBuffer.hasData) {
            // Load buffered data
            this.restoreRecordedNotation(activity);
        }

        const lyext = "ly";
        let filename = STR_MY_PROJECT;
        const planet = this.getPlanetInterface(activity);
        if (planet && typeof planet.getCurrentProjectName === "function") {
            filename = planet.getCurrentProjectName();
        }

        if (fileExt(filename) !== lyext) {
            filename += "." + lyext;
        }

        docById("lilypondModal").style.display = "block";

        //.TRANS: File name prompt for save as Lilypond
        docById("fileNameText").textContent = _("File name");
        //.TRANS: Project title prompt for save as Lilypond
        docById("titleText").textContent = _("Project title");
        //.TRANS: Project title prompt for save as Lilypond
        docById("authorText").textContent = _("Project author");
        //.TRANS: MIDI prompt for save as Lilypond
        docById("MIDIText").textContent = _("Include MIDI output?");
        //.TRANS: Guitar prompt for save as Lilypond
        docById("guitarText").textContent = _("Include guitar tablature output?");
        //.TRANS: Lilypond is a scripting language for generating sheet music
        docById("submitLilypond").textContent = _("Save as Lilypond");
        docById("fileName").value = filename;
        if (planet && typeof planet.getCurrentProjectName === "function") {
            docById("title").value = planet.getCurrentProjectName();
        } else {
            //.TRANS: default project title when saving as Lilypond
            docById("title").value = STR_MY_PROJECT;
        }

        const customAuthorData = activity.storage.getItem("customAuthor");
        if (customAuthorData !== undefined && customAuthorData !== null) {
            docById("author").value =
                safeJSONParse(customAuthorData, _("Mr. Mouse")) || _("Mr. Mouse");
        } else {
            //.TRANS: default project author when saving as Lilypond
            docById("author").value = _("Mr. Mouse");
        }

        docById("submitLilypond").onclick = () => {
            activity.save.saveLYFile(false);
        };

        // Look the close control up inside the dialog: the first element with the
        // class "close" on the page can be an open widget window's close button.
        const modal = docById("lilypondModal");
        const closeLilypond = () => {
            activity.logo.runningLilypond = false;
            modal.style.display = "none";
        };
        const closeControl = modal.querySelector(".close");
        closeControl.onclick = closeLilypond;
        // Enter and Space click it. The helper also stops the key reaching the
        // document, where it would start the project once the dialog is hidden.
        makeKeyboardAccessible(closeControl, _("Close"));
        modal.onkeydown = event => {
            if (event.key === "Escape" && modal.style.display === "block") {
                closeLilypond();
            }
        };
        docById("fileName").focus();
    }
    /**
     * Save Lilypond file with optional PDF conversion.
     *
     * This method handles the saving of Lilypond files with optional PDF conversion based on user preferences.
     *
     * @param {boolean} [isPDF=false] - Flag indicating whether to generate a PDF along with the Lilypond file.
     * @returns {void}
     * @memberof SaveInterface
     * @method
     * @instance
     */
    saveLYFile(isPDF) {
        if (isPDF === undefined) {
            isPDF = false;
        }
        let filename = docById("fileName").value;
        const projectTitle = docById("title").value;
        const projectAuthor = docById("author").value;

        // Save the author in local storage.
        this.activity.storage.setItem("customAuthor", JSON.stringify(projectAuthor));

        const MIDICheck = docById("MIDICheck").checked;
        const guitarCheck = docById("guitarCheck").checked;

        if (filename !== null) {
            if (fileExt(filename) !== "ly") {
                filename += ".ly";
            }
        }

        // Lazy-load lilypond module before using LILYPONDHEADER

        _lazyRequire(["activity/lilypond"], () => {
            // Both values land inside double-quoted header strings.
            const mapLilypondObj = {
                "My Music Blocks Creation": escapeLilypondString(projectTitle),
                "Mr. Mouse": escapeLilypondString(projectAuthor)
            };

            const lyheader = LILYPONDHEADER.replace(
                /My Music Blocks Creation|Mr. Mouse/gi,
                matched => mapLilypondObj[matched]
            );

            if (MIDICheck) {
                this.activity.logo.MIDIOutput =
                    "% MIDI SECTION\n% MIDI Output included! \n\n\\midi {\n   \\tempo 4=90\n}\n\n\n}\n\n";
            } else {
                this.activity.logo.MIDIOutput = LY_MIDI_OFF;
            }

            if (guitarCheck) {
                this.activity.logo.guitarOutputHead =
                    '\n\n% GUITAR TAB SECTION\n% Guitar tablature output included!\n\n      \\new TabStaff = "guitar tab" \n      <<\n         \\clef moderntab\n';
                this.activity.logo.guitarOutputEnd = "      >>\n\n";
            } else {
                this.activity.logo.guitarOutputHead = LY_GUITAR_HEAD_OFF;
                this.activity.logo.guitarOutputEnd = LY_GUITAR_END_OFF;
            }

            // Check if we're using buffered data (Issue #2330)
            if (this.activity.logo.recordingBuffer.hasData) {
                // We already have the notation data in the buffer, just save it
                if (isPDF) {
                    this.notationConvert = "pdf";
                } else {
                    this.notationConvert = "";
                }
                // Update the header with user's title and author
                this.activity.logo.notationOutput = this.activity.logo.notationOutput.replace(
                    /My Music Blocks Creation|Mr. Mouse/gi,
                    matched => mapLilypondObj[matched]
                );

                // Close dialog and save immediately
                docById("lilypondModal").style.display = "none";
                document.body.style.cursor = "wait";

                // Trigger save after a short delay to let UI update
                setTimeout(() => {
                    try {
                        this.afterSaveLilypond();
                    } catch (e) {
                        console.error("Error generating Lilypond output: ", e);
                        this.activity.errorMsg(
                            `${_("Error generating Lilypond output.")} ${e.message}`
                        );
                    } finally {
                        document.body.style.cursor = "default";
                    }
                }, 100);
            } else {
                // No buffered data - run the program to generate notation (original behavior)
                // Suppress music and turtle output when generating Lilypond output.
                this.activity.logo.runningLilypond = true;
                if (isPDF) {
                    this.notationConvert = "pdf";
                } else {
                    this.notationConvert = "";
                }
                this.activity.logo.notationOutput = lyheader;
                this.prepareFreshNotation(this.activity);
                document.body.style.cursor = "wait";
                this.activity.logo.runLogoCommands();

                // Close the dialog box after hitting button.
                docById("lilypondModal").style.display = "none";
            }
        });
    }

    /**
     * Save the notation recorded so far as a Lilypond file, for the save as
     * Lilypond block. Without the Save as Lilypond dialog, the file gets the
     * default header, and its MIDI and guitar sections are left commented out.
     *
     * @param {string} filename - The name of the Lilypond file.
     * @returns {void}
     * @memberof SaveInterface
     * @method
     * @instance
     */
    saveLilypondFromBlock(filename) {
        _lazyRequire(["activity/lilypond"], () => {
            const logo = this.activity.logo;
            logo.notationOutput = LILYPONDHEADER;
            logo.MIDIOutput = LY_MIDI_OFF;
            logo.guitarOutputHead = LY_GUITAR_HEAD_OFF;
            logo.guitarOutputEnd = LY_GUITAR_END_OFF;
            this.afterSaveLilypond(filename);
        });
    }

    /**
     * Perform actions after saving a Lilypond file.
     *
     * This method handles post-processing steps after saving a Lilypond file, such as handling PDF conversion.
     *
     * @param {string} [filename] - The name of the Lilypond file. Without one, the
     * name typed into the Save as Lilypond dialog is used.
     * @returns {void}
     * @memberof SaveInterface
     * @method
     * @instance
     */
    afterSaveLilypond(filename) {
        // Lazy-load lilypond module before using saveLilypondOutput

        _lazyRequire(["activity/lilypond"], () => {
            filename = filename || docById("fileName").value;
            const logo = this.activity && this.activity.logo;
            const hasInitialNotationOutput =
                Boolean(logo) && Object.prototype.hasOwnProperty.call(logo, "notationOutput");
            const initialNotationOutput = hasInitialNotationOutput ? logo.notationOutput : "";
            let succeeded = false;
            try {
                const ly = saveLilypondOutput(this.activity);
                switch (this.notationConvert) {
                    case "pdf":
                        this.afterSaveLilypondPDF(ly, filename);
                        break;
                    default:
                        this.afterSaveLilypondLY(ly, filename);
                        break;
                }
                succeeded = true;
            } catch (e) {
                if (logo && hasInitialNotationOutput) {
                    logo.notationOutput = initialNotationOutput;
                }
                console.error("Error in Lilypond output generation: ", e);
                this.activity.errorMsg(`${_("Error generating Lilypond output.")} ${e.message}`);
            } finally {
                this.notationConvert = "";
                if (succeeded && logo) {
                    logo.notationOutput = "";
                    if (logo.recordingBuffer) {
                        logo.recordingBuffer.hasData = false;
                    }
                }
                document.body.style.cursor = "default";
            }
        });
    }

    /**
     * Perform actions after saving a Lilypond file in LY format.
     *
     * This method handles post-processing steps specific to saving a Lilypond file in LY format.
     *
     * @param {string} lydata - The Lilypond data.
     * @param {string} [filename] - The name of the Lilypond file. Without one, the
     * name typed into the Save as Lilypond dialog is used.
     * @returns {void}
     * @memberof SaveInterface
     * @method
     * @instance
     */

    afterSaveLilypondLY(lydata, filename) {
        filename = filename || docById("fileName").value;
        const showCopiedMessage = () => {
            this.activity.textMsg(
                _("The Lilypond code is copied to clipboard. You can paste it here:") +
                    " <a href='http://hacklily.org' target='_blank' rel='noopener noreferrer'>http://hacklily.org</a> "
            );
        };

        const legacyCopy = () => {
            const tmp = jQuery("<textarea />").appendTo(document.body);
            tmp.val(lydata);
            tmp.select();
            tmp[0].setSelectionRange(0, lydata.length);
            let copied = false;
            try {
                copied = document.execCommand("copy");
            } catch (e) {
                copied = false;
            }
            tmp.remove();
            return copied;
        };

        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard
                .writeText(lydata)
                .then(showCopiedMessage)
                .catch(err => {
                    const copied = legacyCopy();
                    if (copied) {
                        showCopiedMessage();
                    } else {
                        console.debug("Clipboard copy failed:", err);
                    }
                });
        } else {
            const copied = legacyCopy();
            if (copied) {
                showCopiedMessage();
            } else {
                console.debug("Clipboard copy failed");
            }
        }
        this.download("ly", "data:text;utf8," + encodeURIComponent(lydata), filename);
    }

    /**
     * Perform actions after saving a Lilypond file in PDF format.
     *
     * This method handles post-processing steps specific to saving a Lilypond file in PDF format.
     *
     * @param {string} lydata - The Lilypond data.
     * @param {string} filename - The name of the Lilypond file.
     * @returns {void}
     * @memberof SaveInterface
     * @method
     * @instance
     */
    afterSaveLilypondPDF(lydata, filename) {
        document.body.style.cursor = "wait";
        window.Converter.ly2pdf(lydata, (success, dataurl) => {
            document.body.style.cursor = "default";
            if (!success) {
                console.debug("Error: " + dataurl);
                this.activity.errorMsg(
                    _("Failed to convert Lilypond to PDF. Please try saving as .ly file instead."),
                    5000
                );
            } else {
                this.activity.save.download("pdf", dataurl, filename);
            }
        });
    }

    /**
     *
     * Save MXML file.
     *
     * This method initiates the process of saving an MXML file.
     *
     * @param {string} filename - The name of the MXML file.
     * @returns {void}
     * @memberof SaveInterface
     * @method
     * @instance
     *
     */

    saveMxml(filename) {
        this.activity.logo.runningMxml = true;
        this.prepareFreshNotation(this.activity);
        this.activity.logo.runLogoCommands();
    }

    /**
     * Perform actions after saving an MXML file.
     *
     * This method handles post-processing steps after saving an MXML file.
     *
     * @param {string} filename - The name of the MXML file.
     * @returns {void}
     * @memberof SaveInterface
     * @method
     * @instance
     *
     */
    afterSaveMxml(filename) {
        // Lazy-load mxml module before using saveMxmlOutput

        _lazyRequire(["activity/mxml"], () => {
            try {
                const data = saveMxmlOutput(this.activity.logo);
                this.download("xml", "data:text;utf8," + encodeURIComponent(data), filename);
            } catch (e) {
                console.error("Error generating MusicXML output: ", e);
                if (this.activity && typeof this.activity.errorMsg === "function") {
                    this.activity.errorMsg(
                        `${_("Error generating MusicXML output.")} ${e.message}`
                    );
                }
            } finally {
                if (this.activity && this.activity.logo) {
                    this.activity.logo.runningMxml = false;
                }
                document.body.style.cursor = "default";
            }
        });
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        SaveInterface,
        restoreRecordedNotation,
        prepareFreshNotation,
        keySignatureForMidi,
        addMidiKeySignatures
    };
}
