// Copyright (c) 2016-21 Walter Bender
// Copyright (c) 2025 Anvita Prasad DMP'25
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

   last, Tone, getTemperament, pitchToNumber, generateNoteNames,
   getNoteFromInterval, FLAT, SHARP, pitchToFrequency, getCustomNote,
   getOctaveRatio, getEffectiveOctaveRatio, isCustomTemperament, isEquallyTempered, Singer, DOUBLEFLAT, DOUBLESHARP,
   DEFAULTDRUM, getOscillatorTypes, numberToPitch, platform,
   getArticulation, stripMicrotonalPrefix,
   DEFAULTVOICE, normalizeNoteAccidentals, parseNoteString, clampNumber, debugLog,
   EQUIVALENTFLATS, EQUIVALENTSHARPS, LETTER_SEMITONES
*/

/*
   Global Locations
    - js/utils/utils.js
        _, last
    - js/utils/musicutils.js
        pitchToNumber, getNoteFromInterval, FLAT, SHARP, pitchToFrequency, getCustomNote,
        isCustomTemperament, DOUBLEFLAT, DOUBLESHARP, DEFAULTDRUM, getOscillatorTypes, numberToPitch,
        getArticulation, stripMicrotonalPrefix, getOctaveRatio, getTemperament, DEFAULTVOICE, parseNoteString
    - js/turtle-singer.js
        Singer
    - js/utils/platformstyle.js
        platform
*/

/*
   exported

   NOISENAMES, VOICENAMES, DRUMNAMES, EFFECTSNAMES, CUSTOMSAMPLES,
   instrumentsEffects, instrumentsFilters, Synth, validateMultisample, MULTISAMPLE_LIMITS
*/

/**
 * The number of voices in polyphony.
 * Raised from 3 to 6 to prevent voice exhaustion and audio engine crashes
 * during infinite-loop playback with chords or multiple turtles.
 * @constant
 * @type {number}
 * @default 6
 */
const POLYCOUNT = 6;

/**
 * Array of names and details for various noise synthesizers.
 * @constant
 * @type {Array<Array<string>>}
 */
const NOISENAMES = [
    //.TRANS: white noise synthesizer
    [_("white noise"), "noise1", "images/synth.svg", "electronic"],
    //.TRANS: brown noise synthesizer
    [_("brown noise"), "noise2", "images/synth.svg", "electronic"],
    //.TRANS: pink noise synthesizer
    [_("pink noise"), "noise3", "images/synth.svg", "electronic"]
];

/**
 * Array of names and details for various musical instruments.
 * @constant
 * @type {Array<Array<string>>}
 */
const VOICENAMES = [
    //.TRANS: musical instrument
    [_("piano"), "piano", "images/voices.svg", "string"],
    //.TRANS: musical instrument
    [_("violin"), "violin", "images/voices.svg", "string"],
    //.TRANS: viola musical instrument
    [_("viola"), "viola", "images/voices.svg", "string"],
    //.TRANS: musical instrument
    [_("cello"), "cello", "images/voices.svg", "string"],
    //.TRANS: musical instrument
    [_("bass"), "bass", "images/voices.svg", "string"],
    //.TRANS: viola musical instrument
    [_("double bass"), "double bass", "images/voices.svg", "string"],
    //.TRANS: sitar musical instrument
    [_("sitar"), "sitar", "images/synth.svg", "string"],
    //.TRANS: harmonium musical instrument
    [_("harmonium"), "harmonium", "images/voices.svg", "string"],
    //.TRANS: mandolin musical instrument
    [_("mandolin"), "mandolin", "images/voices.svg", "string"],
    //.TRANS: musical instrument
    [_("guitar"), "guitar", "images/voices.svg", "string"],
    //.TRANS: musical instrument
    [_("acoustic guitar"), "acoustic guitar", "images/voices.svg", "string"],
    //.TRANS: musical instrument
    [_("flute"), "flute", "images/voices.svg", "wind"],
    //.TRANS: musical instrument
    [_("clarinet"), "clarinet", "images/voices.svg", "wind"],
    //.TRANS: musical instrument
    [_("saxophone"), "saxophone", "images/voices.svg", "wind"],
    //.TRANS: musical instrument
    [_("tuba"), "tuba", "images/voices.svg", "wind"],
    //.TRANS: musical instrument
    [_("trumpet"), "trumpet", "images/voices.svg", "wind"],
    //.TRANS: musical instrument
    [_("oboe"), "oboe", "images/voices.svg", "wind"],
    //.TRANS: musical instrument
    [_("trombone"), "trombone", "images/voices.svg", "wind"],
    //.TRANS: musical instrument
    [_("banjo"), "banjo", "images/voices.svg", "string"],
    //.TRANS: musical instrument
    [_("koto"), "koto", "images/voices.svg", "string"],
    //.TRANS: musical instrument
    [_("dulcimer"), "dulcimer", "images/voices.svg", "string"],
    //.TRANS: musical instrument
    [_("electric guitar"), "electric guitar", "images/voices.svg", "string"],
    //.TRANS: musical instrument
    [_("bassoon"), "bassoon", "images/voices.svg", "string"],
    //.TRANS: musical instrument
    [_("celeste"), "celeste", "images/voices.svg", "string"],
    //.TRANS: xylophone musical instrument
    [_("xylophone"), "xylophone", "images/8_bellset_key_6.svg", "precussion"],
    //.TRANS: polytone synthesizer
    [_("electronic synth"), "electronic synth", "images/synth.svg", "electronic"],
    //.TRANS: simple monotone synthesizer
    // [_('simple 1'), 'simple 1', 'images/synth.svg', 'electronic'],
    //.TRANS: simple monotone synthesizer
    // [_('simple-2'), 'simple 2', 'images/synth.svg', 'electronic'],
    //.TRANS: simple monotone synthesizer
    // [_('simple-3'), 'simple 3', 'images/synth.svg', 'electronic'],
    //.TRANS: simple monotone synthesizer
    // [_('simple-4'), 'simple 4', 'images/synth.svg', 'electronic'],
    //.TRANS: sine wave
    [_("sine"), "sine", "images/synth.svg", "electronic"],
    //.TRANS: square wave
    [_("square"), "square", "images/synth.svg", "electronic"],
    //.TRANS: sawtooth wave
    [_("sawtooth"), "sawtooth", "images/synth.svg", "electronic"],
    //.TRANS: triangle wave
    [_("triangle"), "triangle", "images/synth.svg", "electronic"],
    //.TRANS: customize voice
    [_("custom"), "custom", "images/synth.svg", "electronic"],
    //.TRANS: vibraphone musical instrument
    [_("vibraphone"), "vibraphone", "images/synth.svg", "electronic"]
];

// drum symbols are from
// http://lilypond.org/doc/v2.18/Documentation/notation/percussion-notes
/**
 * Drum entries contain a label, ID, icon, LilyPond symbol, category, and optional compact label.
 * @constant
 * @type {Array<Array<string>>}
 */
const DRUMNAMES = [
    //.TRANS: musical instrument
    [_("snare drum"), "snare drum", "images/snaredrum.svg", "sn", "drum"],
    //.TRANS: musical instrument
    [_("snare hard"), "snare hard", "images/snaredrum.svg", "sn", "drum"],
    //.TRANS: musical instrument
    [_("snare soft"), "snare soft", "images/snaredrum.svg", "sn", "drum"],
    //.TRANS: musical instrument
    [_("snare roll"), "snare roll", "images/snaredrum.svg", "sn", "drum"],
    //.TRANS: musical instrument
    [_("kick drum"), "kick drum", "images/kick.svg", "bd", "drum"],
    //.TRANS: musical instrument
    [_("heavy kick"), "heavy kick", "images/kick.svg", "bd", "drum"],
    //.TRANS: musical instrument
    [_("bass drum"), "bass drum", "images/kick.svg", "bd", "drum"],
    //.TRANS: musical instrument
    [_("tom tom"), "tom tom", "images/tom.svg", "tomml", "drum"],
    //.TRANS: musical instrument
    [_("tom hi"), "tom hi", "images/tom.svg", "tomh", "drum"],
    //.TRANS: musical instrument
    [_("tom mid"), "tom mid", "images/tom.svg", "tomml", "drum"],
    //.TRANS: musical instrument
    [_("tom lo"), "tom lo", "images/floortom.svg", "tomfl", "drum"],
    //.TRANS: musical instrument
    [_("floor tom"), "floor tom", "images/floortom.svg", "tomfl", "drum"],
    //.TRANS: a drum made from an inverted cup
    [_("cup drum"), "cup drum", "images/cup.svg", "hh", "drum"],
    //.TRANS: musical instrument
    [_("darbuka drum"), "darbuka drum", "images/darbuka.svg", "hh", "drum"],
    //.TRANS: musical instrument
    [_("taiko"), "japanese drum", "images/tom.svg", "hh", "drum"],
    //.TRANS: musical instrument
    [_("hi hat"), "hi hat", "images/hihat.svg", "hh", "bell"],
    //.TRANS: musical instrument
    [_("cymbal closed"), "cymbal closed", "images/hihat.svg", "hh", "bell"],
    //.TRANS: musical instrument
    [_("cymbal open"), "cymbal open", "images/hihat.svg", "hh", "bell"],
    //.TRANS: musical instrument
    [_("cymbal pedal"), "cymbal pedal", "images/hihat.svg", "hh", "bell"],
    //.TRANS: musical instrument
    [_("finger cymbals"), "finger cymbals", "images/fingercymbals.svg", "cymca", "bell"],
    //.TRANS: a small metal bell
    [_("ride bell"), "ride bell", "images/ridebell.svg", "rb", "bell"],
    //.TRANS: musical instrument
    [_("cow bell"), "cow bell", "images/cowbell.svg", "cb", "bell"],
    //.TRANS: musical instrument
    [_("sonic cowbell"), "sonic cowbell", "images/cowbell.svg", "cb", "bell"],
    //.TRANS: musical instrument
    [_("triangle bell"), "triangle bell", "images/trianglebell.svg", "tri", "bell"],
    //.TRANS: musical instrument
    // [_('japanese bell'), 'japanese bell', 'images/cowbell.svg', 'hh', 'bell'],
    //.TRANS: a musically tuned set of bells
    [_("chime"), "chime", "images/chime.svg", "cymca", "bell"],
    //.TRANS: a musical instrument
    [_("gong"), "gong", "images/gong.svg", "cymca", "bell"],
    //.TRANS: electronic drum
    [
        _("electronic soft kick"),
        "electronic soft kick",
        "images/synth.svg",
        "bd",
        "electronic",
        _("soft kick")
    ],
    //.TRANS: electronic drum
    [
        _("electronic hollow kick"),
        "electronic hollow kick",
        "images/synth.svg",
        "bd",
        "electronic",
        _("hollow kick")
    ],
    //.TRANS: electronic drum
    [
        _("electronic snare"),
        "electronic snare",
        "images/synth.svg",
        "sn",
        "electronic",
        _("synth snare")
    ],
    //.TRANS: electronic drum
    [
        _("electronic hi snare"),
        "electronic hi snare",
        "images/synth.svg",
        "sn",
        "electronic",
        _("high snare")
    ],
    //.TRANS: electronic percussion
    [
        _("electronic cymbal"),
        "electronic cymbal",
        "images/synth.svg",
        "hh",
        "electronic",
        _("synth cymbal")
    ],
    //.TRANS: electronic percussion
    [
        _("electronic triangle"),
        "electronic triangle",
        "images/synth.svg",
        "tri",
        "electronic",
        _("synth triangle")
    ],
    //.TRANS: electronic percussion sound
    [
        _("electronic blip"),
        "electronic blip",
        "images/synth.svg",
        "hh",
        "electronic",
        _("synth blip")
    ],
    //.TRANS: electronic percussion sound
    [
        _("electronic tick"),
        "electronic tick",
        "images/synth.svg",
        "hh",
        "electronic",
        _("synth tick")
    ],
    //.TRANS: sound effect
    [_("clang"), "clang", "images/clang.svg", "cymca", "effect"],
    //.TRANS: sound effect
    [_("crash"), "crash", "images/crash.svg", "cymca", "effect"],
    //.TRANS: sound effect
    [_("bottle"), "bottle", "images/bottle.svg", "hh", "effect"],
    //.TRANS: sound effect
    [_("clap"), "clap", "images/clap.svg", "hc", "effect"],
    //.TRANS: sound effect
    [_("slap"), "slap", "images/slap.svg", "vibs", "effect"],
    //.TRANS: sound effect
    [_("splash"), "splash", "images/splash.svg", "hh", "effect"],
    //.TRANS: sound effect
    [_("bubbles"), "bubbles", "images/bubbles.svg", "hh", "effect"],
    //.TRANS: sound effect
    [_("raindrop"), "raindrop", "images/bubbles.svg", "hh", "effect"],
    //.TRANS: animal sound effect
    [_("cat"), "cat", "images/cat.svg", "hh", "animal"],
    //.TRANS: animal sound effect
    [_("cricket"), "cricket", "images/cricket.svg", "hh", "animal"],
    //.TRANS: animal sound effect
    [_("dog"), "dog", "images/dog.svg", "hh", "animal"],
    //.TRANS: animal sound effect
    [_("duck"), "duck", "images/duck.svg", "hh", "animal"]
];

/**
 * Array of names for various sound effect presets.
 * @constant
 * @type {Array<string>}
 */
const EFFECTSNAMES = ["duck", "dog", "cricket", "cat", "bubbles", "splash", "bottle"];

/**
 * Array of file paths for different sound samples.
 * @constant
 * @type {Array<string>}
 */
/**
 * Object containing file paths and global variable names for different sound samples.
 * @constant
 * @type {Object}
 */
const SAMPLE_INFO = {
    voice: {
        "piano": { path: "samples/piano", global: "PIANO_SAMPLE" },
        "violin": { path: "samples/violin", global: "VIOLIN_SAMPLE" },
        "viola": { path: "samples/viola", global: "VIOLA_SAMPLE" },
        "double bass": { path: "samples/doublebass", global: "DOUBLEBASS_SAMPLE" },
        "cello": { path: "samples/cello", global: "CELLO_SAMPLE" },
        "flute": { path: "samples/flute", global: "FLUTE_SAMPLE" },
        "clarinet": { path: "samples/clarinet", global: "CLARINET_SAMPLE" },
        "saxophone": { path: "samples/saxophone", global: "SAXOPHONE_SAMPLE" },
        "trumpet": { path: "samples/trumpet", global: "TRUMPET_SAMPLE" },
        "oboe": { path: "samples/oboe", global: "OBOE_SAMPLE" },
        "trombone": { path: "samples/trombone", global: "TROMBONE_SAMPLE" },
        "tuba": { path: "samples/tuba", global: "TUBA_SAMPLE" },
        "guitar": { path: "samples/guitar", global: "GUITAR_SAMPLE" },
        "acoustic guitar": { path: "samples/acguit", global: "ACOUSTIC_GUITAR_SAMPLE" },
        "bass": { path: "samples/bass", global: "BASS_SAMPLE" },
        "banjo": { path: "samples/banjo", global: "BANJO_SAMPLE" },
        "koto": { path: "samples/koto", global: "KOTO_SAMPLE" },
        "dulcimer": { path: "samples/dulcimer", global: "DULCIMER_SAMPLE" },
        "electric guitar": { path: "samples/electricguitar", global: "ELECTRICGUITAR_SAMPLE" },
        "bassoon": { path: "samples/bassoon", global: "BASSOON_SAMPLE" },
        "celeste": { path: "samples/celeste", global: "CELESTE_SAMPLE" },
        "vibraphone": { path: "samples/vibraphone", global: "VIBRAPHONE_SAMPLE" },
        "xylophone": { path: "samples/xylophone", global: "XYLOPHONE_SAMPLE" },
        "sitar": { path: "samples/sitar", global: "SITAR_SAMPLE" },
        "harmonium": { path: "samples/harmonium", global: "HARMONIUM_SAMPLE" },
        "mandolin": { path: "samples/mandolin", global: "MANDOLIN_SAMPLE" }
    },
    drum: {
        "bottle": { path: "samples/bottle", global: "BOTTLE_SAMPLE" },
        "clap": { path: "samples/clap", global: "CLAP_SAMPLE" },
        "darbuka drum": { path: "samples/darbuka", global: "DARBUKA_SAMPLE" },
        "hi hat": { path: "samples/hihat", global: "HIHAT_SAMPLE" },
        "splash": { path: "samples/splash", global: "SPLASH_SAMPLE" },
        "bubbles": { path: "samples/bubbles", global: "BUBBLES_SAMPLE" },
        "raindrop": { path: "samples/raindrop", global: "RAINDROP_SAMPLE" },
        "cow bell": { path: "samples/cowbell", global: "COWBELL_SAMPLE" },
        "dog": { path: "samples/dog", global: "DOG_SAMPLE" },
        "kick drum": { path: "samples/kick", global: "KICK_SAMPLE" },
        "tom tom": { path: "samples/tom", global: "TOM_SAMPLE" },
        "cat": { path: "samples/cat", global: "CAT_SAMPLE" },
        "crash": { path: "samples/crash", global: "CRASH_SAMPLE" },
        "duck": { path: "samples/duck", global: "DUCK_SAMPLE" },
        "snare drum": { path: "samples/snare", global: "SNARE_SAMPLE" },
        "snare hard": { path: "samples/snare_hard", global: "SNARE_HARD_SAMPLE" },
        "snare soft": { path: "samples/snare_soft", global: "SNARE_SOFT_SAMPLE" },
        "snare roll": { path: "samples/snare_roll", global: "SNARE_ROLL_SAMPLE" },
        "heavy kick": { path: "samples/heavy_kick", global: "HEAVY_KICK_SAMPLE" },
        "bass drum": { path: "samples/bassdrum", global: "BASSDRUM_SAMPLE" },
        "tom hi": { path: "samples/tom_hi", global: "TOM_HI_SAMPLE" },
        "tom mid": { path: "samples/tom_mid", global: "TOM_MID_SAMPLE" },
        "tom lo": { path: "samples/tom_lo", global: "TOM_LO_SAMPLE" },
        "floor tom": { path: "samples/floortom", global: "FLOORTOM_SAMPLE" },
        "cup drum": { path: "samples/cup", global: "CUP_SAMPLE" },
        "japanese drum": { path: "samples/japanese_drum", global: "JAPANESE_DRUM_SAMPLE" },
        "finger cymbals": { path: "samples/fingercymbal", global: "FINGERCYMBAL_SAMPLE" },
        "cymbal closed": { path: "samples/cymbal_closed", global: "CYMBAL_CLOSED_SAMPLE" },
        "cymbal open": { path: "samples/cymbal_open", global: "CYMBAL_OPEN_SAMPLE" },
        "cymbal pedal": { path: "samples/cymbal_pedal", global: "CYMBAL_PEDAL_SAMPLE" },
        "ride bell": { path: "samples/ridebell", global: "RIDEBELL_SAMPLE" },
        "sonic cowbell": { path: "samples/sonic_cowbell", global: "SONIC_COWBELL_SAMPLE" },
        "electronic soft kick": {
            path: "samples/electronic_soft_kick",
            global: "ELECTRONIC_SOFT_KICK_SAMPLE"
        },
        "electronic hollow kick": {
            path: "samples/electronic_hollow_kick",
            global: "ELECTRONIC_HOLLOW_KICK_SAMPLE"
        },
        "electronic snare": { path: "samples/electronic_snare", global: "ELECTRONIC_SNARE_SAMPLE" },
        "electronic hi snare": {
            path: "samples/electronic_hi_snare",
            global: "ELECTRONIC_HI_SNARE_SAMPLE"
        },
        "electronic cymbal": {
            path: "samples/electronic_cymbal",
            global: "ELECTRONIC_CYMBAL_SAMPLE"
        },
        "electronic triangle": {
            path: "samples/electronic_triangle",
            global: "ELECTRONIC_TRIANGLE_SAMPLE"
        },
        "electronic blip": { path: "samples/electronic_blip", global: "ELECTRONIC_BLIP_SAMPLE" },
        "electronic tick": { path: "samples/electronic_tick", global: "ELECTRONIC_TICK_SAMPLE" },
        "triangle bell": { path: "samples/triangle", global: "TRIANGLE_SAMPLE" },
        "chime": { path: "samples/chime", global: "CHIME_SAMPLE" },
        "gong": { path: "samples/gong", global: "GONG_SAMPLE" },
        "clang": { path: "samples/clang", global: "CLANG_SAMPLE" },
        "slap": { path: "samples/slap", global: "SLAP_SAMPLE" },
        "cricket": { path: "samples/cricket", global: "CRICKET_SAMPLE" }
    }
};

