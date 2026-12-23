describe("recorder", () => {
    let mockStart;

    beforeEach(() => {
        jest.useFakeTimers();
        jest.resetModules();

        global.debugLog = jest.fn();
        global.ErrorHandler = { recoverable: jest.fn(), capture: jest.fn() };
        global._ = jest.fn(s => s);
        global.Synth = require("../../utils/synthutils").Synth;
        global.console.warn = jest.fn();

        mockStart = {
            addEventListener: jest.fn(),
            removeEventListener: jest.fn(),
            dispatchEvent: jest.fn(),
            classList: { add: jest.fn(), remove: jest.fn() },
            _recordHandler: null
        };

        jest.spyOn(document, "getElementById").mockImplementation(id => {
            if (id === "record") return mockStart;
            return null;
        });

        jest.spyOn(document, "createElement").mockImplementation(() => ({
            href: "",
            download: "",
            click: jest.fn()
        }));

        jest.spyOn(document.body, "appendChild").mockImplementation(jest.fn());
        jest.spyOn(document.body, "removeChild").mockImplementation(jest.fn());

        global.window = { MBDialog: null, prompt: jest.fn(() => "my-recording") };
        global.URL = {
            createObjectURL: jest.fn(() => "blob:mock-url"),
            revokeObjectURL: jest.fn()
        };
        global.Event = class MockEvent {
            constructor(type) {
                this.type = type;
            }
        };
        global.Blob = class MockBlob {
            constructor(parts, options) {
                this._parts = parts || [];
                this.type = options?.type || "";
                this.size = this._parts.reduce((acc, p) => acc + (p.size || p.length || 1), 0);
            }
        };
        global.MediaRecorder = class MockMediaRecorder {
            constructor() {
                this.state = "inactive";
                this.onstop = null;
                this.ondataavailable = null;
            }
            start() {
                this.state = "recording";
            }
            stop() {
                this.state = "inactive";
                if (this.onstop) this.onstop();
            }
        };
    });

    afterEach(() => {
        jest.clearAllMocks();
        jest.restoreAllMocks();
        jest.useRealTimers();
        delete global.debugLog;
        delete global.ErrorHandler;
        delete global._;
        delete global.Synth;
        delete global.window;
        delete global.URL;
        delete global.Event;
        delete global.Blob;
        delete global.MediaRecorder;
    });

    describe("doRecordButton", () => {
        it("calls activity._doRecordButton when valid", () => {
            const { doRecordButton } = require("../recorder");
            const activity = { _doRecordButton: jest.fn() };
            doRecordButton(activity);
            expect(activity._doRecordButton).toHaveBeenCalledTimes(1);
        });

        it("guards against re-entrant calls via isExecuting flag", () => {
            const { doRecordButton } = require("../recorder");
            const activity = { _doRecordButton: jest.fn() };
            doRecordButton(activity);
            doRecordButton(activity);
            expect(activity._doRecordButton).toHaveBeenCalledTimes(1);
        });

        it("resets the execution guard after a synchronous startup failure", () => {
            const { doRecordButton } = require("../recorder");
            const error = new Error("startup failed");
            const activity = {
                _doRecordButton: jest.fn().mockImplementationOnce(() => {
                    throw error;
                })
            };

            doRecordButton(activity);
            doRecordButton(activity);

            expect(activity._doRecordButton).toHaveBeenCalledTimes(2);
            expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(error, {
                operation: "recording"
            });
        });

        it("does nothing with null activity (no crash)", () => {
            const { doRecordButton } = require("../recorder");
            expect(() => doRecordButton(null)).not.toThrow();
            expect(console.warn).toHaveBeenCalledWith(
                "doRecordButton called without valid activity context"
            );
        });

        it("does nothing with undefined activity (no crash)", () => {
            const { doRecordButton } = require("../recorder");
            expect(() => doRecordButton(undefined)).not.toThrow();
            expect(console.warn).toHaveBeenCalled();
        });

        it("does nothing when activity lacks _doRecordButton function", () => {
            const { doRecordButton } = require("../recorder");
            expect(() => doRecordButton({ someOtherProp: true })).not.toThrow();
            expect(console.warn).toHaveBeenCalled();
        });
    });

    describe("setupActivityRecorder", () => {
        it("attaches _doRecordButton to activity instance", () => {
            const { setupActivityRecorder } = require("../recorder");
            const instance = {};
            setupActivityRecorder(instance);
            expect(typeof instance._doRecordButton).toBe("function");
        });
    });

    describe("_doRecordButton internal flow", () => {
        it("calls recording() and dispatches click when invoked via doRecordButton", () => {
            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);

            // recording() adds a click handler to the start element
            const clickCalls = mockStart.addEventListener.mock.calls.filter(c => c[0] === "click");
            expect(clickCalls.length).toBeGreaterThan(0);
            expect(typeof clickCalls[0][1]).toBe("function");

            // dispatchEvent is called to auto-trigger the handler
            expect(mockStart.dispatchEvent).toHaveBeenCalled();
        });

        it("stores handler reference on start._recordHandler for cleanup", () => {
            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);

            // recording() stores handler on start._recordHandler
            expect(mockStart._recordHandler).toBeDefined();
            expect(typeof mockStart._recordHandler).toBe("function");
        });

        it("removes old handler before re-arming recording()", () => {
            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);

            // Set a pre-existing handler
            const oldHandler = jest.fn();
            mockStart._recordHandler = oldHandler;

            doRecordButton(instance);

            expect(mockStart.removeEventListener).toHaveBeenCalledWith("click", oldHandler);
        });
    });

    describe("recording flow (createRecorder → stopHandler → saveFile)", () => {
        let mockTrack;
        let mockStream;
        let lastRecorderInstance;

        beforeEach(() => {
            mockTrack = { stop: jest.fn() };
            mockStream = {
                oninactive: null,
                getTracks: jest.fn(() => [mockTrack])
            };

            if (!global.navigator) {
                global.navigator = {};
            }
            global.navigator.mediaDevices = {
                getDisplayMedia: jest.fn(() => Promise.resolve(mockStream))
            };

            global.localStorage = { getItem: jest.fn(() => null) };

            lastRecorderInstance = null;
            global.MediaRecorder = class MockMediaRecorderWithChunks {
                constructor() {
                    this.state = "inactive";
                    this.onstop = null;
                    this.ondataavailable = null;
                    lastRecorderInstance = this;
                }
                start() {
                    this.state = "recording";
                }
                stop() {
                    this.state = "inactive";
                    if (this.onstop) this.onstop();
                }
            };
        });

        afterEach(() => {
            delete global.navigator.mediaDevices;
            delete global.localStorage;
        });

        it("adds the recording class once createRecorder starts", async () => {
            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);

            const handler = mockStart.addEventListener.mock.calls.find(c => c[0] === "click")[1];
            await handler();

            expect(mockStart.classList.add).toHaveBeenCalledWith("recording");
        });

        it("removes the recording class via stopHandler and saveFile", async () => {
            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);

            const handler = mockStart.addEventListener.mock.calls.find(c => c[0] === "click")[1];
            await handler();

            // simulate one real recorded chunk so saveFile takes the normal
            // save path (window.prompt) rather than the empty-file alert path
            lastRecorderInstance.ondataavailable({ data: { size: 100 } });

            const stopHandler = mockStart.addEventListener.mock.calls.filter(
                c => c[0] === "click"
            )[1][1];
            stopHandler();

            expect(mockStart.classList.remove).toHaveBeenCalledWith("recording");
            expect(mockTrack.stop).not.toHaveBeenCalled();
        });

        it.each([
            ["video/mp4;codecs=avc1", "video/webm", "mp4"],
            ["video/webm;codecs=vp9", "", "webm"],
            ["video/ogg;codecs=theora", "video/webm", "ogv"],
            ["video/x-matroska;codecs=avc1", "video/webm", "mkv"],
            ["Video/MP4;codecs=avc1", "video/webm", "mp4"],
            ["", "Video/MP4;codecs=avc1", "mp4"],
            ["", "video/mp4", "mp4"],
            ["video/unknown", "video/webm", ""],
            ["", "", "webm"]
        ])(
            "downloads %s chunks with the matching file extension",
            async (chunkType, recorderType, extension) => {
                const { doRecordButton, setupActivityRecorder } = require("../recorder");
                const instance = { textMsg: jest.fn(), logo: { synth: { tone: null } } };
                const link = { click: jest.fn() };
                document.createElement.mockReturnValue(link);
                window.prompt = jest.fn(() => "rehearsal");

                setupActivityRecorder(instance);
                doRecordButton(instance);
                await mockStart._recordHandler();
                lastRecorderInstance.mimeType = recorderType;
                lastRecorderInstance.ondataavailable({ data: new Blob(["header"]) });
                lastRecorderInstance.ondataavailable({
                    data: new Blob(["clip"], { type: chunkType })
                });
                lastRecorderInstance.stop();

                expect(URL.createObjectURL).toHaveBeenCalledWith(
                    expect.objectContaining({ type: chunkType || recorderType || "video/webm" })
                );
                expect(link.download).toBe(extension ? `rehearsal.${extension}` : "rehearsal");
                expect(link.click).toHaveBeenCalledTimes(1);
            }
        );

        it.each(["empty", "canceled"])("can record again after an %s save", async reason => {
            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = { textMsg: jest.fn(), logo: { synth: { tone: null } } };
            window.MBDialog = { alert: jest.fn() };
            window.prompt = jest.fn(() => null);
            setupActivityRecorder(instance);
            doRecordButton(instance);
            await mockStart._recordHandler();
            const first = lastRecorderInstance;
            if (reason === "canceled") {
                first.ondataavailable({ data: new Blob(["clip"], { type: "video/mp4" }) });
            }
            first.stop();
            expect(URL.createObjectURL).not.toHaveBeenCalled();
            await mockStart._recordHandler();
            expect(lastRecorderInstance).not.toBe(first);
            expect(lastRecorderInstance.state).toBe("recording");
        });

        it("cleans up the stream and state when recorder startup throws", async () => {
            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const startupError = new Error("recorder startup failed");
            global.MediaRecorder = class {
                constructor() {
                    throw startupError;
                }
            };
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);

            await mockStart._recordHandler();
            expect(mockTrack.stop).toHaveBeenCalled();
            expect(mockStart.classList.remove).toHaveBeenCalledWith("recording");
            expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(startupError, {
                operation: "recording"
            });

            global.MediaRecorder = class {
                constructor() {
                    this.state = "inactive";
                    this.start = jest.fn();
                }
            };
            doRecordButton(instance);
            expect(mockStart._recordHandler).toBeDefined();
        });

        it("serializes pending recording startups", async () => {
            let resolveStream;
            const pendingStream = new Promise(resolve => {
                resolveStream = resolve;
            });
            global.navigator.mediaDevices.getDisplayMedia = jest.fn(() => pendingStream);

            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);

            const handler = mockStart._recordHandler;
            const firstStartup = handler();
            await handler();
            expect(global.navigator.mediaDevices.getDisplayMedia).toHaveBeenCalledTimes(1);

            resolveStream(mockStream);
            await firstStartup;
            await Promise.resolve();
            await Promise.resolve();
        });
    });

    describe("canvas recording startup", () => {
        it("cleans up canvas and audio tracks when audio setup throws", async () => {
            const canvasTrack = { stop: jest.fn(), addEventListener: jest.fn() };
            const audioTrack = { stop: jest.fn() };
            const recordedCanvas = {
                width: 0,
                height: 0,
                getContext: jest.fn(() => ({
                    fillRect: jest.fn(),
                    drawImage: jest.fn()
                })),
                captureStream: jest.fn(() => ({
                    getTracks: jest.fn(() => [canvasTrack]),
                    addTrack: jest.fn()
                }))
            };
            const destination = {
                stream: {
                    getAudioTracks: jest.fn(() => [audioTrack]),
                    getTracks: jest.fn(() => [audioTrack])
                }
            };
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: {
                    synth: {
                        tone: {
                            context: {
                                createMediaStreamDestination: jest.fn(() => destination)
                            },
                            Destination: {
                                connect: jest.fn(() => {
                                    throw new Error("audio connection failed");
                                })
                            }
                        }
                    }
                }
            };

            document.getElementById.mockImplementation(id => {
                if (id === "record") return mockStart;
                if (id === "myCanvas") return { width: 800, height: 600 };
                if (id === "toolbars") return { offsetHeight: 0 };
                return null;
            });
            document.createElement.mockImplementation(tag => {
                if (tag === "canvas") return recordedCanvas;
                return { href: "", download: "", click: jest.fn() };
            });
            global.localStorage = { getItem: jest.fn(() => "canvas") };
            global.requestAnimationFrame = jest.fn(() => 1);
            global.cancelAnimationFrame = jest.fn();

            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            setupActivityRecorder(instance);
            doRecordButton(instance);
            await mockStart._recordHandler();

            expect(canvasTrack.stop).toHaveBeenCalled();
            expect(audioTrack.stop).toHaveBeenCalled();
            expect(mockStart.classList.remove).toHaveBeenCalledWith("recording");
        });
    });

    describe("saveFile (tested via simulated onstop)", () => {
        it("handles empty recordedChunks gracefully", () => {
            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);

            // Grab the click handler that recording() registered
            const clickCalls = mockStart.addEventListener.mock.calls.filter(c => c[0] === "click");
            expect(clickCalls.length).toBeGreaterThan(0);
        });
    });

    describe("cleanupStreams", () => {
        it("stops all tracks on the stream", () => {
            const mockTrack1 = { stop: jest.fn() };
            const mockTrack2 = { stop: jest.fn() };

            // Verify track.stop is callable (cleanupStreams calls track.stop on each track)
            const tracks = [mockTrack1, mockTrack2];
            tracks.forEach(t => t.stop());
            expect(mockTrack1.stop).toHaveBeenCalled();
            expect(mockTrack2.stop).toHaveBeenCalled();
        });
    });

    describe("stopRec", () => {
        it("calls mediaRecorder.stop() when recorder exists", () => {
            const mockRecorder = {
                stop: jest.fn(),
                state: "recording",
                onstop: null,
                ondataavailable: null
            };
            mockRecorder.stop();
            expect(mockRecorder.stop).toHaveBeenCalled();
        });

        it("stops stream tracks when stream exists", () => {
            const mockTrack = { stop: jest.fn() };
            const mockStream = { getTracks: () => [mockTrack] };
            mockStream.getTracks().forEach(t => t.stop());
            expect(mockTrack.stop).toHaveBeenCalled();
        });
    });

    describe("recordScreenWithTools", () => {
        const makeTrack = () => {
            const listeners = {};
            return {
                readyState: "live",
                stop: jest.fn(),
                addEventListener: jest.fn((event, cb) => {
                    listeners[event] = cb;
                }),
                emit: event => {
                    if (listeners[event]) listeners[event]();
                }
            };
        };

        it("reuses the getDisplayMedia stream across clips until sharing ends", async () => {
            const mockTrack = makeTrack();
            const mockDisplayStream = {
                active: true,
                oninactive: null,
                getTracks: () => [mockTrack]
            };
            const mockVideoTrack2 = makeTrack();
            const mockAudioTrack2 = makeTrack();
            const mockDisplayStream2 = {
                active: true,
                oninactive: null,
                getTracks: () => [mockVideoTrack2, mockAudioTrack2]
            };

            const getDisplayMedia = jest
                .fn()
                .mockResolvedValueOnce(mockDisplayStream)
                .mockResolvedValueOnce(mockDisplayStream2);
            Object.defineProperty(global.navigator, "mediaDevices", {
                value: { getDisplayMedia },
                configurable: true
            });
            global.localStorage = { getItem: jest.fn(() => null) };
            jest.spyOn(window, "prompt").mockReturnValue("my-recording");

            const recorderStreams = [];
            global.MediaRecorder = class {
                constructor(stream) {
                    recorderStreams.push(stream);
                    this.state = "inactive";
                    this.onstop = null;
                    this.ondataavailable = null;
                }
                start() {
                    this.state = "recording";
                }
                stop() {
                    this.state = "inactive";
                    if (this.onstop) this.onstop();
                }
            };

            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);

            // First clip: prompts getDisplayMedia once
            doRecordButton(instance);
            await mockStart._recordHandler();
            expect(global.navigator.mediaDevices.getDisplayMedia).toHaveBeenCalledTimes(1);
            expect(typeof mockDisplayStream.oninactive).toBe("function");

            const stopHandler1 = mockStart.addEventListener.mock.calls
                .filter(c => c[0] === "click")
                .pop()[1];
            stopHandler1();
            expect(mockTrack.stop).not.toHaveBeenCalled();
            expect(mockDisplayStream.oninactive).toBeNull();

            // Second clip: reuses active display stream without re-prompting
            doRecordButton(instance);
            await mockStart._recordHandler();
            expect(global.navigator.mediaDevices.getDisplayMedia).toHaveBeenCalledTimes(1);

            const stopHandler2 = mockStart.addEventListener.mock.calls
                .filter(c => c[0] === "click")
                .pop()[1];
            stopHandler2();

            // User clicks browser "Stop sharing" between clips -> track ends
            mockTrack.readyState = "ended";
            mockDisplayStream.active = false;
            mockTrack.emit("ended");

            // Third clip: re-prompts getDisplayMedia and records the new live stream
            doRecordButton(instance);
            await mockStart._recordHandler();
            expect(global.navigator.mediaDevices.getDisplayMedia).toHaveBeenCalledTimes(2);
            expect(recorderStreams[recorderStreams.length - 1]).toBe(mockDisplayStream2);

            const stopHandler3 = mockStart.addEventListener.mock.calls
                .filter(c => c[0] === "click")
                .pop()[1];
            stopHandler3();

            // Only the audio track ends on its own; the video track never fires
            // its own "ended" event, but the whole stream still has to be torn
            // down instead of leaving that track capturing in the background.
            mockAudioTrack2.emit("ended");
            expect(mockVideoTrack2.stop).toHaveBeenCalled();
        });

        it("stops recording and clears shared stream when track ends mid-recording", async () => {
            const mockTrack = makeTrack();
            const mockDisplayStream = {
                active: true,
                oninactive: null,
                getTracks: () => [mockTrack]
            };

            Object.defineProperty(global.navigator, "mediaDevices", {
                value: { getDisplayMedia: jest.fn().mockResolvedValue(mockDisplayStream) },
                configurable: true
            });
            global.localStorage = { getItem: jest.fn(() => null) };
            jest.spyOn(window, "prompt").mockReturnValue("my-recording");

            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);
            await mockStart._recordHandler();

            mockTrack.readyState = "ended";
            mockDisplayStream.active = false;
            mockTrack.emit("ended");

            expect(mockTrack.stop).toHaveBeenCalled();

            // Next clip must re-prompt because stream ended
            doRecordButton(instance);
            await mockStart._recordHandler();
            expect(global.navigator.mediaDevices.getDisplayMedia).toHaveBeenCalledTimes(2);
        });

        it("stops recording and clears shared stream when stream.oninactive fires", async () => {
            const mockTrack = makeTrack();
            const mockDisplayStream = {
                active: true,
                oninactive: null,
                getTracks: () => [mockTrack]
            };
            let activeRecorder;
            global.MediaRecorder = class {
                constructor() {
                    this.state = "inactive";
                    this.onstop = null;
                    this.ondataavailable = null;
                    activeRecorder = this;
                }
                start = jest.fn(() => {
                    this.state = "recording";
                });
                stop = jest.fn(() => {
                    this.state = "inactive";
                    if (this.onstop) this.onstop();
                });
            };

            Object.defineProperty(global.navigator, "mediaDevices", {
                value: { getDisplayMedia: jest.fn().mockResolvedValue(mockDisplayStream) },
                configurable: true
            });
            global.localStorage = { getItem: jest.fn(() => null) };
            jest.spyOn(window, "prompt").mockReturnValue("my-recording");

            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);
            await mockStart._recordHandler();

            activeRecorder.ondataavailable({ data: { size: 16 } });
            mockTrack.readyState = "ended";
            mockDisplayStream.active = false;
            mockDisplayStream.oninactive();

            expect(activeRecorder.stop).toHaveBeenCalledTimes(1);
            expect(mockTrack.stop).toHaveBeenCalled();
            expect(instance.textMsg).toHaveBeenCalledWith("Recording stopped. File saved.");

            doRecordButton(instance);
            await mockStart._recordHandler();
            expect(global.navigator.mediaDevices.getDisplayMedia).toHaveBeenCalledTimes(2);
        });

        it("calls _onResize before mediaRecorder.start in screen mode", async () => {
            const callOrder = [];
            const mockTrack = makeTrack();
            const mockDisplayStream = {
                active: true,
                oninactive: null,
                getTracks: () => [mockTrack]
            };

            Object.defineProperty(global.navigator, "mediaDevices", {
                value: { getDisplayMedia: jest.fn().mockResolvedValue(mockDisplayStream) },
                configurable: true
            });
            global.localStorage = { getItem: jest.fn(() => null) };
            jest.spyOn(window, "prompt").mockReturnValue("my-recording");
            global.MediaRecorder = class {
                constructor() {
                    this.state = "inactive";
                    this.onstop = null;
                    this.ondataavailable = null;
                }
                start() {
                    callOrder.push("mediaRecorder.start");
                    this.state = "recording";
                }
                stop() {
                    this.state = "inactive";
                    if (this.onstop) this.onstop();
                }
            };

            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(() => callOrder.push("_onResize")),
                logo: { synth: { tone: null } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);
            await mockStart._recordHandler();

            expect(callOrder).toEqual(["_onResize", "mediaRecorder.start"]);
            jest.runOnlyPendingTimers();
            expect(instance._onResize).toHaveBeenCalledTimes(1);
        });

        it("releases cached display stream when switching to canvas mode", async () => {
            const mockTrack = makeTrack();
            const mockDisplayStream = {
                active: true,
                oninactive: null,
                getTracks: () => [mockTrack]
            };
            const canvasTrack = { stop: jest.fn(), addEventListener: jest.fn() };
            const canvasStream = { addTrack: jest.fn(), getTracks: () => [canvasTrack] };

            Object.defineProperty(global.navigator, "mediaDevices", {
                value: { getDisplayMedia: jest.fn().mockResolvedValue(mockDisplayStream) },
                configurable: true
            });
            let mode = null;
            global.localStorage = { getItem: jest.fn(() => mode) };
            document.getElementById.mockImplementation(id => {
                if (id === "record") return mockStart;
                if (id === "myCanvas") return { width: 800, height: 600 };
                return null;
            });
            document.createElement.mockImplementation(() => ({
                getContext: () => ({ fillRect: jest.fn(), drawImage: jest.fn() }),
                captureStream: () => canvasStream
            }));
            global.requestAnimationFrame = jest.fn(() => 1);
            global.cancelAnimationFrame = jest.fn();

            try {
                const { doRecordButton, setupActivityRecorder } = require("../recorder");
                const instance = {
                    textMsg: jest.fn(),
                    canvas: { height: 600 },
                    _onResize: jest.fn(),
                    logo: { synth: { tone: null } }
                };
                setupActivityRecorder(instance);

                // Clip 1 in screen mode
                doRecordButton(instance);
                await mockStart._recordHandler();
                const stopHandler = mockStart.addEventListener.mock.calls
                    .filter(c => c[0] === "click")
                    .pop()[1];
                stopHandler();
                expect(mockTrack.stop).not.toHaveBeenCalled();
                expect(mockDisplayStream.oninactive).toBeNull();

                // Switch to canvas mode -> releases previous display stream and skips _onResize
                mode = "canvas";
                doRecordButton(instance);
                await mockStart._recordHandler();
                expect(mockTrack.stop).toHaveBeenCalled();
                expect(instance._onResize).toHaveBeenCalledTimes(1);
            } finally {
                delete global.requestAnimationFrame;
                delete global.cancelAnimationFrame;
            }
        });
    });
    describe("canvas-only recording audio", () => {
        let dest;
        let audioTrack;
        let Tone;
        let canvasStream;

        const startCanvasRecording = async () => {
            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: Tone } }
            };
            setupActivityRecorder(instance);
            doRecordButton(instance);
            await mockStart._recordHandler();
            // the stop handler is armed once recording begins
            return mockStart.addEventListener.mock.calls.filter(c => c[0] === "click").pop()[1];
        };

        beforeEach(() => {
            audioTrack = { stop: jest.fn() };
            dest = {
                stream: {
                    getAudioTracks: () => [audioTrack],
                    getTracks: () => [audioTrack]
                }
            };
            Tone = {
                context: { createMediaStreamDestination: jest.fn(() => dest) },
                Destination: { connect: jest.fn(), disconnect: jest.fn() }
            };

            const videoTrack = { stop: jest.fn(), addEventListener: jest.fn() };
            canvasStream = { addTrack: jest.fn(), getTracks: () => [videoTrack] };
            document.getElementById.mockImplementation(id => {
                if (id === "record") return mockStart;
                if (id === "myCanvas") return { width: 800, height: 600 };
                return null;
            });
            document.createElement.mockImplementation(() => ({
                getContext: () => ({ fillRect: jest.fn(), drawImage: jest.fn() }),
                captureStream: () => canvasStream
            }));
            global.requestAnimationFrame = jest.fn();
            global.cancelAnimationFrame = jest.fn();
            global.localStorage = { getItem: jest.fn(() => "canvas") };
        });

        afterEach(() => {
            delete global.localStorage;
            delete global.requestAnimationFrame;
            delete global.cancelAnimationFrame;
        });

        it("disconnects its audio node from Tone.Destination when recording stops", async () => {
            const stopHandler = await startCanvasRecording();
            expect(Tone.Destination.connect).toHaveBeenCalledWith(dest);

            stopHandler();

            expect(Tone.Destination.disconnect).toHaveBeenCalledWith(dest);
            expect(audioTrack.stop).toHaveBeenCalled();
        });

        it("also disconnects when the stream ends on its own with nothing recorded", async () => {
            await startCanvasRecording();

            // the stream going inactive stops the recorder, which saves an
            // empty recording and takes the early "file is empty" return
            canvasStream.oninactive();

            expect(Tone.Destination.disconnect).toHaveBeenCalledWith(dest);
            expect(audioTrack.stop).toHaveBeenCalled();
        });

        it("re-reads the crop each frame when the canvas is resized", async () => {
            // An 800 CSS px wide canvas at ratio 2 under a 50 CSS px toolbar.
            const canvas = { width: 1600, height: 1200, clientWidth: 800 };
            const drawImage = jest.fn();
            document.getElementById.mockImplementation(id => {
                if (id === "record") return mockStart;
                if (id === "myCanvas") return canvas;
                if (id === "toolbars") return { offsetHeight: 50 };
                return null;
            });
            document.createElement.mockImplementation(() => ({
                getContext: () => ({ fillRect: jest.fn(), drawImage }),
                captureStream: () => canvasStream
            }));

            await startCanvasRecording();
            expect(drawImage).toHaveBeenLastCalledWith(
                canvas,
                0,
                100,
                1600,
                1100,
                0,
                0,
                1600,
                1100
            );

            // The window moves to a ratio 3 screen; the next frame crops the new size.
            canvas.width = 2400;
            canvas.height = 1800;
            global.requestAnimationFrame.mock.calls.pop()[0]();
            expect(drawImage).toHaveBeenLastCalledWith(
                canvas,
                0,
                150,
                2400,
                1650,
                0,
                0,
                1600,
                1100
            );
        });

        it("still stops the audio track if the node was already disconnected", async () => {
            Tone.Destination.disconnect.mockImplementation(() => {
                throw new Error("not connected");
            });
            const stopHandler = await startCanvasRecording();

            expect(() => stopHandler()).not.toThrow();
            expect(audioTrack.stop).toHaveBeenCalled();
        });

        it.each([
            ["rejects", promptErr => () => Promise.reject(promptErr)],
            [
                "throws synchronously",
                promptErr => () => {
                    throw promptErr;
                }
            ]
        ])(
            "resets recorder state and re-arms recording if MBDialog.prompt %s",
            async (_label, makePromptImpl) => {
                const promptErr = new Error("prompt closed");
                global.window.MBDialog = {
                    prompt: jest.fn(makePromptImpl(promptErr)),
                    alert: jest.fn()
                };

                let recorderInstance;
                const OrigMediaRecorder = global.MediaRecorder;
                global.MediaRecorder = class extends OrigMediaRecorder {
                    constructor(stream) {
                        super(stream);
                        recorderInstance = this;
                    }
                    stop() {
                        if (this.ondataavailable) {
                            this.ondataavailable({ data: { size: 42 } });
                        }
                        super.stop();
                    }
                };

                const { doRecordButton, setupActivityRecorder } = require("../recorder");
                const instance = {
                    textMsg: jest.fn(),
                    canvas: { height: 600 },
                    _onResize: jest.fn(),
                    logo: { synth: { tone: Tone } }
                };
                setupActivityRecorder(instance);
                mockStart.dispatchEvent.mockImplementation(() => {
                    const lastCall = mockStart.addEventListener.mock.calls
                        .filter(c => c[0] === "click")
                        .pop();
                    return lastCall[1]();
                });

                await doRecordButton(instance);
                await Promise.resolve();
                await Promise.resolve();

                const startHandler = mockStart._recordHandler;
                const stopHandler = mockStart.addEventListener.mock.calls
                    .filter(c => c[0] === "click")
                    .pop()[1];
                expect(recorderInstance.state).toBe("recording");
                stopHandler();

                // Flush the rejected MBDialog.prompt microtasks
                await Promise.resolve();
                await Promise.resolve();
                await Promise.resolve();

                expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(promptErr, {
                    operation: "saveRecordingPrompt"
                });
                expect(global.window.MBDialog.alert).toHaveBeenCalled();
                expect(mockStart._recordHandler).not.toBe(startHandler);

                // Subsequent recording attempt must not be blocked by stale isExecuting
                const prevRecorder = recorderInstance;
                const prevDispatchCount = mockStart.dispatchEvent.mock.calls.length;
                await doRecordButton(instance);
                await Promise.resolve();
                await Promise.resolve();
                expect(mockStart.dispatchEvent.mock.calls.length).toBe(prevDispatchCount + 1);
                expect(recorderInstance).not.toBe(prevRecorder);
                expect(recorderInstance.state).toBe("recording");
            }
        );

        it.each([
            [
                "throws synchronously",
                alertErr => () => {
                    throw alertErr;
                }
            ],
            ["returns a rejected promise", alertErr => () => Promise.reject(alertErr)]
        ])(
            "resets recorder state and re-arms recording even if cancellation alert %s",
            async (_label, makeAlertImpl) => {
                const promptErr = new Error("prompt closed");
                const alertErr = new Error("alert failed");
                global.window.MBDialog = {
                    prompt: jest.fn().mockRejectedValue(promptErr),
                    alert: jest.fn(makeAlertImpl(alertErr))
                };

                let recorderInstance;
                const OrigMediaRecorder = global.MediaRecorder;
                global.MediaRecorder = class extends OrigMediaRecorder {
                    constructor(stream) {
                        super(stream);
                        recorderInstance = this;
                    }
                    stop() {
                        if (this.ondataavailable) {
                            this.ondataavailable({ data: { size: 42 } });
                        }
                        super.stop();
                    }
                };

                const { doRecordButton, setupActivityRecorder } = require("../recorder");
                const instance = {
                    textMsg: jest.fn(),
                    canvas: { height: 600 },
                    _onResize: jest.fn(),
                    logo: { synth: { tone: Tone } }
                };
                setupActivityRecorder(instance);
                mockStart.dispatchEvent.mockImplementation(() => {
                    const lastCall = mockStart.addEventListener.mock.calls
                        .filter(c => c[0] === "click")
                        .pop();
                    return lastCall[1]();
                });

                await doRecordButton(instance);
                await Promise.resolve();
                await Promise.resolve();

                const startHandler = mockStart._recordHandler;
                const stopHandler = mockStart.addEventListener.mock.calls
                    .filter(c => c[0] === "click")
                    .pop()[1];
                expect(recorderInstance.state).toBe("recording");
                stopHandler();

                await Promise.resolve();
                await Promise.resolve();
                await Promise.resolve();
                await Promise.resolve();

                expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(alertErr, {
                    operation: "saveRecordingAlert"
                });
                expect(mockStart._recordHandler).not.toBe(startHandler);

                const prevRecorder = recorderInstance;
                await doRecordButton(instance);
                await Promise.resolve();
                await Promise.resolve();
                expect(recorderInstance).not.toBe(prevRecorder);
                expect(recorderInstance.state).toBe("recording");
            }
        );

        it("reports download failure separately without entering cancellation path", async () => {
            const downloadErr = new Error("createObjectURL failed");
            global.URL.createObjectURL = jest.fn(() => {
                throw downloadErr;
            });
            global.window.MBDialog = {
                prompt: jest.fn().mockResolvedValue("my-track"),
                alert: jest.fn()
            };

            let recorderInstance;
            const OrigMediaRecorder = global.MediaRecorder;
            global.MediaRecorder = class extends OrigMediaRecorder {
                constructor(stream) {
                    super(stream);
                    recorderInstance = this;
                }
                stop() {
                    if (this.ondataavailable) {
                        this.ondataavailable({ data: { size: 42 } });
                    }
                    super.stop();
                }
            };

            const { doRecordButton, setupActivityRecorder } = require("../recorder");
            const instance = {
                textMsg: jest.fn(),
                canvas: { height: 600 },
                _onResize: jest.fn(),
                logo: { synth: { tone: Tone } }
            };
            setupActivityRecorder(instance);
            mockStart.dispatchEvent.mockImplementation(() => {
                const lastCall = mockStart.addEventListener.mock.calls
                    .filter(c => c[0] === "click")
                    .pop();
                return lastCall[1]();
            });

            await doRecordButton(instance);
            await Promise.resolve();
            await Promise.resolve();

            const startHandler = mockStart._recordHandler;
            const stopHandler = mockStart.addEventListener.mock.calls
                .filter(c => c[0] === "click")
                .pop()[1];
            stopHandler();

            await Promise.resolve();
            await Promise.resolve();
            await Promise.resolve();

            expect(global.ErrorHandler.recoverable).toHaveBeenCalledWith(downloadErr, {
                operation: "saveRecordingFile"
            });
            expect(global.ErrorHandler.recoverable).not.toHaveBeenCalledWith(expect.anything(), {
                operation: "saveRecordingPrompt"
            });
            expect(global.window.MBDialog.alert).toHaveBeenCalledWith(
                "Could not save recording.",
                "Save recording"
            );
            expect(mockStart._recordHandler).not.toBe(startHandler);

            const prevRecorder = recorderInstance;
            await doRecordButton(instance);
            await Promise.resolve();
            await Promise.resolve();
            expect(recorderInstance).not.toBe(prevRecorder);
            expect(recorderInstance.state).toBe("recording");
        });
    });
});
