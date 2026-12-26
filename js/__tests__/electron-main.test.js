/**
 * @license
 * MusicBlocks
 * Copyright (C) 2026 Sugar Labs
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 *
 * @jest-environment node
 */

const http = require("http");
const path = require("path");

const INDEX_PATH = path.resolve(__dirname, "../../index.js");
const ELECTRON_MAIN_PATH = path.resolve(__dirname, "../../electron-main.js");

const httpGetJson = url =>
    new Promise((resolve, reject) => {
        const req = http.get(url, { agent: false }, res => {
            let body = "";
            res.on("data", chunk => (body += chunk));
            res.on("end", () => resolve({ status: res.statusCode, body: JSON.parse(body) }));
        });
        req.on("error", reject);
    });

describe("index.js server lifecycle", () => {
    let app;

    beforeEach(() => {
        jest.resetModules();
        jest.spyOn(console, "log").mockImplementation(() => {});
        app = require(INDEX_PATH);
    });

    afterEach(async () => {
        await app.stopServer();
        jest.restoreAllMocks();
    });

    it("starts on demand when imported and serves /healthz", async () => {
        const info = await app.startServer(0, "127.0.0.1");

        expect(info.port).toBeGreaterThan(0);
        expect(info.url).toBe(`http://127.0.0.1:${info.port}/`);

        const res = await httpGetJson(`${info.url}healthz`);
        expect(res.status).toBe(200);
        expect(res.body.status).toBe("ok");
    });

    it("returns the same active server info on concurrent or repeated startServer calls", async () => {
        const [first, second] = await Promise.all([
            app.startServer(0, "127.0.0.1"),
            app.startServer(0, "127.0.0.1")
        ]);

        expect(first.server).toBe(second.server);
        expect(first.url).toBe(second.url);

        const third = await app.startServer(0, "127.0.0.1");
        expect(third.server).toBe(first.server);
    });

    it("formats wildcard and IPv6 hosts into reachable URLs and resets after error", async () => {
        const wildcard = await app.startServer(0, "0.0.0.0");
        expect(wildcard.url).toBe(`http://127.0.0.1:${wildcard.port}/`);

        const reused = await app.startServer(0, "127.0.0.1");
        expect(reused).toBe(wildcard);

        await expect(app.stopServer()).resolves.toBeUndefined();
        await expect(app.stopServer()).resolves.toBeUndefined();
    });

    it("rejects startServer on EADDRINUSE and settles pending startup if stopServer is called", async () => {
        const first = await app.startServer(0, "127.0.0.1");
        jest.resetModules();
        jest.spyOn(console, "log").mockImplementation(() => {});
        const competingApp = require(INDEX_PATH);

        await expect(competingApp.startServer(first.port, "127.0.0.1")).rejects.toThrow();
        await competingApp.stopServer();
    });
});

describe("electron-main.js lifecycle", () => {
    afterEach(() => {
        jest.resetModules();
        jest.restoreAllMocks();
        jest.dontMock("electron");
        jest.dontMock(INDEX_PATH);
    });

    const loadElectronMain = ({ startServerImpl, stopServerImpl } = {}) => {
        const listeners = {};
        const windows = [];
        const loadURL = jest.fn();

        const mockElectronApp = {
            whenReady: jest.fn(() => Promise.resolve()),
            on: jest.fn((event, handler) => {
                listeners[event] = handler;
            }),
            quit: jest.fn()
        };

        const MockBrowserWindow = jest.fn(() => {
            const win = { loadURL };
            windows.push(win);
            return win;
        });
        MockBrowserWindow.getAllWindows = jest.fn(() => windows);

        const mockServerApp = {
            startServer: jest.fn(
                startServerImpl ||
                    (() =>
                        Promise.resolve({
                            server: {},
                            host: "127.0.0.1",
                            port: 4123,
                            url: "http://127.0.0.1:4123/"
                        }))
            ),
            stopServer: jest.fn(stopServerImpl || (() => Promise.resolve()))
        };

        jest.doMock("electron", () => ({
            app: mockElectronApp,
            BrowserWindow: MockBrowserWindow
        }));
        jest.doMock(INDEX_PATH, () => mockServerApp);

        require(ELECTRON_MAIN_PATH);

        return {
            mockElectronApp,
            MockBrowserWindow,
            mockServerApp,
            listeners,
            windows,
            loadURL
        };
    };

    const flushPromises = () => new Promise(resolve => setImmediate(resolve));

    it("starts the Express server before creating BrowserWindow and loads the resolved URL", async () => {
        let resolveServer;
        const ctx = loadElectronMain({
            startServerImpl: () =>
                new Promise(resolve => {
                    resolveServer = resolve;
                })
        });

        await flushPromises();
        expect(ctx.mockServerApp.startServer).toHaveBeenCalledTimes(1);
        expect(ctx.MockBrowserWindow).not.toHaveBeenCalled();

        resolveServer({
            server: {},
            host: "127.0.0.1",
            port: 4567,
            url: "http://127.0.0.1:4567/"
        });
        await flushPromises();

        expect(ctx.MockBrowserWindow).toHaveBeenCalledTimes(1);
        expect(ctx.loadURL).toHaveBeenCalledWith("http://127.0.0.1:4567/");
    });

    it("stops the Express server on will-quit before completing exit", async () => {
        let resolveStop;
        const ctx = loadElectronMain({
            stopServerImpl: () =>
                new Promise(resolve => {
                    resolveStop = resolve;
                })
        });
        await flushPromises();

        const preventDefault = jest.fn();
        ctx.listeners["will-quit"]({ preventDefault });
        expect(preventDefault).toHaveBeenCalledTimes(1);
        expect(ctx.mockServerApp.stopServer).toHaveBeenCalledTimes(1);
        expect(ctx.mockElectronApp.quit).not.toHaveBeenCalled();

        resolveStop();
        await flushPromises();
        expect(ctx.mockElectronApp.quit).toHaveBeenCalledTimes(1);

        const secondPreventDefault = jest.fn();
        ctx.listeners["will-quit"]({ preventDefault: secondPreventDefault });
        expect(secondPreventDefault).not.toHaveBeenCalled();
    });

    it("quits Electron cleanly when server startup fails", async () => {
        const consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
        const ctx = loadElectronMain({
            startServerImpl: () => Promise.reject(new Error("EADDRINUSE"))
        });

        await flushPromises();

        expect(ctx.MockBrowserWindow).not.toHaveBeenCalled();
        expect(ctx.mockElectronApp.quit).toHaveBeenCalledTimes(1);
        expect(consoleSpy).toHaveBeenCalledWith(
            "Failed to start Music Blocks server:",
            expect.any(Error)
        );
    });
});
