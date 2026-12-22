// Copyright (c) 2026 Music Blocks Contributors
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
   exported

   RecapSong
*/

/**
 * RecapSong — the music for YearRecap.js, played with Web Audio: a quiet music-box
 * tune for the story, and a short pop song for the dance at the end. Both were
 * written for the recap, so there is no recording to license or download.
 */

const SONG_TEMPO = 96;
const SONG_VOLUME = 0.32;

// One row per bar: the chord, then eight half-beats of melody ("-" lets a note ring).
const SONG_BARS = [
    ["C", "E5 - G5 - E5 D5 C5 -"],
    ["Am", "E5 - A5 - G5 - E5 -"],
    ["F", "F5 - A5 - C6 - A5 -"],
    ["G", "G5 - - - D5 - - -"],
    ["C", "E5 - G5 - E5 D5 C5 -"],
    ["Am", "C5 - E5 - A5 - G5 -"],
    ["F", "F5 - E5 - D5 - E5 -"],
    ["C", "C5 - - - - - - -"],
    ["F", "A5 - C6 A5 F5 - A5 -"],
    ["G", "B5 - D6 B5 G5 - - -"],
    ["Em", "G5 - B5 - E5 - G5 -"],
    ["Am", "C6 - B5 A5 E5 - - -"],
    ["Dm", "F5 - A5 - D5 - F5 -"],
    ["G", "G5 - A5 - B5 - D6 -"],
    ["C", "C6 - G5 - E5 - G5 -"],
    ["C", "C5 - - - - - - -"]
];
const SONG_CHORDS = {
    C: ["C3", "G3", "C4", "E4"],
    Am: ["A2", "E3", "A3", "C4"],
    F: ["F2", "C3", "F3", "A3"],
    G: ["G2", "D3", "G3", "B3"],
    Em: ["E2", "B2", "E3", "G3"],
    Dm: ["D3", "A3", "D4", "F4"]
};

// The dance: eight bars that match the four dance moves in RecapCat.js.
const POP_TEMPO = 118;
const POP_BARS = [
    ["F", "- - - - - - - -"],
    ["G", "- - - - - - G5 A5"],
    ["Em", "B5 - B5 A5 - G5 - E5"],
    ["Am", "A5 - A5 G5 - E5 G5 -"],
    ["F", "C6 A5 - C6 - A5 F5 -"],
    ["G", "D6 B5 - D6 - B5 G5 -"],
    ["Em", "G5 - B5 - E6 - D6 B5"],
    ["G", "D6 - D6 - E6 - D6 E6"]
];
const POP_BEATS = POP_BARS.length * 4;

class RecapSong {
    /**
     * @param {AudioContext} context  made while handling a click, or browsers keep it silent
     * @param {boolean} muted
     */
    constructor(context, muted = false) {
        this.context = context;
        this.muted = muted;
        this.beatLength = 60 / SONG_TEMPO;
        this.nextBar = 0;

        this.volume = context.createGain();
        this.volume.gain.value = 0;
        // Takes the edge off, so it stays soft on small speakers.
        const soften = context.createBiquadFilter();
        soften.type = "lowpass";
        soften.frequency.value = 4200;
        this.volume.connect(soften).connect(context.destination);

        this.tune = this._newBus(1);
        this.pop = null;

        const length = Math.floor(context.sampleRate * 0.5);
        this.noise = context.createBuffer(1, length, context.sampleRate);
        const samples = this.noise.getChannelData(0);
        for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
    }

