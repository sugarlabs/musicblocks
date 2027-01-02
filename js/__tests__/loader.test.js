describe("loader.js coverage", () => {
    let mockRequireJS;
    let mockRequireJSConfig;
    let mockI18next;
    let mockI18nextHttpBackend;
    let consoleErrorSpy;

    beforeEach(() => {
        jest.resetModules();

        consoleErrorSpy = jest.spyOn(console, "error").mockImplementation(() => {
            // Mock empty implementation
        });

        document.body.innerHTML = `
            <div data-i18n="title">Original Title</div>
            <span data-i18n="label">Original Label</span>
        `;

        mockI18next = {
            use: jest.fn().mockReturnThis(),
            init: jest.fn(),
            t: jest.fn(key => `TRANSLATED_${key}`),
            on: jest.fn(),
            isInitialized: false
        };

        mockI18nextHttpBackend = {};

        mockRequireJSConfig = jest.fn();
        mockRequireJS = jest.fn();
        mockRequireJS.config = mockRequireJSConfig;
        mockRequireJS.defined = jest.fn(() => false);

        global.requirejs = mockRequireJS;
        global.define = jest.fn();
        global.window = document.defaultView;
        global.window.createjs = {
            Stage: jest.fn(),
            Ticker: { framerate: 60, addEventListener: jest.fn() }
        };
        global.window.jQuery = jest.fn(() => ({
            on: jest.fn(),
            ready: jest.fn(cb => cb())
        }));
        global.window.localStorage = {
            getItem: jest.fn(),
            setItem: jest.fn(),
            languagePreference: "en"
        };
    });

    afterEach(() => {
        delete global.define;
        jest.restoreAllMocks();
    });

    const loadScript = async ({ initError = false } = {}) => {
        mockRequireJS.mockImplementation((deps, callback) => {
            if (deps.includes("highlight")) {
                if (callback) callback(null);
            } else if (deps.includes("i18next")) {
                mockI18next.init.mockImplementation((config, cb) => {
                    if (initError) {
                        cb("Init Failed");
                    } else {
                        mockI18next.isInitialized = true;
                        cb(null);
                    }
                });
                if (callback) {
                    callback(mockI18next, mockI18nextHttpBackend);
                }
            } else if (deps.includes("easeljs.min")) {
                // Phase 1 bootstrap
                // Mock globals expected by verification
                window.createDefaultStack = jest.fn();
                window.Logo = jest.fn();
                window.Blocks = jest.fn();
                window.Turtles = jest.fn();
                if (callback) callback();
            } else if (deps.includes("activity/activity")) {
                // Phase 2 bootstrap
                if (callback) callback();
            }
            return null;
        });

        require("../loader.js");

        await new Promise(resolve => setTimeout(resolve, 200)); // More time
    }; // Allow async main() to proceed

    test("Configures requirejs correctly", async () => {
        await loadScript();
        expect(mockRequireJSConfig).toHaveBeenCalledWith(
            expect.objectContaining({
                baseUrl: "./",
                waitSeconds: 0,
                paths: expect.any(Object),
                shim: expect.objectContaining({
                    "tweenjs.min": expect.objectContaining({
                        deps: ["easeljs.min"]
                    })
                })
            })
        );
    });

    test("Full success path: initializes i18n, updates DOM, and loads app", async () => {
        Object.defineProperty(document, "readyState", {
            value: "complete",
            configurable: true
        });

        await loadScript();

        expect(mockI18next.use).toHaveBeenCalledWith(mockI18nextHttpBackend);
        expect(mockI18next.init).toHaveBeenCalledWith(
            expect.objectContaining({ lng: "en" }),
            expect.any(Function)
        );
        expect(window.i18next).toBe(mockI18next);

        const title = document.querySelector('[data-i18n="title"]');
        const label = document.querySelector('[data-i18n="label"]');

        expect(mockI18next.t).toHaveBeenCalledWith("title");
        expect(mockI18next.t).toHaveBeenCalledWith("label");
        expect(title.textContent).toBe("TRANSLATED_title");
        expect(label.textContent).toBe("TRANSLATED_label");

        expect(mockI18next.on).toHaveBeenCalledWith("languageChanged", expect.any(Function));

        // Wait a bit more for the multiple requirejs phases to complete
        await new Promise(resolve => setTimeout(resolve, 300));

        // Verify Phase 2 was reached
        expect(mockRequireJS).toHaveBeenCalledWith(
            ["activity/activity"],
            expect.any(Function),
            expect.any(Function)
        );
    });

    test("Maps enUS to the en locale file", async () => {
        global.window.localStorage.languagePreference = "enUS";

        await loadScript();

        expect(mockI18next.init).toHaveBeenCalledWith(
            expect.objectContaining({ lng: "en" }),
            expect.any(Function)
        );
    });

    test("Maps enUK to the en_GB locale file", async () => {
        global.window.localStorage.languagePreference = "enUK";

        await loadScript();

        expect(mockI18next.init).toHaveBeenCalledWith(
            expect.objectContaining({ lng: "en_GB" }),
            expect.any(Function)
        );
    });

    test.each([
        ["zh-CN", "zh_CN"],
        ["zh-TW", "zh_TW"]
    ])("Loads a %s browser with no saved language from %s", async (browserLanguage, locale) => {
        delete global.window.localStorage.languagePreference;
        Object.defineProperty(global.window.navigator, "language", {
            value: browserLanguage,
            configurable: true
        });

        try {
            await loadScript();
        } finally {
            delete global.window.navigator.language;
        }

        expect(mockI18next.init).toHaveBeenCalledWith(
            expect.objectContaining({ lng: locale }),
            expect.any(Function)
        );
    });

    test("Handles i18next initialization error", async () => {
        await loadScript({ initError: true });

        expect(consoleErrorSpy).toHaveBeenCalledWith("i18next init failed:", "Init Failed");
        expect(window.i18next).toBe(mockI18next);
    });

    test("Handles DOMContentLoaded when document is loading", async () => {
        Object.defineProperty(document, "readyState", {
            value: "loading",
            configurable: true
        });

        const addEventListenerSpy = jest.spyOn(document, "addEventListener");

        await loadScript();

        expect(addEventListenerSpy).toHaveBeenCalledWith("DOMContentLoaded", expect.any(Function));

        const eventHandler = addEventListenerSpy.mock.calls.find(
            call => call[0] === "DOMContentLoaded"
        )[1];

        mockI18next.t.mockClear();
        eventHandler();
        expect(mockI18next.t).toHaveBeenCalled();
    });

    test("Sets page language and direction correctly across language changes", async () => {
        Object.defineProperty(document, "readyState", {
            value: "complete",
            configurable: true
        });
        document.documentElement.lang = "en";
        mockI18next.language = "ar";
        mockI18next.resolvedLanguage = "ar";

        await loadScript();

        expect(document.documentElement.lang).toBe("ar");
        expect(document.documentElement.dir).toBe("rtl");

        const onCall = mockI18next.on.mock.calls.find(call => call[0] === "languageChanged");
        const updateLanguage = onCall[1];

        for (const language of ["he", "fa-IR", "ur-PK"]) {
            mockI18next.language = language;
            mockI18next.resolvedLanguage = language;
            updateLanguage();

            expect(document.documentElement.lang).toBe(language);
            expect(document.documentElement.dir).toBe("rtl");
        }

        mockI18next.language = "zh_CN";
        mockI18next.resolvedLanguage = "zh_CN";
        updateLanguage();

        expect(document.documentElement.lang).toBe("zh-CN");
        expect(document.documentElement.dir).toBe("ltr");

        mockI18next.language = "en";
        mockI18next.resolvedLanguage = "en";
        updateLanguage();

        expect(document.documentElement.dir).toBe("ltr");
    });

    test("Keeps the page language as English when the requested language has no locale", async () => {
        Object.defineProperty(document, "readyState", {
            value: "complete",
            configurable: true
        });
        document.documentElement.lang = "en";
        // A requested language with no locale file (here "zh") falls back to English.
        mockI18next.language = "zh";
        mockI18next.resolvedLanguage = "en";

        await loadScript();
        expect(document.documentElement.lang).toBe("en");
    });

    test("Triggering languageChanged event updates content", async () => {
        await loadScript();

        const onCall = mockI18next.on.mock.calls.find(call => call[0] === "languageChanged");
        const onHandler = onCall[1];

        mockI18next.t.mockClear();

        onHandler();

        expect(mockI18next.t).toHaveBeenCalled();
    });

    describe("when a startup script fails to load", () => {
        let reload;

        beforeEach(() => {
            reload = jest.fn();
            window.sessionStorage.clear();
            document.body.innerHTML =
                '<div id="loading-image-container"><div id="loadingText"></div></div>';
        });

        // Loads loader.js with every requirejs call answered, except the ones for `failing`.
        const loadWithFailure = async failing => {
            const load = jest.fn((deps, callback, errback) => {
                if (deps.includes(failing)) {
                    if (errback) errback(new Error("Script error"));
                } else if (deps.includes("i18next")) {
                    mockI18next.init.mockImplementation((config, cb) => cb(null));
                    callback(mockI18next, mockI18nextHttpBackend);
                } else if (callback) {
                    callback();
                }
            });
            mockRequireJS.mockImplementation(load);
            const loader = require("../loader.js");
            await new Promise(resolve => setTimeout(resolve, 50));
            return loader;
        };

        test("reloads twice, then shows a message with a reload button", async () => {
            const { handleBootFailure } = await loadWithFailure(null);

            handleBootFailure(reload);
            handleBootFailure(reload);
            expect(reload).toHaveBeenCalledTimes(2);
            expect(document.getElementById("bootFailure")).toBeNull();

            handleBootFailure(reload);
            expect(reload).toHaveBeenCalledTimes(2);
            expect(document.getElementById("bootFailure").textContent).toContain(
                "Failed to load Music Blocks. Please refresh the page."
            );
            expect(document.getElementById("loadingText").style.display).toBe("none");

            document.querySelector("#bootFailure button").click();
            expect(reload).toHaveBeenCalledTimes(3);
            expect(window.sessionStorage.getItem("mbBootRetries")).toBeNull();
        });

        test("shows the message straight away when sessionStorage is blocked", async () => {
            const { handleBootFailure } = await loadWithFailure(null);
            jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
                throw new Error("SecurityError");
            });

            handleBootFailure(reload);

            expect(reload).not.toHaveBeenCalled();
            expect(document.getElementById("bootFailure")).not.toBeNull();
        });

        test("shows the message in the language of the page", async () => {
            const { handleBootFailure } = await loadWithFailure(null);
            const savedTranslate = global._;
            delete global._;
            mockI18next.isInitialized = true;
            mockI18next.t.mockImplementation(
                key => ({ Refresh: "Refrescar" })[key] || { kana: "a", kanji: "b" }
            );
            window.sessionStorage.setItem("mbBootRetries", "2");

            handleBootFailure(reload);
            global._ = savedTranslate;

            expect(document.querySelector("#bootFailure button").textContent).toBe("Refrescar");
            // Japanese entries are objects, which only _() can read.
            expect(document.querySelector("#bootFailure p").textContent).toBe(
                "Failed to load Music Blocks. Please refresh the page."
            );
        });

        test("shows the message without reloading when the count cannot be saved", async () => {
            const { handleBootFailure } = await loadWithFailure(null);
            jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
                throw new Error("QuotaExceededError");
            });

            handleBootFailure(reload);

            expect(reload).not.toHaveBeenCalled();
            expect(document.getElementById("bootFailure")).not.toBeNull();
        });

        test("Refresh still reloads when the count cannot be cleared", async () => {
            const { handleBootFailure } = await loadWithFailure(null);
            window.sessionStorage.setItem("mbBootRetries", "2");
            handleBootFailure(reload);
            jest.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
                throw new Error("SecurityError");
            });

            document.querySelector("#bootFailure button").click();

            expect(reload).toHaveBeenCalledTimes(1);
        });

        test("hides the splash picture so the message fits on a short window", async () => {
            const { handleBootFailure } = await loadWithFailure(null);
            const media = document.createElement("div");
            media.id = "loading-media";
            document.getElementById("loading-image-container").prepend(media);
            window.sessionStorage.setItem("mbBootRetries", "2");

            handleBootFailure(reload);

            expect(media.style.display).toBe("none");
        });

        test("shows one message when two scripts fail", async () => {
            const { handleBootFailure } = await loadWithFailure(null);
            window.sessionStorage.setItem("mbBootRetries", "2");

            handleBootFailure(reload);
            handleBootFailure(reload);

            expect(document.querySelectorAll("#bootFailure")).toHaveLength(1);
        });

        test.each(["i18next", "easeljs.min", "activity/activity"])(
            "handles a failure of %s",
            async failing => {
                window.sessionStorage.setItem("mbBootRetries", "2");

                await loadWithFailure(failing);

                expect(document.getElementById("bootFailure")).not.toBeNull();
            }
        );

        test("forgets earlier failures once Music Blocks has loaded", async () => {
            window.sessionStorage.setItem("mbBootRetries", "1");

            await loadWithFailure(null);

            expect(window.sessionStorage.getItem("mbBootRetries")).toBeNull();
        });
    });

    describe("when startup takes too long", () => {
        const findNotice = () => document.getElementById("slowBootNotice");
        let loader;

        beforeEach(() => {
            document.body.innerHTML = '<div id="loading-image-container"></div>';
            jest.useFakeTimers();
            loader = require("../loader.js");
        });

        afterEach(() => {
            jest.useRealTimers();
        });

        test("shows no message before 60 seconds", () => {
            jest.advanceTimersByTime(59999);
            expect(findNotice()).toBeNull();
        });

        test("shows a message after 60 seconds", () => {
            jest.advanceTimersByTime(60000);
            expect(findNotice()).not.toBeNull();
        });

        test("shows no message when the timer is stopped", () => {
            loader.stopSlowBootTimer();
            jest.advanceTimersByTime(60000);
            expect(findNotice()).toBeNull();
        });
        test("shows no message once Music Blocks has opened", () => {
            document.getElementById("loading-image-container").style.display = "none";
            jest.advanceTimersByTime(60000);
            expect(findNotice()).toBeNull();
        });
        test("removes a message that is already on screen", () => {
            jest.advanceTimersByTime(60000);
            expect(findNotice()).not.toBeNull();
            window.stopSlowBootTimer();
            expect(findNotice()).toBeNull();
        });

        test("reloads the page when Refresh is clicked", () => {
            const reload = jest.fn();
            loader.showSlowBootNotice(reload);
            const button = findNotice().querySelector("button");
            expect(button.textContent).toBe("Refresh");
            button.click();
            expect(reload).toHaveBeenCalledTimes(1);
        });
        test("leaves no old timer running when started twice", () => {
            loader.startSlowBootTimer();
            loader.stopSlowBootTimer();
            jest.advanceTimersByTime(60000);
            expect(findNotice()).toBeNull();
        });
    });
});
