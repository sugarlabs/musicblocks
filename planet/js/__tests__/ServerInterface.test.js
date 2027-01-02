/**
 * @license
 * MusicBlocks v3.4.1
 * Copyright (C) 2026 e-esakman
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
 */

const ServerInterface = require("../ServerInterface");

describe("ServerInterface", () => {
    let server;
    let mockPlanet;
    let mockRequestManager;
    let mockCacheManager;
    let originalEnv;
    let originalConsoleError;
    let originalConsoleDebug;

    beforeEach(() => {
        originalEnv = window.MB_ENV;
        originalConsoleError = console.error;
        originalConsoleDebug = console.debug;

        window.MB_PLANET_API_KEY = "3f2d3a4c-c7a4-4c3c-892e-ac43784f7381";

        mockRequestManager = {
            throttledRequest: jest.fn((data, logic) => {
                return new Promise(resolve => logic(resolve));
            }),
            getStats: jest.fn()
        };
        global.RequestManager = jest.fn(() => mockRequestManager);

        // Mock CacheManager
        mockCacheManager = {
            init: jest.fn().mockResolvedValue(true),
            getMetadata: jest.fn().mockResolvedValue(null),
            cacheMetadata: jest.fn().mockResolvedValue(true),
            deleteMetadata: jest.fn().mockResolvedValue(true),
            getProject: jest.fn().mockResolvedValue(null),
            cacheProject: jest.fn().mockResolvedValue(true),
            clearAll: jest.fn().mockResolvedValue(true),
            clearExpired: jest.fn().mockResolvedValue(0),
            getStats: jest.fn().mockResolvedValue({
                metadata: 0,
                projects: 0,
                thumbnails: 0
            })
        };
        global.CacheManager = jest.fn(() => mockCacheManager);

        // Mock jQuery
        global.jQuery = {
            ajax: jest.fn().mockReturnValue({
                done: function (cb) {
                    this._done = cb;
                    return this;
                },
                fail: function (cb) {
                    this._fail = cb;
                    return this;
                }
            })
        };

        mockPlanet = {};
        window.MB_ENV = "production";

        server = new ServerInterface(mockPlanet);

        console.error = jest.fn();
        console.debug = jest.fn();
    });

    afterEach(() => {
        console.error = originalConsoleError;
        console.debug = originalConsoleDebug;

        window.MB_ENV = originalEnv;

        delete global.jQuery;
        delete global.RequestManager;
        delete global.CacheManager;
        delete window.MB_PLANET_API_KEY;

        jest.restoreAllMocks();
        jest.clearAllMocks();
    });

    describe("caching behavior", () => {
        it("should retrieve project details from cache if available", async () => {
            const cachedData = { name: "Cached Project" };
            mockCacheManager.getMetadata.mockResolvedValue(cachedData);
            const callback = jest.fn();

            await server.getProjectDetails("123", callback);

            expect(mockCacheManager.getMetadata).toHaveBeenCalledWith("123");
            expect(callback).toHaveBeenCalledWith({ success: true, data: cachedData });
            expect(jQuery.ajax).not.toHaveBeenCalled();
        });

        it("should fetch and cache when metadata is missing", async () => {
            mockCacheManager.getMetadata.mockResolvedValue(null);
            const serverResponse = {
                repoName: "123",
                projectName: "New Project",
                description: "desc"
            };
            jest.spyOn(server, "_get").mockResolvedValue(serverResponse);
            const callback = jest.fn();

            await server.getProjectDetails("123", callback);

            expect(callback).toHaveBeenCalledWith({
                success: true,
                data: server._normaliseProjectRow(serverResponse)
            });
            expect(mockCacheManager.cacheMetadata).toHaveBeenCalledWith(
                "123",
                server._normaliseProjectRow(serverResponse)
            );
        });

        it("should bypass cache when skipCache is true", async () => {
            const cachedData = { name: "Old Cached Project" };
            mockCacheManager.getMetadata.mockResolvedValue(cachedData);
            const serverResponse = {
                repoName: "123",
                projectName: "Fresh Project",
                description: "fresh desc"
            };
            jest.spyOn(server, "_get").mockResolvedValue(serverResponse);
            const callback = jest.fn();

            await server.getProjectDetails("123", callback, true);

            expect(mockCacheManager.getMetadata).not.toHaveBeenCalled();
            expect(callback).toHaveBeenCalledWith({
                success: true,
                data: server._normaliseProjectRow(serverResponse)
            });
        });

        it("should fall back to cached metadata when skipCache is true and network returns null or error", async () => {
            const cachedData = { name: "Fallback Cached Project" };
            mockCacheManager.getMetadata.mockResolvedValue(cachedData);
            jest.spyOn(server, "_get").mockResolvedValue(null);
            const callback = jest.fn();

            await server.getProjectDetails("123", callback, true);

            expect(mockCacheManager.getMetadata).toHaveBeenCalledWith("123");
            expect(callback).toHaveBeenCalledWith({
                success: true,
                data: cachedData
            });
        });

        it("should fall back to cached metadata when skipCache is true and network throws an error", async () => {
            const cachedData = { name: "Fallback Cached Project" };
            mockCacheManager.getMetadata.mockResolvedValue(cachedData);
            jest.spyOn(server, "_get").mockRejectedValue(new Error("Network offline"));
            const callback = jest.fn();

            await server.getProjectDetails("123", callback, true);

            expect(mockCacheManager.getMetadata).toHaveBeenCalledWith("123");
            expect(callback).toHaveBeenCalledWith({
                success: true,
                data: cachedData
            });
        });

        it("should return ConnectionFailureData when skipCache is true, network fails, and cache is empty", async () => {
            mockCacheManager.getMetadata.mockResolvedValue(null);
            jest.spyOn(server, "_get").mockResolvedValue(null);
            const callback = jest.fn();

            await server.getProjectDetails("123", callback, true);

            expect(mockCacheManager.getMetadata).toHaveBeenCalledWith("123");
            expect(callback).toHaveBeenCalledWith(server.ConnectionFailureData);
        });
    });

    it("returns PROJECT_NOT_FOUND and invalidates cached metadata when project details respond with 404", async () => {
        jest.spyOn(server, "_get").mockResolvedValue({
            __httpError: true,
            status: 404
        });

        const callback = jest.fn();

        await server.getProjectDetails("missing-project", callback);

        expect(server.cacheManager.deleteMetadata).toHaveBeenCalledWith("missing-project");
        expect(callback).toHaveBeenCalledWith({
            success: false,
            error: "PROJECT_NOT_FOUND"
        });
    });

    it("returns ConnectionFailureData for non-404 HTTP errors", async () => {
        jest.spyOn(server, "_get").mockResolvedValue({
            __httpError: true,
            status: 500
        });

        const callback = jest.fn();

        await server.getProjectDetails("broken-project", callback);

        expect(callback).toHaveBeenCalledWith(server.ConnectionFailureData);
    });

    describe("request handling", () => {
        it("should call _get for getTagManifest", async () => {
            const manifest = { music: { TagName: "Music" } };
            jest.spyOn(server, "_get").mockResolvedValue({ success: true, data: manifest });
            const callback = jest.fn();
            await server.getTagManifest(callback);
            expect(server._get).toHaveBeenCalledWith("/tagManifest");
            expect(callback).toHaveBeenCalledWith({ success: true, data: manifest });
        });

        it("should use throttled requests for convertFile", () => {
            server.convertFile("abc", "mid", "DATA", jest.fn());
            expect(mockRequestManager.throttledRequest).toHaveBeenCalled();
        });

        it("should send likes without throttling", async () => {
            jest.spyOn(server, "_post").mockResolvedValue({ success: true, likes: 1 });
            const callback = jest.fn();
            await server.likeProject("123", true, callback);
            expect(mockRequestManager.throttledRequest).not.toHaveBeenCalled();
            expect(server._post).toHaveBeenCalledWith(
                "/like",
                expect.objectContaining({
                    repoName: "123",
                    like: true
                }),
                "POST",
                true
            );
            expect(callback).toHaveBeenCalledWith({ success: true, likes: 1 });
        });
    });

    describe("Environment Configuration", () => {
        it("should disable cache when not in production", () => {
            window.MB_ENV = "development";
            const devServer = new ServerInterface(mockPlanet);
            expect(devServer.disablePlanetCache).toBe(true);
        });
    });

    describe("request (raw request compatibility)", () => {
        it("should call callback with response on success", () => {
            const callback = jest.fn();
            server.request({ action: "getTagManifest" }, callback);

            const ajaxInstance = jQuery.ajax.mock.results[0].value;
            ajaxInstance._done({ success: true, data: "ok" });

            expect(callback).toHaveBeenCalledWith({ success: true, data: "ok" });
            const sentData = jQuery.ajax.mock.calls[0][0].data;
            expect(sentData["api-key"]).toBe(server.APIKey);
        });

        it("should call callback with ConnectionFailureData on failure", () => {
            const callback = jest.fn();
            server.request({ action: "getTagManifest" }, callback);

            const ajaxInstance = jQuery.ajax.mock.results[0].value;
            ajaxInstance._fail();

            expect(callback).toHaveBeenCalledWith(server.ConnectionFailureData);
        });
    });

    describe("throttledRequest (retry + failure handling)", () => {
        it("should call callback with ConnectionFailureData when ajax fails", async () => {
            const callback = jest.fn();
            server.throttledRequest({ action: "getTagManifest" }, callback);

            await new Promise(process.nextTick);
            const ajaxInstance = jQuery.ajax.mock.results[0].value;
            ajaxInstance._fail();

            await new Promise(process.nextTick);
            expect(callback).toHaveBeenCalledWith(server.ConnectionFailureData);
        });

        it("should catch RequestManager errors and return ConnectionFailureData", async () => {
            mockRequestManager.throttledRequest.mockRejectedValueOnce(new Error("boom"));
            const callback = jest.fn();

            await server.throttledRequest({ action: "getTagManifest" }, callback);

            expect(console.error).toHaveBeenCalled();
            expect(callback).toHaveBeenCalledWith(server.ConnectionFailureData);
        });
    });

    describe("downloadProject (project data caching)", () => {
        it("should return cached project when available", async () => {
            const cachedProject = { blocks: [] };
            mockCacheManager.getProject.mockResolvedValueOnce(cachedProject);
            const callback = jest.fn();

            await server.downloadProject("p1", callback);

            expect(mockCacheManager.getProject).toHaveBeenCalledWith("p1");
            expect(callback).toHaveBeenCalledWith({ success: true, data: cachedProject });
            expect(jQuery.ajax).not.toHaveBeenCalled();
        });

        it("should fetch from network and cache project when not cached", async () => {
            mockCacheManager.getProject.mockResolvedValueOnce(null);
            const callback = jest.fn();
            const serverResponse = { content: '[[0,"start",100,100,[null]]]' };
            jest.spyOn(server, "_get").mockResolvedValue(serverResponse);

            await server.downloadProject("p1", callback);

            expect(server._get).toHaveBeenCalledWith("/getProjectData?repoName=p1");
            expect(callback).toHaveBeenCalledWith({ success: true, data: serverResponse.content });
            expect(mockCacheManager.cacheProject).toHaveBeenCalledWith(
                "p1",
                serverResponse.content
            );
        });

        it("should validate against expectedUpdatedAt when downloading", async () => {
            const cachedProject = { blocks: [] };
            mockCacheManager.getProject.mockResolvedValueOnce(cachedProject);
            const callback = jest.fn();

            await server.downloadProject("p1", callback, "2026-10-01T12:00:00Z");

            expect(mockCacheManager.getProject).toHaveBeenCalledWith("p1", "2026-10-01T12:00:00Z");
            expect(callback).toHaveBeenCalledWith({ success: true, data: cachedProject });
        });

        it("should fetch fresh and cache with updatedAt when cache misses for version", async () => {
            mockCacheManager.getProject.mockResolvedValueOnce(null);
            const callback = jest.fn();
            const serverResponse = { content: '[[0,"start",100,100,[null]]]' };
            jest.spyOn(server, "_get").mockResolvedValue(serverResponse);

            await server.downloadProject("p1", callback, "2026-10-01T12:00:00Z");

            expect(mockCacheManager.getProject).toHaveBeenCalledWith("p1", "2026-10-01T12:00:00Z");
            expect(server._get).toHaveBeenCalledWith("/getProjectData?repoName=p1");
            expect(callback).toHaveBeenCalledWith({ success: true, data: serverResponse.content });
            expect(mockCacheManager.cacheProject).toHaveBeenCalledWith(
                "p1",
                serverResponse.content,
                "2026-10-01T12:00:00Z"
            );
        });
    });

    describe("endpoint methods", () => {
        it.each([
            ["visibility", "PUT", "VISIBILITY_UPDATE_FAILED"],
            ["like", "POST", "LIKE_FAILED"]
        ])("aborts a stalled %s request and reports failure", async (action, method, error) => {
            jest.useFakeTimers();
            server.getKey = jest.fn().mockReturnValue("owner-key");
            const callback = jest.fn();
            const originalFetch = global.fetch;
            global.fetch = jest.fn(
                (url, options) =>
                    new Promise((resolve, reject) => {
                        options.signal.addEventListener("abort", () =>
                            reject(new DOMException("Aborted", "AbortError"))
                        );
                    })
            );

            try {
                const request =
                    action === "like"
                        ? server.likeProject("project", true, callback)
                        : server.toggleProjectVisibility("project", false, callback);
                jest.advanceTimersByTime(server.RequestTimeout);
                await request;

                expect(global.fetch.mock.calls[0][1].method).toBe(method);
                expect(global.fetch.mock.calls[0][1].signal.aborted).toBe(true);
                expect(callback).toHaveBeenCalledWith({
                    success: false,
                    error
                });
            } finally {
                global.fetch = originalFetch;
                jest.useRealTimers();
            }
        });

        it("should call addProject using POST /create", async () => {
            const callback = jest.fn();
            const projectData = { ProjectName: "Test", ProjectData: "{}" };
            jest.spyOn(server, "_post").mockResolvedValue({
                success: true,
                repository: "test-org/test",
                key: "key-123"
            });
            await server.addProject(JSON.stringify(projectData), callback);

            expect(server._post).toHaveBeenCalledWith(
                "/create",
                expect.objectContaining({
                    projectName: "Test"
                })
            );
            expect(callback).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: true,
                    repository: "test-org/test"
                })
            );
        });

        it("should call reportProject using POST /report", async () => {
            const callback = jest.fn();
            jest.spyOn(server, "_post").mockResolvedValue({ success: true });
            await server.reportProject("p1", "spam", callback);

            expect(server._post).toHaveBeenCalledWith("/report", {
                repoName: "p1",
                description: "spam"
            });
            expect(callback).toHaveBeenCalledWith({ success: true });
        });

        it("should search projects using GET /search", async () => {
            jest.spyOn(server, "_get").mockResolvedValue({ data: [] });
            const callback = jest.fn();
            await server.searchProjects("q", "recent", 0, 10, callback);

            expect(server._get).toHaveBeenCalledWith(expect.stringContaining("/search?q=q"));
            expect(callback).toHaveBeenCalled();
        });

        it("should use throttledRequest for convertFile", () => {
            server.convertFile("abc", "mid", "DATA", jest.fn());
            expect(mockRequestManager.throttledRequest).toHaveBeenCalled();
        });

        it("should fetch project list using GET /allRepos with single tag", async () => {
            jest.spyOn(server, "_get").mockResolvedValue({ data: [] });
            const callback = jest.fn();
            await server.downloadProjectList(["tag"], "recent", 0, 10, callback);

            expect(server._get).toHaveBeenCalledWith(
                expect.stringContaining("/allRepos?page=1&limit=10&sort=updatedAt&topic=tag")
            );
            expect(callback).toHaveBeenCalled();
        });

        it("should fetch project list with multiple tags when passed as an array", async () => {
            jest.spyOn(server, "_get").mockResolvedValue({ data: [] });
            const callback = jest.fn();
            await server.downloadProjectList(["music", "math", "art"], "recent", 0, 10, callback);

            expect(server._get).toHaveBeenCalledWith(
                expect.stringContaining(
                    "/allRepos?page=1&limit=10&sort=updatedAt&topic=music,math,art"
                )
            );
            expect(callback).toHaveBeenCalled();
        });

        it("should fetch project list with multiple tags when passed as a JSON string", async () => {
            jest.spyOn(server, "_get").mockResolvedValue({ data: [] });
            const callback = jest.fn();
            await server.downloadProjectList(
                JSON.stringify(["music", "math"]),
                "recent",
                0,
                10,
                callback
            );

            expect(server._get).toHaveBeenCalledWith(
                expect.stringContaining("/allRepos?page=1&limit=10&sort=updatedAt&topic=music,math")
            );
            expect(callback).toHaveBeenCalled();
        });

        it("should fetch project list when tags is a comma-separated string", async () => {
            jest.spyOn(server, "_get").mockResolvedValue({ data: [] });
            const callback = jest.fn();
            await server.downloadProjectList("music,math", "recent", 0, 10, callback);

            expect(server._get).toHaveBeenCalledWith(
                expect.stringContaining("/allRepos?page=1&limit=10&sort=updatedAt&topic=music,math")
            );
            expect(callback).toHaveBeenCalled();
        });

        it("should omit topic param when tags is ALL_PROJECTS", async () => {
            jest.spyOn(server, "_get").mockResolvedValue({ data: [] });
            const callback = jest.fn();
            await server.downloadProjectList("ALL_PROJECTS", "recent", 0, 10, callback);

            expect(server._get).toHaveBeenCalledWith(
                expect.stringContaining("/allRepos?page=1&limit=10&sort=updatedAt")
            );
            expect(server._get).not.toHaveBeenCalledWith(expect.stringContaining("&topic="));
            expect(callback).toHaveBeenCalled();
        });

        it.each(["2026-10-01T10:00:00Z", null, undefined])(
            "keeps newer cached metadata and its version when an overlap returns %s",
            updatedAt => {
                const fresh = {
                    ProjectLastUpdated: "2026-10-01T12:00:00Z",
                    ProjectName: "New title",
                    ProjectData: "new blocks"
                };
                mockPlanet.GlobalPlanet = { cache: { song: fresh } };
                const result = server._normaliseProjectList({
                    data: [{ repoName: "song", projectName: "Old title", updatedAt }]
                });
                expect(mockPlanet.GlobalPlanet.cache.song).toBe(fresh);
                expect(result.data).toEqual([["song", fresh.ProjectLastUpdated]]);
            }
        );

        it("uses the newest version for both rows when two pages overlap", () => {
            mockPlanet.GlobalPlanet = { cache: {} };
            const result = server._normaliseProjectList({
                data: [
                    { repoName: "song", updatedAt: 3 },
                    { repoName: "song", updatedAt: 2 }
                ]
            });
            expect(result.data).toEqual([
                ["song", 3],
                ["song", 3]
            ]);
            expect(mockPlanet.GlobalPlanet.cache.song.ProjectLastUpdated).toBe(3);
        });

        it("should pre-populate GlobalPlanet.cache and overwrite when updatedAt changes", () => {
            const mockGlobalPlanet = {
                cache: {
                    "existing-repo": {
                        repoName: "existing-repo",
                        ProjectName: "Old Title",
                        ProjectLastUpdated: "2026-10-01T10:00:00Z"
                    },
                    "unchanged-repo": {
                        repoName: "unchanged-repo",
                        ProjectName: "Unchanged Title",
                        ProjectLastUpdated: "2026-10-01T10:00:00Z",
                        ProjectData: { preserved: true }
                    }
                }
            };
            server.Planet = { GlobalPlanet: mockGlobalPlanet };

            const apiResponse = {
                data: [
                    {
                        repoName: "existing-repo",
                        projectName: "Updated Title",
                        updatedAt: "2026-10-01T12:00:00Z"
                    },
                    {
                        repoName: "unchanged-repo",
                        projectName: "Unchanged Title",
                        updatedAt: "2026-10-01T10:00:00Z"
                    },
                    {
                        repoName: "new-repo",
                        projectName: "New Title",
                        updatedAt: "2026-10-01T12:00:00Z"
                    }
                ]
            };

            const result = server._normaliseProjectList(apiResponse);

            expect(result.success).toBe(true);
            expect(result.data).toEqual([
                ["existing-repo", "2026-10-01T12:00:00Z"],
                ["unchanged-repo", "2026-10-01T10:00:00Z"],
                ["new-repo", "2026-10-01T12:00:00Z"]
            ]);
            expect(mockGlobalPlanet.cache["existing-repo"].ProjectName).toBe("Updated Title");
            expect(mockGlobalPlanet.cache["existing-repo"].ProjectLastUpdated).toBe(
                "2026-10-01T12:00:00Z"
            );
            expect(mockGlobalPlanet.cache["existing-repo"].ProjectData).toBeNull();
            expect(mockGlobalPlanet.cache["unchanged-repo"].ProjectData).toEqual({
                preserved: true
            });
            expect(mockGlobalPlanet.cache["new-repo"].ProjectName).toBe("New Title");
        });
    });

    describe("owned project list", () => {
        afterEach(() => {
            localStorage.removeItem("mb_git_key_cached-repo");
            localStorage.removeItem("mb_git_key_new-repo");
        });

        it("reports the cached updatedAt for an owned project, so addProjects skips it", () => {
            localStorage.setItem("mb_git_key_cached-repo", "k1");
            localStorage.setItem("mb_git_key_new-repo", "k2");
            server.Planet = {
                GlobalPlanet: {
                    cache: { "cached-repo": { ProjectLastUpdated: "2026-10-01T10:00:00Z" } }
                }
            };

            const list = server._getOwnedProjectList();

            expect(list).toEqual(
                expect.arrayContaining([
                    ["cached-repo", "2026-10-01T10:00:00Z"],
                    ["new-repo", null]
                ])
            );
        });

        it("returns the same list on every call", () => {
            localStorage.setItem("mb_git_key_new-repo", "k2");

            const first = server._getOwnedProjectList();
            jest.useFakeTimers().setSystemTime(Date.now() + 60000);
            const second = server._getOwnedProjectList();
            jest.useRealTimers();

            expect(second).toEqual(first);
        });
    });

    describe("Stats and cache helpers", () => {
        it("should combine request and cache stats", async () => {
            mockRequestManager.getStats.mockReturnValueOnce({ totalRequests: 1 });
            mockCacheManager.getStats.mockResolvedValueOnce({
                metadata: 2,
                projects: 3,
                thumbnails: 4
            });

            const stats = await server.getStats();
            expect(stats).toEqual({
                requests: { totalRequests: 1 },
                cache: { metadata: 2, projects: 3, thumbnails: 4 }
            });
        });

        it("should call CacheManager.clearAll", async () => {
            await server.clearCache();
            expect(mockCacheManager.clearAll).toHaveBeenCalled();
        });

        it("should call CacheManager.clearExpired", async () => {
            await server.clearExpiredCache();
            expect(mockCacheManager.clearExpired).toHaveBeenCalled();
        });
    });

    describe("init", () => {
        it("should init cache when caching is enabled (production)", async () => {
            await server.init();
            expect(mockCacheManager.init).toHaveBeenCalled();
        });

        it("should not init cache when caching is disabled", async () => {
            window.MB_ENV = "development";
            const devServer = new ServerInterface(mockPlanet);
            await devServer.init();
            expect(devServer.disablePlanetCache).toBe(true);
        });
    });

    describe("updated gallery", () => {
        it("rejects a late pre-edit download and bypasses stale unversioned data", async () => {
            mockPlanet.GlobalPlanet = { cache: { repo: { ProjectLastUpdated: "v1" } } };
            let respond;
            let started;
            const fetching = new Promise(resolve => {
                started = resolve;
            });
            jest.spyOn(server, "_get")
                .mockImplementationOnce(() => {
                    started();
                    return new Promise(resolve => {
                        respond = resolve;
                    });
                })
                .mockResolvedValueOnce({ content: "fresh" });
            const first = jest.fn();
            const pending = server.downloadProject("repo", first);
            await fetching;
            await server.refreshProjectGallery("repo");
            respond({ content: "obsolete" });
            await pending;
            expect(first).toHaveBeenCalledWith(expect.objectContaining({ success: false }));
            expect(mockCacheManager.cacheProject).toHaveBeenCalledTimes(1);
            expect(mockCacheManager.cacheProject).toHaveBeenCalledWith("repo", null);

            mockCacheManager.getProject.mockResolvedValue("obsolete");
            const second = jest.fn();
            await server.downloadProject("repo", second);
            expect(second).toHaveBeenCalledWith({ success: true, data: "fresh" });
            expect(mockCacheManager.getProject).toHaveBeenCalledTimes(1);
        });

        afterEach(() => {
            document.getElementById("global-projects")?.remove();
        });

        it("keeps an edit successful when the gallery was removed during offline startup", async () => {
            mockPlanet.GlobalPlanet = { cache: { repo: {} }, refreshProjects: jest.fn() };
            jest.spyOn(server, "_post").mockResolvedValue({ success: true });
            const callback = jest.fn();
            await server.editProject("repo", "key", [], "Update", callback);
            expect(callback).toHaveBeenCalledWith({ success: true });
            expect(mockPlanet.GlobalPlanet.refreshProjects).not.toHaveBeenCalled();
            expect(mockCacheManager.deleteMetadata).toHaveBeenCalledWith("repo");
        });

        it("does not report a failed save when gallery rendering throws", async () => {
            document.body.innerHTML = '<div id="global-projects"></div>';
            mockPlanet.GlobalPlanet = {
                cache: {},
                refreshProjects: jest.fn(() => {
                    throw new Error("Gallery unavailable");
                })
            };
            jest.spyOn(server, "_post").mockResolvedValue({ success: true });
            const callback = jest.fn();
            await server.editProject("repo", "key", [], "Update", callback);
            expect(mockPlanet.GlobalPlanet.refreshProjects).toHaveBeenCalledTimes(1);
            expect(callback).toHaveBeenCalledTimes(1);
            expect(callback).toHaveBeenCalledWith({ success: true });
        });

        it("waits for metadata invalidation before refreshing a toolbar edit", async () => {
            document.body.innerHTML = '<div id="global-projects"></div>';
            const repo = {
                ProjectName: "Song",
                ProjectImage: "cover.png",
                ProjectData: "old blocks",
                ProjectLastUpdated: "old"
            };
            mockPlanet.GlobalPlanet = { cache: { repo }, refreshProjects: jest.fn() };
            let finish;
            mockCacheManager.deleteMetadata.mockImplementation(
                () =>
                    new Promise(resolve => {
                        finish = resolve;
                    })
            );
            server.cacheInitialized = true;
            const pending = server.refreshProjectGallery("repo");
            await Promise.resolve();
            expect(mockCacheManager.deleteMetadata).toHaveBeenCalledWith("repo");
            expect(mockPlanet.GlobalPlanet.refreshProjects).not.toHaveBeenCalled();
            finish(true);
            await pending;
            expect(mockPlanet.GlobalPlanet.cache.repo).toMatchObject({
                ProjectName: "Song",
                ProjectImage: "cover.png",
                ProjectData: null,
                ProjectLastUpdated: null
            });
            expect(mockPlanet.GlobalPlanet.cache.repo).not.toBe(repo);
            expect(mockPlanet.GlobalPlanet.refreshProjects).toHaveBeenCalledWith({
                preserveCards: true
            });
            expect(mockPlanet.GlobalPlanet.refreshProjects).toHaveBeenCalledTimes(1);
        });

        it.each([
            ["RECENT", "updatedAt"],
            ["CREATED", "createdAt"],
            ["LIKED", "likes"],
            ["DOWNLOADED", "downloads"],
            ["ALPHABETICAL", "projectName"]
        ])("preserves the %s sort and topic filter", async (sort, field) => {
            jest.spyOn(server, "_get").mockResolvedValue({ data: [] });
            await server.downloadProjectList(["music"], sort, 0, 25, jest.fn());
            expect(server._get).toHaveBeenCalledWith(
                `/allRepos?page=1&limit=25&sort=${field}&topic=music`
            );
        });

        it("preserves backend order, repository identity and engagement stats", async () => {
            const rows = [
                { repoName: "older", createdAt: "2020", updatedAt: "2026", likes: 7, downloads: 9 },
                { repoName: "newer", createdAt: "2025", updatedAt: "2025", likes: 2, downloads: 3 }
            ];
            mockPlanet.GlobalPlanet = { cache: {} };
            jest.spyOn(server, "_get").mockResolvedValue({
                data: rows,
                meta: { page: 1, limit: 25, total: 2, totalPages: 1 }
            });
            const callback = jest.fn();
            await server.downloadProjectList("ALL_PROJECTS", "RECENT", 0, 25, callback);
            expect(callback).toHaveBeenCalledWith({
                success: true,
                data: [
                    ["older", "2026"],
                    ["newer", "2025"]
                ]
            });
            expect(mockPlanet.GlobalPlanet.cache.older).toMatchObject({
                repoName: "older",
                ProjectLikes: 7,
                ProjectDownloads: 9
            });
        });

        it.each([
            { repoName: "repo", updatedAt: "old" },
            { __httpError: true, status: 404 }
        ])("discards a pre-edit project detail response %j", async response => {
            jest.spyOn(server, "_get").mockImplementation(async () => {
                await server.refreshProjectGallery("repo");
                return response;
            });
            const callback = jest.fn();
            await server.getProjectDetails("repo", callback, true);
            expect(callback).toHaveBeenCalledWith(server.ConnectionFailureData);
            expect(mockCacheManager.cacheMetadata).not.toHaveBeenCalled();
            expect(mockCacheManager.deleteMetadata).toHaveBeenCalledTimes(1);
        });

        it("orders metadata invalidation between an outstanding write and a new read", async () => {
            let finish;
            const writing = new Promise(resolve => {
                mockCacheManager.cacheMetadata.mockImplementationOnce(() => {
                    resolve();
                    return new Promise(done => {
                        finish = done;
                    });
                });
            });
            jest.spyOn(server, "_get").mockResolvedValue({ repoName: "repo" });
            const callback = jest.fn();
            const old = server.getProjectDetails("repo", callback, true);
            await writing;
            const refresh = server.refreshProjectGallery("repo");
            const fresh = server.getProjectDetails("repo", jest.fn());
            await Promise.resolve();
            expect(mockCacheManager.deleteMetadata).not.toHaveBeenCalled();
            expect(mockCacheManager.getMetadata).not.toHaveBeenCalled();
            finish(true);
            await Promise.all([old, refresh, fresh]);
            expect(callback).toHaveBeenCalledWith(server.ConnectionFailureData);
            expect(mockCacheManager.deleteMetadata.mock.invocationCallOrder[0]).toBeLessThan(
                mockCacheManager.getMetadata.mock.invocationCallOrder[0]
            );
        });

        it.each(["list", "search"])(
            "ignores stale %s responses during invalidation",
            async kind => {
                const fresh = { ProjectLastUpdated: "new" };
                mockPlanet.GlobalPlanet = { _requestId: 1, cache: { repo: fresh } };
                let resolve;
                jest.spyOn(server, "_get").mockReturnValue(
                    new Promise(done => {
                        resolve = done;
                    })
                );
                const callback = jest.fn();
                const pending =
                    kind === "list"
                        ? server.downloadProjectList("ALL_PROJECTS", "RECENT", 0, 25, callback)
                        : server.searchProjects("song", "RECENT", 0, 25, callback);
                const refresh = server.refreshProjectGallery("repo");
                resolve({ data: [{ repoName: "repo", updatedAt: "old" }] });
                await pending;
                await refresh;
                expect(callback).not.toHaveBeenCalled();
                expect(mockPlanet.GlobalPlanet.cache.repo.metadataStale).toBe(true);
            }
        );

        it("versions thumbnails by updatedAt and handles missing versions", () => {
            mockPlanet.GlobalPlanet = {
                cache: { repo: { ProjectLastUpdated: "2026-12-10T12:00:00Z" } }
            };
            const first = server.getThumbnailUrl("repo");
            expect(first).toBe(`${server.BaseURL}/thumbnail/repo?v=2026-12-10T12%3A00%3A00Z`);
            mockPlanet.GlobalPlanet.cache.repo.ProjectLastUpdated = "next";
            expect(server.getThumbnailUrl("repo")).toBe(`${server.BaseURL}/thumbnail/repo?v=next`);
            expect(server.getThumbnailUrl("missing/repo")).toBe(
                `${server.BaseURL}/thumbnail/missing%2Frepo`
            );
            mockPlanet.GlobalPlanet.cache.repo.ProjectLastUpdated = null;
            expect(server.getThumbnailUrl("repo")).toBe(`${server.BaseURL}/thumbnail/repo`);
        });

        it.each([true, false])("refreshes only after a successful edit (%s)", async success => {
            document.body.innerHTML = '<div id="global-projects"></div>';
            const cached = { ProjectLastUpdated: "old" };
            mockPlanet.GlobalPlanet = { cache: { repo: cached }, refreshProjects: jest.fn() };
            jest.spyOn(server, "_post").mockResolvedValue(
                success ? { success: true } : { error: "DENIED" }
            );
            const callback = jest.fn();
            await server.editProject("repo", "key", [], "Update", callback);
            expect(server._post).toHaveBeenCalledWith(
                "/edit",
                { repoName: "repo", key: "key", projectData: [], commitMessage: "Update" },
                "PUT"
            );
            expect(callback).toHaveBeenCalledWith(expect.objectContaining({ success }));
            if (success) {
                expect(mockPlanet.GlobalPlanet.cache.repo.ProjectData).toBeNull();
                expect(mockPlanet.GlobalPlanet.refreshProjects).toHaveBeenCalledTimes(1);
                expect(mockCacheManager.cacheProject).toHaveBeenCalledWith("repo", null);
                expect(mockCacheManager.deleteMetadata).toHaveBeenCalledWith("repo");
            } else {
                expect(mockCacheManager.deleteMetadata).not.toHaveBeenCalled();
                expect(mockPlanet.GlobalPlanet.cache.repo).toBe(cached);
                expect(mockPlanet.GlobalPlanet.refreshProjects).not.toHaveBeenCalled();
            }
        });
    });

    describe("paging windows", () => {
        // A backend with 60 projects that pages by page number and limit, like
        // /allRepos and /search do.
        const rows = Array.from({ length: 60 }, (_, i) => ({
            repoName: `p${i}`,
            updatedAt: `t${i}`
        }));
        const fakeBackend = () =>
            jest.spyOn(server, "_get").mockImplementation(async path => {
                const params = new URLSearchParams(path.split("?")[1]);
                const page = Number(params.get("page"));
                const limit = Number(params.get("limit"));
                return { data: rows.slice((page - 1) * limit, page * limit) };
            });
        const names = callback => callback.mock.calls[0][0].data.map(row => row[0]);
        const range = (from, to) => Array.from({ length: to - from }, (_, i) => `p${from + i}`);

        it("paginates USER_PROJECTS across Load More windows", async () => {
            const ownedProjects = Array.from({ length: 26 }, (_, i) => [`p${i}`, `t${i}`]);
            const ownedProjectsSpy = jest
                .spyOn(server, "_getOwnedProjectList")
                .mockReturnValue(ownedProjects);

            try {
                const windows = [
                    [0, 25],
                    [24, 49]
                ];
                const batches = [];

                for (const [start, end] of windows) {
                    const callback = jest.fn();
                    await server.downloadProjectList(
                        "USER_PROJECTS",
                        "RECENT",
                        start,
                        end,
                        callback
                    );
                    batches.push(names(callback));
                }

                expect(batches[0]).toEqual(range(0, 25));
                expect(batches[1]).toEqual(range(24, 26));
            } finally {
                ownedProjectsSpy.mockRestore();
            }
        });

        // GlobalPlanet asks for index..index+25 and advances index by 24.
        it("returns the next rows on each Load More, not the first page again", async () => {
            fakeBackend();
            const windows = [
                [0, 25],
                [24, 49],
                [48, 73]
            ];
            const batches = [];
            for (const [start, end] of windows) {
                const callback = jest.fn();
                await server.downloadProjectList("ALL_PROJECTS", "RECENT", start, end, callback);
                batches.push(names(callback));
            }

            expect(batches[0]).toEqual(range(0, 25));
            expect(batches[1]).toEqual(range(24, 49));
            expect(batches[2]).toEqual(range(48, 60));
        });

        it("makes a single request when the window starts on a page boundary", async () => {
            const get = fakeBackend();
            const callback = jest.fn();
            await server.downloadProjectList("ALL_PROJECTS", "RECENT", 0, 25, callback);

            expect(get).toHaveBeenCalledTimes(1);
            expect(get).toHaveBeenCalledWith(expect.stringContaining("page=1&limit=25"));
        });

        it("stops after a short page instead of asking past the end", async () => {
            const get = fakeBackend();
            const callback = jest.fn();
            await server.downloadProjectList("ALL_PROJECTS", "RECENT", 48, 73, callback);

            // page 2 is full (25-49), page 3 is short (50-59), so no page 4
            expect(get).toHaveBeenCalledTimes(2);
            expect(names(callback)).toEqual(range(48, 60));
        });

        it("reports a connection failure when a page fails", async () => {
            jest.spyOn(server, "_get")
                .mockResolvedValueOnce({ data: rows.slice(0, 25) })
                .mockResolvedValueOnce(null);
            const callback = jest.fn();
            await server.downloadProjectList("ALL_PROJECTS", "RECENT", 24, 49, callback);

            expect(callback).toHaveBeenCalledWith(server.ConnectionFailureData);
        });

        it("pages search results the same way", async () => {
            fakeBackend();
            const callback = jest.fn();
            await server.searchProjects("p", "RECENT", 24, 49, callback);

            expect(names(callback)).toEqual(range(24, 49));
        });
    });

    it("should preserve HTTP status when requested", async () => {
        global.fetch = jest.fn().mockResolvedValue({
            ok: false,
            status: 404
        });

        const result = await server._get("/project/missing-project", true);

        expect(result).toEqual({
            __httpError: true,
            status: 404
        });
    });

    describe("_get timeout", () => {
        afterEach(() => {
            jest.useRealTimers();
            delete global.fetch;
        });

        it("gives up on a request that never answers", async () => {
            jest.useFakeTimers();
            // A server that accepts the connection and then goes quiet.
            global.fetch = jest.fn(
                (url, { signal }) =>
                    new Promise((resolve, reject) => {
                        signal.addEventListener("abort", () =>
                            reject(new DOMException("aborted", "AbortError"))
                        );
                    })
            );

            const pending = server._get("/allRepos?page=1&limit=25");
            jest.advanceTimersByTime(server.RequestTimeout);

            await expect(pending).resolves.toBeNull();
        });

        it("clears the timer once the request answers", async () => {
            jest.useFakeTimers();
            global.fetch = jest.fn().mockResolvedValue({
                ok: true,
                json: jest.fn().mockResolvedValue({ data: [] })
            });

            await expect(server._get("/allRepos?page=1&limit=25")).resolves.toEqual({ data: [] });
            expect(jest.getTimerCount()).toBe(0);
        });
    });

    describe("tag manifest", () => {
        it("should build manifest from /tagManifest data when it is an array of rows", async () => {
            jest.spyOn(server, "_get").mockResolvedValue({
                success: true,
                data: [
                    { theme: " Music , art , t3 , t4 , t5 , t6 , t7 , t8 , t9 " },
                    { theme: "music" },
                    { theme: "" }
                ]
            });
            const callback = jest.fn();

            await server.getTagManifest(callback);

            expect(server._get).toHaveBeenCalledTimes(1);
            expect(server._get).toHaveBeenCalledWith("/tagManifest");
            const data = callback.mock.calls[0][0].data;
            expect(data.music).toEqual({
                TagName: "Music",
                IsTagUserAddable: "1",
                IsDisplayTag: "1",
                usageCount: 2
            });
            expect(data.art.IsDisplayTag).toBe("1");
            expect(data.t9).toEqual({
                TagName: "T9",
                IsTagUserAddable: "1",
                IsDisplayTag: "0",
                usageCount: 1
            });
            expect(data[""]).toBeUndefined();
        });

        it("should fall back to /allRepos and build manifest when /tagManifest returns non-array data without success", async () => {
            jest.spyOn(server, "_get")
                .mockResolvedValueOnce({ success: false, data: null })
                .mockResolvedValueOnce({ data: [{ theme: "rhythm,melody" }] });
            const callback = jest.fn();

            await server.getTagManifest(callback);

            expect(server._get).toHaveBeenNthCalledWith(1, "/tagManifest");
            expect(server._get).toHaveBeenNthCalledWith(
                2,
                `/allRepos?page=1&limit=${server._TOPIC_SAMPLE_LIMIT}&sort=likes`
            );
            const data = callback.mock.calls[0][0].data;
            expect(data.rhythm.usageCount).toBe(1);
            expect(data.melody.usageCount).toBe(1);
        });

        it("should return ConnectionFailureData when both /tagManifest and /allRepos fail", async () => {
            jest.spyOn(server, "_get")
                .mockResolvedValueOnce(null)
                .mockResolvedValueOnce({ success: false, data: null });
            const callback = jest.fn();

            await server.getTagManifest(callback);

            expect(server._get).toHaveBeenNthCalledWith(1, "/tagManifest");
            expect(server._get).toHaveBeenNthCalledWith(
                2,
                `/allRepos?page=1&limit=${server._TOPIC_SAMPLE_LIMIT}&sort=likes`
            );
            expect(callback).toHaveBeenCalledWith(server.ConnectionFailureData);
        });

        it("should return ConnectionFailureData when _get throws", async () => {
            jest.spyOn(server, "_get").mockRejectedValue(new Error("boom"));
            const callback = jest.fn();

            await server.getTagManifest(callback);

            expect(callback).toHaveBeenCalledWith(server.ConnectionFailureData);
        });
    });

    describe("publishProject", () => {
        it("should publish a project successfully with trimmed fields", async () => {
            jest.spyOn(server, "_post").mockResolvedValue({ success: true, message: "Published" });
            const callback = jest.fn();

            await server.publishProject(
                "repo",
                "key",
                callback,
                "  Project Name  ",
                "  A description  ",
                ["music", "art"],
                "data:image/png;base64,abc"
            );

            expect(server._post).toHaveBeenCalledWith("/publish", {
                repoName: "repo",
                key: "key",
                projectName: "Project Name",
                description: "A description",
                tags: ["music", "art"],
                thumbnail: "data:image/png;base64,abc"
            });
            expect(callback).toHaveBeenCalledWith({ success: true, message: "Published" });
        });

        it("should omit optional fields that are blank, empty, or not a data image", async () => {
            jest.spyOn(server, "_post").mockResolvedValue({ success: true });
            const callback = jest.fn();

            await server.publishProject("repo", "key", callback, "   ", "", [], "not-a-data-url");

            const body = server._post.mock.calls[0][1];
            expect(body).toEqual({ repoName: "repo", key: "key" });
            expect(body).not.toHaveProperty("thumbnail");
            expect(callback).toHaveBeenCalledWith({ success: true });
        });

        it("should report failure when publish returns an error", async () => {
            jest.spyOn(server, "_post").mockResolvedValue({ error: "OWNERSHIP_DENIED" });
            const callback = jest.fn();

            await server.publishProject("repo", "key", callback);

            expect(callback).toHaveBeenCalledWith({ success: false, error: "OWNERSHIP_DENIED" });
        });

        it("should report PUBLISH_FAILED when _post returns null", async () => {
            jest.spyOn(server, "_post").mockResolvedValue(null);
            const callback = jest.fn();

            await server.publishProject("repo", "key", callback);

            expect(callback).toHaveBeenCalledWith({ success: false, error: "PUBLISH_FAILED" });
        });

        it("should return ConnectionFailureData when _post throws", async () => {
            jest.spyOn(server, "_post").mockRejectedValue(new Error("boom"));
            const callback = jest.fn();

            await server.publishProject("repo", "key", callback);

            expect(callback).toHaveBeenCalledWith(server.ConnectionFailureData);
        });
    });

    describe("toggleProjectVisibility", () => {
        afterEach(() => {
            localStorage.removeItem("mb_git_key_repo");
        });

        it("should fail with MISSING_OWNERSHIP_KEY when no key is stored", async () => {
            const callback = jest.fn();

            await server.toggleProjectVisibility("repo", true, callback);

            expect(callback).toHaveBeenCalledWith({
                success: false,
                error: "MISSING_OWNERSHIP_KEY"
            });
        });

        it("should toggle visibility successfully", async () => {
            localStorage.setItem("mb_git_key_repo", "key123");
            jest.spyOn(server, "_post").mockResolvedValue({ success: true });
            const callback = jest.fn();

            await server.toggleProjectVisibility("repo", false, callback);

            expect(server._post).toHaveBeenCalledWith(
                "/toggleVisibility",
                { repoName: "repo", key: "key123", visible: false },
                "PUT",
                true
            );
            expect(callback).toHaveBeenCalledWith({ success: true, visible: false });
        });

        it("should report failure when the backend rejects the update", async () => {
            localStorage.setItem("mb_git_key_repo", "key123");
            jest.spyOn(server, "_post").mockResolvedValue({ error: "DENIED", success: false });
            const callback = jest.fn();

            await server.toggleProjectVisibility("repo", true, callback);

            expect(callback).toHaveBeenCalledWith({
                success: false,
                error: "DENIED"
            });
        });

        it.each([null, { success: false }])(
            "should report VISIBILITY_UPDATE_FAILED for %j without error",
            async response => {
                localStorage.setItem("mb_git_key_repo", "key123");
                jest.spyOn(server, "_post").mockResolvedValue(response);
                const callback = jest.fn();

                await server.toggleProjectVisibility("repo", true, callback);

                expect(callback).toHaveBeenCalledWith({
                    success: false,
                    error: "VISIBILITY_UPDATE_FAILED"
                });
            }
        );

        it("should return ConnectionFailureData when _post throws", async () => {
            localStorage.setItem("mb_git_key_repo", "key123");
            jest.spyOn(server, "_post").mockRejectedValue(new Error("boom"));
            const callback = jest.fn();

            await server.toggleProjectVisibility("repo", true, callback);

            expect(callback).toHaveBeenCalledWith(server.ConnectionFailureData);
        });
    });

    describe("forkProject", () => {
        afterEach(() => {
            localStorage.removeItem("mb_git_key_forked-repo");
        });

        it("should fork a project successfully and persist the new ownership key", async () => {
            jest.spyOn(server, "_post").mockResolvedValue({
                key: "new-key",
                repoName: "forked-repo",
                projectData: { blocks: [] },
                description: "Forked project"
            });
            const callback = jest.fn();

            await server.forkProject("source-repo", callback);

            expect(server._post).toHaveBeenCalledWith("/fork", { repositoryName: "source-repo" });
            expect(localStorage.getItem("mb_git_key_forked-repo")).toBe("new-key");
            expect(callback).toHaveBeenCalledWith({
                success: true,
                repository: "forked-repo",
                key: "new-key",
                projectData: { blocks: [] },
                description: "Forked project"
            });
        });

        it("should report failure when fork is denied", async () => {
            jest.spyOn(server, "_post").mockResolvedValue({ error: "FORK_DENIED" });
            const callback = jest.fn();

            await server.forkProject("source-repo", callback);

            expect(callback).toHaveBeenCalledWith({ success: false, error: "FORK_DENIED" });
        });

        it.each([null, { repoName: "forked-repo" }, { key: "new-key" }])(
            "should report FORK_FAILED when response is incomplete (%j)",
            async response => {
                jest.spyOn(server, "_post").mockResolvedValue(response);
                const callback = jest.fn();

                await server.forkProject("source-repo", callback);

                expect(callback).toHaveBeenCalledWith({ success: false, error: "FORK_FAILED" });
            }
        );

        it("should return ConnectionFailureData when _post throws", async () => {
            jest.spyOn(server, "_post").mockRejectedValue(new Error("boom"));
            const callback = jest.fn();

            await server.forkProject("source-repo", callback);

            expect(callback).toHaveBeenCalledWith(server.ConnectionFailureData);
        });
    });

    describe("likeProject", () => {
        it("should send Planet.UserID when present and fall back to anon", async () => {
            jest.spyOn(server, "_post").mockResolvedValue({ success: true, likes: 3 });
            const callback = jest.fn();

            server.Planet = { UserID: "user-42" };
            await server.likeProject("123", true, callback);
            expect(server._post).toHaveBeenLastCalledWith(
                "/like",
                { repoName: "123", userId: "user-42", like: true },
                "POST",
                true
            );

            server.Planet = {};
            await server.likeProject("123", false, callback);
            expect(server._post).toHaveBeenLastCalledWith(
                "/like",
                { repoName: "123", userId: "anon", like: false },
                "POST",
                true
            );
        });

        it("should report failure when the backend rejects the like", async () => {
            jest.spyOn(server, "_post").mockResolvedValue({ error: "DENIED" });
            const callback = jest.fn();

            await server.likeProject("123", true, callback);

            expect(callback).toHaveBeenCalledWith({ success: false, error: "DENIED" });
        });

        it("should report LIKE_FAILED when _post returns null", async () => {
            jest.spyOn(server, "_post").mockResolvedValue(null);
            const callback = jest.fn();

            await server.likeProject("123", true, callback);

            expect(callback).toHaveBeenCalledWith({ success: false, error: "LIKE_FAILED" });
        });

        it("should return ConnectionFailureData when _post throws", async () => {
            jest.spyOn(server, "_post").mockRejectedValue(new Error("boom"));
            const callback = jest.fn();

            await server.likeProject("123", true, callback);

            expect(callback).toHaveBeenCalledWith(server.ConnectionFailureData);
        });
    });

    describe("reportProject", () => {
        it("should report failure when the backend rejects the report", async () => {
            jest.spyOn(server, "_post").mockResolvedValue({ error: "DENIED" });
            const callback = jest.fn();

            await server.reportProject("p1", "spam", callback);

            expect(callback).toHaveBeenCalledWith({ success: false, error: "DENIED" });
        });

        it("should report REPORT_FAILED when _post returns null", async () => {
            jest.spyOn(server, "_post").mockResolvedValue(null);
            const callback = jest.fn();

            await server.reportProject("p1", "spam", callback);

            expect(callback).toHaveBeenCalledWith({ success: false, error: "REPORT_FAILED" });
        });

        it("should return ConnectionFailureData when _post throws", async () => {
            jest.spyOn(server, "_post").mockRejectedValue(new Error("boom"));
            const callback = jest.fn();

            await server.reportProject("p1", "spam", callback);

            expect(callback).toHaveBeenCalledWith(server.ConnectionFailureData);
        });
    });

    describe("downloadProjectZip", () => {
        it("should create, encode, click, and remove a download link", () => {
            const appendChild = jest.spyOn(document.body, "appendChild");
            const removeChild = jest.spyOn(document.body, "removeChild");
            const click = jest.fn();

            jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(click);

            server.downloadProjectZip("my repo/1");

            expect(appendChild).toHaveBeenCalledTimes(1);
            const link = appendChild.mock.calls[0][0];
            expect(link.href).toBe(`${server.BaseURL}/download/my%20repo%2F1`);
            expect(link.download).toBe("my repo/1.zip");
            expect(link.style.display).toBe("none");
            expect(click).toHaveBeenCalledTimes(1);
            expect(removeChild).toHaveBeenCalledWith(link);
        });
    });

    describe("getCommitHistory", () => {
        it("should return commit history with URL-encoded repoName when the response is an array", async () => {
            const commits = [{ hash: "abc", message: "Initial commit" }];
            jest.spyOn(server, "_get").mockResolvedValue(commits);
            const callback = jest.fn();

            await server.getCommitHistory("my repo/1", callback);

            expect(server._get).toHaveBeenCalledWith("/commitHistory?repoName=my%20repo%2F1");
            expect(callback).toHaveBeenCalledWith({ success: true, data: commits });
        });

        it("should return ConnectionFailureData when the response is not an array", async () => {
            jest.spyOn(server, "_get").mockResolvedValue({ error: "not found" });
            const callback = jest.fn();

            await server.getCommitHistory("repo", callback);

            expect(callback).toHaveBeenCalledWith(server.ConnectionFailureData);
        });
    });

    describe("commitProject", () => {
        it("should commit online and refresh cache when editProject succeeds", async () => {
            server.offlineManager = {
                isOnline: true,
                refreshCache: jest.fn().mockResolvedValue(true)
            };
            jest.spyOn(server, "editProject").mockImplementation((repo, key, data, msg, cb) =>
                cb({ success: true })
            );
            const callback = jest.fn();

            await server.commitProject("pid", "repo", "hashed-key", [], "msg", callback);

            expect(server.editProject).toHaveBeenCalledWith(
                "repo",
                "hashed-key",
                [],
                "msg",
                expect.any(Function)
            );
            expect(server.offlineManager.refreshCache).toHaveBeenCalledWith("pid", "repo");
            expect(callback).toHaveBeenCalledWith({ success: true });
        });

        it("should fall back to offline draft when online editProject fails", async () => {
            server.offlineManager = {
                isOnline: true,
                refreshCache: jest.fn().mockResolvedValue(true),
                saveDraft: jest.fn().mockResolvedValue({ saved: true })
            };
            server.Planet = {
                ProjectStorage: {
                    data: { Projects: { pid: { GitRepoData: { repoName: "repo" } } } }
                }
            };
            jest.spyOn(server, "editProject").mockImplementation((repo, key, data, msg, cb) =>
                cb({ success: false, error: "EDIT_FAILED" })
            );
            const callback = jest.fn();

            await server.commitProject("pid", "repo", "hashed-key", [], "msg", callback);

            expect(server.offlineManager.saveDraft).toHaveBeenCalledWith("pid", [], "msg");
            expect(callback).toHaveBeenCalledWith({ success: true, offline: true });
        });

        it("should fall back to offline draft when online editProject throws", async () => {
            server.offlineManager = {
                isOnline: true,
                saveDraft: jest.fn().mockResolvedValue({ saved: true })
            };
            jest.spyOn(server, "editProject").mockImplementation(() => {
                throw new Error("boom");
            });
            const callback = jest.fn();

            await server.commitProject("pid", "repo", "hashed-key", [], "msg", callback);

            expect(server.offlineManager.saveDraft).toHaveBeenCalledWith("pid", [], "msg");
            expect(callback).toHaveBeenCalledWith({ success: true, offline: true });
        });

        it("should bypass online edit when forceOffline is true", async () => {
            server.offlineManager = {
                isOnline: true,
                saveDraft: jest.fn().mockResolvedValue({ saved: true })
            };
            jest.spyOn(server, "editProject");
            const callback = jest.fn();

            await server.commitProject("pid", "repo", "hashed-key", [], "msg", callback, true);

            expect(server.editProject).not.toHaveBeenCalled();
            expect(server.offlineManager.saveDraft).toHaveBeenCalledWith("pid", [], "msg");
            expect(callback).toHaveBeenCalledWith({ success: true, offline: true });
        });

        it("should allow offline commit when pendingRepoCreation is set", async () => {
            server.offlineManager = {
                isOnline: false,
                saveDraft: jest.fn().mockResolvedValue({ saved: true })
            };
            server.Planet = {
                ProjectStorage: {
                    data: { Projects: { pid: { pendingRepoCreation: true } } }
                }
            };
            const callback = jest.fn();

            await server.commitProject("pid", "", "", [], "msg", callback);

            expect(server.offlineManager.saveDraft).toHaveBeenCalledWith("pid", [], "msg");
            expect(callback).toHaveBeenCalledWith({ success: true, offline: true });
        });

        it("should return OFFLINE_DRAFT_CAP_REACHED when saveDraft hits the cap", async () => {
            server.offlineManager = {
                isOnline: false,
                saveDraft: jest.fn().mockResolvedValue({ saved: false, reason: "cap" })
            };
            const callback = jest.fn();

            await server.commitProject("pid", "repo", "", [], "msg", callback);

            expect(callback).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: false,
                    offline: true,
                    error: "OFFLINE_DRAFT_CAP_REACHED"
                })
            );
        });

        it("should return OFFLINE_SAVE_FAILED when saveDraft fails for another reason", async () => {
            server.offlineManager = {
                isOnline: false,
                saveDraft: jest.fn().mockResolvedValue({ saved: false })
            };
            const callback = jest.fn();

            await server.commitProject("pid", "repo", "", [], "msg", callback);

            expect(callback).toHaveBeenCalledWith({
                success: false,
                offline: true,
                error: "OFFLINE_SAVE_FAILED"
            });
        });

        it("should return NO_REPO_WHILE_OFFLINE when offline with no repo registered", async () => {
            server.offlineManager = { isOnline: false, saveDraft: jest.fn() };
            server.Planet = { ProjectStorage: { data: { Projects: {} } } };
            const callback = jest.fn();

            await server.commitProject("pid", "", "", [], "msg", callback);

            expect(callback).toHaveBeenCalledWith(
                expect.objectContaining({
                    success: false,
                    offline: true,
                    error: "NO_REPO_WHILE_OFFLINE"
                })
            );
        });

        it("should return OFFLINE_MANAGER_NOT_INITIALISED when offlineManager is missing", async () => {
            server.offlineManager = undefined;
            const callback = jest.fn();

            await server.commitProject("pid", "", "", [], "msg", callback);

            expect(callback).toHaveBeenCalledWith({
                success: false,
                error: "OFFLINE_MANAGER_NOT_INITIALISED"
            });
        });
    });

    describe("getHistoryForProject", () => {
        it("should fetch history online and refresh cache", async () => {
            server.offlineManager = {
                isOnline: true,
                refreshCache: jest.fn().mockResolvedValue(true)
            };
            jest.spyOn(server, "getCommitHistory").mockImplementation((repo, cb) =>
                cb({ success: true, data: [{ hash: "abc" }] })
            );
            const callback = jest.fn();

            await server.getHistoryForProject("pid", "repo", callback);

            expect(callback).toHaveBeenCalledWith({ success: true, data: [{ hash: "abc" }] });
            expect(server.offlineManager.refreshCache).toHaveBeenCalledWith("pid", "repo");
        });

        it("should fall back to local history when offline", async () => {
            server.offlineManager = {
                isOnline: false,
                getLocalHistory: jest.fn().mockReturnValue([{ msg: "draft" }])
            };
            const callback = jest.fn();

            await server.getHistoryForProject("pid", "repo", callback);

            expect(callback).toHaveBeenCalledWith({
                success: true,
                data: [{ msg: "draft" }],
                isOffline: true
            });
        });

        it("should fall back to local history when online fetch fails", async () => {
            server.offlineManager = {
                isOnline: true,
                refreshCache: jest.fn().mockResolvedValue(true),
                getLocalHistory: jest.fn().mockReturnValue([])
            };
            jest.spyOn(server, "getCommitHistory").mockImplementation((repo, cb) =>
                cb({ success: false, error: "DOWN" })
            );
            const callback = jest.fn();

            await server.getHistoryForProject("pid", "repo", callback);

            expect(callback).toHaveBeenCalledWith({ success: true, data: [], isOffline: true });
        });

        it("should fall back to local history when online getCommitHistory throws", async () => {
            server.offlineManager = {
                isOnline: true,
                getLocalHistory: jest.fn().mockReturnValue([{ msg: "cached" }])
            };
            jest.spyOn(server, "getCommitHistory").mockImplementation(() => {
                throw new Error("boom");
            });
            const callback = jest.fn();

            await server.getHistoryForProject("pid", "repo", callback);

            expect(callback).toHaveBeenCalledWith({
                success: true,
                data: [{ msg: "cached" }],
                isOffline: true
            });
        });
    });

    describe("_fallbackToLocalHistory", () => {
        it("should return empty history when offlineManager is missing", () => {
            server.offlineManager = null;
            const callback = jest.fn();

            server._fallbackToLocalHistory("pid", callback);

            expect(callback).toHaveBeenCalledWith({
                success: true,
                data: [],
                isOffline: true
            });
        });

        it("should return local history from offlineManager", () => {
            server.offlineManager = {
                getLocalHistory: jest.fn().mockReturnValue([{ msg: "pending draft" }])
            };
            const callback = jest.fn();

            server._fallbackToLocalHistory("pid", callback);

            expect(callback).toHaveBeenCalledWith({
                success: true,
                data: [{ msg: "pending draft" }],
                isOffline: true
            });
        });
    });

    describe("attachOfflineManager", () => {
        it("should attach the offline manager", () => {
            const manager = { isOnline: true };
            server.attachOfflineManager(manager);

            expect(server.offlineManager).toBe(manager);
        });
    });

    describe("request (jQuery fallback)", () => {
        it("should call callback with ConnectionFailureData when jQuery is not available", () => {
            delete global.jQuery;
            const callback = jest.fn();

            server.request({ action: "test" }, callback);

            expect(callback).toHaveBeenCalledWith(server.ConnectionFailureData);
        });
    });

    describe("throttledRequest (fallback)", () => {
        it("should call request directly when requestManager is not available", async () => {
            server.requestManager = null;
            jest.spyOn(server, "request");
            const callback = jest.fn();

            await server.throttledRequest({ action: "test" }, callback);

            expect(server.request).toHaveBeenCalledWith(
                expect.objectContaining({ "action": "test", "api-key": server.APIKey }),
                callback
            );
        });
    });
});
