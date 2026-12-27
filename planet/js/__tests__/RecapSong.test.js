const { RecapSong, POP_BEATS } = require("../RecapSong");

/** Enough of Web Audio to see which notes were asked for, and when. */
const makeContext = () => {
    const param = () => ({
        value: 0,
        setValueAtTime: jest.fn(),
        linearRampToValueAtTime: jest.fn(),
        exponentialRampToValueAtTime: jest.fn(),
        setTargetAtTime: jest.fn(),
        cancelScheduledValues: jest.fn()
    });
    const context = { currentTime: 0, sampleRate: 8000, destination: {}, starts: [], gains: [] };
    const node = extra => {
        const made = { connect: jest.fn(next => next), stop: jest.fn(), ...extra };
        made.start = jest.fn(time => context.starts.push({ time, node: made }));
        return made;
    };
    return Object.assign(context, {
        createGain: () => {
            const gain = node({ gain: param() });
            context.gains.push(gain);
            return gain;
        },
        createBiquadFilter: () => node({ frequency: param() }),
        createOscillator: () => node({ frequency: param() }),
        createBufferSource: () => node({}),
        createBuffer: (channels, length) => ({ getChannelData: () => new Float32Array(length) }),
        suspend: jest.fn(),
        resume: jest.fn(),
        close: jest.fn()
    });
};

describe("RecapSong", () => {
    let context;
    let song;

    beforeEach(() => {
        jest.useFakeTimers();
        context = makeContext();
        song = new RecapSong(context);
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    const lastVolume = gain => gain.gain.linearRampToValueAtTime.mock.calls.at(-1)[0];

    it("tunes notes to A4 = 440 Hz", () => {
        expect(RecapSong.frequency("A4")).toBeCloseTo(440);
        expect(RecapSong.frequency("C4")).toBeCloseTo(261.63, 1);
        expect(RecapSong.frequency("B5")).toBeCloseTo(987.77, 1);
    });

    it("starts softly and keeps writing bars as time passes", () => {
        song.start();
        expect(lastVolume(song.volume)).toBeGreaterThan(0);
        const first = context.starts.length;
        expect(first).toBeGreaterThan(0);

        jest.advanceTimersByTime(200);
        expect(context.starts).toHaveLength(first); // the next bar is not due yet

        context.currentTime = 2.4;
        jest.advanceTimersByTime(200);
        expect(context.starts.length).toBeGreaterThan(first);
        song.stop();
    });

    it("stays silent when it was muted, and can be turned on", () => {
        song = new RecapSong(context, true);
        song.start();
        expect(lastVolume(song.volume)).toBe(0);
        song.setMuted(false);
        expect(lastVolume(song.volume)).toBeGreaterThan(0);
        song.setMuted(true);
        expect(lastVolume(song.volume)).toBe(0);
        song.stop();
    });

    it("swaps the quiet tune for the pop song, and back", () => {
        song.start();
        const tune = song.tune;
        expect(song.popBeat()).toBeNull();

        song.playPop(true);
        expect(lastVolume(tune)).toBe(0);
        expect(song.popBeat()).toBe(0);
        context.currentTime = song.popStart + 60 / 118;
        expect(song.popBeat()).toBeCloseTo(1);

        const pop = song.pop;
        song.playPop(true); // already playing, so nothing restarts
        expect(song.pop).toBe(pop);

        song.playPop(false);
        expect(lastVolume(pop)).toBe(0);
        expect(song.popBeat()).toBeNull();
        expect(song.tune).not.toBe(tune);
        song.stop();
    });

    it("puts a kick on each of the beats that the cat lands on", () => {
        song.pop = song._newBus(1);
        const kick = jest.spyOn(song, "_kick");
        for (let bar = 0; bar < POP_BEATS / 4; bar++) song.playPopBar(bar, bar * 4);
        expect(kick).toHaveBeenCalledTimes(POP_BEATS);
    });

    it("plays a finish once, then a softer groove", () => {
        song.pop = song._newBus(1);
        const kick = jest.spyOn(song, "_kick");
        const bell = jest.spyOn(song, "_bell");
        song.playPopBar(0, 0);
        const loud = kick.mock.calls[0][1];
        bell.mockClear();

        song.playPopBar(POP_BEATS / 4, 0);
        expect(bell).toHaveBeenCalledTimes(6);
        expect(kick.mock.calls.at(-1)[1]).toBeLessThan(loud);

        bell.mockClear();
        song.playPopBar(POP_BEATS / 4 + 1, 0);
        expect(bell).toHaveBeenCalledTimes(1);
    });

    it("rests while the page is hidden", () => {
        song.start();
        const hidden = jest.spyOn(document, "hidden", "get").mockReturnValue(true);
        document.dispatchEvent(new Event("visibilitychange"));
        expect(context.suspend).toHaveBeenCalled();
        hidden.mockReturnValue(false);
        document.dispatchEvent(new Event("visibilitychange"));
        expect(context.resume).toHaveBeenCalled();
        song.stop();
    });

    it("fades out, closes the audio and stops writing bars", () => {
        song.start();
        song.stop();
        expect(lastVolume(song.volume)).toBe(0);
        jest.advanceTimersByTime(600);
        expect(context.close).toHaveBeenCalled();
        const count = context.starts.length;
        context.currentTime = 60;
        jest.advanceTimersByTime(1000);
        expect(context.starts).toHaveLength(count);
    });
});
