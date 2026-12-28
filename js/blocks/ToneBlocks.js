// Copyright (c) 2019 Bottersnike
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

   _, FlowBlock, NOINPUTERRORMSG, ValueBlock, FlowClampBlock,
   LeftBlock, DEFAULTOSCILLATORTYPE, OSCTYPES, Singer,
   instrumentsEffects, last, VOICENAMES, DRUMNAMES, DEFAULTVOICE
 */

/* exported setupToneBlocks */

function setupToneBlocks(activity) {
    const cleanupTurtleListener = (logo, tur, listenerName, listener) => {
        if (logo?.stage && typeof logo.stage.removeEventListener === "function") {
            logo.stage.removeEventListener(listenerName, listener, false);
        }

        if (tur?.listeners && tur.listeners[listenerName] === listener) {
            delete tur.listeners[listenerName];
        }
    };

    /**
     * Represents an Oscillator block.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class OscillatorBlock extends FlowBlock {
        /**
         * Creates an instance of OscillatorBlock.
         */
        constructor() {
            super("oscillator", _("Oscillator").toLowerCase());
            this.setPalette("tone", activity);
            this.setHelpString();
            this.formBlock({
                args: 2,
                defaults: [_("triangle"), 6],
                argLabels: [
                    //.TRANS: there are different types (sine, triangle, square...) of oscillators.
                    _("type"),
                    //.TRANS: Partials refers to the number of sine waves combined into the sound.
                    _("partials")
                ],
                argTypes: ["anyin", "numberin"]
            });
            this.hidden = true;
        }

        /**
         * Handles the flow of the Oscillator block.
         * @param {Array} args - The arguments provided to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {FlowBlock} blk - The block itself.
         */
        flow(args, logo, turtle, blk) {
            let oscillatorType = DEFAULTOSCILLATORTYPE;
            let partials = 0;

            if (args.length === 2 && typeof args[1] === "number") {
                for (const otype in OSCTYPES) {
                    if (OSCTYPES[otype][0] === args[0]) {
                        oscillatorType = OSCTYPES[otype][1];
                    } else if (OSCTYPES[otype][1] === args[0]) {
                        oscillatorType = args[0];
                    }
                }

                partials = args[1];
            }

            if (logo.inTimbre) {
                if (logo.timbre.osc.length !== 0) {
                    activity.errorMsg(_("You are adding multiple oscillator blocks."));
                } else {
                    logo.timbre.oscParams = [];
                    logo.synth.createSynth(
                        turtle,
                        logo.timbre.instrumentName,
                        oscillatorType,
                        logo.timbre.synthVals
                    );
                }

                logo.timbre.osc.push(blk);
                logo.timbre.oscParams.push(oscillatorType);
                logo.timbre.oscParams.push(partials);
            }
        }
    }

    /**
     * Represents a FillerType block.
     * Extends ValueBlock.
     * @class
     * @extends ValueBlock
     */
    class FillerTypeBlock extends ValueBlock {
        /**
         * Creates an instance of FillerTypeBlock.
         */
        constructor() {
            super("filtertype");
            this.setCapability("valueDrivenLabel");
            this.setCapability("discreteChoice");
            this.setPalette("tone", activity);
            this.setHelpString();
            this.formBlock({ outType: "textout" });
            this.hidden = true;
        }
    }

    /**
     * Represents an OscillatorType block.
     * Extends ValueBlock.
     * @class
     * @extends ValueBlock
     */
    class OscillatorTypeBlock extends ValueBlock {
        /**
         * Creates an instance of OscillatorTypeBlock.
         */
        constructor() {
            super("oscillatortype");
            this.setCapability("valueDrivenLabel");
            this.setCapability("discreteChoice");
            this.setPalette("tone", activity);
            this.setHelpString();
            this.formBlock({ outType: "textout" });
            this.hidden = true;
        }
    }

    /**
     * Represents a DuoSynth block.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class DuoSynthBlock extends FlowBlock {
        /**
         * Creates an instance of DuoSynthBlock.
         */
        constructor() {
            //.TRANS: a duo synthesizer combines a synth with a sequencer
            super("duosynth", _("duo synth"));
            this.setPalette("tone", activity);
            this.piemenuValuesC1 = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
            this.piemenuValuesC2 = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
            this.setHelpString([
                _("The Duo synth block is a duo-frequency modulator used to define a timbre."),
                "documentation",
                null,
                "duosynthhelp"
            ]);
            this.formBlock({
                args: 2,
                defaults: [10, 5],
                argLabels: [_("vibrato rate"), _("vibrato intensity")]
            });
        }

        /**
         * Handles the flow of the DuoSynth block.
         * @param {Array} args - The arguments provided to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {FlowBlock} blk - The block itself.
         */
        flow(args, logo, turtle, blk) {
            Singer.ToneActions.defDuoSynth(args[0], args[1], turtle, blk);
        }
    }

    /**
     * Represents an AM (Amplitude Modulation) Synth block.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class AMSynth extends FlowBlock {
        /**
         * Creates an instance of AMSynth.
         */
        constructor() {
            //.TRANS: AM (amplitude modulation) synthesizer
            super("amsynth", _("AM synth"));
            this.setPalette("tone", activity);
            this.piemenuValuesC1 = [1, 2];
            this.setHelpString([
                _("The AM synth block is an amplitude modulator used to define a timbre."),
                "documentation",
                null,
                "amsynthhelp"
            ]);
            this.formBlock({
                args: 1,
                defaults: [1]
            });
        }

        /**
         * Handles the flow of the AMSynth block.
         * @param {Array} args - The arguments provided to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {FlowBlock} blk - The block itself.
         */
        flow(args, logo, turtle, blk) {
            Singer.ToneActions.defAMSynth(args[0], turtle, blk);
        }
    }

    /**
     * Represents an FM (Frequency Modulation) Synth block.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class FMSynth extends FlowBlock {
        /**
         * Creates an instance of FMSynth.
         */
        constructor() {
            //.TRANS: FM (frequency modulation) synthesizer
            super("fmsynth", _("FM synth"));
            this.setPalette("tone", activity);
            this.piemenuValuesC1 = [1, 5, 10, 15, 20, 25];
            this.setHelpString([
                _("The FM synth block is a frequency modulator used to define a timbre."),
                "documentation",
                null,
                "fmsynthhelp"
            ]);
            this.formBlock({
                args: 1,
                defaults: [10]
            });
        }

        /**
         * Handles the flow of the FMSynth block.
         * @param {Array} args - The arguments provided to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {FlowBlock} blk - The block itself.
         */
        flow(args, logo, turtle, blk) {
            Singer.ToneActions.defFMSynth(args[0], turtle, blk);
        }
    }

    /**
     * Represents a Partial block.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class PartialBlock extends FlowBlock {
        /**
         * Creates an instance of PartialBlock.
         */
        constructor() {
            super("partial", _("partial"));
            this.setPalette("tone", activity);
            this.setHelpString([
                _("The Partial block is used to specify a weight for a specific partial harmonic."),
                "documentation",
                ""
            ]);
            this.formBlock({
                args: 1,
                defaults: [10]
            });
        }

        /**
         * Handles the flow of the PartialBlock.
         * @param {Array} args - The arguments provided to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         */
        flow(args, logo, turtle) {
            if (typeof args[0] !== "number" || args[0] > 1 || args[0] < 0) {
                //.TRANS: partials are weighted components in a harmonic series
                activity.errorMsg(_("Partial weight must be between 0 and 1."));
                logo.stopTurtle = true;
                return;
            }

            const tur = activity.turtles.ithTurtle(turtle);

            if (tur.singer.inHarmonic.length > 0) {
                const n = tur.singer.inHarmonic.length - 1;
                tur.singer.partials[n].push(args[0]);
            } else {
                //.TRANS: partials are weighted components in a harmonic series
                activity.errorMsg(
                    _("Partial block should be used inside of a Weighted-partials block.")
                );
            }
        }
    }

    /**
     * Represents a Weighted Partials block.
     * Extends FlowClampBlock.
     * @class
     * @extends FlowClampBlock
     */
    class HarmonicBlock extends FlowClampBlock {
        /**
         * Creates an instance of HarmonicBlock.
         */
        constructor() {
            super("harmonic");
            this.setPalette("tone", activity);
            this.setHelpString([
                _(
                    "The Weighted partials block is used to specify the partials associated with a timbre."
                ),
                "documentation",
                ""
            ]);
            this.formBlock({
                //.TRANS: partials are weighted components in a harmonic series
                name: _("weighted partials")
            });
            this.makeMacro((x, y) => [
                [0, "harmonic", x, y, [null, 2, 1]],
                [1, "hidden", 0, 0, [0, null]],
                [2, "partial", 0, 0, [0, 3, 4]],
                [3, ["number", { value: 1 }], 0, 0, [2]],
                [4, "partial", 0, 0, [2, 5, 6]],
                [5, ["number", { value: 0.2 }], 0, 0, [4]],
                [6, "partial", 0, 0, [4, 7, null]],
                [7, ["number", { value: 0.01 }], 0, 0, [6]]
            ]);
        }

        /**
         * Handles the flow of the HarmonicBlock.
         * @param {Array} args - The arguments provided to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {number} blk - The block identifier.
         * @returns {Array} - The flow result.
         */
        flow(args, logo, turtle, blk) {
            const tur = activity.turtles.ithTurtle(turtle);

            tur.singer.inHarmonic.push(blk);
            tur.singer.partials.push([]);

            const listenerName = logo.constructListenerName("harmonic", blk, turtle);
            logo.setDispatchBlock(blk, turtle, listenerName);

            let cleanedUp = false;
            const __listener = event => {
                if (cleanedUp) return;
                cleanedUp = true;
                cleanupTurtleListener(logo, tur, listenerName, __listener);
                tur.singer.inHarmonic.pop();
                tur.singer.partials.pop();
            };

            logo.setTurtleListener(turtle, listenerName, __listener);

            return [args[0], 1];
        }
    }

    /**
     * Represents a Harmonic block.
     * Extends FlowClampBlock.
     * @class
     * @extends FlowClampBlock
     */
    class Harmonic2Block extends FlowClampBlock {
        /**
         * Creates an instance of Harmonic2Block.
         */
        constructor() {
            super("harmonic2");
            this.piemenuValuesC1 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
            this.setPalette("tone", activity);
            this.setHelpString([
                _("The Harmonic block will add harmonics to the contained notes."),
                "documentation",
                null,
                "harmonichelp"
            ]);
            this.formBlock({
                //.TRANS: A harmonic is an overtone.
                name: _("harmonic"),
                args: 1,
                defaults: [1]
            });
            this.makeMacro((x, y) => [
                [0, "harmonic2", x, y, [null, 2, null, 1]],
                [1, "hidden", 0, 0, [0, null]],
                [2, ["number", { value: 1 }], 0, 0, [0]]
            ]);
        }

        /**
         * Handles the flow of the Harmonic2Block.
         * @param {Array} args - The arguments provided to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {number} blk - The block identifier.
         * @returns {Array} - The flow result.
         */
        flow(args, logo, turtle, blk) {
            Singer.ToneActions.doHarmonic(args[0], turtle, blk);

            return [args[1], 1];
        }
    }

    /**
     * Represents a Distortion block.
     * Extends FlowClampBlock.
     * @class
     * @extends FlowClampBlock
     */
    class DisBlock extends FlowClampBlock {
        /**
         * Creates an instance of DisBlock.
         */
        constructor() {
            super("dis");
            this.setPalette("tone", activity);
            this.piemenuValuesC1 = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
            this.setHelpString([
                _("The Distortion block adds distortion to the pitch."),
                "documentation",
                null,
                "dishelp"
            ]);
            this.formBlock({
                //.TRANS: distortion is an alteration in the sound
                name: _("distortion"),
                args: 1,
                defaults: [40]
            });
            this.makeMacro((x, y) => [
                [0, "dis", x, y, [null, 1, null, 2]],
                [1, ["number", { value: 40 }], 0, 0, [0]],
                [2, "hidden", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of the DisBlock.
         * @param {Array} args - The arguments provided to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {Block} blk - The block instance.
         * @returns {Array} - An array containing the result of the flow.
         */
        flow(args, logo, turtle, blk) {
            Singer.ToneActions.doDistortion(args[0], turtle, blk);

            const tur = activity.turtles.ithTurtle(turtle);

            if (logo.inTimbre && !logo.stopTurtle) {
                instrumentsEffects[turtle][logo.timbre.instrumentName]["distortionActive"] = true;
                logo.timbre.distortionEffect.push(blk);
                logo.timbre.distortionParams.push(last(tur.singer.distortionAmount) * 100);
                instrumentsEffects[turtle][logo.timbre.instrumentName]["distortionAmount"] = last(
                    tur.singer.distortionAmount
                );
            }

            return [args[1], 1];
        }
    }

    /**
     * Represents a Pitch Shifter block.
     * Extends FlowClampBlock.
     * @class
     * @extends FlowClampBlock
     */
    class PitchShiftBlock extends FlowClampBlock {
        /**
         * Creates an instance of PitchShiftBlock.
         */
        constructor() {
            super("pitchshift");
            this.setPalette("tone", activity);
            this.piemenuValuesC1 = [-12, -7, -5, -2, 0, 2, 5, 7, 12];
            this.beginnerBlock(true);

            this.setHelpString([
                _("The Pitch Shifter block shifts the pitch of the notes inside it.") +
                    " " +
                    _("The shift (first argument) is measured in semitones.") +
                    " " +
                    _("Positive values shift up and negative values shift down."),
                "documentation",
                null,
                "pitchshifthelp"
            ]);

            this.formBlock({
                //.TRANS: shift the pitch of the sound up or down
                name: _("pitch shift"),
                args: 1,
                defaults: [12],
                argLabels: [_("semitones")]
            });
            this.makeMacro((x, y) => [
                [0, "pitchshift", x, y, [null, 1, null, 2]],
                [1, ["number", { value: 12 }], 0, 0, [0]],
                [2, "hidden", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of the PitchShiftBlock.
         * @param {Array} args - The arguments provided to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {Block} blk - The block instance.
         * @returns {Array} - An array containing the result of the flow.
         */
        flow(args, logo, turtle, blk) {
            Singer.ToneActions.doPitchShift(args[0], turtle, blk);

            const tur = activity.turtles.ithTurtle(turtle);

            if (logo.inTimbre && !logo.stopTurtle) {
                instrumentsEffects[turtle][logo.timbre.instrumentName]["pitchShiftActive"] = true;
                logo.timbre.pitchShiftEffect.push(blk);
                logo.timbre.pitchShiftParams.push(last(tur.singer.pitchShift));
                instrumentsEffects[turtle][logo.timbre.instrumentName]["pitchShift"] = last(
                    tur.singer.pitchShift
                );
            }

            return [args[1], 1];
        }
    }

    /**
     * Represents a Tremolo block.
     * Extends FlowClampBlock.
     * @class
     * @extends FlowClampBlock
     */
    class TremoloBlock extends FlowClampBlock {
        /**
         * Creates an instance of TremoloBlock.
         */
        constructor() {
            super("tremolo");
            this.setPalette("tone", activity);
            this.piemenuValuesC1 = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 10, 20];
            this.piemenuValuesC2 = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
            this.beginnerBlock(true);

            this.setHelpString([
                _("The Tremolo block adds a wavering effect.") +
                    " " +
                    _("Tremolo makes the sound pulse louder and quieter.") +
                    " " +
                    _(
                        "The rate (first argument) controls how fast the sound pulses (cycles per second)."
                    ) +
                    " " +
                    _(
                        "The depth (second argument) controls the strength of the pulsing effect (0-100%)."
                    ),
                "documentation",
                null,
                "tremolohelp"
            ]);

            this.formBlock({
                //.TRANS: a wavering effect in a musical tone
                name: _("tremolo"),
                args: 2,
                defaults: [10, 50],
                argLabels: [
                    //.TRANS: rate at which tremolo wavers
                    _("rate"),
                    //.TRANS: amplitude of tremolo waver
                    _("depth")
                ]
            });
            this.makeMacro((x, y) => [
                [0, "tremolo", x, y, [null, 1, 2, null, 3]],
                [1, ["number", { value: 10 }], 0, 0, [0]],
                [2, ["number", { value: 50 }], 0, 0, [0]],
                [3, "hidden", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of the TremoloBlock.
         * @param {Array} args - The arguments provided to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {Block} blk - The block instance.
         * @returns {Array} - An array containing the result of the flow.
         */
        flow(args, logo, turtle, blk) {
            Singer.ToneActions.doTremolo(args[0], args[1], turtle, blk);

            const tur = activity.turtles.ithTurtle(turtle);

            if (logo.inTimbre && !logo.stopTurtle) {
                instrumentsEffects[turtle][logo.timbre.instrumentName]["tremoloActive"] = true;
                logo.timbre.tremoloEffect.push(blk);
                logo.timbre.tremoloParams.push(last(tur.singer.tremoloFrequency));
                instrumentsEffects[turtle][logo.timbre.instrumentName]["tremoloFrequency"] =
                    args[0];
                logo.timbre.tremoloParams.push(last(tur.singer.tremoloDepth) * 100);
                instrumentsEffects[turtle][logo.timbre.instrumentName]["tremoloDepth"] = last(
                    tur.singer.tremoloDepth
                );
            }

            return [args[2], 1];
        }
    }

    /**
     * Represents a Phaser block.
     * Extends FlowClampBlock.
     * @class
     * @extends FlowClampBlock
     */
    class PhaserBlock extends FlowClampBlock {
        /**
         * Creates an instance of PhaserBlock.
         */
        constructor() {
            super("phaser");
            this.setPalette("tone", activity);
            this.piemenuValuesC1 = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 10, 20];
            this.piemenuValuesC2 = [1, 2, 3];
            this.piemenuValuesC3 = [
                220, 247, 262, 294, 330, 349, 392, 440, 494, 523, 587, 659, 698, 783, 880
            ];
            this.setHelpString([
                _("The Phaser block adds a sweeping sound."),
                "documentation",
                null,
                "phaserhelp"
            ]);
            this.formBlock({
                //.TRANS: alter the phase of the sound
                name: _("phaser"),
                args: 3,
                defaults: [0.5, 3, 392],
                argLabels: [_("rate"), _("octaves"), _("base frequency")]
            });
            this.makeMacro((x, y) => [
                [0, "phaser", x, y, [null, 1, 2, 3, null, 4]],
                [1, ["number", { value: 0.5 }], 0, 0, [0]],
                [2, ["number", { value: 3 }], 0, 0, [0]],
                [3, ["number", { value: 392 }], 0, 0, [0]],
                [4, "hidden", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of the PhaserBlock.
         * @param {Array} args - The arguments provided to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {Block} blk - The block instance.
         * @returns {Array} - An array containing the result of the flow.
         */
        flow(args, logo, turtle, blk) {
            Singer.ToneActions.doPhaser(args[0], args[1], args[2], turtle, blk);
            const tur = activity.turtles.ithTurtle(turtle);

            if (logo.inTimbre && !logo.stopTurtle) {
                instrumentsEffects[turtle][logo.timbre.instrumentName]["phaserActive"] = true;
                logo.timbre.phaserEffect.push(blk);
                logo.timbre.phaserParams.push(last(tur.singer.rate));
                instrumentsEffects[turtle][logo.timbre.instrumentName]["rate"] = args[0];
                logo.timbre.phaserParams.push(last(tur.singer.octaves));
                instrumentsEffects[turtle][logo.timbre.instrumentName]["octaves"] = args[1];
                logo.timbre.phaserParams.push(last(tur.singer.baseFrequency));
                instrumentsEffects[turtle][logo.timbre.instrumentName]["baseFrequency"] = args[2];
            }

            return [args[3], 1];
        }
    }

    /**
     * Represents a Chorus block.
     * Extends FlowClampBlock.
     * @class
     * @extends FlowClampBlock
     */
    class ChorusBlock extends FlowClampBlock {
        /**
         * Creates an instance of ChorusBlock.
         */
        constructor() {
            super("chorus");
            this.setPalette("tone", activity);
            this.piemenuValuesC1 = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
            this.piemenuValuesC2 = [2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10];
            this.piemenuValuesC3 = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
            this.beginnerBlock(true);

            this.setHelpString([
                _("The Chorus block adds a chorus effect.") +
                    " " +
                    _(
                        "The rate (first argument) controls the speed of the chorus modulation (cycles per second)."
                    ) +
                    " " +
                    _(
                        "The delay (second argument) sets the time delay between chorus voices (milliseconds)."
                    ) +
                    " " +
                    _("The depth (third argument) controls the amount of chorus effect (0-100%)."),
                "documentation",
                null,
                "chorushelp"
            ]);

            this.formBlock({
                //.TRANS: musical effect to simulate a choral sound
                name: _("chorus"),
                args: 3,
                defaults: [1.5, 3.5, 70],
                argLabels: [_("rate"), _("delay (MS)"), _("depth")]
            });
            this.makeMacro((x, y) => [
                [0, "chorus", x, y, [null, 1, 2, 3, null, 4]],
                [1, ["number", { value: 1.5 }], 0, 0, [0]],
                [2, ["number", { value: 3.5 }], 0, 0, [0]],
                [3, ["number", { value: 70 }], 0, 0, [0]],
                [4, "hidden", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of the ChorusBlock.
         * @param {Array} args - The arguments provided to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {Block} blk - The block instance.
         * @returns {Array} - An array containing the result of the flow.
         */
        flow(args, logo, turtle, blk) {
            Singer.ToneActions.doChorus(args[0], args[1], args[2], turtle, blk);
            const tur = activity.turtles.ithTurtle(turtle);

            if (logo.inTimbre && !logo.stopTurtle) {
                instrumentsEffects[turtle][logo.timbre.instrumentName]["chorusActive"] = true;
                logo.timbre.chorusEffect.push(blk);
                logo.timbre.chorusParams.push(last(tur.singer.chorusRate));
                instrumentsEffects[turtle][logo.timbre.instrumentName]["chorusRate"] = args[0];
                logo.timbre.chorusParams.push(last(tur.singer.delayTime));
                instrumentsEffects[turtle][logo.timbre.instrumentName]["delayTime"] = args[1];
                logo.timbre.chorusParams.push(last(tur.singer.chorusDepth) * 100);
                instrumentsEffects[turtle][logo.timbre.instrumentName]["chorusDepth"] = last(
                    tur.singer.chorusDepth
                );
            }

            return [args[3], 1];
        }
    }

    /**
     * Represents a Vibrato block.
     * Extends FlowClampBlock.
     * @class
     * @extends FlowClampBlock
     */
    class VibratoBlock extends FlowClampBlock {
        /**
         * Creates an instance of VibratoBlock.
         */
        constructor() {
            super("vibrato");
            this.setPalette("tone", activity);
            this.piemenuValuesC1 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
            this.beginnerBlock(true);

            this.setHelpString([
                _("The Vibrato block adds a rapid, slight variation in pitch.") +
                    " " +
                    _(
                        "The intensity (first argument) controls how much the pitch varies (semitones)."
                    ) +
                    " " +
                    _(
                        "The rate (second argument) controls the speed of the pitch variation (cycles per second)."
                    ),
                "documentation",
                null,
                "vibratohelp"
            ]);

            this.formBlock({
                //.TRANS: a rapid, slight variation in pitch
                name: _("vibrato"),
                args: 2,
                defaults: [5, 1 / 16],
                argLabels: [_("intensity"), _("rate")]
            });
            this.makeMacro((x, y) => [
                [0, "vibrato", x, y, [null, 1, 3, 2, 6]],
                [1, ["number", { value: 5 }], 0, 0, [0]],
                [2, "vspace", 0, 0, [0, null]],
                [3, "divide", 0, 0, [0, 4, 5]],
                [4, ["number", { value: 1 }], 0, 0, [3]],
                [5, ["number", { value: 16 }], 0, 0, [3]],
                [6, "hidden", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of the VibratoBlock.
         * @param {Array} args - The arguments provided to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {Block} blk - The block instance.
         * @returns {Array} - An array containing the result of the flow.
         */
        flow(args, logo, turtle, blk) {
            const tur = activity.turtles.ithTurtle(turtle);
            Singer.ToneActions.doVibrato(args[0], args[1], turtle, blk);

            if (logo.inTimbre && !logo.stopTurtle) {
                instrumentsEffects[turtle][logo.timbre.instrumentName]["vibratoActive"] = true;
                logo.timbre.vibratoEffect.push(blk);
                logo.timbre.vibratoParams.push(last(tur.singer.vibratoIntensity) * 100);
                instrumentsEffects[turtle][logo.timbre.instrumentName]["vibratoIntensity"] = last(
                    tur.singer.vibratoIntensity
                );
                logo.timbre.vibratoParams.push(last(tur.singer.vibratoRate));
                const vibRate = last(tur.singer.vibratoRate);
                instrumentsEffects[turtle][logo.timbre.instrumentName]["vibratoRate"] = vibRate;
                instrumentsEffects[turtle][logo.timbre.instrumentName]["vibratoFrequency"] =
                    vibRate > 0 ? 1 / vibRate : 1 / 16;
            }

            return [args[2], 1];
        }
    }

    /**
     * Represents a SetVoice block.
     * Extends FlowClampBlock.
     * @class
     * @extends FlowClampBlock
     */
    class SetVoiceBlock extends FlowClampBlock {
        /**
         * Creates an instance of SetVoiceBlock.
         */
        constructor() {
            super("setvoice");
            this.setPalette("tone", activity);
            this.setHelpString();
            this.formBlock({
                //.TRANS: select synthesizer
                name: _("set synth"),
                args: 1,
                argTypes: ["textin"],
                defaults: ["violin"]
            });
            this.makeMacro((x, y) => [
                [0, "setvoice", x, y, [null, 1, null, 2]],
                [1, ["voicename", { value: "violin" }], 0, 0, [0]],
                [2, "hidden", 0, 0, [0, null]]
            ]);
            this.hidden = this.deprecated = true;
        }

        /**
         * Handles the flow of the SetVoiceBlock.
         * @param {Array} args - The arguments provided to the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {Block} blk - The block instance.
         * @returns {Array} - An array containing the result of the flow.
         */
        flow(args, logo, turtle, blk) {
            let voicename = null;
            for (const voice in VOICENAMES) {
                if (VOICENAMES[voice][0] === args[0]) {
                    voicename = VOICENAMES[voice][1];
                } else if (VOICENAMES[voice][1] === args[0]) {
                    voicename = args[0];
                }
            }

            if (voicename === null) {
                for (const drum in DRUMNAMES) {
                    if (DRUMNAMES[drum][0] === args[0]) {
                        voicename = DRUMNAMES[drum][1];
                    } else if (DRUMNAMES[drum][1] === args[0]) {
                        voicename = args[0];
                    }
                }
            }

            const tur = activity.turtles.ithTurtle(turtle);

            if (voicename === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
            } else {
                tur.singer.voices.push(voicename);
                const listenerName = logo.constructListenerName("setvoice", blk, turtle);
                logo.setDispatchBlock(blk, turtle, listenerName);

                let cleanedUp = false;
                const __listener = event => {
                    if (cleanedUp) return;
                    cleanedUp = true;
                    cleanupTurtleListener(logo, tur, listenerName, __listener);
                    tur.singer.voices.pop();
                };

                logo.setTurtleListener(turtle, listenerName, __listener);
            }

            return [args[1], 1];
        }
    }

    /**
     * Represents a SynthName block.
     * Extends ValueBlock.
     * @class
     * @extends ValueBlock
     */
    class SynthNameBlock extends ValueBlock {
        /**
         * Creates an instance of SynthNameBlock.
         */
        constructor() {
            super("synthname", _("synth name"));
            this.setPalette("tone", activity);
            this.setHelpString();
            this.formBlock({ outType: "textout" });
            this.hidden = this.deprecated = true;
        }

        /**
         * Handles the argument of the SynthNameBlock.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {Block} blk - The block instance.
         * @returns {*} - The result of the argument.
         */
        arg(logo, turtle, blk) {
            const connections = activity.blocks.blockList[blk]?.connections;
            const parentId = connections?.[0];
            if (
                logo.inStatusMatrix &&
                parentId !== null &&
                parentId !== undefined &&
                parentId in activity.blocks.blockList &&
                activity.blocks.blockList[parentId]?.name === "print"
            ) {
                logo.statusFields.push([blk, "synthname"]);
            } else {
                return last(activity.turtles.ithTurtle(turtle).singer.instrumentNames);
            }
        }
    }

    /**
     * Represents a SetDefaultVoiceBlock.
     * Extends FlowBlock.
     * @class
     * @extends FlowBlock
     */
    class SetDefaultVoiceBlock extends FlowBlock {
        /**
         * Creates an instance of SetDefaultVoiceBlock.
         */
        constructor() {
            super("setdefaultinstrument", _("set default instrument"));
            this.setPalette("tone", activity);
            this.setHelpString([
                _(
                    "The set default instrument block changes the default instrument from electronic synth to the instrument of your choice."
                ),
                "documentation",
                ""
            ]);
            this.makeMacro((x, y) => [
                [0, "setdefaultinstrument", x, y, [null, 1, null]],
                [1, ["voicename", { value: DEFAULTVOICE }], 0, 0, [0]]
            ]);

            this.formBlock({
                args: 1,
                argTypes: ["anyin"],
                defaults: [DEFAULTVOICE]
            });
        }

        /**
         * Handles the flow of the SetDefaultVoiceBlock.
         * @param {Array} args - The arguments of the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {Block} blk - The block instance.
         */
        flow(args, logo, turtle, blk) {
            const tur = activity.turtles.ithTurtle(turtle);
            if (args[0] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
            } else {
                if (tur.singer.instrumentNames.length === 0) {
                    tur.singer.instrumentNames = [args[0]];
                } else {
                    tur.singer.instrumentNames[0] = args[0];
                }
            }
        }
    }

    /**
     * Represents a VoiceNameBlock.
     * Extends ValueBlock.
     * @class
     * @extends ValueBlock
     */
    class VoiceNameBlock extends ValueBlock {
        /**
         * Creates an instance of VoiceNameBlock.
         */
        constructor() {
            super("voicename", _("set instrument"));
            this.setCapability("valueDrivenLabel");
            this.setCapability("discreteChoice");
            this.setCapability("wideLabel");
            this.setPalette("tone", activity);
            this.setHelpString([
                _(
                    "The Set instrument block selects a voice for the synthesizer, eg guitar piano violin or cello."
                ),
                "documentation",
                ""
            ]);
            this.formBlock({ outType: "textout" });
            this.extraWidth = 50;
        }
    }

    /**
     * Represents a SetTimbreBlock.
     * Extends FlowClampBlock.
     * @class
     * @extends FlowClampBlock
     */
    class SetTimbreBlock extends FlowClampBlock {
        /**
         * Creates an instance of SetTimbreBlock.
         */
        constructor() {
            super("settimbre");
            this.setPalette("tone", activity);
            this.beginnerBlock(true);

            if (activity.beginnerMode && this.lang === "ja") {
                this.setHelpString([
                    _("The Set instrument block selects a voice for the synthesizer,"),
                    "documentation",
                    ""
                ]);
            } else {
                this.setHelpString([
                    _(
                        "The Set instrument block selects a voice for the synthesizer, eg guitar piano violin or cello."
                    ),
                    "documentation",
                    null,
                    "settimbrehelp"
                ]);
            }

            this.formBlock({
                //.TRANS: set the characteristics of a custom instrument
                name: _("set instrument"),
                args: 1,
                argTypes: ["anyin"],
                defaults: [_("custom")]
            });
            this.makeMacro((x, y) => [
                [0, "settimbre", x, y, [null, 1, null, 2]],
                [1, ["voicename", { value: DEFAULTVOICE }], 0, 0, [0]],
                [2, "hidden", 0, 0, [0, null]]
            ]);
        }

        /**
         * Handles the flow of the SetTimbreBlock.
         * @param {Array} args - The arguments of the block.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {Block} blk - The block instance.
         * @returns {Array} - The next block and the number of ticks to wait.
         */
        flow(args, logo, turtle, blk) {
            if (args[0] === null) {
                activity.errorMsg(NOINPUTERRORMSG, blk);
            } else {
                if (logo.inRhythmRuler) {
                    logo._currentDrumBlock = blk;
                    logo.rhythmRuler.Drums.push(blk);
                    logo.rhythmRuler.Rulers.push([[], []]);
                } else if (logo.inSample) {
                    logo.sample.timbreBlock = blk;
                    if (typeof args[0] === "object") {
                        logo.sample.timbreBlock = blk;
                        logo.sample.sampleName = args[0][0];
                        logo.sample.sampleData = args[0][1];
                        if (args[0].length > 2) {
                            logo.sample.samplePitch = args[0][2];
                            logo.sample.sampleOctave = args[0][3];
                        } else {
                            logo.sample.samplePitch = "la";
                            logo.sample.sampleOctave = 4;
                        }
                    } else {
                        logo.sample.sampleName = "";
                        logo.sample.sampleData = "";
                        logo.sample.samplePitch = "la";
                        logo.sample.sampleOctave = 4;
                    }
                }

                Singer.ToneActions.setTimbre(args[0], turtle, blk);
            }

            return [args[1], 1];
        }
    }

    /**
     * Represents a CustomSampleBlock.
     * Extends LeftBlock.
     * @class
     * @extends LeftBlock
     */
    class CustomSampleBlock extends LeftBlock {
        /**
         * Creates an instance of CustomSampleBlock.
         */
        constructor() {
            super("customsample", _("sample"));
            this.setPalette("tone", activity);
            this.beginnerBlock(false);

            this.setHelpString([
                _("Import a sound file to use as an instrument and set its pitch center."),
                "documentation",
                null,
                "turtleshell"
            ]);

            this.formBlock({
                outType: "textout",
                args: 3,
                argTypes: ["anyin", "anyin", "anyin"],
                argLabels: [_("file"), _("name"), _("octave")]
            });
            this.parameter = true;

            this.makeMacro((x, y) => [
                [0, ["customsample", { value: ["", "", "do", 4] }], x, y, [null, 1, 2, 3]],
                [1, ["audiofile", { value: null }], 0, 0, [0]],
                [2, ["solfege", { value: "do" }], 0, 0, [0]],
                [3, ["number", { value: 4 }], 0, 0, [0]]
            ]);
        }

        /**
         * Updates the parameter of the CustomSampleBlock.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {Block} blk - The block instance.
         * @returns {Array} - The updated parameter value.
         */
        updateParameter(logo, turtle, blk) {
            return activity.blocks.blockList[blk].value;
        }

        /**
         * Retrieves the argument values of the CustomSampleBlock.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {Block} blk - The block instance.
         * @returns {Array} - The argument values.
         */
        arg(logo, turtle, blk) {
            const connections = activity.blocks.blockList[blk]?.connections;
            const parentId = connections?.[0];
            if (
                logo.inStatusMatrix &&
                parentId !== null &&
                parentId !== undefined &&
                parentId in activity.blocks.blockList &&
                activity.blocks.blockList[parentId]?.name === "print"
            ) {
                logo.statusFields.push([blk, "customsample"]);
            } else {
                if (activity.blocks.blockList[blk].value === null) {
                    activity.blocks.blockList[blk].value = ["", "", "do", 4];
                }
                const cblk1 = activity.blocks.blockList[blk]?.connections?.[1];
                if (cblk1 !== null && cblk1 !== undefined) {
                    if (
                        activity.blocks.blockList[cblk1]?.value !== null &&
                        activity.blocks.blockList[cblk1]?.value !== undefined
                    ) {
                        const namevalue = activity.blocks.blockList[cblk1].value[0];
                        const datavalue = activity.blocks.blockList[cblk1].value[1];
                        activity.blocks.blockList[blk].value[0] = namevalue;
                        activity.blocks.blockList[blk].value[1] = datavalue;
                    }
                }
                const cblk2 = activity.blocks.blockList[blk]?.connections?.[2];
                if (cblk2 !== null && cblk2 !== undefined) {
                    const svalue = activity.blocks.blockList[cblk2]?.value;
                    activity.blocks.blockList[blk].value[2] = svalue;
                }
                const cblk3 = activity.blocks.blockList[blk]?.connections?.[3];
                if (cblk3 !== null && cblk3 !== undefined) {
                    const ovalue = activity.blocks.blockList[cblk3]?.value;
                    activity.blocks.blockList[blk].value[3] = ovalue;
                }
                return activity.blocks.blockList[blk].value;
            }
        }
    }

    /**
     * Represents an AudioFileBlock.
     * Extends ValueBlock.
     * @class
     * @extends ValueBlock
     */
    class AudioFileBlock extends ValueBlock {
        /**
         * Creates an instance of AudioFileBlock.
         */
        constructor() {
            // The block name is replaced by a pathname.
            super("audiofile", "");
            this.parameter = true;
            this.extraWidth = 20;
            this.setPalette("tone", activity);
            this.hidden = true;
            this.beginnerBlock(false);

            this.setHelpString([
                _("Upload a sound file to connect with the sample block."),
                "documentation",
                ""
            ]);

            this.formBlock({
                outType: "textout"
            });
        }

        /**
         * Updates the parameter of the AudioFileBlock.
         * @param {Logo} logo - The Logo interpreter instance.
         * @param {number} turtle - The turtle associated with the block.
         * @param {Block} blk - The block instance.
         * @returns {Array} - The updated parameter value.
         */
        updateParameter(logo, turtle, blk) {
            activity.blocks.updateBlockText(blk);
            return activity.blocks.blockList[blk].value;
        }
    }

    new OscillatorBlock().setup(activity);
    new FillerTypeBlock().setup(activity);
    new OscillatorTypeBlock().setup(activity);
    new DuoSynthBlock().setup(activity);
    new AMSynth().setup(activity);
    new FMSynth().setup(activity);
    new PartialBlock().setup(activity);
    new HarmonicBlock().setup(activity);
    new Harmonic2Block().setup(activity);
    new DisBlock().setup(activity);
    new PitchShiftBlock().setup(activity);
    new TremoloBlock().setup(activity);
    new PhaserBlock().setup(activity);
    new ChorusBlock().setup(activity);
    new VibratoBlock().setup(activity);
    new AudioFileBlock().setup(activity);
    new CustomSampleBlock().setup(activity);
    new SetDefaultVoiceBlock().setup(activity);
    new SetVoiceBlock().setup(activity);
    new SynthNameBlock().setup(activity);
    new VoiceNameBlock().setup(activity);
    new SetTimbreBlock().setup(activity);
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { setupToneBlocks };
}