/**
 * Array of file paths for different sound samples.
 * @constant
 * @type {Array<string>}
 */
const SOUNDSAMPLESDEFINES = Object.values(SAMPLE_INFO.voice)
    .map(s => s.path)
    .concat(Object.values(SAMPLE_INFO.drum).map(s => s.path));

// Some samples have a default volume other than 50 (See #1697)
/**
 * Default volume settings for different synth instruments.
 * @constant
 * @type {Object.<string, number>}
 */
const DEFAULTSYNTHVOLUME = {
    "flute": 90,
    "electronic synth": 90,
    "piano": 100,
    "viola": 20,
    "violin": 20,
    "banjo": 90,
    "koto": 70,
    "kick drum": 100,
    "tom tom": 100,
    "floor tom": 100,
    "bass drum": 100,
    "cup drum": 100,
    "darbuka drum": 100,
    "hi hat": 100,
    "ride bell": 100,
    "cow bell": 100,
    "triangle bell": 60,
    "finger cymbals": 70,
    "chime": 90,
    "gong": 70,
    "clang": 70,
    "crash": 90,
    "clap": 90,
    "slap": 60,
    "vibraphone": 100,
    "xylophone": 100,
    "japanese drum": 90,
    "sitar": 100,
    "harmonium": 100,
    "mandolin": 100,
    "heavy kick": 100,
    "snare hard": 100,
    "snare soft": 100,
    "snare roll": 100,
    "tom hi": 100,
    "tom mid": 100,
    "tom lo": 100,
    "cymbal closed": 100,
    "cymbal open": 90,
    "cymbal pedal": 90,
    "sonic cowbell": 100,
    "electronic soft kick": 100,
    "electronic hollow kick": 100,
    "electronic snare": 100,
    "electronic hi snare": 100,
    "electronic cymbal": 90,
    "electronic triangle": 100,
    "electronic blip": 100,
    "electronic tick": 100
};

/**
 * The sample has a pitch which is subsequently transposed.
 * This object defines the starting pitch number for different samples.
 * @constant
 * @type {Object.<string, [string, number]>}
 */
const SAMPLECENTERNO = {
    "piano": ["C4", 39], // pitchToNumber('C', 4, 'C Major')],
    "violin": ["C5", 51], // pitchToNumber('C', 5, 'C Major')],
    "cello": ["C3", 27], // pitchToNumber('C', 3, 'C Major')],
    "bass": ["C3", 27], // pitchToNumber('C', 2, 'C Major')],
    "guitar": ["C4", 39], // pitchToNumber('C', 4, 'C Major')],
    "acoustic guitar": ["C4", 39], // pitchToNumber('C', 4, 'C Major')],
    "flute": ["F#5", 57], // pitchToNumber('F#', 57, 'C Major')],
    "saxophone": ["C5", 51], // pitchToNumber('C', 5, 'C Major')],
    "clarinet": ["C4", 39], // pitchToNumber('C', 4, 'C Major')],
    "tuba": ["C4", 39], // pitchToNumber('C', 4, 'C Major')],
    "trumpet": ["C3", 27], // pitchToNumber('C', 3, 'C Major')],
    "oboe": ["C4", 39], // pitchToNumber('C', 3, 'C Major')],
    "trombone": ["C3", 27], // pitchToNumber('C', 3, 'C Major')],
    "banjo": ["C6", 63], // pitchToNumber('C', 6, 'C Major')],
    "koto": ["C5", 51], // pitchToNumber('C', 5, 'C Major')],
    "dulcimer": ["C4", 39], // pitchToNumber('C', 4, 'C Major')],
    "electric guitar": ["C3", 27], // pitchToNumber('C', 3, 'C Major')],
    "bassoon": ["D4", 41], // pitchToNumber('D', 4, 'D Major')],
    "celeste": ["C3", 27], // pitchToNumber('C', 3, 'C Major')],
    "vibraphone": ["C5", 51], // pitchToNumber('C', 5, 'C Major')],
    "xylophone": ["C4", 39], // pitchToNumber('C', 4, 'C Major')],
    "viola": ["D4", 53], // pitchToNumber('D', 4, 'D Major')],
    "double bass": ["C4", 39], // pitchToNumber('C', 4, 'C Major')],
    "sitar": ["C4", 39], // pitchToNumber('C', 4, 'C Major')]
    "harmonium": ["C4", 39] // pitchToNumber('C', 4, 'C Major')]
};

/**
 * The sample has multiple pitch which is subsequently transposed.
 * This object defines the starting pitch for different samples.
 * @constant
 * @type {Object.<string, Array<string>>}
 */
const MULTIPITCH = {
    mandolin: ["A4", "A5", "A6"]
};

/**
 * Array to store custom samples.
 * @constant
 * @type {Array}
 */
const CUSTOMSAMPLES = [];

const MULTISAMPLE_LIMITS = Object.freeze({
    samples: 16,
    fileBytes: 1000000,
    totalBytes: 8000000,
    decodedBytes: 32 * 1024 * 1024,
    combinedDecodedBytes: 64 * 1024 * 1024,
    loadTimeout: 30000
});
let nextMultisampleId = 0;

/**
 * Validates a complete instrument and copies its serializable recording metadata.
 * Roots use Tone's MIDI convention, independently of the legacy sample converter.
 * @param {object} instrument - Versioned multisample descriptor.
 * @param {WeakMap} [snapshots] - One execution's validated descriptors. Edits replace the whole value.
 * @returns {object} Validated snapshot, including normalized scientific roots.
 */
function validateMultisample(instrument, snapshots) {
    const cached = snapshots?.get(instrument);
    if (cached) return cached;
    if (
        !instrument ||
        Object.keys(instrument).some(
            key => !["type", "version", "name", "samples"].includes(key)
        ) ||
        instrument.type !== "multisample" ||
        instrument.version !== 1 ||
        typeof instrument.name !== "string" ||
        !instrument.name.trim() ||
        !Array.isArray(instrument.samples) ||
        instrument.samples.length === 0 ||
        instrument.samples.length > MULTISAMPLE_LIMITS.samples
    ) {
        throw new Error(_("Invalid multisample instrument."));
    }

    const roots = new Set();
    let totalBytes = 0;
    const samples = Array.from(instrument.samples, sample => {
        if (
            !sample ||
            Object.keys(sample).some(key => !["name", "root", "data"].includes(key)) ||
            typeof sample.name !== "string" ||
            !sample.name.trim() ||
            typeof sample.root !== "string" ||
            typeof sample.data !== "string"
        ) {
            throw new Error(_("Each recording needs a filename, root pitch, and WAV data."));
        }

        const root = normalizeNoteAccidentals(sample.root);
        if (/^[v^]/.test(sample.root) || !/^[A-G](?:#{1,2}|b{1,2}|x)?[1-8]$/.test(root)) {
            throw new Error(_("Recording roots must be notes in octaves 1 through 8."));
        }
        const midi = Tone.Frequency(root).toMidi();
        if (!Number.isInteger(midi) || midi < 24 || midi > 119) {
            throw new Error(_("Recording roots must be between C1 and B8."));
        }
        if (roots.has(midi)) {
            throw new Error(_("Recordings must have different root pitches."));
        }
        roots.add(midi);

        const audio =
            /^data:audio\/(?:wav|wave|x-wav|x-pn-wav|vnd\.wave);base64,([A-Za-z0-9+/]+={0,2})$/i.exec(
                sample.data
            );
        if (!audio || audio[1].length % 4 !== 0) {
            throw new Error(_("Recordings must contain embedded WAV audio."));
        }
        const bytes = (audio[1].length / 4) * 3 - (audio[1].match(/=+$/)?.[0].length || 0);
        totalBytes += bytes;
        if (bytes > MULTISAMPLE_LIMITS.fileBytes || totalBytes > MULTISAMPLE_LIMITS.totalBytes) {
            throw new Error(_("Multisample audio exceeds the file or instrument size limit."));
        }
        const header = atob(audio[1].slice(0, 16));
        if (header.slice(0, 4) !== "RIFF" || header.slice(8, 12) !== "WAVE") {
            throw new Error(_("Recordings must contain embedded WAV audio."));
        }
        return { name: sample.name, root, data: sample.data };
    });

    const snapshot = { type: "multisample", version: 1, name: instrument.name.trim(), samples };
    snapshots?.set(instrument, snapshot);
    return snapshot;
}

/**
 * Array of percussion instruments.
 * @constant
 * @type {Array<string>}
 */
const percussionInstruments = ["koto", "banjo", "dulcimer", "xylophone", "celeste"];

/**
 * Array of string instruments.
 * @constant
 * @type {Array<string>}
 */
const stringInstruments = [
    "piano",
    "harmonium",
    "sitar",
    "guitar",
    "acoustic guitar",
    "electric guitar"
];
/**
 * Validates and sets parameters for an instrument.
 * @function
 * @param {Object} defaultParams - The default parameters for the instrument.
 * @param {Object} params - The parameters to be set for the instrument.
 * @returns {Object} - The validated and set parameters.
 */
const validateAndSetParams = (defaultParams, params) => {
    if (defaultParams && defaultParams !== null && params && params !== undefined) {
        for (const key in defaultParams) {
            if (key in params && params[key] !== undefined) defaultParams[key] = params[key];
        }
    }

    return defaultParams;
};

// This object contains mapping between instrument name and
// corresponding synth object.  The instrument name is the one that
// the user sets in the "Timbre" clamp and uses in the "Set Timbre"
// clamp; There is one instrument dictionary per turtle.
/**
 * Object containing mapping between turtle ID and instrument dictionaries.
 * @type {Object.<number, Object>}
 */
const instruments = { 0: {} };

/**
 * Object containing mapping between instrument name and its source.
 * @type {Object.<string, [number, string]>}
 * e.g. instrumentsSource['kick drum'] = [1, 'kick drum']
 */
const instrumentsSource = {};

// Tracks the effect chain currently attached to each synth's output.
// Ownership belongs to the latest chain so cleanup never leaves a synth wired
// to a disposed node and targeted disconnect() preserves external analyser taps.
const _activeEffectChain = new WeakMap();

// The output each synth should play into, as last set by routeInstrument().
const _routedOutput = new WeakMap();

// Resolves true once a URL sample's own buffer has loaded, false if it failed.
// Waiting on this instead of Tone's global download queue means an unrelated
// failing or stalled download cannot drop or delay this sample.
const _sampleReady = new WeakMap();

/**
 * Object containing effects associated with instruments in the timbre widget.
 * @type {Object.<number, Object>}
 */
const instrumentsEffects = { 0: {} };

/**
 * Object containing filters associated with instruments in the timbre widget.
 * @type {Object.<number, Object>}
 */
const instrumentsFilters = { 0: {} };

/**
 * Transport wrapper — isolates Tone.Transport behind a stable interface.
 * All timing/scheduling operations should go through this object so that
 * Tone.js remains a swappable implementation detail of synthutils.js.
 */
const transport = {
    get isAvailable() {
        return typeof Tone !== "undefined" && Tone.Transport;
    },
    get isClockRunning() {
        return (
            this.isAvailable &&
            typeof Tone.context !== "undefined" &&
            Tone.context.state === "running" &&
            Tone.Transport.state === "started"
        );
    },
    start() {
        if (this.isAvailable) Tone.Transport.start();
    },
    stop() {
        if (this.isAvailable) Tone.Transport.stop();
    },
    cancel() {
        if (this.isAvailable && typeof Tone.Transport.cancel === "function") {
            Tone.Transport.cancel();
        }
    },
    clear(id) {
        if (this.isAvailable && typeof Tone.Transport.clear === "function") {
            Tone.Transport.clear(id);
        }
    },
    schedule(callback, time) {
        if (this.isAvailable && typeof Tone.Transport.schedule === "function") {
            return Tone.Transport.schedule(callback, time);
        }
        return null;
    },
    get seconds() {
        if (this.isAvailable) return Tone.Transport.seconds;
        return 0;
    },
    set seconds(v) {
        if (this.isAvailable) Tone.Transport.seconds = v;
    },
    getSecondsAtTime(time) {
        if (this.isAvailable && typeof Tone.Transport.getSecondsAtTime === "function") {
            return Tone.Transport.getSecondsAtTime(time);
        }
        return this.seconds;
    }
};

/**
 * Class responsible for loading and managing audio samples (Tone.js samplers).
 */
class SampleLoader {
    constructor() {
        this.samples = null;
        // Loads still in flight, by sample name, so concurrent callers share one.
        this._pendingLoads = {};
    }

    initStructures() {
        if (this.samples === null) {
            this.samples = { voice: {}, drum: {} };
            // Pre-populate with null to indicate they exist as valid instruments but are not loaded
            for (const type in SAMPLE_INFO) {
                for (const name in SAMPLE_INFO[type]) {
                    this.samples[type][name] = null;
                }
            }
            this.samples.voice["empty"] = () => null;
        }
    }

    loadSampleAsync(sampleName) {
        this.initStructures();
        if (this._pendingLoads[sampleName]) {
            return this._pendingLoads[sampleName];
        }

        const promise = new Promise((resolve, reject) => {
            let found = false;
            let sampleType = null;
            let sampleInfo = null;

            // Find the sample info
            for (const type in SAMPLE_INFO) {
                if (SAMPLE_INFO[type][sampleName]) {
                    sampleType = type;
                    sampleInfo = SAMPLE_INFO[type][sampleName];
                    found = true;
                    break;
                }
            }

            if (!found) {
                // If not found in SAMPLE_INFO, it might be a built-in or custom synth, so we resolve immediately
                resolve();
                return;
            }

            if (this.samples[sampleType][sampleName] !== null) {
                // Already loaded
                resolve();
                return;
            }

            // Load the sample module using require
            requirejs(
                [sampleInfo.path],
                () => {
                    try {
                        const sampleData = window[sampleInfo.global];
                        if (sampleData) {
                            this.samples[sampleType][sampleName] = sampleData();
                            resolve();
                        } else {
                            console.error(
                                `Global variable ${sampleInfo.global} not found for sample ${sampleName}`
                            );
                            reject(`Sample global not found: ${sampleName}`);
                        }
                    } catch (e) {
                        console.error(`Error processing sample ${sampleName}:`, e);
                        reject(e);
                    }
                },
                err => {
                    console.error(`Failed to load sample module for ${sampleName}:`, err);
                    reject(err);
                }
            );
        });

        this._pendingLoads[sampleName] = promise;
        const settle = () => {
            if (this._pendingLoads[sampleName] === promise) {
                delete this._pendingLoads[sampleName];
            }
        };
        promise.then(settle, settle);
        return promise;
    }

    async preloadProject(blockList) {
        if (!blockList || !Array.isArray(blockList)) {
            return;
        }

        const instrumentsToLoad = new Set();

        // Known instrument block names
        const instrumentBlockNames = ["settimbre", "setinstrument", "timbre", "instrument"];

        // Scan blocks for instrument references
        for (const block of blockList) {
            if (!Array.isArray(block) || block.length < 2) continue;

            const blockName = block[1];

            // Check if this is an instrument-setting block
            if (instrumentBlockNames.includes(blockName)) {
                // The instrument name is usually in a connected block
                // Check the connections for potential instrument names
                const connections = block[4];
                if (Array.isArray(connections)) {
                    for (const connIdx of connections) {
                        if (connIdx !== null && blockList[connIdx]) {
                            const connBlock = blockList[connIdx];
                            // Check if it's a text/value block with an instrument name
                            if (Array.isArray(connBlock) && connBlock.length > 1) {
                                const value = connBlock[1];
                                // Check if this value is a known instrument
                                if (typeof value === "string") {
                                    // Check voice samples
                                    if (SAMPLE_INFO.voice && SAMPLE_INFO.voice[value]) {
                                        instrumentsToLoad.add(value);
                                    }
                                    // Check drum samples
                                    if (SAMPLE_INFO.drum && SAMPLE_INFO.drum[value]) {
                                        instrumentsToLoad.add(value);
                                    }
                                }
                            }
                        }
                    }
                }
            }

            // Also check if the block name itself is an instrument
            if (typeof blockName === "string") {
                if (SAMPLE_INFO.voice && SAMPLE_INFO.voice[blockName]) {
                    instrumentsToLoad.add(blockName);
                }
                if (SAMPLE_INFO.drum && SAMPLE_INFO.drum[blockName]) {
                    instrumentsToLoad.add(blockName);
                }
            }
        }

        // Preload all found instruments in parallel
        if (instrumentsToLoad.size > 0) {
            console.debug(
                `Preloading ${instrumentsToLoad.size} instruments:`,
                Array.from(instrumentsToLoad)
            );
            const loadPromises = Array.from(instrumentsToLoad).map(name =>
                this.loadSampleAsync(name).catch(err => {
                    console.warn(`Failed to preload sample ${name}:`, err);
                })
            );
            await Promise.all(loadPromises);
            console.debug("Project samples preloaded successfully");
        }
    }
}

/**
 * Encodes decoded audio as a 16-bit PCM WAV file. Browsers can't record WAV
 * directly (MediaRecorder gives WebM or Ogg), so "Save as WAV" records in the
 * browser's own format, decodes it, and writes the samples out with this.
 * @param {AudioBuffer} audioBuffer - Decoded audio (numberOfChannels, length,
 *     sampleRate, getChannelData).
 * @returns {ArrayBuffer} The bytes of the WAV file.
 */
function audioBufferToWav(audioBuffer) {
    const channels = audioBuffer.numberOfChannels;
    const frames = audioBuffer.length;
    const sampleRate = audioBuffer.sampleRate;
    const dataSize = frames * channels * 2;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);
    const writeString = (offset, text) => {
        for (let i = 0; i < text.length; i++) {
            view.setUint8(offset + i, text.charCodeAt(i));
        }
    };

    writeString(0, "RIFF");
    view.setUint32(4, 36 + dataSize, true);
    writeString(8, "WAVE");
    writeString(12, "fmt ");
    view.setUint32(16, 16, true); // fmt chunk size
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, channels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * channels * 2, true); // byte rate
    view.setUint16(32, channels * 2, true); // block align
    view.setUint16(34, 16, true); // bits per sample
    writeString(36, "data");
    view.setUint32(40, dataSize, true);

    const channelData = [];
    for (let c = 0; c < channels; c++) {
        channelData.push(audioBuffer.getChannelData(c));
    }
    let offset = 44;
    for (let i = 0; i < frames; i++) {
        for (let c = 0; c < channels; c++) {
            const sample = Math.max(-1, Math.min(1, channelData[c][i]));
            view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
            offset += 2;
        }
    }
    return buffer;
}

