/**
 * @file This contains the action methods of the Turtle's Singer component's Volume blocks.
 * @author Anindya Kundu
 * @author Walter Bender
 *
 * @copyright 2014-2020 Walter Bender
 * @copyright 2020 Anindya Kundu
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
   global Singer, MusicBlocks, Mouse, last, VOICENAMES, DRUMNAMES,
   Tone, DEFAULTVOLUME, DEFAULTVOICE, clampNumber, instruments
*/

/*
   Global Locations
    js/utils/utils.js
        _, last
    js/turtle-singer.js
        Singer
    js/utils/synthutils.js
        VOICENAMES, DRUMNAMES, instruments
    js/logo.js
        DEFAULTVOLUME
    js/js-export/export.js
        MusicBlocks, Mouse
    index.html
        Tone
*/

/* exported setupVolumeActions */

/**
 * Sets up all the methods related to different actions for each block in Volume palette.
 * @returns {void}
 */
function setupVolumeActions(activity) {
    const normalizeDrumName = name =>
        name
            .trim()
            .toLowerCase()
            .replace(/[\s-]+/g, " ")
            .trim();

    const resolveSynthName = synthname => {
        if (synthname === DEFAULTVOICE || synthname === _(DEFAULTVOICE)) return DEFAULTVOICE;
        if (synthname === "custom" || synthname === _("custom")) return "custom";
        if (typeof synthname !== "string") return null;

        const trimmed = synthname.trim();
        if (!trimmed) return null;

        const normalizedSynthName = trimmed.toLowerCase();
        for (const voice in VOICENAMES) {
            const entry = VOICENAMES[voice];
            if (!entry) continue;
            const displayName = typeof entry[0] === "string" ? entry[0].trim().toLowerCase() : "";
            const technicalName = typeof entry[1] === "string" ? entry[1].trim().toLowerCase() : "";
            if (
                (displayName && displayName === normalizedSynthName) ||
                (technicalName && technicalName === normalizedSynthName)
            ) {
                return entry[1];
            }
        }

        const normalizedDrum = normalizeDrumName(trimmed);
        if (!normalizedDrum) return null;

        for (const drum in DRUMNAMES) {
            const entry = DRUMNAMES[drum];
            if (!entry) continue;
            const displayName = typeof entry[0] === "string" ? entry[0] : "";
            const technicalName = typeof entry[1] === "string" ? entry[1] : "";
            const normDisplay = displayName ? normalizeDrumName(displayName) : "";
            const normTech = technicalName ? normalizeDrumName(technicalName) : "";

            if (normDisplay && normDisplay === normalizedDrum) {
                return technicalName;
            }

            if (normTech && normTech === normalizedDrum) {
                if (technicalName.replace("-", " ") === synthname) {
                    return synthname;
                }
                return technicalName;
            }
        }

        return null;
    };

    const cleanupTurtleListener = (tur, listenerName, listener) => {
        if (activity.logo?.stage && typeof activity.logo.stage.removeEventListener === "function") {
            activity.logo.stage.removeEventListener(listenerName, listener, false);
        }

        if (tur?.listeners && tur.listeners[listenerName] === listener) {
            delete tur.listeners[listenerName];
        }
    };

    const removeVolumeClamp = (tur, clamp) => {
        const index = tur.singer.volumeClamps.indexOf(clamp);
        if (index !== -1) tur.singer.volumeClamps.splice(index, 1);
    };

    const removeClampVolumeEntry = (tur, clamp, synth) => {
        const stack = tur.singer.synthVolume[synth];
        if (!Array.isArray(stack) || stack.length === 0) return;
        const idx = clamp.synthIndices && clamp.synthIndices[synth];
        if (Number.isInteger(idx) && idx >= 0 && idx < stack.length) {
            stack.splice(idx, 1);
            for (const openClamp of tur.singer.volumeClamps) {
                if (
                    openClamp.synthIndices &&
                    Number.isInteger(openClamp.synthIndices[synth]) &&
                    openClamp.synthIndices[synth] > idx
                ) {
                    openClamp.synthIndices[synth] -= 1;
                }
            }
        } else {
            stack.pop();
        }
    };

    Singer.VolumeActions = class {
        /**
         * Increases/decreases the volume of the contained notes by a specified amount for every note played.
         *
         * @param {String} type - crescendo or decrescendo
         * @param {Number} value - crescendo/decrescendo value
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number} [blk] - corresponding Block index in blocks.blockList
         * @returns {void}
         */
        static doCrescendo(type, value, turtle, blk) {
            if (!Number.isFinite(value)) return;
            value = clampNumber(value, 0, 100);
            const tur = activity.turtles.ithTurtle(turtle);
            const synthList = Object.keys(tur.singer.synthVolume);
            const defaultVolumes = tur.singer.synthVolume[DEFAULTVOICE];
            const crescendoLevel =
                Array.isArray(defaultVolumes) && defaultVolumes.length > 0
                    ? last(defaultVolumes)
                    : undefined;
            // A crescendo starts each synth at its current volume: a change of 0%.
            const clamp = { change: 0, synths: synthList, synthIndices: {}, crescendoLevel };
            tur.singer.volumeClamps.push(clamp);

            tur.singer.crescendoDelta.push(type === "crescendo" ? value : -value);

            for (const synth of synthList) {
                const vol = last(tur.singer.synthVolume[synth]);
                clamp.synthIndices[synth] = tur.singer.synthVolume[synth].length;
                tur.singer.synthVolume[synth].push(vol);
                if (tur.singer.crescendoInitialVolume[synth] === undefined) {
                    tur.singer.crescendoInitialVolume[synth] = [vol];
                } else {
                    tur.singer.crescendoInitialVolume[synth].push(vol);
                }
            }

            tur.singer.inCrescendo.push(true);

            const listenerName = activity.logo.constructListenerName("crescendo", blk, turtle);
            if (blk !== undefined && blk in activity.blocks.blockList) {
                activity.logo.setDispatchBlock(blk, turtle, listenerName);
            } else if (typeof MusicBlocks !== "undefined" && MusicBlocks.isRun) {
                const mouse = Mouse.getMouseFromTurtle(tur);
                if (mouse !== null) mouse.MB.listeners.push(listenerName);
            }

            let cleanedUp = false;
            const __listener = () => {
                if (cleanedUp) return;
                cleanedUp = true;
                cleanupTurtleListener(tur, listenerName, __listener);

                if (tur.singer.justCounting.length === 0) {
                    activity.logo.notation.notationEndCrescendo(
                        turtle,
                        last(tur.singer.crescendoDelta)
                    );
                }

                tur.singer.crescendoDelta.pop();
                removeVolumeClamp(tur, clamp);
                for (const synth of clamp.synths) {
                    removeClampVolumeEntry(tur, clamp, synth);
                    if (
                        tur.singer.crescendoInitialVolume[synth] &&
                        tur.singer.crescendoInitialVolume[synth].length > 0
                    ) {
                        tur.singer.crescendoInitialVolume[synth].pop();
                    }
                    Singer.setSynthVolume(
                        activity.logo,
                        turtle,
                        synth,
                        last(tur.singer.synthVolume[synth])
                    );
                }
                tur.singer.inCrescendo.pop();
            };

            activity.logo.setTurtleListener(turtle, listenerName, __listener);
        }

        /**
         * Changes the volume of the contained notes.
         *
         * @param {Number} volume
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number} [blk] - corresponding Block index in blocks.blockList
         * @returns {void}
         */
        static setRelativeVolume(volume, turtle, blk) {
            if (!Number.isFinite(volume)) return;
            const tur = activity.turtles.ithTurtle(turtle);
            const synthList = Object.keys(tur.singer.synthVolume);
            const clamp = { change: volume, synths: synthList, synthIndices: {} };
            tur.singer.volumeClamps.push(clamp);

            for (const synth of synthList) {
                let newVolume = (last(tur.singer.synthVolume[synth]) * (100 + volume)) / 100;
                // Clamp to 0 rather than -100, matching doCrescendo, setMasterVolume and
                // setSynthVolume. A stored negative volume is not just unplayable: the
                // next relative change multiplies by it, so a further decrease turns
                // into an increase.
                newVolume = clampNumber(newVolume, 0, 100);

                if (tur.singer.synthVolume[synth] === undefined) {
                    clamp.synthIndices[synth] = 0;
                    tur.singer.synthVolume[synth] = [newVolume];
                } else {
                    clamp.synthIndices[synth] = tur.singer.synthVolume[synth].length;
                    tur.singer.synthVolume[synth].push(newVolume);
                }

                if (!tur.singer.suppressOutput) {
                    Singer.setSynthVolume(activity.logo, turtle, synth, newVolume);
                }
            }

            if (tur.singer.justCounting.length === 0) {
                activity.logo.notation.notationBeginArticulation(turtle);
            }

            const listenerName = activity.logo.constructListenerName("articulation", blk, turtle);
            if (blk !== undefined && blk in activity.blocks.blockList) {
                activity.logo.setDispatchBlock(blk, turtle, listenerName);
            } else if (typeof MusicBlocks !== "undefined" && MusicBlocks.isRun) {
                const mouse = Mouse.getMouseFromTurtle(tur);
                if (mouse !== null) mouse.MB.listeners.push(listenerName);
            }

            let cleanedUp = false;
            const __listener = () => {
                if (cleanedUp) return;
                cleanedUp = true;
                cleanupTurtleListener(tur, listenerName, __listener);

                removeVolumeClamp(tur, clamp);
                for (const synth of clamp.synths) {
                    removeClampVolumeEntry(tur, clamp, synth);
                    Singer.setSynthVolume(
                        activity.logo,
                        turtle,
                        synth,
                        last(tur.singer.synthVolume[synth])
                    );
                }

                if (tur.singer.justCounting.length === 0) {
                    activity.logo.notation.notationEndArticulation(turtle);
                }
            };

            activity.logo.setTurtleListener(turtle, listenerName, __listener);
        }

        /**
         * Gives a synth its first volume entry. Crescendo and set relative volume clamps push
         * an entry for every synth when they start and pop it when they end, so a synth first
         * played inside them (a drum, for example) gets an entry for each of them too.
         * Otherwise the clamp neither changes its volume nor restores it at the end.
         *
         * @param {String} synth - synth name
         * @param {Number} volume - the synth's volume outside any clamp
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number[]} [clampVolumes] - optional current volume for each active clamp
         * @returns {void}
         */
        static initSynthVolume(synth, volume, turtle, clampVolumes) {
            const tur = activity.turtles.ithTurtle(turtle);
            const volumes = [volume];
            const useProvidedLevels =
                Array.isArray(clampVolumes) &&
                clampVolumes.length === tur.singer.volumeClamps.length;

            for (let i = 0; i < tur.singer.volumeClamps.length; i++) {
                const clamp = tur.singer.volumeClamps[i];
                const nextVolume = useProvidedLevels
                    ? clampVolumes[i]
                    : (last(volumes) * (100 + clamp.change)) / 100;
                if (!clamp.synthIndices) clamp.synthIndices = {};
                clamp.synthIndices[synth] = volumes.length;
                volumes.push(clampNumber(nextVolume, 0, 100));
                clamp.synths.push(synth);
            }

            tur.singer.synthVolume[synth] = volumes;
            tur.singer.crescendoInitialVolume[synth] = [volume];

            if (volumes.length > 1 && !tur.singer.suppressOutput) {
                Singer.setSynthVolume(activity.logo, turtle, synth, last(volumes));
            }
        }

        /**
         * Sets the volume for all synthesizers.
         *
         * @param {Number} volume
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number} [blk] - corresponding Block index in blocks.blockList
         * @returns {void}
         */
        static setMasterVolume(volume, turtle, blk) {
            if (!Number.isFinite(volume)) return;
            volume = clampNumber(volume, 0, 100);

            if (volume === 0) activity.errorMsg(_("Setting volume to 0."), blk);

            if (Singer.masterVolume.length === 2) {
                Singer.masterVolume.pop();
            }

            Singer.masterVolume.push(volume);

            const tur = activity.turtles.ithTurtle(turtle);
            if (!tur.singer.suppressOutput) {
                Singer.setMasterVolume(activity.logo, volume, blk);
            }
        }

        /**
         * Sets the panning for all synthesizers.
         *
         * @param {Number} value - pan value in range (-1, 1)
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @returns {void}
         */
        static setPanning(value, turtle) {
            value = clampNumber(value, -100, 100, 0) / 100;

            const tur = activity.turtles.ithTurtle(turtle);
            if (!tur.singer.panner) {
                tur.singer.panner = new Tone.Panner(value).toDestination();
            } else {
                tur.singer.panner.pan.value = value;
            }
        }

        /**
         * Sets the volume of a particular synth.
         *
         * @param {String} synthname - type of synth
         * @param {Number} volume
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number} [blk] - corresponding Block index in blocks.blockList
         * @returns {void}
         */
        static setSynthVolume(synthname, volume, turtle, blk) {
            if (!Number.isFinite(volume)) return;
            let synth = resolveSynthName(synthname);
            let firstConnection = null;
            let lastConnection = null;

            if (activity.logo.blockList && activity.logo.blockList[blk]) {
                firstConnection = activity.logo.blockList[blk].connections[0];
                lastConnection = last(activity.logo.blockList[blk].connections);
            }

            if (synth === null) {
                activity.errorMsg(`${_("Synth not found: %s").replace(/%s/g, synthname)}`);
                synth = DEFAULTVOICE;
            }

            const tur = activity.turtles.ithTurtle(turtle);

            // Load the synth if this turtle doesn't have it yet, but leave
            // instrumentNames alone: notes play with its last entry, so pushing
            // here would switch the current instrument to the volume target.
            if (!(instruments[turtle] && synth in instruments[turtle])) {
                activity.logo.synth.loadSynth(turtle, synth);
            }

            if (tur.singer.synthVolume[synth] === undefined) {
                tur.singer.synthVolume[synth] = [DEFAULTVOLUME];
                tur.singer.crescendoInitialVolume[synth] = [DEFAULTVOLUME];
            }

            volume = clampNumber(volume, 0, 100);
            tur.singer.synthVolume[synth].push(volume);
            if (!tur.singer.suppressOutput) {
                Singer.setSynthVolume(activity.logo, turtle, synth, volume);
                if (firstConnection === null && lastConnection === null) {
                    activity.logo._timerManager.setGuardedTimeout(
                        () => {
                            activity.logo.synth.trigger(
                                turtle,
                                "G4",
                                1 / 4,
                                synth,
                                null,
                                null,
                                false
                            );
                        },
                        250,
                        () => activity.logo.stopTurtle
                    );
                }
            }
        }

        /**
         * Returns the master volume.
         *
         * @returns {Number} master volume
         */
        static get masterVolume() {
            return last(Singer.masterVolume);
        }

        /**
         * Returns the current volume of the current synthesizer.
         *
         * @param {String} targetSynth
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @returns {Number} synth volume
         */
        static getSynthVolume(targetSynth, turtle) {
            const tur = activity.turtles.ithTurtle(turtle);
            const synth = resolveSynthName(targetSynth) || targetSynth;

            if (
                synth !== null &&
                Object.prototype.hasOwnProperty.call(tur.singer.synthVolume, synth)
            ) {
                return last(tur.singer.synthVolume[synth]);
            }

            return 50;
        }
    };
}
if (typeof module !== "undefined" && module.exports) {
    module.exports = setupVolumeActions;
}
