// Copyright (c) 2026 Harihara Vardhan
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the The GNU Affero General Public
// License as published by the Free Software Foundation; either
// version 3 of the License, or (at your option) any later version.
//
// You should have received a copy of the GNU Affero General Public
// License along with this library; if not, write to the Free Software
// Foundation, 51 Franklin Street, Suite 500 Boston, MA 02110-1335 USA

"use strict";

global.RequestManager = jest.fn(() => ({
    throttledRequest: jest.fn(),
    getStats: jest.fn()
}));
global.CacheManager = jest.fn();

const ServerInterface = require("../ServerInterface");
const OfflineCommitManager = require("../OfflineCommitManager");

describe("ServerInterface - Git Endpoints & Integration", () => {
    let server;
    let mockPlanet;
    let mockOfflineManager;
    let mockCacheManager;

    beforeEach(() => {
        localStorage.clear();

        mockCacheManager = {
            init: jest.fn().mockResolvedValue(true),
            cacheProject: jest.fn().mockResolvedValue(true),
            getProject: jest.fn().mockResolvedValue(null),
            deleteMetadata: jest.fn().mockResolvedValue(true)
        };

        mockOfflineManager = {
            reserveSave: () => 42,
            isOnline: true,
            commitAfterPending: jest.fn((id, repo, key, commit) => commit()),
            dispatchOnline: jest.fn((id, data, message, order, send) => send()),
            saveDraft: jest.fn().mockResolvedValue({ saved: true }),
            refreshCache: jest.fn().mockResolvedValue(true)
        };

        mockPlanet = {
            UserID: "user-12345",
            ProjectStorage: {
                decodeTB: value => decodeURIComponent(window.atob(value)),
                data: {
                    Projects: {
                        p1: {
                            GitRepoData: {
                                repoName: "test-org/my-song",
                                hashedKey: "key-abc"
                            }
                        }
                    }
                }
            }
        };

        server = new ServerInterface(mockPlanet);
        server.offlineManager = mockOfflineManager;
        server.cacheManager = mockCacheManager;
        server.cacheInitialized = true;
    });

    describe("editProject", () => {
        test("preserves fetch connection failures while the browser is online", async () => {
            const originalFetch = global.fetch;
            global.fetch = jest.fn().mockRejectedValue(new TypeError("Failed to fetch"));
            const callback = jest.fn();
            try {
                await server.editProject("repo", "key", {}, "save", callback);
                expect(callback).toHaveBeenCalledWith({
                    success: false,
                    error: "ERROR_CONNECTION_FAILURE",
                    uncertain: true
                });
                expect(mockCacheManager.cacheProject).not.toHaveBeenCalled();
            } finally {
                global.fetch = originalFetch;
            }
        });
        test("calls PUT /edit and invalidates project cache on success", async () => {
            const mockPost = jest
                .spyOn(server, "_post")
                .mockResolvedValue({ success: true, sha: "sha-1" });

            const cb = jest.fn();
            await server.editProject(
                "test-org/my-song",
                "key-abc",
                { blocks: [1] },
                "Added intro",
                cb
            );

            expect(mockPost).toHaveBeenCalledWith(
                "/edit",
                {
                    repoName: "test-org/my-song",
                    key: "key-abc",
                    projectData: { blocks: [1] },
                    commitMessage: "Added intro"
                },
                "PUT",
                false
            );

            expect(mockCacheManager.cacheProject).toHaveBeenCalledWith("test-org/my-song", null);
            expect(cb).toHaveBeenCalledWith({ success: true });
        });

        test.each([
            ["fetch", 500],
            ["error body", 500],
            ["error body", 403],
            ["error body", 401]
        ])("bounds stalled replay %s with status %s", async (phase, status) => {
            jest.useFakeTimers();
            const originalFetch = global.fetch;
            global.fetch = jest.fn((url, { signal }) => {
                const pending = new Promise((resolve, reject) => {
                    signal.addEventListener("abort", () =>
                        reject(new DOMException("aborted", "AbortError"))
                    );
                });
                return phase === "fetch"
                    ? pending
                    : Promise.resolve({ ok: false, status, text: () => pending });
            });
            const callback = jest.fn();
            try {
                const result = server.editProject("repo", "key", "A", "save", callback, true);
                await jest.advanceTimersByTimeAsync(server.RequestTimeout);
                await result;
                expect(callback).toHaveBeenCalledWith(
                    [401, 403].includes(status)
                        ? { success: false, error: `HTTP_${status}`, status }
                        : {
                              success: false,
                              error:
                                  phase === "fetch" ? "ERROR_CONNECTION_FAILURE" : `HTTP_${status}`,
                              uncertain: true,
                              ...(phase === "fetch" ? {} : { status })
                          }
                );
                expect(mockCacheManager.cacheProject).not.toHaveBeenCalled();
            } finally {
                global.fetch = originalFetch;
                jest.useRealTimers();
            }
        });

        test("returns null if a non-edit error response cannot be read", async () => {
            const originalFetch = global.fetch;
            global.fetch = jest.fn().mockResolvedValue({
                ok: false,
                status: 500,
                text: () => Promise.reject(new TypeError("connection lost"))
            });
            try {
                await expect(server._post("/like", {})).resolves.toBeNull();
            } finally {
                global.fetch = originalFetch;
            }
        });

        test.each(
            [400, 403, 404, 401, 500, 502].flatMap(status => [
                [status, { error: "server error" }],
                [status, { message: "server message" }],
                [status, {}],
                [status, null],
                [status, []],
                [status, "proxy failure"],
                [status, { success: true }]
            ])
        )("never acknowledges an unsuccessful edit: HTTP %i, body %j", async (status, body) => {
            const originalFetch = global.fetch;
            global.fetch = jest
                .fn()
                .mockResolvedValue({ ok: false, status, text: async () => JSON.stringify(body) });
            try {
                const result = await server._post("/edit", {}, "PUT");
                expect(result).toEqual({
                    success: false,
                    status,
                    error: body?.error || body?.message || `HTTP_${status}`,
                    ...([400, 401, 403, 404].includes(status) ? {} : { uncertain: true })
                });
                const callback = jest.fn();
                await server.editProject("repo", "key", [], "save", callback);
                expect(callback).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
                expect(mockCacheManager.cacheProject).not.toHaveBeenCalled();
            } finally {
                global.fetch = originalFetch;
            }
        });

        test.each([
            "truncated",
            {},
            { message: "error" },
            { success: true },
            null,
            false,
            [],
            "unexpected",
            { success: false },
            { error: "failed" },
            { error: {} }
        ])(
            "keeps an unreadable or invalid successful edit acknowledgement uncertain: %j",
            async data => {
                const originalFetch = global.fetch;
                global.fetch = jest.fn().mockResolvedValue({
                    ok: true,
                    status: 200,
                    json: async () => {
                        if (data === "truncated") throw new SyntaxError("Unexpected end of JSON");
                        return data;
                    }
                });
                try {
                    const callback = jest.fn();
                    await server.editProject("repo", "key", [], "save", callback);
                    expect(callback).toHaveBeenCalledWith({
                        success: false,
                        error:
                            typeof data?.error === "string" ? data.error : "EDIT_RESULT_UNCERTAIN",
                        uncertain: true,
                        status: 200
                    });
                    expect(mockCacheManager.cacheProject).not.toHaveBeenCalled();
                } finally {
                    global.fetch = originalFetch;
                }
            }
        );

        test("keeps a fully received ownership rejection unchanged", async () => {
            const originalFetch = global.fetch;
            global.fetch = jest.fn().mockResolvedValue({
                ok: false,
                status: 403,
                text: async () => JSON.stringify({ error: "Invalid key, permission denied" })
            });
            try {
                const callback = jest.fn();
                await server.editProject("repo", "key", [], "save", callback, true);
                expect(callback).toHaveBeenCalledWith({
                    success: false,
                    error: "Invalid key, permission denied",
                    status: 403
                });
            } finally {
                global.fetch = originalFetch;
            }
        });

        test.each(["init", "invalidate"])(
            "preserves accepted PUTs when cache %s fails",
            async phase => {
                jest.spyOn(server, "_post").mockResolvedValue({ success: true });
                if (phase === "init") {
                    jest.spyOn(server, "_initCache").mockRejectedValue(
                        new Error("storage unavailable")
                    );
                } else {
                    mockCacheManager.cacheProject.mockRejectedValue(
                        new Error("storage unavailable")
                    );
                }
                const callback = jest.fn();
                await server.commitProject("p1", "repo", "key", [], "save", callback);
                expect(callback).toHaveBeenCalledTimes(1);
                expect(callback).toHaveBeenCalledWith({ success: true });
                expect(mockOfflineManager.saveDraft).not.toHaveBeenCalled();
            }
        );

        test("keeps reconciliation uncertain without a read, write or cache update", async () => {
            const get = jest.spyOn(server, "_get");
            const post = jest.spyOn(server, "_post");
            const callback = jest.fn();
            await server.reconcileEditProject("repo", [["A"]], callback);
            expect(callback).toHaveBeenCalledWith({
                success: false,
                error: "EDIT_RESULT_UNCERTAIN",
                uncertain: true
            });
            expect(get).not.toHaveBeenCalled();
            expect(post).not.toHaveBeenCalled();
            expect(mockCacheManager.init).not.toHaveBeenCalled();
            expect(mockCacheManager.cacheProject).not.toHaveBeenCalled();
        });

        test("returns failure data when _post throws an error", async () => {
            jest.spyOn(server, "_post").mockRejectedValue(new Error("Network fail"));

            const cb = jest.fn();
            await server.editProject("test-org/my-song", "key-abc", {}, "edit", cb);

            expect(cb).toHaveBeenCalledWith(server.ConnectionFailureData);
        });
    });

    describe("forkProject", () => {
        test("calls POST /fork, saves key in localStorage, and returns new repo details", async () => {
            jest.spyOn(server, "_post").mockResolvedValue({
                repoName: "test-org/my-song-remix",
                key: "remix-key-456",
                projectData: { blocks: [2] },
                description: "A remix"
            });

            const cb = jest.fn();
            await server.forkProject("test-org/my-song", cb);

            expect(cb).toHaveBeenCalledWith({
                success: true,
                repository: "test-org/my-song-remix",
                key: "remix-key-456",
                projectData: { blocks: [2] },
                description: "A remix"
            });

            expect(server.getKey("test-org/my-song-remix")).toBe("remix-key-456");
        });
    });

    describe("likeProject", () => {
        test("calls POST /like with repoName and user ID", async () => {
            const mockPost = jest
                .spyOn(server, "_post")
                .mockResolvedValue({ success: true, likes: 42 });

            const cb = jest.fn();
            await server.likeProject("test-org/my-song", true, cb);

            expect(mockPost).toHaveBeenCalledWith(
                "/like",
                { repoName: "test-org/my-song", userId: "user-12345", like: true },
                "POST",
                true
            );

            expect(cb).toHaveBeenCalledWith({ success: true, likes: 42 });
        });
    });

    describe("reportProject", () => {
        test("calls POST /report with reason description", async () => {
            const mockPost = jest.spyOn(server, "_post").mockResolvedValue({ success: true });

            const cb = jest.fn();
            await server.reportProject("test-org/my-song", "Inappropriate content", cb);

            expect(mockPost).toHaveBeenCalledWith("/report", {
                repoName: "test-org/my-song",
                description: "Inappropriate content"
            });

            expect(cb).toHaveBeenCalledWith({ success: true });
        });
    });

    describe("getCommitHistory", () => {
        test("calls GET /commitHistory and returns array of commits", async () => {
            const history = [
                { sha: "sha-2", message: "Second", date: "2026-08-18" },
                { sha: "sha-1", message: "First", date: "2026-08-17" }
            ];
            jest.spyOn(server, "_get").mockResolvedValue(history);

            const cb = jest.fn();
            await server.getCommitHistory("test-org/my-song", cb);

            expect(cb).toHaveBeenCalledWith({ success: true, data: history });
        });
    });

    describe("commitProject (Online vs Offline routing)", () => {
        test("does not send an online PUT if connectivity was lost during the queue wait", async () => {
            mockOfflineManager.commitAfterPending.mockImplementation((id, repo, key, save) => {
                mockOfflineManager.isOnline = false;
                return save();
            });
            const edit = jest.spyOn(server, "editProject");
            const callback = jest.fn();
            await server.commitProject("p1", "repo", "key", [], "save", callback);
            expect(edit).not.toHaveBeenCalled();
            expect(mockOfflineManager.saveDraft).toHaveBeenCalledWith(
                "p1",
                [],
                "save",
                42,
                false,
                "repo"
            );
        });

        test("preserves uncertainty when a bounded online edit falls back offline", async () => {
            const originalMonitor = global.NetworkMonitor;
            global.NetworkMonitor = class {
                isOnline = false;
                destroy() {}
            };
            const storage = mockPlanet.ProjectStorage;
            storage.save = jest.fn().mockResolvedValue();
            const manager = new OfflineCommitManager(storage, server);
            try {
                manager._monitor.isOnline = true;
                server.offlineManager = manager;
                const draft = jest.spyOn(manager, "saveDraft");
                const edit = jest
                    .spyOn(server, "editProject")
                    .mockImplementation((repo, key, data, message, cb) =>
                        cb({ success: false, error: "Bad Gateway", uncertain: true })
                    );
                const callback = jest.fn();
                await server.commitProject("p1", "repo", "key", [], "save", callback);
                expect(edit).toHaveBeenCalledWith(
                    "repo",
                    "key",
                    [],
                    "save",
                    expect.any(Function),
                    true
                );
                expect(storage.data.Projects.p1.commitDrafts).toMatchObject([
                    { message: "save", status: "pending", reconcileBeforeRetry: true }
                ]);
                expect(draft).not.toHaveBeenCalled();
                expect(callback).toHaveBeenCalledWith({
                    success: true,
                    offline: true,
                    uncertain: true
                });
            } finally {
                manager.destroy();
                global.NetworkMonitor = originalMonitor;
            }
        });

        test.each(["blocked", "failed", "false"])(
            "downloads fresh content when invalidation is %s",
            async state => {
                jest.spyOn(server, "_post").mockResolvedValue({ success: true });
                jest.spyOn(server, "_get").mockResolvedValue({ content: "B" });
                mockCacheManager.getProject.mockResolvedValue("A");
                if (state === "blocked")
                    jest.spyOn(server, "_initCache").mockReturnValue(new Promise(() => {}));
                if (state === "failed")
                    mockCacheManager.cacheProject.mockRejectedValue(new Error("quota"));
                if (state === "false") mockCacheManager.cacheProject.mockResolvedValue(false);
                const callback = jest.fn();
                await server.editProject("repo", "key", "B", "new", jest.fn());
                await server.downloadProject("repo", callback);
                expect(callback).toHaveBeenCalledWith({ success: true, data: "B" });
                expect(mockCacheManager.getProject).not.toHaveBeenCalled();
            }
        );

        test("restarts a download when a newer edit completes during the cache write", async () => {
            let cached;
            mockCacheManager.getProject.mockImplementation(async () => cached);
            jest.spyOn(server, "_get")
                .mockResolvedValueOnce({ content: "A" })
                .mockResolvedValueOnce({ content: "B" });
            jest.spyOn(server, "_post").mockResolvedValue({ success: true });
            mockCacheManager.cacheProject.mockImplementation(async (repo, data) => {
                if (data === "A") await server.editProject(repo, "key", "B", "new", jest.fn());
                cached = data;
                return true;
            });
            const callback = jest.fn();
            await server.downloadProject("repo", callback);
            expect(callback).toHaveBeenCalledTimes(1);
            expect(callback).toHaveBeenCalledWith({ success: true, data: "B" });
            expect(cached).not.toBe("A");
        });

        test.each(["fetch", "cache"])(
            "does not cache a restarted %s snapshot under the previous timestamp",
            async phase => {
                jest.spyOn(server, "_post").mockResolvedValue({ success: true });
                const invalidate = jest.spyOn(server, "_invalidateEditedProject");
                const edit = async () => {
                    await server.editProject("repo", "key", "B", "save", jest.fn());
                    await invalidate.mock.results[0].value;
                };
                jest.spyOn(server, "_get")
                    .mockImplementationOnce(async () => {
                        if (phase === "fetch") await edit();
                        return { content: "A" };
                    })
                    .mockResolvedValue({ content: "B" });
                mockCacheManager.cacheProject.mockImplementation(async (repo, data) => {
                    if (data === "A" && phase === "cache") await edit();
                    return true;
                });
                const callback = jest.fn();
                await server.downloadProject("repo", callback, "before-edit");
                expect(callback).toHaveBeenCalledWith({ success: true, data: "B" });
                expect(mockCacheManager.cacheProject).not.toHaveBeenCalledWith(
                    "repo",
                    "B",
                    "before-edit"
                );
            }
        );

        test("acknowledges the edit while IndexedDB initialization is blocked", async () => {
            jest.spyOn(server, "_post").mockResolvedValue({ success: true });
            jest.spyOn(server, "_initCache").mockReturnValue(new Promise(() => {}));
            const callback = jest.fn();
            await server.editProject("repo", "key", [], "saved", callback);
            expect(callback).toHaveBeenCalledWith({ success: true });
            expect(mockCacheManager.cacheProject).not.toHaveBeenCalled();
        });

        test("routes to online editProject and refreshes cache when online", async () => {
            mockOfflineManager.isOnline = true;
            jest.spyOn(server, "editProject").mockImplementation((repo, key, data, msg, cb) => {
                cb({ success: true });
            });

            const cb = jest.fn();
            await server.commitProject(
                "p1",
                "test-org/my-song",
                "key-abc",
                { blocks: [3] },
                "Online save",
                cb
            );

            expect(server.editProject).toHaveBeenCalledWith(
                "test-org/my-song",
                "key-abc",
                { blocks: [3] },
                "Online save",
                expect.any(Function),
                true
            );
            expect(mockOfflineManager.refreshCache).toHaveBeenCalledWith("p1", "test-org/my-song");
            expect(cb).toHaveBeenCalledWith({ success: true });
        });

        test.each([401, 403])(
            "does not queue a rejected iframe save with status %s",
            async status => {
                jest.spyOn(server, "editProject").mockImplementation((repo, key, data, msg, cb) =>
                    cb({ success: false, status, error: "denied" })
                );
                const callback = jest.fn();
                await server.commitProject("p1", "test-org/my-song", "key", [], "save", callback);
                expect(callback).toHaveBeenCalledWith({ success: false, status, error: "denied" });
                expect(mockOfflineManager.saveDraft).not.toHaveBeenCalled();
            }
        );

        test("does not recreate an accepted older save when its cache refresh rejects", async () => {
            let rejectFirstRefresh;
            const refreshStarted = new Promise(resolve => {
                mockOfflineManager.refreshCache.mockImplementationOnce(() => {
                    resolve();
                    return new Promise((_, reject) => {
                        rejectFirstRefresh = reject;
                    });
                });
            });
            jest.spyOn(server, "editProject").mockImplementation((repo, key, data, msg, cb) => {
                cb({ success: true });
            });
            const firstCallback = jest.fn();
            const secondCallback = jest.fn();
            const first = server.commitProject("p1", "repo", "key", "A", "first", firstCallback);
            await refreshStarted;
            expect(firstCallback).toHaveBeenCalledWith({ success: true });
            await server.commitProject("p1", "repo", "key", "B", "second", secondCallback);
            rejectFirstRefresh(new Error("cache quota exceeded"));
            await first;
            expect(firstCallback).toHaveBeenCalledWith({ success: true });
            expect(secondCallback).toHaveBeenCalledWith({ success: true });
            expect(mockOfflineManager.saveDraft).not.toHaveBeenCalled();
            expect(server.editProject.mock.calls.map(call => call[2])).toEqual(["A", "B"]);
        });

        test("routes to OfflineCommitManager.saveDraft when offline", async () => {
            mockOfflineManager.isOnline = false;

            const cb = jest.fn();
            await server.commitProject(
                "p1",
                "test-org/my-song",
                "key-abc",
                { blocks: [4] },
                "Offline snapshot",
                cb,
                true // forceOffline
            );

            expect(mockOfflineManager.saveDraft).toHaveBeenCalledWith(
                "p1",
                { blocks: [4] },
                "Offline snapshot",
                42,
                false,
                "test-org/my-song"
            );
        });
    });

    describe("Key storage helpers", () => {
        test("saveKey and getKey store and retrieve keys by repository slug", () => {
            server.saveKey("org/slug-1", "secret-token-xyz");
            expect(server.getKey("org/slug-1")).toBe("secret-token-xyz");
            expect(server.getKey("non-existent")).toBeNull();
        });
    });
});
