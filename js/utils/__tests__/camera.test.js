/**
 * @license
 * MusicBlocks v3.4.1
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 */

global._ = text => `[translated] ${text}`;

const { doUseCamera, doStopVideoCam, CameraManager } = require("../camera-utils.js");

/**
 * Builds a minimal fake <video>/<canvas> pair and wires document.querySelector
 * to return them, mirroring the #camVideo / #camCanvas elements the real app
 * renders.
 */
function makeDom() {
    const video = {
        play: jest.fn(),
        pause: jest.fn(),
        srcObject: null,
        setAttribute: jest.fn(),
        _listeners: {},
        addEventListener(type, handler) {
            this._listeners[type] = handler;
        },
        removeEventListener(type, handler) {
            if (this._listeners[type] === handler) {
                delete this._listeners[type];
            }
        },
        fireCanplay() {
            if (this._listeners.canplay) {
                this._listeners.canplay();
            }
        }
    };

    const context = { drawImage: jest.fn() };
    const canvas = {
        width: 0,
        height: 0,
        setAttribute: jest.fn(),
        getContext: jest.fn(() => context),
        toDataURL: jest.fn(() => "data:image/png;base64,FAKE")
    };

    document.querySelector = jest.fn(selector => {
        if (selector === "#camVideo") return video;
        if (selector === "#camCanvas") return canvas;
        return null;
    });

    return { video, canvas, context };
}

function makeTurtles() {
    const doShowImage = jest.fn();
    const doShowVideoFrame = jest.fn();
    const turtle = { doShowImage, doShowVideoFrame };
    return {
        turtles: { getTurtle: jest.fn(() => turtle) },
        doShowImage,
        doShowVideoFrame
    };
}