    static frequency(note) {
        const step = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }[note[0]];
        return 440 * 2 ** (step / 12 + Number(note[1]) - 4);
    }

    start() {
        this.startTime = this.context.currentTime + 0.15;
        this._fade(this.volume, this.muted ? 0 : SONG_VOLUME, 1.2);
        this._schedule();
        this.timer = setInterval(() => this._schedule(), 200);
        this._onVisibility = () => {
            if (document.hidden) this.context.suspend();
            else this.context.resume();
        };
        document.addEventListener("visibilitychange", this._onVisibility);
    }

    _newBus(level) {
        const bus = this.context.createGain();
        bus.gain.value = level;
        bus.connect(this.volume);
        return bus;
    }

    /** Stops the quiet tune and starts the pop song, or the other way round. */
    playPop(on) {
        if (on === Boolean(this.pop)) return;
        const now = this.context.currentTime;
        this._fade(on ? this.tune : this.pop, 0, 0.3);
        this.nextBar = 0;
        if (on) {
            this.pop = this._newBus(1);
            this.popStart = now + 0.45;
        } else {
            this.pop = null;
            this.tune = this._newBus(1);
            this.startTime = now + 0.45;
        }
        this._schedule();
    }

    /** Beats since the pop song started, so the cat can dance in time. */
    popBeat() {
        if (!this.pop) return null;
        return Math.max(0, ((this.context.currentTime - this.popStart) * POP_TEMPO) / 60);
    }

    setMuted(muted) {
        this.muted = muted;
        this._fade(this.volume, muted ? 0 : SONG_VOLUME, 0.25);
    }

    stop() {
        clearInterval(this.timer);
        document.removeEventListener("visibilitychange", this._onVisibility);
        this._fade(this.volume, 0, 0.4);
        setTimeout(() => this.context.close(), 600);
    }

    _fade(node, value, seconds) {
        const now = this.context.currentTime;
        node.gain.cancelScheduledValues(now);
        node.gain.setValueAtTime(node.gain.value, now);
        node.gain.linearRampToValueAtTime(value, now + seconds);
    }

    /** Writes the next bar shortly before it is due. */
    _schedule() {
        const bar = this.pop ? 240 / POP_TEMPO : this.beatLength * 4;
        const start = this.pop ? this.popStart : this.startTime;
        while (start + this.nextBar * bar < this.context.currentTime + 0.6) {
            const time = start + this.nextBar * bar;
            if (this.pop) this.playPopBar(this.nextBar, time);
            else this.playBar(this.nextBar, time);
            this.nextBar++;
        }
    }

    playBar(number, time) {
        const [chord, melody] = SONG_BARS[number % SONG_BARS.length];
        const half = this.beatLength / 2;
        // Off-beats come a touch late, which gives the tune its sway.
        const at = i => time + i * half + (i % 2 ? half * 0.18 : 0);
        const [root, ...rest] = SONG_CHORDS[chord];

        melody.split(" ").forEach((note, i) => {
            if (note !== "-") this._bell(note, at(i), 0.3);
        });

        this._tone("sine", root, time, this.beatLength * 1.8, 0.34, 0.02);
        this._tone("sine", root, time + this.beatLength * 2, this.beatLength * 1.8, 0.26, 0.02);
        for (const note of rest) this._tone("triangle", note, time, half * 8, 0.045, 0.35);
        [1, 3, 5, 7].forEach((i, n) => {
            this._tone("sine", rest[n % rest.length], at(i), half * 1.6, 0.09, 0.008);
        });
    }

    /** One bar of pop. After the last one comes a big finish, then a soft groove. */
    playPopBar(number, time) {
        const beat = 60 / POP_TEMPO;
        const half = beat / 2;
        const finished = number >= POP_BARS.length;
        const [chord, melody] = POP_BARS[number % POP_BARS.length];
        const [root, ...rest] = SONG_CHORDS[finished ? "C" : chord];
        const up = (note, octaves) => note[0] + (Number(note[1]) + octaves);
        const level = finished ? 0.45 : 1;

        if (number === POP_BARS.length) {
            // The ribbon opens here.
            this._hiss(time, 1.6, 0.16, 5000);
            ["C5", "E5", "G5", "C6", "E6", "G6"].forEach((note, i) => {
                this._bell(note, time + i * 0.07, 0.3, this.pop);
            });
        }

        for (let i = 0; i < 4; i++) {
            const at = time + i * beat;
            this._kick(at, 0.75 * level);
            this._hiss(at + half, 0.06, 0.07 * level, 7000);
            if (i % 2) this._clap(at, 0.26 * level);
            // Bass bounces between the beats, where the feet are in the air.
            this._pluck("sawtooth", up(root, 0), at + half, half * 0.9, 0.3 * level, 520);
            this._pluck("sawtooth", up(root, 0), at, half * 0.7, 0.22 * level, 420);
            for (const note of rest) {
                this._pluck("sawtooth", up(note, 1), at + half, half * 0.8, 0.06 * level, 2600);
            }
        }
        if (finished) {
            if (number > POP_BARS.length) {
                this._bell(up(rest[number % rest.length], 1), time, 0.16, this.pop);
            }
            return;
        }

        melody.split(" ").forEach((note, i) => {
            if (note === "-") return;
            const at = time + i * half;
            this._pluck("square", note, at, half * 1.3, 0.085, 3200);
            this._bell(note, at, 0.12, this.pop);
        });
        // Claps speed up into the finish while the cat spins.
        if (number === POP_BARS.length - 1) {
            for (let i = 0; i < 8; i++) {
                this._clap(time + beat * 2 + i * (half / 2), 0.05 + i * 0.022);
            }
        }
    }

    _tone(type, note, time, length, level, attack, output = this.tune) {
        const tone = this.context.createOscillator();
        const gain = this.context.createGain();
        tone.type = type;
        tone.frequency.value = RecapSong.frequency(note);
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(level, time + attack);
        gain.gain.setTargetAtTime(0, time + attack, length / 3);
        tone.connect(gain).connect(output);
        tone.start(time);
        tone.stop(time + attack + length * 1.6);
    }

    /** A music-box note: a clear tone with two quick overtones. */
    _bell(note, time, level, output = this.tune) {
        const pitch = RecapSong.frequency(note);
        for (const [ratio, share, length] of [
            [1, 1, 1.5],
            [2, 0.22, 0.7],
            [4, 0.1, 0.25]
        ]) {
            const tone = this.context.createOscillator();
            const gain = this.context.createGain();
            tone.frequency.value = pitch * ratio;
            gain.gain.setValueAtTime(0, time);
            gain.gain.linearRampToValueAtTime(level * share, time + 0.006);
            gain.gain.setTargetAtTime(0, time + 0.006, length / 4);
            tone.connect(gain).connect(output);
            tone.start(time);
            tone.stop(time + length * 1.5);
        }
    }

    /** A short filtered note, for the bass, chords and lead of the pop song. */
    _pluck(type, note, time, length, level, brightness) {
        const tone = this.context.createOscillator();
        const filter = this.context.createBiquadFilter();
        const gain = this.context.createGain();
        tone.type = type;
        tone.frequency.value = RecapSong.frequency(note);
        filter.type = "lowpass";
        filter.frequency.setValueAtTime(brightness, time);
        filter.frequency.exponentialRampToValueAtTime(brightness * 0.4, time + length);
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(level, time + 0.008);
        gain.gain.setTargetAtTime(0, time + length * 0.6, 0.04);
        tone.connect(filter).connect(gain).connect(this.pop);
        tone.start(time);
        tone.stop(time + length + 0.3);
    }

    _hiss(time, length, level, cutoff, type = "highpass") {
        const source = this.context.createBufferSource();
        const filter = this.context.createBiquadFilter();
        const gain = this.context.createGain();
        source.buffer = this.noise;
        source.loop = true;
        filter.type = type;
        filter.frequency.value = cutoff;
        gain.gain.setValueAtTime(level, time);
        gain.gain.exponentialRampToValueAtTime(0.0005, time + length);
        source.connect(filter).connect(gain).connect(this.pop);
        source.start(time);
        source.stop(time + length);
    }

    _clap(time, level) {
        for (const late of [0, 0.012, 0.026]) {
            this._hiss(time + late, 0.13, level, 1500, "bandpass");
        }
    }

    _kick(time, level) {
        const tone = this.context.createOscillator();
        const gain = this.context.createGain();
        tone.frequency.setValueAtTime(140, time);
        tone.frequency.exponentialRampToValueAtTime(48, time + 0.11);
        gain.gain.setValueAtTime(level, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.24);
        tone.connect(gain).connect(this.pop);
        tone.start(time);
        tone.stop(time + 0.26);
    }
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { RecapSong, POP_BEATS };
}