/**
 * Calculates the calibrated volume in decibels for a given instrument and volume level.
 * As per #1697, adjusts the volume for instruments defined in DEFAULTSYNTHVOLUME.
 * @param {string} instrumentName - The name of the instrument.
 * @param {number} volume - The volume level (0 to 100).
 * @param {Function} [resolveFn] - Optional resolver function for instrument names.
 * @returns {number} The volume level in decibels.
 */
function calculateInstrumentVolumeDb(instrumentName, volume, resolveFn) {
    if (typeof resolveFn === "function") {
        instrumentName = resolveFn(instrumentName);
    }
    // guard invalid UI/programmatic input (audio boundary safety)
    volume = clampNumber(volume, 0, 100);

    let nv;
    if (Object.hasOwn(DEFAULTSYNTHVOLUME, instrumentName)) {
        const sv = DEFAULTSYNTHVOLUME[instrumentName];
        if (volume > 50) {
            const d = 100 - sv;
            nv = ((volume - 50) / 50) * d + sv;
        } else {
            nv = (volume / 50) * sv;
        }
    } else {
        nv = volume;
    }

    const gain = Math.max(0.0001, nv / 100);
    return Tone.gainToDb(gain);
}

function logRecordingDebug(...args) {
    if (typeof debugLog === "function") debugLog(...args);
}

/**
 * Synth constructor function.
 * @constructor
 */