describe("CameraManager lifecycle", () => {
    let intervalSpy;
    let clearIntervalSpy;
    let fakeId = 1;

    beforeEach(() => {
        // Reset shared singleton state between tests.
        CameraManager.isSetup = false;
        CameraManager.canPlayHandler = null;
        CameraManager.intervalId = null;
        CameraManager.listenerVideoElement = null;

        fakeId = 1;
        intervalSpy = jest.spyOn(window, "setInterval").mockImplementation(() => fakeId++);
        clearIntervalSpy = jest.spyOn(window, "clearInterval").mockImplementation(() => {});

        navigator.mediaDevices = {
            getUserMedia: jest.fn(() => Promise.resolve({ getTracks: () => [] }))
        };
    });

    afterEach(() => {
        intervalSpy.mockRestore();
        clearIntervalSpy.mockRestore();
        jest.restoreAllMocks();
    });

    test("startCapture never leaves more than one interval running", () => {
        const draw = jest.fn();
        const first = CameraManager.startCapture(draw, 100);
        const second = CameraManager.startCapture(draw, 100);

        // Idempotent: the second call must NOT clear/restart the interval
        // that's already running, or a fast, repeated caller (like a
        // "forever" loop) could cancel it before it ever fires.
        expect(clearIntervalSpy).not.toHaveBeenCalled();
        expect(second).toBe(first);
        expect(CameraManager.intervalId).toBe(first);
        expect(intervalSpy).toHaveBeenCalledTimes(1);
    });

    test("a reused interval draws for the latest camera caller", () => {
        let tick;
        intervalSpy.mockImplementation(callback => {
            tick = callback;
            return fakeId++;
        });
        const firstDraw = jest.fn();
        const secondDraw = jest.fn();

        const firstId = CameraManager.startCapture(firstDraw, 100);
        const secondId = CameraManager.startCapture(secondDraw, 100);
        tick();

        expect(secondId).toBe(firstId);
        expect(intervalSpy).toHaveBeenCalledTimes(1);
        expect(firstDraw).not.toHaveBeenCalled();
        expect(secondDraw).toHaveBeenCalledTimes(1);
    });

    test("startCapture called rapidly and repeatedly (simulating a forever loop) never prevents the interval from firing", () => {
        // Use REAL timers here so we can assert the interval genuinely fires,
        // which is exactly what broke when startCapture unconditionally
        // cleared and restarted itself on every call.
        jest.restoreAllMocks();
        jest.useRealTimers();

        const draw = jest.fn();

        // Simulate a forever loop calling startCapture much faster than
        // the 20ms period below.
        const rapidCalls = setInterval(() => {
            CameraManager.startCapture(draw, 20);
        }, 2);

        return new Promise(resolve => {
            setTimeout(() => {
                clearInterval(rapidCalls);
                CameraManager.stopCapture();
                expect(draw.mock.calls.length).toBeGreaterThan(0);
                resolve();
            }, 100);
        });
    });

    test("stopCapture is idempotent (safe with no interval active)", () => {
        expect(() => CameraManager.stopCapture()).not.toThrow();
        expect(clearIntervalSpy).not.toHaveBeenCalled();

        CameraManager.startCapture(jest.fn());
        CameraManager.stopCapture();
        expect(CameraManager.intervalId).toBeNull();

        // Calling again after already stopped must not throw or re-clear.
        clearIntervalSpy.mockClear();
        CameraManager.stopCapture();
        expect(clearIntervalSpy).not.toHaveBeenCalled();
    });

    test("setCanplayListener never leaves more than one listener registered", () => {
        const { video } = makeDom();
        const handlerA = jest.fn();
        const handlerB = jest.fn();

        CameraManager.setCanplayListener(video, handlerA);
        expect(video._listeners.canplay).toBe(handlerA);

        CameraManager.setCanplayListener(video, handlerB);
        expect(video._listeners.canplay).toBe(handlerB);

        video.fireCanplay();
        expect(handlerA).not.toHaveBeenCalled();
        expect(handlerB).toHaveBeenCalledTimes(1);
    });

    test("clearCanplayListener removes the handler from the element it was actually attached to", () => {
        const { video: firstVideo } = makeDom();
        const secondVideo = { ...firstVideo, _listeners: {} };
        const handler = jest.fn();

        CameraManager.setCanplayListener(firstVideo, handler);
        // Simulate the DOM element being swapped out from under us.
        CameraManager.listenerVideoElement = secondVideo;
        CameraManager.canPlayHandler = handler;
        secondVideo.addEventListener("canplay", handler);

        CameraManager.clearCanplayListener();

        expect(secondVideo._listeners.canplay).toBeUndefined();
        expect(CameraManager.canPlayHandler).toBeNull();
        expect(CameraManager.listenerVideoElement).toBeNull();
    });

    test("reset() tears down both the interval and the listener", () => {
        const { video } = makeDom();
        CameraManager.startCapture(jest.fn());
        CameraManager.setCanplayListener(video, jest.fn());

        CameraManager.reset();

        expect(CameraManager.isSetup).toBe(false);
        expect(CameraManager.intervalId).toBeNull();
        expect(CameraManager.canPlayHandler).toBeNull();
        expect(video._listeners.canplay).toBeUndefined();
    });
});

