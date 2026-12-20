/**
 * @jest-environment node
 */
describe("loader.js on file: protocol", () => {
    let mockI18next;
    let mockI18nextHttpBackend;

    beforeEach(() => {
        jest.resetModules();

        mockI18next = {
            use: jest.fn().mockReturnThis(),
            init: jest.fn((config, cb) => cb && cb(null)),
            t: jest.fn(key => key),
            on: jest.fn(),
            isInitialized: false
        };
        mockI18nextHttpBackend = {};

        const mockRequireJS = jest.fn((deps, callback) => {
            if (deps.includes("i18next")) {
                callback(mockI18next, mockI18nextHttpBackend);
            } else if (callback) {
                callback();
            }
        });
        mockRequireJS.config = jest.fn();
        mockRequireJS.defined = jest.fn(() => false);

        global.requirejs = mockRequireJS;
        global.define = jest.fn();
        global.document = {
            readyState: "complete",
            documentElement: { lang: "en" },
            querySelectorAll: jest.fn(() => []),
            addEventListener: jest.fn()
        };
        global.window = {
            location: { protocol: "file:" },
            navigator: { language: "en" },
            createjs: {
                Stage: jest.fn(),
                Ticker: { framerate: 60, addEventListener: jest.fn() }
            },
            jQuery: jest.fn(() => ({
                on: jest.fn(),
                ready: jest.fn(cb => cb())
            })),
            localStorage: {
                getItem: jest.fn(),
                setItem: jest.fn(),
                languagePreference: "en"
            }
        };
    });

    afterEach(() => {
        delete global.requirejs;
        delete global.define;
        delete global.document;
        delete global.window;
    });

    test("Skips i18nextHttpBackend when running on file: protocol", async () => {
        require("../loader.js");
        await new Promise(resolve => setTimeout(resolve, 0));

        expect(mockI18next.use).not.toHaveBeenCalled();
        expect(mockI18next.init).toHaveBeenCalledWith(
            expect.objectContaining({ resources: {} }),
            expect.any(Function)
        );
        expect(global.window.i18next).toBe(mockI18next);
    });
});