function Synth() {
    // Isolate synth functions here.
    /**
     * Built-in synth types.
     * @type {Object.<string, number>}
     */
    const BUILTIN_SYNTHS = {
        "sine": 1,
        "triangle": 1,
        "sawtooth": 1,
        "square": 1,
        "pluck": 1,
        "noise1": 1,
        "noise2": 1,
        "noise3": 1,
        "poly": 1,
        "simple 1": 1,
        "simple 2": 1,
        "simple 3": 1,
        "simple 4": 1,
        "custom": 1
    };
    /**
     * Custom synth types.
     * @type {Object.<string, number>}
     */
    const CUSTOM_SYNTHS = {
        amsynth: 1,
        fmsynth: 1,
        duosynth: 1
    };

    // Using Tone.js
    // this.tone = new Tone();
    this.tone = null;
    this.transport = transport;
    const ownedInstruments = new Map();
    const _trackOwnedInstrument = (turtle, instrumentName, synthNode) => {
        if (synthNode) {
            ownedInstruments.set(`${turtle}\0${instrumentName}`, synthNode);
        }
    };

    // Expose the audio-context unlock so the play button can call it while
    // the browser still considers the click a user gesture.
    this.startAudio = () => {
        if (Tone.context.state !== "running") {
            return Tone.start();
        }
        return Promise.resolve();
    };

    Tone.Buffer.onload = () => {
        console.debug("sample loaded");
    };

    /**
     * The loader responsible for initializing and fetching sample synths.
     * @type {SampleLoader}
     */
    this.sampleLoader = new SampleLoader();

    const multisamples = new Map();
    // A source can serve multiple destinations. Index each live preparation by
    // destination so ordinary notes never scan the project's instrument banks.
    const destinations = new Map();
    let multisampleNames = new WeakMap();

    let multisampleBytes = 0;
    // Retained PCM only; native decoders and encoded project data are not counted.
    Object.defineProperty(this, "multisampleBytes", { get: () => multisampleBytes });
    const loadKey = (turtle, name) => JSON.stringify([String(turtle), name]);
    const multisampleOwner = (turtle, name) => {
        if (!destinations.size) return null;
        const entry = destinations.get(loadKey(turtle, name));
        return entry?.isLive() ? entry : null;
    };
    const releaseAudio = entry => {
        destinations.delete(loadKey(entry.turtle, entry.instrumentName));
        entry.roots = null;
        multisampleBytes -= entry.bytes;
        entry.bytes = 0;
    };

    /**
     * Registers a detached descriptor snapshot, without decoding or changing timbre.
     * Edits must supply a new descriptor object; names are only display metadata.
     * @param {object} instrument - Complete multisample descriptor.
     * @param {Function} isCurrent - Whether the saved owner and run remain current.
     * @param {Function} [onError] - Owning run's whole-run playback failure handler.
     * @param {WeakMap} [snapshots] - Validated descriptors for this execution.
     * @returns {string} Session-only instrument handle.
     */
    this.registerMultisample = (instrument, isCurrent = () => true, onError, snapshots) => {
        const existing = multisampleNames.get(instrument);
        if (existing) return existing;
        const descriptor = validateMultisample(instrument, snapshots);
        let name;
        do {
            name = "multisample_" + ++nextMultisampleId;
        } while (
            multisamples.has(name) ||
            name in instrumentsSource ||
            Object.values(instruments).some(table => name in table)
        );
        multisampleNames.set(instrument, name);
        multisamples.set(name, { descriptor, isCurrent, onError, loads: new Map() });
        return name;
    };

    this.isMultisampleAlias = name => multisamples.has(name);

    /** Release a detached editor preparation and its descriptor registration. */
    this.unregisterMultisample = instrument => {
        const name = multisampleNames.get(instrument);
        const source = multisamples.get(name);
        if (!source) return;
        for (const entry of source.loads.values()) {
            this.releaseMultisample(entry.turtle, entry.instrumentName, name);
        }
        multisamples.delete(name);
        multisampleNames.delete(instrument);
    };

    /** Release only feature owners, leaving legacy instruments and routing intact. */
    this.releaseMultisamples = () => {
        for (const [name, source] of multisamples) {
            for (const entry of source.loads.values()) {
                this.releaseMultisample(entry.turtle, entry.instrumentName, name);
            }
        }
        multisamples.clear();
        multisampleNames = new WeakMap();
    };

    /** Returns a live, completely prepared descriptor/turtle alias without loading. */
    this.getPreparedMultisample = (turtle, instrument) => {
        const name = multisampleNames.get(instrument);
        const entry = multisamples.get(name)?.loads.get(loadKey(turtle, name));
        return entry?.sampler && entry.isLive() ? name : null;
    };

    /** Display metadata for a live owned alias, never inferred from a name prefix. */
    this.getMultisampleName = (turtle, name) => multisampleOwner(turtle, name)?.name ?? null;

    /** End-time bound only: include both nearest candidates; Tone alone selects audio. */
    this.getMultisampleDuration = (turtle, name, pitch) => {
        const entry = multisampleOwner(turtle, name);
        if (!entry?.sampler) return null;
        const target = Tone.Frequency(pitch);
        const midi = target.toMidi();
        const distance = Math.min(...entry.durations.map(sample => Math.abs(sample.midi - midi)));
        return Math.max(
            ...entry.durations
                .filter(sample => Math.abs(sample.midi - midi) === distance)
                .map(
                    sample =>
                        (sample.duration * (440 * Math.pow(2, (sample.midi - 69) / 12))) /
                        target.toFrequency()
                )
        );
    };

    /** Releases one preparation/ready owner, including a dedicated preview owner. */
    this.releaseMultisample = (turtle, instrumentName, sourceName = instrumentName) => {
        const source = multisamples.get(sourceName);
        const key = loadKey(turtle, instrumentName);
        const entry = source?.loads.get(key);
        if (!entry) return;
        if (entry.cancel) {
            entry.cancel();
        } else {
            source.loads.delete(key);
            releaseAudio(entry);
            const sampler = entry.sampler;
            entry.sampler = null;
            if (instruments[turtle]?.[instrumentName] === sampler) {
                delete instruments[turtle][instrumentName];
            }
            sampler.dispose();
        }
        if (
            instrumentsSource[instrumentName]?.[0] === 2 &&
            instrumentsSource[instrumentName][1] === sourceName &&
            ![...source.loads.values()].some(owner => owner.instrumentName === instrumentName)
        ) {
            delete instrumentsSource[instrumentName];
        }
    };

    /**
     * Decodes sequentially and publishes one sampler only after every root is ready.
     * Pending and completed loads are shared by callers for the same turtle/alias.
     * @param {number|string} turtle - Turtle identifier.
     * @param {string} instrumentName - Instrument table key.
     * @param {string} sourceName - Registered multisample handle.
     * @returns {Promise<Tone.Sampler>} Ready sampler.
     */
    const loadMultisample = (turtle, instrumentName, sourceName) => {
        const source = multisamples.get(sourceName);
        const key = loadKey(turtle, instrumentName);
        if (!source.isCurrent()) {
            return Promise.reject(new DOMException("Multisample load cancelled", "AbortError"));
        }
        const previous = source.loads.get(key);
        if (previous?.isLive()) return previous.promise;
        if (previous) this.releaseMultisample(turtle, instrumentName, sourceName);
        if (instruments[turtle]?.[instrumentName] || destinations.has(key)) {
            return Promise.reject(
                new Error(_("Instrument destination is already in use:") + " " + instrumentName)
            );
        }

        const epoch = this._instrumentEpoch;
        const entry = {
            turtle,
            instrumentName,
            sourceName,
            name: source.descriptor.name,
            onError: source.onError,
            roots: {},
            bytes: 0,
            durations: [],
            sampler: null,
            promise: null,
            cancel: null,
            isLive: () =>
                source.isCurrent() &&
                this._instrumentEpoch === epoch &&
                source.loads.get(key) === entry &&
                (!entry.sampler || instruments[turtle]?.[instrumentName] === entry.sampler)
        };
        source.loads.set(key, entry);
        destinations.set(key, entry);
        entry.promise = new Promise((resolve, reject) => {
            let settled = false;
            const fail = error => {
                if (settled) return;
                settled = true;
                clearTimeout(timeout);
                entry.cancel = null;
                source.loads.delete(key);
                releaseAudio(entry);
                reject(error);
            };
            const timeout = setTimeout(
                () =>
                    fail(
                        new Error(
                            _("Multisample audio loading timed out:") + " " + source.descriptor.name
                        )
                    ),
                MULTISAMPLE_LIMITS.loadTimeout
            );
            entry.cancel = () => fail(new DOMException("Multisample load cancelled", "AbortError"));

            const prepare = async () => {
                for (const [sampleIndex, sample] of source.descriptor.samples.entries()) {
                    const recordingError = message => {
                        const error = new Error(
                            message + " " + source.descriptor.name + " / " + sample.name
                        );
                        error.sampleIndex = sampleIndex;
                        return error;
                    };
                    let audio;
                    try {
                        audio = await Tone.ToneAudioBuffer.load(sample.data);
                    } catch {
                        throw recordingError(_("Unable to decode recording:"));
                    }
                    if (!entry.isLive()) {
                        entry.cancel?.();
                        return;
                    }
                    if (!audio || audio.length <= 0 || audio.numberOfChannels <= 0) {
                        throw recordingError(_("The recording contains no audio:"));
                    }
                    const bytes = audio.length * audio.numberOfChannels * 4;
                    // Admission is synchronous so concurrent owners see the current total.
                    if (
                        entry.bytes + bytes > MULTISAMPLE_LIMITS.decodedBytes ||
                        multisampleBytes + bytes > MULTISAMPLE_LIMITS.combinedDecodedBytes
                    ) {
                        throw recordingError(
                            _("Decoded multisample audio exceeds the memory limit:")
                        );
                    }
                    entry.bytes += bytes;
                    multisampleBytes += bytes;
                    entry.durations.push({
                        midi: Tone.Frequency(sample.root).toMidi(),
                        duration: audio.duration
                    });
                    entry.roots[sample.root] = audio;
                    audio = null;
                }
                if (!entry.isLive()) {
                    entry.cancel?.();
                    return;
                }
                const sampler = new Tone.Sampler(entry.roots);
                instruments[turtle] ||= {};
                instruments[turtle][instrumentName] = sampler;
                if (
                    !instrumentsSource[instrumentName] ||
                    (instrumentsSource[instrumentName][0] === 2 &&
                        multisamples.has(instrumentsSource[instrumentName][1]))
                ) {
                    instrumentsSource[instrumentName] = [2, sourceName];
                }
                entry.sampler = sampler;
                entry.roots = null;
                settled = true;
                clearTimeout(timeout);
                entry.cancel = null;
                resolve(sampler);
            };
            prepare().catch(fail);
        });
        return entry.promise;
    };

    // Define a getter/setter for backward compatibility with Synth instance state
    Object.defineProperty(this, "samples", {
        get: () => this.sampleLoader.samples,
        set: val => {
            this.sampleLoader.samples = val;
        }
    });

    /**
     * Suffix for sample names.
     * @type {string}
     */
    this.samplesuffix = "_SAMPLE";
    /**
     * Manifest for sample loading.
     * @type {Object}
     */
    this.samplesManifest = null;
    /**
     * Flag to track changes in temperament.
     * @type {boolean}
     */
    this.changeInTemperament = false;
    /**
     * Current temperament.
     * @type {string}
     */
    this.inTemperament = "equal";
    /**
     * Starting pitch note.
     * @type {string}
     */
    this.startingPitch = "C4";
    /**
     * Frequencies of notes in the current temperament.
     * @type {Object.<string, [number, number]>}
     */
    this.noteFrequencies = {};
    /**
     * Function to initialize a new Tone.js instance.
     * @function
     */
    this.newTone = () => {
        this.tone = Tone;
    };

    /**
     * Function to get the current temperament.
     * @function
     * @returns {string} - The current temperament.
     */
    this.whichTemperament = () => {
        return this.inTemperament;
    };
    /**
     * Function to handle temperament changes.
     * @function
     * @param {string} temperament - The new temperament.
     * @param {string} startingPitch - The starting pitch note.
     */
    this.temperamentChanged = (temperament, startingPitch) => {
        let startPitch = startingPitch;
        const t = getTemperament(temperament);
        if (!t) {
            console.error("Temperament not found: " + temperament);
            return;
        }
        const parsed = parseNoteString(startPitch);
        const number = pitchToNumber(parsed[0], parsed[1], "C major");
        const startPitchObj = numberToPitch(number);
        startPitch = (startPitchObj[0] + startPitchObj[1]).toString();

        if (
            startPitch.substring(1, startPitch.length - 1) === FLAT ||
            startPitch.substring(1, startPitch.length - 1) === "b"
        ) {
            startPitch = startPitch.replace(FLAT, "b");
        } else if (
            startPitch.substring(1, startPitch.length - 1) === SHARP ||
            startPitch.substring(1, startPitch.length - 1) === "#"
        ) {
            startPitch = startPitch.replace(SHARP, "#");
        }

        let frequency;
        const usesRatioTable = t && !t.isEDO && t.noteLabels && t.ratios;
        if (usesRatioTable) {
            // For JI/Pythagorean: compute from A0 reference, not 12-EDO Tone.Frequency
            const startParsed = parseNoteString(startingPitch);
            frequency = pitchToFrequency(startParsed[0], startParsed[1], 0, "C major", temperament);
        } else if (
            (t && Number.isFinite(Number(t.octaveRatio)) && Number(t.octaveRatio) !== 2) ||
            (typeof getOctaveRatio === "function" && getOctaveRatio() !== 2)
        ) {
            // Non-octave or stretched period: compute via pitchToFrequency to honor powerBase
            const startParsed = parseNoteString(startingPitch);
            frequency = pitchToFrequency(startParsed[0], startParsed[1], 0, "C major", temperament);
        } else {
            frequency = Tone.Frequency(startPitch).toFrequency();
        }

        const startParsed = parseNoteString(startingPitch);
        this.noteFrequencies = {
            // note: [octave, Frequency]
            [startParsed[0]]: [startParsed[1], frequency]
        };

        // EDO temperaments compute frequencies via pitchToFrequency directly
        // and never use noteFrequencies, so skip building the table.
        // This also avoids crashing on microtonal interval names (e.g. "mid 2")
        // that exist in the temperament definition but not in INTERVALVALUES.
        if (t && (t.isEDO || isEquallyTempered(temperament))) {
            this.changeInTemperament = false;
            return;
        }

        for (const interval in t) {
            if (
                interval !== "pitchNumber" &&
                interval !== "interval" &&
                interval !== "octave" &&
                interval !== "isEDO" &&
                interval !== "edo" &&
                interval !== "name" &&
                interval !== "description" &&
                interval !== "noteLabels" &&
                interval !== "ratios" &&
                interval !== "octaveRatio" &&
                interval !== "generator"
            ) {
                let noteInfo;
                let ratio;
                if (!isNaN(interval)) {
                    const val = t[interval];
                    if (Array.isArray(val) && val.length >= 3) {
                        noteInfo = [val[1], val[2]];
                        ratio = val[0];
                    } else {
                        continue;
                    }
                } else if (typeof t[interval] === "number") {
                    noteInfo = getNoteFromInterval(startingPitch, interval);
                    ratio = t[interval];
                } else if (
                    t[interval] &&
                    typeof t[interval] === "object" &&
                    typeof t[interval].ratio === "number"
                ) {
                    noteInfo = getNoteFromInterval(startingPitch, interval);
                    ratio = t[interval].ratio;
                } else {
                    continue;
                }
                this.noteFrequencies[noteInfo[0]] = [noteInfo[1], ratio * frequency];
            }
        }

        for (const key in this.noteFrequencies) {
            let note;
            if (key.substring(1, key.length) === FLAT || key.substring(1, key.length) === "b") {
                note = key.substring(0, 1) + "" + "b";
                this.noteFrequencies[note] = this.noteFrequencies[key];

                if (note !== key) {
                    delete this.noteFrequencies[key];
                }
            } else if (
                key.substring(1, key.length) === SHARP ||
                key.substring(1, key.length) === "#"
            ) {
                note = key.substring(0, 1) + "" + "#";
                this.noteFrequencies[note] = this.noteFrequencies[key];

                if (note !== key) {
                    delete this.noteFrequencies[key];
                }
            }
        }

        // The tonic comes from a ratio table rooted on C, but the scale is built from it in
        // pure intervals. Where the table has a wolf (just intonation's D to A is 40/27, not
        // 3/2), that moves A, and every other note with it, off the table's A4 = 440 Hz.
        const a = this.noteFrequencies["A"];
        if (usesRatioTable && a) {
            const scale = pitchToFrequency("A", a[0], 0, "C major", temperament) / a[1];
            for (const note in this.noteFrequencies) {
                const [octave, noteFrequency] = this.noteFrequencies[note];
                this.noteFrequencies[note] = [octave, noteFrequency * scale];
            }
        }

        this.changeInTemperament = false;
    };
    /**
     * Function to get the frequency of notes.
     * @function
     * @param {string|number|string[]} notes - The notes to get frequencies for.
     * @param {boolean} changeInTemperament - Whether there is a change in temperament.
     * @returns {number|number[]} - The frequency or frequencies.
     */
    this.getFrequency = (notes, changeInTemperament) => {
        return this._getFrequency(notes, changeInTemperament);
    };
    /**
     * Internal function to get the frequency of notes.
     * @function
     * @param {string|number|string[]} notes - The notes to get frequencies for.
     * @param {boolean} changeInTemperament - Whether there is a change in temperament.
     * @param {string} temperament - The temperament to use.
     * @returns {number|number[]} - The frequency or frequencies.
     * @private
     */
    this._getFrequency = (notes, changeInTemperament, temperament) => {
        if (changeInTemperament) {
            if (temperament === undefined) {
                this.temperamentChanged(this.inTemperament, this.startingPitch);
            } else {
                //To get frequencies in Temperament Widget.
                this.temperamentChanged(temperament, this.startingPitch);
            }
            Singer.clearPitchToFrequencyCache();
        }

        if (this.inTemperament === "equal") {
            if (typeof notes === "string") {
                const parsed = parseNoteString(notes);
                return pitchToFrequency(parsed[0], parsed[1], 0, "c major");
            } else if (typeof notes === "number") {
                return notes;
            } else {
                const results = [];
                for (let i = 0; i < notes.length; i++) {
                    if (typeof notes[i] === "string") {
                        const parsed = parseNoteString(notes[i]);
                        results.push(pitchToFrequency(parsed[0], parsed[1], 0, "c major"));
                    } else {
                        results.push(notes[i]);
                    }
                }
                return results;
            }
        }

        const t = getTemperament(this.inTemperament);
        // An equally tempered custom temperament is tuned up from its starting
        // pitch, not from A4 = 440 Hz like the built-in EDOs: the naturals play
        // from its own steps, so its sharps and flats (and Pitch in Hertz) must
        // too, or in 19 steps from C4 each one came out 15.8 cents sharp.
        // 12 steps are 12 EDO, and their stored names have no sharps to match.
        if (
            t &&
            !t.isEDO &&
            Number(t.pitchNumber) !== 12 &&
            isCustomTemperament(this.inTemperament) &&
            isEquallyTempered(this.inTemperament)
        ) {
            const customID = this.inTemperament;
            const toHertz = note => {
                if (typeof note !== "string") {
                    return note;
                }
                const hertz = this.getCustomFrequency(note, customID);
                return typeof hertz === "number" ? hertz : undefined;
            };
            return Array.isArray(notes) ? notes.map(toHertz) : toHertz(notes);
        }
        if (t && (t.isEDO || isEquallyTempered(this.inTemperament))) {
            if (typeof notes === "string") {
                const parsed = parseNoteString(notes);
                return pitchToFrequency(parsed[0], parsed[1], 0, "c major", this.inTemperament);
            } else if (typeof notes === "number") {
                return notes;
            } else {
                const results = [];
                for (let i = 0; i < notes.length; i++) {
                    if (typeof notes[i] === "string") {
                        const parsed = parseNoteString(notes[i]);
                        results.push(
                            pitchToFrequency(parsed[0], parsed[1], 0, "c major", this.inTemperament)
                        );
                    } else {
                        results.push(notes[i]);
                    }
                }
                return results;
            }
        }

        const __getFrequency = oneNote => {
            const parsed = parseNoteString(oneNote);
            const noteName = normalizeNoteAccidentals(parsed[0]);
            const octave = parsed[1];

            for (const note in this.noteFrequencies) {
                if (note === noteName) {
                    if (this.noteFrequencies[note][0] === octave) {
                        //Note to be played is in the same octave.
                        return this.noteFrequencies[note][1];
                    } else {
                        //Note to be played is not in the same octave.
                        const power = octave - this.noteFrequencies[note][0];
                        const ratio =
                            typeof getEffectiveOctaveRatio === "function"
                                ? getEffectiveOctaveRatio(this.inTemperament)
                                : getOctaveRatio();
                        return this.noteFrequencies[note][1] * Math.pow(ratio, power);
                    }
                }
            }
        };

        if (typeof notes === "string") {
            return __getFrequency(notes);
        } else if (typeof notes === "object") {
            const results = [];
            for (let i = 0; i < notes.length; i++) {
                if (typeof notes[i] === "string") {
                    results.push(__getFrequency(notes[i]));
                } else {
                    // Hertz?
                    results.push(notes[i]);
                }
            }

            return results;
        } else {
            // Hertz?
            return notes;
        }
    };
    /**
     * Function to get custom frequency for notes.
     * @function
     * @param {string|number|string[]} notes - The notes to get frequencies for.
     * @param {string} customID - The custom temperament ID.
     * @returns {number|number[]} - The frequency or frequencies.
     */
    this.getCustomFrequency = (notes, customID) => {
        const _stripCents = n => (typeof n === "string" ? n.replace(/\([^)]*\)/g, "") : n);
        // getNote spells an equally tempered custom temperament with the
        // EDO's own names (generateNoteNames), while each step stores the
        // 12-EDO name nearest to it, so in 7 steps E is the step stored as
        // E♭ and B the one stored as B♭: matching the stored names left those
        // notes silent, and in 8 to 11 steps sent D, E, F or G to the step
        // below. Count the steps from the starting pitch in the EDO names.
        const __getEqualStepFrequency = (
            thisTemperament,
            target,
            octave,
            startParsed,
            startPitchFrequency
        ) => {
            const steps = Number(thisTemperament && thisTemperament.pitchNumber);
            if (
                !Number.isInteger(steps) ||
                steps < 1 ||
                steps === 12 ||
                !Number.isFinite(octave) ||
                typeof generateNoteNames !== "function" ||
                !isEquallyTempered(customID)
            ) {
                return null;
            }
            for (let i = 0; i < steps; i++) {
                // A name given to a custom pitch still means that pitch.
                if (
                    Array.isArray(thisTemperament[i]) &&
                    target === _stripCents(thisTemperament[i][3])
                ) {
                    return null;
                }
            }
            const names = generateNoteNames(steps);
            const index = names.indexOf(target);
            const startIndex = names.indexOf(_stripCents(getCustomNote(startParsed[0])));
            if (index === -1 || startIndex === -1) {
                return null;
            }
            const distance = octave * steps + index - (startParsed[1] * steps + startIndex);
            const step = ((distance % steps) + steps) % steps;
            const entry = thisTemperament[step];
            const ratio =
                typeof getEffectiveOctaveRatio === "function"
                    ? getEffectiveOctaveRatio(thisTemperament || customID)
                    : getOctaveRatio();
            return Number(
                entry[0] * startPitchFrequency * Math.pow(ratio, (distance - step) / steps)
            );
        };
        const _normalizeCustomName = n => {
            if (typeof n !== "string") {
                return n;
            }
            const stripped = _stripCents(n);
            return getCustomNote(stripped) || stripped;
        };
        const __getCustomFrequency = (oneNote, startingPitch) => {
            const parsed = parseNoteString(oneNote);
            const octave = parsed[1];
            const parsedName = getCustomNote(parsed[0]);
            const pitch = startingPitch;
            const pitchParsed = parseNoteString(pitch);
            const startPitchFrequency = pitchToFrequency(
                pitchParsed[0],
                pitchParsed[1],
                0,
                "C Major"
            );
            if (typeof parsedName !== "number") {
                const equalFrequency = __getEqualStepFrequency(
                    getTemperament(customID),
                    _stripCents(parsedName),
                    octave,
                    pitchParsed,
                    startPitchFrequency
                );
                if (equalFrequency !== null) {
                    return equalFrequency;
                }
                const thisTemperament = getTemperament(customID);
                const target = _normalizeCustomName(parsedName);
                // Non-standard custom labels (e.g., "M34", numeric keys) leave parseNoteString
                // with NaN octave; extract a trailing octave digit only as a fallback match.
                let fallbackTarget = null;
                let fallbackRaw = null;
                let fallbackOctave = NaN;
                if (Number.isNaN(octave) && typeof oneNote === "string") {
                    const suffixMatch = _stripCents(oneNote).match(/^(.*?)(-?\d)$/);
                    if (suffixMatch && suffixMatch[1]) {
                        fallbackRaw = suffixMatch[1];
                        fallbackTarget = _normalizeCustomName(suffixMatch[1]);
                        fallbackOctave = Number(suffixMatch[2]);
                    }
                }
                const matchesTarget = (cand, useFallback) => {
                    if (typeof cand !== "string" && typeof cand !== "number") {
                        return false;
                    }
                    const candStr = String(cand);
                    const candNormalized = _normalizeCustomName(candStr);
                    const candRaw = _stripCents(candStr);
                    const cmpTarget = useFallback ? fallbackTarget : target;
                    const cmpRaw = useFallback ? fallbackRaw : _stripCents(parsed[0]);
                    if (
                        candNormalized === cmpTarget ||
                        candRaw === cmpTarget ||
                        candRaw === cmpRaw
                    ) {
                        return true;
                    }
                    if (thisTemperament && Number(thisTemperament.pitchNumber) === 12) {
                        const enharmonic =
                            EQUIVALENTFLATS[cmpTarget] || EQUIVALENTSHARPS[cmpTarget];
                        if (
                            enharmonic &&
                            (candNormalized === enharmonic || candRaw === enharmonic)
                        ) {
                            return true;
                        }
                    }
                    return false;
                };
                const resolveEntry = useFallback => {
                    const effectiveOctave = useFallback ? fallbackOctave : octave;
                    for (const pitchNumber in thisTemperament) {
                        if (
                            !Object.prototype.hasOwnProperty.call(thisTemperament, pitchNumber) ||
                            pitchNumber === "pitchNumber" ||
                            pitchNumber === "interval" ||
                            pitchNumber === "octaveRatio"
                        ) {
                            continue;
                        }
                        const entry = thisTemperament[pitchNumber];
                        if (Array.isArray(entry)) {
                            const n3 = entry[3];
                            const n1 = entry[1];
                            if (
                                (isCustomTemperament(customID) && matchesTarget(n3, useFallback)) ||
                                matchesTarget(n1, useFallback)
                            ) {
                                const refOctave =
                                    entry[2] !== null && entry[2] !== undefined && entry[2] !== ""
                                        ? Number(entry[2])
                                        : NaN;
                                const octaveDiff =
                                    Number.isFinite(effectiveOctave) && Number.isFinite(refOctave)
                                        ? effectiveOctave - refOctave
                                        : 0;
                                const ratio =
                                    typeof getEffectiveOctaveRatio === "function"
                                        ? getEffectiveOctaveRatio(thisTemperament || customID)
                                        : getOctaveRatio();
                                return Number(
                                    entry[0] * startPitchFrequency * Math.pow(ratio, octaveDiff)
                                );
                            }
                        } else if (
                            typeof entry === "number" &&
                            !isNaN(Number(pitchNumber)) &&
                            matchesTarget(pitchNumber, useFallback)
                        ) {
                            const octaveDiff = Number.isFinite(effectiveOctave)
                                ? effectiveOctave - 4
                                : 0;
                            const ratio =
                                typeof getEffectiveOctaveRatio === "function"
                                    ? getEffectiveOctaveRatio(thisTemperament || customID)
                                    : getOctaveRatio();
                            return Number(
                                entry * startPitchFrequency * Math.pow(ratio, octaveDiff)
                            );
                        }
                    }
                    return null;
                };
                const directResult = resolveEntry(false);
                if (directResult !== null) {
                    return directResult;
                }
                if (fallbackTarget !== null) {
                    const fallbackResult = resolveEntry(true);
                    if (fallbackResult !== null) {
                        return fallbackResult;
                    }
                }
            }
            return parsedName;
        };

        if (typeof notes === "string") {
            return __getCustomFrequency(notes, this.startingPitch);
        } else if (typeof notes === "object") {
            const results = [];
            for (let i = 0; i < notes.length; i++) {
                if (typeof notes[i] === "string") {
                    results.push(__getCustomFrequency(notes[i], this.startingPitch));
                } else {
                    // Hertz?
                    results.push(notes[i]);
                }
            }
            return results;
        } else {
            // Hertz?
            return notes;
        }
    };

    /**
     * Function to resume the Tone.js context.
     * @function
     */
    this.resume = () => {
        if (this.tone === null) {
            this.newTone();
        }

        this.tone.context.resume();
    };

    /**
     * Function to load samples.
     * @function
     */
    this.loadSamples = () => {
        this.sampleLoader.initStructures();
    };

    /**
     * Loads a specific sample into the Synth instance asynchronously.
     * @function
     * @memberof Synth
     * @param {string} sampleName - The name of the sample to load.
     * @returns {Promise<void>} - A promise that resolves when the sample is loaded.
     */
    this._loadSample = sampleName => {
        return this.sampleLoader.loadSampleAsync(sampleName);
    };

    /**
     * Preloads samples used in a project by scanning blocks for instrument names.
     * This should be called when a project is loaded to avoid playback delays.
     * @function
     * @memberof Synth
     * @param {Array} blockList - The list of blocks from the project.
     * @returns {Promise<void>} - A promise that resolves when all samples are preloaded.
     */
    this.preloadProjectSamples = async blockList => {
        return await this.sampleLoader.preloadProject(blockList);
    };

    /**
     * Array to store samples that need to be loaded at start.
     * @type {Array}
     * @memberof Synth
     */
    this.samplesQueue = []; // Samples that need to be loaded at start.

    // Removed eager loading of all samples
    this.loadSamples(); // Just initialize the structure
    /*
    require(SOUNDSAMPLESDEFINES, () => {
        this.loadSamples();
 
        for (let i = 0; i < this.samplesQueue.length; i++) {
            this.__createSynth(
                0,
                this.samplesQueue[i][0],
                this.samplesQueue[i][1],
                this.samplesQueue[i][2]
            );
        }
    });
    */

    /**
     * Sets up the recorder for the Synth instance.
     * @function
     * @memberof Synth
     */
    this.setupRecorder = () => {
        if (this.recorderDest && this.recorder && this.recorder.state === "recording") {
            this.abortRecorder();
        }
        const cont = Tone.getContext();
        const dest = cont.createMediaStreamDestination();
        this.recorderDest = dest;
        let chunks = [];
        const stream = dest.stream;
        // Browsers can't record WAV, so record in their own format (WebM in
        // Chrome, Ogg in Firefox) and convert to WAV when recording stops.
        const recorder = new MediaRecorder(stream);
        this.recorder = recorder;
        Tone.Destination.connect(dest);
        this.recorder.ondataavailable = evt => {
            // console.debug(evt.data);
            if (typeof evt.data === "undefined" || evt.data.size === 0) return;
            chunks.push(evt.data);
        };
        const download = (uri, name) => {
            const link = document.createElement("a");
            link.download = name;
            link.href = uri;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        };
        this.recorder.onstop = async () => {
            document.body.style.cursor = "default";
            try {
                Tone.Destination.disconnect(dest);
            } catch (e) {
                logRecordingDebug("Could not disconnect recorder destination:", e);
            }
            if (!chunks.length) return;
            // Firefox clears recorder.mimeType on stop, so take the type from the data.
            const type = chunks[0].type || recorder.mimeType || "";
            const recorded = new Blob(chunks, { type });
            chunks = [];
            let blob;
            let ext;
            try {
                const audioBuffer = await cont.decodeAudioData(await recorded.arrayBuffer());
                blob = new Blob([audioBufferToWav(audioBuffer)], { type: "audio/wav" });
                ext = ".wav";
            } catch (e) {
                // Couldn't convert, so save what was recorded, named by its real format.
                console.debug("Could not convert the recording to WAV:", e);
                blob = recorded;
                ext = Synth.recordingExtension(type, "audio");
            }
            const url = URL.createObjectURL(blob);
            const t = text => (typeof window._ === "function" ? window._(text) : text);
            const showCancelMessage = () => {
                if (window.MBDialog && typeof window.MBDialog.alert === "function") {
                    window.MBDialog.alert(t("Download cancelled."), t("Save recording"));
                } else {
                    alert(t("Download cancelled."));
                }
            };
            const finishDownload = name => {
                if (name === null || name.trim() === "") {
                    URL.revokeObjectURL(url);
                    showCancelMessage();
                    return;
                }

                download(url, name + ext);
                URL.revokeObjectURL(url);
            };

            if (window.MBDialog && typeof window.MBDialog.prompt === "function") {
                window.MBDialog.prompt({
                    title: t("Save recording"),
                    message: t("Filename:"),
                    defaultValue: t("recording"),
                    okText: t("Save"),
                    cancelText: t("Cancel")
                }).then(result => finishDownload(result));
            } else {
                // Fallback to browser prompt if MBDialog is not available.
                const fileName = window.prompt(t("Enter file name"), t("recording"));
                finishDownload(fileName);
            }
        };
        // this.recorder.start();
        // setTimeout(()=>{this.recorder.stop();},5000);
    };

    /**
     * Aborts an active recording without triggering the save prompt,
     * resets the cursor, and disconnects Tone.Destination.
     * @function
     * @memberof Synth
     */
    this.abortRecorder = () => {
        const rec = this.recorder;
        if (rec) {
            rec.onstop = null;
            if (rec.state === "recording") rec.stop();
        }
        if (this.recorderDest) {
            try {
                Tone.Destination.disconnect(this.recorderDest);
            } catch (e) {
                logRecordingDebug("Could not disconnect recorder destination:", e);
            }
            this.recorderDest = null;
        }
        document.body.style.cursor = "default";
    };

    /**
     * Retrieves default parameter values for various synthesizers.
     * @function
     * @memberof Synth
     * @param {string} sourceName - The name of the synthesizer.
     * @returns {Object} - Default parameter values for the specified synthesizer.
     */
    this.getDefaultParamValues = sourceName => {
        // sourceName may need to be 'untranslated'
        let sourceNameLC = sourceName.toLowerCase();
        if (getOscillatorTypes(sourceNameLC) !== null) {
            sourceNameLC = getOscillatorTypes(sourceNameLC);
        }

        let synthOptions;
        switch (sourceNameLC) {
            case "amsynth":
                synthOptions = {
                    harmonicity: 1,
                    detune: 0,
                    envelope: {
                        attack: 0.01,
                        decay: 0.01,
                        sustain: 1,
                        release: 0.5
                    },
                    modulation: {
                        type: "square"
                    },
                    modulationEnvelope: {
                        attack: 0.5,
                        decay: 0.001,
                        sustain: 1,
                        release: 0.5
                    }
                };
                break;
            case "fmsynth":
                synthOptions = {
                    harmonicity: 1,
                    modulationIndex: 10,
                    detune: 0,
                    envelope: {
                        attack: 0.01,
                        decay: 0.01,
                        sustain: 1,
                        release: 0.5
                    },
                    modulation: {
                        type: "square"
                    },
                    modulationEnvelope: {
                        attack: 0.5,
                        decay: 0.001,
                        sustain: 1,
                        release: 0.5
                    }
                };
                break;
            case "noise1":
                synthOptions = {
                    noise: {
                        type: "white"
                    },
                    envelope: {
                        attack: 0.005,
                        decay: 0.1,
                        sustain: 1
                    }
                };
                break;
            case "noise2":
                synthOptions = {
                    noise: {
                        type: "brown"
                    },
                    envelope: {
                        attack: 0.005,
                        decay: 0.1,
                        sustain: 1
                    }
                };
                break;
            case "noise3":
                synthOptions = {
                    noise: {
                        type: "pink"
                    },
                    envelope: {
                        attack: 0.005,
                        decay: 0.1,
                        sustain: 1
                    }
                };
                break;
            case "simple 1":
            case "simple 2":
            case "simple 3":
            case "simple 4":
                synthOptions = {
                    oscillator: {
                        type: "sine"
                    },
                    envelope: {
                        attack: 0.03,
                        decay: 0.001,
                        sustain: 1,
                        release: 0.03
                    }
                };
                break;
            case "duosynth":
                synthOptions = {
                    vibratoAmount: 0.5,
                    vibratoRate: 5,
                    harmonicity: 1.5,
                    voice0: {
                        volume: -10,
                        portamento: 0,
                        oscillator: {
                            type: "sine"
                        },
                        filterEnvelope: {
                            attack: 0.01,
                            decay: 0.001,
                            sustain: 1,
                            release: 0.5
                        },
                        envelope: {
                            attack: 0.01,
                            decay: 0.001,
                            sustain: 1,
                            release: 0.5
                        }
                    },
                    voice1: {
                        volume: -10,
                        portamento: 0,
                        oscillator: {
                            type: "sine"
                        },
                        filterEnvelope: {
                            attack: 0.01,
                            decay: 0.001,
                            sustain: 1,
                            release: 0.5
                        },
                        envelope: {
                            attack: 0.01,
                            decay: 0.001,
                            sustain: 1,
                            release: 0.5
                        }
                    }
                };
                break;
            case "sine":
            case "triangle":
            case "square":
            case "sawtooth":
                synthOptions = {
                    oscillator: {
                        type: sourceNameLC
                    },
                    envelope: {
                        attack: 0.03,
                        decay: 0.001,
                        sustain: 1,
                        release: 0.03
                    }
                };
                break;
            case "pluck":
                synthOptions = {
                    attackNoise: 1,
                    dampening: 4000,
                    resonance: 0.9
                };
                break;
            case "poly":
                synthOptions = {
                    polyphony: POLYCOUNT
                };
                break;
            default:
                synthOptions = {};
                break;
        }

        return synthOptions;
    };

    /**
     * Creates the default poly/default/custom synth for the specified turtle.
     * @function
     * @memberof Synth
     * @param {string} turtle - The turtle identifier.
     */
    this.createDefaultSynth = turtle => {
        console.debug("create default poly/default/custom synth for turtle " + turtle);
        // "electronic synth" and "custom" must be separate instances. "custom" is a
        // member of BUILTIN_SYNTHS, so ___createSynth disposes whatever sits under
        // that key before rebuilding it. Sharing one node meant that rebuilding
        // "custom" also destroyed the synth "electronic synth" was still pointing at.
        instruments[turtle]["electronic synth"] = new Tone.PolySynth(
            Tone.AMSynth,
            POLYCOUNT
        ).toDestination();
        instrumentsSource["electronic synth"] = [0, "electronic synth"];
        _trackOwnedInstrument(turtle, "electronic synth", instruments[turtle]["electronic synth"]);
        instruments[turtle]["custom"] = new Tone.PolySynth(Tone.AMSynth, POLYCOUNT).toDestination();
        instrumentsSource["custom"] = [0, "custom"];
        _trackOwnedInstrument(turtle, "custom", instruments[turtle]["custom"]);
    };

    // Decoded audio, by sample data. Tone decodes whatever string it is given, so without
    // this every turtle decodes its own copy of the same instrument.
    this._sampleBuffers = new Map();

    /**
     * Starts decoding the audio of a loaded voice or drum sample, once however many turtles
     * ask. A failed decode is forgotten, and the synth falls back to the raw sample data.
     * @param {string} sourceName - The name of the sample.
     * @returns {Promise|null} Resolves when the audio is ready; null if there is nothing to wait for.
     */
    this._decodeSample = sourceName => {
        const source = sourceName in this.samples.voice ? "voice" : "drum";
        const raw = this.samples[source][sourceName];
        const pending = [];
        for (const data of Array.isArray(raw) ? raw : [raw]) {
            if (typeof data !== "string") continue;
            const entry = this._sampleBuffers.get(data);
            if (entry === undefined) {
                const promise = Tone.ToneAudioBuffer.fromUrl(data).then(
                    buffer => {
                        this._sampleBuffers.set(data, { buffer: buffer.get() });
                    },
                    () => {
                        this._sampleBuffers.delete(data);
                    }
                );
                this._sampleBuffers.set(data, { promise });
                pending.push(promise);
            } else if (entry.promise) {
                pending.push(entry.promise);
            }
        }
        return pending.length > 0 ? Promise.all(pending) : null;
    };

    /**
     * @param {string} data - Sample data.
     * @returns {string|AudioBuffer} The decoded audio, or the data itself if it is not decoded.
     */
    this._sharedSampleBuffer = data => this._sampleBuffers.get(data)?.buffer || data;

    /**
     * Creates a synth using existing samples: drums and voices.
     * @function
     * @memberof Synth
     * @param {string} turtle - The turtle identifier.
     * @param {string} instrumentName - The name of the instrument.
     * @param {string} sourceName - The name of the source.
     * @returns {Tone.Sampler|Tone.Player} - The created synth.
     */
    this._createSampleSynth = (turtle, instrumentName, sourceName) => {
        let tempSynth;
        if (sourceName in this.samples.voice) {
            instrumentsSource[instrumentName] = [2, sourceName];
            const noteDict = {};
            if (sourceName in SAMPLECENTERNO) {
                noteDict[SAMPLECENTERNO[sourceName][0]] = this._sharedSampleBuffer(
                    this.samples.voice[sourceName]
                );
            } else if (sourceName in MULTIPITCH) {
                for (let i = 0; i < MULTIPITCH[sourceName].length; i++) {
                    noteDict[MULTIPITCH[sourceName][i]] = this._sharedSampleBuffer(
                        this.samples.voice[sourceName][i]
                    );
                }
            } else {
                noteDict["C4"] = this._sharedSampleBuffer(this.samples.voice[sourceName]);
            }
            tempSynth = new Tone.Sampler(noteDict);
        } else if (sourceName in this.samples.drum) {
            instrumentsSource[instrumentName] = [1, sourceName];
            const drum = this._sharedSampleBuffer(this.samples.drum[sourceName]);
            tempSynth = new Tone.Player(typeof drum === "string" ? drum : { url: drum });
        } else if (sourceName in CUSTOMSAMPLES) {
            instrumentsSource[instrumentName] = [2, sourceName];
            const noteDict = {};
            const params = CUSTOMSAMPLES[sourceName];

            // Get the base center note
            const center = this._parseSampleCenterNo(params[1], params[2]);

            // The fourth parameter is the cent adjustment set in the sampler widget.
            if (!this.sampleCentAdjustments) {
                this.sampleCentAdjustments = {};
            }
            this.sampleCentAdjustments[sourceName] = params[3] || 0;

            noteDict[center] = params[0];
            tempSynth = new Tone.Sampler(noteDict);
        } else {
            // default drum sample
            instrumentsSource[instrumentName] = [1, "drum"];
            tempSynth = new Tone.Player(this.samples.drum[DEFAULTDRUM]);
        }

        return tempSynth;
    };

    /**
     * Parses solfege notation and octave to determine the pitch number.
     * @function
     * @memberof Synth
     * @param {string} solfege - The solfege notation.
     * @param {number} octave - The octave number.
     * @returns {string} - The pitch number.
     */
    this._parseSampleCenterNo = (solfege, octave) => {
        // const pitchName = "C4";
        const solfegeDict = { do: 0, re: 2, mi: 4, fa: 5, sol: 7, la: 9, ti: 11 };

        const note = stripMicrotonalPrefix(solfege);
        const articulation = getArticulation(note);
        let attr = 0;
        if (articulation === SHARP) {
            attr = 1;
        } else if (articulation === FLAT) {
            attr = -1;
        } else if (articulation === DOUBLESHARP) {
            attr = 2;
        } else if (articulation === DOUBLEFLAT) {
            attr = -2;
        }

        const fragment = articulation ? note.replace(articulation, "") : note;
        let chromaticNumber = 0;
        if (fragment in solfegeDict) {
            chromaticNumber = solfegeDict[fragment];
        } else if (fragment in LETTER_SEMITONES) {
            chromaticNumber = LETTER_SEMITONES[fragment];
        } else {
            console.debug("Cannot parse " + fragment);
        }
        const pitchNumber = octave * 12 + chromaticNumber + attr;
        return pitchNumber.toString();
    };

    /**
     * Creates a synth using builtin synths from Tone.js.
     * @function
     * @memberof Synth
     * @param {string} turtle - The turtle identifier.
     * @param {string} instrumentName - The name of the instrument.
     * @param {string} sourceName - The name of the source.
     * @param {Object} params - Additional parameters for synth configuration.
     * @returns {Tone.Synth|Tone.PolySynth|Tone.PluckSynth|Tone.NoiseSynth} - The created synth.
     */
    this._createBuiltinSynth = (turtle, instrumentName, sourceName, params) => {
        let synthOptions, builtin_synth;
        if (sourceName in BUILTIN_SYNTHS) {
            synthOptions = this.getDefaultParamValues(sourceName);
            synthOptions = validateAndSetParams(synthOptions, params);
        }

        switch (sourceName) {
            case "simple 1":
            case "simple 2":
            case "simple 3":
            case "simple 4":
                instrumentsSource[instrumentName] = [3, sourceName];
                // console.debug(sourceName);
                builtin_synth = new Tone.Synth(synthOptions);
                break;
            case "sine":
            case "triangle":
            case "square":
            case "sawtooth":
                instrumentsSource[instrumentName] = [3, sourceName];
                // console.debug(sourceName);
                builtin_synth = new Tone.Synth(synthOptions);
                break;
            case "pluck":
                instrumentsSource[instrumentName] = [3, sourceName];
                // console.debug(sourceName);
                builtin_synth = new Tone.PluckSynth(synthOptions);
                break;
            case "poly":
                instrumentsSource[instrumentName] = [0, "poly"];
                // console.debug("poly");
                builtin_synth = new Tone.PolySynth(Tone.AMSynth, synthOptions.polyphony);
                break;
            case "noise1":
            case "noise2":
            case "noise3":
                instrumentsSource[instrumentName] = [4, sourceName];
                // console.debug(sourceName);
                builtin_synth = new Tone.NoiseSynth(synthOptions);
                break;
            default:
                instrumentsSource[instrumentName] = [0, "poly"];
                // console.debug("poly (default)");
                builtin_synth = new Tone.PolySynth(Tone.AMSynth, POLYCOUNT);
                break;
        }

        return builtin_synth;
    };

    /**
     * Creates a custom synth using Tone.js methods like AMSynth, FMSynth, etc.
     * @function
     * @memberof Synth
     * @param {string} sourceName - The name of the source.
     * @param {Object} params - Additional parameters for synth configuration.
     * @returns {Tone.AMSynth|Tone.FMSynth|Tone.DuoSynth|Tone.PolySynth} - The created custom synth.
     */
    this._createCustomSynth = (sourceName, params) => {
        // Getting parameters for custom synth
        let synthOptions = this.getDefaultParamValues(sourceName);
        synthOptions = validateAndSetParams(synthOptions, params);

        let tempSynth;
        if (sourceName.toLowerCase() === "amsynth") {
            tempSynth = new Tone.AMSynth(synthOptions);
        } else if (sourceName.toLowerCase() === "fmsynth") {
            tempSynth = new Tone.FMSynth(synthOptions);
        } else if (sourceName.toLowerCase() === "duosynth") {
            tempSynth = new Tone.DuoSynth(synthOptions);
        } else {
            tempSynth = new Tone.PolySynth(Tone.AMSynth, POLYCOUNT);
        }

        return tempSynth;
    };

    /**
     * Creates a synth based on the specified parameters, either using samples, built-in synths, or custom synths.
     * @function
     * @memberof Synth
     * @param {string} turtle - The turtle identifier.
     * @param {string} instrumentName - The name of the instrument.
     * @param {string} sourceName - The name of the source.
     * @param {Object} params - Additional parameters for synth configuration.
     */
    this.__createSynth = (turtle, instrumentName, sourceName, params) => {
        if (multisamples.has(sourceName)) {
            return loadMultisample(turtle, instrumentName, sourceName);
        }
        // Ensure the structure is initialized
        if (this.samples === null) {
            this.loadSamples();
        }

        // Check if it's an audio sample that needs loading
        let sampleType = null;
        if (sourceName in SAMPLE_INFO.voice) sampleType = "voice";
        else if (sourceName in SAMPLE_INFO.drum) sampleType = "drum";

        // Creates the synth at once, or when the sample's audio is decoded (once, not per turtle).
        const epoch = this._instrumentEpoch;
        const createWhenDecoded = () => {
            const decoding =
                sourceName in this.samples.voice || sourceName in this.samples.drum
                    ? this._decodeSample(sourceName)
                    : null;
            if (decoding === null) {
                this.___createSynth(turtle, instrumentName, sourceName, params);
                return Promise.resolve();
            }
            return decoding.then(() => {
                // Stop ran while decoding: do not recreate what it just disposed.
                if (this._instrumentEpoch !== epoch) return;
                this.___createSynth(turtle, instrumentName, sourceName, params);
            });
        };

        // If it's a sample...
        if (sampleType) {
            // If already loaded, proceed synchronously
            if (this.samples[sampleType][sourceName] !== null) {
                return createWhenDecoded();
            }

            // If not loaded, load asynchronously (lazy loading)
            return this._loadSample(sourceName)
                .then(createWhenDecoded)
                .catch(err => {
                    console.error(`Failed to load ${sourceName}:`, err);
                });
        }

        // Not a sample (built-in, custom synth, etc.) - create synchronously
        return createWhenDecoded();
    };

    const retainedTimbreSynths = new Map();
    const disposeReplacedSynth = synth => {
        if (!synth || retainedTimbreSynths.has(synth)) return;
        try {
            synth.dispose?.();
        } catch (error) {
            console.debug("Error disposing instrument:", error);
        }
    };

    /** Retain the live node until a Timbre capture can safely publish its replacement. */
    this.beginTimbreCapture = (turtle, name) => {
        const previous = instruments[turtle]?.[name];
        const source = instrumentsSource[name];
        const epoch = this._instrumentEpoch;
        let active = true;
        if (previous) {
            retainedTimbreSynths.set(previous, (retainedTimbreSynths.get(previous) || 0) + 1);
        }
        const finish = commit => {
            if (!active) return;
            active = false;
            const count = retainedTimbreSynths.get(previous);
            if (count > 1) retainedTimbreSynths.set(previous, count - 1);
            else retainedTimbreSynths.delete(previous);
            if (this._instrumentEpoch !== epoch) return;
            const current = instruments[turtle]?.[name];
            if (!commit) {
                if (previous) instruments[turtle][name] = previous;
                else delete instruments[turtle][name];
                if (source === undefined) delete instrumentsSource[name];
                else instrumentsSource[name] = source;
            }
            if (current !== previous) disposeReplacedSynth(commit ? previous : current);
        };
        return { commit: () => finish(true), abort: () => finish(false) };
    };

    /** Internal implementation of createSynth, called after sample is ensured loaded. */
    this.___createSynth = (turtle, instrumentName, sourceName, params) => {
        const previous = destinations.get(loadKey(turtle, instrumentName));
        if (previous) this.releaseMultisample(turtle, instrumentName, previous.sourceName);
        // this._loadSample(sourceName); // Already loaded by __createSynth wrapper
        if (sourceName in this.samples.voice || sourceName in this.samples.drum) {
            if (!instruments[turtle][instrumentName]) {
                instruments[turtle][instrumentName] = this._createSampleSynth(
                    turtle,
                    instrumentName,
                    sourceName,
                    params
                );
                _trackOwnedInstrument(turtle, instrumentName, instruments[turtle][instrumentName]);
            }
        } else if (sourceName in BUILTIN_SYNTHS) {
            if (instruments[turtle] && instruments[turtle][instrumentName]) {
                disposeReplacedSynth(instruments[turtle][instrumentName]);
                delete instruments[turtle][instrumentName];
            }

            if (!instruments[turtle][instrumentName]) {
                instruments[turtle][instrumentName] = this._createBuiltinSynth(
                    turtle,
                    instrumentName,
                    sourceName,
                    params
                );
                _trackOwnedInstrument(turtle, instrumentName, instruments[turtle][instrumentName]);
            }
        } else if (sourceName in CUSTOM_SYNTHS) {
            if (instruments[turtle] && instruments[turtle][instrumentName]) {
                disposeReplacedSynth(instruments[turtle][instrumentName]);
                delete instruments[turtle][instrumentName];
            }

            if (!instruments[turtle][instrumentName]) {
                instruments[turtle][instrumentName] = this._createCustomSynth(sourceName, params);
                _trackOwnedInstrument(turtle, instrumentName, instruments[turtle][instrumentName]);
            }

            instrumentsSource[instrumentName] = [0, "poly"];
        } else if (sourceName in CUSTOMSAMPLES) {
            if (instruments[turtle] && instruments[turtle][instrumentName]) {
                disposeReplacedSynth(instruments[turtle][instrumentName]);
                delete instruments[turtle][instrumentName];
            }

            if (!instruments[turtle][instrumentName]) {
                instruments[turtle][instrumentName] = this._createSampleSynth(
                    turtle,
                    instrumentName,
                    sourceName,
                    params
                );
                _trackOwnedInstrument(turtle, instrumentName, instruments[turtle][instrumentName]);
            }
        } else {
            if (sourceName.length >= 4) {
                // A sample given as a URL is played as a drum, i.e. by calling
                // start(). Tone.Player takes the URL directly, while Tone.Sampler
                // expects a note-to-URL map and has no start(). Keep the player's
                // own load promise so playback waits for this sample only.
                if (sourceName.slice(0, 4) === "http" || sourceName.slice(0, 4) === "file") {
                    let markReady;
                    const ready = new Promise(resolve => (markReady = resolve));
                    const player = new Tone.Player({
                        url: sourceName,
                        onload: () => markReady(true),
                        onerror: () => markReady(false)
                    }).toDestination();
                    _sampleReady.set(player, ready);
                    instruments[turtle][sourceName] = player;
                    instrumentsSource[instrumentName] = [1, "drum"];
                    _trackOwnedInstrument(turtle, sourceName, player);
                } else if (sourceName === "drum") {
                    instruments[turtle][sourceName] = this._createSampleSynth(
                        turtle,
                        sourceName,
                        sourceName,
                        null
                    ).toDestination();
                    instrumentsSource[instrumentName] = [1, "drum"];
                    _trackOwnedInstrument(turtle, sourceName, instruments[turtle][sourceName]);
                }
            }
        }
    };

    /**
     * Creates a synth based on the user's input in the 'Timbre' clamp, handling race conditions with the samples loader.
     * @function
     * @memberof Synth
     * @param {string} turtle - The turtle identifier.
     * @param {string} instrumentName - The name of the instrument.
     * @param {string} sourceName - The name of the source.
     * @param {Object} params - Additional parameters for synth configuration.
     */
    this.createSynth = (turtle, instrumentName, sourceName, params) => {
        // Just call __createSynth which handles on-demand loading
        return this.__createSynth(turtle, instrumentName, sourceName, params);
    };

    /**
     * Resolves an instrument/drum/noise name (which might be a translated label)
     * to its internal technical key.
     * @param {string} name - The name to resolve.
     * @returns {string} The resolved internal key.
     */
    this.resolveInstrumentName = name => {
        if (!name || typeof name !== "string") return name;

        // 1. Check VoiceNames
        for (let i = 0; i < VOICENAMES.length; i++) {
            if (VOICENAMES[i][0] === name || VOICENAMES[i][1] === name) {
                return VOICENAMES[i][1];
            }
        }

        // 2. Check DrumNames
        for (let i = 0; i < DRUMNAMES.length; i++) {
            if (DRUMNAMES[i][0] === name || DRUMNAMES[i][1] === name) {
                return DRUMNAMES[i][1];
            }
        }

        // 3. Check NoiseNames
        for (let i = 0; i < NOISENAMES.length; i++) {
            if (NOISENAMES[i][0] === name || NOISENAMES[i][1] === name) {
                return NOISENAMES[i][1];
            }
        }

        return name; // Fallback to original (e.g. custom sample URL)
    };

    /**
     * Loads a synth based on the user's input, creating and setting volume for the specified turtle.
     * @function
     * @memberof Synth
     * @param {string} turtle - The turtle identifier.
     * @param {string} sourceName - The name of the source.
     * @returns {Tone.Instrument|null} - The loaded synth or null if not loaded.
     */
    this.loadSynth = async (turtle, sourceName) => {
        sourceName = this.resolveInstrumentName(sourceName);
        const multisample = multisamples.get(sourceName);
        const owner = multisampleOwner(turtle, sourceName);
        const existing = instruments[turtle]?.[sourceName];
        const replaced = multisample && existing && !owner;
        if (replaced) {
            this.releaseMultisample(turtle, sourceName);
        }
        if (sourceName.substring(0, 13) === "customsample_") {
            console.debug("loading custom " + sourceName);
        } else {
            console.debug("loading " + sourceName);
        }
        const preparing = owner
            ? owner.promise
            : replaced
              ? Promise.resolve()
              : this.createSynth(turtle, sourceName, sourceName, null);
        const entry = owner || multisample?.loads.get(loadKey(turtle, sourceName));
        await preparing;
        if (!replaced && (owner || multisample) && !entry?.isLive()) {
            throw new DOMException("Multisample load cancelled", "AbortError");
        }
        // Use the last volume asked for this instrument in this run, if there is one. It is
        // kept, not used up, so two loads of the same instrument at once both get it.
        // The master volume fallback is only applied, not remembered, so a later load still
        // follows the master volume when nothing was asked for this instrument.
        const requested = this._requestedVolumes[turtle];
        if (requested && sourceName in requested) {
            this._applyVolume(turtle, sourceName, requested[sourceName]);
        } else {
            this._applyVolume(turtle, sourceName, last(Singer.masterVolume));
        }

        if (sourceName in instruments[turtle]) {
            const synth = instruments[turtle][sourceName];
            // A new instrument plays into the master output until a note routes it elsewhere.
            return _routedOutput.has(synth) ? synth : this.routeInstrument(synth, Tone.Destination);
        }

        return null;
    };

    const multisamplePlaybackError = (entry, notes, error) =>
        new Error(
            _("Unable to play multisample instrument:") +
                " " +
                entry.name +
                " (" +
                notes +
                "): " +
                error.message
        );

    /**
     * Perform notes using the provided synth, notes, and parameters for effects and filters.
     * @function
     * @memberof Synth
     * @param {Tone.Instrument} synth - The Tone.js instrument.
     * @param {string|number} notes - The notes to be played or the number of notes.
     * @param {number} beatValue - The duration of each beat.
     * @param {Object|null} paramsEffects - Parameters for effects like vibrato, tremolo, etc.
     * @param {Object|null} paramsFilters - Parameters for filters.
     * @param {boolean} setNote - Indicates whether to set the note on the synth.
     * @param {number} future - The time in the future when the notes should be played.
     * @param {Tone.ToneAudioNode} [output] - The node to play into, e.g. a panner.
     * @param {number} [cents] - Detune applied to every note, e.g. a custom sample's tuning.
     * @param {object|null} [multisample] - Prepared owner supplied by trigger.
     * @param {Function|null} [isCurrent] - Optional widget audition lifetime.
     */
    this._performNotes = async (
        synth,
        notes,
        beatValue,
        paramsEffects,
        paramsFilters,
        setNote,
        future,
        output = Tone.Destination,
        cents = 0,
        multisample = null,
        isCurrent = null
    ) => {
        const isLive = () =>
            (!isCurrent || isCurrent()) &&
            this._instrumentEpoch === epoch &&
            (!multisample || (multisample.isLive() && multisample.sampler === synth));
        const isStandardNote = note => {
            if (typeof note !== "string") return true;
            if (note.toUpperCase() === "R") return true;
            return /^[A-Ga-g][#b]?-?\d+$/i.test(note);
        };

        const needsFreqConversion = () => {
            if (this.inTemperament !== "equal" && !isCustomTemperament(this.inTemperament)) {
                return true;
            }
            if (typeof notes === "string") {
                return !isStandardNote(notes);
            }
            if (Array.isArray(notes)) {
                return notes.some(n => !isStandardNote(n));
            }
            return false;
        };

        // Normalize Unicode accidentals to ASCII so Tone.js can parse the note names.
        if (typeof notes === "string") {
            notes = normalizeNoteAccidentals(notes);
        } else if (Array.isArray(notes)) {
            notes = notes.map(n => (typeof n === "string" ? normalizeNoteAccidentals(n) : n));
        }

        if (needsFreqConversion()) {
            if (typeof notes !== "number") {
                const notes1 = notes;
                notes = this._getFrequency(notes, this.changeInTemperament);
                if (notes === undefined) {
                    notes = notes1;
                } else if (Array.isArray(notes)) {
                    notes = notes.map((f, i) => (f !== undefined && !isNaN(f) ? f : notes1[i]));
                }
            }
        }

        if (isCustomTemperament(this.inTemperament)) {
            const notes1 = notes;
            notes = this.getCustomFrequency(notes, this.inTemperament);
            if (notes === undefined || notes === "undefined") {
                notes = notes1;
            }
        }

        // Unresolved entries (non-numeric or NaN) keep their original value without cents applied.
        const detune = value => {
            const ratio = Math.pow(2, cents / 1200);
            const hertz = this._getFrequency(value, false);
            return Array.isArray(hertz)
                ? hertz.map((f, i) =>
                      typeof f === "number" && !isNaN(f)
                          ? f * ratio
                          : Array.isArray(value)
                            ? value[i]
                            : value
                  )
                : typeof hertz === "number" && !isNaN(hertz)
                  ? hertz * ratio
                  : value;
        };

        if (cents) {
            notes = detune(notes);
        }

        let numFilters;
        const temp_filters = [];
        const effectsToDispose = [];
        let activeChainEntry = null;
        const epoch = this._instrumentEpoch;
        const registerTransientNode = (list, node) => {
            list.push(node);
            if (this._pendingEffectNodes) {
                this._pendingEffectNodes.add(node);
            }
            return node;
        };
        const disposeTransientNode = node => {
            if (this._pendingEffectNodes) {
                if (!this._pendingEffectNodes.has(node)) return;
                this._pendingEffectNodes.delete(node);
            }
            if (node && typeof node.dispose === "function") {
                node.dispose();
            }
        };

        try {
            if (paramsEffects === null && paramsFilters === null) {
                // See https://github.com/sugarlabs/musicblocks/issues/2951
                try {
                    if (!multisample) await Tone.ToneAudioBuffer.loaded();
                    if (!isLive()) return;
                    synth.triggerAttackRelease(notes, beatValue, Tone.now() + future);
                } catch (e) {
                    if (multisample) throw e;
                    console.debug("Error triggering note:", e);
                }
            } else {
                // ── Perf fix: fast-path for notes with no real graph-level effect nodes ──
                // doPartials and doPortamento only mutate synth properties in-place and
                // do NOT require new audio graph nodes.  Skipping disconnect/reconnect
                // for every plain note eliminates per-note audio-graph rewiring, which
                // is the primary cause of buffer underruns in long/infinite sessions.
                const _needsGraphRewire =
                    (paramsFilters !== null &&
                        paramsFilters !== undefined &&
                        paramsFilters.length > 0) ||
                    (paramsEffects !== null &&
                        paramsEffects !== undefined &&
                        (paramsEffects.doVibrato ||
                            paramsEffects.doDistortion ||
                            paramsEffects.doTremolo ||
                            paramsEffects.doPhaser ||
                            paramsEffects.doChorus ||
                            paramsEffects.doNeighbor ||
                            (paramsEffects.doPortamento && setNote)));

                if (!_needsGraphRewire) {
                    // Apply in-place property mutations then take the fast path.
                    if (paramsEffects !== null && paramsEffects !== undefined) {
                        if (paramsEffects.doPartials) {
                            if (synth.oscillator !== undefined) {
                                synth.oscillator.partials = paramsEffects.partials;
                            } else if (synth.voices !== undefined) {
                                for (let i = 0; i < synth.voices.length; i++) {
                                    if (synth.voices[i].oscillator) {
                                        synth.voices[i].oscillator.partials =
                                            paramsEffects.partials;
                                    }
                                }
                            }
                        }
                        if (paramsEffects.doPortamento) {
                            if (synth.oscillator !== undefined) {
                                synth.portamento = paramsEffects.portamento;
                            } else if (synth.voices !== undefined) {
                                for (let i = 0; i < synth.voices.length; i++) {
                                    synth.voices[i].portamento = paramsEffects.portamento;
                                }
                            }
                        }
                    }
                    try {
                        if (!multisample) await Tone.ToneAudioBuffer.loaded();
                        if (!isLive()) return;
                        synth.triggerAttackRelease(notes, beatValue, Tone.now() + future);
                    } catch (e) {
                        if (multisample) throw e;
                        console.debug("Error triggering note (no-graph-rewire fast path):", e);
                    }
                    return;
                }
                // ─────────────────────────────────────────────────────────────────────

                const chainNodes = [];

                if (paramsFilters !== null && paramsFilters !== undefined) {
                    numFilters = paramsFilters.length; // no. of filters
                    for (let k = 0; k < numFilters; k++) {
                        // filter rolloff has to be added
                        const filterVal = new Tone.Filter(
                            paramsFilters[k].filterFrequency,
                            paramsFilters[k].filterType,
                            paramsFilters[k].filterRolloff
                        );
                        registerTransientNode(temp_filters, filterVal);
                        chainNodes.push(filterVal);
                    }
                }

                let vibrato,
                    tremolo,
                    phaser,
                    distortion,
                    chorus = null;
                let neighbor = null;
                if (paramsEffects !== null && paramsEffects !== undefined) {
                    if (paramsEffects.doVibrato) {
                        const vibFreq =
                            paramsEffects.vibratoFrequency &&
                            isFinite(paramsEffects.vibratoFrequency) &&
                            paramsEffects.vibratoFrequency > 0
                                ? 1 / paramsEffects.vibratoFrequency
                                : 16;
                        const vibIntensity =
                            paramsEffects.vibratoIntensity !== undefined &&
                            isFinite(paramsEffects.vibratoIntensity) &&
                            paramsEffects.vibratoIntensity >= 0
                                ? paramsEffects.vibratoIntensity
                                : 0.05;

                        vibrato = new Tone.Vibrato(vibFreq, vibIntensity);
                        chainNodes.push(vibrato);
                        registerTransientNode(effectsToDispose, vibrato);
                    }

                    if (paramsEffects.doDistortion) {
                        distortion = new Tone.Distortion(paramsEffects.distortionAmount);
                        chainNodes.push(distortion);
                        registerTransientNode(effectsToDispose, distortion);
                    }

                    if (paramsEffects.doTremolo) {
                        tremolo = new Tone.Tremolo({
                            frequency: paramsEffects.tremoloFrequency,
                            depth: paramsEffects.tremoloDepth
                        }).start();

                        chainNodes.push(tremolo);
                        registerTransientNode(effectsToDispose, tremolo);
                    }

                    if (paramsEffects.doPhaser) {
                        phaser = new Tone.Phaser({
                            frequency: paramsEffects.rate,
                            octaves: paramsEffects.octaves,
                            baseFrequency: paramsEffects.baseFrequency
                        });

                        chainNodes.push(phaser);
                        registerTransientNode(effectsToDispose, phaser);
                    }

                    if (paramsEffects.doChorus) {
                        chorus = new Tone.Chorus({
                            frequency: paramsEffects.chorusRate,
                            delayTime: paramsEffects.delayTime,
                            depth: paramsEffects.chorusDepth
                        });

                        chainNodes.push(chorus);
                        registerTransientNode(effectsToDispose, chorus);
                    }

                    if (paramsEffects.doPartials) {
                        // Depending on the synth, the oscillator is found
                        // somewhere else in the synth obj.
                        if (synth.oscillator !== undefined) {
                            synth.oscillator.partials = paramsEffects.partials;
                        } else if (synth.voices !== undefined) {
                            for (let i = 0; i < synth.voices.length; i++) {
                                synth.voices[i].oscillator.partials = paramsEffects.partials;
                            }
                        }
                    }

                    if (paramsEffects.doPortamento) {
                        // Depending on the synth, the oscillator is found
                        // somewhere else in the synth obj.
                        if (synth.oscillator !== undefined) {
                            synth.portamento = paramsEffects.portamento;
                        } else if (synth.voices !== undefined) {
                            for (let i = 0; i < synth.voices.length; i++) {
                                synth.voices[i].portamento = paramsEffects.portamento;
                            }
                        }
                    }

                    if (paramsEffects.doNeighbor) {
                        const firstTwoBeats = paramsEffects["neighborArgBeat"];
                        const finalBeat = paramsEffects["neighborArgCurrentBeat"];

                        // Create an array of start times and durations
                        // for each note.
                        const obj = [];
                        for (let i = 0; i < paramsEffects["neighborArgNote1"].length; i++) {
                            let note1 = normalizeNoteAccidentals(
                                paramsEffects["neighborArgNote1"][i]
                            );
                            let note2 = normalizeNoteAccidentals(
                                paramsEffects["neighborArgNote2"][i]
                            );
                            if (cents) {
                                note1 = detune(note1);
                                note2 = detune(note2);
                            }
                            obj.push(
                                { time: 0, note: note1, duration: firstTwoBeats },
                                { time: firstTwoBeats, note: note2, duration: firstTwoBeats },
                                { time: firstTwoBeats * 2, note: note1, duration: finalBeat }
                            );
                        }

                        neighbor = new Tone.Part((time, value) => {
                            if ((multisample || isCurrent) && !isLive()) return;
                            try {
                                synth.triggerAttackRelease(value.note, value.duration, time);
                            } catch (error) {
                                if (multisample) {
                                    const failure = multisamplePlaybackError(
                                        multisample,
                                        value.note,
                                        error
                                    );
                                    if (multisample.onError) {
                                        multisample.onError(failure);
                                        return;
                                    }
                                    throw failure;
                                }
                                throw error;
                            }
                        }, obj).start();
                        registerTransientNode(effectsToDispose, neighbor);
                    }
                }

                const timerManager =
                    this._timerManager ||
                    (this.activity && this.activity.logo && this.activity.logo._timerManager);
                const cleanupFn = () => {
                    try {
                        // Dispose of effects
                        effectsToDispose.forEach(disposeTransientNode);

                        // Dispose of filters
                        if (temp_filters.length > 0) {
                            temp_filters.forEach(disposeTransientNode);
                        }

                        // Re-establish the dry path only when this note still owns
                        // the synth's active effect chain. Disconnect only that
                        // chain head so external analyser taps remain attached.
                        if (
                            activeChainEntry &&
                            _activeEffectChain.get(synth) === activeChainEntry
                        ) {
                            _activeEffectChain.delete(synth);
                            if (
                                this._instrumentEpoch === epoch &&
                                synth &&
                                typeof synth.connect === "function" &&
                                typeof synth.toDestination === "function" &&
                                (!multisample || isLive())
                            ) {
                                try {
                                    synth.disconnect(activeChainEntry.head);
                                } catch (_) {
                                    // Already disconnected — safe to ignore.
                                }
                                synth.connect(_routedOutput.get(synth) || output);
                            }
                        }
                    } catch (e) {
                        console.debug("Error disposing effects:", e);
                    }
                };

                if (chainNodes.length > 0) {
                    // Replace only the previous chain head or routed output so
                    // external analyser taps (e.g. Oscilloscope) stay connected.
                    const prevChain = _activeEffectChain.get(synth);
                    const prevTarget = prevChain
                        ? prevChain.head
                        : _routedOutput.get(synth) || output;
                    try {
                        synth.disconnect(prevTarget);
                    } catch (e) {
                        /* already disconnected */
                    }
                    if (!prevChain && !_routedOutput.has(synth) && output !== Tone.Destination) {
                        try {
                            synth.disconnect(Tone.Destination);
                        } catch (e) {
                            /* already disconnected */
                        }
                    }
                    activeChainEntry = { head: chainNodes[0] };
                    _activeEffectChain.set(synth, activeChainEntry);
                    synth.chain(...chainNodes, output);
                }

                if (!paramsEffects || !paramsEffects.doNeighbor) {
                    if (setNote !== undefined && setNote) {
                        if (!isLive()) {
                            cleanupFn();
                            return;
                        }
                        if (synth.oscillator !== undefined) {
                            synth.setNote(notes);
                        } else if (synth.voices !== undefined) {
                            for (let i = 0; i < synth.voices.length; i++) {
                                synth.voices[i].setNote(notes);
                            }
                        }
                    } else {
                        try {
                            if (!multisample) await Tone.ToneAudioBuffer.loaded();
                            if (isLive()) {
                                synth.triggerAttackRelease(notes, beatValue, Tone.now() + future);
                            }
                        } catch (e) {
                            if (multisample) throw e;
                            console.debug("Error triggering note:", e);
                        }
                    }
                }

                // Schedule cleanup after the note duration.
                // A 500 ms safety buffer is added beyond the note duration to prevent
                // premature disposal caused by audio-clock drift or scheduler jitter,
                // which would otherwise produce crackling artefacts in long sessions.
                if (timerManager && typeof timerManager.setGuardedTimeout === "function") {
                    timerManager.setGuardedTimeout(cleanupFn, beatValue * 1000 + 500, () =>
                        Boolean(
                            this.activity && this.activity.logo && this.activity.logo.stopTurtle
                        )
                    );
                } else {
                    setTimeout(cleanupFn, beatValue * 1000 + 500);
                }
            }
        } catch (e) {
            if (!multisample) console.error("Error in _performNotes:", e);
            // Clean up any created effects/filters on error
            effectsToDispose.forEach(disposeTransientNode);
            temp_filters.forEach(disposeTransientNode);

            if (activeChainEntry && _activeEffectChain.get(synth) === activeChainEntry) {
                _activeEffectChain.delete(synth);
                if (
                    this._instrumentEpoch === epoch &&
                    synth &&
                    typeof synth.connect === "function" &&
                    typeof synth.toDestination === "function" &&
                    (!multisample || isLive())
                ) {
                    try {
                        synth.disconnect(activeChainEntry.head);
                    } catch (_) {
                        // Already disconnected — safe to ignore.
                    }
                    synth.connect(_routedOutput.get(synth) || output);
                }
            }
            if (multisample) throw e;
        }
    };

    /**
     * Tracks an active audio source node for garbage collection on stop.
     * Handles both Tone.Player instances (drums) and synthesizer voices.
     * @function
     * @memberof Synth
     * @param {number} turtle - The turtle index.
     * @param {Object} audioNode - The audio source node (Tone.Player, Synth, etc.).
     */
    this._trackVoice = (turtle, audioNode) => {
        if (!this.activity || !this.activity.turtles) {
            return;
        }

        try {
            const singer = this.activity.turtles.ithTurtle(turtle).singer;
            if (!singer || !singer.activeVoices) {
                return;
            }

            singer.activeVoices.add(audioNode);
        } catch (e) {
            // Silently fail - tracking is optional
        }
    };

    /**
     * Moves a synth onto the given output, dropping its previous route. Does
     * nothing if it already plays there, so it is cheap to call before every
     * note. While an effects chain owns the synth, the move waits for the
     * chain's cleanup.
     * @function
     * @memberof Synth
     * @param {Tone.ToneAudioNode} synth - The instrument to route.
     * @param {Tone.ToneAudioNode} output - The node to play into, e.g. a panner.
     * @returns {Tone.ToneAudioNode} The same synth.
     */
    this.routeInstrument = (synth, output) => {
        const current = _routedOutput.get(synth);
        if (current === output) {
            return synth;
        }

        _routedOutput.set(synth, output);
        if (_activeEffectChain.has(synth)) {
            return synth;
        }

        // A synth that was never routed plays into Tone.Destination (see loadSynth).
        const previous = current || Tone.Destination;
        if (previous !== output) {
            try {
                synth.disconnect(previous);
            } catch (e) {
                // Not connected there.
            }
        }

        synth.connect(output);
        return synth;
    };

    // Generalised version of 'trigger and 'triggerwitheffects' functions
    /**
     * Triggers notes on a specified turtle with the given parameters.
     * @function
     * @memberof Synth
     * @param {string} turtle - The name of the turtle.
     * @param {string|Array} notes - The notes to be played.
     * @param {number} beatValue - The duration of each beat.
     * @param {string} instrumentName - The name of the instrument.
     * @param {Object|null} paramsEffects - Parameters for effects like vibrato, tremolo, etc.
     * @param {Object|null} paramsFilters - Parameters for filters.
     * @param {boolean} setNote - Indicates whether to set the note on the synth.
     * @param {number} future - The time in the future when the notes should be played.
     * @param {Tone.ToneAudioNode} [output] - The node to play into, e.g. the turtle's panner.
     * @param {Function|null} [isCurrent] - Optional widget audition lifetime.
     */
    this.trigger = async (
        turtle,
        notes,
        beatValue,
        instrumentName,
        paramsEffects,
        paramsFilters,
        setNote,
        future,
        output,
        isCurrent = null
    ) => {
        if (isCurrent && !isCurrent()) return;
        // Capture the current instrument epoch to detect disposal during async operations
        const epoch = this._instrumentEpoch;
        const owner = multisampleOwner(turtle, instrumentName);
        const multisample = owner?.sampler ? owner : null;
        const source =
            owner ||
            (!instruments[turtle]?.[instrumentName] &&
                (multisamples.get(instrumentName)?.descriptor ||
                    multisamples.get(instrumentsSource[instrumentName]?.[1])?.descriptor));

        // If audio is not running, try to start it
        if (Tone.context.state !== "running") {
            Tone.start().catch(function (e) {
                console.warn("Audio start failed:", e);
            });

            // Set a "Watchdog Timer" (Wait 2 seconds to avoid false positives)
            setTimeout(function () {
                // If it is STILL suspended after 2 seconds, it is definitely blocked
                if (
                    (!isCurrent || isCurrent()) &&
                    Tone.context.state !== "running" &&
                    !window.hasShownAudioWarning
                ) {
                    window.hasShownAudioWarning = true;
                    const notice = _(
                        "⚠️ Sound is disabled!\n\nPlease check your browser settings (Site Settings > Sound) to allow audio for Music Blocks."
                    );

                    if (window.MBDialog && typeof window.MBDialog.alert === "function") {
                        window.MBDialog.alert(notice);
                    } else {
                        alert(notice);
                    }
                }
            }, 2000);
        }
        try {
            if (source && (!multisample?.sampler || !multisample.isLive())) {
                throw new Error(_("Multisample instrument is not prepared:") + " " + source.name);
            }
            // Ensure audio context is started
            if (Tone.context.state !== "running") {
                await Tone.start();
            }

            // Effects don't work with sine, sawtooth, et al.
            if (["sine", "sawtooth", "triangle", "square"].includes(instrumentName)) {
                paramsEffects = null;
            } else if (paramsEffects !== null && paramsEffects !== undefined) {
                if (paramsEffects["vibratoIntensity"] !== 0) {
                    paramsEffects.doVibrato = true;
                }

                if (paramsEffects["distortionAmount"] !== 0) {
                    paramsEffects.doDistortion = true;
                }

                if (paramsEffects["tremoloFrequency"] !== 0) {
                    paramsEffects.doTremolo = true;
                }

                if (paramsEffects["rate"] !== 0) {
                    paramsEffects.doPhaser = true;
                }

                if (paramsEffects["chorusRate"] !== 0) {
                    paramsEffects.doChorus = true;
                }

                if (paramsEffects["neighborSynth"]) {
                    paramsEffects.doNeighbor = true;
                }
            }

            let tempNotes = notes;
            let tempSynth = instruments[turtle]["electronic synth"];
            let flag = 0;
            if (instrumentName in instruments[turtle]) {
                tempSynth = instruments[turtle][instrumentName];
                flag = multisample ? 2 : instrumentsSource[instrumentName][0];
            }

            // Get note values as per the source of the synth.
            if (future === undefined) {
                future = 0.0;
            }

            if (!output) {
                output = Tone.Destination;
            }

            // Ensure the requested instrument is properly initialized. It may be
            // missing because all instruments are disposed on Stop, so reload it
            // on demand instead of silently playing (or skipping) the note.
            if (!tempSynth || !(instrumentName in instruments[turtle])) {
                console.debug("Synth not initialized, loading " + instrumentName);
                if (!instruments[turtle]["electronic synth"]) {
                    this.createDefaultSynth(turtle);
                }
                await this.loadSynth(turtle, instrumentName);

                // Check if instruments were disposed while we were waiting
                if (this._instrumentEpoch !== epoch) {
                    return; // Exit gracefully - instruments were disposed
                }

                tempSynth = instruments[turtle][instrumentName];
                flag = instrumentsSource[instrumentName] ? instrumentsSource[instrumentName][0] : 0;
            }

            // Wait for the sample buffer to finish decoding so the sample is
            // audible on the first trigger. This also covers a URL player that
            // was registered before its download finished: start() throws while
            // the buffer is not loaded. A URL sample waits on its own load
            // promise, so an unrelated failing or stalled download cannot break
            // it; other samples fall back to Tone's download queue. Re-check
            // after waiting, because a second loadSynth() for the same URL can
            // replace the player in the meantime.
            while (tempSynth && typeof tempSynth.loaded === "boolean" && !tempSynth.loaded) {
                const waitingFor = tempSynth;
                let ready = true;
                const ownReady = _sampleReady.get(waitingFor);
                if (ownReady) {
                    ready = await ownReady;
                } else {
                    try {
                        await Tone.ToneAudioBuffer.loaded();
                    } catch (e) {
                        console.debug("Error waiting for sample to load:", e);
                    }
                }

                if (!ready) {
                    // This sample's own download failed; do not start an empty buffer.
                    return;
                }

                if (this._instrumentEpoch !== epoch) {
                    return; // Exit gracefully - instruments were disposed
                }

                const current = instruments[turtle][instrumentName];
                if (!current) {
                    return; // Exit gracefully - the instrument is gone
                }

                if (current !== waitingFor) {
                    // Wait for the player that replaced it as well.
                    tempSynth = current;
                    flag = instrumentsSource[instrumentName]
                        ? instrumentsSource[instrumentName][0]
                        : 0;
                } else if (!current.loaded) {
                    // This one will not load any further. A URL sample is
                    // dropped; other samples are still tried, as before.
                    if (ownReady) {
                        return;
                    }
                    break;
                }
            }

            // Final validation: ensure synth still exists and is valid
            if (!tempSynth || !instruments[turtle] || !instruments[turtle][instrumentName]) {
                return; // Exit gracefully - synth is no longer available
            }

            if (multisample && !multisample.isLive()) return;
            if (isCurrent && !isCurrent()) return;
            this.routeInstrument(tempSynth, output);

            switch (flag) {
                case 1: // drum
                    if (
                        instrumentName.slice(0, 4) === "http" ||
                        instrumentName.slice(0, 21) === "data:audio/wav;base64"
                    ) {
                        tempSynth.start(Tone.now() + future);
                        this._trackVoice(turtle, tempSynth);
                    } else if (instrumentName.slice(0, 4) === "file") {
                        tempSynth.start(Tone.now() + future);
                        this._trackVoice(turtle, tempSynth);
                    } else {
                        try {
                            tempSynth.start(Tone.now() + future);
                            this._trackVoice(turtle, tempSynth);
                        } catch (e) {
                            console.debug("Error starting drum synth:", e);
                        }
                    }
                    break;
                case 2: // voice sample
                    this._trackVoice(turtle, tempSynth);
                    await this._performNotes(
                        tempSynth,
                        notes,
                        beatValue,
                        paramsEffects,
                        paramsFilters,
                        setNote,
                        future,
                        output,
                        multisample
                            ? 0
                            : this.sampleCentAdjustments[instrumentsSource[instrumentName][1]],
                        multisample,
                        isCurrent
                    );
                    break;
                case 3: // builtin synth
                    if (typeof notes === "object") {
                        tempNotes = notes[0];
                    }

                    this._trackVoice(turtle, tempSynth);
                    await this._performNotes(
                        tempSynth,
                        tempNotes,
                        beatValue,
                        paramsEffects,
                        paramsFilters,
                        setNote,
                        future,
                        output,
                        0,
                        null,
                        isCurrent
                    );
                    break;
                case 4: // noise
                    this._trackVoice(turtle, tempSynth);
                    // A NoiseSynth has no pitch: it takes (duration, time).
                    tempSynth.triggerAttackRelease(beatValue, Tone.now() + future);
                    break;
                case 0: // default synth
                default:
                    this._trackVoice(turtle, tempSynth);
                    await this._performNotes(
                        tempSynth,
                        tempNotes,
                        beatValue,
                        paramsEffects,
                        paramsFilters,
                        setNote,
                        future,
                        output,
                        0,
                        null,
                        isCurrent
                    );
                    break;
            }
        } catch (e) {
            if (source) {
                if (epoch !== this._instrumentEpoch || (owner && !owner.isLive())) return;
                const error = multisamplePlaybackError(source, notes, e);
                if (owner?.onError) {
                    owner.onError(error);
                    return;
                }
                throw error;
            }
            console.error("Error in trigger:", e);
        }
    };

    this.startSound = (turtle, instrumentName, note) => {
        if (!instrumentsSource[instrumentName] || !instruments[turtle]?.[instrumentName]) return;
        const flag = instrumentsSource[instrumentName][0];
        switch (flag) {
            case 1: // drum
                instruments[turtle][instrumentName].start();
                break;
            default:
                instruments[turtle][instrumentName].triggerAttack(note);
                break;
        }
    };

    this.stopSound = (turtle, instrumentName, note) => {
        if (!instrumentsSource[instrumentName] || !instruments[turtle]?.[instrumentName]) return;
        // A disposed node is still truthy and its key is still present, so the guard
        // above lets it through. Calling into Tone at that point throws.
        if (instruments[turtle][instrumentName].disposed) return;
        const flag = instrumentsSource[instrumentName][0];
        switch (flag) {
            case 1: // drum
                instruments[turtle][instrumentName].stop();
                break;
            default:
                if (note === null || note === undefined) {
                    instruments[turtle][instrumentName].triggerRelease();
                } else {
                    instruments[turtle][instrumentName].triggerRelease(note);
                }
                break;
        }
    };

    this.loop = (turtle, instrumentName, note, duration, start, bpm, velocity) => {
        if (!instrumentsSource[instrumentName] || !instruments[turtle]?.[instrumentName])
            return null;
        const synthA = instruments[turtle][instrumentName];
        const flag = instrumentsSource[instrumentName][0];
        const now = Tone.now();
        const loopA = new Tone.Loop(time => {
            if (Number(flag) === 1) {
                this.setVolume(turtle, instrumentName, velocity * 100);
                instruments[turtle][instrumentName].start();
            } else synthA.triggerAttackRelease(note, duration, now + time, velocity);
        }, 60 / bpm).start(start);
        return loopA;
    };

    this.start = () => {
        this.transport.start();
    };

    this.stop = () => {
        this.transport.stop();
    };

    /**
     * Calculates the calibrated volume in decibels for a given instrument and volume level.
     * As per #1697, adjusts the volume for instruments defined in DEFAULTSYNTHVOLUME.
     * @function
     * @memberof Synth
     * @param {string} instrumentName - The name of the instrument.
     * @param {number} volume - The volume level (0 to 100).
     * @returns {number} The volume level in decibels.
     */
    this.calculateInstrumentVolumeDb = (
        instrumentName,
        volume,
        resolveFn = this.resolveInstrumentName
    ) => calculateInstrumentVolumeDb(instrumentName, volume, resolveFn);

    this.getCalibratedVolumeDb = this.calculateInstrumentVolumeDb;

    this.rampTo = (turtle, instrumentName, oldVol, volume, rampTime) => {
        // guard invalid UI/programmatic input (audio boundary safety)
        volume = clampNumber(volume, 0, 100);
        if (
            percussionInstruments.includes(instrumentName) ||
            stringInstruments.includes(instrumentName)
        )
            return;

        // An instrument that is not loaded yet, such as a drum after Stop, gets the volume when
        // it loads. Ramping another instrument instead would move the wrong sound.
        if (!(instrumentName in instruments[turtle])) {
            this.setVolume(turtle, instrumentName, volume);
            return;
        }

        const db = this.calculateInstrumentVolumeDb(instrumentName, volume);
        const synth = instruments[turtle][instrumentName];

        console.debug(
            "Crescendo(decibels)",
            instrumentName,
            ":",
            synth.volume.value,
            "to",
            db,
            "t:",
            rampTime
        );

        console.debug("Crescendo", instrumentName, ":", oldVol, "to", volume, "t:", rampTime);

        synth.volume.linearRampToValueAtTime(db, Tone.now() + rampTime);
    };

    /**
     * new Addtion
     * Gets the volume for a specific instrument.
     * @param {string} turtle - The name of the turtle (e.g., "turtle1").
     * @param {string} instrumentName - The name of the instrument (e.g., "flute").
     * @returns {number} The volume level in decibels or 50 if not found.
     */
    this.getVolume = (turtle, instrumentName) => {
        if (instruments[turtle] && instruments[turtle][instrumentName]) {
            return instruments[turtle][instrumentName].volume.value;
        }
        console.debug("instrument not found");
        return 50; // Default volume
    };

    /**
     * Sets the volume of a specific instrument for a given turtle.
     * @function
     * @memberof Synth
     * @param {string} turtle - The name of the turtle.
     * @param {string} instrumentName - The name of the instrument.
     * @param {number} volume - The volume level (0 to 100).
     */
    this.setVolume = (turtle, instrumentName, volume) => {
        // Resolve instrumentName to internal key
        instrumentName = this.resolveInstrumentName(instrumentName);
        // Instruments are disposed after every run and loaded again on first use, so
        // remember the volume for loadSynth() to apply if this one is not loaded yet.
        if (!this._requestedVolumes[turtle]) this._requestedVolumes[turtle] = {};
        this._requestedVolumes[turtle][instrumentName] = volume;
        this._applyVolume(turtle, instrumentName, volume);
    };

    /**
     * Forgets every volume asked for an instrument. The master volume sets all instruments to
     * one level, so a later load should take that level, not a volume asked for before it.
     * @function
     * @memberof Synth
     */
    this.clearRequestedVolumes = () => {
        this._requestedVolumes = {};
    };

    /**
     * Ramps a loaded instrument to a volume without remembering it as a requested volume.
     * @function
     * @memberof Synth
     * @param {string} turtle - The name of the turtle.
     * @param {string} instrumentName - The resolved name of the instrument.
     * @param {number} volume - The volume level (0 to 100).
     */
    this._applyVolume = (turtle, instrumentName, volume) => {
        const db = this.calculateInstrumentVolumeDb(instrumentName, volume);
        if (instrumentName in instruments[turtle]) {
            const synth = instruments[turtle][instrumentName];
            // Do not schedule a ramp if volume didn't actually change to avoid "flutter" buzz
            if (Math.abs(synth.volume.value - db) < 0.001) return;

            // Use a tiny ramp (10ms) to prevent clicks
            const now = Tone.now();
            synth.volume.cancelScheduledValues(now);
            synth.volume.setValueAtTime(synth.volume.value, now);
            synth.volume.linearRampToValueAtTime(db, now + 0.01);
        }
    };

    /**
     * Sets the master volume for all instruments.
     * @function
     * @memberof Synth
     * @param {number} volume - The master volume level (0 to 100).
     */
    this.setMasterVolume = (volume, firstConnection, lastConnection) => {
        if (!instruments[0]["electronic synth"]) {
            this.createDefaultSynth(0);
        }

        if (firstConnection === null && lastConnection === null) {
            // Reset volume to default (0 dB) first
            Tone.Destination.volume.rampTo(0, 0.01);
            this.setVolume(0, "electronic synth", volume);
            setTimeout(() => {
                this.trigger(0, "G4", 1 / 4, "electronic synth", null, null, false);
            }, 200);
        } else {
            // guard invalid UI/programmatic input (audio boundary safety)
            volume = clampNumber(volume, 0, 100);
            const gain = Math.max(0.0001, volume / 100);
            const db = Tone.gainToDb(gain);
            Tone.Destination.volume.rampTo(db, 0.01);
        }
    };

    /**
     * Returns the output to the level it sits at on a fresh load.
     *
     * DEFAULTVOLUME is the resting value of the master volume stack but it is not the resting
     * value of the output: running it through the gain curve above lands on -6 dB whereas an
     * untouched destination is at 0 dB. A project that never sets a volume has to sound the same
     * after a reset as it does on a fresh load so the level is restored directly.
     *
     * @function
     * @memberof Synth
     * @returns {void}
     */
    this.resetMasterVolume = () => {
        Tone.Destination.volume.rampTo(0, 0.01);
    };

    this._recordingSessionId = 0;
    this._recordingStartPromise = null;
    this._stopPromiseBySession = new Map();
    this._cancelledSessions = new Set();

    /**
     * Checks if a recording startup is currently in progress
     * @function
     * @memberof Synth
     * @returns {boolean}
     */
    this.isRecordingStarting = () => {
        return Boolean(this._recordingStartPromise);
    };

    const _disposeRecordingAnalyser = () => {
        if (this.analyser) {
            try {
                if (this.mic && typeof this.mic.disconnect === "function") {
                    this.mic.disconnect(this.analyser);
                }
            } catch (e) {
                logRecordingDebug("Error disconnecting analyser:", e);
            }
            try {
                if (typeof this.analyser.dispose === "function") {
                    this.analyser.dispose();
                }
            } catch (e) {
                logRecordingDebug("Error disposing analyser:", e);
            }
            this.analyser = null;
        }
    };

    const _disposeSessionResources = (analyser, mic, recorder, sessionToken) => {
        if (analyser) {
            try {
                if (mic && typeof mic.disconnect === "function") {
                    mic.disconnect(analyser);
                }
            } catch (e) {
                logRecordingDebug("Error disconnecting analyser:", e);
            }
            try {
                if (typeof analyser.dispose === "function") {
                    analyser.dispose();
                }
            } catch (e) {
                logRecordingDebug("Error disposing analyser:", e);
            }
        }
        if (mic) {
            try {
                if (typeof mic.close === "function") {
                    mic.close();
                }
            } catch (e) {
                logRecordingDebug("Error closing mic:", e);
            }
            try {
                if (typeof mic.dispose === "function") {
                    mic.dispose();
                }
            } catch (e) {
                logRecordingDebug("Error disposing mic:", e);
            }
        }
        if (recorder) {
            try {
                if (typeof recorder.stop === "function" && recorder.state === "started") {
                    recorder.stop();
                }
            } catch (e) {
                logRecordingDebug("Error stopping recorder in cleanup:", e);
            }
            try {
                if (typeof recorder.dispose === "function") {
                    recorder.dispose();
                }
            } catch (e) {
                logRecordingDebug("Error disposing sampler recorder:", e);
            }
        }
        if (this._recordingSessionId === sessionToken) {
            this.micRecorder = null;
            this.mic = null;
            this.analyser = null;
        }
    };

    /**
     * Starts Recording (Sampler microphone capture)
     * @function
     * @memberof Synth
     */
    this.startRecording = async () => {
        if (this.micRecorder && this.micRecorder.state === "started") {
            return;
        }
        if (this._recordingStartPromise) {
            return await this._recordingStartPromise;
        }

        const startTask = (async () => {
            const currentSession = ++this._recordingSessionId;
            _disposeSessionResources(this.analyser, this.mic, this.micRecorder, currentSession);

            let mic = null;
            let recorder = null;

            const abortIfCancelled = () => {
                if (
                    this._recordingSessionId !== currentSession ||
                    this._cancelledSessions.has(currentSession)
                ) {
                    const err = new Error("Recording start cancelled");
                    err.name = "AbortError";
                    throw err;
                }
            };

            try {
                mic = new Tone.UserMedia();
                // Separate from this.recorder, which "save as wav" uses.
                recorder = new Tone.Recorder();

                await Tone.start();
                abortIfCancelled();

                await mic.open();
                abortIfCancelled();

                if (typeof mic.connect === "function") {
                    mic.connect(recorder);
                }
                abortIfCancelled();

                if (typeof recorder.start === "function") {
                    recorder.start();
                }
                abortIfCancelled();

                this.mic = mic;
                this.micRecorder = recorder;
            } catch (err) {
                _disposeSessionResources(null, mic, recorder, currentSession);
                if (this._recordingSessionId === currentSession) {
                    this.mic = null;
                    this.micRecorder = null;
                    this.analyser = null;
                }
                if (err && err.name === "AbortError") {
                    logRecordingDebug("Recording startup cancelled");
                } else {
                    logRecordingDebug("Failed to start recording:", err);
                }
                throw err;
            } finally {
                this._cancelledSessions.delete(currentSession);
            }
        })();

        this._recordingStartPromise = startTask;
        try {
            await startTask;
        } finally {
            if (this._recordingStartPromise === startTask) {
                this._recordingStartPromise = null;
            }
        }
    };

    const _disposeRecordingPlayer = () => {
        if (this._recordingPlayTimeout) {
            clearTimeout(this._recordingPlayTimeout);
            this._recordingPlayTimeout = null;
        }
        if (this.player) {
            try {
                if (typeof this.player.stop === "function") {
                    this.player.stop();
                }
            } catch (e) {
                console.debug("Error stopping recording player:", e);
            }

            try {
                if (typeof this.player.dispose === "function") {
                    this.player.dispose();
                }
            } catch (e) {
                console.debug("Error disposing recording player:", e);
            }

            this.player = null;
        }
    };

    const _revokeRecordingURL = () => {
        if (this.audioURL) {
            try {
                URL.revokeObjectURL(this.audioURL);
            } catch (e) {
                console.debug("Error revoking recording URL:", e);
            }

            this.audioURL = null;
        }
    };

    const _blobToDataURL = blob =>
        new Promise(resolve => {
            if (typeof FileReader === "undefined" || !blob || typeof blob !== "object") {
                resolve(null);
                return;
            }
            try {
                const reader = new FileReader();
                reader.onload = () => {
                    resolve(typeof reader.result === "string" ? reader.result : null);
                };
                reader.onerror = () => {
                    logRecordingDebug("Error converting recording blob to data URL:", reader.error);
                    resolve(null);
                };
                reader.readAsDataURL(blob);
            } catch (e) {
                logRecordingDebug("Error reading recording blob as data URL:", e);
                resolve(null);
            }
        });

    /**
     * Stops Recording (Sampler microphone capture)
     * @function
     * @memberof Synth
     */
    this.stopRecording = async () => {
        if (this._recordingStartPromise) {
            this._cancelledSessions.add(this._recordingSessionId);
            this._recordingSessionId++;
            this._recordingStartPromise = null;
        }
        const currentSession = this._recordingSessionId;
        if (this._stopPromiseBySession.has(currentSession)) {
            try {
                return await this._stopPromiseBySession.get(currentSession);
            } catch (e) {
                return null;
            }
        }

        if (!this.micRecorder && !this.mic) {
            return null;
        }

        _disposeRecordingPlayer();
        _revokeRecordingURL();
        this.audioDataURL = null;

        const currentRecorder = this.micRecorder;
        const currentMic = this.mic;
        const currentAnalyser = this.analyser;

        this.micRecorder = null;
        this.mic = null;
        this.analyser = null;

        const stopTask = (async () => {
            let blob = null;
            try {
                if (currentRecorder && typeof currentRecorder.stop === "function") {
                    blob = await currentRecorder.stop();
                }
            } catch (e) {
                logRecordingDebug("Error stopping sampler recorder:", e);
            } finally {
                _disposeSessionResources(
                    currentAnalyser,
                    currentMic,
                    currentRecorder,
                    currentSession
                );
            }

            if (blob) {
                let sessionAudioURL = null;
                if (typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
                    try {
                        sessionAudioURL = URL.createObjectURL(blob);
                    } catch (e) {
                        logRecordingDebug("Error creating recording URL:", e);
                    }
                }
                const sessionAudioDataURL = await _blobToDataURL(blob);
                if (currentSession === this._recordingSessionId) {
                    this.recording = blob;
                    this.audioURL = sessionAudioURL;
                    this.audioDataURL = sessionAudioDataURL;
                    return this.audioURL;
                }
                if (sessionAudioURL && typeof URL.revokeObjectURL === "function") {
                    URL.revokeObjectURL(sessionAudioURL);
                }
                return null;
            }
            return null;
        })();

        this._stopPromiseBySession.set(currentSession, stopTask);
        try {
            return await stopTask;
        } finally {
            this._stopPromiseBySession.delete(currentSession);
        }
    };

    /**
     * Plays Recording
     * @function
     * @memberof Synth
     */
    this.playRecording = async (onEnded, isCurrent = null) => {
        if (isCurrent && !isCurrent()) return;
        _disposeRecordingPlayer();
        const recordingSrc = this.audioURL || this.audioDataURL;
        if (!recordingSrc) {
            if (typeof onEnded === "function") {
                onEnded();
            }
            return;
        }
        await Tone.start();
        if (isCurrent && !isCurrent()) return;
        if (
            Tone.context &&
            Tone.context.state !== "running" &&
            typeof Tone.context.resume === "function"
        ) {
            await Tone.context.resume();
        }
        if (isCurrent && !isCurrent()) return;
        this.player = new Tone.Player().toDestination();
        let endedCalled = false;
        const handleEnded = () => {
            if (isCurrent && !isCurrent()) return;
            if (endedCalled) return;
            endedCalled = true;
            if (this._recordingPlayTimeout) {
                clearTimeout(this._recordingPlayTimeout);
                this._recordingPlayTimeout = null;
            }
            if (typeof onEnded === "function") {
                onEnded();
            }
        };
        this.player.onstop = handleEnded;
        if ("onended" in this.player) {
            this.player.onended = handleEnded;
        }
        try {
            await this.player.load(recordingSrc);
        } catch (error) {
            if (isCurrent && !isCurrent()) return;
            throw error;
        }
        if (isCurrent && !isCurrent()) return;
        this.player.start();
        if (this.player.buffer && this.player.buffer.duration) {
            const durationMs = Math.ceil(this.player.buffer.duration * 1000) + 100;
            this._recordingPlayTimeout = setTimeout(handleEnded, durationMs);
        }
    };

    /**
     * Stops Recording
     * @function
     * @memberof Synth
     */
    this.stopPlayBackRecording = () => {
        _disposeRecordingPlayer();
    };

    /**
     * Analyzing the audio
     * @function
     * @memberof Synth
     */
    this.LiveWaveForm = () => {
        _disposeRecordingAnalyser();
        this.analyser = new Tone.Analyser("waveform", 8192);
        if (this.mic && typeof this.mic.connect === "function") {
            this.mic.connect(this.analyser);
        }
    };

    /**
     * Gets real-time waveform values
     * @function
     * @memberof Synth
     */
    this.getWaveFormValues = () => {
        if (
            !this.analyser ||
            this.analyser.disposed ||
            typeof this.analyser.getValue !== "function"
        ) {
            return null;
        }
        const values = this.analyser.getValue();
        return values;
    };

    /**
     * Cancels starts that are waiting for a sample to load, such as the keyboard metronome.
     * Project Stop calls this even when its cleanup has already run and has nothing to dispose.
     * @function
     * @memberof Synth
     * @returns {void}
     */
    this.cancelPendingStarts = () => {
        this._stopEpoch++;
    };

    /**
     * Disposes all Tone.js instruments, filters, and effects for every turtle
     * to free audio memory (decoded AudioBuffers, Web Audio nodes, etc.).
     * Instruments will be re-created by prepSynths() on the next run.
     * @function
     * @memberof Synth
     * @returns {void}
     */
    this.disposeAllInstruments = () => {
        this._instrumentEpoch++;
        this.cancelPendingStarts();
        this._requestedVolumes = {};
        if (this._pendingEffectNodes && this._pendingEffectNodes.size > 0) {
            for (const node of Array.from(this._pendingEffectNodes)) {
                this._pendingEffectNodes.delete(node);
                if (node && typeof node.dispose === "function") {
                    try {
                        node.dispose();
                    } catch (e) {
                        console.debug("Error disposing pending effect node:", e);
                    }
                }
            }
        }
        const retained = [...retainedTimbreSynths.keys()];
        retainedTimbreSynths.clear();
        for (const synth of retained) {
            if (!Object.values(instruments).some(bank => Object.values(bank).includes(synth))) {
                disposeReplacedSynth(synth);
            }
        }
        for (const source of multisamples.values()) {
            for (const entry of source.loads.values()) {
                if (entry.cancel) entry.cancel();
                else {
                    releaseAudio(entry);
                    entry.sampler = null;
                }
            }
            source.loads.clear();
        }
        for (const name of Object.keys(instrumentsSource)) {
            if (multisamples.has(instrumentsSource[name][1])) delete instrumentsSource[name];
        }
        multisamples.clear();
        multisampleNames = new WeakMap();
        _disposeRecordingPlayer();
        _revokeRecordingURL();
        if (!this.micRecorder || this.micRecorder.state !== "started") {
            _disposeRecordingAnalyser();
        }

        for (const turtle in instruments) {
            for (const instrumentName in instruments[turtle]) {
                if (
                    instruments[turtle][instrumentName] &&
                    typeof instruments[turtle][instrumentName].dispose === "function"
                ) {
                    try {
                        instruments[turtle][instrumentName].dispose();
                    } catch (e) {
                        console.debug("Error disposing instrument:", e);
                    }
                }
                delete instruments[turtle][instrumentName];
            }
        }

        for (const turtle in instrumentsFilters) {
            for (const instrumentName in instrumentsFilters[turtle]) {
                const filters = instrumentsFilters[turtle][instrumentName];
                if (Array.isArray(filters)) {
                    filters.forEach(f => {
                        if (f && typeof f.dispose === "function") {
                            try {
                                f.dispose();
                            } catch (e) {
                                console.debug("Error disposing filter:", e);
                            }
                        }
                    });
                }
                delete instrumentsFilters[turtle][instrumentName];
            }
        }

        for (const turtle in instrumentsEffects) {
            for (const instrumentName in instrumentsEffects[turtle]) {
                const effects = instrumentsEffects[turtle][instrumentName];
                if (Array.isArray(effects)) {
                    effects.forEach(fx => {
                        if (fx && typeof fx.dispose === "function") {
                            try {
                                fx.dispose();
                            } catch (e) {
                                console.debug("Error disposing effect:", e);
                            }
                        }
                    });
                }
                delete instrumentsEffects[turtle][instrumentName];
            }
        }
        ownedInstruments.clear();
    };

    /**
     * Disposes only the instruments created by this Synth instance, leaving entries
     * owned by other turtles or Synth instances intact in the shared registry.
     *
     * @returns {void}
     */
    this.disposeOwnedInstruments = () => {
        this._instrumentEpoch++;
        for (const [key, ownedNode] of ownedInstruments.entries()) {
            const sep = key.indexOf("\0");
            const turtle = key.slice(0, sep);
            const instrumentName = key.slice(sep + 1);
            const current = instruments[turtle] && instruments[turtle][instrumentName];

            if (current === ownedNode) {
                if (ownedNode && typeof ownedNode.dispose === "function") {
                    try {
                        ownedNode.dispose();
                    } catch (e) {
                        logRecordingDebug("Error disposing owned instrument:", e);
                    }
                }
                delete instruments[turtle][instrumentName];
            } else if (
                ownedNode &&
                !ownedNode.disposed &&
                typeof ownedNode.dispose === "function"
            ) {
                try {
                    ownedNode.dispose();
                } catch (e) {
                    logRecordingDebug("Error disposing stale owned instrument:", e);
                }
            }
        }
        ownedInstruments.clear();
    };

    this._instrumentEpoch = 0;
    // Counts project Stops only, unlike _instrumentEpoch, which a widget closing also advances.
    this._stopEpoch = 0;
    this._pendingEffectNodes = new Set();
    // The last volume asked for each instrument in this run, by turtle and instrument name
    this._requestedVolumes = {};
    this.tone = null;
    this.noteFrequencies = {};
    this.startingPitch = "C4";
    this.audioURL = null;
    this.audioDataURL = null;
    this.player = null;
    this.recording = null;
    this.startingPitchOctave = 4;
    this.octaveTranspose = 0;
    this.inTemperament = "equal";
    this.changeInTemperament = false;
    this.inTransposition = 0;
    this.transposition = 2;
    this.playbackRate = 1;
    this.defaultBPMFactor = 1;
    this.recorder = null;
    this.micRecorder = null;
    this.analyser = null;
    this._recordingStartPromise = null;
    this.samples = null;
    this.samplesManifest = null;
    this.sampleCentAdjustments = {}; // Initialize the sampleCentAdjustments object
    this.mic = null;

    return this;
}

