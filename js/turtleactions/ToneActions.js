/**
 * @file This contains the action methods of the Turtle's Singer component's Tone blocks.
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
   global

   _, Singer, VOICENAMES, MusicBlocks, Mouse, last, instrumentsEffects,
   NOINPUTERRORMSG, CUSTOMSAMPLES, DEFAULTVOICE, DEFAULTVOLUME, safeNumber, validateMultisample
*/

/*
   Global Locations
    js/utils/utils.js
        _, last
    js/turtle-singer.js
        Singer
    js/utils/synthutils.js
        VOICENAMES, instrumentsEffects
    js/logo.js
        NOINPUTERRORMSG
    js/js-export/export.js
        MusicBlocks, Mouse
*/

/* exported setupToneActions */

/**
 * Largest partial index accepted by doHarmonic(). Partial h sounds at (h + 1) times
 * the note's frequency; the lowest pitch Music Blocks represents is C0 (octave 0,
 * about 16.35 Hz), so any h above 1222 is beyond 20 kHz for every note and only
 * makes doHarmonic()'s fill loop longer (Infinity never ends).
 */
const MAX_HARMONIC = 1222;

/**
 * Sets up all the methods related to different actions for each block in Tone palette.
 * @returns {void}
 */
function setupToneActions(activity) {
    // Each run of an effect clamp gets its own listener, which removes itself when the clamp
    // ends. With one name per block, a block that runs inside itself (an action that calls
    // itself) would hand the outer run's cleanup to the inner one.
    const setClampListener = (tur, turtle, blk, listenerName, cleanup) => {
        let cleanedUp = false;
        const listener = () => {
            if (cleanedUp) return;
            cleanedUp = true;
            activity.logo.stage?.removeEventListener?.(listenerName, listener, false);
            if (tur.listeners?.[listenerName] === listener) delete tur.listeners[listenerName];
            cleanup();
        };
        // Lets Logo.dispatchClampSignals end one run per visit to the end block.
        listener.clampBlock = blk;
        activity.logo.setTurtleListener(turtle, listenerName, listener);
    };

    const sanitizeNonNegativeSynthParam = (value, fallback, blk, warnNegative = true) => {
        if (value === null || typeof value !== "number" || !Number.isFinite(value)) {
            activity.errorMsg(NOINPUTERRORMSG, blk);
            return fallback;
        }
        if (value < 0) {
            if (warnNegative) {
                activity.errorMsg(_("The input cannot be negative."));
            }
            return -value;
        }
        return value;
    };

    Singer.ToneActions = class {
        /** Refuse an actual unsupported use before collecting data or selecting a voice. */
        static rejectMultisampleCapture(instrument, turtle, blk, destination) {
            const logo = activity.logo;
            destination =
                destination ||
                [
                    ["inMatrix", _("Phrase Maker")],
                    ["inMusicKeyboard", _("Music Keyboard")],
                    ["inSample", _("Sampler")],
                    ["inRhythmRuler", _("Rhythm Ruler")],
                    ["inTimbre", _("Timbre")]
                ].find(([flag]) => logo[flag])?.[1];
            if (!destination) return false;
            const name =
                instrument && typeof instrument === "object" && instrument.type === "multisample"
                    ? typeof instrument.name === "string"
                        ? instrument.name
                        : _("Multisample instrument")
                    : typeof instrument === "string"
                      ? logo.synth.getMultisampleName(turtle, instrument)
                      : null;
            if (name === null || name === undefined) return false;
            for (const capture of [...(logo.instrumentCaptures || [])].reverse()) capture.abort();
            activity.errorMsg(
                _("Multisample instrument “%1” is not supported in %2.").replace(
                    /%[12]/g,
                    placeholder => (placeholder === "%1" ? name : destination)
                ),
                blk
            );
            logo.stopTurtle = true;
            return true;
        }

        /**
         * Selects a voice for the synthesizer.
         *
         * @param {String} instrument - timbre name
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number} blk - corresponding Block object in blocks.blockList
         * @returns {false|undefined} False when multisample selection must abort.
         */
        static setTimbre(instrument, turtle, blk) {
            if (Singer.ToneActions.rejectMultisampleCapture(instrument, turtle, blk)) return false;
            const tur = activity.turtles.ithTurtle(turtle);

            const multisample =
                instrument !== null &&
                typeof instrument === "object" &&
                !Array.isArray(instrument) &&
                instrument.type === "multisample";
            let synth = instrument;
            if (multisample) {
                try {
                    const name =
                        typeof instrument.name === "string"
                            ? instrument.name
                            : _("Multisample instrument");
                    if (
                        activity.logo._exportingNotation ||
                        tur.singer.suppressOutput ||
                        tur.singer.justCounting?.length > 0
                    ) {
                        try {
                            validateMultisample(
                                instrument,
                                activity.logo._executionRequest?.multisampleSnapshots
                            );
                        } catch (error) {
                            throw new Error(name + ": " + error.message);
                        }
                        return;
                    }
                    synth = activity.logo.synth.getPreparedMultisample(turtle, instrument);
                    if (!synth) {
                        throw new Error(
                            _("Multisample instrument is not prepared for this run:") + " " + name
                        );
                    }
                } catch (error) {
                    activity.errorMsg(error.message, blk);
                    activity.logo.doStopTurtles();
                    return false;
                }
            }

            // Restored when this block ends, so an inner Set Instrument does not
            // switch off the outer one's timbre effects.
            const wasInSetTimbre = tur.inSetTimbre;
            tur.inSetTimbre = true;

            let accounted = false;
            for (const voice in VOICENAMES) {
                if (VOICENAMES[voice][0] === instrument) {
                    synth = VOICENAMES[voice][1];
                    accounted = true;
                    break;
                } else if (VOICENAMES[voice][1] === instrument) {
                    synth = instrument;
                    accounted = true;
                    break;
                }
            }

            // A name typed into the block, such as "Violin" or " violin ", is matched on its
            // own too. Left as typed, no synth is created for it and its notes stay silent.
            if (!accounted && typeof instrument === "string") {
                const typed = instrument.trim().toLowerCase();
                if (typed !== "") {
                    for (const voice in VOICENAMES) {
                        const [displayName, synthName] = VOICENAMES[voice];
                        if (
                            String(displayName).toLowerCase() === typed ||
                            String(synthName).toLowerCase() === typed
                        ) {
                            synth = synthName;
                            accounted = true;
                            break;
                        }
                    }
                }
            }

            if (
                !accounted &&
                typeof instrument === "object" &&
                instrument !== null &&
                !multisample
            ) {
                if (instrument[0] !== "") {
                    synth = "customsample_" + instrument[0];
                    // data, pitch, octave and the cent adjustment from the sampler
                    CUSTOMSAMPLES[synth] = [
                        instrument[1],
                        instrument[2],
                        instrument[3],
                        instrument[4] || 0
                    ];
                } else {
                    synth = DEFAULTVOICE;
                }
            }

            if (synth === undefined || synth === null) {
                synth = DEFAULTVOICE;
            }

            if (activity.logo.inMatrix) {
                activity.logo.phraseMaker._instrumentName = synth;
            }

            // Notes play the last instrument on the stack, so push the synth
            // unless it is already last: piano > violin > piano plays piano.
            const loaded = tur.singer.instrumentNames.includes(synth);
            let pushed = false;
            if (last(tur.singer.instrumentNames) !== synth) {
                tur.singer.instrumentNames.push(synth);
                pushed = true;
            }

            if (!loaded) {
                if (!multisample) activity.logo.synth.loadSynth(turtle, synth);

                if (tur.singer.synthVolume[synth] === undefined) {
                    // Join the open volume clamps at the default voice's levels, so
                    // each clamp's end restores this synth too.
                    const defaultVolumes = tur.singer.synthVolume[DEFAULTVOICE];
                    if (Array.isArray(defaultVolumes) && defaultVolumes.length > 0) {
                        tur.singer.synthVolume[synth] = [...defaultVolumes];
                        tur.singer.crescendoInitialVolume[synth] = [
                            ...(tur.singer.crescendoInitialVolume[DEFAULTVOICE] ?? [])
                        ];
                        for (const clamp of tur.singer.volumeClamps ?? []) {
                            clamp.synths.push(synth);
                        }
                        // Otherwise the synth loads at the master volume, not the clamp's.
                        if (tur.singer.volumeClamps?.length > 0 && !tur.singer.suppressOutput) {
                            Singer.setSynthVolume(
                                activity.logo,
                                turtle,
                                synth,
                                last(tur.singer.synthVolume[synth])
                            );
                        }
                    } else {
                        tur.singer.synthVolume[synth] = [DEFAULTVOLUME];
                        tur.singer.crescendoInitialVolume[synth] = [DEFAULTVOLUME];
                    }
                }
            }

            // One listener per run: nested Set Instrument blocks, or one block running
            // inside itself, would otherwise share a name, and the inner run's cleanup
            // (with its own `pushed`) would replace the outer one's.
            const listenerName = activity.logo.constructListenerName("settimbre", blk, turtle);
            if (blk !== undefined && blk in activity.blocks.blockList) {
                activity.logo.setDispatchBlock(blk, turtle, listenerName);
            } else if (typeof MusicBlocks !== "undefined" && MusicBlocks.isRun) {
                const mouse = Mouse.getMouseFromTurtle(tur);
                if (mouse !== null) mouse.MB.listeners.push(listenerName);
            }

            setClampListener(tur, turtle, blk, listenerName, () => {
                tur.inSetTimbre = wasInSetTimbre;
                if (pushed) {
                    tur.singer.instrumentNames.pop();
                }
            });
        }

        /**
         * Adds a rapid, slight variation in pitch.
         *
         * @param {Number} intensity
         * @param {Number} rate
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number} blk - corresponding Block object in blocks.blockList
         */
        static doVibrato(intensity, rate, turtle, blk) {
            const isInvalidInput = val =>
                val === undefined ||
                val === null ||
                (typeof val === "string" && val.trim() === "") ||
                !isFinite(val);

            if (isInvalidInput(intensity) || isInvalidInput(rate)) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                activity.logo.stopTurtle = true;
                return;
            }

            intensity = safeNumber(intensity);
            rate = safeNumber(rate);

            if (intensity < 1 || intensity > 100) {
                activity.errorMsg(_("Vibrato intensity must be between 1 and 100."), blk);
                activity.logo.stopTurtle = true;
                return;
            }

            if (rate <= 0) {
                activity.errorMsg(_("Vibrato rate must be greater than 0."), blk);
                activity.logo.stopTurtle = true;
                return;
            }

            const tur = activity.turtles.ithTurtle(turtle);

            tur.singer.vibratoIntensity.push(intensity / 100);
            tur.singer.vibratoRate.push(1 / rate);

            const listenerName = activity.logo.constructListenerName("vibrato", blk, turtle);
            if (blk !== undefined && blk in activity.blocks.blockList) {
                activity.logo.setDispatchBlock(blk, turtle, listenerName);
            } else if (typeof MusicBlocks !== "undefined" && MusicBlocks.isRun) {
                const mouse = Mouse.getMouseFromTurtle(tur);
                if (mouse !== null) mouse.MB.listeners.push(listenerName);
            }

            setClampListener(tur, turtle, blk, listenerName, () => {
                tur.singer.vibratoIntensity.pop();
                tur.singer.vibratoRate.pop();
            });
        }

        /**
         * Adds a chorus effect.
         *
         * @param {Number} chorusRate
         * @param {Number} delayTime
         * @param {Number} chorusDepth
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number} blk - corresponding Block object in blocks.blockList
         */
        static doChorus(chorusRate, delayTime, chorusDepth, turtle, blk) {
            const isInvalidInput = val =>
                val === undefined ||
                val === null ||
                (typeof val === "string" && val.trim() === "") ||
                !isFinite(val);

            if (
                isInvalidInput(chorusRate) ||
                isInvalidInput(delayTime) ||
                isInvalidInput(chorusDepth)
            ) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                activity.logo.stopTurtle = true;
                this._pushNullListenerIfApiRun(turtle, blk);
                return;
            }

            chorusRate = safeNumber(chorusRate);
            delayTime = safeNumber(delayTime);
            chorusDepth = safeNumber(chorusDepth);

            chorusDepth /= 100;

            if (chorusRate <= 0) {
                activity.errorMsg(_("Chorus rate must be greater than 0."), blk);
                activity.logo.stopTurtle = true;
                this._pushNullListenerIfApiRun(turtle, blk);
                return;
            }

            if (delayTime < 0) {
                activity.errorMsg(_("Chorus delay time must be greater than or equal to 0."), blk);
                activity.logo.stopTurtle = true;
                this._pushNullListenerIfApiRun(turtle, blk);
                return;
            }

            if (chorusDepth < 0 || chorusDepth > 1) {
                activity.errorMsg(_("Depth is out of range."), blk);
                activity.logo.stopTurtle = true;
                this._pushNullListenerIfApiRun(turtle, blk);
                return;
            }

            const tur = activity.turtles.ithTurtle(turtle);

            tur.singer.chorusRate.push(chorusRate);
            tur.singer.delayTime.push(delayTime);
            tur.singer.chorusDepth.push(chorusDepth);

            const listenerName = activity.logo.constructListenerName("chorus", blk, turtle);
            if (blk !== undefined && blk in activity.blocks.blockList) {
                activity.logo.setDispatchBlock(blk, turtle, listenerName);
            } else if (typeof MusicBlocks !== "undefined" && MusicBlocks.isRun) {
                const mouse = Mouse.getMouseFromTurtle(tur);
                if (mouse !== null) mouse.MB.listeners.push(listenerName);
            }

            setClampListener(tur, turtle, blk, listenerName, () => {
                tur.singer.chorusRate.pop();
                tur.singer.delayTime.pop();
                tur.singer.chorusDepth.pop();
            });
        }

        /**
         * Keeps the JS API listener stack balanced with ENDFLOWCOMMAND when a
         * clamp-style effect action rejects before registering its own listener.
         *
         * @private
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number|undefined} blk - Block index or undefined for JS API runs
         */
        static _pushNullListenerIfApiRun(turtle, blk) {
            if (
                !(blk !== undefined && blk in activity.blocks.blockList) &&
                typeof MusicBlocks !== "undefined" &&
                MusicBlocks.isRun
            ) {
                const tur = activity.turtles.ithTurtle(turtle);
                const mouse = tur ? Mouse.getMouseFromTurtle(tur) : null;
                if (mouse !== null) {
                    mouse.MB.listeners.push(null);
                }
            }
        }

        /**
         * Adds a sweeping sound.
         *
         * @param {Number} rate
         * @param {Number} octaves
         * @param {Number} baseFrequency
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number} blk - corresponding Block object in blocks.blockList
         */
        static doPhaser(rate, octaves, baseFrequency, turtle, blk) {
            const isInvalidInput = val =>
                val === undefined ||
                val === null ||
                (typeof val === "string" && val.trim() === "") ||
                !isFinite(val);

            if (isInvalidInput(rate) || isInvalidInput(octaves) || isInvalidInput(baseFrequency)) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                activity.logo.stopTurtle = true;
                this._pushNullListenerIfApiRun(turtle, blk);
                return;
            }

            rate = safeNumber(rate);
            octaves = safeNumber(octaves);
            baseFrequency = safeNumber(baseFrequency);

            if (rate <= 0) {
                activity.errorMsg(_("Phaser rate must be greater than 0."), blk);
                activity.logo.stopTurtle = true;
                this._pushNullListenerIfApiRun(turtle, blk);
                return;
            }

            if (octaves < 0) {
                activity.errorMsg(_("Phaser octaves must be greater than or equal to 0."), blk);
                activity.logo.stopTurtle = true;
                this._pushNullListenerIfApiRun(turtle, blk);
                return;
            }

            if (baseFrequency <= 0) {
                activity.errorMsg(_("Phaser base frequency must be greater than 0."), blk);
                activity.logo.stopTurtle = true;
                this._pushNullListenerIfApiRun(turtle, blk);
                return;
            }

            const tur = activity.turtles.ithTurtle(turtle);

            tur.singer.rate.push(rate);
            tur.singer.octaves.push(octaves);
            tur.singer.baseFrequency.push(baseFrequency);

            const listenerName = activity.logo.constructListenerName("phaser", blk, turtle);
            if (blk !== undefined && blk in activity.blocks.blockList) {
                activity.logo.setDispatchBlock(blk, turtle, listenerName);
            } else if (typeof MusicBlocks !== "undefined" && MusicBlocks.isRun) {
                const mouse = Mouse.getMouseFromTurtle(tur);
                if (mouse !== null) mouse.MB.listeners.push(listenerName);
            }

            setClampListener(tur, turtle, blk, listenerName, () => {
                tur.singer.rate.pop();
                tur.singer.octaves.pop();
                tur.singer.baseFrequency.pop();
            });
        }

        /**
         * Adds a wavering effect.
         *
         * @param {Number} frequency
         * @param {Number} depth
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number} blk - corresponding Block object in blocks.blockList
         */
        static doTremolo(frequency, depth, turtle, blk) {
            const isInvalidInput = val =>
                val === undefined ||
                val === null ||
                (typeof val === "string" && val.trim() === "") ||
                !isFinite(val);

            if (isInvalidInput(frequency) || isInvalidInput(depth)) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                activity.logo.stopTurtle = true;
                this._pushNullListenerIfApiRun(turtle, blk);
                return;
            }

            frequency = safeNumber(frequency);
            depth = safeNumber(depth);

            depth /= 100;

            if (frequency <= 0) {
                activity.errorMsg(_("Tremolo frequency must be greater than 0."), blk);
                activity.logo.stopTurtle = true;
                this._pushNullListenerIfApiRun(turtle, blk);
                return;
            }

            if (depth < 0 || depth > 1) {
                //.TRANS: Depth is the intesity of the tremolo or chorus effect.
                activity.errorMsg(_("Depth is out of range."), blk);
                activity.logo.stopTurtle = true;
                this._pushNullListenerIfApiRun(turtle, blk);
                return;
            }

            const tur = activity.turtles.ithTurtle(turtle);

            tur.singer.tremoloFrequency.push(frequency);
            tur.singer.tremoloDepth.push(depth);

            const listenerName = activity.logo.constructListenerName("tremolo", blk, turtle);
            if (blk !== undefined && blk in activity.blocks.blockList) {
                activity.logo.setDispatchBlock(blk, turtle, listenerName);
            } else if (typeof MusicBlocks !== "undefined" && MusicBlocks.isRun) {
                const mouse = Mouse.getMouseFromTurtle(tur);
                if (mouse !== null) mouse.MB.listeners.push(listenerName);
            }

            setClampListener(tur, turtle, blk, listenerName, () => {
                tur.singer.tremoloFrequency.pop();
                tur.singer.tremoloDepth.pop();
            });
        }

        /**
         * Adds distortion to the pitches.
         *
         * @param {Number} distortion
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number} blk - corresponding Block index in blocks.blockList
         */
        static doDistortion(distortion, turtle, blk) {
            const isInvalidInput = val =>
                val === undefined ||
                val === null ||
                (typeof val === "string" && val.trim() === "") ||
                !isFinite(val);

            if (isInvalidInput(distortion)) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
                activity.logo.stopTurtle = true;
                return;
            }

            distortion = safeNumber(distortion);

            distortion /= 100;

            if (distortion < 0 || distortion > 1) {
                activity.errorMsg(_("Distortion must be from 0 to 100."), blk);
                activity.logo.stopTurtle = true;
                return;
            }

            const tur = activity.turtles.ithTurtle(turtle);

            tur.singer.distortionAmount.push(distortion);

            const listenerName = activity.logo.constructListenerName("distortion", blk, turtle);
            if (blk !== undefined && blk in activity.blocks.blockList) {
                activity.logo.setDispatchBlock(blk, turtle, listenerName);
            } else if (typeof MusicBlocks !== "undefined" && MusicBlocks.isRun) {
                const mouse = Mouse.getMouseFromTurtle(tur);
                if (mouse !== null) mouse.MB.listeners.push(listenerName);
            }

            setClampListener(tur, turtle, blk, listenerName, () =>
                tur.singer.distortionAmount.pop()
            );
        }

        /**
         * Adds harmonic to the contained notes.
         *
         * @param {Number} harmonic
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number} blk - corresponding Block index in blocks.blockList
         */
        static doHarmonic(harmonic, turtle, blk) {
            if (typeof harmonic !== "number" || Number.isNaN(harmonic) || harmonic < 0) {
                //.TRANS: partials components in a harmonic series
                activity.errorMsg(_("Partial must be greater than or equal to 0."));
                activity.logo.stopTurtle = true;
                return;
            }

            if (harmonic > MAX_HARMONIC) {
                activity.errorMsg(
                    _("Partial must be less than or equal to %s.").replace(/%s/g, MAX_HARMONIC),
                    blk
                );
                activity.logo.stopTurtle = true;
                return;
            }

            if (!Number.isInteger(harmonic)) {
                activity.errorMsg(_("Partial must be a whole number."), blk);
                activity.logo.stopTurtle = true;
                return;
            }

            const tur = activity.turtles.ithTurtle(turtle);

            tur.singer.inHarmonic.push(blk);
            tur.singer.partials.push([]);
            const n = tur.singer.partials.length - 1;

            for (let i = 0; i < harmonic; i++) {
                tur.singer.partials[n].push(0);
            }

            tur.singer.partials[n].push(1);
            activity.logo.notation.notationBeginHarmonics(turtle);

            const listenerName = activity.logo.constructListenerName("harmonic", blk, turtle);
            if (blk !== undefined && blk in activity.blocks.blockList) {
                activity.logo.setDispatchBlock(blk, turtle, listenerName);
            } else if (typeof MusicBlocks !== "undefined" && MusicBlocks.isRun) {
                const mouse = Mouse.getMouseFromTurtle(tur);
                if (mouse !== null) mouse.MB.listeners.push(listenerName);
            }

            setClampListener(tur, turtle, blk, listenerName, () => {
                tur.singer.inHarmonic.pop();
                tur.singer.partials.pop();
                activity.logo.notation.notationEndHarmonics(turtle);
            });
        }

        /**
         * Frequency Modulator used to define a timbre.
         *
         * @param {Number} modulationIndex
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number} blk - corresponding Block index in blocks.blockList
         */
        static defFMSynth(modulationIndex, turtle, blk) {
            if (activity.logo.inTimbre) {
                activity.logo.timbre.FMSynthParams = [];
                if (activity.logo.timbre.osc.length !== 0) {
                    activity.errorMsg(_("Unable to use synth due to existing oscillator."));
                    return;
                }
            }

            modulationIndex = sanitizeNonNegativeSynthParam(modulationIndex, 10, blk);

            if (activity.logo.inTimbre) {
                activity.logo.timbre.fmSynthParamvals["modulationIndex"] = modulationIndex;
                activity.logo.synth.createSynth(
                    turtle,
                    activity.logo.timbre.instrumentName,
                    "fmsynth",
                    activity.logo.timbre.fmSynthParamvals
                );

                activity.logo.timbre.FMSynthesizer.push(blk);
                activity.logo.timbre.FMSynthParams.push(modulationIndex);
            }
        }

        /**
         * Amplitude Modulator used to define a timbre.
         *
         * @param {Number} harmonicity
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number} blk - corresponding Block index in blocks.blockList
         */
        static defAMSynth(harmonicity, turtle, blk) {
            if (activity.logo.inTimbre) {
                activity.logo.timbre.AMSynthParams = [];
                if (activity.logo.timbre.osc.length !== 0) {
                    activity.errorMsg(_("Unable to use synth due to existing oscillator."));
                    return;
                }
            }

            harmonicity = sanitizeNonNegativeSynthParam(harmonicity, 1, blk);

            if (activity.logo.inTimbre) {
                activity.logo.timbre.amSynthParamvals["harmonicity"] = harmonicity;
                activity.logo.synth.createSynth(
                    turtle,
                    activity.logo.timbre.instrumentName,
                    "amsynth",
                    activity.logo.timbre.amSynthParamvals
                );

                activity.logo.timbre.AMSynthesizer.push(blk);
                activity.logo.timbre.AMSynthParams.push(harmonicity);
            }
        }

        /**
         * Duo-frequency Modulator used to define a timbre.
         *
         * @param {Number} synthVibratoRate
         * @param {Number} synthVibratoAmount
         * @param {Number} turtle - Turtle index in turtles.turtleList
         * @param {Number} blk - corresponding Block index in blocks.blockList
         */
        static defDuoSynth(synthVibratoRate, synthVibratoAmount, turtle, blk) {
            if (activity.logo.inTimbre) {
                if (activity.logo.timbre.osc.length !== 0) {
                    activity.errorMsg(_("Unable to use synth due to existing oscillator."));
                    return;
                }
                activity.logo.timbre.duoSynthParams = [];
            }

            synthVibratoRate = sanitizeNonNegativeSynthParam(synthVibratoRate, 10, blk, false);
            synthVibratoAmount = sanitizeNonNegativeSynthParam(synthVibratoAmount, 50, blk, false);

            if (activity.logo.inTimbre) {
                activity.logo.timbre.duoSynthParamVals["vibratoRate"] = synthVibratoRate;
                activity.logo.timbre.duoSynthParamVals["vibratoAmount"] = synthVibratoAmount / 100;
                activity.logo.synth.createSynth(
                    turtle,
                    activity.logo.timbre.instrumentName,
                    "duosynth",
                    activity.logo.timbre.duoSynthParamVals
                );

                activity.logo.timbre.duoSynthesizer.push(blk);
                activity.logo.timbre.duoSynthParams.push(synthVibratoRate);
                activity.logo.timbre.duoSynthParams.push(synthVibratoAmount);
            }
        }
    };
}
if (typeof module !== "undefined" && module.exports) {
    module.exports = setupToneActions;
}