describe("doUseCamera", () => {
    let dom;
    let turtlesCtx;
    let setCameraID;
    let errorMsg;

    beforeEach(() => {
        CameraManager.isSetup = false;
        CameraManager.canPlayHandler = null;
        CameraManager.intervalId = null;
        CameraManager.listenerVideoElement = null;

        dom = makeDom();
        turtlesCtx = makeTurtles();
        setCameraID = jest.fn();
        errorMsg = jest.fn();

        jest.spyOn(window, "setInterval").mockImplementation(() => 42);
        jest.spyOn(window, "clearInterval").mockImplementation(() => {});

        navigator.mediaDevices = {
            getUserMedia: jest.fn(() => Promise.resolve({ getTracks: () => [] }))
        };
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("Camera + Show (isVideo=false): first run draws exactly once, after getUserMedia resolves and canplay fires", async () => {
        doUseCamera(["turtle0"], turtlesCtx.turtles, "turtle0", false, null, setCameraID, errorMsg);

        // Not drawn yet: still waiting on getUserMedia + canplay.
        expect(turtlesCtx.doShowImage).not.toHaveBeenCalled();

        await Promise.resolve(); // flush getUserMedia .then()
        expect(CameraManager.isSetup).toBe(true);

        dom.video.fireCanplay();

        expect(dom.context.drawImage).toHaveBeenCalledTimes(1);
        expect(turtlesCtx.doShowImage).toHaveBeenCalledTimes(1);
        expect(turtlesCtx.doShowImage).toHaveBeenCalledWith(
            "turtle0",
            "data:image/png;base64,FAKE"
        );
        // Photo path must never start an interval.
        expect(setCameraID).not.toHaveBeenCalled();
    });

    test("Camera + Show (isVideo=false): repeated calls after setup draw immediately, no duplicate listeners", async () => {
        doUseCamera(["t"], turtlesCtx.turtles, "t", false, null, setCameraID, errorMsg);
        await Promise.resolve();
        dom.video.fireCanplay();
        expect(turtlesCtx.doShowImage).toHaveBeenCalledTimes(1);

        // Second run of the Camera+Show block, without reloading the page.
        doUseCamera(["t"], turtlesCtx.turtles, "t", false, null, setCameraID, errorMsg);
        expect(turtlesCtx.doShowImage).toHaveBeenCalledTimes(2);

        // Only one canplay listener should ever be live at a time.
        const handlerCount = Object.keys(dom.video._listeners).length;
        expect(handlerCount).toBe(1);
    });

    test("Video capture (isVideo=true): repeated calls reuse the existing interval instead of restarting it", async () => {
        doUseCamera(["t"], turtlesCtx.turtles, "t", true, null, setCameraID, errorMsg);
        await Promise.resolve();
        dom.video.fireCanplay();
        expect(setCameraID).toHaveBeenCalledTimes(1);
        const firstId = setCameraID.mock.calls[0][0];

        // A second call in quick succession (as a "forever" loop would do)
        // must NOT clear the running interval - only reuse/report it -
        // otherwise the interval could be cancelled before it ever fires.
        doUseCamera(["t"], turtlesCtx.turtles, "t", true, null, setCameraID, errorMsg);
        expect(window.clearInterval).not.toHaveBeenCalled();
        expect(setCameraID).toHaveBeenCalledTimes(2);
        expect(setCameraID.mock.calls[1][0]).toBe(firstId);
    });

    test("Video capture switches the drawing target when another turtle calls it", async () => {
        let tick;
        window.setInterval.mockImplementation(callback => {
            tick = callback;
            return 42;
        });
        const first = { doShowVideoFrame: jest.fn() };
        const second = { doShowVideoFrame: jest.fn() };
        const turtles = { getTurtle: jest.fn(name => (name === "first" ? first : second)) };

        doUseCamera([10], turtles, "first", true, null, setCameraID, errorMsg);
        await Promise.resolve();
        dom.video.fireCanplay();
        tick();
        expect(first.doShowVideoFrame).toHaveBeenCalledTimes(1);

        doUseCamera([20], turtles, "second", true, null, setCameraID, errorMsg);
        tick();
        expect(first.doShowVideoFrame).toHaveBeenCalledTimes(1);
        expect(second.doShowVideoFrame).toHaveBeenCalledWith(20, dom.video, 320, 240);
        expect(window.setInterval).toHaveBeenCalledTimes(1);
    });

    test("Video frames never encode a data URL or go through doShowImage (#7868)", async () => {
        let tick;
        window.setInterval.mockImplementation(callback => {
            tick = callback;
            return 42;
        });

        doUseCamera([100], turtlesCtx.turtles, "t", true, null, setCameraID, errorMsg);
        await Promise.resolve();
        dom.video.fireCanplay();
        for (let i = 0; i < 50; i++) {
            tick();
        }

        expect(turtlesCtx.doShowVideoFrame).toHaveBeenCalledTimes(50);
        expect(turtlesCtx.doShowVideoFrame).toHaveBeenLastCalledWith(100, dom.video, 320, 240);
        expect(turtlesCtx.doShowImage).not.toHaveBeenCalled();
        expect(dom.canvas.toDataURL).not.toHaveBeenCalled();
    });

    test("browser without getUserMedia support reports an error and does not throw", () => {
        navigator.mediaDevices = undefined;
        expect(() =>
            doUseCamera(["t"], turtlesCtx.turtles, "t", false, null, setCameraID, errorMsg)
        ).not.toThrow();
        expect(errorMsg).toHaveBeenCalledWith(
            "[translated] Your browser does not support the webcam"
        );
    });

    test("rejected camera request reports a translated error", async () => {
        const debugSpy = jest.spyOn(console, "debug").mockImplementation(() => {});
        navigator.mediaDevices = {
            getUserMedia: jest.fn(() => Promise.reject(new Error("denied")))
        };

        doUseCamera(["t"], turtlesCtx.turtles, "t", false, null, setCameraID, errorMsg);
        await new Promise(resolve => setTimeout(resolve, 0));

        expect(errorMsg).toHaveBeenCalledWith("[translated] Could not connect to camera");
        debugSpy.mockRestore();
    });
});

describe("doStopVideoCam", () => {
    beforeEach(() => {
        CameraManager.isSetup = true;
        CameraManager.canPlayHandler = null;
        CameraManager.intervalId = null;
        CameraManager.listenerVideoElement = null;
        jest.spyOn(window, "clearInterval").mockImplementation(() => {});
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    test("stops the interval, tears down the stream, and resets CameraManager", () => {
        const track = { stop: jest.fn() };
        const video = {
            pause: jest.fn(),
            srcObject: { getTracks: () => [track] }
        };
        document.querySelector = jest.fn(() => video);
        const setCameraID = jest.fn();

        doStopVideoCam(99, setCameraID);

        expect(window.clearInterval).toHaveBeenCalledWith(99);
        expect(setCameraID).toHaveBeenCalledWith(null);
        expect(video.pause).toHaveBeenCalled();
        expect(track.stop).toHaveBeenCalled();
        expect(video.srcObject).toBeNull();
        expect(CameraManager.isSetup).toBe(false);
    });

    test("releases the webcam tracks even when cameraID is null (still-photo path)", () => {
        const track = { stop: jest.fn() };
        const video = {
            pause: jest.fn(),
            srcObject: { getTracks: () => [track] }
        };
        document.querySelector = jest.fn(() => video);
        const setCameraID = jest.fn();

        doStopVideoCam(null, setCameraID);

        expect(window.clearInterval).not.toHaveBeenCalled();
        expect(track.stop).toHaveBeenCalledTimes(1);
        expect(video.srcObject).toBeNull();
        expect(setCameraID).toHaveBeenCalledWith(null);
    });

    test("still photo via doUseCamera leaves cameraID null, and Stop still stops the tracks", async () => {
        const { video } = makeDom();
        const track = { stop: jest.fn() };
        const stream = { getTracks: () => [track] };
        Object.defineProperty(global.navigator, "mediaDevices", {
            configurable: true,
            value: { getUserMedia: jest.fn(() => Promise.resolve(stream)) }
        });
        CameraManager.reset();
        const { turtles } = makeTurtles();
        const setCameraID = jest.fn();

        doUseCamera(["x"], turtles, 0, false, null, setCameraID, jest.fn());
        await Promise.resolve();
        await Promise.resolve();
        video.fireCanplay();

        // Still photo never registers a camera ID...
        expect(setCameraID).not.toHaveBeenCalled();

        // ...so Stop is called with a null ID and must still release the stream.
        doStopVideoCam(null, setCameraID);
        expect(track.stop).toHaveBeenCalledTimes(1);
        expect(video.srcObject).toBeNull();
    });

    test("video mode: Stop before canplay releases the tracks and capture never starts", async () => {
        const { video } = makeDom();
        const track = { stop: jest.fn() };
        const stream = { getTracks: () => [track] };
        Object.defineProperty(global.navigator, "mediaDevices", {
            configurable: true,
            value: { getUserMedia: jest.fn(() => Promise.resolve(stream)) }
        });
        CameraManager.reset();
        const { turtles } = makeTurtles();
        const setCameraID = jest.fn();

        doUseCamera(["x"], turtles, 0, true, null, setCameraID, jest.fn());
        await Promise.resolve();
        await Promise.resolve();

        // Stop arrives after the stream is attached but before canplay fires.
        doStopVideoCam(null, setCameraID);
        expect(track.stop).toHaveBeenCalledTimes(1);
        expect(video.srcObject).toBeNull();

        setCameraID.mockClear();
        video.fireCanplay();

        // The canplay handler was removed by Stop, so capture must not start.
        expect(setCameraID).not.toHaveBeenCalledWith(expect.any(Number));
        expect(CameraManager.intervalId).toBeNull();
    });

    describe("still-photo idle release", () => {
        const setupCamera = async (isVideo = false) => {
            const { video } = makeDom();
            const track = { stop: jest.fn() };
            const stream = { getTracks: () => [track] };
            Object.defineProperty(global.navigator, "mediaDevices", {
                configurable: true,
                value: { getUserMedia: jest.fn(() => Promise.resolve(stream)) }
            });
            CameraManager.reset();
            const { turtles, doShowImage, doShowVideoFrame } = makeTurtles();
            const setCameraID = jest.fn();
            doUseCamera(["x"], turtles, 0, isVideo, null, setCameraID, jest.fn());
            await Promise.resolve();
            await Promise.resolve();
            video.fireCanplay();
            return { video, track, turtles, setCameraID, doShowImage, doShowVideoFrame };
        };

        beforeEach(() => jest.useFakeTimers());
        afterEach(() => {
            CameraManager.reset();
            jest.useRealTimers();
        });

        test("releases the webcam by itself once the photo has been taken and the camera is idle", async () => {
            const { video, track } = await setupCamera();

            expect(track.stop).not.toHaveBeenCalled();
            jest.advanceTimersByTime(2000);

            expect(track.stop).toHaveBeenCalledTimes(1);
            expect(video.srcObject).toBeNull();
        });

        test("a further Camera call inside the idle window keeps the stream open", async () => {
            const { track, turtles, setCameraID } = await setupCamera();

            jest.advanceTimersByTime(1500);
            doUseCamera(["x"], turtles, 0, false, null, setCameraID, jest.fn());
            jest.advanceTimersByTime(1500);

            // 3s since the first photo, but the second call restarted the idle timer.
            expect(track.stop).not.toHaveBeenCalled();
            jest.advanceTimersByTime(600);
            expect(track.stop).toHaveBeenCalledTimes(1);
        });

        test("starting Video before the still-photo deadline cancels the idle release", async () => {
            const { track, turtles, setCameraID, doShowVideoFrame } = await setupCamera(false);

            jest.advanceTimersByTime(1000);
            doUseCamera(["x"], turtles, 0, true, null, setCameraID, jest.fn());
            expect(CameraManager.idleTimer).toBeNull();

            // Run well past the original 2000 ms deadline of the still photo.
            jest.advanceTimersByTime(2000);
            expect(track.stop).not.toHaveBeenCalled();

            // Video frames keep being drawn.
            const framesBefore = doShowVideoFrame.mock.calls.length;
            jest.advanceTimersByTime(500);
            expect(doShowVideoFrame.mock.calls.length).toBeGreaterThan(framesBefore);
        });

        test("a still photo taken while Video is running does not release the stream", async () => {
            const { track, turtles, setCameraID, doShowVideoFrame } = await setupCamera(true);
            expect(CameraManager.intervalId).not.toBeNull();

            // Take a still photo while the video capture interval is active.
            doUseCamera(["x"], turtles, 0, false, null, setCameraID, jest.fn());
            expect(CameraManager.idleTimer).not.toBeNull();

            // Run past the photo's 2000 ms release deadline: the intervalId
            // guard must keep the stream open.
            jest.advanceTimersByTime(2500);
            expect(track.stop).not.toHaveBeenCalled();
            expect(CameraManager.intervalId).not.toBeNull();

            // Video frames continue.
            const framesBefore = doShowVideoFrame.mock.calls.length;
            jest.advanceTimersByTime(500);
            expect(doShowVideoFrame.mock.calls.length).toBeGreaterThan(framesBefore);
        });

        test("Stop cancels the pending idle release so it cannot fire twice", async () => {
            const { track, setCameraID } = await setupCamera();

            doStopVideoCam(null, setCameraID);
            expect(track.stop).toHaveBeenCalledTimes(1);

            jest.advanceTimersByTime(5000);
            expect(track.stop).toHaveBeenCalledTimes(1);
            expect(CameraManager.idleTimer).toBeNull();
        });

        test("no release is scheduled while the camera permission is still pending", () => {
            makeDom();
            Object.defineProperty(global.navigator, "mediaDevices", {
                configurable: true,
                value: { getUserMedia: jest.fn(() => new Promise(() => {})) }
            });
            CameraManager.reset();
            const { turtles } = makeTurtles();

            doUseCamera(["x"], turtles, 0, false, null, jest.fn(), jest.fn());
            jest.advanceTimersByTime(10000);

            expect(CameraManager.idleTimer).toBeNull();
        });
    });

    test("a Stop followed by a fresh Camera+Show run behaves like a first run again", async () => {
        const dom = makeDom();
        const turtlesCtx = makeTurtles();
        jest.spyOn(window, "setInterval").mockImplementation(() => 7);
        navigator.mediaDevices = {
            getUserMedia: jest.fn(() => Promise.resolve({ getTracks: () => [] }))
        };

        doUseCamera(["t"], turtlesCtx.turtles, "t", false, null, jest.fn(), jest.fn());
        await Promise.resolve();
        dom.video.fireCanplay();
        expect(turtlesCtx.doShowImage).toHaveBeenCalledTimes(1);

        document.querySelector = jest.fn(selector =>
            selector === "#camVideo" ? { pause: jest.fn(), srcObject: null } : null
        );
        doStopVideoCam(7, jest.fn());
        expect(CameraManager.isSetup).toBe(false);

        // Re-wire the DOM for the next run, exactly like a fresh Camera+Show.
        document.querySelector =
            dom.video &&
            jest.fn(selector => {
                if (selector === "#camVideo") return dom.video;
                if (selector === "#camCanvas") return dom.canvas;
                return null;
            });
        doUseCamera(["t"], turtlesCtx.turtles, "t", false, null, jest.fn(), jest.fn());
        await Promise.resolve();
        dom.video.fireCanplay();
        expect(turtlesCtx.doShowImage).toHaveBeenCalledTimes(2);
    });
    test("stale getUserMedia requests do not clear _pendingRequest of newer requests", async () => {
        CameraManager.isSetup = false;
        CameraManager._pendingRequest = false;
        const dom = makeDom();
        const turtlesCtx = makeTurtles();
        let resolveFirst;
        let resolveSecond;
        const firstPromise = new Promise(r => {
            resolveFirst = r;
        });
        const secondPromise = new Promise(r => {
            resolveSecond = r;
        });

        const track1 = { stop: jest.fn() };
        const track2 = { stop: jest.fn() };

        let requestCount = 0;
        navigator.mediaDevices.getUserMedia = jest.fn(() => {
            requestCount++;
            return requestCount === 1 ? firstPromise : secondPromise;
        });

        doUseCamera(["t"], turtlesCtx.turtles, "t", false, null, jest.fn(), jest.fn());
        expect(CameraManager._pendingRequest).toBe(true);
        expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(1);

        document.querySelector = jest.fn(() => ({ pause: jest.fn(), srcObject: null }));
        doStopVideoCam(null, jest.fn());

        document.querySelector = jest.fn(selector => {
            if (selector === "#camVideo") return dom.video;
            if (selector === "#camCanvas") return dom.canvas;
            return null;
        });
        doUseCamera(["t"], turtlesCtx.turtles, "t", false, null, jest.fn(), jest.fn());
        expect(CameraManager._pendingRequest).toBe(true);
        expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledTimes(2);

        resolveFirst({ getTracks: () => [track1] });
        await firstPromise;

        expect(CameraManager._pendingRequest).toBe(true);
        expect(track1.stop).toHaveBeenCalled();
        expect(dom.video.srcObject).toBeNull();

        const secondStream = { getTracks: () => [track2] };
        resolveSecond(secondStream);
        await secondPromise;
        expect(CameraManager._pendingRequest).toBe(false);
        expect(dom.video.srcObject).toBe(secondStream);
    });
});