// Audio-only MP4 and Ogg downloads use different suffixes from video recordings.
Synth.recordingExtension = (type, kind) => {
    const container = type.split(";")[0].trim().toLowerCase();
    if (kind === "audio") {
        if (container.endsWith("/mp4")) return ".m4a";
        if (container.endsWith("/ogg")) return ".ogg";
        return ".webm";
    }
    switch (container) {
        case "video/mp4":
            return ".mp4";
        case "video/ogg":
            return ".ogv";
        case "video/webm":
            return ".webm";
        case "video/x-matroska":
            return ".mkv";
        default:
            return "";
    }
};

Synth.calculateInstrumentVolumeDb = calculateInstrumentVolumeDb;
Synth.getCalibratedVolumeDb = calculateInstrumentVolumeDb;

if (typeof module !== "undefined" && module.exports) {
    module.exports = {
        Synth,
        NOISENAMES,
        VOICENAMES,
        DRUMNAMES,
        EFFECTSNAMES,
        CUSTOMSAMPLES,
        instrumentsEffects,
        instrumentsFilters,
        instruments,
        instrumentsSource,
        DEFAULTSYNTHVOLUME,
        SAMPLE_INFO,
        calculateInstrumentVolumeDb,
        audioBufferToWav,
        validateMultisample,
        MULTISAMPLE_LIMITS
    };
}
