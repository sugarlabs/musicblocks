/**
 * @jest-environment node
 */

/**
 * Copyright (c) 2015-2024 Yash Khandelwal
 *
 * This program is free software; you can redistribute it and/or
 * modify it under the terms of the GNU Affero General Public
 * License as published by the Free Software Foundation; either
 * version 3 of the License, or (at your option) any later version.
 *
 * You should have received a copy of the GNU Affero General Public
 * License along with this library; if not, write to the Free Software
 * Foundation, Inc., 51 Franklin Street, Fifth Floor, Boston, MA 02110-1301 USA
 */
describe("loader.js on file: protocol", () => {
    let mockI18next;
    let mockI18nextHttpBackend;
    let mockTextElement;

    beforeEach(() => {
        jest.resetModules();

        mockTextElement = {
            textContent: "Original text",
            getAttribute: jest.fn(() => "title")
        };
        mockI18next = {
            use: jest.fn().mockReturnThis(),
            init: jest.fn((config, callback) => {
                mockI18next.isInitialized = true;
                if (callback) callback(null);
            }),
            t: jest.fn(key => key),
            on: jest.fn(),
            isInitialized: false
        };
        mockI18nextHttpBackend = {};

        const mockRequireJS = jest.fn((dependencies, callback) => {
            if (dependencies.includes("i18next")) {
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
            querySelectorAll: jest.fn(() => [mockTextElement]),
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
                ready: jest.fn(callback => callback())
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

    test("skips the HTTP backend when running from a local file", async () => {
        require("../loader.js");
        await new Promise(resolve => setTimeout(resolve, 0));

        expect(mockI18next.use).not.toHaveBeenCalled();
        expect(mockI18next.init).toHaveBeenCalledWith(
            expect.objectContaining({ resources: {} }),
            expect.any(Function)
        );
        expect(global.window.i18next).toBe(mockI18next);
        expect(mockTextElement.textContent).toBe("title");
    });
});
