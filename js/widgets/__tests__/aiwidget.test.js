// Copyright (c) 2026 Music Blocks contributors
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

/* global jest, describe, it, expect, beforeEach, afterEach */

const { AIWidget, getGroqApiKey, setGroqApiKey } = require("../aiwidget");

// Mock globals
global._ = jest.fn(str => str);
global.announceToScreenReader = jest.fn();
global.docById = jest.fn(() => ({
    style: {},
    appendChild: jest.fn(),
    addEventListener: jest.fn(),
    innerHTML: ""
}));
global.toFraction = jest.fn(d => [1, d]); // Simple mock: 1/d
global.ensureABCJS = jest.fn(() => Promise.resolve());
global.Tone = {
    Analyser: jest.fn(() => ({
        connect: jest.fn(),
        dispose: jest.fn()
    }))
};
global.ABCJS = {
    parseOnly: jest.fn(() => [])
};
global.getVoiceSynthName = jest.fn(() => "mock-synth");
global.platformColor = jest.fn(() => "#000000");
global.slicePath = jest.fn(p => p);
global.instruments = [{}];
global.REFERENCESAMPLE = "electronic synth";

describe("AIWidget Instance", () => {
    let aiWidget;
    let mockActivity;
    let originalFetch;
    let originalCustomSamples;
    let originalInstruments;
    let originalToneAnalyser;
    let originalWindowFor;

    beforeEach(() => {
        sessionStorage.clear();
        mockActivity = {
            logo: {
                synth: {
                    loadSynth: jest.fn()
                },
                textMsg: jest.fn()
            },
            blocks: {
                loadNewBlocks: jest.fn()
            },
            errorMsg: jest.fn(),
            textMsg: jest.fn()
        };

        // Setup widgetWindows on the global window object
        global.window.widgetWindows = {
            windowFor: jest.fn(() => ({
                clear: jest.fn(),
                show: jest.fn(),
                destroy: jest.fn(),
                sendToCenter: jest.fn(),
                isMaximized: jest.fn(() => false),
                getWidgetFrame: jest.fn(() => ({
                    getBoundingClientRect: jest.fn(() => ({ width: 800, height: 600 }))
                })),
                getWidgetBody: jest.fn(() => {
                    const div = document.createElement("div");
                    div.getBoundingClientRect = jest.fn(() => ({ width: 800, height: 600 }));
                    return div;
                }),
                addButton: jest.fn(() => ({
                    onclick: null
                })),
                addCheckbox: jest.fn(() => ({
                    onclick: null
                })),
                addSlider: jest.fn(() => ({
                    oninput: null
                })),
                addLabel: jest.fn(() => ({})),
                onclose: null,
                onmaximize: null,
                onresize: null
            }))
        };

        aiWidget = new AIWidget();
        // Since aiwidget.js uses wheelnav as a global if present
        global.wheelnav = jest.fn();
        originalFetch = global.fetch;

        originalCustomSamples = global.CUSTOMSAMPLES;
        originalInstruments = global.instruments;
        originalToneAnalyser = global.Tone?.Analyser;
        originalWindowFor = global.window?.widgetWindows?.windowFor;
    });

    afterEach(() => {
        global.fetch = originalFetch;
        global.CUSTOMSAMPLES = originalCustomSamples;
        global.instruments = originalInstruments;

        if (global.Tone) {
            global.Tone.Analyser = originalToneAnalyser;
        }

        if (global.window?.widgetWindows) {
            global.window.widgetWindows.windowFor = originalWindowFor;
        }

        delete window.MBDialog;
        jest.restoreAllMocks();
        jest.useRealTimers();
    });

    it("should initialize correctly", () => {
        aiWidget.init(mockActivity);
        expect(aiWidget.activity).toBe(mockActivity);
        expect(mockActivity.logo.synth.loadSynth).toHaveBeenCalled();
    });

    it("announces AI opened", () => {
        aiWidget.init(mockActivity);
        expect(announceToScreenReader).toHaveBeenCalledWith("AI opened");
    });

    it("announces AI closed on onclose", () => {
        aiWidget.init(mockActivity);
        announceToScreenReader.mockClear();

        aiWidget.widgetWindow.onclose();

        expect(announceToScreenReader).toHaveBeenCalledWith("AI closed");
    });

    it("should retain both pitch analysers after initialization", () => {
        aiWidget.init(mockActivity);

        expect(aiWidget.pitchAnalysers[0]).toBeDefined();
        expect(aiWidget.pitchAnalysers[1]).toBeDefined();
    });

    it("updates the play button's accessible name when resuming and pausing", () => {
        aiWidget.init(mockActivity);
        const onclick = aiWidget.playBtn.onclick;
        aiWidget.playBtn = document.createElement("div");

        aiWidget.resume();
        expect(aiWidget.isMoving).toBe(true);
        expect(aiWidget.playBtn.getAttribute("aria-label")).toBe("Pause");

        onclick();
        expect(aiWidget.isMoving).toBe(false);
        expect(aiWidget.playBtn.getAttribute("aria-label")).toBe("Play");
    });

    it.each([
        [
            "unsupported audio",
            () => {
                global.ABCJS = {
                    renderAbc: jest.fn(() => [{ millisecondsPerMeasure: jest.fn(() => 1000) }]),
                    synth: { supportsAudio: jest.fn(() => false) }
                };
            },
            "Audio not supported in this browser."
        ],
        [
            "a synth error",
            () => {
                global.ABCJS = {
                    renderAbc: jest.fn(() => [{ millisecondsPerMeasure: jest.fn(() => 1000) }]),
                    synth: {
                        supportsAudio: jest.fn(() => true),
                        CreateSynth: jest.fn(() => ({
                            init: jest.fn(() => Promise.reject(new Error("init failed"))),
                            prime: jest.fn(),
                            start: jest.fn(),
                            stop: jest.fn()
                        }))
                    }
                };
            },
            "Synth error: init failed"
        ],
        [
            "an ABCJS loading failure",
            () => {
                global.ensureABCJS.mockRejectedValueOnce(new Error("load failed"));
            },
            "Synth error: load failed"
        ],
        [
            "an ABC rendering exception",
            () => {
                global.ABCJS = {
                    renderAbc: jest.fn(() => {
                        throw new Error("render failed");
                    }),
                    synth: { supportsAudio: jest.fn(() => true) }
                };
            },
            "Synth error: render failed"
        ]
    ])(
        "resets the play button to Play when clicking Play hits %s",
        async (_label, setupErrorMocks, expectedError) => {
            const originalABCJS = global.ABCJS;
            const body = document.createElement("div");
            body.getBoundingClientRect = jest.fn(() => ({ width: 800, height: 600 }));
            const playButton = document.createElement("div");
            const baseWindowFor = global.window.widgetWindows.windowFor;

            global.window.widgetWindows.windowFor = jest.fn((...args) => ({
                ...baseWindowFor(...args),
                getWidgetBody: jest.fn(() => body),
                addButton: jest.fn(iconName =>
                    iconName === "play-button.svg" ? playButton : { onclick: null }
                )
            }));
            mockActivity.logo.synth.tone = {
                context: { resume: jest.fn(() => Promise.resolve()) }
            };
            setupErrorMocks();

            try {
                aiWidget.init(mockActivity);
                const textarea = body.querySelector("textarea");
                textarea.value = "X:1\nT:Test\nK:C\nC D E F |]\n";
                textarea.dispatchEvent(new Event("input"));

                playButton.onclick();
                await new Promise(resolve => setTimeout(resolve, 0));

                expect(mockActivity.errorMsg).toHaveBeenCalledWith(expectedError);
                expect(aiWidget.isMoving).toBe(false);
                expect(playButton.getAttribute("aria-label")).toBe("Play");
                expect(playButton.querySelector("img").title).toBe("Play");
            } finally {
                global.ABCJS = originalABCJS;
            }
        }
    );

    it("should dispose pitch analysers from the previous initialization", () => {
        const disconnectMock = jest.fn();
        const analysers = [];
        global.instruments = [
            {
                piano: {
                    disconnect: disconnectMock,
                    connect: jest.fn()
                }
            }
        ];
        global.Tone.Analyser = jest.fn(() => {
            const analyser = { dispose: jest.fn() };
            analysers.push(analyser);
            return analyser;
        });

        aiWidget.init(mockActivity);
        const firstAnalysers = analysers.slice();
        aiWidget.init(mockActivity);

        // Disposing analysers must never call disconnect(): Tone.js throws an
        // InvalidAccessError when disconnecting a destination the synth is not
        // connected to, which broke the widget on reopen (#6853).
        expect(disconnectMock).not.toHaveBeenCalled();
        for (const analyser of firstAnalysers) {
            expect(analyser.dispose).toHaveBeenCalledTimes(1);
        }
        expect(aiWidget.pitchAnalysers[0]).toBe(analysers[2]);
        expect(aiWidget.pitchAnalysers[1]).toBe(analysers[3]);
    });

    it("should dispose analysers before every repeated initialization", () => {
        const analysers = [];
        global.instruments = [
            {
                piano: {
                    disconnect: jest.fn(),
                    connect: jest.fn()
                }
            }
        ];
        global.Tone.Analyser = jest.fn(() => {
            const analyser = { dispose: jest.fn() };
            analysers.push(analyser);
            return analyser;
        });

        aiWidget.init(mockActivity);
        aiWidget.init(mockActivity);
        aiWidget.init(mockActivity);

        for (const analyser of analysers.slice(0, 4)) {
            expect(analyser.dispose).toHaveBeenCalledTimes(1);
        }
        for (const analyser of analysers.slice(4)) {
            expect(analyser.dispose).not.toHaveBeenCalled();
        }
    });

    it("should handle sample length warnings", () => {
        aiWidget.init(mockActivity);
        aiWidget.sampleData = "a".repeat(1333334); // Just over the limit
        aiWidget.getSampleLength();
        expect(mockActivity.errorMsg).toHaveBeenCalledWith(
            "Warning: Sample is bigger than 1MB.",
            undefined
        );
    });

    it("should debounce generate blocks action and prevent duplicate saves", () => {
        jest.useFakeTimers();
        let generateButtonHandler;
        mockActivity.storage = {
            groq_api_key: "test-key"
        };
        global.window.widgetWindows.windowFor = jest.fn(() => ({
            clear: jest.fn(),
            show: jest.fn(),
            destroy: jest.fn(),
            sendToCenter: jest.fn(),
            isMaximized: jest.fn(() => false),
            getWidgetFrame: jest.fn(() => ({
                getBoundingClientRect: jest.fn(() => ({ width: 800, height: 600 }))
            })),
            getWidgetBody: jest.fn(() => {
                const div = document.createElement("div");
                div.getBoundingClientRect = jest.fn(() => ({
                    width: 800,
                    height: 600
                }));
                return div;
            }),
            addButton: jest.fn(iconName => {
                const button = { onclick: null };
                if (iconName === "export-chunk.svg") {
                    generateButtonHandler = button;
                }
                return button;
            })
        }));
        aiWidget = new AIWidget();
        aiWidget._saveSample = jest.fn();
        aiWidget.init(mockActivity);
        generateButtonHandler.onclick();
        generateButtonHandler.onclick();
        generateButtonHandler.onclick();
        expect(aiWidget._saveSample).toHaveBeenCalledTimes(1);
        jest.advanceTimersByTime(1000);
        generateButtonHandler.onclick();
        expect(aiWidget._saveSample).toHaveBeenCalledTimes(2);
        jest.useRealTimers();
    });

    it("should clean up analysers and animation frames on widget close", () => {
        const cancelAnimationFrameMock = jest.fn();
        global.cancelAnimationFrame = cancelAnimationFrameMock;
        const disconnectMock = jest.fn();
        const analysers = [];
        global.Tone.Analyser = jest.fn(() => {
            const analyser = { dispose: jest.fn() };
            analysers.push(analyser);
            return analyser;
        });
        global.instruments = [
            {
                piano: {
                    disconnect: disconnectMock,
                    connect: jest.fn()
                }
            }
        ];
        let widgetInstance;
        global.window.widgetWindows.windowFor = jest.fn(() => {
            widgetInstance = {
                clear: jest.fn(),
                show: jest.fn(),
                destroy: jest.fn(),
                sendToCenter: jest.fn(),
                isMaximized: jest.fn(() => false),
                getWidgetFrame: jest.fn(() => ({
                    getBoundingClientRect: jest.fn(() => ({
                        width: 800,
                        height: 600
                    }))
                })),
                getWidgetBody: jest.fn(() => {
                    const div = document.createElement("div");
                    div.getBoundingClientRect = jest.fn(() => ({
                        width: 800,
                        height: 600
                    }));
                    return div;
                }),
                addButton: jest.fn(() => ({ onclick: null })),
                onclose: null
            };
            return widgetInstance;
        });
        aiWidget = new AIWidget();
        aiWidget.drawVisualIDs = {
            one: 11,
            two: 22
        };
        aiWidget.init(mockActivity);
        aiWidget.drawVisualIDs = {
            one: 11,
            two: 22
        };
        widgetInstance.onclose();
        expect(cancelAnimationFrameMock).toHaveBeenCalledWith(11);
        expect(cancelAnimationFrameMock).toHaveBeenCalledWith(22);
        expect(disconnectMock).not.toHaveBeenCalled();
        for (const analyser of analysers) {
            expect(analyser.dispose).toHaveBeenCalledTimes(1);
        }
        expect(widgetInstance.destroy).toHaveBeenCalled();
        expect(aiWidget.pitchAnalysers).toEqual({});
    });

    it("should handle synth initialization failures gracefully", async () => {
        const resumeMock = jest.fn(() => Promise.resolve());
        const initMock = jest.fn(() => Promise.reject(new Error("init failed")));
        global.ABCJS = {
            renderAbc: jest.fn(() => [
                {
                    millisecondsPerMeasure: jest.fn(() => 1000)
                }
            ]),
            synth: {
                supportsAudio: jest.fn(() => true),
                CreateSynth: jest.fn(() => ({
                    init: initMock,
                    prime: jest.fn(),
                    start: jest.fn(),
                    stop: jest.fn()
                }))
            }
        };
        aiWidget = new AIWidget();
        mockActivity.logo.synth = {
            tone: {
                context: {
                    resume: resumeMock
                }
            }
        };
        aiWidget.activity = mockActivity;
        await aiWidget._playABCSong();
        expect(mockActivity.errorMsg).toHaveBeenCalledWith(
            expect.stringContaining("Synth error: init failed")
        );
    });

    it("should prevent submission when API key is missing", () => {
        global.alert = jest.fn();
        aiWidget = new AIWidget();
        mockActivity.storage = {};
        const widgetBody = document.createElement("div");
        const widgetWindowMock = {
            clear: jest.fn(),
            show: jest.fn(),
            destroy: jest.fn(),
            sendToCenter: jest.fn(),
            isMaximized: jest.fn(() => false),
            getWidgetFrame: jest.fn(() => ({
                getBoundingClientRect: jest.fn(() => ({
                    width: 800,
                    height: 600
                }))
            })),
            getWidgetBody: jest.fn(() => widgetBody),
            addButton: jest.fn(() => ({ onclick: null }))
        };
        aiWidget.widgetWindow = widgetWindowMock;
        aiWidget.activity = mockActivity;
        aiWidget.makeCanvas(800, 400);
        const input = widgetBody.querySelector(".inputField");
        const submitButton = widgetBody.querySelector(".submitButton");
        input.value = "generate melody";
        global.fetch = jest.fn();
        submitButton.onclick();
        expect(global.alert).toHaveBeenCalled();
        expect(global.fetch).not.toHaveBeenCalled();
    });

    const useApiKeyWidgetWindow = capture => {
        global.window.widgetWindows.windowFor = jest.fn(() => ({
            clear: jest.fn(),
            show: jest.fn(),
            destroy: jest.fn(),
            sendToCenter: jest.fn(),
            isMaximized: jest.fn(() => false),
            getWidgetFrame: jest.fn(() => ({
                getBoundingClientRect: jest.fn(() => ({ width: 800, height: 600 }))
            })),
            getWidgetBody: jest.fn(() => document.createElement("div")),
            addButton: jest.fn(iconName => {
                const button = { onclick: null };
                if (iconName === "utility-button.svg") {
                    capture(button);
                }
                return button;
            })
        }));
    };

    it("shows the missing API key notice through MBDialog when it is available", () => {
        const mbAlert = jest.fn();
        global.alert = jest.fn();
        window.MBDialog = { alert: mbAlert };
        aiWidget = new AIWidget();
        mockActivity.storage = {};
        const widgetBody = document.createElement("div");
        aiWidget.widgetWindow = {
            clear: jest.fn(),
            show: jest.fn(),
            destroy: jest.fn(),
            sendToCenter: jest.fn(),
            isMaximized: jest.fn(() => false),
            getWidgetFrame: jest.fn(() => ({
                getBoundingClientRect: jest.fn(() => ({ width: 800, height: 600 }))
            })),
            getWidgetBody: jest.fn(() => widgetBody),
            addButton: jest.fn(() => ({ onclick: null }))
        };
        aiWidget.activity = mockActivity;
        aiWidget.makeCanvas(800, 400);
        widgetBody.querySelector(".inputField").value = "generate melody";
        global.fetch = jest.fn();

        widgetBody.querySelector(".submitButton").onclick();

        expect(mbAlert).toHaveBeenCalled();
        expect(global.alert).not.toHaveBeenCalled();
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it("stores the API key entered through the MBDialog prompt", async () => {
        let apiKeyButton;
        sessionStorage.clear();
        mockActivity.storage = {};
        window.MBDialog = { prompt: jest.fn().mockResolvedValue("  new-key  ") };
        useApiKeyWidgetWindow(button => {
            apiKeyButton = button;
        });

        aiWidget = new AIWidget();
        aiWidget.init(mockActivity);
        await apiKeyButton.onclick();

        expect(window.MBDialog.prompt).toHaveBeenCalledWith(
            expect.objectContaining({ defaultValue: "" })
        );
        expect(sessionStorage.getItem("groq_api_key")).toBe("new-key");
        expect(mockActivity.storage.groq_api_key).toBeUndefined();
    });

    it("passes a pre-existing API key to the MBDialog prompt as its default", async () => {
        let apiKeyButton;
        sessionStorage.clear();
        mockActivity.storage = { groq_api_key: "old-key" };
        window.MBDialog = { prompt: jest.fn().mockResolvedValue("old-key") };
        useApiKeyWidgetWindow(button => {
            apiKeyButton = button;
        });

        aiWidget = new AIWidget();
        aiWidget.init(mockActivity);
        await apiKeyButton.onclick();

        expect(window.MBDialog.prompt).toHaveBeenCalledWith(
            expect.objectContaining({ defaultValue: "old-key" })
        );
        expect(sessionStorage.getItem("groq_api_key")).toBe("old-key");
        expect(mockActivity.storage.groq_api_key).toBeUndefined();
    });

    it("keeps the stored API key when the MBDialog prompt is cancelled", async () => {
        let apiKeyButton;
        sessionStorage.clear();
        mockActivity.storage = { groq_api_key: "old-key" };
        window.MBDialog = { prompt: jest.fn().mockResolvedValue(null) };
        useApiKeyWidgetWindow(button => {
            apiKeyButton = button;
        });

        aiWidget = new AIWidget();
        aiWidget.init(mockActivity);
        await apiKeyButton.onclick();

        expect(sessionStorage.getItem("groq_api_key")).toBe("old-key");
        expect(mockActivity.storage.groq_api_key).toBeUndefined();
    });

    it("falls back to the browser prompt for the API key without MBDialog", async () => {
        let apiKeyButton;
        sessionStorage.clear();
        mockActivity.storage = { groq_api_key: "old-key" };
        global.prompt = jest.fn(() => "  fallback-key  ");
        useApiKeyWidgetWindow(button => {
            apiKeyButton = button;
        });

        aiWidget = new AIWidget();
        aiWidget.init(mockActivity);
        await apiKeyButton.onclick();

        expect(global.prompt).toHaveBeenCalled();
        expect(sessionStorage.getItem("groq_api_key")).toBe("fallback-key");
        expect(mockActivity.storage.groq_api_key).toBeUndefined();
        delete global.prompt;
    });

    it("should display API error messages from Groq responses", async () => {
        global.fetch = jest.fn(() =>
            Promise.resolve({
                json: () =>
                    Promise.resolve({
                        error: {
                            message: "invalid api key"
                        }
                    })
            })
        );
        aiWidget = new AIWidget();
        mockActivity.storage = {
            groq_api_key: "test-key"
        };
        const widgetBody = document.createElement("div");
        aiWidget.widgetWindow = {
            getWidgetBody: jest.fn(() => widgetBody)
        };
        aiWidget.activity = mockActivity;
        aiWidget.makeCanvas(800, 400);
        const input = widgetBody.querySelector(".inputField");
        const submitButton = widgetBody.querySelector(".submitButton");
        const textarea = widgetBody.querySelector(".samplerTextarea");
        input.value = "generate melody";
        submitButton.onclick();
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(textarea.value).toContain("Groq API Error: invalid api key");
        expect(submitButton.disabled).toBe(false);
    });

    it("should handle malformed AI responses without choices", async () => {
        global.fetch = jest.fn(() =>
            Promise.resolve({
                json: () => Promise.resolve({})
            })
        );
        aiWidget = new AIWidget();
        mockActivity.storage = {
            groq_api_key: "test-key"
        };
        const widgetBody = document.createElement("div");
        aiWidget.widgetWindow = {
            getWidgetBody: jest.fn(() => widgetBody)
        };
        aiWidget.activity = mockActivity;
        aiWidget.makeCanvas(800, 400);
        const input = widgetBody.querySelector(".inputField");
        const submitButton = widgetBody.querySelector(".submitButton");
        const textarea = widgetBody.querySelector(".samplerTextarea");
        input.value = "generate melody";
        submitButton.onclick();
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(textarea.value).toContain("Error: Unexpected response format from AI.");
        expect(submitButton.disabled).toBe(false);
    });

    it("should show an error when audio is not supported", async () => {
        global.ABCJS = {
            renderAbc: jest.fn(() => [
                {
                    millisecondsPerMeasure: jest.fn(() => 1000)
                }
            ]),
            synth: {
                supportsAudio: jest.fn(() => false)
            }
        };
        aiWidget = new AIWidget();
        aiWidget.activity = mockActivity;
        await aiWidget._playABCSong();
        expect(mockActivity.errorMsg).toHaveBeenCalledWith("Audio not supported in this browser.");
    });

    it("should remove old interface containers before rerendering", () => {
        aiWidget = new AIWidget();
        const widgetBody = document.createElement("div");
        const oldContainer1 = document.createElement("div");
        oldContainer1.className = "ai-interface-container";
        const oldContainer2 = document.createElement("div");
        oldContainer2.className = "ai-interface-container";
        widgetBody.appendChild(oldContainer1);
        widgetBody.appendChild(oldContainer2);
        const makeCanvasSpy = jest.spyOn(aiWidget, "makeCanvas").mockImplementation(() => {});
        aiWidget.widgetWindow = {
            getWidgetBody: jest.fn(() => widgetBody),
            getWidgetFrame: jest.fn(() => ({
                getBoundingClientRect: jest.fn(() => ({
                    height: 600
                }))
            })),
            isMaximized: jest.fn(() => false)
        };
        aiWidget.reconnectSynthsToAnalyser = jest.fn();
        aiWidget._scale();
        expect(widgetBody.getElementsByClassName("ai-interface-container").length).toBe(0);
        expect(makeCanvasSpy).toHaveBeenCalled();
        expect(aiWidget.reconnectSynthsToAnalyser).toHaveBeenCalled();
    });

    it("should normalize markdown-wrapped AI responses before displaying ABC notation", async () => {
        global.fetch = jest.fn(() =>
            Promise.resolve({
                json: () =>
                    Promise.resolve({
                        choices: [
                            {
                                message: {
                                    content: "```abc\nX:1\nT:Test\nK:C\nC D E F\n```"
                                }
                            }
                        ]
                    })
            })
        );
        aiWidget = new AIWidget();
        mockActivity.storage = {
            groq_api_key: "test-key"
        };
        const widgetBody = document.createElement("div");
        aiWidget.widgetWindow = {
            getWidgetBody: jest.fn(() => widgetBody)
        };

        aiWidget.activity = mockActivity;
        aiWidget.makeCanvas(800, 400);
        const input = widgetBody.querySelector(".inputField");
        const submitButton = widgetBody.querySelector(".submitButton");
        const textarea = widgetBody.querySelector(".samplerTextarea");

        input.value = "generate melody";
        submitButton.onclick();
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(textarea.value).toContain("X:1");
        expect(textarea.value).not.toContain("```");
        expect(submitButton.disabled).toBe(false);
    });

    it("should extract ABC notation from mixed AI responses", async () => {
        global.fetch = jest.fn(() =>
            Promise.resolve({
                json: () =>
                    Promise.resolve({
                        choices: [
                            {
                                message: {
                                    content: "Here is your melody:\n\nX:1\nT:Demo\nK:C\nC D E F"
                                }
                            }
                        ]
                    })
            })
        );
        aiWidget = new AIWidget();
        mockActivity.storage = {
            groq_api_key: "test-key"
        };
        const widgetBody = document.createElement("div");
        aiWidget.widgetWindow = {
            getWidgetBody: jest.fn(() => widgetBody)
        };
        aiWidget.activity = mockActivity;
        aiWidget.makeCanvas(800, 400);
        const input = widgetBody.querySelector(".inputField");
        const submitButton = widgetBody.querySelector(".submitButton");
        const textarea = widgetBody.querySelector(".samplerTextarea");
        input.value = "generate melody";
        submitButton.onclick();
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(fetch).toHaveBeenCalledTimes(1);
        expect(textarea.value.startsWith("X:1")).toBe(true);
        expect(textarea.value).not.toContain("Here is your melody");
        expect(submitButton.disabled).toBe(false);
    });

    it("should use maximized dimensions during scale recalculation", () => {
        aiWidget = new AIWidget();
        const widgetBody = document.createElement("div");
        widgetBody.getBoundingClientRect = jest.fn(() => ({
            width: 1200
        }));
        const makeCanvasSpy = jest.spyOn(aiWidget, "makeCanvas").mockImplementation(() => {});
        aiWidget.widgetWindow = {
            getWidgetBody: jest.fn(() => widgetBody),
            getWidgetFrame: jest.fn(() => ({
                getBoundingClientRect: jest.fn(() => ({
                    height: 900
                }))
            })),
            isMaximized: jest.fn(() => true)
        };
        const originalWidth = global.window.innerWidth;
        const originalHeight = global.window.innerHeight;

        global.window.innerWidth = 1600;
        global.window.innerHeight = 1000;
        aiWidget.reconnectSynthsToAnalyser = jest.fn();
        aiWidget._scale();
        expect(makeCanvasSpy).toHaveBeenCalledWith(1200, 830, 0, true);
        global.window.innerWidth = originalWidth;
        global.window.innerHeight = originalHeight;
    });

    describe("Generate blocks", () => {
        const { setupActivityAbcParser } = require("../../activity/abc-parser.js");
        const { toFraction } = require("../../utils/utils-logic.js");
        // Loading abcjs publishes window.ABCJS, so put the file's mock back.
        const mockABCJS = global.ABCJS;
        const realABCJS = require("../../../lib/abc.min.js");
        global.ABCJS = mockABCJS;

        afterEach(() => {
            global.ABCJS = mockABCJS;
        });

        it("imports each playable tune with the activity's ABC importer", async () => {
            aiWidget = new AIWidget();
            mockActivity.parseABC = jest.fn(() => Promise.resolve(null));
            aiWidget.activity = mockActivity;
            const tunes = [
                { lines: [{ staff: [{ voices: [[{ el_type: "note" }]] }] }] },
                { lines: [{ staff: [{ voices: [[{ el_type: "bar" }]] }] }] },
                { lines: [{ staff: [{ voices: [[{ el_type: "note" }]] }] }] }
            ];
            global.ABCJS = { parseOnly: jest.fn(() => tunes) };

            await aiWidget.__save();

            expect(mockActivity.parseABC.mock.calls).toEqual([
                [tunes[0], ""],
                [tunes[2], ""]
            ]);
            expect(mockActivity.textMsg).toHaveBeenCalledWith("New start block generated.");
        });

        it.each([
            ["empty ABC input", ""],
            ["header-only ABC input", "X:1\nM:4/4\nL:1/4\nK:C\n"],
            ["bar-only ABC input", "X:1\nM:4/4\nL:1/4\nK:C\n|\n"]
        ])("does not report success for %s", async (_description, abcNotation) => {
            global.ABCJS = { parseOnly: jest.fn(abc => realABCJS.parseOnly(abc)) };
            const body = document.createElement("div");
            body.getBoundingClientRect = jest.fn(() => ({ width: 800, height: 600 }));
            const windowFor = global.window.widgetWindows.windowFor;
            global.window.widgetWindows.windowFor = jest.fn((...args) => ({
                ...windowFor(...args),
                getWidgetBody: jest.fn(() => body)
            }));
            aiWidget = new AIWidget();
            mockActivity.parseABC = jest.fn(() => Promise.resolve(null));
            aiWidget.init(mockActivity);
            const textarea = body.querySelector("textarea");
            textarea.value = abcNotation;
            textarea.dispatchEvent(new Event("input"));

            await aiWidget.__save();

            expect(mockActivity.parseABC).not.toHaveBeenCalled();
            expect(mockActivity.errorMsg).toHaveBeenCalledWith(
                "Enter ABC notation containing at least one note."
            );
            expect(mockActivity.textMsg).not.toHaveBeenCalledWith("New start block generated.");
        });

        it.each([
            ["an ordinary rest", "X:1\nM:4/4\nL:1/4\nK:C\nz |\n"],
            ["an invisible rest", "X:1\nM:4/4\nL:1/4\nK:C\nx |\n"],
            ["a spacer", "X:1\nM:4/4\nL:1/4\nK:C\ny |\n"]
        ])("imports ABC containing %s", async (_description, abcNotation) => {
            global.ABCJS = { parseOnly: jest.fn(abc => realABCJS.parseOnly(abc)) };
            const body = document.createElement("div");
            body.getBoundingClientRect = jest.fn(() => ({ width: 800, height: 600 }));
            const windowFor = global.window.widgetWindows.windowFor;
            global.window.widgetWindows.windowFor = jest.fn((...args) => ({
                ...windowFor(...args),
                getWidgetBody: jest.fn(() => body)
            }));
            aiWidget = new AIWidget();
            mockActivity.parseABC = jest.fn(() => Promise.resolve(null));
            aiWidget.init(mockActivity);
            const textarea = body.querySelector("textarea");
            textarea.value = abcNotation;
            textarea.dispatchEvent(new Event("input"));

            await aiWidget.__save();

            expect(mockActivity.parseABC).toHaveBeenCalledTimes(1);
            expect(mockActivity.textMsg).toHaveBeenCalledWith("New start block generated.");
        });

        it("tells the user when the blocks cannot be generated", async () => {
            aiWidget = new AIWidget();
            aiWidget.activity = mockActivity;
            global.ensureABCJS.mockReturnValueOnce(Promise.reject(new Error("load failed")));

            await aiWidget._saveSample();

            expect(mockActivity.errorMsg).toHaveBeenCalledWith("Unable to generate blocks.");
            expect(mockActivity.textMsg).not.toHaveBeenCalledWith("New start block generated.");
        });

        it("generates a tune that has a rest", async () => {
            const mockToFraction = global.toFraction;
            global.toFraction = toFraction;
            global.ABCJS = { parseOnly: jest.fn(abc => realABCJS.parseOnly(abc)) };
            try {
                const body = document.createElement("div");
                body.getBoundingClientRect = jest.fn(() => ({ width: 800, height: 600 }));
                const windowFor = global.window.widgetWindows.windowFor;
                global.window.widgetWindows.windowFor = jest.fn((...args) => ({
                    ...windowFor(...args),
                    getWidgetBody: jest.fn(() => body)
                }));
                aiWidget = new AIWidget();
                setupActivityAbcParser(mockActivity);
                aiWidget.init(mockActivity);
                // The tune as the user types it, or the AI returns it, in the text box.
                const textarea = body.querySelector("textarea");
                textarea.value = "X:1\nT:Rest\nM:4/4\nL:1/4\nK:C\nC D z E |]\n";
                textarea.dispatchEvent(new Event("input"));

                await aiWidget.__save();

                const blocks = mockActivity.blocks.loadNewBlocks.mock.calls[0][0];
                const names = blocks.map(b => (Array.isArray(b[1]) ? b[1][0] : b[1]));
                const notes = blocks
                    .filter(b => Array.isArray(b[1]) && b[1][0] === "notename")
                    .map(b => b[1][1].value);
                expect(names.filter(n => n === "rest2")).toHaveLength(1);
                expect(notes).toEqual(["C", "C", "D", "E"]);
            } finally {
                global.toFraction = mockToFraction;
            }
        });

        it("keeps a double-octave clef that abcjs drops from the parsed tune", async () => {
            const mockToFraction = global.toFraction;
            global.toFraction = toFraction;
            global.ABCJS = { parseOnly: jest.fn(abc => realABCJS.parseOnly(abc)) };
            try {
                const body = document.createElement("div");
                body.getBoundingClientRect = jest.fn(() => ({ width: 800, height: 600 }));
                const windowFor = global.window.widgetWindows.windowFor;
                global.window.widgetWindows.windowFor = jest.fn((...args) => ({
                    ...windowFor(...args),
                    getWidgetBody: jest.fn(() => body)
                }));
                aiWidget = new AIWidget();
                setupActivityAbcParser(mockActivity);
                aiWidget.init(mockActivity);
                const textarea = body.querySelector("textarea");
                textarea.value = "X:1\nM:4/4\nL:1/4\nK:C clef=treble+16\nC D|\n";
                textarea.dispatchEvent(new Event("input"));

                await aiWidget.__save();

                const blocks = mockActivity.blocks.loadNewBlocks.mock.calls[0][0];
                const byId = new Map(blocks.map(block => [block[0], block]));
                const octaves = blocks
                    .filter(block => block[1] === "pitch")
                    .map(block => byId.get(block[4][2])[1][1].value);
                expect(octaves).toEqual([6, 6]);
            } finally {
                global.toFraction = mockToFraction;
            }
        });
    });

    it("should pause playback when play button is clicked while already moving", () => {
        let playButton;
        global.window.widgetWindows.windowFor = jest.fn(() => ({
            clear: jest.fn(),
            show: jest.fn(),
            destroy: jest.fn(),
            sendToCenter: jest.fn(),
            isMaximized: jest.fn(() => false),
            getWidgetFrame: jest.fn(() => ({
                getBoundingClientRect: jest.fn(() => ({
                    width: 800,
                    height: 600
                }))
            })),
            getWidgetBody: jest.fn(() => {
                const div = document.createElement("div");
                div.getBoundingClientRect = jest.fn(() => ({
                    width: 800,
                    height: 600
                }));
                return div;
            }),
            addButton: jest.fn(iconName => {
                const button = {
                    onclick: null,
                    textContent: "",
                    appendChild: jest.fn(),
                    setAttribute: jest.fn()
                };
                if (iconName === "play-button.svg") {
                    playButton = button;
                }
                return button;
            })
        }));
        aiWidget = new AIWidget();
        const pauseSpy = jest.fn();

        aiWidget.pause = pauseSpy;
        aiWidget.init(mockActivity);
        pauseSpy.mockClear();
        aiWidget.isMoving = true;
        playButton.onclick();

        expect(pauseSpy).toHaveBeenCalledTimes(1);
        expect(aiWidget.isMoving).toBe(false);
        expect(playButton.textContent).toBe("");
        expect(playButton.appendChild).toHaveBeenCalled();
        expect(playButton.setAttribute).toHaveBeenCalledWith("aria-label", "Play");
    });

    it("should not add duplicate custom samples", () => {
        aiWidget = new AIWidget();
        global.CUSTOMSAMPLES = [["Piano", "existing-data"]];
        aiWidget.sampleName = "Piano";
        aiWidget.sampleData = "new-data";
        aiWidget._addSample();
        expect(CUSTOMSAMPLES.length).toBe(1);
        expect(CUSTOMSAMPLES[0][1]).toBe("existing-data");
    });

    it("should add new custom samples when sample name is unique", () => {
        aiWidget = new AIWidget();
        global.CUSTOMSAMPLES = [];
        aiWidget.sampleName = "Flute";
        aiWidget.sampleData = "flute-data";
        aiWidget._addSample();
        expect(CUSTOMSAMPLES).toContainEqual(["Flute", "flute-data"]);
    });

    it("should trigger sample playback when sample name exists", () => {
        const triggerMock = jest.fn();
        aiWidget = new AIWidget();
        aiWidget.activity = mockActivity;
        aiWidget.activity.logo.synth = {
            trigger: triggerMock
        };
        aiWidget.reconnectSynthsToAnalyser = jest.fn();
        aiWidget.sampleName = "Piano";
        aiWidget.originalSampleName = "Piano";
        aiWidget.sampleLength = 2000;
        aiWidget._playSample();
        expect(aiWidget.reconnectSynthsToAnalyser).toHaveBeenCalled();
        expect(triggerMock).toHaveBeenCalled();
    });

    it("should not trigger playback when sample name is empty", () => {
        const triggerMock = jest.fn();
        aiWidget = new AIWidget();
        aiWidget.activity = mockActivity;
        aiWidget.activity.logo.synth = {
            trigger: triggerMock
        };
        aiWidget.sampleName = "";
        aiWidget._playSample();
        expect(triggerMock).not.toHaveBeenCalled();
    });

    it("should play and end sample playback after wait time", async () => {
        jest.useFakeTimers();
        aiWidget = new AIWidget();
        aiWidget._playSample = jest.fn();
        aiWidget._endPlaying = jest.fn();
        const promise = aiWidget._waitAndPlaySample();

        expect(aiWidget._playSample).not.toHaveBeenCalled();
        expect(aiWidget._endPlaying).not.toHaveBeenCalled();

        jest.advanceTimersByTime(499);

        expect(aiWidget._playSample).not.toHaveBeenCalled();
        expect(aiWidget._endPlaying).not.toHaveBeenCalled();

        jest.advanceTimersByTime(1);

        const result = await promise;
        expect(aiWidget._playSample).toHaveBeenCalledTimes(1);
        expect(aiWidget._endPlaying).toHaveBeenCalledTimes(1);
        expect(result).toBe("played");
    });

    it("should pause playback after sample duration ends", async () => {
        jest.useFakeTimers();
        aiWidget = new AIWidget();
        aiWidget.pause = jest.fn();
        aiWidget.sampleLength = 1500;
        const promise = aiWidget._waitAndEndPlaying();

        expect(aiWidget.pause).not.toHaveBeenCalled();
        jest.advanceTimersByTime(1499);
        expect(aiWidget.pause).not.toHaveBeenCalled();
        jest.advanceTimersByTime(1);
        const result = await promise;
        expect(aiWidget.pause).toHaveBeenCalledTimes(1);
        expect(result).toBe("ended");
    });

    it("should delegate delayed playback to waitAndPlaySample", async () => {
        aiWidget = new AIWidget();
        aiWidget._waitAndPlaySample = jest.fn(() => Promise.resolve("played"));
        await aiWidget._playDelayedSample();
        expect(aiWidget._waitAndPlaySample).toHaveBeenCalled();
    });

    it("should delegate ending playback to waitAndEndPlaying", async () => {
        aiWidget = new AIWidget();
        aiWidget._waitAndEndPlaying = jest.fn(() => Promise.resolve("ended"));
        await aiWidget._endPlaying();
        expect(aiWidget._waitAndEndPlaying).toHaveBeenCalled();
    });

    it("should connect reference sample synth to analyser 0 without disconnecting", () => {
        const disconnectMock = jest.fn();
        const connectMock = jest.fn();
        global.instruments = [
            {
                [REFERENCESAMPLE]: {
                    disconnect: disconnectMock,
                    connect: connectMock
                }
            }
        ];
        global.Tone.Analyser = jest.fn(() => ({}));
        aiWidget = new AIWidget();
        aiWidget.pitchAnalysers = {
            0: {},
            1: {}
        };
        aiWidget.reconnectSynthsToAnalyser();
        expect(disconnectMock).not.toHaveBeenCalled();
        expect(connectMock).toHaveBeenCalledWith(aiWidget.pitchAnalysers[0]);
    });

    it("should connect custom sample synth to analyser 1 without disconnecting", () => {
        const disconnectMock = jest.fn();
        const connectMock = jest.fn();
        global.instruments = [
            {
                customsample_Piano: {
                    disconnect: disconnectMock,
                    connect: connectMock
                }
            }
        ];
        global.Tone.Analyser = jest.fn(() => ({}));
        aiWidget = new AIWidget();
        aiWidget.originalSampleName = "Piano";
        aiWidget.pitchAnalysers = {
            0: {},
            1: {}
        };
        aiWidget.reconnectSynthsToAnalyser();
        expect(disconnectMock).not.toHaveBeenCalled();
        expect(connectMock).toHaveBeenCalledWith(aiWidget.pitchAnalysers[1]);
    });

    it("should not reconnect an already connected synth", () => {
        const disconnectMock = jest.fn();
        const connectMock = jest.fn();
        global.instruments = [
            {
                piano: {
                    disconnect: disconnectMock,
                    connect: connectMock
                }
            }
        ];
        global.Tone.Analyser = jest.fn(() => ({}));
        aiWidget = new AIWidget();
        aiWidget.pitchAnalysers = {
            0: {},
            1: {}
        };
        aiWidget.reconnectSynthsToAnalyser();
        aiWidget.reconnectSynthsToAnalyser();
        expect(disconnectMock).not.toHaveBeenCalled();
        expect(connectMock).toHaveBeenCalledTimes(1);
    });

    it("should reconnect a replacement synth even when the analyser index is unchanged", () => {
        const connectAMock = jest.fn();
        const connectBMock = jest.fn();
        const synthA = { connect: connectAMock };
        const synthB = { connect: connectBMock };
        global.instruments = [{ piano: synthA }];
        global.Tone.Analyser = jest.fn(() => ({}));
        aiWidget = new AIWidget();
        aiWidget.pitchAnalysers = {
            0: {},
            1: {}
        };

        aiWidget.reconnectSynthsToAnalyser();
        expect(connectAMock).toHaveBeenCalledTimes(1);

        // Replace the synth object under the same synth name.
        global.instruments = [{ piano: synthB }];
        aiWidget.reconnectSynthsToAnalyser();
        expect(connectBMock).toHaveBeenCalledTimes(1);

        // Same synth object again must not reconnect.
        aiWidget.reconnectSynthsToAnalyser();
        expect(connectBMock).toHaveBeenCalledTimes(1);
        expect(connectAMock).toHaveBeenCalledTimes(1);
    });
});

describe("Groq API key storage", () => {
    beforeEach(() => {
        sessionStorage.clear();
    });

    afterEach(() => {
        sessionStorage.clear();
    });

    it("should keep a new key in session storage only", () => {
        const activity = { storage: {} };

        expect(setGroqApiKey("gsk_new")).toBe(true);

        expect(sessionStorage.getItem("groq_api_key")).toBe("gsk_new");
        expect(activity.storage.groq_api_key).toBeUndefined();
        expect(getGroqApiKey(activity)).toBe("gsk_new");
    });

    it("should move a key saved by an earlier build out of the persistent store", () => {
        const activity = { storage: { groq_api_key: "gsk_legacy" } };

        expect(getGroqApiKey(activity)).toBe("gsk_legacy");
        expect(activity.storage.groq_api_key).toBeUndefined();
        expect(sessionStorage.getItem("groq_api_key")).toBe("gsk_legacy");
    });

    it("should drop the stored key even when the session already has one", () => {
        const activity = { storage: { groq_api_key: "gsk_legacy" } };
        setGroqApiKey("gsk_session");

        expect(getGroqApiKey(activity)).toBe("gsk_session");
        expect(activity.storage.groq_api_key).toBeUndefined();
        expect(sessionStorage.getItem("groq_api_key")).toBe("gsk_session");
    });

    it("should keep the stored key when it cannot be copied to the session", () => {
        jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("QuotaExceededError");
        });
        jest.spyOn(console, "warn").mockImplementation(() => {});
        const activity = { storage: { groq_api_key: "gsk_legacy" } };

        expect(getGroqApiKey(activity)).toBe("gsk_legacy");
        expect(activity.storage.groq_api_key).toBe("gsk_legacy");
        expect(getGroqApiKey(activity)).toBe("gsk_legacy");
        expect(console.warn).toHaveBeenCalled();
    });

    it("should return an empty string when no key is stored", () => {
        expect(getGroqApiKey({ storage: {} })).toBe("");
    });

    it("should not throw when session storage is unavailable", () => {
        jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
            throw new Error("QuotaExceededError");
        });
        jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
            throw new Error("QuotaExceededError");
        });
        jest.spyOn(console, "warn").mockImplementation(() => {});

        expect(() => setGroqApiKey("gsk_unavailable")).not.toThrow();
        expect(setGroqApiKey("gsk_unavailable")).toBe(false);
        expect(getGroqApiKey({ storage: {} })).toBe("");
        expect(console.warn).toHaveBeenCalled();
    });
});
